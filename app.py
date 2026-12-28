"""Ghar Ki Baat web app. Run: .venv/bin/python app.py"""
import io
import json
import os
import re
import secrets
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

import httpx
import psycopg
from flask import Flask, Response, abort, jsonify, redirect, render_template, request, send_file, url_for
from sarvamai.core.api_error import ApiError

import film
import news
import sarvam
from content import (DAY_SAVED, DAY_SENT, EXAMPLE, GREETING, INVITE, LANGUAGES, NAMES, PHOTO_QUESTION, RECIPE_ASK,
                     RECIPE_CHOICE, RECIPE_QUESTION, RELATIONS, ROOM_OF, ROOMS, THANKS, THINGS, WORDS, house_words,
                     questions_in_turn, VOICE_ASK)
from store import create_tables, database, read_letter

sarvam.load_env()
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
create_tables()

ANSWERS_PER_STORY = 3
ANSWERS_PER_RECIPE = 5  # amounts, order and heat take a few more questions
CLIPS_PER_ANSWER = 5
NEW_HOUSES_LIMIT = 300  # a day, so a script can't fill the database
FAMILY_LIMIT = int(os.environ.get("FAMILY_DAILY_LIMIT", 80))
# The always-on front pages (see build_site.py). Without it, this app serves everything itself.
FRONTEND = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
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


@app.errorhandler(psycopg.Error)
def on_database_error(error):
    app.logger.error("Database unavailable: %s", type(error).__name__)
    if wants_page():
        return render_template("oops.html", front=FRONTEND, title="The house is still waking up",
                               words="Please open the page again in a minute."), 503
    return jsonify(error="The house is still waking up. Please try again in a moment."), 503


def wants_page():
    return request.method == "GET" and not request.path.startswith(("/api/", "/static/", "/awake"))


@app.errorhandler(404)
def show_missing(_):
    if wants_page():
        return render_template("oops.html", front=FRONTEND, title="This house isn't here",
                               words="The link may be old, or the house may have been deleted. Ask whoever sent it for "
                                     "a new one."), 404
    return jsonify(error="That isn't here any more."), 404


@app.errorhandler(500)
def show_broken(_):
    if wants_page():
        return render_template("oops.html", front=FRONTEND, title="Something went wrong",
                               words="Nothing you saved is lost. Please open the page again in a minute."), 500
    return jsonify(error="Something went wrong. Please try again."), 500


@app.errorhandler(413)
def show_too_long(_):
    return jsonify(error="That recording was too long. Please try a shorter one."), 413


@app.after_request
def protect_private_links(response):
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Robots-Tag"] = "noindex"
    if FRONTEND and request.path in ("/awake", "/families"):
        response.headers["Access-Control-Allow-Origin"] = FRONTEND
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

@app.get("/awake")
def awake():
    """The front page calls this on arrival, so the app and its database are both up by the time someone taps."""
    with database() as db:
        db.one("SELECT 1 AS up")
    return "", 204


@app.get("/")
def home():
    if FRONTEND:
        return redirect(FRONTEND + "/")
    return render_template("home.html", names=NAMES)


@app.get("/start/")
def start():
    if FRONTEND:
        return redirect(FRONTEND + "/start/")
    return render_template("start.html", languages=LANGUAGES, relations=RELATIONS, things=THINGS)


@app.post("/families")
def start_family():
    form = request.form
    asker, elder = clean(form.get("asker"), 40), clean(form.get("elder"), 40)
    if not asker or not elder or form.get("asker_lang") not in LANGUAGES or form.get("elder_lang") not in LANGUAGES:
        return redirect(url_for("start"))
    relation = form.get("relation") if form.get("relation") in RELATIONS else "grandparent"
    genders = {side: form.get(side) if form.get(side) in sarvam.VOICES else "Female"
               for side in ("asker_gender", "elder_gender")}
    with database() as db:
        if db.count_use("new houses") > NEW_HOUSES_LIMIT:
            raise Problem("Too many houses were opened today. Please come back tomorrow.", 429)
    invite = INVITE.format(elder=elder, asker=asker)
    try:
        invite = own_script(sarvam.translate(invite, "en-IN", form["elder_lang"]), form["elder_lang"], (elder, asker))
    except (ApiError, httpx.HTTPError, KeyError) as error:
        app.logger.warning("Invite not translated: %r", error)
    with database() as db:
        family = db.add("families", book_key=secrets.token_urlsafe(18), sit_key=secrets.token_urlsafe(18),
                        asker=asker, elder=elder, asker_lang=form["asker_lang"], elder_lang=form["elder_lang"],
                        relation=relation, invite=invite, **genders, asker_said=own_script(asker, form["elder_lang"], (asker,)), created=time.time())
    if request.accept_mimetypes.best == "application/json":
        return jsonify(key=family["book_key"], name=elder)
    return redirect(url_for("book", key=family["book_key"]), 303)


def talking_link(sit_key, language):
    """The link the family sends. It goes through the front door, which waits in their language if the app is asleep."""
    return f"{FRONTEND}/open/#sit/{sit_key}/{language}" if FRONTEND else url_for("sit", key=sit_key, _external=True)


def group_of(family):
    return RELATIONS[family["relation"] or "grandparent"][3]


@app.get("/book/<key>")
def book(key):
    family = find_family(key, "book")
    return render_template("book.html", family=family, key=key, invite=family["invite"] or INVITE.format(**family),
                           sit_link=talking_link(family["sit_key"], family["elder_lang"]),
                           try_link=url_for("sit", key=family["sit_key"], practice="yes"), **house_words(family))


