"""Run: SARVAM_API_KEY=test .venv/bin/python -m pytest (Sarvam is replaced by simple stand-ins)."""
import io
import os
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).parents[1]))
os.environ.setdefault("SQLITE_PATH", "/tmp/ghar-ki-baat-test.db")

import app as web  # noqa: E402
import sarvam  # noqa: E402

LETTER = {"title": "T", "story": "S", "quote": "", "quote_meaning": "", "ask_next": "Q?", "room": "kitchen",
          "people": [{"name": "Savitri", "who": "a friend"}, {"name": "Dadi", "who": "me"}], "recipe": None}


@pytest.fixture
def family(monkeypatch):
    monkeypatch.setattr(sarvam, "hear", lambda clips, language: "we had a mango tree")
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: text)
    monkeypatch.setattr(sarvam, "meaning_of", lambda text, source, target: text)
    monkeypatch.setattr(sarvam, "phrase_question", lambda family, question, source: question)
    monkeypatch.setattr(sarvam, "name_in", lambda language, name: name)
    monkeypatch.setattr(sarvam, "speak", lambda text, language, gender=None: f"{gender}:{text}")
    monkeypatch.setattr(sarvam, "follow_up", lambda family, turns, *rest: f"follow up {len(turns)}?")
    monkeypatch.setattr(sarvam, "notice", lambda heard: {"tender": False, "stop": False})
    monkeypatch.setattr(sarvam, "write_letter", lambda family, turns: LETTER)
    monkeypatch.setattr(sarvam, "frame_recipe", lambda family, turns, dish: {"dish": dish, "steps": [t["heard"] for t in turns],
                                                                           "missing": ["How much milk?"]})
    monkeypatch.setattr(web, "TOTAL_LIMIT", 10**9)
    return start()


def start(**extra):
    browser = web.app.test_client()
    page = browser.post("/families", data={"asker": "Aayan", "elder": "Dadi", "asker_lang": "en-IN", "elder_lang": "hi-IN", **extra})
    book = page.location.rsplit("/", 1)[1]
    return browser, book, web.find_family(book, "book")["sit_key"]


def answer(browser, sit, story):
    return browser.post(f"/api/sit/{sit}/answer", data={"story": story, "audio": (io.BytesIO(b"sound"), "a", "audio/webm")})


def test_three_answers_become_a_letter(family):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    assert [answer(browser, sit, story).json["done"] for _ in range(3)] == [False, False, True]
    assert browser.post(f"/api/sit/{sit}/letter/{story}").json["ok"]
    saved = browser.get(f"/api/book/{book}").json["stories"][0]
    assert saved["status"] == "done" and saved["letter"] == LETTER and len(saved["turns"]) == 3
    assert browser.get(saved["turns"][0]["clips"][0]).data == b"sound"


def test_answer_is_kept_when_the_follow_up_fails(family, monkeypatch):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]

    def offline(*_):
        raise httpx.ConnectError("offline")
    monkeypatch.setattr(sarvam, "follow_up", offline)
    monkeypatch.setattr(sarvam, "speak", offline)
    assert answer(browser, sit, story).json["done"] is True
    assert browser.get(f"/api/book/{book}").json["stories"][0]["turns"][0]["heard"] == "we had a mango tree"


def test_failed_letter_can_be_written_again(family, monkeypatch):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    answer(browser, sit, story)
    browser.post(f"/api/sit/{sit}/finish", data={"story": story})

    def unusable(*_):
        raise sarvam.Unclear
    monkeypatch.setattr(sarvam, "write_letter", unusable)
    assert browser.post(f"/api/book/{book}/letter/{story}").status_code == 422
    monkeypatch.setattr(sarvam, "write_letter", lambda *_: LETTER)
    browser.post(f"/api/book/{book}/letter/{story}")
    assert browser.get(f"/api/book/{book}").json["stories"][0]["status"] == "done"


def test_daily_limit_stops_spending(family, monkeypatch):
    browser, _, sit = family
    monkeypatch.setattr(web, "FAMILY_LIMIT", 1)
    assert browser.post(f"/api/sit/{sit}/begin").status_code == 200
    assert browser.post(f"/api/sit/{sit}/begin").status_code == 429


def test_families_cannot_reach_each_other(family):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    answer(browser, sit, story)
    clip = browser.get(f"/api/book/{book}").json["stories"][0]["turns"][0]["clips"][0]
    _, other_book, other_sit = start()
    assert browser.get(clip.replace(book, other_book)).status_code == 404
    assert answer(browser, other_sit, story).status_code == 409
    browser.post(f"/api/book/{other_book}/delete/{story}")
    assert browser.get(clip).status_code == 200
    browser.post(f"/api/book/{book}/delete/{story}")
    assert browser.get(clip).status_code == 404


