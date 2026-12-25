"""Build the always-on front pages into site/. They are plain files, so they never have to wake up."""
import os
import shutil
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from content import EXAMPLE, LANGUAGES, NAMES, RELATIONS, THINGS, WORDS, house_words

HERE = Path(__file__).parent
FRONT = os.environ.get("FRONTEND_URL", "https://gharkibaat.onrender.com").rstrip("/")
BACKEND = os.environ.get("BACKEND_URL", "https://ghar-ki-baat.onrender.com").rstrip("/")


def build(site=HERE / "site", backend=BACKEND):
    pages = Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=select_autoescape())
    pages.globals["url_for"] = lambda _, filename: f"/static/{filename}"
    shutil.rmtree(site, ignore_errors=True)
    shutil.copytree(HERE / "static", site / "static")
    waiting = {code: [words["wait"], words["retry"]] for code, words in WORDS.items()}
    shared = {"backend": backend, "front": FRONT, "languages": LANGUAGES, "relations": RELATIONS, "names": NAMES, "things": THINGS,
              "waiting": waiting}
    for page, folder in (("home", site), ("start", site / "start"), ("open", site / "open"),
                         ("privacy", site / "privacy")):
        folder.mkdir(exist_ok=True)
        (folder / "index.html").write_text(pages.get_template(f"{page}.html").render(shared), encoding="utf-8")

    (site / "example").mkdir()
    (site / "example" / "index.html").write_text(pages.get_template("book.html").render(
        {**shared, **house_words(EXAMPLE)}, family=EXAMPLE, example=True), encoding="utf-8")
    (site / "404.html").write_text(pages.get_template("oops.html").render(
        shared, title="This page isn't here", words="The link may be old or incomplete."), encoding="utf-8")


if __name__ == "__main__":
    build()
