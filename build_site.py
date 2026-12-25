"""Build the always-on front pages into site/. They are plain files, so they never have to wake up."""
import os
import shutil
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from content import LANGUAGES, NAMES, RELATIONS, WORDS

HERE = Path(__file__).parent
BACKEND = os.environ.get("BACKEND_URL", "https://ghar-ki-baat.onrender.com").rstrip("/")


def build(site=HERE / "site", backend=BACKEND):
    pages = Environment(loader=FileSystemLoader(HERE / "templates"), autoescape=select_autoescape())
    pages.globals["url_for"] = lambda _, filename: f"/static/{filename}"
    shutil.rmtree(site, ignore_errors=True)
    shutil.copytree(HERE / "static", site / "static")
    (site / "open").mkdir()
    shared = {"backend": backend, "languages": LANGUAGES, "relations": RELATIONS, "names": NAMES}
    (site / "index.html").write_text(pages.get_template("home.html").render(shared), encoding="utf-8")
    waiting = {code: [words["wait"], words["retry"]] for code, words in WORDS.items()}
    (site / "open" / "index.html").write_text(pages.get_template("open.html").render(shared, waiting=waiting),
                                              encoding="utf-8")


if __name__ == "__main__":
    build()