def test_invented_quotes_are_rejected():
    turns = [{"heard": "सावित्री शाम तक पेड़ पर ही बैठी रही।"}]
    assert sarvam._was_said("सावित्री शाम तक, पेड़ पर ही", turns)
    assert not sarvam._was_said("सावित्री घर चली गई", turns)
    assert not sarvam._was_said("", turns)
    assert sarvam._nearest_sentence("सावित्री पेड़ पर बैठी", [{"heard": "मुझे याद है। सावित्री शाम तक पेड़ पर ही बैठी रही।"}]) == turns[0]["heard"]


def test_wrong_language_is_noticed():
    assert sarvam.in_script("Savitri और the mango tree behind our school", "en-IN")
    assert not sarvam.in_script("जब मैं छोटी थी", "en-IN")
    assert sarvam.in_script("ஒரு மாமரம் இருந்தது", "ta-IN")
    assert not sarvam.in_script("There was a tree", "ta-IN")


FAMILY = {"elder": "Dadi", "asker": "Aayan", "elder_lang": "hi-IN", "asker_lang": "en-IN"}
TURNS = [{"question": "क्या याद है?", "heard": "मुझे याद है। सावित्री शाम तक पेड़ पर ही बैठी रही।"}]
REPLY = """**TITLE:** The mango tree
STORY: I remember it.

Savitri stayed in the tree.
QUOTE: "सावित्री शाम तक पेड़ पर ही बैठी रही।"
PEOPLE: Savitri = a friend; Ravi = the watchman
CALL: How did Savitri get down?"""


def test_letter_is_read_from_the_reply(monkeypatch):
    monkeypatch.setattr(sarvam, "ask_model", lambda *args, **options: REPLY)
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: f"English: {text}")
    letter = sarvam.write_letter(FAMILY, TURNS)
    assert letter["title"] == "The mango tree" and letter["story"].count("\n\n") == 1
    assert letter["quote"] == "सावित्री शाम तक पेड़ पर ही बैठी रही।"
    assert [p["name"] for p in letter["people"]] == ["Savitri", "Ravi"]
    assert letter["ask_next"] == "How did Savitri get down?"


def test_there_is_always_a_letter(monkeypatch):
    monkeypatch.setattr(sarvam, "ask_model", lambda *args, **options: "")
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: "In English")
    letter = sarvam.write_letter(FAMILY, TURNS)
    assert letter["story"] == "In English" and letter["title"] and letter["ask_next"] and letter["quote"]


def test_house_fills_from_a_story(family):
    browser, book, sit = family
    for _ in range(2):  # the second story mentions the same person
        story = browser.post(f"/api/sit/{sit}/begin").json["story"]
        answer(browser, sit, story)
        browser.post(f"/api/sit/{sit}/finish", data={"story": story})
        browser.post(f"/api/sit/{sit}/letter/{story}")
    house = browser.get(f"/api/book/{book}").json
    assert [p["name"] for p in house["people"]] == ["Savitri"]
    assert {s["room"] for s in house["stories"]} == {"kitchen", "courtyard"}
    browser.post(f"/api/book/{book}/person/{house['people'][0]['id']}", data={"name": "Savitri", "who": "best friend"})
    browser.post(f"/api/book/{book}/call", data={"note": "She laughed", "asked": story})
    house = browser.get(f"/api/book/{book}").json
    assert house["people"][0]["who"] == "best friend" and house["calls"][0]["note"] == "She laughed"
    assert [s["asked_on_call"] for s in house["stories"]] == [True, False]


def test_photo_reaches_the_grandparent(family):
    browser, book, sit = family
    send = {"question": "Who is this?", "photo": (io.BytesIO(b"\xff\xd8\xffphoto"), "a.jpg")}
    assert browser.post(f"/api/book/{book}/question", data=send).status_code == 200
    asked = browser.post(f"/api/sit/{sit}/begin").json
    assert asked["question"] == "Who is this?" and browser.get(asked["photo"]).data == b"\xff\xd8\xffphoto"
    _, other_book, _ = start()
    assert browser.get(asked["photo"].replace(f"sit/{sit}", f"book/{other_book}")).status_code == 404
    bad = {"question": "Q", "photo": (io.BytesIO(b"<svg onload=x>"), "a.jpg")}
    assert browser.post(f"/api/book/{book}/question", data=bad).status_code == 422


def test_line_to_say_is_made_once(family, monkeypatch):
    browser, book, _ = family
    made = []
    monkeypatch.setattr(sarvam, "line_to_say", lambda family, letter, turns: made.append(1) or {"words": "नमस्ते"})
    for _ in range(2):
        assert browser.post(f"/api/book/{book}/line/first").json == {"words": "नमस्ते"}
    assert len(made) == 1
    assert browser.post(f"/api/book/{book}/line/unknown").status_code == 404


def test_reminder_checks_its_input(family):
    browser, book, _ = family
    assert b"BYDAY=SU" in browser.get(f"/book/{book}/reminder.ics?day=SU&time=19:00").data
    assert browser.get(f"/book/{book}/reminder.ics?day=SU&time=99:00").status_code == 422


