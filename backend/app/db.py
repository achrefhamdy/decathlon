"""SQLite storage (stdlib sqlite3, one connection per call — simple and safe with threads)."""
from __future__ import annotations

import json
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from typing import Any, Iterator

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  owner TEXT,               -- NULL = seed (public), 'user:<id>' or 'anon:<client id>'
  source TEXT NOT NULL,     -- seed | upload | generated
  data_json TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS products_owner ON products(owner);
CREATE TABLE IF NOT EXISTS specs (
  product_id TEXT NOT NULL,
  persona TEXT NOT NULL,
  lang TEXT NOT NULL,
  engine TEXT NOT NULL,
  spec_json TEXT NOT NULL,
  created_at REAL NOT NULL,
  PRIMARY KEY (product_id, persona, lang, engine)
);
"""


@contextmanager
def conn() -> Iterator[sqlite3.Connection]:
    c = sqlite3.connect(config.DB_PATH)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys=ON")
    try:
        yield c
        c.commit()
    finally:
        c.close()


def init() -> None:
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with conn() as c:
        c.executescript(SCHEMA)
        c.execute("PRAGMA journal_mode=WAL")
    seed_products()


def secret_key() -> str:
    if config.SECRET_KEY:
        return config.SECRET_KEY
    with conn() as c:
        row = c.execute("SELECT value FROM meta WHERE key='secret'").fetchone()
        if row:
            return row["value"]
        key = secrets.token_hex(32)
        c.execute("INSERT INTO meta(key, value) VALUES('secret', ?)", (key,))
        return key


# ---------------------------------------------------------------- products

def seed_products() -> None:
    """Load every *.json from the data folder once (stable id = seed-<file stem>)."""
    if not config.SEED_DIR.exists():
        return
    with conn() as c:
        for path in sorted(config.SEED_DIR.glob("*.json")):
            pid = f"seed-{path.stem}"
            if c.execute("SELECT 1 FROM products WHERE id=?", (pid,)).fetchone():
                continue
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            c.execute(
                "INSERT INTO products(id, owner, source, data_json, created_at) VALUES(?,?,?,?,?)",
                (pid, None, "seed", json.dumps(data, ensure_ascii=False), time.time()),
            )


def insert_product(owner: str, source: str, data: dict[str, Any]) -> str:
    pid = uuid.uuid4().hex[:12]
    with conn() as c:
        c.execute(
            "INSERT INTO products(id, owner, source, data_json, created_at) VALUES(?,?,?,?,?)",
            (pid, owner, source, json.dumps(data, ensure_ascii=False), time.time()),
        )
    return pid


def list_products(owner: str | None) -> list[sqlite3.Row]:
    with conn() as c:
        return c.execute(
            "SELECT * FROM products WHERE owner IS NULL OR owner = ? ORDER BY owner IS NOT NULL DESC, created_at DESC",
            (owner or "",),
        ).fetchall()


def get_product(pid: str) -> sqlite3.Row | None:
    with conn() as c:
        return c.execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone()


def update_product_data(pid: str, data: dict[str, Any]) -> None:
    with conn() as c:
        c.execute("UPDATE products SET data_json=? WHERE id=?", (json.dumps(data, ensure_ascii=False), pid))
        c.execute("DELETE FROM specs WHERE product_id=?", (pid,))


def delete_product(pid: str, owner: str) -> bool:
    with conn() as c:
        c.execute("DELETE FROM specs WHERE product_id=?", (pid,))
        cur = c.execute("DELETE FROM products WHERE id=? AND owner=?", (pid, owner))
        return cur.rowcount > 0


def claim_anon_products(client_id: str, user_id: str) -> int:
    with conn() as c:
        cur = c.execute("UPDATE products SET owner=? WHERE owner=?", (f"user:{user_id}", f"anon:{client_id}"))
        return cur.rowcount


# ---------------------------------------------------------------- spec cache

def get_spec(pid: str, persona: str, lang: str, engine: str) -> dict | None:
    with conn() as c:
        row = c.execute(
            "SELECT spec_json FROM specs WHERE product_id=? AND persona=? AND lang=? AND engine=?",
            (pid, persona, lang, engine),
        ).fetchone()
        return json.loads(row["spec_json"]) if row else None


def put_spec(pid: str, persona: str, lang: str, engine: str, spec: dict) -> None:
    with conn() as c:
        c.execute(
            "INSERT OR REPLACE INTO specs VALUES(?,?,?,?,?,?)",
            (pid, persona, lang, engine, json.dumps(spec, ensure_ascii=False), time.time()),
        )


def clear_specs(owner: str | None) -> int:
    with conn() as c:
        if owner is None:
            return c.execute("DELETE FROM specs").rowcount
        return c.execute(
            "DELETE FROM specs WHERE product_id IN (SELECT id FROM products WHERE owner IS NULL OR owner=?)", (owner,)
        ).rowcount


# ---------------------------------------------------------------- users

def create_user(email: str, name: str, pw_hash: str, salt: str) -> str:
    uid = uuid.uuid4().hex[:12]
    with conn() as c:
        c.execute(
            "INSERT INTO users(id, email, name, pw_hash, salt, created_at) VALUES(?,?,?,?,?,?)",
            (uid, email, name, pw_hash, salt, time.time()),
        )
    return uid


def user_by_email(email: str) -> sqlite3.Row | None:
    with conn() as c:
        return c.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()


def user_by_id(uid: str) -> sqlite3.Row | None:
    with conn() as c:
        return c.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()


def save_user_settings(uid: str, settings: dict) -> None:
    with conn() as c:
        c.execute("UPDATE users SET settings_json=? WHERE id=?", (json.dumps(settings), uid))
