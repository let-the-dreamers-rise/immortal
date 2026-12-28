"""Immortality — Dao Longevity backend.

FastAPI + MongoDB. JWT/session auth (email+password) with optional Emergent
Google login, the guided Dao Path, a curated practice library with AI-generated
ink-wash illustrations (stored in Emergent Object Storage), and a journaling +
lightweight community-following layer.
"""

import asyncio
import base64
import hashlib
import json
import logging
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone, tzinfo
from pathlib import Path
from typing import List, Optional
from zoneinfo import ZoneInfo

import bcrypt
import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field, field_validator
from pymongo.errors import DuplicateKeyError
from starlette.middleware.cors import CORSMiddleware

import analytics
import auth_extra
import billing
import lineages
import privacy
import reminders
import safety
from localtime import client_tz, local_date, local_now
from seed_lineages import ARCHIVE_USER, FOUNDING_LINEAGES
import course
from today import build_today, growth_for
from learn_content import GLOSSARY
from seed_data import (
    ILLUSTRATION_STYLE,
    PRACTICE_ILLUSTRATION_SUBJECT,
    PRACTICES,
    STAGES,
    TEACHINGS,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("immortality")

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
SESSION_TTL_DAYS = 30

# Auth throttling. Backed by Mongo rather than process memory so the limit holds
# across workers and survives restarts — an in-process counter is trivially
# defeated by spreading attempts, which is exactly what credential stuffing does.
AUTH_MAX_ATTEMPTS = 8
AUTH_WINDOW_SECONDS = 300
# One address is often many people: a family's Wi-Fi, a class, a whole mobile
# network. Eight sign-ups per address locked out the ninth tester in a room.
# Guessing one account's password still stops at AUTH_MAX_ATTEMPTS failures.
AUTH_MAX_PER_ADDRESS = 60

# ---------------------------------------------------------------------------
# Object storage
# ---------------------------------------------------------------------------
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "immortality-dao"
_storage_key: Optional[str] = None


def init_storage() -> Optional[str]:
    global _storage_key
    if _storage_key:
        return _storage_key
    if not EMERGENT_KEY:
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
        resp.raise_for_status()
        _storage_key = resp.json()["storage_key"]
    except Exception as e:  # noqa: BLE001
        logger.warning("storage init failed: %s", e)
        return None
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    global _storage_key
    key = init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    if resp.status_code == 503:
        _storage_key = None
        key = init_storage()
        resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Immortality — Dao Longevity")
api = APIRouter(prefix="/api")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:  # noqa: BLE001
        return False


def new_user_id() -> str:
    return "user_" + uuid.uuid4().hex[:12]


def public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "display_name": u.get("display_name"),
        "picture": u.get("picture"),
        "intention": u.get("intention"),
        "path_choice": u.get("path_choice"),
        "bio": u.get("bio"),
        "onboarded": u.get("onboarded", False),
        "reminder_enabled": u.get("reminder_enabled", False),
        "reminder_hour": u.get("reminder_hour", 8),
        "reminder_minute": u.get("reminder_minute", 0),
        "email_reminder_enabled": u.get("email_reminder_enabled", False),
        "created_at": u.get("created_at"),
        "auth_provider": u.get("auth_provider", "email"),
        "has_password": bool(u.get("hashed_password")),
        "is_premium": billing.user_is_premium(u),
        "premium_expires_at": u.get("premium_expires_at"),
        "is_moderator": safety.is_admin(u),
        "legal_version": u.get("legal_version"),
        "legal_accepted_at": u.get("legal_accepted_at"),
    }


def community_user(u: dict) -> dict:
    # What other practitioners see. The intention, reminders, sign-in method
    # and membership stay private, as the privacy policy promises.
    return {
        "user_id": u["user_id"],
        "display_name": u.get("display_name"),
        "picture": u.get("picture"),
        "path_choice": u.get("path_choice"),
        "bio": u.get("bio"),
    }


# ---------------------------------------------------------------------------
# Auth models
# ---------------------------------------------------------------------------
class Trimmed(BaseModel):
    """Text fields lose surrounding spaces before their length is checked, so
    a name or title made of spaces is refused instead of saved blank."""

    @field_validator("display_name", "title", "location_name", "city", mode="before", check_fields=False)
    @classmethod
    def _trim(cls, v):
        return v.strip() if isinstance(v, str) else v


class RegisterIn(Trimmed):
    email: EmailStr
    # bcrypt reads only the first 72 bytes, and newer releases reject longer
    # input outright, so the cap keeps a long passphrase from becoming a 500.
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=2, max_length=40)
    # Version 8 of the Android app does not send this; the next build asks
    # those members the first time it opens.
    consent: Optional[privacy.ConsentIn] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class OnboardingIn(BaseModel):
    intention: str = Field(default="", max_length=500)
    path_choice: str  # dao | ayurveda | both


class ProfileIn(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=40)
    bio: Optional[str] = Field(default=None, max_length=280)


def client_ip(request: Request) -> str:
    """Caller IP as the trusted proxy saw it.

    uvicorn runs with --proxy-headers, so request.client already holds the
    address Cloud Run's front end appended. The left end of X-Forwarded-For is
    whatever the caller chose to send, so reading it let anyone dodge the
    per-IP throttle by changing one header.
    """
    # uvicorn 0.25 with --forwarded-allow-ips='*' puts the LEFTMOST entry in
    # request.client, which the caller controls. Cloud Run appends the address
    # it actually saw, so the rightmost entry is the one to trust.
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        last = xff.split(",")[-1].strip()
        if last:
            return last[:64]
    return request.client.host if request.client else "unknown"


async def auth_attempts_recent(key: str) -> int:
    cutoff = now_utc() - timedelta(seconds=AUTH_WINDOW_SECONDS)
    return await db.auth_attempts.count_documents({"key": key, "at": {"$gte": cutoff}})