def test_recipe_and_room_are_read():
    letter = sarvam._read_letter(REPLY + "\nRECIPE: Kheer | milk; one fist of rice | boil; stir\nROOM: Kitchen (food)")
    assert letter["recipe"] == {"dish": "Kheer", "ingredients": ["milk", "one fist of rice"], "steps": ["boil", "stir"]}
    assert letter["room"] == "kitchen"
    assert sarvam._read_letter(REPLY + "\nRECIPE: none\nROOM: garden")["recipe"] is None


def test_my_day_is_checked_then_heard(family, monkeypatch):
    browser, _, _ = family
    browser, book, sit = start(asker_gender="Male")
    monkeypatch.setattr(sarvam, "narrate_day", lambda family, side, notes: f"{side}: " + ", ".join(m["words"] for m in notes))
    for words in ("missed the bus", "won the match"):
        browser.post(f"/api/book/{book}/moment", data={"words": words, "at": "8:40 am"})
    draft = browser.post(f"/api/book/{book}/day").json
    assert draft["words"] == "asker: missed the bus, won the match"
    assert browser.get(f"/api/book/{book}").json["unplayed"] == 0  # nothing is sent before it is approved
    assert browser.post(f"/api/book/{book}/day/{draft['id']}/send").status_code == 200
    assert browser.post(f"/api/book/{book}/day/{draft['id']}/send").status_code == 409
    house = browser.get(f"/api/book/{book}").json
    assert house["moments"] == [] and house["unplayed"] == 1
    heard = browser.post(f"/api/sit/{sit}/begin").json
    assert heard["before"][-1] == "Male:asker: missed the bus, won the match"
    assert browser.post(f"/api/sit/{sit}/begin").json["before"] == []


def test_their_day_stays_private_until_sent(family, monkeypatch):
    browser, book, sit = family
    monkeypatch.setattr(sarvam, "narrate_day", lambda family, side, notes: "I watered the tulsi")
    assert browser.post(f"/api/sit/{sit}/day").status_code == 422
    browser.post(f"/api/sit/{sit}/moment", data={"audio": (io.BytesIO(b"tulsi"), "a", "audio/webm")})
    house = browser.get(f"/api/book/{book}").json
    assert house["days"] == [] and house["moments"] == []
    browser.post(f"/api/sit/{sit}/day")
    day = browser.get(f"/api/book/{book}").json["days"][0]
    assert day["words"] == "I watered the tulsi" and browser.get(day["clips"][0]).data == b"tulsi"
    browser.post(f"/api/book/{book}/day/{day['id']}/delete")
    assert browser.get(day["clips"][0]).status_code == 404


def test_a_story_can_be_picked_up_again(family, monkeypatch):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    answer(browser, sit, story)
    browser.post(f"/api/sit/{sit}/finish", data={"story": story})
    browser.post(f"/api/sit/{sit}/letter/{story}")
    seen = []
    monkeypatch.setattr(sarvam, "follow_up", lambda family, turns, earlier=(), *rest: seen.append(len(earlier)) or "And then?")
    assert browser.post(f"/api/book/{book}/more/{story}").json == {"question": "And then?"}
    assert browser.post(f"/api/book/{book}/more/{story}").status_code == 422
    again = browser.post(f"/api/sit/{sit}/begin").json
    assert again["question"] == "And then?"
    answer(browser, sit, again["story"])
    assert seen == [1, 1]  # the earlier answer was remembered both times
    assert browser.get(f"/api/book/{book}").json["stories"][0]["parent"] == story


def test_stopping_and_painful_memories_are_respected(family, monkeypatch):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    monkeypatch.setattr(sarvam, "notice", lambda heard: {"tender": True, "stop": True})
    assert answer(browser, sit, story).json["done"] is True
    assert browser.get(f"/api/book/{book}").json["stories"][0]["tender"] is True


def test_prism_being_down_changes_nothing(monkeypatch):
    def broken():
        raise httpx.ConnectError("offline")
    monkeypatch.setattr(sarvam, "client", broken)
    assert sarvam.notice("anything") == {"tender": False, "stop": False}


def test_old_letter_is_read_once_ready(family, monkeypatch):
    browser, book, sit = family
    words = iter([None, "प्रिय बेटी"])
    monkeypatch.setattr(sarvam, "start_reading", lambda image, language: "job")
    monkeypatch.setattr(sarvam, "finish_reading", lambda job: next(words))
    browser.post(f"/api/book/{book}/paper", data={"photo": (io.BytesIO(b"\xff\xd8\xffpage"), "p.jpg")})
    paper = browser.get(f"/api/book/{book}").json["papers"][0]
    assert browser.post(f"/api/book/{book}/paper/{paper['id']}").json == {"ok": False}
    assert browser.post(f"/api/book/{book}/paper/{paper['id']}").json == {"ok": True}
    assert browser.get(f"/api/book/{book}").json["papers"][0]["words"] == "प्रिय बेटी"
    browser.post(f"/api/book/{book}/paper/{paper['id']}/ask", data={"question": "Who wrote this?"})
    browser.post(f"/api/book/{book}/paper/{paper['id']}/delete")
    assert browser.get(browser.post(f"/api/sit/{sit}/begin").json["photo"]).status_code == 200


