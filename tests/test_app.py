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

LETTER = {"title": "T", "story": "S", "quote": "", "quote_meaning": "", "people": [], "ask_next": "Q?"}


@pytest.fixture
def family(monkeypatch):
    monkeypatch.setattr(sarvam, "hear", lambda clips, language: "we had a mango tree")
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target: text)
    monkeypatch.setattr(sarvam, "phrase_question", lambda family, question, source: question)
    monkeypatch.setattr(sarvam, "speak", lambda text, language: "")
    monkeypatch.setattr(sarvam, "follow_up", lambda family, turns: f"follow up {len(turns)}?")
    monkeypatch.setattr(sarvam, "write_letter", lambda family, turns: LETTER)
    monkeypatch.setattr(web, "TOTAL_LIMIT", 10**9)
    return start()


def start():
    browser = web.app.test_client()
    page = browser.post("/families", data={"asker": "Aayan", "elder": "Dadi", "asker_lang": "en-IN", "elder_lang": "hi-IN"})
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
    monkeypatch.setattr(sarvam, "_ask_model", lambda *args, **options: REPLY)
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target: f"English: {text}")
    letter = sarvam.write_letter(FAMILY, TURNS)
    assert letter["title"] == "The mango tree" and letter["story"].count("\n\n") == 1
    assert letter["quote"] == "सावित्री शाम तक पेड़ पर ही बैठी रही।"
    assert [p["name"] for p in letter["people"]] == ["Savitri", "Ravi"]
    assert letter["ask_next"] == "How did Savitri get down?"


def test_there_is_always_a_letter(monkeypatch):
    monkeypatch.setattr(sarvam, "_ask_model", lambda *args, **options: "")
    monkeypatch.setattr(sarvam, "translate", lambda text, source, target: "In English")
    letter = sarvam.write_letter(FAMILY, TURNS)
    assert letter["story"] == "In English" and letter["title"] and letter["ask_next"] and letter["quote"]