async def enforce_auth_rate_limit(key: str, limit: int = AUTH_MAX_ATTEMPTS) -> None:
    """Throttle repeated auth attempts against the same key.

    Records every attempt, so a caller that is already over the limit stays
    locked out for the full window rather than regaining one attempt per tick.
    """
    cutoff = now_utc() - timedelta(seconds=AUTH_WINDOW_SECONDS)
    recent = await db.auth_attempts.count_documents({"key": key, "at": {"$gte": cutoff}})
    await db.auth_attempts.insert_one({"key": key, "at": now_utc()})
    if recent >= limit:
        raise HTTPException(
            status_code=429,
            detail="Too many attempts. Please wait a few minutes and try again.",
        )


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def create_session(user_id: str) -> str:
    # Only a hash is stored, so a copy of the database (a backup, an export, a
    # leaked console screenshot) cannot be replayed as anyone's login.
    token = secrets.token_urlsafe(32)
    await db.user_sessions.insert_one(
        {
            "session_token": token_hash(token),
            "user_id": user_id,
            "created_at": now_utc(),
            "expires_at": now_utc() + timedelta(days=SESSION_TTL_DAYS),
        }
    )
    return token


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    if not token or len(token) > 200:
        raise HTTPException(status_code=401, detail="Invalid session")
    session = await db.user_sessions.find_one({"session_token": token_hash(token)}, {"_id": 0})
    # No fallback to matching the raw token: every stored value is a hash now,
    # so that fallback let a copy of the database (a backup, an export) log in
    # as anyone by presenting a stored hash. Sessions from before hashing
    # simply sign in again.
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = session["expires_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    if user.get("suspended"):
        raise HTTPException(status_code=401, detail="This account has been suspended.")
    return user


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api.post("/auth/register")
async def register(body: RegisterIn, request: Request):
    await enforce_auth_rate_limit(f"register:{client_ip(request)}", AUTH_MAX_PER_ADDRESS)
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = {
        "user_id": new_user_id(),
        "email": email,
        "display_name": body.display_name.strip(),
        "hashed_password": hash_password(body.password),
        "auth_provider": "email",
        "picture": None,
        "bio": None,
        "intention": None,
        "path_choice": None,
        "onboarded": False,
        "created_at": now_utc(),
    }
    if body.consent:
        privacy.check_consent(body.consent)
        user.update(privacy.consent_fields(body.consent.version))
    try:
        await db.users.insert_one(user)
    except DuplicateKeyError:
        # A double tap, or two devices at once: the other request won.
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api.post("/auth/login")
async def login(body: LoginIn, request: Request):
    # Every attempt counts against the IP. Only failures count against the
    # email, so a member who signs in on three devices is never locked out,
    # while guessing one account's password still stops after a few tries.
    email_key = f"login:{body.email.lower()}"
    await enforce_auth_rate_limit(f"login-ip:{client_ip(request)}", AUTH_MAX_PER_ADDRESS)
    if await auth_attempts_recent(email_key) >= AUTH_MAX_ATTEMPTS:
        raise HTTPException(status_code=429, detail="Too many attempts. Please wait a few minutes and try again.")
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not user.get("hashed_password") or not verify_password(body.password, user["hashed_password"]):
        await db.auth_attempts.insert_one({"key": email_key, "at": now_utc()})
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    if user.get("suspended"):
        raise HTTPException(status_code=403, detail="This account has been suspended.")
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


async def upsert_oauth_user(email: str, name: Optional[str], picture: Optional[str], provider: str) -> dict:
    """Find the account for a verified OAuth email, creating it on first sign-in."""
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        updates: dict = {}
        if not existing.get("picture") and picture:
            updates["picture"] = picture
        if not existing.get("email_verified"):
            # Email sign-up never proves the address, so someone could have
            # registered this email first and kept a session open, waiting
            # for the real owner to arrive by Google. Google has now proved
            # ownership: cut every earlier session and the unproven password.
            updates["email_verified"] = True
            if existing.get("hashed_password"):
                updates["hashed_password"] = None
            await db.user_sessions.delete_many({"user_id": existing["user_id"]})
        if updates:
            await db.users.update_one({"user_id": existing["user_id"]}, {"$set": updates})
            existing = {**existing, **updates}
        return existing
    user = {
        "user_id": new_user_id(),
        "email": email,
        "display_name": (name or email.split("@")[0]).strip()[:40],
        "hashed_password": None,
        "auth_provider": provider,
        "email_verified": True,
        "picture": picture,
        "bio": None,
        "intention": None,
        "path_choice": None,
        "onboarded": False,
        "created_at": now_utc(),
    }
    await db.users.insert_one(dict(user))
    return user


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return {"user": public_user(user)}


@api.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        await db.user_sessions.delete_many({"session_token": {"$in": [token, token_hash(token)]}})
    return {"ok": True}



class DeleteAccountIn(BaseModel):
    confirm: str


@api.delete("/account")
async def delete_account(body: DeleteAccountIn, user: dict = Depends(get_current_user)):
    """Erase the account and everything attached to it.

    Required by Apple for any app with sign-up, and by the DPDP Act and GDPR
    as a right to erasure. The privacy policy describes this as complete
    deletion, so it deletes rather than anonymises — a partial purge would
    make that document untrue.

    Confirmation is a typed string rather than a password because Google
    accounts have no password to re-enter.
    """
    if body.confirm.strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail="Type DELETE to confirm.")

    uid = user["user_id"]

    # Meetups this user hosts go with them: leaving them listed would advertise
    # a gathering with no host to attendees who cannot be told it is off.
    hosted = await db.meetups.find({"host_id": uid}, {"_id": 0, "meetup_id": 1}).to_list(500)
    hosted_ids = [m["meetup_id"] for m in hosted]
    if hosted_ids:
        await db.rsvps.delete_many({"meetup_id": {"$in": hosted_ids}})
        await db.meetups.delete_many({"meetup_id": {"$in": hosted_ids}})

    await db.rsvps.delete_many({"user_id": uid})
    await db.comments.delete_many({"user_id": uid})
    await db.logs.delete_many({"user_id": uid})
    await db.path_progress.delete_many({"user_id": uid})
    # Both directions: their follows, and other people's follows of them.
    await db.follows.delete_many({"$or": [{"follower_id": uid}, {"following_id": uid}]})
    await lineages.erase_user(db, uid)
    await safety.erase_user(db, uid)
    await analytics.erase_user(db, uid)
    await db.password_resets.delete_many({"email": user.get("email")})
    await db.users.delete_one({"user_id": uid})
    # Sessions last, so this request itself stays authenticated to the end.
    await db.user_sessions.delete_many({"user_id": uid})

    logger.info("account deleted: %s", uid)
    return {"ok": True}


@api.post("/auth/onboarding")
async def onboarding(body: OnboardingIn, user: dict = Depends(get_current_user)):
    # Older app builds still offer "both"; everyone walks the Dao path now.
    if body.path_choice not in ("dao", "ayurveda", "both"):
        raise HTTPException(status_code=400, detail="Invalid path choice")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"intention": body.intention.strip(), "path_choice": body.path_choice, "onboarded": True}},
    )
    user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": public_user(user)}


@api.patch("/profile")
async def update_profile(body: ProfileIn, user: dict = Depends(get_current_user)):
    updates = {}
    if body.display_name is not None and body.display_name.strip():
        if len(body.display_name.strip()) < 2:
            raise HTTPException(status_code=400, detail="Your name needs at least 2 letters.")
        updates["display_name"] = body.display_name.strip()[:40]
    if body.bio is not None:
        updates["bio"] = body.bio.strip()[:280]
    if updates:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
    user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": public_user(user)}


# ---------------------------------------------------------------------------
# Practices
# ---------------------------------------------------------------------------
def illustration_url(practice_id: str) -> str:
    return f"/api/illustrations/{practice_id}"


@api.get("/practices")
async def list_practices(tradition: Optional[str] = None, difficulty: Optional[str] = None):
    q: dict = {"status": "approved"}
    if tradition and tradition != "all":
        q["tradition"] = tradition
    if difficulty and difficulty != "all":
        q["difficulty"] = difficulty
    docs = await db.practices.find(q, {"_id": 0}).to_list(200)
    docs.sort(key=lambda d: d.get("order", 999))
    for d in docs:
        d["illustration_url"] = illustration_url(d["practice_id"])
        d["has_illustration"] = bool(d.get("illustration_path"))
    return {"practices": docs}