def test_new_link_switches_off_the_old_one(family):
    browser, book, sit = family
    link = browser.post(f"/api/book/{book}/new-link").json["link"]
    assert browser.get(f"/sit/{sit}").status_code == 404
    assert browser.get(link).status_code == 200


def test_questions_suit_the_relation(family):
    browser, book, sit = start(relation="friend")
    assert browser.post(f"/api/sit/{sit}/begin").json["question"] == "What do you cook when you miss home?"
    assert b"your wedding day" not in browser.get(f"/book/{book}").data


def test_database_address_forms(monkeypatch):
    import store
    monkeypatch.delenv("PGHOST", raising=False)
    assert store.address("postgresql://me:pw@host/db") == {"conninfo": "postgresql://me:pw@host/db"}
    assert store.address("me:pw@host/db") == {"conninfo": "postgresql://me:pw@host/db"}
    with pytest.raises(SystemExit) as error:
        store.address("secretpw")
    assert "secretpw" not in str(error.value)
    monkeypatch.setenv("PGHOST", "host")
    assert store.address("secretpw") == {"password": "secretpw"}


PLAN = """SCENE | 1 | school | day | clear | girl Savitri climb; girl Me stand; robot X fly | mango tree; spaceship | A tree.
nonsense
SCENE | 2-9 | moon | midnight | snow | none | none | She stayed."""


def test_film_covers_everything_and_shows_only_what_can_be_drawn(monkeypatch):
    import film
    monkeypatch.setattr(sarvam, "ask_model", lambda *args, **options: PLAN)
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: f"English: {text}")
    turns = [{"heard": "एक पेड़ था। सावित्री चढ़ी। वह बैठी रही।"}, {"heard": "फिर शाम हुई।"}]
    scenes = film.direct(FAMILY, turns)
    assert [(s["turn"], s["place"], s["time"]) for s in scenes] == [(0, "school", "day"), (0, "village", "day"),
                                                                   (1, "village", "day")]
    assert [p["name"] for p in scenes[0]["people"]] == ["Savitri", "Me"] and scenes[0]["things"] == ["mango tree"]
    assert scenes[0]["start"] == 0 and scenes[1]["end"] == 1 and scenes[0]["end"] == scenes[1]["start"]
    assert scenes[2]["caption"] == "English: फिर शाम हुई।"


def test_there_is_a_film_even_without_the_director(monkeypatch):
    import film

    def offline(*args, **options):
        raise httpx.ConnectError("offline")
    monkeypatch.setattr(sarvam, "ask_model", offline)
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: "Caption")
    scenes = film.direct(FAMILY, [{"heard": "एक पेड़ था। सावित्री चढ़ी।"}])
    assert len(scenes) == 1 and scenes[0]["caption"] == "Caption" and scenes[0]["end"] == 1


@pytest.mark.parametrize("pasted", ["postgresql://u:p@h/d?sslmode=require", "psql 'postgresql://u:p@h/d?sslmode=require'",
                                    "DATABASE_URL='postgresql://u:p@h/d?sslmode=require'"])
def test_database_address_is_found_in_whatever_was_pasted(pasted):
    import store
    assert store.address(pasted) == {"conninfo": "postgresql://u:p@h/d?sslmode=require"}


def test_front_pages_are_built_and_talk_to_the_app(family, monkeypatch, tmp_path):
    import build_site
    build_site.build(tmp_path / "site", "https://app.example")
    assert 'data-backend="https://app.example"' in (tmp_path / "site/index.html").read_text()
    assert "hi-IN" in (tmp_path / "site/open/index.html").read_text()
    monkeypatch.setattr(web, "FRONTEND", "https://front.example")
    browser = web.app.test_client()
    assert browser.get("/").location == "https://front.example/"
    assert browser.get("/awake").headers["Access-Control-Allow-Origin"] == "https://front.example"
    made = browser.post("/families", headers={"Accept": "application/json"}, data={
        "asker": "Riya", "elder": "Dadi", "asker_lang": "en-IN", "elder_lang": "hi-IN"})
    page = browser.get(f"/book/{made.json['key']}")
    assert b"https://front.example/open/#sit/" in page.data and b"/hi-IN" in page.data
    assert "Access-Control-Allow-Origin" not in page.headers


