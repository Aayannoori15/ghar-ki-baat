"""Ghar Ki Baat web app. Run: .venv/bin/python app.py"""
import io
import json
import os
import secrets
import time

import httpx
from flask import Flask, abort, jsonify, redirect, render_template, request, send_file, url_for
from sarvamai.core.api_error import ApiError

import sarvam
from content import GREETING, LANGUAGES, QUESTIONS, THANKS, WORDS
from store import create_tables, database, read_letter

sarvam.load_env()
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
create_tables()

ANSWERS_PER_STORY = 3
CLIPS_PER_ANSWER = 5
FAMILY_LIMIT = int(os.environ.get("FAMILY_DAILY_LIMIT", 60))
TOTAL_LIMIT = int(os.environ.get("TOTAL_DAILY_LIMIT", 250))


class Problem(Exception):
    def __init__(self, message, status=422):
        super().__init__(message)
        self.message, self.status = message, status


@app.errorhandler(Problem)
def show_problem(error):
    return jsonify(error=error.message), error.status


@app.errorhandler(sarvam.Unclear)
def show_unclear(_):
    return jsonify(error="No words came through clearly. Please try again."), 422


@app.errorhandler(ApiError)
def show_api_error(error):
    app.logger.error("Sarvam error %s: %s", error.status_code, error.body)
    if error.status_code == 402:
        return jsonify(error="This app has run out of Sarvam credits."), 503
    if error.status_code == 429:
        return jsonify(error="Too many people are talking at once. Wait a minute and try again."), 503
    return jsonify(error="The voice service couldn't handle that. Please try again."), 502


@app.errorhandler(httpx.HTTPError)
def show_network_error(error):
    app.logger.error("Could not reach Sarvam: %r", error)
    return jsonify(error="The voice service didn't answer. Please try again."), 502


@app.errorhandler(413)
def show_too_long(_):
    return jsonify(error="That recording was too long. Please try a shorter one."), 413


@app.after_request
def protect_private_links(response):
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Robots-Tag"] = "noindex"
    if not request.path.startswith("/static/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


def spend(family):
    """Count one paid action, and stop when today's limit is reached."""
    with database() as db:
        used_by_family, used = db.count_use(family["id"]), db.count_use("everyone")
    if used_by_family > FAMILY_LIMIT or used > TOTAL_LIMIT:
        raise Problem("That's all for today. Please come back tomorrow.", 429)


def find_family(key, kind):
    with database() as db:
        family = db.one(f"SELECT * FROM families WHERE {kind}_key=?", key)
    return family or abort(404)


def clean(value, limit):
    return " ".join(str(value or "").split())[:limit]


# ---- Pages ----

@app.get("/")
def home():
    return render_template("home.html", languages=LANGUAGES)


@app.post("/families")
def start_family():
    form = request.form
    asker, elder = clean(form.get("asker"), 40), clean(form.get("elder"), 40)
    if not asker or not elder or form.get("asker_lang") not in LANGUAGES or form.get("elder_lang") not in LANGUAGES:
        return redirect(url_for("home"))
    with database() as db:
        family = db.add("families", book_key=secrets.token_urlsafe(18), sit_key=secrets.token_urlsafe(18),
                        asker=asker, elder=elder, asker_lang=form["asker_lang"], elder_lang=form["elder_lang"],
                        created=time.time())
    return redirect(url_for("book", key=family["book_key"]), 303)


@app.get("/book/<key>")
def book(key):
    family = find_family(key, "book")
    return render_template("book.html", family=family, questions=QUESTIONS, language=LANGUAGES[family["elder_lang"]][1],
                           sit_link=url_for("sit", key=family["sit_key"], _external=True))


@app.get("/sit/<key>")
def sit(key):
    family = find_family(key, "sit")
    return render_template("sit.html", family=family, words=WORDS[family["elder_lang"]])


# ---- The grandparent's side ----

def say(family, text, **extra):
    return jsonify(text=text, audio=sarvam.speak(text, family["elder_lang"]), **extra)


def in_their_words(family, english):
    text = english.format(elder=family["elder"], asker=family["asker"])
    return sarvam.translate(text, "en-IN", family["elder_lang"])


@app.post("/api/sit/<key>/begin")
def begin(key):
    family = find_family(key, "sit")
    spend(family)
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE family_id=? AND status IN ('talking','waiting') "
                       "ORDER BY status, created LIMIT 1", family["id"])
        asked = {row["question"] for row in db.all("SELECT question FROM stories WHERE family_id=?", family["id"])}
        messages = db.all("SELECT * FROM messages WHERE family_id=? AND played=0 ORDER BY created", family["id"])
    if not story:
        question = next((q for q in QUESTIONS if q not in asked), None)
        if not question:
            raise Problem("There are no more questions yet.", 404)
        story = add_question(family, question, "en-IN")
    parts = [] if family["greeted"] else [in_their_words(family, GREETING)]
    parts += [message["words"] for message in messages] + [story["ask_now"]]
    reply = say(family, " ".join(parts), question=story["ask_now"], story=story["id"])
    with database() as db:  # only once the speech is ready to play
        db.run("UPDATE families SET greeted=1 WHERE id=?", family["id"])
        db.set_story(story["id"], status="talking")
        for message in messages:
            db.run("UPDATE messages SET played=1 WHERE id=?", message["id"])
    return reply