@api.get("/practices/{practice_id}")
async def get_practice(practice_id: str):
    d = await db.practices.find_one({"practice_id": practice_id}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Practice not found")
    d["illustration_url"] = illustration_url(d["practice_id"])
    d["has_illustration"] = bool(d.get("illustration_path"))
    return {"practice": d}


@api.get("/glossary")
async def list_glossary():
    return {"glossary": GLOSSARY}


@api.get("/teachings")
async def list_teachings():
    return {"teachings": TEACHINGS}


@api.get("/teachings/{teaching_id}")
async def get_teaching(teaching_id: str):
    t = next((x for x in TEACHINGS if x["teaching_id"] == teaching_id), None)
    if not t:
        raise HTTPException(status_code=404, detail="Teaching not found")
    return {"teaching": t}


@api.get("/illustrations/{practice_id}")
async def serve_illustration(practice_id: str):
    d = await db.practices.find_one({"practice_id": practice_id}, {"_id": 0, "illustration_path": 1})
    if not d or not d.get("illustration_path"):
        raise HTTPException(status_code=404, detail="No illustration yet")
    try:
        content, ctype = await run_in_threadpool(get_object, d["illustration_path"])
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=404, detail="Illustration unavailable")
    return Response(content=content, media_type=ctype, headers={"Cache-Control": "public, max-age=86400"})


# ---------------------------------------------------------------------------
# The Dao Path
# ---------------------------------------------------------------------------
async def get_progress_doc(user_id: str) -> dict:
    doc = await db.path_progress.find_one({"user_id": user_id}, {"_id": 0})
    if not doc:
        # Upsert, not insert: two screens opening at once used to create two
        # progress documents, and check-ins then landed on either one.
        await db.path_progress.update_one(
            {"user_id": user_id},
            {"$setOnInsert": {"stages": {}, "updated_at": now_utc()}},
            upsert=True,
        )
        doc = await db.path_progress.find_one({"user_id": user_id}, {"_id": 0})
    return doc


def stage_status(order: int, progress: dict) -> dict:
    stages = progress.get("stages", {})
    key = str(order)
    st = stages.get(key)
    prev_complete = order == 1 or stages.get(str(order - 1), {}).get("completed", False)
    if st and st.get("completed"):
        state = "completed"
    elif st and st.get("started_at"):
        state = "in_progress"
    elif prev_complete:
        state = "available"
    else:
        state = "locked"
    return {
        "state": state,
        "checkins": (st or {}).get("checkins", 0),
        "started_at": (st or {}).get("started_at"),
        "completed_at": (st or {}).get("completed_at"),
    }



# ---------------------------------------------------------------------------
# Today
# ---------------------------------------------------------------------------
@api.get("/today")
async def today(user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
    """One practice for right now, plus the pine.

    Answers "what do I do today" so the practitioner does not have to. The
    growth model is accumulated days rather than a streak, so a missed day
    costs nothing.
    """
    # The practitioner's clock: the phase, the suggestion and "practised
    # today" all follow their day, not the server's.
    now = local_now(tz)
    uid = user["user_id"]

    dates = await practice_dates(uid)
    total_days = len(dates)
    logged_today = now.strftime("%Y-%m-%d") in dates

    # The stage in progress, else the first one available.
    progress = await get_progress_doc(uid)
    stage = None
    for st in sorted(STAGES, key=lambda x: x["order"]):
        state = stage_status(st["order"], progress)["state"]
        if state == "in_progress":
            stage = st
            break
        if state == "available" and stage is None:
            # Never point a free member at a stage that would refuse them.
            if st.get("year", 1) >= 2 and billing.enforcing() and not billing.user_is_premium(user):
                continue
            stage = st

    docs = await db.practices.find({"status": "approved"}, {"_id": 0}).to_list(500)
    for d in docs:
        d["illustration_url"] = illustration_url(d["practice_id"])

    following = course.progress(await course_dates(uid), now.strftime("%Y-%m-%d"), bool(user.get("course_paused")))
    course_next = following["next"] if following["started"] and not following["paused"] else None

    payload = build_today(
        now=now,
        practices=docs,
        stage_practice_ids=(stage or {}).get("practices", []),
        total_days=total_days,
        logged_today=logged_today,
        stage_title=(stage or {}).get("title"),
        in_place_of=course.day_session(course_next["day"]) if course_next else None,
    )
    payload["stage_order"] = (stage or {}).get("order")
    payload["course"] = following
    return payload


# ---------------------------------------------------------------------------
# The twelve-week course
# ---------------------------------------------------------------------------
async def course_dates(user_id: str) -> dict:
    """{course day: first date practised}, read from the member's own logs."""
    logs = await db.logs.find(
        {"user_id": user_id, "deleted_at": None, "course_day": {"$gt": 0}}, {"_id": 0, "course_day": 1, "date": 1}
    ).to_list(5000)
    return course.first_dates(logs)


@api.get("/course")
async def get_course(user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
    done = await course_dates(user["user_id"])
    today_str = local_now(tz).strftime("%Y-%m-%d")
    return {
        "progress": course.progress(done, today_str, bool(user.get("course_paused"))),
        "weeks": course.outline(done),
    }


@api.get("/course/days/{day}")
async def get_course_day(day: int, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
    if not course.valid_day(day):
        raise HTTPException(status_code=404, detail="There is no such day in the course.")
    done = await course_dates(user["user_id"])
    return {
        "practice": course.day_session(day),
        # A later day can be read ahead of time; it just does not count yet.
        "open": course.accepts(done, day, local_now(tz).strftime("%Y-%m-%d")),
        "done_on": done.get(day),
    }


class CoursePauseIn(BaseModel):
    paused: bool


@api.post("/course/pause")
async def pause_course(body: CoursePauseIn, user: dict = Depends(get_current_user)):
    """Take the course off Today, or put it back. The place in it is kept."""
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"course_paused": body.paused}})
    return {"ok": True, "paused": body.paused}


@api.get("/path/stages")
async def path_stages(user: dict = Depends(get_current_user)):
    progress = await get_progress_doc(user["user_id"])
    result = []
    for s in sorted(STAGES, key=lambda x: x["order"]):
        info = stage_status(s["order"], progress)
        result.append(
            {
                "stage_id": s["stage_id"],
                "order": s["order"],
                "year": s["year"],
                "months": s["months"],
                "title": s["title"],
                "chinese": s["chinese"],
                "subtitle": s["subtitle"],
                "recommended_days": s["recommended_days"],
                "practice_count": len(s["practices"]),
                **info,
            }
        )
    return {"stages": result}


@api.get("/path/stages/{order}")
async def path_stage_detail(order: int, user: dict = Depends(get_current_user)):
    s = next((x for x in STAGES if x["order"] == order), None)
    if not s:
        raise HTTPException(status_code=404, detail="Stage not found")
    progress = await get_progress_doc(user["user_id"])
    info = stage_status(order, progress)
    practices = []
    for pid in s["practices"]:
        p = await db.practices.find_one({"practice_id": pid}, {"_id": 0})
        if p:
            p["illustration_url"] = illustration_url(pid)
            p["has_illustration"] = bool(p.get("illustration_path"))
            practices.append(p)
    st = progress.get("stages", {}).get(str(order), {})
    return {
        "stage": {
            **s,
            **info,
            "practices_full": practices,
            "min_checkins": s["min_checkins"],
            "self_assessment": st.get("self_assessment"),
        }
    }