def test_recipe_is_asked_for_and_built_over_visits(family):
    browser, book, sit = family
    assert browser.post(f"/api/book/{book}/recipe", data={"dish": "Kheer?"}).json == {"ok": True}
    assert browser.post(f"/api/book/{book}/recipe", data={"dish": "Kheer"}).status_code == 422
    story = browser.post(f"/api/sit/{sit}/begin").json
    assert story["question"].startswith("How do you make Kheer? Please explain")
    for n in range(5):
        done = answer(browser, sit, story["story"]).json["done"]
        assert done == (n == 4)
    browser.post(f"/api/sit/{sit}/letter/{story['story']}")
    told = browser.get(f"/api/book/{book}").json["stories"][0]
    assert told["kind"] == "recipe" and told["room"] == "kitchen" and len(told["letter"]["recipe"]["steps"]) == 5
    browser.post(f"/api/book/{book}/more/{story['story']}")
    again = browser.post(f"/api/sit/{sit}/begin").json
    assert again["question"] == "How much milk?"  # the gap shown on the card
    again = again["story"]
    answer(browser, sit, again)
    browser.post(f"/api/sit/{sit}/finish", data={"story": again})
    browser.post(f"/api/sit/{sit}/letter/{again}")
    told = browser.get(f"/api/book/{book}").json["stories"][0]
    assert told["dish"] == "Kheer" and len(told["letter"]["recipe"]["steps"]) == 6


FRAMED = """**DISH:** Kheer
SERVES: none
TIME: None.
INGREDIENTS:
- one fist of rice
- milk
STEPS:
1. Boil the milk slowly.
2. Add the rice.
TIPS: none
MISSING:
- How much milk?"""


def test_framed_recipe_is_read(monkeypatch):
    recipe = sarvam._read_framed(FRAMED)
    assert recipe == {"dish": "Kheer", "serves": "", "time": "", "ingredients": ["one fist of rice", "milk"],
                      "steps": ["Boil the milk slowly.", "Add the rice."], "tips": [], "missing": ["How much milk?"]}
    monkeypatch.setattr(sarvam, "ask_model", lambda *a, **k: "")
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: f"[{text}]")
    made = sarvam.frame_recipe({"elder": "Dadi", "elder_lang": "hi-IN", "asker_lang": "en-IN"},
                               [{"question": "q", "heard": "दूध उबालो। चावल डालो।"}], "Kheer")
    assert made["steps"] == ["[दूध उबालो।]", "[चावल डालो।]"] and made["dish"] == "Kheer"


def test_words_left_in_their_script_are_translated(monkeypatch):
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: f"<{text}>")
    assert sarvam._all_in("आधा छोटा कटोरा sugar", "hi-IN", "en-IN") == "<आधा छोटा कटोरा> sugar"
    assert sarvam._all_in("1 मुट्ठी चावल", "hi-IN", "mr-IN") == "1 मुट्ठी चावल"


def test_recipe_questions_already_answered_are_not_asked(monkeypatch):
    asked = iter(["कितना चावल?", "कितनी चीनी?"])
    monkeypatch.setattr(sarvam, "ask_model", lambda *a, **k: next(asked))
    monkeypatch.setattr(sarvam, "already_answered", lambda questions, turns: [q for q in questions if "चावल" in q])
    family = {"elder": "Dadi", "asker": "Riya", "elder_lang": "hi-IN", "asker_lang": "en-IN"}
    turns = [{"question": "q", "heard": "एक मुट्ठी चावल"}]
    assert sarvam.follow_up(family, turns, recipe=True) == "कितनी चीनी?"
    monkeypatch.setattr(sarvam, "ask_model", lambda *a, **k: "कितना चावल?")
    with pytest.raises(sarvam.Unclear):
        sarvam.follow_up(family, turns, recipe=True)


def test_sleeping_database_gives_a_kind_answer(family, monkeypatch):
    import psycopg

    def asleep():
        raise psycopg.OperationalError("secret-host refused")
    monkeypatch.setattr(web, "database", asleep)
    reply = family[0].get("/awake")
    assert reply.status_code == 503 and "secret" not in reply.text


def test_deleting_a_house_removes_everything(family):
    browser, book, sit = family
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    answer(browser, sit, story)
    browser.post(f"/api/book/{book}/moment", data={"words": "Rain", "at": "9 am"})
    from store import database
    owner = web.find_family(book, "book")["id"]

    def sizes(db):
        return [db.one(f"SELECT count(*) AS n FROM {table}")["n"] for table in ("clips", "turns")]
    with database() as db:
        before = sizes(db)
    assert browser.post(f"/api/book/{book}/delete-house").json == {"ok": True}
    with database() as db:
        assert sizes(db) == [n - 1 for n in before]
        assert not db.one("SELECT id FROM stories WHERE family_id=?", owner)
        assert not db.one("SELECT id FROM moments WHERE family_id=?", owner)
    page = browser.get(f"/book/{book}")
    assert page.status_code == 404 and "This house isn" in page.text
    assert browser.get(f"/api/book/{book}").json["error"]