@app.get("/example/")
def example():
    if FRONTEND:
        return redirect(FRONTEND + "/example/")
    return render_template("book.html", family=EXAMPLE, example=True, **house_words(EXAMPLE))


@app.get("/privacy/")
def privacy():
    if FRONTEND:
        return redirect(FRONTEND + "/privacy/")
    return render_template("privacy.html")


@app.get("/sit/<key>")
def sit(key):
    family = find_family(key, "sit")
    with database() as db:
        unsent = len(unsent_moments(db, family, "elder"))
    return render_template("sit.html", family=family, words=WORDS[family["elder_lang"]], unsent=unsent,
                           live=bool(sarvam.agent()), practice=bool(request.args.get("practice")),
                           language=LANGUAGES[family["elder_lang"]][1],
                           ask_voice=family["voice_ok"] == "asked",
                           name=NAMES[family["elder_lang"]])


# ---- The grandparent's side ----

def say(family, text, **extra):
    return jsonify(text=text, audio=sarvam.speak(text, family["elder_lang"]), **extra)


def own_script(text, language, names):
    """Translation leaves names in English letters, so write those in their script too."""
    for name in names:
        if name in text:
            text = re.sub(rf"(?<![A-Za-z]){re.escape(name)}(?![A-Za-z])", lambda found: sarvam.name_in(language, found[0]), text)
    return text


def in_their_words(family, english):
    text = english.format(elder=family["elder"], asker=family["asker"])
    return own_script(sarvam.translate(text, "en-IN", family["elder_lang"]), family["elder_lang"],
                      (family["elder"], family["asker"]))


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
        question = next((q for q in questions_in_turn(group_of(family)) if q not in asked), None)
        if question:
            story = add_question(family, question, "en-IN")
        elif not messages:
            raise Problem("There are no more questions yet.", 404)
    # The app speaks in one voice; messages from the asker are read in the voice they chose.
    parts = [] if family["greeted"] else [(in_their_words(family, GREETING), "Female")]
    parts += [(message["words"], family["asker_gender"]) for message in messages]
    question = story["ask_now"] if story else in_their_words(family, THANKS)
    with ThreadPoolExecutor(4) as pool:
        *before, audio = pool.map(lambda part: sarvam.speak(part[0], family["elder_lang"], part[1]),
                                  parts + [(question, "Female")])
    photo = url_for("sit_photo", key=key, photo_id=story["photo_id"]) if story and story.get("photo_id") else None
    reply = jsonify(before=before, audio=audio, question=question, photo=photo, story=story["id"] if story else None,
                    done=not story, text=question, live=live_setup(family, story) if story else None)
    with database() as db:  # only once the speech is ready to play
        db.run("UPDATE families SET greeted=1 WHERE id=?", family["id"])
        if story:
            db.set_story(story["id"], status="talking")
        for message in messages:
            db.run("UPDATE messages SET played=1 WHERE id=?", message["id"])
    return reply


# ---- A live conversation, held by a Sarvam Voice Agent. They tap once and talk, with no button between answers. ----

LIVE_LIMIT = int(os.environ.get("LIVE_DAILY_LIMIT", 20))   # conversations a day for everyone, at up to six minutes each
LIVE_TURNS = 12


def live_setup(family, story):
    """What the agent needs to know before it says hello."""
    if not sarvam.agent():
        return None
    peer = group_of(family) == "peer"
    return {"language": LANGUAGES[family["elder_lang"]][1], "variables": {
        "elder": sarvam.name_in(family["elder_lang"], family["elder"]),
        "asker": sarvam.name_in(family["elder_lang"], family["asker"]),
        "relation": RELATIONS[family["relation"] or "grandparent"][2], "question": story["ask_now"],
        "manner": "Use the warm, informal form used between friends" if peer else "Use the respectful form of address",
        "recipe": "yes" if story["kind"] == "recipe" else "no"}}


@app.get("/api/sit/<key>/live/<path:_>")
def live_address(key, _):
    """A one-time address for the conversation. The page asks here, so Sarvam's key never leaves the server."""
    family = find_family(key, "sit")
    with database() as db:
        talking = db.one("SELECT id FROM stories WHERE family_id=? AND status='talking'", family["id"])
        if not talking or not sarvam.agent():
            abort(404)
        if db.count_use(f"live {family['id']}") > 6 or db.count_use("live everyone") > LIVE_LIMIT:
            raise Problem("That's all for today. Please come back tomorrow.", 429)
    return jsonify(sarvam.live_address())


def same_start(before, now):
    """Whether what was heard now is the earlier answer, continued."""
    before, now = (re.sub(r"[।॥.,!?;:…\"'“”‘’-]+", " ", words).split() for words in (before, now))
    if len(before) > 3:
        before = before[:-1]   # the last word is often corrected once more is heard
    return len(now) >= len(before) > 0 and now[:len(before)] == before


