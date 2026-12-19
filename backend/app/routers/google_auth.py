"""Global 'Continue with Google' OAuth 2.0 (Authorization Code + PKCE) routes."""

from __future__ import annotations

import base64
from datetime import datetime, timedelta, timezone
import hashlib
import json
import logging
import os
import re
import secrets
from typing import Any, Optional
from urllib.parse import urlencode
import uuid

import httpx
from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import RedirectResponse

from app.config import settings
from app.database import get_database
from app.middleware.rate_limit import limiter
from app.routers.auth import _issue_session_response
from app.services.redis_service import get_redis_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth/google", tags=["google-auth"])

_GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
_GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
_GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
_STATE_TTL_SECONDS = 600
_STATE_PREFIX = "syrx:oauth:google:state:"


def _google_creds() -> tuple[str, str]:
    client_id = (os.environ.get("GOOGLE_CLIENT_ID") or getattr(settings, "GOOGLE_CLIENT_ID", None) or "").strip()
    client_secret = (os.environ.get("GOOGLE_CLIENT_SECRET") or getattr(settings, "GOOGLE_CLIENT_SECRET", None) or "").strip()
    return client_id, client_secret


def _frontend_url() -> str:
    return (os.environ.get("FRONTEND_URL") or getattr(settings, "FRONTEND_URL", "http://localhost:3000")).rstrip("/")


def _safe_next(raw: Optional[str]) -> str:
    candidate = (raw or "").strip()
    if candidate.startswith("/") and not candidate.startswith("//") and "\\" not in candidate:
        return candidate
    return "/dashboard"


def _resolve_redirect_uri(request: Request) -> str:
    override = (os.environ.get("GOOGLE_REDIRECT_URI") or getattr(settings, "GOOGLE_REDIRECT_URI", None) or "").strip()
    if override:
        return override
    url = str(request.url_for("google_callback"))
    # Behind Render / TLS-terminating proxies, ensure https outside localhost.
    if url.startswith("http://") and "localhost" not in url and "127.0.0.1" not in url:
        url = "https://" + url[len("http://"):]
    return url


def _pkce_challenge(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


async def _store_state(db: Any, state: str, payload: dict[str, Any]) -> None:
    redis = await get_redis_client()
    if redis is not None:
        try:
            await redis.setex(f"{_STATE_PREFIX}{state}", _STATE_TTL_SECONDS, json.dumps(payload))
            return
        except Exception:
            logger.warning("Redis unavailable for Google OAuth state; falling back to MongoDB", exc_info=True)
    now = datetime.now(timezone.utc)
    await db.oauth_states.insert_one({
        "state": state,
        "provider": "google",
        "payload": payload,
        "created_at": now,
        "expires_at": now + timedelta(seconds=_STATE_TTL_SECONDS),
    })


async def _consume_state(db: Any, state: str) -> Optional[dict[str, Any]]:
    redis = await get_redis_client()
    if redis is not None:
        try:
            key = f"{_STATE_PREFIX}{state}"
            raw = await redis.getdel(key) if hasattr(redis, "getdel") else None
            if raw is None and not hasattr(redis, "getdel"):
                raw = await redis.get(key)
                if raw is not None:
                    await redis.delete(key)
            if raw:
                return json.loads(raw)
        except Exception:
            logger.warning("Redis unavailable while consuming Google OAuth state; checking MongoDB", exc_info=True)
    doc = await db.oauth_states.find_one_and_delete({"state": state, "provider": "google"})
    if not doc:
        return None
    expires_at = doc.get("expires_at")
    if expires_at is not None:
        exp_utc = expires_at.replace(tzinfo=timezone.utc) if expires_at.tzinfo is None else expires_at.astimezone(timezone.utc)
        if exp_utc <= datetime.now(timezone.utc):
            return None
    return doc.get("payload")


def _login_error_redirect(code: str) -> RedirectResponse:
    return RedirectResponse(url=f"{_frontend_url()}/login?error={code}", status_code=302)


async def _ensure_default_workspace(db: Any, user: dict[str, Any]) -> None:
    existing = await db.workspaces.find_one({"owner_id": user["user_id"]})
    if existing:
        return
    base_slug = re.sub(r"[^a-z0-9]+", "-", f"{user['username']}-workspace".lower()).strip("-") or "workspace"
    slug = base_slug
    counter = 1
    while await db.workspaces.find_one({"slug": slug}):
        slug = f"{base_slug}-{counter}"
        counter += 1
    await db.workspaces.insert_one({
        "workspace_id": str(uuid.uuid4()),
        "owner_id": user["user_id"],
        "name": f"{user['username']}'s Workspace",
        "slug": slug,
        "plan": "free",
        "created_at": datetime.now(timezone.utc),
        "is_active": True,
    })


@router.get("/login")
@limiter.limit("30/minute")
async def google_login(
    request: Request,
    next: Optional[str] = Query(default="/dashboard"),
):
    client_id, client_secret = _google_creds()
    if not client_id or not client_secret:
        return _login_error_redirect("google_not_configured")

    db = get_database()
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(48)
    redirect_uri = _resolve_redirect_uri(request)
    await _store_state(db, state, {
        "code_verifier": verifier,
        "redirect_uri": redirect_uri,
        "next": _safe_next(next),
    })

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "code_challenge": _pkce_challenge(verifier),
        "code_challenge_method": "S256",
        "prompt": "select_account",
    }
    return RedirectResponse(url=f"{_GOOGLE_AUTH_URL}?{urlencode(params)}", status_code=302)