def find_talking(family, story_id):
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=? AND status='talking'", story_id, family["id"])
    if not story:
        raise Problem("This question is already finished. Please start again.", 409)
    return story


@app.post("/api/sit/<key>/answer")
def answer(key):
    family = find_family(key, "sit")
    story = find_talking(family, request.form.get("story"))
    clips = []
    for upload in request.files.getlist("audio")[:CLIPS_PER_ANSWER]:
        mime = "audio/mp4" if "mp4" in (upload.mimetype or "") else "audio/webm"
        clips.append((upload.read(), mime))
    if not clips:
        raise sarvam.Unclear
    spend(family)
    heard = sarvam.hear([(audio, mime.split("/")[1]) for audio, mime in clips], family["elder_lang"])

    with database() as db:
        turn = db.add("turns", story_id=story["id"], question=story["ask_now"], heard=heard, created=time.time())
        for n, (audio, mime) in enumerate(clips):
            db.add("clips", turn_id=turn["id"], n=n, mime=mime, audio=audio)
        turns = db.all("SELECT * FROM turns WHERE story_id=? ORDER BY created", story["id"])
    # The answer is safe now. If a follow-up can't be made, end kindly rather than losing it.
    if len(turns) < ANSWERS_PER_STORY:
        try:
            question = sarvam.follow_up(family, turns)
            reply = say(family, question, question=question, story=story["id"], done=False)
            with database() as db:
                db.set_story(story["id"], ask_now=question)
            return reply
        except (sarvam.Unclear, ApiError, httpx.HTTPError) as error:
            app.logger.warning("No follow-up: %r", error)
    return end_story(family, story)


@app.post("/api/sit/<key>/finish")
def finish(key):
    family = find_family(key, "sit")
    story = find_talking(family, request.form.get("story"))
    with database() as db:
        if not db.one("SELECT id FROM turns WHERE story_id=?", story["id"]):
            raise Problem("Nothing has been recorded yet.")
    return end_story(family, story)


def end_story(family, story):
    with database() as db:
        db.set_story(story["id"], status="told")
    try:
        return say(family, in_their_words(family, THANKS), story=story["id"], done=True)
    except (ApiError, httpx.HTTPError):
        return jsonify(text="", audio=None, story=story["id"], done=True)


@app.post("/api/sit/<key>/letter/<story_id>")
def write_from_sit(key, story_id):
    return write(find_family(key, "sit"), story_id)


@app.post("/api/book/<key>/letter/<story_id>")
def write_from_book(key, story_id):
    return write(find_family(key, "book"), story_id)