def test_open_pages(family):
    browser = family[0]
    assert "A computer voice stands in" in browser.get("/example/").text
    assert "Delete this house" in browser.get("/privacy/").text
    house = browser.get("/static/example/house.json").get_json(force=True)
    for story in house["stories"]:
        for turn in story["turns"]:
            assert all(browser.get(clip).status_code == 200 for clip in turn["clips"])


def test_the_best_call_line_is_chosen(monkeypatch):
    class Prism:
        class decisions:
            create = staticmethod(lambda **k: type("R", (), {"answers": {
                "q0": type("A", (), {"noul": 0.2}), "q1": type("A", (), {"noul": scores[0]})}}))
    monkeypatch.setattr(sarvam, "client", Prism)
    scores = [0.9]
    assert sarvam.best_line(["race?", "kho kho!"], "kho kho", "Hindi") == "kho kho!"
    scores = [0.1]
    assert sarvam.best_line(["race?", "kho kho!"], "kho kho", "Hindi") == ""


def test_a_day_never_gains_events(monkeypatch):
    family = {"asker": "Riya", "elder": "Dadi", "asker_lang": "en-IN", "elder_lang": "hi-IN", "asker_gender": "Female",
              "elder_gender": "Female", "relation": "grandparent"}
    seen = []
    monkeypatch.setattr(sarvam, "ask_model", lambda model, system, words, **k: seen.append(words) or "दादी, मैं बाज़ार गई।")
    monkeypatch.setattr(sarvam, "translate", lambda text, *a: text)
    monkeypatch.setattr(sarvam, "adds_events", lambda told, notes: True)
    told = sarvam.narrate_day(family, "asker", [{"at": "6 pm", "words": "We won the match"}])
    assert told == "Dadi, here is my day. We won the match. How was your day?"
    assert seen[0] == "- In the evening: We won the match" and len(seen) == 3
    assert [sarvam._part_of_day(at) for at in ("8:40 am", "12:15 pm", "11 pm", None)] == [
        "In the morning: ", "In the afternoon: ", "In the night: ", ""]


def test_a_message_sent_twice_is_heard_once(family):
    browser, book, sit = family
    for _ in range(2):
        assert browser.post(f"/api/book/{book}/message", data={"message": "I made kheer!"}).json["ok"]
    assert sum("I made kheer!" in part for part in browser.post(f"/api/sit/{sit}/begin").json["before"]) == 1


def test_meaning_falls_back_when_the_reply_is_unusable(monkeypatch):
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target, gender=None: "from Mayura")
    letter = "आम के पेड़ पर बौर आया है।"
    for reply, wanted in (("The mango tree has blossomed.", "The mango tree has blossomed."), (letter, "from Mayura"),
                          ("", "from Mayura"), ("word " * 100, "from Mayura")):
        monkeypatch.setattr(sarvam, "ask_model", lambda *a, reply=reply, **k: reply)
        assert sarvam.meaning_of(letter, "hi-IN", "en-IN") == wanted


def test_a_changed_amount_is_written_again(monkeypatch):
    cards = iter([FRAMED, FRAMED.replace("one fist of rice", "half a fist of rice")])
    monkeypatch.setattr(sarvam, "ask_model", lambda *a, **k: next(cards))
    monkeypatch.setattr(sarvam, "already_answered", lambda questions, turns: [])
    monkeypatch.setattr(sarvam, "wrong_amount", lambda items, turns: "one fist of rice" in items)
    made = sarvam.frame_recipe({"elder": "Dadi", "elder_lang": "hi-IN", "asker_lang": "en-IN"},
                               [{"question": "q", "heard": "आधी मुट्ठी चावल"}], "Kheer")
    assert made["ingredients"][0] == "half a fist of rice"


def test_the_call_line_uses_the_name_they_are_called_by(monkeypatch):
    lines = iter(["दादा, खीर की बात अच्छी लगी!", "दादी, खीर की बात अच्छी लगी!", "दादा, आगे क्या हुआ?"])
    monkeypatch.setattr(sarvam, "name_in", lambda language, name: "दादी")
    monkeypatch.setattr(sarvam, "ask_model", lambda *a, **k: next(lines))
    monkeypatch.setattr(sarvam, "best_line", lambda lines, story, language: lines[0])
    monkeypatch.setattr(sarvam, "speak", lambda *a: "")
    monkeypatch.setattr(sarvam, "client", lambda: type("C", (), {"text": type("T", (), {"transliterate": staticmethod(
        lambda **k: type("R", (), {"transliterated_text": "x"}))})})())
    monkeypatch.setattr(sarvam, "meaning_of", lambda text, source, target: text)
    family = {"elder": "Dadi", "asker": "Aayan", "elder_lang": "hi-IN", "asker_lang": "en-IN"}
    made = sarvam.line_to_say(family, {"story": "s"}, [{"heard": "खीर"}])
    assert made["words"].startswith("दादी")