@api.post("/path/stages/{order}/start")
async def start_stage(order: int, user: dict = Depends(get_current_user)):
    s = next((x for x in STAGES if x["order"] == order), None)
    if not s:
        raise HTTPException(status_code=404, detail="Stage not found")
    progress = await get_progress_doc(user["user_id"])
    info = stage_status(order, progress)
    if info["state"] == "locked":
        raise HTTPException(status_code=403, detail="Complete the previous stage first")
    if s.get("year", 1) >= 2:
        # Year 2 (Nei Gong) is the Inner Chamber path.
        billing.premium_guard(user)
    key = f"stages.{order}"
    existing = progress.get("stages", {}).get(str(order), {})
    if not existing.get("started_at"):
        await db.path_progress.update_one(
            {"user_id": user["user_id"]},
            {"$set": {f"{key}.started_at": now_utc(), f"{key}.checkins": existing.get("checkins", 0), "updated_at": now_utc()}},
        )
    return {"ok": True}


class UnlockIn(BaseModel):
    self_assessment: str  # "ready" | "more_time"


@api.post("/path/stages/{order}/complete")
async def complete_stage(order: int, body: UnlockIn, user: dict = Depends(get_current_user)):
    s = next((x for x in STAGES if x["order"] == order), None)
    if not s:
        raise HTTPException(status_code=404, detail="Stage not found")
    progress = await get_progress_doc(user["user_id"])
    st = progress.get("stages", {}).get(str(order), {})
    if not st.get("started_at"):
        raise HTTPException(status_code=403, detail="Begin this stage first")
    checkins = st.get("checkins", 0)
    if body.self_assessment != "ready":
        await db.path_progress.update_one(
            {"user_id": user["user_id"]}, {"$set": {f"stages.{order}.self_assessment": "more_time"}}
        )
        return {"unlocked": False, "reason": "You chose to give this stage more time. There is no rush."}
    if checkins < s["min_checkins"]:
        return {
            "unlocked": False,
            "reason": f"Log at least {s['min_checkins']} check-ins on this stage before moving on. You have {checkins}.",
        }
    await db.path_progress.update_one(
        {"user_id": user["user_id"]},
        {
            "$set": {
                f"stages.{order}.completed": True,
                f"stages.{order}.completed_at": now_utc(),
                f"stages.{order}.self_assessment": "ready",
                "updated_at": now_utc(),
            }
        },
    )
    return {"unlocked": True, "reason": "Stage complete. The next stage is open when you are."}


# ---------------------------------------------------------------------------
# Journal / logs
# ---------------------------------------------------------------------------
MOODS = ("still", "open", "tired", "restless", "light")


class LogIn(BaseModel):
    body: Optional[str] = Field(default="", max_length=5000)
    mood: Optional[str] = None  # still | open | tired | restless | light
    nothing_happened: bool = False
    practice_ids: List[str] = Field(default_factory=list, max_length=10)
    stage_order: Optional[int] = Field(default=None, ge=1, le=99)
    visibility: str = "private"  # private | public
    # Seconds spent in a guided session, when the log comes from one.
    duration_seconds: Optional[int] = Field(default=None, ge=0, le=6 * 3600)
    # Which day of the twelve-week course this was, if it was one.
    course_day: Optional[int] = Field(default=None, ge=1, le=course.TOTAL_DAYS)
    # The app's own name for this save. On a weak signal the answer can get
    # lost after the day was counted; trying again must not add a second entry.
    request_id: Optional[str] = Field(default=None, max_length=64)


async def practice_dates(user_id: str) -> set:
    logs = await db.logs.find({"user_id": user_id, "deleted_at": None}, {"_id": 0, "date": 1}).to_list(5000)
    return {l["date"] for l in logs}


async def refresh_practice_summary(user_id: str) -> None:
    """Keep days practised and the last practice date on the user document.

    The community list sorts and labels by these. Reading them from one
    document per person replaces a full scan of every listed member's logs on
    every visit, which did not survive more than a few hundred members.
    """
    dates = await practice_dates(user_id)
    await db.users.update_one(
        {"user_id": user_id},
        {"$set": {"practice_days": len(dates), "last_practised": max(dates) if dates else None}},
    )


async def bump_stage_checkin(user_id: str, stage_order: Optional[int], day: str):
    """One check-in per stage per day.

    Counting every save let anyone clear a stage's minimum by saving three
    entries in a minute, which made the gate meaningless.
    """
    if stage_order is None:
        return
    progress = await get_progress_doc(user_id)
    st = progress.get("stages", {}).get(str(stage_order), {})
    if st.get("started_at"):
        await db.path_progress.update_one(
            # Every date ever counted, not just the last one: the day comes from
            # the caller's time zone, so alternating far-apart zones used to give
            # a "new" day on each save and cleared a stage in a minute.
            {"user_id": user_id, f"stages.{stage_order}.checkin_dates": {"$ne": day}},
            {
                "$inc": {f"stages.{stage_order}.checkins": 1},
                "$addToSet": {f"stages.{stage_order}.checkin_dates": day},
                "$set": {f"stages.{stage_order}.last_checkin_date": day, "updated_at": now_utc()},
            },
        )


@api.post("/logs")
async def create_log(body: LogIn, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
    if body.visibility not in ("private", "public"):
        raise HTTPException(status_code=400, detail="Invalid visibility")
    if body.mood is not None and body.mood not in MOODS:
        raise HTTPException(status_code=400, detail="Invalid mood")
    if body.visibility == "public" and not (body.body or "").strip():
        raise HTTPException(status_code=400, detail="Write something before sharing with the community.")
    now = now_utc()
    today_str = local_date(now, tz)
    practice_ids = [p[:80] for p in body.practice_ids]
    course_day = body.course_day
    if course_day is not None:
        # The server knows what each course day contains; the app only says
        # which day it was.
        practice_ids = course.practices_in(course_day)
        if not course.accepts(await course_dates(user["user_id"]), course_day, today_str):
            # Still a day of practice, just not a new day of the course.
            course_day = None
    log = {
        "log_id": "log_" + uuid.uuid4().hex[:12],
        "user_id": user["user_id"],
        "body": (body.body or "").strip(),
        "mood": body.mood,
        "nothing_happened": body.nothing_happened,
        "practice_ids": practice_ids,
        "stage_order": body.stage_order,
        "visibility": body.visibility,
        "duration_seconds": body.duration_seconds,
        "created_at": now,
        "date": today_str,
        "deleted_at": None,
    }
    if course_day is not None:
        log["course_day"] = course_day
    saved = None
    if body.request_id:
        saved = await db.logs.find_one(
            {"user_id": user["user_id"], "request_id": body.request_id, "deleted_at": None}, {"_id": 0}
        )
        log["request_id"] = body.request_id
    if saved:
        log = saved
    else:
        await db.logs.insert_one(dict(log))
    # A stage counts a day whenever one of its practices is done, from
    # wherever it was started (Today, the library, the stage page).
    stage_orders = {body.stage_order} if body.stage_order is not None else set()
    stage_orders |= {st["order"] for st in STAGES if set(st["practices"]) & set(log["practice_ids"])}
    for order in stage_orders:
        await bump_stage_checkin(user["user_id"], order, log["date"])
    await refresh_practice_summary(user["user_id"])
    log.pop("deleted_at", None)
    out = {"log": log, "growth": growth_for(len(await practice_dates(user["user_id"])))}
    if body.course_day is not None:
        if user.get("course_paused"):
            await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"course_paused": False}})
        out["course"] = course.progress(await course_dates(user["user_id"]), today_str)
    return out


