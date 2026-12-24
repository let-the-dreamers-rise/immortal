"""The twelve-week course: its content, and how a member moves through it."""

import re
import sys
from datetime import date, timedelta
from pathlib import Path

import course
import server
from conftest import run
from seed_data import PRACTICES

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tests"))

DAO = {p["practice_id"]: p for p in PRACTICES if p["tradition"] == "dao"}
MOVING = {"ba-duan-jin", "wu-qin-xi", "daoyin"}


# ---------------------------------------------------------------------------
# Content
# ---------------------------------------------------------------------------
def test_twelve_weeks_of_seven_days():
    assert len(course.WEEKS) == 12
    assert all(len(w["days"]) == 7 for w in course.WEEKS)
    assert course.TOTAL_DAYS == 84


def test_every_day_is_five_minutes_or_a_light_three():
    for n, d in enumerate(course.DAYS, 1):
        assert sum(s["seconds"] for s in d["steps"]) == d["seconds"], n
        assert d["seconds"] == (180 if d["light"] else 300), n
        assert all(s["seconds"] >= 20 for s in d["steps"]), n


def test_light_day_closes_every_week_but_the_last():
    for i, w in enumerate(course.WEEKS):
        assert [d["light"] for d in w["days"]] == [False] * 6 + [i < 11]


def test_steps_point_at_real_dao_steps():
    for n, d in enumerate(course.DAYS, 1):
        for s in d["steps"]:
            assert s["practice_id"] in DAO, (n, s["practice_id"])
            assert 0 <= s["step"] < len(DAO[s["practice_id"]]["instructions"]), (n, s)


def test_spoken_steps_fit_their_time():
    """The voice reads each step; it has to finish before the next one starts."""
    for n, d in enumerate(course.DAYS, 1):
        for s in d["steps"]:
            assert len(s["text"].split()) / 2 <= s["seconds"], (n, s["text"])


def test_no_movement_is_repeated_for_longer_than_two_minutes():
    for n, d in enumerate(course.DAYS, 1):
        for s in d["steps"]:
            if s["practice_id"] in MOVING:
                assert s["seconds"] <= 120, (n, s["text"])


def test_each_new_day_reads_differently():
    lines = [d["notice"] for d in course.DAYS]
    assert len(set(lines)) == len(lines)


def test_last_day_is_the_first_day():
    assert course.DAYS[83]["steps"] == course.DAYS[0]["steps"]


def test_every_practice_with_a_library_warning_has_one_here():
    used = {s["practice_id"] for d in course.DAYS for s in d["steps"] if s["seconds"] >= 40}
    missing = {p for p in used if DAO[p]["safety_note"]} - set(course.SAFETY)
    # Settled by the wording of the step itself: no holding, shorten, arms down.
    assert missing <= {"abdominal-breathing", "dantian-breathing", "otg-wang-yuan", "otg-standing-in-transit"}, missing


def test_course_promises_nothing():
    from test_content import TestClaimLanguage as Claims

    ours = [w["title"] + " " + w["about"] for w in course.WEEKS]
    ours += [d["title"] + " " + d["notice"] for d in course.DAYS]
    ours += [s["text"] for d in course.DAYS for s in d["steps"]]
    for text in ours:
        assert not Claims.CLAIM.search(text), text
        assert not re.search(r"\b(live longer|immortal|longevity|heals?|cures?|illness)\b|—", text, re.I), text


# ---------------------------------------------------------------------------
# Moving through it
# ---------------------------------------------------------------------------
def do_day(client, user, n):
    r = client.post("/api/logs", json={"course_day": n, "duration_seconds": 300}, headers=user["headers"])
    assert r.status_code == 200, r.text
    return r.json()


def yesterday_becomes(user_id, days_ago):
    """Shift every log of this member back, as if the days had passed."""
    async def go():
        async for log in server.db.logs.find({"user_id": user_id}):
            d = (date.fromisoformat(log["date"]) - timedelta(days=days_ago)).isoformat()
            await server.db.logs.update_one({"_id": log["_id"]}, {"$set": {"date": d}})
    run(go())


def progress(client, user):
    return client.get("/api/today", headers=user["headers"]).json()["course"]


def test_new_member_is_offered_day_one(client, user):
    p = progress(client, user)
    assert p["started"] is False and p["next"]["day"] == 1 and p["days_done"] == 0


