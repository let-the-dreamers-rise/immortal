"""Daily reminder by email, for people who practise in a browser.

A phone schedules its own reminder; a browser tab cannot. So a web member can
ask for one email a day at an hour they choose, sent only while the day has
not been counted yet.

Cloud Run sleeps between requests, so nothing here runs on a timer of its own:
a scheduler calls ``POST /api/internal/reminders/send`` every 15 minutes. The
route needs REMINDER_JOB_SECRET, and the feature stays hidden in the app until
SMTP_*, REMINDER_JOB_SECRET and PUBLIC_API_URL are all set.
"""

from __future__ import annotations

import hashlib
import hmac
import html
import logging
import os
from datetime import datetime, timedelta, timezone, tzinfo
from typing import Awaitable, Callable, Literal, Optional
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

import auth_extra
from localtime import client_tz, resolve_tz

logger = logging.getLogger("immortality.reminders")

DEFAULT_APP_URL = "https://live.d3i7j77mpp2ln4.amplifyapp.com"
# A missed scheduler run is caught up within this window, never hours late.
SEND_WINDOW = timedelta(hours=2)
# Someone who has stopped practising stops hearing from us; it resumes by
# itself the next time they practise.
QUIET_AFTER = timedelta(days=14)
MAX_FAILURES_IN_A_ROW = 5

NUDGES = (
    ("A minute, wherever you are", "Rub the palms until they are warm, then hold them apart and notice what is there. Often nothing. That counts."),
    ("Three breaths", "One hand below the navel. Breathe so the belly moves, out a little longer than in. Three is the whole thing."),
    ("A minute of stillness", "Sit as you are and decide not to move for sixty seconds. Notice where you wanted to move first."),
    ("Rest the eyes", "Look at the furthest thing you can see, and let the gaze go wide. Twenty seconds is enough."),
    ("On the way", "Walking somewhere? Breathe in over four steps, out over four. That is the whole practice."),
)


class ReminderIn(BaseModel):
    enabled: bool
    hour: int = Field(ge=0, le=23)
    minute: int = Field(ge=0, le=59)
    # Apps built before email reminders send no channel and mean the phone.
    channel: Literal["phone", "email"] = "phone"


def configured() -> bool:
    return auth_extra.smtp_configured() and all(
        os.environ.get(k) for k in ("REMINDER_JOB_SECRET", "PUBLIC_API_URL")
    )


def _unsubscribe_token(user_id: str) -> str:
    key = os.environ.get("REMINDER_JOB_SECRET", "").encode()
    return hmac.new(key, f"unsubscribe:{user_id}".encode(), hashlib.sha256).hexdigest()


def _token_ok(user_id: str, token: str) -> bool:
    if not os.environ.get("REMINDER_JOB_SECRET"):
        return False
    return hmac.compare_digest(_unsubscribe_token(user_id).encode(), token.encode())


def unsubscribe_url(user_id: str) -> str:
    query = urlencode({"u": user_id, "t": _unsubscribe_token(user_id)})
    return f"{os.environ['PUBLIC_API_URL'].rstrip('/')}/api/reminders/unsubscribe?{query}"


def is_due(user: dict, now: datetime) -> Optional[str]:
    """The member's local date if a reminder should go out now, else None."""
    local = now.astimezone(resolve_tz(user.get("email_reminder_tz"), user.get("email_reminder_offset")))
    today = local.strftime("%Y-%m-%d")
    at = local.replace(
        hour=user.get("reminder_hour", 8), minute=user.get("reminder_minute", 0), second=0, microsecond=0
    )
    if not timedelta(0) <= local - at < SEND_WINDOW:
        return None
    if user.get("email_reminder_last") == today:
        return None
    seen = max(user.get("last_practised") or "", user.get("email_reminder_since") or "")
    if (user.get("last_practised") or "") >= today:
        return None
    if seen < (local - QUIET_AFTER).strftime("%Y-%m-%d"):
        return None
    return today


def compose(user: dict, today: str) -> tuple[str, str, dict]:
    subject, line = NUDGES[datetime.fromisoformat(today).toordinal() % len(NUDGES)]
    stop = unsubscribe_url(user["user_id"])
    app_url = os.environ.get("PUBLIC_APP_URL") or DEFAULT_APP_URL
    body = (
        f"{line}\n\nPractise now: {app_url}\n\n"
        "--\nYou asked Immortal for one reminder a day. It is only sent on days you have not practised yet.\n"
        f"Stop these emails: {stop}\n"
    )
    headers = {"List-Unsubscribe": f"<{stop}>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"}
    return subject, body, headers