async def enrich_logs(docs: List[dict]) -> List[dict]:
    user_ids = list({d["user_id"] for d in docs})
    log_ids = [d["log_id"] for d in docs]
    users = {u["user_id"]: u async for u in db.users.find({"user_id": {"$in": user_ids}}, {"_id": 0})}
    prac = {p["practice_id"]: p["title"] async for p in db.practices.find({}, {"_id": 0, "practice_id": 1, "title": 1})}
    counts: dict = {}
    async for c in db.comments.aggregate(
        [{"$match": {"log_id": {"$in": log_ids}, "deleted_at": None}}, {"$group": {"_id": "$log_id", "n": {"$sum": 1}}}]
    ):
        counts[c["_id"]] = c["n"]
    for d in docs:
        u = users.get(d["user_id"], {})
        d["author"] = {"user_id": d["user_id"], "display_name": u.get("display_name"), "picture": u.get("picture")}
        d["practice_titles"] = [prac.get(pid) for pid in d.get("practice_ids", []) if prac.get(pid)]
        d["comment_count"] = counts.get(d["log_id"], 0)
    return docs


@api.get("/logs/me")
async def my_logs(user: dict = Depends(get_current_user)):
    docs = (
        await db.logs.find({"user_id": user["user_id"], "deleted_at": None}, {"_id": 0})
        .sort("created_at", -1)
        .to_list(300)
    )
    docs = await enrich_logs(docs)
    return {"logs": docs}


@api.get("/logs/feed")
async def feed(user: dict = Depends(get_current_user)):
    hidden = await safety.hidden_user_ids(db, user["user_id"])
    docs = (
        await db.logs.find(
            {"visibility": "public", "deleted_at": None, "hidden": {"$ne": True}, "user_id": {"$nin": list(hidden)}},
            {"_id": 0},
        )
        .sort("created_at", -1)
        .to_list(100)
    )
    docs = await enrich_logs(docs)
    return {"logs": docs}


class LogNoteIn(BaseModel):
    body: Optional[str] = Field(default="", max_length=5000)
    mood: Optional[str] = None


@api.patch("/logs/{log_id}")
async def add_log_note(log_id: str, body: LogNoteIn, user: dict = Depends(get_current_user)):
    """Add a word or a mood to a day already counted.

    A finished session counts the day at once, so closing the app on the
    "Finished" screen never loses it; the note comes after, if at all.
    """
    if body.mood is not None and body.mood not in MOODS:
        raise HTTPException(status_code=400, detail="Invalid mood")
    text = (body.body or "").strip()
    existing = await db.logs.find_one({"log_id": log_id, "user_id": user["user_id"], "deleted_at": None}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Log not found")
    if existing.get("visibility") == "public" and not text:
        raise HTTPException(status_code=400, detail="A shared reflection needs a few words.")
    res = await db.logs.update_one(
        {"log_id": log_id, "user_id": user["user_id"], "deleted_at": None},
        {"$set": {"body": text, "mood": body.mood, "nothing_happened": not text}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Log not found")
    return {"log": await db.logs.find_one({"log_id": log_id}, {"_id": 0, "deleted_at": 0})}


@api.delete("/logs/{log_id}")
async def delete_log(log_id: str, user: dict = Depends(get_current_user)):
    if not await privacy.soft_delete(db, "logs", {"log_id": log_id, "user_id": user["user_id"]}):
        raise HTTPException(status_code=404, detail="Log not found")
    await refresh_practice_summary(user["user_id"])
    return {"ok": True}


# ---------------------------------------------------------------------------
# Comments (replies on shared reflections)
# ---------------------------------------------------------------------------
class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=1000)

    @field_validator("body", mode="before")
    @classmethod
    def _trim(cls, v):
        return v.strip() if isinstance(v, str) else v


async def enrich_comments(docs: List[dict]) -> List[dict]:
    ids = list({d["user_id"] for d in docs})
    users = {u["user_id"]: u async for u in db.users.find({"user_id": {"$in": ids}}, {"_id": 0})}
    for d in docs:
        u = users.get(d["user_id"], {})
        d["author"] = {"user_id": d["user_id"], "display_name": u.get("display_name"), "picture": u.get("picture")}
    return docs


async def visible_log(log_id: str, user: dict) -> dict:
    log = await db.logs.find_one({"log_id": log_id, "deleted_at": None}, {"_id": 0})
    if not log:
        raise HTTPException(status_code=404, detail="Reflection not found")
    if log["user_id"] != user["user_id"]:
        if log["visibility"] != "public":
            raise HTTPException(status_code=403, detail="This reflection is private")
        if log.get("hidden") or log["user_id"] in await safety.hidden_user_ids(db, user["user_id"]):
            raise HTTPException(status_code=404, detail="Reflection not found")
    return log


@api.get("/logs/{log_id}")
async def get_log(log_id: str, user: dict = Depends(get_current_user)):
    log = await visible_log(log_id, user)
    (log,) = await enrich_logs([log])
    hidden = await safety.hidden_user_ids(db, user["user_id"])
    comments = (
        await db.comments.find(
            {"log_id": log_id, "deleted_at": None, "hidden": {"$ne": True}, "user_id": {"$nin": list(hidden)}},
            {"_id": 0},
        )
        .sort("created_at", 1)
        .to_list(300)
    )
    comments = await enrich_comments(comments)
    return {"log": log, "comments": comments}


@api.post("/logs/{log_id}/comments")
async def add_comment(log_id: str, body: CommentIn, user: dict = Depends(get_current_user)):
    await visible_log(log_id, user)
    now = now_utc()
    c = {
        "comment_id": "cmt_" + uuid.uuid4().hex[:12],
        "log_id": log_id,
        "user_id": user["user_id"],
        "body": body.body.strip(),
        "created_at": now,
        "deleted_at": None,
    }
    await db.comments.insert_one(dict(c))
    c.pop("deleted_at", None)
    (c,) = await enrich_comments([c])
    return {"comment": c}


@api.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, user: dict = Depends(get_current_user)):
    if not await privacy.soft_delete(db, "comments", {"comment_id": comment_id, "user_id": user["user_id"]}):
        raise HTTPException(status_code=404, detail="Comment not found")
    return {"ok": True}


# ---------------------------------------------------------------------------
# Meetups (real-world practice circles)
# ---------------------------------------------------------------------------
import math


def haversine_km(lat1, lon1, lat2, lon2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


class MeetupIn(Trimmed):
    title: str = Field(min_length=3, max_length=100)
    description: str = Field(default="", max_length=1000)
    tradition: str = "mixed"  # dao | ayurveda | mixed
    location_name: str = Field(min_length=2, max_length=140)
    city: str = Field(min_length=1, max_length=80)
    starts_at: str = Field(max_length=40)  # ISO datetime
    capacity: Optional[int] = Field(default=None, ge=2, le=500)
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)


def normalise_start(raw: str) -> str:
    """A meetup start as one canonical UTC ISO string, or a 400.

    Listing compares these as strings, so "2026-10-01T10:00:00.000Z" and
    "2026-10-01T10:00:00+00:00" have to become the same shape on the way in,
    and a start in the past (or years out) is refused.
    """
    try:
        dt = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=400, detail="That start time is not valid.")
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    try:
        dt = dt.astimezone(timezone.utc)
    except OverflowError:  # year 1 or 9999, pushed off the calendar by its zone
        raise HTTPException(status_code=400, detail="That start time is not valid.")
    now = now_utc()
    if dt < now - timedelta(minutes=5):
        raise HTTPException(status_code=400, detail="Pick a time that has not passed yet.")
    if dt > now + timedelta(days=366):
        raise HTTPException(status_code=400, detail="Circles can be planned up to a year ahead.")
    return dt.isoformat()