@app.post("/api/sit/<key>/live-turn")
def live_turn(key):
    """Keep one answer from the conversation as soon as it is given, so nothing is lost if the page closes."""
    family = find_family(key, "sit")
    story = find_talking(family, request.form.get("story"))
    heard, question = clean(request.form.get("heard"), 4000), clean(request.form.get("question"), 600)
    if not heard:
        return jsonify(ok=False)
    clips = uploaded_clips() if request.files.getlist("audio") else []
    with database() as db:
        turns = db.all("SELECT * FROM turns WHERE story_id=? ORDER BY created", story["id"])
        last = turns[-1] if turns else None
        # After a pause they often carry on, and the agent then hears the whole answer again, longer: keep it once.
        if last and same_start(last["heard"], heard):
            db.run("UPDATE turns SET heard=? WHERE id=?", heard, last["id"])
            begun = db.one("SELECT count(*) AS n FROM clips WHERE turn_id=?", last["id"])["n"]
            keep_clips(db, last["id"], clips[:max(0, CLIPS_PER_ANSWER - begun)], begun)
        elif len(turns) >= LIVE_TURNS:
            return jsonify(ok=False)
        else:
            turn = db.add("turns", story_id=story["id"], question=question or story["ask_now"], heard=heard, created=time.time())
            keep_clips(db, turn["id"], clips)
    if sarvam.notice(heard)["tender"]:
        with database() as db:
            db.set_story(story["id"], tender=1)
    return jsonify(ok=True)


def uploaded_clips():
    clips = [(upload.read(), "audio/mp4" if "mp4" in (upload.mimetype or "") else "audio/webm")
             for upload in request.files.getlist("audio")[:CLIPS_PER_ANSWER]]
    if not clips:
        raise sarvam.Unclear
    return clips


def keep_clips(db, owner_id, clips, first=0):
    for n, (audio, mime) in enumerate(clips, first):
        db.add("clips", turn_id=owner_id, n=n, mime=mime, audio=audio)


def thread_turns(db, story):
    """Everything said in this story and the ones it continues, oldest first."""
    root = story["parent_id"] or story["id"]
    return db.all("SELECT turns.* FROM turns JOIN stories ON stories.id=turns.story_id "
                  "WHERE stories.id=? OR stories.parent_id=? ORDER BY turns.created", root, root)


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
    clips = uploaded_clips()
    spend(family)
    heard = sarvam.hear([(audio, mime.split("/")[1]) for audio, mime in clips], family["elder_lang"])

    with database() as db:
        turn = db.add("turns", story_id=story["id"], question=story["ask_now"], heard=heard, created=time.time())
        keep_clips(db, turn["id"], clips)
        turns = db.all("SELECT * FROM turns WHERE story_id=? ORDER BY created", story["id"])
        earlier = [turn for turn in thread_turns(db, story) if turn["story_id"] != story["id"]]
        people = db.all("SELECT name, who FROM people WHERE family_id=? ORDER BY created DESC LIMIT 12", family["id"])
    # The answer is safe now. If a follow-up can't be made, end kindly rather than losing it.
    noticed = sarvam.notice(heard)
    if noticed["tender"]:
        with database() as db:
            db.set_story(story["id"], tender=1)
    recipe = story["kind"] == "recipe"
    if len(turns) < (ANSWERS_PER_RECIPE if recipe else ANSWERS_PER_STORY) and not noticed["stop"]:
        try:
            question = sarvam.follow_up(family, turns, earlier, people, noticed["tender"], recipe)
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


def unsent_moments(db, family, side):
    return db.all("SELECT * FROM moments WHERE family_id=? AND side=? AND day_id IS NULL ORDER BY created",
                  family["id"], side)


@app.post("/api/sit/<key>/moment")
def tell_moment(key):
    """They talk about their day. Kept until they choose to send it."""
    family = find_family(key, "sit")
    clips = uploaded_clips()
    spend(family)
    heard = sarvam.hear([(audio, mime.split("/")[1]) for audio, mime in clips], family["elder_lang"])
    with database() as db:
        moment = db.add("moments", family_id=family["id"], side="elder", words=heard,
                        at=clean(request.form.get("at"), 12), created=time.time())
        keep_clips(db, moment["id"], clips)
    try:
        return say(family, in_their_words(family, DAY_SAVED))
    except (ApiError, httpx.HTTPError):
        return jsonify(text="", audio=None)


