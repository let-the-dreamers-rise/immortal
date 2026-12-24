"""Founding lineages, recorded by the Immortal Archive so the space is not empty.

Each one is a long-horizon method drawn from the practice library, written the
way a member would write it: what to do, for how long, and what to watch for.
The framing stays historical and observational, never therapeutic.

They go through the same questions a member answers (who should leave it out,
when to stop). They are open from the start because their safety was looked at
when this text was written, not because the archive is exempt.
"""

from datetime import datetime, timezone

ARCHIVE_USER = {
    "user_id": "user_archive",
    "email": "archive@immortal.invalid",
    "display_name": "Immortal Archive",
    "hashed_password": None,
    "auth_provider": "system",
    "picture": None,
    "bio": "Founding lineages drawn from the Daoist yangsheng record.",
    "intention": None,
    "path_choice": "dao",
    # Not onboarded, so the archive never shows up as a practitioner to follow.
    "onboarded": False,
}

FOUNDING_LINEAGES = [
    {
        "lineage_id": "lin_zhanzhuang100",
        "title": "One Hundred Days of Standing",
        "chinese": "站桩百日",
        "summary": "Zhan zhuang, the standing post, held daily for a hundred days. Traditional teachers treat the first hundred days as the foundation before anything else is added.",
        "method": "Stand with feet shoulder-width apart, knees soft, arms rounded as if holding a large tree at chest height. Start at 2 minutes and add a minute a week, up to 15. Stay at any length for as long as you like. Breathe naturally through the nose and do not force stillness. Log each day you stand, and leave a note whenever something changes: heat in the hands, trembling, restlessness, or nothing at all.",
        "avoid_if": "Ask your doctor first if you have a heart condition, blood pressure that isn't under control or tablets for it, if you faint or feel faint when you stand for long, or if you are pregnant.",
        "cautions": "Light trembling is common. Hard shaking means it is time to rest. Sit down at the first sign of dizziness or faintness, or if the knees hurt. Stand higher, lower the arms, and keep a chair behind you.",
        "horizon_days": 100,
        "daily_minutes": 15,
        "based_on_practice_id": "zhan-zhuang",
    },
    {
        "lineage_id": "lin_baduanjinyear",
        "title": "A Year of the Eight Brocades",
        "chinese": "八段锦一年",
        "summary": "The full Ba Duan Jin sequence every morning for a year, recording how the forms change across four seasons.",
        "method": "Each morning, perform all eight brocades in order, 6 to 8 repetitions each, slowly and with the breath. In each season, pick one brocade to study closely and leave a note on what you notice in it. The seasonal notes are the heart of this lineage: how the same form feels in winter and in summer.",
        "avoid_if": "Ask your doctor or physiotherapist first if you have osteoporosis, a disc problem, a recent operation, a heart condition or blood pressure that isn't under control, or if you are pregnant. With glaucoma or vertigo, leave out the fifth and sixth brocades.",
        "cautions": "Keep every movement comfortable. Fold only part way, with a long back and the head above the heart. Turn the head slowly. Lower the heels softly. Stop if you get dizzy or a joint hurts.",
        "horizon_days": 365,
        "daily_minutes": 15,
        "based_on_practice_id": "ba-duan-jin",
    },
    {
        "lineage_id": "lin_liuzijue90",
        "title": "Six Sounds, Ninety Days",
        "chinese": "六字诀",
        "summary": "Liuzijue: the six exhaled sounds xu, he, hu, si, chui and xi, practised daily for one season.",
        "method": "Sit or stand upright. On an easy exhale, voice one sound softly. Take an ordinary breath, then sound it again. Three times per sound to begin with, six when that is easy, moving through all six in order. Keep the inhale natural through the nose. Note which sounds feel easy and which feel strained, and whether that shifts over the ninety days.",
        "avoid_if": "Ask your doctor first if you have a heart or lung condition, a history of fainting, epilepsy or panic attacks, or if you are pregnant.",
        "cautions": "Never strain the exhale or hold the breath. Stop and breathe normally if you feel light-headed, tight in the chest or panicky.",
        "horizon_days": 90,
        "daily_minutes": 10,
        "based_on_practice_id": "long-breath",
    },
    {
        "lineage_id": "lin_dantianwinter",
        "title": "Returning to the Lower Dantian",
        "chinese": "意守丹田",
        "summary": "Resting attention at the lower dantian during quiet sitting, daily for 180 days, as the neidan texts describe for laying the foundation.",
        "method": "Sit comfortably with the spine upright. Breathe low into the belly and let attention rest gently just below the navel, without pushing or visualising anything. Start at 5 or 10 minutes, and go up to 20 only if it stays comfortable. When attention wanders, return it without judgement. Record your days and write a note whenever you notice warmth, fullness, or simply a quieter mind.",
        "avoid_if": "Ask a doctor or mental health professional first if you have ever had psychosis, bipolar disorder, dissociation, severe trauma or panic attacks, or have epilepsy.",
        "cautions": "Keep attention light. If you feel pressure in the head, agitated, unreal or panicky, open your eyes, walk, and stop for the day. If it comes back or you sleep badly, set this down and talk to a doctor.",
        "horizon_days": 180,
        "daily_minutes": 20,
        "based_on_practice_id": "dantian-breathing",
    },
]
FOUNDING_LINEAGES = [{**lin, "review_status": "approved", "revision": 1} for lin in FOUNDING_LINEAGES]

# Founding lineages the archive no longer offers. Listed nowhere, joined by
# nobody; whoever was carrying one is told to stop.
#
# lin_smallorbit3y asked people to do the microcosmic orbit alone for thirty
# minutes a day over three years. Published reports describe psychosis set off in
# vulnerable people by qigong (the cause is hard to prove), long daily meditation is where difficult
# experiences are most often reported, and the tradition itself taught this one
# in person. An app that cannot see the person should not set it as a practice.
WITHDRAWN_LINEAGES = ["lin_smallorbit3y"]
WITHDRAWN = {
    "review_status": "declined",
    "review_note": "Withdrawn: best learned from a teacher in person.",
    # It had been open, which is what makes the app tell its carriers.
    "approved_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
}