@router.get("/callback", name="google_callback")
@limiter.limit("30/minute")
async def google_callback(
    request: Request,
    response: Response,
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
):
    if error or not code or not state:
        return _login_error_redirect("google_cancelled" if error == "access_denied" else "google_failed")

    client_id, client_secret = _google_creds()
    if not client_id or not client_secret:
        return _login_error_redirect("google_not_configured")

    db = get_database()
    st = await _consume_state(db, state)
    if not st:
        return _login_error_redirect("google_state_invalid")

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            tok_resp = await client.post(
                _GOOGLE_TOKEN_URL,
                data={
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "code": code,
                    "code_verifier": st["code_verifier"],
                    "grant_type": "authorization_code",
                    "redirect_uri": st["redirect_uri"],
                },
            )
            tok_resp.raise_for_status()
            access_token = tok_resp.json().get("access_token")
            if not access_token:
                raise HTTPException(status_code=400, detail="Missing access token from Google")

            info_resp = await client.get(
                _GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {access_token}"},
            )
            info_resp.raise_for_status()
            info = info_resp.json()
    except Exception:
        logger.warning("Google OAuth token/userinfo exchange failed", exc_info=True)
        return _login_error_redirect("google_failed")

    email = str(info.get("email") or "").strip().lower()
    if not email or not info.get("email_verified", False):
        return _login_error_redirect("google_email_unverified")

    google_sub = str(info.get("sub") or "").strip()
    display_name = str(info.get("name") or email.split("@", 1)[0]).strip()
    now = datetime.now(timezone.utc)

    user = await db.users.find_one({"email": email})
    if not user:
        base_uname = re.sub(r"[^a-zA-Z0-9_.-]+", "_", display_name).strip("_") or "google_user"
        uname = base_uname
        suffix = 1
        while await db.users.find_one({"username": uname}):
            uname = f"{base_uname}_{suffix}"
            suffix += 1
        user = {
            "user_id": str(uuid.uuid4()),
            "username": uname,
            "email": email,
            "hashed_password": "",
            "created_at": now,
            "is_active": True,
            "is_verified": True,
            "verified_at": now,
            "mfa_enabled": False,
            "plan": "free",
            "auth_provider": "google",
            "google_sub": google_sub,
        }
        await db.users.insert_one(user)
        await _ensure_default_workspace(db, user)
    else:
        if not user.get("is_active", True):
            return _login_error_redirect("account_inactive")
        updates: dict[str, Any] = {}
        if not user.get("is_verified", False):
            updates["is_verified"] = True
            updates["verified_at"] = now
            user["is_verified"] = True
        if google_sub and not user.get("google_sub"):
            updates["google_sub"] = google_sub
        if updates:
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
        await _ensure_default_workspace(db, user)

    _issue_session_response(request, response, user)
    target = f"{_frontend_url()}{_safe_next(st.get('next'))}"
    redir = RedirectResponse(url=target, status_code=302)
    for k, v in response.raw_headers:
        if k.lower() == b"set-cookie":
            redir.raw_headers.append((k, v))
    return redir