class RsvpIn(BaseModel):
    waiver_accepted: bool = False


@api.post("/meetups")
async def create_meetup(body: MeetupIn, user: dict = Depends(get_current_user)):
    if body.tradition not in ("dao", "ayurveda", "mixed"):
        raise HTTPException(status_code=400, detail="Invalid tradition")
    m = {
        "meetup_id": "mtp_" + uuid.uuid4().hex[:12],
        "host_id": user["user_id"],
        "title": body.title.strip(),
        "description": body.description.strip(),
        "tradition": body.tradition,
        "location_name": body.location_name.strip(),
        "city": body.city.strip(),
        "starts_at": normalise_start(body.starts_at),
        "capacity": body.capacity,
        # About a kilometre: enough to sort circles by distance, not enough to
        # pinpoint the host's home if they created it from there.
        "lat": round(body.lat, 2) if body.lat is not None else None,
        "lng": round(body.lng, 2) if body.lng is not None else None,
        "created_at": now_utc(),
        "deleted_at": None,
    }
    await db.meetups.insert_one(dict(m))
    # host auto-RSVPs
    await db.rsvps.update_one(
        {"meetup_id": m["meetup_id"], "user_id": user["user_id"]},
        {"$setOnInsert": {"waiver_accepted": True, "created_at": now_utc()}},
        upsert=True,
    )
    m.pop("deleted_at", None)
    return {"meetup": m}


MEETUP_FIELDS = ("meetup_id", "host_id", "title", "description", "tradition", "location_name", "city", "starts_at", "capacity", "lat", "lng")


async def meetup_cards(docs: List[dict], user_id: str, lat=None, lng=None) -> List[dict]:
    """Cards for many meetups in four queries, whatever the count."""
    ids = [m["meetup_id"] for m in docs]
    hosts = {
        u["user_id"]: u
        async for u in db.users.find({"user_id": {"$in": list({m["host_id"] for m in docs})}}, {"_id": 0})
    }
    counts: dict = {}
    mine: set = set()
    async for r in db.rsvps.find({"meetup_id": {"$in": ids}}, {"_id": 0, "meetup_id": 1, "user_id": 1}):
        counts[r["meetup_id"]] = counts.get(r["meetup_id"], 0) + 1
        if r["user_id"] == user_id:
            mine.add(r["meetup_id"])
    out = []
    for m in docs:
        host = hosts.get(m["host_id"]) or {}
        distance = None
        if lat is not None and lng is not None and m.get("lat") is not None and m.get("lng") is not None:
            distance = round(haversine_km(lat, lng, m["lat"], m["lng"]), 1)
        out.append(
            {
                **{k: m.get(k) for k in MEETUP_FIELDS},
                "host": {"user_id": m["host_id"], "display_name": host.get("display_name"), "picture": host.get("picture")},
                "attendees": counts.get(m["meetup_id"], 0),
                "is_rsvped": m["meetup_id"] in mine,
                "is_host": m["host_id"] == user_id,
                "distance_km": distance,
            }
        )
    return out


async def meetup_card(m: dict, user_id: str, lat=None, lng=None) -> dict:
    (card,) = await meetup_cards([m], user_id, lat, lng)
    return card


@api.get("/meetups")
async def list_meetups(user: dict = Depends(get_current_user), lat: Optional[float] = None, lng: Optional[float] = None):
    # "nan" and "inf" are valid floats to the parser but not places on Earth.
    if lat is None or lng is None or not (abs(lat) <= 90 and abs(lng) <= 180):
        lat = lng = None
    now_iso = (now_utc() - timedelta(hours=3)).isoformat()
    hidden = await safety.hidden_user_ids(db, user["user_id"])
    docs = (
        await db.meetups.find(
            {"deleted_at": None, "hidden": {"$ne": True}, "starts_at": {"$gte": now_iso}, "host_id": {"$nin": list(hidden)}},
            {"_id": 0},
        )
        .sort("starts_at", 1)
        .to_list(200)
    )
    cards = await meetup_cards(docs, user["user_id"], lat, lng)
    if lat is not None and lng is not None:
        cards.sort(key=lambda c: (c["distance_km"] is None, c["distance_km"] if c["distance_km"] is not None else 0, c["starts_at"]))
    else:
        cards.sort(key=lambda c: c["starts_at"])
    return {"meetups": cards}


@api.get("/meetups/{meetup_id}")
async def get_meetup(meetup_id: str, user: dict = Depends(get_current_user)):
    m = await db.meetups.find_one({"meetup_id": meetup_id, "deleted_at": None}, {"_id": 0})
    if not m or (m["host_id"] != user["user_id"] and (m.get("hidden") or m["host_id"] in await safety.hidden_user_ids(db, user["user_id"]))):
        raise HTTPException(status_code=404, detail="Meetup not found")
    card = await meetup_card(m, user["user_id"])
    rsvps = await db.rsvps.find({"meetup_id": meetup_id}, {"_id": 0}).to_list(300)
    hidden = await safety.hidden_user_ids(db, user["user_id"])
    ids = [r["user_id"] for r in rsvps if r["user_id"] not in hidden]
    users = {u["user_id"]: u async for u in db.users.find({"user_id": {"$in": ids}}, {"_id": 0})}
    attendees = [
        {"user_id": uid, "display_name": users.get(uid, {}).get("display_name"), "picture": users.get(uid, {}).get("picture")}
        for uid in ids
    ]
    return {"meetup": {**card, "attendee_list": attendees}}


@api.post("/meetups/{meetup_id}/rsvp")
async def rsvp(meetup_id: str, body: RsvpIn, user: dict = Depends(get_current_user)):
    m = await db.meetups.find_one({"meetup_id": meetup_id, "deleted_at": None}, {"_id": 0})
    if not m or (
        m["host_id"] != user["user_id"]
        and (m.get("hidden") or m["host_id"] in await safety.hidden_user_ids(db, user["user_id"]))
    ):
        raise HTTPException(status_code=404, detail="Meetup not found")
    if not body.waiver_accepted:
        raise HTTPException(status_code=400, detail="Please accept the liability waiver to join")
    if m.get("capacity"):
        count = await db.rsvps.count_documents({"meetup_id": meetup_id})
        already = await db.rsvps.find_one({"meetup_id": meetup_id, "user_id": user["user_id"]})
        if not already and count >= m["capacity"]:
            raise HTTPException(status_code=409, detail="This circle is full")
    await db.rsvps.update_one(
        {"meetup_id": meetup_id, "user_id": user["user_id"]},
        {"$set": {"waiver_accepted": True}, "$setOnInsert": {"created_at": now_utc()}},
        upsert=True,
    )
    return {"ok": True, "is_rsvped": True}


@api.delete("/meetups/{meetup_id}/rsvp")
async def cancel_rsvp(meetup_id: str, user: dict = Depends(get_current_user)):
    await db.rsvps.delete_one({"meetup_id": meetup_id, "user_id": user["user_id"]})
    return {"ok": True, "is_rsvped": False}


@api.delete("/meetups/{meetup_id}")
async def delete_meetup(meetup_id: str, user: dict = Depends(get_current_user)):
    if not await privacy.soft_delete(db, "meetups", {"meetup_id": meetup_id, "host_id": user["user_id"]}):
        raise HTTPException(status_code=404, detail="Meetup not found")
    return {"ok": True}