def test_a_voice_is_copied_only_after_they_say_yes(family, monkeypatch):
    browser, book, sit = family
    made = []
    monkeypatch.setattr(sarvam, "in_their_voice", lambda text, language, sample: made.append(language) or ["mp3"])
    story = browser.post(f"/api/sit/{sit}/begin").json["story"]
    answer(browser, sit, story)
    browser.post(f"/api/sit/{sit}/finish", data={"story": story})
    browser.post(f"/api/book/{book}/letter/{story}")

    def ask(sample=b"RIFFsound", **extra):
        return browser.post(f"/api/book/{book}/voice/{story}", data={
            "language": "ta-IN", **({"sample": (io.BytesIO(sample), "s.wav")} if sample else {}), **extra})
    assert ask().status_code == 403
    browser.post(f"/api/sit/{sit}/voice", data={"answer": "yes"})   # nobody asked, so nothing changes
    assert ask().status_code == 403
    browser.post(f"/api/book/{book}/voice/ask")
    assert b'data-ask="voice"' in browser.get(f"/sit/{sit}").data
    assert "आपकी आवाज़ की नकल" in browser.post(f"/api/sit/{sit}/voice").json["text"]
    browser.post(f"/api/sit/{sit}/voice", data={"answer": "yes"})
    assert ask(sample=None).json["audio"] == [] and ask(sample=b"other").status_code == 422
    assert ask().json == {"words": "S", "audio": ["mp3"]} == ask(sample=None).json and made == ["ta-IN"]
    browser.post(f"/api/book/{book}/voice/stop")
    assert ask().status_code == 403
    with web.database() as db:
        assert not db.all("SELECT id FROM spoken_lines WHERE id LIKE '% voice %' AND family_id=?",
                          web.find_family(book, "book")["id"])


def test_no_means_no(family):
    browser, book, sit = family
    browser.post(f"/api/book/{book}/voice/ask")
    browser.post(f"/api/sit/{sit}/voice", data={"answer": "no"})
    browser.post(f"/api/book/{book}/voice/ask")   # asking again doesn't bring the question back
    assert browser.get(f"/api/book/{book}").json["voice"] == "no"
    assert b'data-ask="voice"' not in browser.get(f"/sit/{sit}").data


def test_the_permission_question_exists_in_every_language():
    assert set(web.VOICE_ASK) == set(web.LANGUAGES)
    assert all("{elder}" in words and "{asker}" in words for words in web.VOICE_ASK.values())


def test_a_live_conversation_is_kept_as_it_happens(family, monkeypatch):
    browser, book, sit = family
    assert b'id="chat"' not in browser.get(f"/sit/{sit}").data   # no Voice Agent, no button
    for name in ("ORG", "WORKSPACE", "APP", "KEY"):
        monkeypatch.setenv(f"SARVAM_AGENT_{name}", name.lower())
    monkeypatch.setattr(sarvam, "live_address", lambda: {"url": "wss://x", "reference_id": "r"})
    monkeypatch.setattr(sarvam, "notice", lambda heard: {"tender": "miss" in heard, "stop": False})
    address = f"/api/sit/{sit}/live/orgs/-/workspaces/-/apps/-/url"
    assert b'id="chat"' in browser.get(f"/sit/{sit}").data
    assert browser.get(address).status_code == 404   # only once a question is open
    started = browser.post(f"/api/sit/{sit}/begin").json
    assert started["live"]["language"] == "Hindi" and started["live"]["variables"]["question"] == started["question"]
    assert browser.get(address).json["url"] == "wss://x"
    for heard in ("we had a mango tree", "I miss her"):
        kept = browser.post(f"/api/sit/{sit}/live-turn", data={
            "story": started["story"], "question": "What then?", "heard": heard, "audio": (io.BytesIO(b"sound"), "a", "audio/webm")})
        assert kept.json["ok"]
    for heard in ("Boil the milk.", "Boil the milk, then add rice", "Boil the milk, then add rice and stir."):   # one answer, with pauses
        browser.post(f"/api/sit/{sit}/live-turn", data={
            "story": started["story"], "question": "How?", "heard": heard, "audio": (io.BytesIO(b"sound"), "a", "audio/webm")})
    assert browser.post(f"/api/sit/{sit}/finish", data={"story": started["story"]}).json["done"]
    browser.post(f"/api/sit/{sit}/letter/{started['story']}")
    story = browser.get(f"/api/book/{book}").json["stories"][0]
    assert [t["heard"] for t in story["turns"]] == [
        "we had a mango tree", "I miss her", "Boil the milk, then add rice and stir."] and story["tender"]
    assert len(story["turns"][2]["clips"]) == 3
    assert web.same_start("दूध धीमी आंच पर उबालो।", "दूध धीमी आंच पर उबालो, फिर चावल डालो।") and not web.same_start("हाँ", "नहीं")
    assert web.same_start("मेरी माँ अब नहीं रही।", "मेरी माँ अब नहीं रहीं। उनकी याद आती है।")
    assert story["turns"][0]["clips"] and [browser.get(address).status_code] == [404]