def test_a_day_counts_and_the_next_one_opens_tomorrow(client, user):
    uid = user["user"]["user_id"]
    out = do_day(client, user, 1)
    assert out["log"]["course_day"] == 1 and out["growth"]["days"] == 1
    assert out["course"]["done_today"] and out["course"]["next"]["day"] == 2

    # A second new day on the same date is practice, but not course progress.
    again = do_day(client, user, 2)
    assert "course_day" not in again["log"]
    assert again["course"]["next"]["day"] == 2
    assert client.get("/api/course/days/2", headers=user["headers"]).json()["open"] is False

    yesterday_becomes(uid, 1)
    assert client.get("/api/course/days/2", headers=user["headers"]).json()["open"] is True
    assert do_day(client, user, 2)["course"]["days_done"] == 2


def test_skipping_ahead_does_not_count(client, user):
    out = do_day(client, user, 40)
    assert out["course"]["days_done"] == 0 and out["course"]["next"]["day"] == 1


def test_repeating_a_day_changes_nothing(client, user):
    do_day(client, user, 1)
    yesterday_becomes(user["user"]["user_id"], 1)
    do_day(client, user, 1)
    p = progress(client, user)
    # Repeating day 1 does not use up today's new day.
    assert p["days_done"] == 1 and p["done_today"] is False and p["next"]["day"] == 2


def test_the_course_waits(client, user):
    do_day(client, user, 1)
    yesterday_becomes(user["user"]["user_id"], 1)
    assert progress(client, user)["welcome_back"] is None
    yesterday_becomes(user["user"]["user_id"], 29)
    p = progress(client, user)
    assert p["next"]["day"] == 2 and p["days_done"] == 1
    assert "waiting" in p["welcome_back"]


def test_pause_keeps_the_place_and_practising_resumes(client, user):
    do_day(client, user, 1)
    client.post("/api/course/pause", json={"paused": True}, headers=user["headers"])
    p = progress(client, user)
    assert p["paused"] and p["next"]["day"] == 2
    do_day(client, user, 1)
    assert progress(client, user)["paused"] is False


def test_deleting_the_entry_takes_the_day_back(client, user):
    log = do_day(client, user, 1)["log"]
    client.delete(f"/api/logs/{log['log_id']}", headers=user["headers"])
    assert progress(client, user)["started"] is False


def test_the_whole_course(client, user):
    uid = user["user"]["user_id"]
    for n in range(1, 85):
        out = do_day(client, user, n)
        assert out["course"]["days_done"] == n
        assert out["course"]["week"] == (n - 1) // 7 + 1
        yesterday_becomes(uid, 1)
    p = progress(client, user)
    assert p["finished"] and p["next"] is None and p["days_done"] == 84
    # Finished means any day can be done again.
    assert client.get("/api/course/days/54", headers=user["headers"]).json()["open"] is True


def test_course_days_check_in_on_the_path(client, user):
    client.post("/api/path/stages/1/start", headers=user["headers"])
    stage = next(s for s in server.STAGES if s["order"] == 1)
    n = next(i for i in range(1, 85) if set(course.practices_in(i)) & set(stage["practices"]))
    do_day(client, user, n)
    stages = client.get("/api/path/stages", headers=user["headers"]).json()["stages"]
    assert stages[0]["checkins"] == 1


def test_bad_days_are_refused(client, user):
    assert client.get("/api/course/days/85", headers=user["headers"]).status_code == 404
    assert client.get("/api/course/days/0", headers=user["headers"]).status_code == 404
    assert client.post("/api/logs", json={"course_day": 85}, headers=user["headers"]).status_code == 422
    assert client.get("/api/course").status_code == 401


def test_a_day_is_playable(client, user):
    p = client.get("/api/course/days/54", headers=user["headers"]).json()["practice"]
    n = len(p["instructions"])
    assert n == 8 and len(p["step_weights"]) == n and len(p["figures"]) == n and len(p["step_details"]) == n
    assert p["step_details"][0]["times"] and p["safety_note"]


def test_the_smaller_option_is_smaller_than_the_course_day(client, user):
    do_day(client, user, 1)
    # Seven dates cover the daily rotation of the smaller option.
    from datetime import datetime

    from today import build_today

    for d in range(1, 8):
        for hour in (5, 8, 12, 16, 19, 22):
            out = build_today(
                now=datetime(2027, 1, d, hour), practices=list(DAO.values()), stage_practice_ids=[],
                total_days=10, logged_today=False, stage_title=None, in_place_of=course.day_session(7),
            )
            alt = out["alternative"]
            assert (alt.get("seconds") or alt["time_min"] * 60) < 180, alt["practice_id"]
    alt = client.get("/api/today", headers=user["headers"]).json()["alternative"]
    assert (alt.get("seconds") or alt["time_min"] * 60) < 300