# ---------------------------------------------------------------------------
# Stats / streaks / badges
# ---------------------------------------------------------------------------
MILESTONES = [7, 30, 90, 365]


def compute_streaks(dates: List[str], today=None) -> dict:
    if not dates:
        return {"current": 0, "longest": 0, "total_days": 0}
    unique = sorted(set(dates))
    dvals = [datetime.strptime(d, "%Y-%m-%d").date() for d in unique]
    longest = 1
    run = 1
    for i in range(1, len(dvals)):
        if (dvals[i] - dvals[i - 1]).days == 1:
            run += 1
            longest = max(longest, run)
        else:
            run = 1
    today = today or now_utc().date()
    current = 0
    if dvals[-1] in (today, today - timedelta(days=1)):
        current = 1
        for i in range(len(dvals) - 1, 0, -1):
            if (dvals[i] - dvals[i - 1]).days == 1:
                current += 1
            else:
                break
    return {"current": current, "longest": longest, "total_days": len(unique)}


async def build_stats(user_id: str, tz: tzinfo = timezone.utc) -> dict:
    logs = await db.logs.find({"user_id": user_id, "deleted_at": None}, {"_id": 0, "date": 1}).to_list(5000)
    dates = [l["date"] for l in logs]
    streaks = compute_streaks(dates, local_now(tz).date())
    total_logs = len(logs)
    achieved = [m for m in MILESTONES if streaks["longest"] >= m or streaks["total_days"] >= m]
    is_elder = streaks["longest"] >= 90 or streaks["total_days"] >= 108
    return {
        # The public standing. Accumulated days, never a streak — see today.py.
        "growth": growth_for(streaks["total_days"]),
        "streak_current": streaks["current"],
        "streak_longest": streaks["longest"],
        "total_days": streaks["total_days"],
        "total_logs": total_logs,
        "milestones": MILESTONES,
        "milestones_achieved": achieved,
        "is_elder": is_elder,
    }