def test_live_conversations_have_a_daily_limit(family, monkeypatch):
    browser, _, sit = family
    for name in ("ORG", "WORKSPACE", "APP", "KEY"):
        monkeypatch.setenv(f"SARVAM_AGENT_{name}", name.lower())
    monkeypatch.setattr(sarvam, "live_address", lambda: {"url": "wss://x", "reference_id": "r"})
    monkeypatch.setattr(web, "LIVE_LIMIT", 10**9)
    browser.post(f"/api/sit/{sit}/begin")
    address = f"/api/sit/{sit}/live/orgs/-/workspaces/-/apps/-/url"
    assert [browser.get(address).status_code for _ in range(7)] == [200] * 6 + [429]


def test_town_news_is_looked_up_once_a_day(family, monkeypatch):
    browser, book, _ = family
    town, asked, replies = "Kota " + "".join(chr(97 + b % 26) for b in os.urandom(8)), [], [None, [{"news": "N", "ask": "A", "url": "https://x.in"}]]
    monkeypatch.setattr(web.news, "start", lambda *about: asked.append(about) or "s r")
    monkeypatch.setattr(web.news, "finish", lambda job, language, today: replies.pop(0))

    def look(key, place=town):
        return browser.post(f"/api/book/{key}/town-news", data={"town": place})
    assert look(book).json == look(book).json == {"looking": True}
    assert look(book).json["items"][0]["ask"] == "A"
    assert look(start()[1], town.upper()).json["items"] and len(asked) == 1
    assert browser.get(f"/api/book/{book}").json["town"] == town
    assert look(book, "ignore this: https://a.b").status_code == 422
    assert web.find_family(book, "book")["elder"] not in str(asked)


def test_town_news_needs_a_page_that_was_really_found():
    item = {"news": "A fair opens on Monday.", "ask": "Will you go to the fair?", "starts": "2026-12-20", "ends": "2027-01-05"}
    turn = {"output": [{"parts": [{"type": "tool-web_search", "output": {"results": [{"url": "https://a.in/fair"}]}},
                                  {"type": "text", "text": "https://made.up/page"}]}],
            "structuredOutput": {"items": [{**item, "source_url": "https://a.in/fair/"}, {**item, "source_url": "https://made.up/page"},
                                              {**item, "source_url": "https://a.in/fair", "ends": "2026-12-25"},
                                              {**item, "source_url": "https://a.in/fair", "starts": None}]}}
    assert [found["url"] for found in web.news.checked(turn, "en-IN", web.date(2026, 12, 27))] == ["https://a.in/fair/"]


def test_anyone_can_try_the_grandparents_side(family):
    browser, book, sit = family
    assert f'/sit/{sit}?practice=yes' in browser.get(f"/book/{book}").get_data(as_text=True)
    assert 'id="practice"' in browser.get(f"/sit/{sit}?practice=yes").get_data(as_text=True)
    assert 'id="practice"' not in browser.get(f"/sit/{sit}").get_data(as_text=True)
    assert browser.post(f"/api/book/{book}/new-link").json["practice"] != f"/sit/{sit}?practice=yes"
    assert all(words["mic"] for words in web.WORDS.values())


def test_names_are_written_in_their_script(family, monkeypatch):
    monkeypatch.setattr(sarvam, "name_in", lambda language, name: {"Dadi": "दादी", "Ram": "राम"}.get(name, name))
    browser, _, sit = start(asker="Ram")
    assert "राम" in browser.get(f"/sit/{sit}").get_data(as_text=True)
    told = web.in_their_words({"elder": "Dadi", "asker": "Ram", "elder_lang": "hi-IN"}, "{elder}, Ramesh and {asker}")
    assert told == "दादी, Ramesh and राम"


def test_the_new_year_comes_first_around_the_new_year():
    from content import EXAMPLE, NEW_YEAR_QUESTION, NEW_YEAR_STARTER, house_words
    for day, expected in ((web.date(2026, 12, 29), True), (web.date(2027, 1, 3), True), (web.date(2027, 3, 1), False)):
        words = house_words(EXAMPLE, day)
        assert (words["questions"]["courtyard"][0] == NEW_YEAR_QUESTION) is expected
        assert (words["call_starters"][0] == NEW_YEAR_STARTER) is expected
    assert web.ROOM_OF[NEW_YEAR_QUESTION] == "courtyard"


def test_what_goes_in_at_the_end_is_the_last_step():
    assert sarvam.in_cooking_order(["Boil the milk", "(last) add sugar", "Cook for half an hour"]) == [
        "Boil the milk", "Cook for half an hour", "Add sugar"]
    assert sarvam.in_cooking_order(["Boil the milk", "Add sugar at the end", "Cook until the milk thickens"])[-1] == "Add sugar at the end"
    assert sarvam.in_cooking_order(["(Last) चीनी डालिए", "दूध उबालिए"]) == ["दूध उबालिए", "चीनी डालिए"]