@app.post("/api/sit/<key>/day")
def send_their_day(key):
    family = find_family(key, "sit")
    with database() as db:
        moments = unsent_moments(db, family, "elder")
    if not moments:
        raise Problem("Nothing has been recorded yet.")
    spend(family)
    words = sarvam.narrate_day(family, "elder", moments)
    with database() as db:
        day = db.add("days", family_id=family["id"], side="elder", words=words, sent=1, created=time.time(),
                     moment_ids=json.dumps([m["id"] for m in moments]))
        for moment in moments:
            db.run("UPDATE moments SET day_id=? WHERE id=?", day["id"], moment["id"])
    try:
        return say(family, in_their_words(family, DAY_SENT))
    except (ApiError, httpx.HTTPError):
        return jsonify(text="", audio=None)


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
        asked = db.one("SELECT * FROM stories WHERE id=? AND family_id=?", story_id, family["id"])
        everything = thread_turns(db, asked) if claimed and asked["kind"] == "recipe" else []
    if not claimed:
        return jsonify(ok=True)
    try:
        spend(family)
        with ThreadPoolExecutor(2) as pool:
            # A dish explained over several visits becomes one recipe.
            recipe = pool.submit(sarvam.frame_recipe, family, everything, asked["dish"]) if everything else None
            letter = sarvam.write_letter(family, turns)
            if recipe:
                letter = {**letter, "recipe": recipe.result(), "room": "kitchen"}
    except BaseException:
        with database() as db:
            db.set_story(story_id, status="told")
        raise
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE id=?", story_id)
        if not story:  # deleted while the letter was being written
            return jsonify(ok=True)
        db.set_story(story_id, status="done", letter=json.dumps(letter, ensure_ascii=False),
                     room=story["room"] or letter["room"] or "courtyard")
        known = {p["name"].lower() for p in db.all("SELECT name FROM people WHERE family_id=?", family["id"])}
        for person in letter["people"]:
            if person["name"].lower().startswith("my "):   # "my father" is a picture of Father
                person["name"] = person["name"][3:].strip().capitalize()
            if person["name"].lower() not in known | {family["elder"].lower(), family["asker"].lower()}:
                known.add(person["name"].lower())
                db.add("people", family_id=family["id"], story_id=story_id, name=person["name"][:60],
                       who=person["who"][:80], created=time.time())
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
        people = db.all("SELECT id, name, who, story_id FROM people WHERE family_id=? ORDER BY created", family["id"])
        calls = db.all("SELECT id, note, created FROM calls WHERE family_id=? ORDER BY created DESC", family["id"])
        moments = db.all("SELECT * FROM moments WHERE family_id=? ORDER BY created", family["id"])
        moment_clips = db.all("SELECT clips.id, turn_id FROM clips JOIN moments ON moments.id=clips.turn_id "
                              "WHERE family_id=? ORDER BY n", family["id"])
        days = db.all("SELECT * FROM days WHERE family_id=? AND sent=1 ORDER BY created DESC LIMIT 30", family["id"])
        papers = db.all("SELECT * FROM papers WHERE family_id=? ORDER BY created DESC", family["id"])
        unplayed = db.one("SELECT count(*) AS n FROM messages WHERE family_id=? AND played=0", family["id"])["n"]
    for turn in turns:
        turn["clips"] = [url_for("clip", key=key, clip_id=c["id"]) for c in clips if c["turn_id"] == turn["id"]]
    for day in days:
        ids = json.loads(day.pop("moment_ids") or "[]")
        day["notes"] = [m["words"] for m in moments if m["id"] in ids]
        day["clips"] = [url_for("clip", key=key, clip_id=c["id"]) for c in moment_clips if c["turn_id"] in ids]
    for paper in papers:
        paper["photo"] = url_for("book_photo", key=key, photo_id=paper.pop("photo_id"))
        paper["recipe"] = json.loads(paper["recipe"]) if paper["recipe"] else None
        paper.pop("job_id")
    return jsonify(voice=family["voice_ok"], town=family["town"] or "", people=people, calls=calls, days=days, papers=papers, unplayed=unplayed,
                   moments=[{k: m[k] for k in ("id", "words", "at")} for m in moments
                            if m["side"] == "asker" and not m["day_id"]], stories=[{
        "parent": s["parent_id"], "kind": s["kind"], "dish": s["dish"], "tender": bool(s["tender"]),
        "id": s["id"], "question": s["question"], "status": s["status"], "created": s["created"],
        "letter": read_letter(s), "room": s["room"], "asked_on_call": bool(s["asked_on_call"]),
        "photo": url_for("book_photo", key=key, photo_id=s["photo_id"]) if s["photo_id"] else None,
        "turns": [{k: t[k] for k in ("question", "heard", "clips")} for t in turns if t["story_id"] == s["id"]],
    } for s in stories])


@app.get("/book/<key>/clip/<clip_id>")
def clip(key, clip_id):
    family = find_family(key, "book")
    with database() as db:
        found = (db.one("SELECT clips.* FROM clips JOIN turns ON turns.id=clips.turn_id JOIN stories ON "
                        "stories.id=turns.story_id WHERE clips.id=? AND family_id=?", clip_id, family["id"])
                 or db.one("SELECT clips.* FROM clips JOIN moments ON moments.id=clips.turn_id "
                           "WHERE clips.id=? AND family_id=? AND day_id IS NOT NULL", clip_id, family["id"]))
    if not found:
        abort(404)
    return send_file(io.BytesIO(found["audio"]), mimetype=found["mime"], conditional=True, etag=False)


def send_photo(family, photo_id):
    with database() as db:
        photo = db.one("SELECT image FROM photos WHERE id=? AND family_id=?", photo_id, family["id"])
    return send_file(io.BytesIO(photo["image"]), mimetype="image/jpeg") if photo else abort(404)


@app.get("/book/<key>/photo/<photo_id>")
def book_photo(key, photo_id):
    return send_photo(find_family(key, "book"), photo_id)


@app.get("/sit/<key>/photo/<photo_id>")
def sit_photo(key, photo_id):
    return send_photo(find_family(key, "sit"), photo_id)


def add_question(family, question, language, room=None, image=None, photo_id=None, parent_id=None, ask_now=None,
                 kind=None, dish=None):
    ask_now = ask_now or sarvam.phrase_question(family, question, language)
    with database() as db:
        photo_id = db.add("photos", family_id=family["id"], image=image)["id"] if image else photo_id
        return db.add("stories", family_id=family["id"], question=question, ask_now=ask_now, photo_id=photo_id,
                      parent_id=parent_id, asked_on_call=0, tender=0, kind=kind, dish=dish,
                      room=ROOM_OF.get(question, room), status="waiting", created=time.time(), changed=time.time())


def uploaded_photo():
    photo = request.files.get("photo")
    image = photo.read() if photo else None
    if image and not image.startswith(b"\xff\xd8\xff"):
        raise Problem("That file isn't a photo we can use. Try a different one.")
    return image


