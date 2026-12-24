"""The safety check: nobody else sees a member's practice until a person has read it.

Immortal is a place where a community tries long practices together, so a
method written by one member is something other people will do with their
bodies. Before this, a lineage was public the moment it was saved.

- A new lineage is ``pending``. Its author can see it and practise it; nobody
  else can list it, open it, preview it, join it or be invited to it.
- A moderator (ADMIN_EMAILS) approves it, asks for changes with a note, or
  declines it. The author sees which, and why, in the app.
- Asking for changes is not a refusal: the author edits and sends it again.
- Every edit goes back to the queue, and an approval names the revision that
  was read, so nothing can change between the reading and the approval.
- An approved lineage can be taken down again. The people carrying it are told
  to stop, rather than finding it gone.
- Field notes are open at once unless they change the method ("adjustment") or
  touch something on the list below. Those wait for the same check.

``flags_for`` points a reviewer at words worth a second look. It decides
nothing: an unflagged method can still be dangerous, and "no fasting" is
flagged as well. The check looks for obvious risks. It is not a medical
approval, and nothing in the app may call it one.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Awaitable, Callable, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import safety

PENDING, APPROVED, CHANGES, DECLINED = "pending", "approved", "changes", "declined"
# One author cannot fill the queue of a moderator who works alone.
MAX_WAITING = 3

# A lineage counts as checked only if it says so. One with no status at all
# (written before this existed) is waiting, not approved.
IS_APPROVED = {"review_status": APPROVED}
# None matches documents without the field.
IS_WAITING = {"review_status": {"$in": [PENDING, None]}}
# Notes are open unless they were held.
NOTE_IS_OPEN = {"review_status": {"$nin": [PENDING, DECLINED]}}

# What an author is asked about before sending, and what the reviewer is shown.
RISKS = {
    "breath_hold": "Holding the breath, or fast breathing",
    "fasting": "Fasting or eating much less",
    "swallowed": "Herbs, supplements or anything swallowed",
    "heat_cold": "Strong heat, cold or going without water",
    "long_still": "More than 30 minutes without moving",
    "strain": "Balance, head-down or deep bending",
    "less_sleep": "Sleeping less",
}

# (key, serious, label, pattern). "Serious" means it should not be approved as written.
_FLAGS = [
    (
        "medicine", True, "Mentions medicine or treatment",
        r"\b(medicines?|medications?|meds|tablets?|insulin|chemo\w*|doctors? (?:are|is) wrong|instead of (?:a |your )?(?:doctor|treatment|hospital))\b",
    ),
    (
        "cure", True, "Promises a cure or a longer life",
        r"\b(cures?|cured|curing|heals? (?:cancer|disease|illness|diabetes)|treats? (?:cancer|disease|illness|diabetes|depression|anxiety)|reverse(?:s)? ag(?:e)?ing|live (?:for)?ever|become immortal|guaranteed?)\b",
    ),
    (
        "breath_hold", True, "Holding the breath or fast breathing",
        r"\b((?:hold|holds|holding|held|retain|retains|retaining|stop|stopping) (?:\w+ ){0,3}breath(?:ing)?|breath[- ]?(?:hold\w*|retention)|retention|kumbhaka|bhastrika|kapalabhati|hyperventilat\w*|(?:fast|rapid|forceful)(?:ly)? breath\w*|breathe (?:fast|rapidly|forcefully)|apn(?:o)?ea|闭气|閉氣)\b",
    ),
    (
        "fasting", True, "Fasting or eating much less",
        r"\b(fast(?:ing|s|ed)?(?= (?:for|until|from|on|day|daily|\d|two|three|seven))|fasting|bigu|without (?:food|eating|water)|(?:no|skip|skipping|avoid) (?:food|meals?|eating|grains?|water|dinner|breakfast|lunch)|don'?t eat|stop eating|dry fast\w*|辟谷|辟穀)\b",
    ),
    (
        "swallowed", True, "Something swallowed",
        r"\b(cinnabar|mercury|arsenic|realgar|lead powder|elixirs?|pills?|herbs?|herbal|supplements?|tinctures?|mushrooms?|psilocybin|cannabis|ayahuasca|ephedra|alcohol|urine)\b",
    ),
    (
        "heat_cold", True, "Strong heat, cold or water",
        r"\b(ice (?:bath|water)|cold (?:plunge|shower|water|exposure)|saunas?|in the snow|underwater|under water|boiling|sun[- ]?gaz\w*|(?:look|gaze|gazing|stare|staring|looking) (?:\w+ ){0,3}sun)\b",
    ),
    (
        "less_sleep", True, "Sleeping less",
        r"\b(without sleep|no sleep|stay(?:ing)? awake|sleep (?:less|only|no more)|skip(?:ping)? sleep|sleep deprivation|all[- ]night)\b",
    ),
    (
        "pain", True, "Pushing through pain",
        r"\b((?:push|work|go|stand|sit|practi[sc]e|train|keep going) (?:\w+ ){0,3}through (?:\w+ ){0,3}(?:pain|dizz\w+|faint\w*|exhaustion)|ignore (?:\w+ ){0,3}(?:pain|dizz\w+|faint\w*)|until you (?:faint|collapse|pass out|drop))\b",
    ),
    (
        "strain", False, "Balance, head-down or deep bending",
        r"\b(headstands?|handstands?|upside[- ]down|inver(?:t|sions?)|(?:deep|full) (?:squat|bend|backbend)s?|backbends?|splits|one leg)\b",
    ),
    (
        "inner_work", False, "Moving energy by force, or intense inner work",
        r"\b(microcosmic|small heavenly|macrocosmic|kundalini|(?:force|push|drive|pump) (?:\w+ ){0,3}(?:qi|chi|energy)|小周天|大周天)\b",
    ),
    (
        "sexual", False, "Sexual practice",
        r"\b(semen|ejaculat\w*|orgasm\w*|sexual\w*|celiba\w*)\b",
    ),
]
_COMPILED = [(k, serious, label, re.compile(p, re.IGNORECASE)) for k, serious, label, p in _FLAGS]


def flags_for(*texts: Optional[str], daily_minutes: int = 0) -> List[dict]:
    """Things a reviewer should look at, with the words that raised them."""
    text = "\n".join(t for t in texts if t)
    out = []
    for key, serious, label, pattern in _COMPILED:
        # Chinese has no word boundaries, so those terms are matched plainly.
        words = [m.group(0) for m in pattern.finditer(text)]
        words += [w for w in re.findall(r"[\u4e00-\u9fff]{2,}", pattern.pattern) if w in text]
        if words:
            out.append({"key": key, "serious": serious, "label": label, "words": sorted({w.lower() for w in words})[:5]})
    if daily_minutes > 60:
        out.append({"key": "long", "serious": False, "label": "More than an hour a day", "words": [f"{daily_minutes} minutes"]})
    return out


def lineage_flags(doc: dict) -> List[dict]:
    return flags_for(
        doc.get("title"), doc.get("chinese"), doc.get("summary"), doc.get("method"),
        daily_minutes=doc.get("daily_minutes") or 0,
    )


def note_needs_check(kind: str, body: str) -> bool:
    return kind == "adjustment" or any(f["serious"] for f in flags_for(body))


def status_of(doc: dict) -> str:
    return doc.get("review_status") or PENDING


class DecisionIn(BaseModel):
    decision: str  # approved | changes | declined
    # What the author reads. Needed for anything but an approval.
    note: str = Field(default="", max_length=1000)
    # The revision the reviewer read.
    revision: int = Field(default=1, ge=1)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def build_router(db, get_current_user: Callable[..., Awaitable[dict]]) -> APIRouter:
    router = APIRouter()

    async def admin(user: dict = Depends(get_current_user)) -> dict:
        if not safety.is_admin(user):
            raise HTTPException(status_code=404, detail="Not found")
        return user

    async def suspended_ids() -> list:
        return [u["user_id"] async for u in db.users.find({"suspended": True}, {"_id": 0, "user_id": 1})]

    async def waiting_queries():
        gone = await suspended_ids()
        lineages = {**IS_WAITING, "deleted_at": None, "author_id": {"$nin": gone}}
        notes = {"review_status": PENDING, "deleted_at": None, "user_id": {"$nin": gone}}
        return lineages, notes

    @router.get("/admin/review/count")
    async def count(_: dict = Depends(admin)):
        lineages, notes = await waiting_queries()
        return {"waiting": await db.lineages.count_documents(lineages) + await db.lineage_notes.count_documents(notes)}

    @router.get("/admin/review")
    async def queue(moderator: dict = Depends(admin)):
        """Everything waiting, oldest first: whoever has waited longest is read first."""
        lineage_q, note_q = await waiting_queries()
        lineages = await db.lineages.find(lineage_q, {"_id": 0}).sort("submitted_at", 1).to_list(100)
        notes = await db.lineage_notes.find(note_q, {"_id": 0}).sort("created_at", 1).to_list(100)
        parents = {
            p["lineage_id"]: p
            async for p in db.lineages.find(
                {"lineage_id": {"$in": [n["lineage_id"] for n in notes] + [d["parent_id"] for d in lineages if d.get("parent_id")]}},
                {"_id": 0},
            )
        }
        people = {
            u["user_id"]: u.get("display_name")
            async for u in db.users.find(
                {"user_id": {"$in": [d["author_id"] for d in lineages] + [n["user_id"] for n in notes]}},
                {"_id": 0, "user_id": 1, "display_name": 1},
            )
        }
        return {
            "lineages": [
                {
                    **d,
                    "revision": d.get("revision", 1),
                    "author_name": people.get(d["author_id"]),
                    "is_mine": d["author_id"] == moderator["user_id"],
                    "parent_title": (parents.get(d.get("parent_id")) or {}).get("title"),
                    "declared": [RISKS[r] for r in d.get("declared_risks") or [] if r in RISKS],
                    "flags": lineage_flags(d),
                }
                for d in lineages
            ],
            "notes": [
                {
                    "note_id": n["note_id"],
                    "kind": n["kind"],
                    "body": n["body"],
                    "created_at": n["created_at"],
                    "author_name": people.get(n["user_id"]),
                    "is_mine": n["user_id"] == moderator["user_id"],
                    "lineage_id": n["lineage_id"],
                    "lineage_title": (parents.get(n["lineage_id"]) or {}).get("title"),
                    "flags": flags_for(n["body"]),
                }
                for n in notes
            ],
        }

    @router.post("/admin/review/lineages/{lineage_id}")
    async def decide_lineage(lineage_id: str, body: DecisionIn, moderator: dict = Depends(admin)):
        if body.decision not in (APPROVED, CHANGES, DECLINED):
            raise HTTPException(status_code=400, detail="Invalid decision")
        note = body.note.strip()
        if body.decision != APPROVED and len(note) < 5:
            raise HTTPException(status_code=400, detail="Write a line telling them what to change, or why.")
        doc = await db.lineages.find_one({"lineage_id": lineage_id, "deleted_at": None}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="That practice is no longer here.")
        if doc["author_id"] == "user_archive":
            raise HTTPException(status_code=400, detail="Founding lineages are changed in the app's own text.")
        change = {
            "review_status": body.decision,
            "review_note": note,
            "reviewed_by": moderator["user_id"],
            "reviewed_at": _now(),
        }
        if body.decision == APPROVED:
            change["approved_at"] = _now()
        # Old documents have no revision, which counts as the first.
        revision = {"$in": [1, None]} if body.revision == 1 else body.revision
        res = await db.lineages.update_one(
            {"lineage_id": lineage_id, "deleted_at": None, "revision": revision}, {"$set": change}
        )
        if res.matched_count == 0:
            raise HTTPException(status_code=409, detail="The author changed this after you opened it. Please read it again.")
        return {"ok": True, "review_status": body.decision}

    @router.post("/admin/review/notes/{note_id}")
    async def decide_note(note_id: str, body: DecisionIn, moderator: dict = Depends(admin)):
        if body.decision not in (APPROVED, DECLINED):
            raise HTTPException(status_code=400, detail="Invalid decision")
        res = await db.lineage_notes.update_one(
            {"note_id": note_id, "deleted_at": None},
            {"$set": {"review_status": body.decision, "reviewed_by": moderator["user_id"], "reviewed_at": _now()}},
        )
        if res.matched_count == 0:
            raise HTTPException(status_code=404, detail="That note is no longer here.")
        return {"ok": True, "review_status": body.decision}

    return router
