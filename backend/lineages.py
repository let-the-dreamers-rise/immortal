"""Lineages (传承): long-horizon practices the community carries together.

Most Daoist cultivation methods were never tested the way modern practices
are: they run for years and were passed down, adjusted and recorded by the
people who did them. A lineage is one such practice written down by a member,
then adopted by others who log their days and leave field notes on what they
noticed. Anyone can start a new lineage that builds on an existing one (a
branch), so adjustments stay attached to the method they came from.

Nothing a member writes here reaches anyone else until it has been checked:
see review.py. Every read below goes through ``get_live`` or filters on
``IS_APPROVED``.

Nothing here ranks people. Progress is shown as days practised, never as a
streak or a leaderboard.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone, tzinfo
from typing import Awaitable, Callable, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

import safety
from billing import enforcing, user_is_premium
from localtime import client_tz, local_now
from review import (
    APPROVED,
    CHANGES,
    DECLINED,
    IS_APPROVED,
    MAX_WAITING,
    NOTE_IS_OPEN,
    PENDING,
    RISKS,
    note_needs_check,
    status_of,
)

FREE_LINEAGE_LIMIT = 1
NOTE_KINDS = ("observation", "adjustment", "caution", "question")
# "Carried it recently" means logged a day within this window. A day is
# dated in each member's own time zone, so a 24-hour window is the honest
# way to compare members across the world.
RECENT = timedelta(hours=24)
ACTIVITY_LIMIT = 20
# Kept between the author and the moderator.
REVIEW_FIELDS = ("review_note", "reviewed_by", "reviewed_at", "submitted_at", "declared_risks", "approved_at")
TAKEN_DOWN = "This practice has been taken down for a safety check. Please stop practising it for now."


class LineageIn(BaseModel):
    title: str = Field(min_length=3, max_length=80)
    chinese: str = Field(default="", max_length=20)
    summary: str = Field(min_length=10, max_length=400)
    method: str = Field(min_length=10, max_length=4000)
    # Both required: a method nobody could name a risk for is a method nobody
    # has thought about yet.
    avoid_if: str = Field(min_length=10, max_length=1000)  # who should leave it out, or ask a doctor first
    cautions: str = Field(min_length=10, max_length=1000)  # when to stop
    origin: str = Field(default="", max_length=400)  # where it comes from, and how long they have done it
    # Which of review.RISKS it involves. An empty list is an answer ("none of these").
    declared_risks: List[str] = Field(max_length=len(RISKS))
    horizon_days: int = Field(ge=7, le=3650)
    daily_minutes: int = Field(ge=1, le=240)
    based_on_practice_id: Optional[str] = Field(default=None, max_length=80)
    parent_id: Optional[str] = Field(default=None, max_length=64)

    # Length limits apply after trimming, so a title of spaces is refused
    # instead of saved blank.
    @field_validator("title", "chinese", "summary", "method", "avoid_if", "cautions", "origin", mode="before")
    @classmethod
    def _trim(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("declared_risks")
    @classmethod
    def _known(cls, v):
        if any(k not in RISKS for k in v):
            raise ValueError("unknown risk")
        return sorted(set(v))

    def text_fields(self) -> dict:
        return {
            k: getattr(self, k)
            for k in (
                "title", "chinese", "summary", "method", "avoid_if", "cautions", "origin",
                "declared_risks", "horizon_days", "daily_minutes",
            )
        }


class NoteIn(BaseModel):
    body: str = Field(min_length=2, max_length=2000)
    kind: str = "observation"

    @field_validator("body", mode="before")
    @classmethod
    def _trim(cls, v):
        return v.strip() if isinstance(v, str) else v


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def progress_for(member: Optional[dict], horizon_days: int, now: datetime) -> Optional[dict]:
    """Days practised and days since starting, for one member of a lineage.

    ``now`` is in the viewer's time zone, and the start date is read in the
    same zone, so "day 1" and "today" are the viewer's days.
    """
    if not member:
        return None
    days = len(member.get("checkin_dates") or [])
    started = _as_utc(member["started_at"])
    since = (now.date() - started.astimezone(now.tzinfo or timezone.utc).date()).days + 1
    return {
        "started_at": started,
        "days_practised": days,
        "days_since_start": since,
        "percent": min(100, round(days * 100 / horizon_days)) if horizon_days else 0,
        "checked_in_today": now.strftime("%Y-%m-%d") in (member.get("checkin_dates") or []),
    }


async def _no_one(_user_id: str) -> set:
    return set()


def build_router(
    db,
    get_current_user: Callable[..., Awaitable[dict]],
    hidden_user_ids: Callable[[str], Awaitable[set]] = _no_one,
) -> APIRouter:
    router = APIRouter()

    async def authors_for(ids: List[str]) -> dict:
        return {
            u["user_id"]: {"user_id": u["user_id"], "display_name": u.get("display_name"), "picture": u.get("picture")}
            async for u in db.users.find({"user_id": {"$in": list(set(ids))}}, {"_id": 0})
        }

    async def get_live(lineage_id: str, user: Optional[dict] = None) -> dict:
        doc = await db.lineages.find_one({"lineage_id": lineage_id, "deleted_at": None}, {"_id": 0})
        if doc and user and doc["author_id"] != user["user_id"] and not safety.is_admin(user):
            if status_of(doc) != APPROVED:
                # Someone already carrying it needs to hear "stop", not "not found".
                if doc.get("approved_at") and await db.lineage_members.find_one(
                    {"lineage_id": lineage_id, "user_id": user["user_id"]}, {"_id": 1}
                ):
                    raise HTTPException(status_code=404, detail=TAKEN_DOWN)
                doc = None
            elif doc.get("hidden") or doc["author_id"] in await hidden_user_ids(user["user_id"]):
                doc = None
        if not doc:
            raise HTTPException(status_code=404, detail="Lineage not found")
        return doc

    def own_view(d: dict, user_id: str) -> dict:
        """The lineage without what only its author and the moderator should read."""
        out = {k: v for k, v in d.items() if d["author_id"] == user_id or k not in REVIEW_FIELDS}
        out.pop("reviewed_by", None)
        return {"avoid_if": "", "origin": "", **out, "review_status": status_of(d), "revision": d.get("revision", 1)}

    async def cards(docs: List[dict], user_id: str, now: Optional[datetime] = None) -> List[dict]:
        ids = [d["lineage_id"] for d in docs]
        authors = await authors_for([d["author_id"] for d in docs])
        members: dict = {}
        mine: dict = {}
        async for m in db.lineage_members.find({"lineage_id": {"$in": ids}}, {"_id": 0}):
            members[m["lineage_id"]] = members.get(m["lineage_id"], 0) + 1
            if m["user_id"] == user_id:
                mine[m["lineage_id"]] = m
        notes: dict = {}
        async for n in db.lineage_notes.find(
            {"lineage_id": {"$in": ids}, "deleted_at": None, **NOTE_IS_OPEN}, {"_id": 0, "lineage_id": 1}
        ):
            notes[n["lineage_id"]] = notes.get(n["lineage_id"], 0) + 1
        branches: dict = {}
        async for b in db.lineages.find(
            {"parent_id": {"$in": ids}, "deleted_at": None, **IS_APPROVED}, {"_id": 0, "parent_id": 1}
        ):
            branches[b["parent_id"]] = branches.get(b["parent_id"], 0) + 1
        now = now or _now()
        return [
            {
                **own_view(d, user_id),
                "author": authors.get(d["author_id"], {"user_id": d["author_id"], "display_name": None}),
                "practitioners": members.get(d["lineage_id"], 0),
                "note_count": notes.get(d["lineage_id"], 0),
                "branch_count": branches.get(d["lineage_id"], 0),
                "my_progress": progress_for(mine.get(d["lineage_id"]), d["horizon_days"], now),
                "is_author": d["author_id"] == user_id,
            }
            for d in docs
        ]

    @router.get("/lineages")
    async def list_lineages(scope: str = "all", user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
        q: dict = {"deleted_at": None}
        if scope == "mine":
            joined = [m["lineage_id"] async for m in db.lineage_members.find({"user_id": user["user_id"]}, {"_id": 0})]
            q["$or"] = [{"author_id": user["user_id"]}, {"lineage_id": {"$in": joined}, **IS_APPROVED}]
        else:
            hidden = await hidden_user_ids(user["user_id"])
            q["hidden"] = {"$ne": True}
            q.update(IS_APPROVED)
            q["author_id"] = {"$nin": list(hidden)}
        # Newest 200 at most. Before, an unsorted 200 meant that once there
        # were more, which ones showed was down to storage order.
        docs = await db.lineages.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
        out = await cards(docs, user["user_id"], local_now(tz))
        # Most carried first, then newest: a lineage many people keep is the
        # most useful one to find, and that is a fact about the method.
        out.sort(key=lambda c: (c["practitioners"], c["created_at"]), reverse=True)
        return {"lineages": out}

    @router.post("/lineages")
    async def create_lineage(body: LineageIn, user: dict = Depends(get_current_user)):
        if enforcing() and not user_is_premium(user):
            authored = await db.lineages.count_documents(
                {"author_id": user["user_id"], "deleted_at": None, "review_status": {"$ne": DECLINED}}
            )
            if authored >= FREE_LINEAGE_LIMIT:
                raise HTTPException(
                    status_code=402,
                    detail="Recording more than one lineage is part of the Inner Chamber membership.",
                )
        waiting = await db.lineages.count_documents(
            {"author_id": user["user_id"], "deleted_at": None, "review_status": PENDING}
        )
        if waiting >= MAX_WAITING:
            raise HTTPException(
                status_code=429,
                detail=f"You already have {MAX_WAITING} practices waiting to be checked. Please wait for an answer on one of them first.",
            )
        parent = await get_live(body.parent_id, user) if body.parent_id else None
        doc = {
            "lineage_id": "lin_" + uuid.uuid4().hex[:12],
            "author_id": user["user_id"],
            **body.text_fields(),
            "based_on_practice_id": body.based_on_practice_id or (parent or {}).get("based_on_practice_id"),
            "parent_id": parent["lineage_id"] if parent else None,
            "review_status": PENDING,
            "revision": 1,
            "submitted_at": _now(),
            "created_at": _now(),
            "deleted_at": None,
        }
        await db.lineages.insert_one(dict(doc))
        # The author carries their own lineage from day one.
        await db.lineage_members.update_one(
            {"lineage_id": doc["lineage_id"], "user_id": user["user_id"]},
            {"$setOnInsert": {"started_at": _now(), "checkin_dates": []}},
            upsert=True,
        )
        (card,) = await cards([doc], user["user_id"])
        return {"lineage": card}

    @router.put("/lineages/{lineage_id}")
    async def edit_lineage(lineage_id: str, body: LineageIn, user: dict = Depends(get_current_user)):
        """The author changes what they wrote and sends it to be checked again.

        Not once it is approved: other people are already following that text.
        A changed method is a new branch.
        """
        res = await db.lineages.update_one(
            {
                "lineage_id": lineage_id,
                "author_id": user["user_id"],
                "deleted_at": None,
                "review_status": {"$in": [PENDING, CHANGES, None]},
            },
            {
                "$set": {**body.text_fields(), "review_status": PENDING, "submitted_at": _now()},
                "$inc": {"revision": 1},
            },
        )
        if res.matched_count == 0:
            doc = await db.lineages.find_one({"lineage_id": lineage_id, "author_id": user["user_id"], "deleted_at": None})
            if not doc:
                raise HTTPException(status_code=404, detail="Lineage not found")
            raise HTTPException(
                status_code=409,
                detail=(
                    "People may already be following this text, so it can't be changed. Start a branch instead."
                    if status_of(doc) == APPROVED
                    else "This practice was not accepted, so it can't be sent again."
                ),
            )
        doc = await db.lineages.find_one({"lineage_id": lineage_id}, {"_id": 0})
        (card,) = await cards([doc], user["user_id"])
        return {"lineage": card}

    @router.get("/lineages/activity")
    async def activity(user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
        """What happened in the lineages I carry: who else practised, and notes I have not seen."""
        uid = user["user_id"]
        mine = await db.lineage_members.find({"user_id": uid}, {"_id": 0}).to_list(ACTIVITY_LIMIT)
        if not mine:
            return {"lineages": []}
        hidden = list(await hidden_user_ids(uid))
        others = {"$nin": [uid, *hidden]}
        docs = {
            d["lineage_id"]: d
            async for d in db.lineages.find(
                {"lineage_id": {"$in": [m["lineage_id"] for m in mine]}, "deleted_at": None, "hidden": {"$ne": True}},
                {"_id": 0},
            )
        }
        now = _now()
        today = local_now(tz).strftime("%Y-%m-%d")
        out = []
        for m in mine:
            d = docs.get(m["lineage_id"])
            if not d:
                continue
            lid = d["lineage_id"]
            status, is_author = status_of(d), d["author_id"] == uid
            if status != APPROVED and not is_author:
                # Carrying something that was taken down: say so, and nothing else.
                if d.get("approved_at"):
                    out.append(
                        {
                            "lineage_id": lid,
                            "title": d["title"],
                            "chinese": d.get("chinese", ""),
                            "taken_down": True,
                            "review": None,
                            "carried_recently": 0,
                            "recent_names": [],
                            "new_notes": 0,
                            "latest_note": None,
                            "checked_in_today": False,
                        }
                    )
                continue
            recent = await db.lineage_members.find(
                {"lineage_id": lid, "user_id": others, "last_checkin_at": {"$gte": now - RECENT}}, {"_id": 0, "user_id": 1}
            ).to_list(200)
            seen = _as_utc(m.get("last_seen_at") or m["started_at"])
            unseen = await db.lineage_notes.count_documents(
                {"lineage_id": lid, "user_id": others, "deleted_at": None, "hidden": {"$ne": True}, **NOTE_IS_OPEN, "created_at": {"$gt": seen}}
            )
            latest = await db.lineage_notes.find(
                {"lineage_id": lid, "user_id": others, "deleted_at": None, "hidden": {"$ne": True}, **NOTE_IS_OPEN}, {"_id": 0}
            ).sort("created_at", -1).to_list(1)
            names = await authors_for([r["user_id"] for r in recent[:3]] + [n["user_id"] for n in latest])
            out.append(
                {
                    "lineage_id": lid,
                    "title": d["title"],
                    "chinese": d.get("chinese", ""),
                    "taken_down": False,
                    # News for the author. "Approved" is news only until they open it.
                    "review": (
                        {"status": status, "note": d.get("review_note", "")}
                        if is_author
                        and (status != APPROVED or (d.get("reviewed_at") and _as_utc(d["reviewed_at"]) > seen))
                        else None
                    ),
                    "carried_recently": len(recent),
                    "recent_names": [names[r["user_id"]]["display_name"] for r in recent[:3] if r["user_id"] in names],
                    "new_notes": unseen,
                    "latest_note": (
                        {
                            "author": names.get(latest[0]["user_id"], {}).get("display_name"),
                            "from_author": latest[0]["user_id"] == d["author_id"],
                            "kind": latest[0]["kind"],
                            "body": latest[0]["body"][:200],
                            "created_at": latest[0]["created_at"],
                        }
                        if latest
                        else None
                    ),
                    "checked_in_today": today in (m.get("checkin_dates") or []),
                }
            )
        # Today shows the first three, so what someone must know comes first.
        out.sort(
            key=lambda a: (a["taken_down"], a["review"] is not None, a["new_notes"], a["carried_recently"]), reverse=True
        )
        return {"lineages": out}

    @router.get("/lineages/{lineage_id}/preview")
    async def preview(lineage_id: str):
        """What an invited person sees before they have an account."""
        doc = await db.lineages.find_one(
            {"lineage_id": lineage_id, "deleted_at": None, "hidden": {"$ne": True}, **IS_APPROVED}, {"_id": 0}
        )
        author = doc and await db.users.find_one(
            {"user_id": doc["author_id"]}, {"_id": 0, "display_name": 1, "suspended": 1}
        )
        if not doc or (author or {}).get("suspended"):
            raise HTTPException(status_code=404, detail="Lineage not found")
        carrying = await db.lineage_members.count_documents({"lineage_id": lineage_id})
        recent = await db.lineage_members.count_documents(
            {"lineage_id": lineage_id, "last_checkin_at": {"$gte": _now() - RECENT}}
        )
        return {
            "lineage": {
                "lineage_id": lineage_id,
                "title": doc["title"],
                "chinese": doc.get("chinese", ""),
                "summary": doc["summary"],
                "horizon_days": doc["horizon_days"],
                "daily_minutes": doc["daily_minutes"],
                "author_name": (author or {}).get("display_name"),
                "practitioners": carrying,
                "carried_recently": recent,
            }
        }

    @router.get("/lineages/{lineage_id}")
    async def get_lineage(lineage_id: str, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
        doc = await get_live(lineage_id, user)
        now = local_now(tz)
        hidden = await hidden_user_ids(user["user_id"])
        (card,) = await cards([doc], user["user_id"], now)
        parent = None
        if doc.get("parent_id"):
            p = await db.lineages.find_one({"lineage_id": doc["parent_id"], "deleted_at": None}, {"_id": 0})
            if p and (status_of(p) == APPROVED or p["author_id"] == user["user_id"]):
                parent = {"lineage_id": p["lineage_id"], "title": p["title"], "chinese": p.get("chinese")}
        branch_docs = await db.lineages.find(
            {
                "parent_id": lineage_id,
                "deleted_at": None,
                "hidden": {"$ne": True},
                "author_id": {"$nin": list(hidden)},
                **IS_APPROVED,
            },
            {"_id": 0},
        ).to_list(50)
        branches = await cards(branch_docs, user["user_id"], now)
        notes = (
            await db.lineage_notes.find(
                {
                    "lineage_id": lineage_id,
                    "deleted_at": None,
                    "hidden": {"$ne": True},
                    "user_id": {"$nin": list(hidden)},
                    # A held note is still there for the person who wrote it.
                    "$or": [NOTE_IS_OPEN, {"user_id": user["user_id"]}],
                },
                {"_id": 0, "reviewed_by": 0, "reviewed_at": 0},
            )
            .sort("created_at", -1)
            .to_list(200)
        )
        members = await db.lineage_members.find(
            {"lineage_id": lineage_id, "user_id": {"$nin": list(hidden)}}, {"_id": 0}
        ).to_list(500)
        people = await authors_for([n["user_id"] for n in notes] + [m["user_id"] for m in members])
        for n in notes:
            n["author"] = people.get(n["user_id"], {"user_id": n["user_id"], "display_name": None})
            n["from_author"] = n["user_id"] == doc["author_id"]
        # Opening a lineage marks its notes as read for the Today screen.
        await db.lineage_members.update_one(
            {"lineage_id": lineage_id, "user_id": user["user_id"]}, {"$set": {"last_seen_at": _now()}}
        )
        carriers = sorted(
            (
                {**people.get(m["user_id"], {"user_id": m["user_id"]}), **progress_for(m, doc["horizon_days"], now)}
                for m in members
            ),
            key=lambda c: c["started_at"],
        )
        practice = None
        if doc.get("based_on_practice_id"):
            practice = await db.practices.find_one(
                {"practice_id": doc["based_on_practice_id"]}, {"_id": 0, "practice_id": 1, "title": 1}
            )
        return {
            "lineage": {**card, "parent": parent, "practice": practice},
            "branches": branches,
            "notes": notes,
            "carriers": carriers[:50],
        }

    @router.delete("/lineages/{lineage_id}")
    async def delete_lineage(lineage_id: str, user: dict = Depends(get_current_user)):
        res = await db.lineages.update_one(
            {"lineage_id": lineage_id, "author_id": user["user_id"], "deleted_at": None},
            {"$set": {"deleted_at": _now()}},
        )
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Lineage not found")
        return {"ok": True}

    @router.post("/lineages/{lineage_id}/join")
    async def join(lineage_id: str, user: dict = Depends(get_current_user)):
        await get_live(lineage_id, user)
        await db.lineage_members.update_one(
            {"lineage_id": lineage_id, "user_id": user["user_id"]},
            {"$setOnInsert": {"started_at": _now(), "checkin_dates": []}},
            upsert=True,
        )
        return {"ok": True}

    @router.delete("/lineages/{lineage_id}/join")
    async def leave(lineage_id: str, user: dict = Depends(get_current_user)):
        await db.lineage_members.delete_one({"lineage_id": lineage_id, "user_id": user["user_id"]})
        return {"ok": True}

    @router.post("/lineages/{lineage_id}/checkin")
    async def checkin(lineage_id: str, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)):
        doc = await get_live(lineage_id, user)
        now = local_now(tz)
        today = now.strftime("%Y-%m-%d")
        res = await db.lineage_members.update_one(
            {"lineage_id": lineage_id, "user_id": user["user_id"]},
            {"$addToSet": {"checkin_dates": today}, "$set": {"last_checkin_at": _now()}},
        )
        if res.matched_count == 0:
            raise HTTPException(status_code=403, detail="Take up this lineage before logging a day.")
        member = await db.lineage_members.find_one({"lineage_id": lineage_id, "user_id": user["user_id"]}, {"_id": 0})
        return {"my_progress": progress_for(member, doc["horizon_days"], now)}

    @router.post("/lineages/{lineage_id}/notes")
    async def add_note(
        lineage_id: str, body: NoteIn, user: dict = Depends(get_current_user), tz: tzinfo = Depends(client_tz)
    ):
        doc = await get_live(lineage_id, user)
        if body.kind not in NOTE_KINDS:
            raise HTTPException(status_code=400, detail="Invalid note kind")
        member = await db.lineage_members.find_one({"lineage_id": lineage_id, "user_id": user["user_id"]}, {"_id": 0})
        day = None
        if member:
            now = local_now(tz)
            day = (now.date() - _as_utc(member["started_at"]).astimezone(tz).date()).days + 1
        note = {
            "note_id": "lnote_" + uuid.uuid4().hex[:12],
            "lineage_id": lineage_id,
            "user_id": user["user_id"],
            "kind": body.kind,
            "body": body.body.strip(),
            "day": day,
            "review_status": PENDING if note_needs_check(body.kind, body.body) else APPROVED,
            "created_at": _now(),
            "deleted_at": None,
        }
        await db.lineage_notes.insert_one(dict(note))
        note["author"] = {"user_id": user["user_id"], "display_name": user.get("display_name"), "picture": user.get("picture")}
        note["from_author"] = doc["author_id"] == user["user_id"]
        return {"note": note}

    @router.delete("/lineage-notes/{note_id}")
    async def delete_note(note_id: str, user: dict = Depends(get_current_user)):
        res = await db.lineage_notes.update_one(
            {"note_id": note_id, "user_id": user["user_id"]}, {"$set": {"deleted_at": _now()}}
        )
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="Note not found")
        return {"ok": True}

    return router


async def erase_user(db, user_id: str) -> None:
    """Account deletion: remove everything this user wrote in lineages."""
    await db.lineage_members.delete_many({"user_id": user_id})
    await db.lineage_notes.delete_many({"user_id": user_id})
    authored = [d["lineage_id"] async for d in db.lineages.find({"author_id": user_id}, {"_id": 0, "lineage_id": 1})]
    if authored:
        await db.lineage_members.delete_many({"lineage_id": {"$in": authored}})
        await db.lineage_notes.delete_many({"lineage_id": {"$in": authored}})
        # Branches survive their parent; they just stop pointing at it.
        await db.lineages.update_many({"parent_id": {"$in": authored}}, {"$set": {"parent_id": None}})
        await db.lineages.delete_many({"lineage_id": {"$in": authored}})