@app.post("/api/book/<key>/more/<story_id>")
def ask_more(key, story_id):
    """Pick up a finished story where it was left."""
    family = find_family(key, "book")
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=? AND status='done'", story_id, family["id"])
        if not story:
            abort(404)
        root = story["parent_id"] or story["id"]
        if db.one("SELECT id FROM stories WHERE parent_id=? AND status='waiting'", root):
            raise Problem("There is already a question waiting about this story.")
        earlier = thread_turns(db, story)
    spend(family)
    recipe = story["kind"] == "recipe"
    # A recipe card already lists what was never said, so ask that first.
    question = next(iter(read_letter(story)["recipe"].get("missing", [])), None) if recipe else None
    if question:
        ask_now = sarvam.phrase_question(family, question, family["asker_lang"])
    else:
        try:
            ask_now = sarvam.follow_up(family, [], earlier, (), False, recipe)
        except sarvam.Unclear:
            raise Problem(f"{family['elder']} seems to have covered everything. Ask on your next call instead.") from None
        question = sarvam.translate(ask_now, family["elder_lang"], family["asker_lang"])
    add_question(family, question, None, story["room"], photo_id=story["photo_id"], parent_id=root, ask_now=ask_now,
                 kind=story["kind"], dish=story["dish"])
    return jsonify(question=question)


@app.post("/api/book/<key>/photo-idea")
def photo_idea(key):
    family = find_family(key, "book")
    image = uploaded_photo()
    if not image:
        raise Problem("Choose a photo first.")
    spend(family)
    return jsonify(question=sarvam.suggest_photo_question(family, image))


@app.post("/api/book/<key>/dictate")
def dictate(key):
    family = find_family(key, "book")
    audio, mime = uploaded_clips()[0]
    spend(family)
    return jsonify(text=sarvam.dictate(audio, mime.split("/")[1], family["asker_lang"]))


@app.post("/api/book/<key>/paper")
def add_paper(key):
    """Start reading a photographed letter or recipe."""
    family = find_family(key, "book")
    image = uploaded_photo()
    if not image:
        raise Problem("Choose a photo first.")
    language = request.form.get("language")
    spend(family)
    job_id = sarvam.start_reading(image, language if language in LANGUAGES else family["elder_lang"])
    with database() as db:
        photo_id = db.add("photos", family_id=family["id"], image=image)["id"]
        db.add("papers", family_id=family["id"], photo_id=photo_id, job_id=job_id, status="reading",
               room="kitchen" if request.form.get("room") == "kitchen" else "cupboard", created=time.time())
    return jsonify(ok=True)


@app.post("/api/book/<key>/paper/<paper_id>")
def check_paper(key, paper_id):
    """See whether a paper has been read yet, and translate it when it has."""
    family = find_family(key, "book")
    with database() as db:
        paper = db.one("SELECT * FROM papers WHERE id=? AND family_id=? AND status='reading'", paper_id, family["id"])
    if not paper:
        return jsonify(ok=True)
    try:
        words = sarvam.finish_reading(paper["job_id"])
    except sarvam.Unclear:
        words = ""
    if words is None:
        return jsonify(ok=False)
    meaning, recipe = "", None
    if words:
        target = family["asker_lang"]
        source = next((code for code in (family["elder_lang"], target, *LANGUAGES) if sarvam.in_script(words, code)),
                      family["elder_lang"])
        recipe = sarvam.recipe_from(words, target) if paper["room"] == "kitchen" else None
        meaning = sarvam.meaning_of(words, source, target)
    with database() as db:
        db.run("UPDATE papers SET status=?, words=?, meaning=?, recipe=? WHERE id=?", "read" if words else "unreadable",
               words, meaning, json.dumps(recipe, ensure_ascii=False) if recipe else None, paper_id)
    return jsonify(ok=True)