def write(family, story_id):
    """Write the letter. Either page may ask; only the first request does the work."""
    now = time.time()
    with database() as db:
        claimed = db.run("UPDATE stories SET status='writing', changed=? WHERE id=? AND family_id=? AND "
                         "(status='told' OR (status='writing' AND changed<?))",
                         now, story_id, family["id"], now - 180).rowcount
        turns = db.all("SELECT * FROM turns WHERE story_id=? ORDER BY created", story_id) if claimed else []
    if not claimed:
        return jsonify(ok=True)
    try:
        spend(family)
        letter = sarvam.write_letter(family, turns)
    except BaseException:
        with database() as db:
            db.set_story(story_id, status="told")
        raise
    with database() as db:
        db.set_story(story_id, status="done", letter=json.dumps(letter, ensure_ascii=False))
    return jsonify(ok=True)


# ---- The grandchild's side ----

@app.get("/api/book/<key>")
def read_book(key):
    family = find_family(key, "book")
    with database() as db:
        stories = db.all("SELECT * FROM stories WHERE family_id=? ORDER BY created DESC", family["id"])
        turns = db.all("SELECT turns.* FROM turns JOIN stories ON stories.id=turns.story_id "
                       "WHERE family_id=? ORDER BY turns.created", family["id"])
        clips = db.all("SELECT clips.id, turn_id FROM clips JOIN turns ON turns.id=clips.turn_id "
                       "JOIN stories ON stories.id=turns.story_id WHERE family_id=? ORDER BY n", family["id"])
    for turn in turns:
        turn["clips"] = [url_for("clip", key=key, clip_id=c["id"]) for c in clips if c["turn_id"] == turn["id"]]
    return jsonify(stories=[{
        "id": s["id"], "question": s["question"], "status": s["status"], "created": s["created"],
        "letter": read_letter(s),
        "turns": [{k: t[k] for k in ("question", "heard", "clips")} for t in turns if t["story_id"] == s["id"]],
    } for s in stories])


@app.get("/book/<key>/clip/<clip_id>")
def clip(key, clip_id):
    family = find_family(key, "book")
    with database() as db:
        found = db.one("SELECT clips.* FROM clips JOIN turns ON turns.id=clips.turn_id JOIN stories ON "
                       "stories.id=turns.story_id WHERE clips.id=? AND family_id=?", clip_id, family["id"])
    if not found:
        abort(404)
    return send_file(io.BytesIO(found["audio"]), mimetype=found["mime"], conditional=True, etag=False)


def add_question(family, question, language):
    translated = sarvam.translate(question, language, family["elder_lang"])
    with database() as db:
        return db.add("stories", family_id=family["id"], question=question, ask_now=translated,
                      status="waiting", created=time.time(), changed=time.time())


@app.post("/api/book/<key>/question")
def ask(key):
    family = find_family(key, "book")
    question = clean(request.form.get("question"), 300)
    if not question:
        raise Problem("Write a question first.")
    spend(family)
    add_question(family, question, "en-IN" if question in QUESTIONS else family["asker_lang"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/message")
def message(key):
    family = find_family(key, "book")
    words = clean(request.form.get("message"), 400)
    if not words:
        raise Problem("Write a message first.")
    spend(family)
    translated = sarvam.translate(words, family["asker_lang"], family["elder_lang"])
    with database() as db:
        db.add("messages", family_id=family["id"], words=translated, created=time.time())
    return jsonify(ok=True)


@app.post("/api/book/<key>/delete/<story_id>")
def delete(key, story_id):
    family = find_family(key, "book")
    with database() as db:
        if db.one("SELECT id FROM stories WHERE id=? AND family_id=?", story_id, family["id"]):
            db.run("DELETE FROM clips WHERE turn_id IN (SELECT id FROM turns WHERE story_id=?)", story_id)
            db.run("DELETE FROM turns WHERE story_id=?", story_id)
            db.run("DELETE FROM stories WHERE id=?", story_id)
    return jsonify(ok=True)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)))
