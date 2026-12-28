"""Consent, export and the purge of deleted posts.

What the Privacy Policy promises about a member's data, kept in one place so
the document and the server cannot drift apart:

- agreeing to the Terms and Privacy Policy is recorded, with the version and
  the time, and the journal has its own separate yes;
- a member can download everything they gave us;
- something a member deletes is hidden at once and gone for good within 30
  days. Posts that were reported or hidden by a moderator are kept 180 days,
  which India's IT Rules, 2021 (rule 3(1)(g)) ask for.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Awaitable, Callable

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

# The date at the top of the Terms and the Privacy Policy. Change it when a
# change to either matters to members: the app then asks everyone again.
# The app has the same value in frontend/src/legal/version.ts.
LEGAL_VERSION = "2026-12-29"

PURGE_AFTER = timedelta(days=30)
PURGE_AFTER_REPORTED = timedelta(days=180)

# collection -> (kind used in reports, id field)
DELETABLE = {
    "logs": ("log", "log_id"),
    "comments": ("comment", "comment_id"),
    "lineages": ("lineage", "lineage_id"),
    "lineage_notes": ("note", "note_id"),
    "meetups": ("meetup", "meetup_id"),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def soft_delete(db, coll: str, query: dict) -> bool:
    """Hide a member's own item now and set the day it is erased."""
    kind, id_field = DELETABLE[coll]
    doc = await db[coll].find_one(query, {"_id": 0})
    if not doc:
        return False
    if doc.get("deleted_at"):
        return True
    reported = doc.get("hidden") or await db.reports.find_one({"kind": kind, "target_id": doc[id_field]}, {"_id": 1})
    now = _now()
    keep = PURGE_AFTER_REPORTED if reported else PURGE_AFTER
    await db[coll].update_one({id_field: doc[id_field]}, {"$set": {"deleted_at": now, "purge_at": now + keep}})
    return True


async def schedule_old_deletions(db) -> None:
    """Items deleted before purge dates existed get one, counted from today."""
    now = _now()
    for coll, (kind, id_field) in DELETABLE.items():
        async for doc in db[coll].find({"deleted_at": {"$ne": None}, "purge_at": {"$exists": False}}, {"_id": 0}):
            if not doc.get("deleted_at"):
                continue
            reported = doc.get("hidden") or await db.reports.find_one(
                {"kind": kind, "target_id": doc[id_field]}, {"_id": 1}
            )
            keep = PURGE_AFTER_REPORTED if reported else PURGE_AFTER
            await db[coll].update_one({id_field: doc[id_field]}, {"$set": {"purge_at": now + keep}})


def consent_fields(version: str) -> dict:
    now = _now()
    return {"legal_version": version, "legal_accepted_at": now, "journal_consent_at": now}


class ConsentIn(BaseModel):
    adult: bool
    terms: bool
    journal: bool
    version: str


def check_consent(body: ConsentIn) -> None:
    if not (body.adult and body.terms and body.journal):
        raise HTTPException(status_code=400, detail="Please tick each box to continue.")
    if body.version != LEGAL_VERSION:
        raise HTTPException(status_code=409, detail="These documents have changed. Please update or reload the app.")


def build_router(db, get_current_user: Callable[..., Awaitable[dict]], public_user: Callable[[dict], dict]) -> APIRouter:
    router = APIRouter()

    @router.post("/account/consent")
    async def give_consent(body: ConsentIn, user: dict = Depends(get_current_user)):
        check_consent(body)
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": consent_fields(body.version)})
        return {"user": public_user(await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0}))}

    @router.get("/account/export")
    async def export(user: dict = Depends(get_current_user)):
        """Everything this member gave us, in plain JSON."""
        uid = user["user_id"]

        async def rows(coll: str, query: dict) -> list:
            return await db[coll].find(query, {"_id": 0}).to_list(None)

        profile = {k: v for k, v in user.items() if k not in ("_id", "hashed_password")}
        return {
            "about": "Your Immortal data. Other members' posts are not included.",
            "exported_at": _now(),
            "profile": profile,
            "journal": await rows("logs", {"user_id": uid}),
            "comments": await rows("comments", {"user_id": uid}),
            "path_progress": await rows("path_progress", {"user_id": uid}),
            "lineages_recorded": await rows("lineages", {"author_id": uid}),
            "lineages_carried": await rows("lineage_members", {"user_id": uid}),
            "lineage_notes": await rows("lineage_notes", {"user_id": uid}),
            "circles_hosted": await rows("meetups", {"host_id": uid}),
            "circles_joined": await rows("rsvps", {"user_id": uid}),
            "following": [r["following_id"] for r in await rows("follows", {"follower_id": uid})],
            "blocked": [r["blocked_id"] for r in await rows("blocks", {"blocker_id": uid})],
            "reports_sent": [
                {k: v for k, v in r.items() if k != "resolved_by"} for r in await rows("reports", {"reporter_id": uid})
            ],
            "usage_events": await rows("events", {"user_id": uid}),
        }

    return router