@app.post("/api/book/<key>/paper/<paper_id>/ask")
def ask_about_paper(key, paper_id):
    """Show them the paper and ask about it."""
    family = find_family(key, "book")
    question = clean(request.form.get("question"), 300)
    with database() as db:
        paper = db.one("SELECT * FROM papers WHERE id=? AND family_id=?", paper_id, family["id"])
    if not paper or not question:
        raise Problem("Write a question first.")
    spend(family)
    add_question(family, question, family["asker_lang"], paper["room"], photo_id=paper["photo_id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/paper/<paper_id>/delete")
def delete_paper(key, paper_id):
    family = find_family(key, "book")
    with database() as db:
        paper = db.one("SELECT * FROM papers WHERE id=? AND family_id=?", paper_id, family["id"])
        if paper:
            db.run("DELETE FROM papers WHERE id=?", paper_id)
            if not db.one("SELECT id FROM stories WHERE photo_id=?", paper["photo_id"]):
                db.run("DELETE FROM photos WHERE id=?", paper["photo_id"])
    return jsonify(ok=True)


# ---- The day, told by the asker ----

@app.post("/api/book/<key>/moment")
def add_moment(key):
    family = find_family(key, "book")
    words = clean(request.form.get("words"), 500)
    if not words:
        raise Problem("Write or say what happened first.")
    with database() as db:
        if len(unsent_moments(db, family, "asker")) >= 30:
            raise Problem("That's a full day. Send it before adding more.")
        db.add("moments", family_id=family["id"], side="asker", words=words, at=clean(request.form.get("at"), 12),
               created=time.time())
    return jsonify(ok=True)


@app.post("/api/book/<key>/moment/<moment_id>/delete")
def delete_moment(key, moment_id):
    family = find_family(key, "book")
    with database() as db:
        db.run("DELETE FROM moments WHERE id=? AND family_id=? AND side='asker' AND day_id IS NULL",
               moment_id, family["id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/day")
def draft_day(key):
    """Put the day together so the asker can check it. Nothing is sent yet."""
    family = find_family(key, "book")
    with database() as db:
        moments = unsent_moments(db, family, "asker")
    if not moments:
        raise Problem("Add something from your day first.")
    spend(family)
    words = sarvam.narrate_day(family, "asker", moments)
    meaning = sarvam.meaning_of(words, family["elder_lang"], family["asker_lang"])
    audio = sarvam.speak(words, family["elder_lang"], family["asker_gender"])
    with database() as db:
        db.run("DELETE FROM days WHERE family_id=? AND side='asker' AND sent=0", family["id"])
        day = db.add("days", family_id=family["id"], side="asker", words=words, meaning=meaning, sent=0,
                     moment_ids=json.dumps([m["id"] for m in moments]), created=time.time())
    return jsonify(id=day["id"], words=words, meaning=meaning, audio=audio)


@app.post("/api/book/<key>/day/<day_id>/send")
def send_day(key, day_id):
    family = find_family(key, "book")
    with database() as db:
        sent = db.run("UPDATE days SET sent=1 WHERE id=? AND family_id=? AND side='asker' AND sent=0",
                      day_id, family["id"]).rowcount
        if not sent:
            raise Problem("This day has already been sent, or was changed. Put it together again.", 409)
        day = db.one("SELECT * FROM days WHERE id=?", day_id)
        for moment_id in json.loads(day["moment_ids"]):
            db.run("UPDATE moments SET day_id=? WHERE id=? AND family_id=?", day_id, moment_id, family["id"])
        db.add("messages", family_id=family["id"], words=day["words"], created=time.time())
    return jsonify(ok=True)


@app.post("/api/book/<key>/day/<day_id>/listen")
def listen_day(key, day_id):
    """Read a day they sent aloud in the asker's language. Made once, then reused."""
    family = find_family(key, "book")
    name = f"{family['id']} {day_id}"
    with database() as db:
        saved = db.one("SELECT line FROM spoken_lines WHERE id=?", name)
        day = db.one("SELECT * FROM days WHERE id=? AND family_id=? AND side='elder'", day_id, family["id"])
    if saved:
        return jsonify(json.loads(saved["line"]))
    if not day:
        abort(404)
    spend(family)
    made = {"audio": sarvam.speak(day["words"], family["asker_lang"], family["elder_gender"])}
    with database() as db:
        db.add("spoken_lines", id=name, family_id=family["id"], line=json.dumps(made))
    return jsonify(made)


@app.post("/api/book/<key>/day/<day_id>/delete")
def delete_day(key, day_id):
    family = find_family(key, "book")
    with database() as db:
        if db.one("SELECT id FROM days WHERE id=? AND family_id=?", day_id, family["id"]):
            db.run("DELETE FROM clips WHERE turn_id IN (SELECT id FROM moments WHERE day_id=?)", day_id)
            db.run("DELETE FROM moments WHERE day_id=?", day_id)
            db.run("DELETE FROM days WHERE id=?", day_id)
            db.run("DELETE FROM spoken_lines WHERE id=?", f"{family['id']} {day_id}")
    return jsonify(ok=True)


@app.post("/api/book/<key>/delete-house")
def delete_house(key):
    """Remove the family and everything they ever saved."""
    family = find_family(key, "book")
    with database() as db:
        for owner in ("stories", "moments"):
            told = "turns.id FROM turns JOIN stories ON stories.id=turns.story_id" if owner == "stories" else "id FROM moments"
            db.run(f"DELETE FROM clips WHERE turn_id IN (SELECT {told} WHERE family_id=?)", family["id"])
        db.run("DELETE FROM turns WHERE story_id IN (SELECT id FROM stories WHERE family_id=?)", family["id"])
        for table in ("stories", "moments", "messages", "people", "calls", "spoken_lines", "photos", "days", "papers"):
            db.run(f"DELETE FROM {table} WHERE family_id=?", family["id"])
        db.run("DELETE FROM families WHERE id=?", family["id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/new-link")
def new_link(key):
    """Switch off the old talking link and make a new one."""
    family = find_family(key, "book")
    sit_key = secrets.token_urlsafe(18)
    with database() as db:
        db.run("UPDATE families SET sit_key=? WHERE id=?", sit_key, family["id"])
    return jsonify(link=talking_link(sit_key, family["elder_lang"]), practice=url_for("sit", key=sit_key, practice="yes"))


@app.post("/api/book/<key>/question")
def ask(key):
    family = find_family(key, "book")
    question, room = clean(request.form.get("question"), 300), request.form.get("room")
    image = uploaded_photo()
    if image and not question:
        question = PHOTO_QUESTION
    if not question:
        raise Problem("Write a question first.")
    ours = question in ROOM_OF or question == PHOTO_QUESTION
    spend(family)
    add_question(family, question, "en-IN" if ours else family["asker_lang"],
                 "cupboard" if image else room if room in ROOMS else None, image)
    return jsonify(ok=True)


@app.post("/api/book/<key>/recipe")
def ask_recipe(key):
    """Ask them to explain a dish, or to choose the one they are known for."""
    family = find_family(key, "book")
    dish = clean(request.form.get("dish"), 80).rstrip("?.!")
    dish = dish[:1].upper() + dish[1:]
    question = RECIPE_QUESTION.format(dish=dish) if dish else RECIPE_CHOICE
    with database() as db:
        if db.one("SELECT id FROM stories WHERE family_id=? AND question=? AND status IN ('waiting','talking')",
                  family["id"], question):
            raise Problem("You have already asked for this one.")
    spend(family)
    ask_now = sarvam.phrase_question(family, question + RECIPE_ASK, "en-IN")
    add_question(family, question, None, "kitchen", ask_now=ask_now, kind="recipe", dish=dish or None)
    return jsonify(ok=True)


@app.post("/api/book/<key>/line/<story_id>")
def line(key, story_id):
    """The line to say on the next call. Made once, then reused."""
    family = find_family(key, "book")
    name = f"{family['id']} {story_id}"
    with database() as db:
        saved = db.one("SELECT line FROM spoken_lines WHERE id=?", name)
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=? AND status='done'", story_id, family["id"])
        turns = thread_turns(db, story) if story else []
    if saved:
        return jsonify(json.loads(saved["line"]))
    if not story and story_id != "first":
        abort(404)
    spend(family)
    made = sarvam.line_to_say(family, read_letter(story) if story else None, turns)
    with database() as db:
        db.run("DELETE FROM spoken_lines WHERE id=?", name)
        db.add("spoken_lines", id=name, family_id=family["id"], line=json.dumps(made, ensure_ascii=False))
    return jsonify(made)


@app.post("/api/book/<key>/film/<story_id>")
def make_film(key, story_id):
    """The storyboard for a story. Directed once, then reused, unless a new version is asked for."""
    family = find_family(key, "book")
    name = f"{family['id']} film {story_id}"
    with database() as db:
        saved = db.one("SELECT line FROM spoken_lines WHERE id=?", name)
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=? AND status='done'", story_id, family["id"])
        turns = db.all("SELECT * FROM turns WHERE story_id=? ORDER BY created", story_id)
    if not story:
        abort(404)
    if saved and not request.form.get("again"):
        return jsonify(json.loads(saved["line"]))
    spend(family)
    made = {"scenes": film.direct(family, turns, bool(story["tender"]))}
    with database() as db:
        db.run("DELETE FROM spoken_lines WHERE id=?", name)
        db.add("spoken_lines", id=name, family_id=family["id"], line=json.dumps(made, ensure_ascii=False))
    return jsonify(made)


# ---- The same story in another language, still in their voice. Only after they have said yes themselves. ----

VOICE_SAMPLE_BYTES = 1_500_000   # Sarvam takes up to 15 seconds; the page sends about 12


@app.post("/api/book/<key>/voice/ask")
def ask_for_voice(key):
    """Put the question to them the next time they open their link."""
    family = find_family(key, "book")
    with database() as db:
        db.run("UPDATE families SET voice_ok='asked' WHERE id=? AND voice_ok IS NULL", family["id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/voice/stop")
def stop_voice(key):
    """Take the permission back, and remove everything made with it."""
    family = find_family(key, "book")
    with database() as db:
        db.run("UPDATE families SET voice_ok=NULL WHERE id=?", family["id"])
        db.run("DELETE FROM spoken_lines WHERE family_id=? AND id LIKE ?", family["id"], "% voice %")
    return jsonify(ok=True)


@app.post("/api/sit/<key>/voice")
def answer_about_voice(key):
    """Without an answer, ask them out loud. With one, keep it."""
    family = find_family(key, "sit")
    reply = request.form.get("answer")
    if reply not in ("yes", "no"):
        spend(family)
        names = {side: sarvam.name_in(family["elder_lang"], family[side]) for side in ("elder", "asker")}
        return say(family, VOICE_ASK[family["elder_lang"]].format(**names))
    with database() as db:
        db.run("UPDATE families SET voice_ok=? WHERE id=? AND voice_ok='asked'", reply, family["id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/voice/<story_id>")
def story_in_their_voice(key, story_id):
    family = find_family(key, "book")
    language = request.form.get("language")
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=? AND status='done'", story_id, family["id"])
    if not story or language not in LANGUAGES:
        abort(404)
    if family["voice_ok"] != "yes" or story["tender"]:
        raise Problem(f"{family['elder']} hasn't said yes to this.", 403)
    name = f"{family['id']} voice {story_id} {language}"
    with database() as db:
        saved = db.one("SELECT line FROM spoken_lines WHERE id=?", name)
    if saved:
        return jsonify(json.loads(saved["line"]))
    upload = request.files.get("sample")
    if not upload:   # nothing made yet: the page answers by sending a sample of the recording
        return jsonify(words="", audio=[])
    sample = upload.read(VOICE_SAMPLE_BYTES + 1)
    if len(sample) > VOICE_SAMPLE_BYTES or sample[:4] != b"RIFF":
        raise Problem("That recording can't be used for this.")
    spend(family)
    words = sarvam.meaning_of(read_letter(story)["story"], family["asker_lang"], language)[:3000]
    made = {"words": words, "audio": sarvam.in_their_voice(words, language, sample)}
    with database() as db:
        db.run("DELETE FROM spoken_lines WHERE id=?", name)
        db.add("spoken_lines", id=name, family_id=family["id"], line=json.dumps(made, ensure_ascii=False))
    return jsonify(made)


INDIA = timezone(timedelta(hours=5, minutes=30))
NEWS_WAIT = 180   # seconds before we stop waiting for the agent


@app.post("/api/book/<key>/town-news")
def town_news(key):
    """What is happening in their town. Looked up once a day for each town and language, however many families ask."""
    family = find_family(key, "book")
    town, language = clean(request.form.get("town"), 60), family["asker_lang"]
    if len(town) < 2 or not all(unicodedata.category(letter)[0] in "LM" or letter in " ,.'()-\u200c\u200d" for letter in town):
        raise Problem("Write the name of their town or city.")
    today = datetime.now(INDIA).date()
    name = f"{today} v2 {language} {town.casefold()}"
    with database() as db:
        db.run("UPDATE families SET town=? WHERE id=?", town, family["id"])
        db.run("DELETE FROM town_news WHERE created<?", time.time() - 3 * 86400)
        saved = db.one("SELECT * FROM town_news WHERE id=?", name)
    if saved and saved["items"] is not None:
        return jsonify(items=json.loads(saved["items"]))
    if saved and time.time() - saved["created"] < NEWS_WAIT:
        try:
            items = news.finish(saved["job"], language, today)
        except sarvam.Unclear:
            with database() as db:
                db.run("DELETE FROM town_news WHERE id=?", name)
            raise Problem(f"Nothing could be looked up for {town} just now. Please try again later.", 502) from None
        if items is not None:
            with database() as db:
                db.run("UPDATE town_news SET items=? WHERE id=?", json.dumps(items, ensure_ascii=False), name)
            return jsonify(items=items)
        return jsonify(looking=True)
    if saved:
        with database() as db:
            db.run("DELETE FROM town_news WHERE id=?", name)
        raise Problem("That took too long. Please try again.", 504)
    spend(family)
    job = news.start(town, language, today.strftime("%-d %B %Y"))
    with database() as db:
        db.run("INSERT INTO town_news (id, job, created) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING", name, job, time.time())
    return jsonify(looking=True)


@app.post("/api/book/<key>/call")
def log_call(key):
    family = find_family(key, "book")
    with database() as db:
        db.add("calls", family_id=family["id"], note=clean(request.form.get("note"), 500), created=time.time())
        for story_id in request.form.getlist("asked"):
            db.run("UPDATE stories SET asked_on_call=1 WHERE id=? AND family_id=?", story_id, family["id"])
    return jsonify(ok=True)


@app.get("/book/<key>/reminder.ics")
def reminder(key):
    """A weekly calendar reminder, in the phone's own time zone."""
    family = find_family(key, "book")
    day, at = request.args.get("day", ""), request.args.get("time", "")
    days = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
    if day not in days or not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", at):
        raise Problem("Choose a day and a time.")
    today = date.today()
    first = today + timedelta((days.index(day) - today.weekday()) % 7)
    elder = re.sub(r"([\\;,])", r"\\\1", family["elder"])
    text = "\r\n".join([
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ghar Ki Baat//EN", "BEGIN:VEVENT",
        f"UID:{family['id']}@ghar-ki-baat", f"DTSTAMP:{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}",
        f"DTSTART:{first:%Y%m%d}T{at.replace(':', '')}00", "DURATION:PT20M", f"RRULE:FREQ=WEEKLY;BYDAY={day}",
        f"SUMMARY:Call {elder}", "BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:Call {elder}", "TRIGGER:PT0M",
        "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""])
    return Response(text, mimetype="text/calendar",
                    headers={"Content-Disposition": "attachment; filename=weekly-call.ics"})


@app.post("/api/book/<key>/person/<person_id>")
def person(key, person_id):
    """Correct who someone is, or take them off the wall."""
    family = find_family(key, "book")
    with database() as db:
        if request.form.get("remove"):
            db.run("DELETE FROM people WHERE id=? AND family_id=?", person_id, family["id"])
        else:
            db.run("UPDATE people SET name=?, who=? WHERE id=? AND family_id=?", clean(request.form.get("name"), 60)
                   or "Someone", clean(request.form.get("who"), 80), person_id, family["id"])
    return jsonify(ok=True)


@app.post("/api/book/<key>/message")
def message(key):
    family = find_family(key, "book")
    words = clean(request.form.get("message"), 400)
    if not words:
        raise Problem("Write a message first.")
    spend(family)
    translated = sarvam.translate(words, family["asker_lang"], family["elder_lang"], family["asker_gender"])
    with database() as db:
        # A slow connection can send the same message twice. She should still hear it once.
        if not db.one("SELECT id FROM messages WHERE family_id=? AND words=? AND played=0", family["id"], translated):
            db.add("messages", family_id=family["id"], words=translated, created=time.time())
    return jsonify(ok=True)


@app.post("/api/book/<key>/delete/<story_id>")
def delete(key, story_id):
    family = find_family(key, "book")
    with database() as db:
        story = db.one("SELECT * FROM stories WHERE id=? AND family_id=?", story_id, family["id"])
        if story:
            if not (db.one("SELECT id FROM papers WHERE photo_id=?", story["photo_id"]) or db.one(
                    "SELECT id FROM stories WHERE photo_id=? AND id<>?", story["photo_id"], story_id)):
                db.run("DELETE FROM photos WHERE id=?", story["photo_id"])
            db.run("DELETE FROM people WHERE story_id=?", story_id)
            db.run("DELETE FROM spoken_lines WHERE id IN (?, ?)", f"{family['id']} {story_id}",
                   f"{family['id']} film {story_id}")
            db.run("DELETE FROM spoken_lines WHERE family_id=? AND id LIKE ?", family["id"], f"% voice {story_id} %")
            db.run("DELETE FROM clips WHERE turn_id IN (SELECT id FROM turns WHERE story_id=?)", story_id)
            db.run("DELETE FROM turns WHERE story_id=?", story_id)
            db.run("DELETE FROM stories WHERE id=?", story_id)
    return jsonify(ok=True)


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)))
