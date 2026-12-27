"""Storage. Uses Postgres when DATABASE_URL is set, otherwise a local SQLite file."""
import json
import os
import re
import secrets
import select
import sqlite3
import time
from contextlib import contextmanager
from functools import lru_cache
from pathlib import Path
from weakref import WeakKeyDictionary

SCHEMA = """
CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, book_key TEXT UNIQUE, sit_key TEXT UNIQUE,
  asker TEXT, elder TEXT, asker_lang TEXT, elder_lang TEXT, elder_gender TEXT, greeted INTEGER DEFAULT 0,
  created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS stories (id TEXT PRIMARY KEY, family_id TEXT, question TEXT, ask_now TEXT,
  status TEXT, letter TEXT, created DOUBLE PRECISION, changed DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS turns (id TEXT PRIMARY KEY, story_id TEXT, question TEXT, heard TEXT,
  created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS clips (id TEXT PRIMARY KEY, turn_id TEXT, n INTEGER, mime TEXT, audio BLOB);
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, family_id TEXT, words TEXT, played INTEGER DEFAULT 0,
  created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, family_id TEXT, story_id TEXT, name TEXT, who TEXT,
  created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS calls (id TEXT PRIMARY KEY, family_id TEXT, note TEXT, created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS spoken_lines (id TEXT PRIMARY KEY, family_id TEXT, line TEXT);
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, family_id TEXT, image BLOB);
CREATE TABLE IF NOT EXISTS moments (id TEXT PRIMARY KEY, family_id TEXT, side TEXT, words TEXT, at TEXT,
  day_id TEXT, created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS days (id TEXT PRIMARY KEY, family_id TEXT, side TEXT, words TEXT, meaning TEXT,
  moment_ids TEXT, sent INTEGER DEFAULT 0, created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS papers (id TEXT PRIMARY KEY, family_id TEXT, photo_id TEXT, room TEXT, job_id TEXT,
  status TEXT, words TEXT, meaning TEXT, recipe TEXT, created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS town_news (id TEXT PRIMARY KEY, job TEXT, items TEXT, created DOUBLE PRECISION);
CREATE TABLE IF NOT EXISTS usage (name TEXT PRIMARY KEY, n INTEGER);
"""
# Columns added after the first release, so that existing databases keep working.
NEW_COLUMNS = {
    "stories": {"room": "TEXT", "photo_id": "TEXT", "asked_on_call": "INTEGER DEFAULT 0", "parent_id": "TEXT",
                "tender": "INTEGER DEFAULT 0", "kind": "TEXT", "dish": "TEXT"},
    "families": {"relation": "TEXT DEFAULT 'grandparent'", "asker_gender": "TEXT", "invite": "TEXT", "voice_ok": "TEXT", "town": "TEXT",
                 "asker_said": "TEXT"},
}
# Story status: waiting -> talking -> told -> writing -> done


class Database:
    def __init__(self, connection, postgres):
        self.connection, self.postgres = connection, postgres

    def run(self, sql, *args):
        return self.connection.execute(sql.replace("?", "%s") if self.postgres else sql, args)

    def all(self, sql, *args):
        return [dict(row) for row in self.run(sql, *args).fetchall()]

    def one(self, sql, *args):
        row = self.run(sql, *args).fetchone()
        return dict(row) if row else None

    def add(self, table, **values):
        values = {"id": secrets.token_hex(8), **values}
        marks = ",".join("?" * len(values))
        self.run(f"INSERT INTO {table} ({','.join(values)}) VALUES ({marks})", *values.values())
        return values

    def set_story(self, story_id, **values):
        values["changed"] = time.time()
        names = ",".join(f"{name}=?" for name in values)
        self.run(f"UPDATE stories SET {names} WHERE id=?", *values.values(), story_id)

    def count_use(self, name):
        """Add one to today's counter and return the new total."""
        key = f"{time.strftime('%Y-%m-%d')} {name}"
        return self.one("INSERT INTO usage (name, n) VALUES (?, 1) "
                        "ON CONFLICT (name) DO UPDATE SET n = usage.n + 1 RETURNING n", key)["n"]


def address(value):
    """DATABASE_URL may be the whole address, or only the password if PGHOST, PGUSER and PGDATABASE are set."""
    # Neon's copy button can wrap the address, as in: psql 'postgresql://...'
    wrapped = re.search(r"postgres(?:ql)?://[^\s'\"]+", value)
    if wrapped:
        value = wrapped[0]
    if "@" in value and "://" not in value:
        value = f"postgresql://{value}"
    if value.startswith(("postgresql://", "postgres://")):
        return {"conninfo": value}
    if os.environ.get("PGHOST") and "@" not in value:
        return {"password": value}
    # Never print the value: it holds a password.
    raise SystemExit("DATABASE_URL must be the whole address, starting with postgresql://")


STALE_AFTER = 60  # seconds
_last_used = WeakKeyDictionary()


def still_good(connection):
    """Replace a connection that has sat idle. The database sleeps after a few quiet minutes without telling us, and
    asking a dead connection whether it is alive can hang until the visitor gives up."""
    from psycopg import OperationalError
    idle = time.monotonic() - _last_used.get(connection, time.monotonic())
    hung_up = select.select([connection.fileno()], [], [], 0)[0]   # nothing was asked, so any news is a goodbye
    if idle > STALE_AFTER or hung_up:
        connection.close()
        raise OperationalError("idle for too long")


@lru_cache(maxsize=None)
def pool(value, process):
    """Keep a few Postgres connections open: opening one can take longer than all the queries in a request.

    Each process needs its own pool. Hosts often load the app once and then fork it, and a pool's helper threads don't
    survive a fork, so a copied pool could never open another connection."""
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool
    where = address(value)
    return ConnectionPool(where.pop("conninfo", ""), min_size=0, max_size=8, timeout=30, max_idle=STALE_AFTER,
                          open=True, check=still_good,
                          kwargs={**where, "row_factory": dict_row, "connect_timeout": 15, "prepare_threshold": None,
                                  "keepalives_idle": 20, "keepalives_interval": 5, "keepalives_count": 3,
                                  "tcp_user_timeout": 8000})


@contextmanager
def database():
    """Use a connection; commit if the block succeeds, roll back if it fails."""
    url = os.environ.get("DATABASE_URL", "").strip().strip("\"'")
    if url:
        with pool(url, os.getpid()).connection() as connection:
            yield Database(connection, True)
            _last_used[connection] = time.monotonic()
        return
    connection = sqlite3.connect(os.environ.get("SQLITE_PATH", Path(__file__).parent / "family.db"), timeout=15)
    connection.row_factory = sqlite3.Row
    try:
        yield Database(connection, False)
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()


def create_tables():
    with database() as db:
        for statement in SCHEMA.split(";"):
            if statement.strip():
                db.run(statement.replace("BLOB", "BYTEA") if db.postgres else statement)
        for table, columns in NEW_COLUMNS.items():
            if db.postgres:
                rows = db.all("SELECT column_name AS name FROM information_schema.columns WHERE table_name=? "
                              "AND table_schema=current_schema()", table)
            else:
                rows = db.all(f"PRAGMA table_info({table})")
            for name, kind in columns.items():
                if name not in {row["name"] for row in rows}:
                    db.run(f"ALTER TABLE {table} ADD COLUMN {name} {kind}")
    if pool.cache_info().currsize:   # this ran while loading, maybe just before a fork
        url = os.environ["DATABASE_URL"].strip().strip("\"'")
        pool(url, os.getpid()).close()
        pool.cache_clear()


def read_letter(story):
    return json.loads(story["letter"]) if story["letter"] else None