async def send_due(db, now: datetime) -> dict:
    sent = failed = in_a_row = 0
    cursor = db.users.find({"email_reminder_enabled": True, "suspended": {"$ne": True}}, {"_id": 0})
    async for user in cursor:
        today = is_due(user, now)
        if not today:
            continue
        # Claim the day first, so two overlapping runs cannot both send it.
        previous = user.get("email_reminder_last")
        claim = await db.users.update_one(
            {"user_id": user["user_id"], "email_reminder_enabled": True, "email_reminder_last": previous},
            {"$set": {"email_reminder_last": today}},
        )
        if claim.modified_count == 0:
            continue
        subject, body, headers = compose(user, today)
        try:
            await run_in_threadpool(auth_extra._send_mail, user["email"], subject, body, headers)
            sent += 1
            in_a_row = 0
        except Exception as e:  # noqa: BLE001 - one bad address must not stop the rest
            logger.warning("reminder email failed: %s", type(e).__name__)
            await db.users.update_one(
                {"user_id": user["user_id"], "email_reminder_last": today},
                {"$set": {"email_reminder_last": previous}},
            )
            failed += 1
            in_a_row += 1
            if in_a_row >= MAX_FAILURES_IN_A_ROW:
                logger.error("reminder run stopped after %s failures in a row", in_a_row)
                break
    return {"sent": sent, "failed": failed}


def _page(message: str, form_action: Optional[str] = None, status: int = 200) -> HTMLResponse:
    button = (
        f'<form method="post" action="{html.escape(form_action, quote=True)}">'
        '<button style="font:inherit;padding:12px 20px">Stop the emails</button></form>'
        if form_action
        else ""
    )
    return HTMLResponse(
        '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width">'
        '<meta name="robots" content="noindex"><title>Immortal reminders</title>'
        f'<body style="font:18px/1.5 Georgia,serif;max-width:30em;margin:15vh auto;padding:0 24px"><p>{message}</p>{button}',
        status_code=status,
        headers={"Referrer-Policy": "no-referrer", "Cache-Control": "no-store"},
    )


BAD_LINK = "This link is not valid. You can turn reminders off in Settings inside the app."


def build_router(
    db,
    get_current_user: Callable[..., Awaitable[dict]],
    public_user: Callable[[dict], dict],
) -> APIRouter:
    router = APIRouter()

    @router.patch("/profile/reminder")
    async def set_reminder(
        body: ReminderIn, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)
    ):
        changes: dict = {"reminder_hour": body.hour, "reminder_minute": body.minute}
        if body.channel == "phone":
            changes["reminder_enabled"] = body.enabled
        else:
            if body.enabled and not configured():
                raise HTTPException(status_code=409, detail="Email reminders are not available yet.")
            changes["email_reminder_enabled"] = body.enabled
            if body.enabled:
                now = datetime.now(timezone.utc).astimezone(tz)
                changes["email_reminder_tz"] = getattr(tz, "key", None)
                changes["email_reminder_offset"] = str(int(now.utcoffset().total_seconds() // 60))
                changes["email_reminder_since"] = now.strftime("%Y-%m-%d")
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": changes})
        fresh = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
        return {"user": public_user(fresh)}

    @router.post("/internal/reminders/send")
    async def send(x_job_secret: str = Header(default="")):
        secret = os.environ.get("REMINDER_JOB_SECRET", "")
        if not secret or not hmac.compare_digest(secret.encode(), x_job_secret.encode()):
            raise HTTPException(status_code=404, detail="Not Found")
        if not configured():
            raise HTTPException(status_code=503, detail="Email is not set up.")
        result = await send_due(db, datetime.now(timezone.utc))
        if result["failed"] and not result["sent"]:
            # A failed job shows up in the scheduler, where someone will see it.
            raise HTTPException(status_code=502, detail="No reminder could be sent.")
        return result

    # Mail scanners open every link, so opening it only asks; the button stops.
    @router.get("/reminders/unsubscribe", response_class=HTMLResponse)
    async def confirm_unsubscribe(u: str = "", t: str = ""):
        if not _token_ok(u, t):
            return _page(BAD_LINK, status=400)
        return _page("Stop the daily reminder emails from Immortal?", "?" + urlencode({"u": u, "t": t}))

    @router.post("/reminders/unsubscribe", response_class=HTMLResponse)
    async def unsubscribe(u: str = "", t: str = ""):
        if not _token_ok(u, t):
            return _page(BAD_LINK, status=400)
        await db.users.update_one({"user_id": u}, {"$set": {"email_reminder_enabled": False}})
        return _page("Done. No more reminder emails. The practice is there whenever you want it.")

    return router
