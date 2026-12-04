"""Password hashing (PBKDF2) and signed bearer tokens (HMAC-SHA256) — stdlib only."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time

from fastapi import Header, HTTPException

from . import config, db

PBKDF2_ROUNDS = 240_000


def hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), PBKDF2_ROUNDS)
    return digest.hex(), salt


def verify_password(password: str, pw_hash: str, salt: str) -> bool:
    candidate, _ = hash_password(password, salt)
    return hmac.compare_digest(candidate, pw_hash)


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def make_token(uid: str) -> str:
    payload = _b64(json.dumps({"uid": uid, "exp": time.time() + config.TOKEN_TTL_DAYS * 86400}).encode())
    sig = _b64(hmac.new(db.secret_key().encode(), payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{sig}"


def read_token(token: str) -> str | None:
    try:
        payload, sig = token.split(".", 1)
        expected = _b64(hmac.new(db.secret_key().encode(), payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(_unb64(payload))
        return data["uid"] if data["exp"] > time.time() else None
    except (ValueError, KeyError, json.JSONDecodeError):
        return None


class Caller:
    """Who is calling: a signed-in user, or an anonymous browser identified by its client id."""

    def __init__(self, user_id: str | None, client_id: str | None):
        self.user_id = user_id
        self.client_id = client_id

    @property
    def owner(self) -> str | None:
        if self.user_id:
            return f"user:{self.user_id}"
        if self.client_id:
            return f"anon:{self.client_id}"
        return None


def caller(
    authorization: str | None = Header(default=None),
    x_client_id: str | None = Header(default=None),
) -> Caller:
    uid = None
    if authorization and authorization.lower().startswith("bearer "):
        uid = read_token(authorization[7:].strip())
        if uid and not db.user_by_id(uid):
            uid = None
    cid = x_client_id if x_client_id and 8 <= len(x_client_id) <= 64 and x_client_id.replace("-", "").isalnum() else None
    return Caller(uid, cid)


def require_user(c: Caller) -> str:
    if not c.user_id:
        raise HTTPException(401, "Sign in required")
    return c.user_id