@api.get("/stats/me")
async def my_stats(user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
    stats = await build_stats(user["user_id"], tz)
    progress = await get_progress_doc(user["user_id"])
    completed = sum(1 for v in progress.get("stages", {}).values() if v.get("completed"))
    stats["stages_completed"] = completed
    stats["stages_total"] = len(STAGES)
    return {"stats": stats}


# ---------------------------------------------------------------------------
# Community following
# ---------------------------------------------------------------------------
@api.get("/community/practitioners")
async def practitioners(user: dict = Depends(get_current_user)):
    hidden = await safety.hidden_user_ids(db, user["user_id"])
    # Most recently practised first. Recency is a fact about who is around;
    # a streak ranking would be a claim about who is doing better. Read from
    # the summary on each user document, so this is one query at any size.
    users = (
        await db.users.find(
            {
                "onboarded": True,
                "user_id": {"$nin": list(hidden | {user["user_id"], ARCHIVE_USER["user_id"]})},
                "suspended": {"$ne": True},
            },
            {"_id": 0},
        )
        .sort([("last_practised", -1), ("created_at", -1)])
        .limit(50)
        .to_list(50)
    )
    ids = [u["user_id"] for u in users]
    following = {
        f["following_id"]
        async for f in db.follows.find({"follower_id": user["user_id"], "following_id": {"$in": ids}}, {"_id": 0})
    }
    out = [
        {
            **community_user(u),
            "growth": growth_for(u.get("practice_days") or 0),
            "last_practised": u.get("last_practised"),
            "is_following": u["user_id"] in following,
        }
        for u in users
    ]
    out.sort(key=lambda x: (x["last_practised"] or "", x["display_name"] or ""), reverse=True)
    return {"practitioners": out}


@api.get("/community/users/{user_id}")
async def user_profile(user_id: str, user: dict = Depends(get_current_user)):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not u or (user_id != user["user_id"] and user_id in await safety.hidden_user_ids(db, user["user_id"])):
        raise HTTPException(status_code=404, detail="User not found")
    stats = await build_stats(user_id)
    followers = await db.follows.count_documents({"following_id": user_id})
    following = await db.follows.count_documents({"follower_id": user_id})
    is_following = bool(await db.follows.find_one({"follower_id": user["user_id"], "following_id": user_id}))
    logs = (
        await db.logs.find(
            {"user_id": user_id, "visibility": "public", "deleted_at": None, "hidden": {"$ne": True}}, {"_id": 0}
        )
        .sort("created_at", -1)
        .to_list(50)
    )
    logs = await enrich_logs(logs)
    return {
        "profile": {
            **community_user(u),
            **stats,
            "followers": followers,
            "following": following,
            "is_following": is_following,
            "is_blocked": user_id in await safety.blocked_by_me(db, user["user_id"]),
        },
        "logs": logs,
    }


@api.post("/community/users/{user_id}/follow")
async def follow(user_id: str, user: dict = Depends(get_current_user)):
    if user_id == user["user_id"]:
        raise HTTPException(status_code=400, detail="You cannot follow yourself")
    if not await db.users.find_one({"user_id": user_id}) or user_id in await safety.hidden_user_ids(db, user["user_id"]):
        raise HTTPException(status_code=404, detail="User not found")
    await db.follows.update_one(
        {"follower_id": user["user_id"], "following_id": user_id},
        {"$setOnInsert": {"created_at": now_utc()}},
        upsert=True,
    )
    return {"ok": True, "is_following": True}


@api.delete("/community/users/{user_id}/follow")
async def unfollow(user_id: str, user: dict = Depends(get_current_user)):
    await db.follows.delete_one({"follower_id": user["user_id"], "following_id": user_id})
    return {"ok": True, "is_following": False}


@api.get("/")
async def root():
    return {"message": "Immortality — Dao Longevity API"}


@api.get("/health")
async def health():
    await db.command("ping")
    return {"ok": True}


api.include_router(
    auth_extra.build_router(
        db,
        get_current_user,
        hash_password=hash_password,
        verify_password=verify_password,
        create_session=create_session,
        rate_limit=enforce_auth_rate_limit,
        upsert_oauth_user=upsert_oauth_user,
        public_user=public_user,
    )
)
api.include_router(billing.build_router(db, get_current_user, public_user))
api.include_router(lineages.build_router(db, get_current_user, hidden_user_ids=lambda uid: safety.hidden_user_ids(db, uid)))
api.include_router(safety.build_router(db, get_current_user))
api.include_router(privacy.build_router(db, get_current_user, public_user))
api.include_router(reminders.build_router(db, get_current_user, public_user))


async def optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    """The signed-in member if there is one; visitors are allowed through as None."""
    if not authorization:
        return None
    try:
        return await get_current_user(authorization)
    except HTTPException:
        return None


api.include_router(analytics.build_router(db, optional_user, get_current_user, safety.is_admin))
app.include_router(api)

@app.exception_handler(RequestValidationError)
async def invalid_request(_request: Request, exc: RequestValidationError):
    """Say what is wrong without repeating the input back.

    The default answer quotes the value, so a bad password came back in plain
    text, and a NaN could not be written as JSON and turned into a 500.
    """
    errors = [{"type": e.get("type"), "loc": list(e.get("loc", ())), "msg": e.get("msg")} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


# Origins come from CORS_ORIGINS (comma-separated) in deployed environments.
# Auth travels in an Authorization header rather than a cookie, so credentialed
# CORS is not needed — and "*" with allow_credentials is rejected by browsers.
_cors_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=_cors_origins or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Seeding + illustration generation
# ---------------------------------------------------------------------------
# Immortal is Chinese Dao practice only (Ash, 2026-10-01). The Ayurveda
# entries stay in the seed files so old logs that name them still open, but
# they are retired: never listed, never suggested.
LIVE_TRADITIONS = ("dao",)


def practice_status(p: dict) -> str:
    return "approved" if p.get("tradition") in LIVE_TRADITIONS else "retired"


def seed_fingerprint() -> str:
    blob = json.dumps([PRACTICES, FOUNDING_LINEAGES, ARCHIVE_USER, LIVE_TRADITIONS], sort_keys=True, default=str)
    return hashlib.sha256(blob.encode()).hexdigest()


async def seed_content():
    # Cloud Run starts a fresh instance whenever traffic rises, and each one
    # used to rewrite every practice and lineage. Skip when nothing changed.
    fingerprint = seed_fingerprint()
    meta = await db.meta.find_one({"_id": "seed"})
    if meta and meta.get("fingerprint") == fingerprint:
        return
    for i, p in enumerate(PRACTICES):
        existing = await db.practices.find_one({"practice_id": p["practice_id"]}, {"_id": 0})
        doc = {**p, "order": i, "status": practice_status(p)}
        if existing:
            doc["illustration_path"] = existing.get("illustration_path")
            await db.practices.update_one({"practice_id": p["practice_id"]}, {"$set": doc})
        else:
            doc["illustration_path"] = None
            await db.practices.insert_one(doc)
    logger.info("Seeded %d practices", len(PRACTICES))

    await db.users.update_one(
        {"user_id": ARCHIVE_USER["user_id"]},
        {"$setOnInsert": {**ARCHIVE_USER, "created_at": now_utc()}},
        upsert=True,
    )
    for lin in FOUNDING_LINEAGES:
        await db.lineages.update_one(
            {"lineage_id": lin["lineage_id"]},
            {
                "$set": {**lin, "author_id": ARCHIVE_USER["user_id"], "parent_id": None},
                "$setOnInsert": {"created_at": now_utc(), "deleted_at": None},
            },
            upsert=True,
        )
    logger.info("Seeded %d founding lineages", len(FOUNDING_LINEAGES))
    await db.meta.update_one({"_id": "seed"}, {"$set": {"fingerprint": fingerprint, "at": now_utc()}}, upsert=True)


async def backfill_practice_summaries():
    """Members who logged before the summary fields existed get them once."""
    try:
        async for u in db.users.find({"practice_days": {"$exists": False}}, {"_id": 0, "user_id": 1}):
            await refresh_practice_summary(u["user_id"])
    except Exception as e:  # noqa: BLE001
        logger.warning("practice summary backfill stopped: %s", e)


async def generate_illustrations():
    """Lazily generate ink-wash illustrations for practices missing one."""
    if not EMERGENT_KEY:
        return
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
    except Exception as e:  # noqa: BLE001
        logger.warning("emergentintegrations unavailable: %s", e)
        return
    pending = await db.practices.find({"illustration_path": None}, {"_id": 0, "practice_id": 1}).to_list(100)
    for p in pending:
        pid = p["practice_id"]
        subject = PRACTICE_ILLUSTRATION_SUBJECT.get(pid, "a calm meditative scene")
        prompt = ILLUSTRATION_STYLE + subject
        try:
            chat = LlmChat(
                api_key=EMERGENT_KEY,
                session_id=f"illus-{pid}",
                system_message="You generate calm ink-wash illustrations.",
            )
            chat.with_model("gemini", "gemini-3.1-flash-image-preview").with_params(modalities=["image", "text"])
            _text, images = await chat.send_message_multimodal_response(UserMessage(text=prompt))
            if not images:
                logger.warning("No image returned for %s", pid)
                continue
            img = images[0]
            data = base64.b64decode(img["data"])
            path = f"{APP_NAME}/illustrations/{pid}.png"
            await run_in_threadpool(put_object, path, data, img.get("mime_type", "image/png"))
            await db.practices.update_one({"practice_id": pid}, {"$set": {"illustration_path": path}})
            logger.info("Generated illustration for %s", pid)
        except Exception as e:  # noqa: BLE001
            logger.warning("Illustration generation failed for %s: %s", pid, e)
        await asyncio.sleep(0.5)
    logger.info("Illustration generation pass complete")


INDEXES = [
    ("users", "email", {"unique": True}),
    ("users", "user_id", {"unique": True}),
    ("user_sessions", "session_token", {"unique": True}),
    ("user_sessions", "expires_at", {"expireAfterSeconds": 0}),
    ("logs", [("user_id", 1), ("created_at", -1)], {}),
    ("logs", [("visibility", 1), ("created_at", -1)], {}),
    ("users", [("last_practised", -1)], {}),
    ("users", "email_reminder_enabled", {}),
    ("path_progress", "user_id", {"unique": True}),
    ("blocks", [("blocker_id", 1), ("blocked_id", 1)], {"unique": True}),
    ("blocks", "blocked_id", {}),
    ("reports", [("kind", 1), ("target_id", 1), ("status", 1)], {}),
    ("reports", [("status", 1), ("created_at", -1)], {}),
    ("follows", [("follower_id", 1), ("following_id", 1)], {"unique": True}),
    ("comments", [("log_id", 1), ("created_at", 1)], {}),
    ("rsvps", [("meetup_id", 1), ("user_id", 1)], {"unique": True}),
    ("meetups", [("starts_at", 1)], {}),
    ("auth_attempts", "key", {}),
    ("auth_attempts", "at", {"expireAfterSeconds": AUTH_WINDOW_SECONDS}),
    ("lineages", "lineage_id", {"unique": True}),
    ("lineages", "parent_id", {}),
    ("lineage_members", [("lineage_id", 1), ("user_id", 1)], {"unique": True}),
    ("lineage_members", "user_id", {}),
    ("lineage_notes", [("lineage_id", 1), ("created_at", -1)], {}),
    ("password_resets", "email", {}),
    ("password_resets", "expires_at", {"expireAfterSeconds": 0}),
    ("events", "at", {"expireAfterSeconds": analytics.KEEP_DAYS * 86400}),
    ("events", [("day", 1), ("name", 1)], {}),
    ("events", "user_id", {}),
    *[(coll, "purge_at", {"expireAfterSeconds": 0}) for coll in privacy.DELETABLE],
]


async def ensure_indexes():
    # One failure must not stop startup: MongoDB-compatible hosts (e.g.
    # Firestore) support most index options but not always every one.
    for coll, keys, opts in INDEXES:
        try:
            await db[coll].create_index(keys, **opts)
        except Exception as e:  # noqa: BLE001
            logger.warning("index %s.%s skipped: %s", coll, keys, e)


@app.on_event("startup")
async def on_startup():
    # In the background: on Firestore an index build can take minutes, far
    # longer than a Cloud Run startup probe waits, and queries work without it.
    asyncio.create_task(ensure_indexes())
    asyncio.create_task(privacy.schedule_old_deletions(db))
    await seed_content()
    asyncio.create_task(backfill_practice_summaries())
    init_storage()
    asyncio.create_task(generate_illustrations())


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
