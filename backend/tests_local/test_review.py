"""A member's practice reaches nobody until someone has checked it."""

import pytest

import review
import server
from conftest import LINEAGE, run
from seed_data import PRACTICES
from seed_lineages import WITHDRAWN


def submit(client, who, **changes):
    r = client.post("/api/lineages", json={**LINEAGE, **changes}, headers=who["headers"])
    assert r.status_code == 200, r.text
    return r.json()["lineage"]


def decide(client, moderator, lid, decision, note="", revision=1):
    return client.post(
        f"/api/admin/review/lineages/{lid}",
        json={"decision": decision, "note": note, "revision": revision},
        headers=moderator["headers"],
    )


def listed(client, who, scope="all"):
    rows = client.get(f"/api/lineages?scope={scope}", headers=who["headers"]).json()["lineages"]
    return {l["lineage_id"]: l for l in rows}


def activity(client, who):
    rows = client.get("/api/lineages/activity", headers=who["headers"]).json()["lineages"]
    return {a["lineage_id"]: a for a in rows}


def assert_unreachable(client, who, lid):
    h = who["headers"]
    assert lid not in listed(client, who)
    assert client.get(f"/api/lineages/{lid}", headers=h).status_code == 404
    assert client.get(f"/api/lineages/{lid}/preview").status_code == 404
    assert client.post(f"/api/lineages/{lid}/join", headers=h).status_code == 404
    assert client.post(f"/api/lineages/{lid}/checkin", headers=h).status_code == 404
    assert client.post(f"/api/lineages/{lid}/notes", json={"body": "Hello."}, headers=h).status_code == 404
    assert client.post("/api/lineages", json={**LINEAGE, "parent_id": lid}, headers=h).status_code == 404


def test_a_new_practice_is_only_its_authors_until_approved(client, user, other, moderator):
    lin = submit(client, user)
    lid = lin["lineage_id"]
    assert lin["review_status"] == "pending"
    assert_unreachable(client, other, lid)

    # The author can see it, read where it stands, and practise it meanwhile.
    assert client.get(f"/api/lineages/{lid}", headers=user["headers"]).status_code == 200
    assert client.post(f"/api/lineages/{lid}/checkin", headers=user["headers"]).status_code == 200
    assert listed(client, user, "mine")[lid]["review_status"] == "pending"
    assert activity(client, user)[lid]["review"]["status"] == "pending"

    assert decide(client, moderator, lid, "approved").status_code == 200
    assert lid in listed(client, other)
    assert client.get(f"/api/lineages/{lid}/preview").status_code == 200
    assert client.post(f"/api/lineages/{lid}/join", headers=other["headers"]).status_code == 200


def test_changes_asked_then_edited_then_approved(client, user, other, moderator):
    lid = submit(client, user)["lineage_id"]
    assert decide(client, moderator, lid, "changes").status_code == 400  # the author has to be told what
    assert decide(client, moderator, lid, "changes", "Please say how to sit.").status_code == 200
    assert_unreachable(client, other, lid)
    mine = client.get(f"/api/lineages/{lid}", headers=user["headers"]).json()["lineage"]
    assert mine["review_status"] == "changes" and mine["review_note"] == "Please say how to sit."
    assert activity(client, user)[lid]["review"] == {"status": "changes", "note": "Please say how to sit."}

    edited = {**LINEAGE, "method": LINEAGE["method"] + " Sit in a chair."}
    assert client.put(f"/api/lineages/{lid}", json=edited, headers=other["headers"]).status_code == 404
    r = client.put(f"/api/lineages/{lid}", json=edited, headers=user["headers"])
    assert r.status_code == 200 and r.json()["lineage"]["review_status"] == "pending"
    assert r.json()["lineage"]["revision"] == 2
    assert_unreachable(client, other, lid)

    # An approval counts only for the text that was read.
    assert decide(client, moderator, lid, "approved", revision=1).status_code == 409
    assert_unreachable(client, other, lid)
    assert decide(client, moderator, lid, "approved", revision=2).status_code == 200
    seen = client.get(f"/api/lineages/{lid}", headers=other["headers"]).json()["lineage"]
    assert "Sit in a chair." in seen["method"]
    # What passed between author and moderator stays there.
    assert not {"review_note", "reviewed_by", "declared_risks", "submitted_at"} & set(seen)


def test_an_approved_text_cannot_be_swapped_for_another(client, user, publish):
    lid = publish(user)["lineage_id"]
    r = client.put(f"/api/lineages/{lid}", json={**LINEAGE, "method": "Something else entirely."}, headers=user["headers"])
    assert r.status_code == 409
    assert client.get(f"/api/lineages/{lid}", headers=user["headers"]).json()["lineage"]["method"] == LINEAGE["method"]


def test_declined_stays_private_and_final(client, user, other, moderator):
    lid = submit(client, user)["lineage_id"]
    assert decide(client, moderator, lid, "declined", "This could hurt someone.").status_code == 200
    assert_unreachable(client, other, lid)
    assert client.put(f"/api/lineages/{lid}", json=LINEAGE, headers=user["headers"]).status_code == 409


def test_only_a_moderator_can_see_the_queue_or_decide(client, user, other, moderator):
    lid = submit(client, user)["lineage_id"]
    for who in (user, other):
        assert client.get("/api/admin/review", headers=who["headers"]).status_code == 404
        assert client.get("/api/admin/review/count", headers=who["headers"]).status_code == 404
        assert decide(client, who, lid, "approved").status_code == 404
    assert client.get("/api/admin/review").status_code == 401
    assert_unreachable(client, other, lid)


def test_the_queue_shows_everything_needed_to_decide(client, user, moderator):
    lid = submit(
        client, user, method="Hold the breath for sixty seconds, then fast for three days.", declared_risks=["breath_hold"]
    )["lineage_id"]
    q = client.get("/api/admin/review", headers=moderator["headers"]).json()["lineages"]
    item = next(x for x in q if x["lineage_id"] == lid)
    assert item["method"].startswith("Hold the breath") and item["avoid_if"] and item["cautions"]
    assert item["declared"] == [review.RISKS["breath_hold"]]
    assert {"breath_hold", "fasting"} <= {f["key"] for f in item["flags"]}
    assert client.get("/api/admin/review/count", headers=moderator["headers"]).json()["waiting"] >= 1


def test_taking_one_down_tells_the_people_carrying_it(client, user, other, moderator, publish):
    lid = publish(user)["lineage_id"]
    client.post(f"/api/lineages/{lid}/join", headers=other["headers"])
    assert decide(client, moderator, lid, "changes", "Someone felt faint doing this.").status_code == 200
    r = client.get(f"/api/lineages/{lid}", headers=other["headers"])
    assert r.status_code == 404 and "stop practising" in r.json()["detail"]
    assert activity(client, other)[lid]["taken_down"] is True
    # The reason is for the author.
    assert "faint" not in str(activity(client, other)[lid])
    assert lid not in listed(client, other, "mine")
    assert client.get(f"/api/lineages/{lid}/preview").status_code == 404


def test_a_practice_from_before_the_check_waits_too(client, user, other, moderator):
    lid = submit(client, user)["lineage_id"]
    gone = {k: "" for k in ("review_status", "revision", "submitted_at", "avoid_if", "origin", "declared_risks")}
    run(server.db.lineages.update_one({"lineage_id": lid}, {"$unset": gone}))
    assert_unreachable(client, other, lid)
    q = client.get("/api/admin/review", headers=moderator["headers"]).json()["lineages"]
    assert lid in {x["lineage_id"] for x in q}
    assert decide(client, moderator, lid, "approved").status_code == 200
    assert lid in listed(client, other)


def test_notes_that_change_the_method_wait(client, user, other, moderator, publish):
    lid = publish(user)["lineage_id"]

    def post(body, kind="observation"):
        r = client.post(f"/api/lineages/{lid}/notes", json={"body": body, "kind": kind}, headers=other["headers"])
        return r.json()["note"]

    def bodies(who):
        return {n["body"] for n in client.get(f"/api/lineages/{lid}", headers=who["headers"]).json()["notes"]}

    plain = post("Warm hands today.")
    change = post("Stand on a stool instead.", "adjustment")
    risky = post("I held my breath for two minutes.")
    assert plain["review_status"] == "approved"
    assert change["review_status"] == risky["review_status"] == "pending"
    assert activity(client, user)[lid]["new_notes"] == 1
    assert bodies(user) == {plain["body"]}
    assert bodies(other) == {plain["body"], change["body"], risky["body"]}
    assert listed(client, user)[lid]["note_count"] == 1

    def decide_note(note, decision, who=moderator):
        return client.post(f"/api/admin/review/notes/{note['note_id']}", json={"decision": decision}, headers=who["headers"])

    assert decide_note(change, "approved", other).status_code == 404
    assert decide_note(change, "approved").status_code == 200
    assert decide_note(risky, "declined").status_code == 200
    assert bodies(user) == {plain["body"], change["body"]}


def test_a_branch_waits_and_does_not_show_on_its_parent(client, user, other, publish):
    parent = publish(user)["lineage_id"]
    branch = submit(client, other, title="A riskier branch", parent_id=parent)["lineage_id"]
    detail = client.get(f"/api/lineages/{parent}", headers=user["headers"]).json()
    assert detail["branches"] == [] and detail["lineage"]["branch_count"] == 0
    assert_unreachable(client, user, branch)


def test_the_safety_questions_must_be_answered(client, user):
    for missing in ("avoid_if", "cautions", "declared_risks"):
        body = {k: v for k, v in LINEAGE.items() if k != missing}
        assert client.post("/api/lineages", json=body, headers=user["headers"]).status_code == 422, missing
    assert client.post("/api/lineages", json={**LINEAGE, "cautions": "   none   "}, headers=user["headers"]).status_code == 422
    assert client.post("/api/lineages", json={**LINEAGE, "declared_risks": ["x"]}, headers=user["headers"]).status_code == 422


def test_one_author_cannot_flood_the_queue(client, user):
    for _ in range(review.MAX_WAITING):
        submit(client, user)
    assert client.post("/api/lineages", json=LINEAGE, headers=user["headers"]).status_code == 429


@pytest.mark.parametrize(
    "text,key",
    [
        ("Hold your breath as long as you can", "breath_hold"),
        ("Practise breath retention at the top", "breath_hold"),
        ("Fast for three days before you begin", "fasting"),
        ("Skip dinner every night", "fasting"),
        ("Stop your medication on day one", "medicine"),
        ("It cures cancer", "cure"),
        ("Take a pill of cinnabar", "swallowed"),
        ("Stand in an ice bath", "heat_cold"),
        ("Gaze at the sun at noon", "heat_cold"),
        ("Stay awake through the night", "less_sleep"),
        ("Keep going through the pain", "pain"),
        ("辟谷七日", "fasting"),
    ],
)
def test_words_worth_a_second_look_are_flagged(text, key):
    hit = {f["key"]: f for f in review.flags_for(text)}
    assert key in hit and hit[key]["serious"] and hit[key]["words"]


def test_ordinary_methods_are_not_flagged():
    for text in (
        LINEAGE["method"],
        "Stand with soft knees and breathe naturally. Do not move fast.",
        "Walk slowly at sunrise and notice the breath.",
    ):
        assert review.flags_for(text) == [], text


# ---------------------------------------------------------------------------
# The app's own practices
# ---------------------------------------------------------------------------
LIVE = [p for p in PRACTICES if p["tradition"] == "dao"]


@pytest.mark.parametrize("p", LIVE, ids=lambda p: p["practice_id"])
def test_every_live_practice_says_who_should_skip_it_and_when_to_stop(p):
    assert p["safety_note"]
    s = p["safety"]
    assert s["stop"] and (s["ask_first"] or s["gentler"])
    assert all(x["url"].startswith("https://") for x in s["sources"])


def test_what_belongs_with_a_teacher_is_never_suggested(client, user):
    from datetime import datetime

    from today import build_today

    taught = {p["practice_id"] for p in LIVE if p["teacher_only"]}
    assert taught == {"microcosmic-orbit"}
    for hour in range(24):
        for day in range(1, 15):
            out = build_today(
                now=datetime(2027, 1, day, hour), practices=LIVE, stage_practice_ids=["microcosmic-orbit", "dantian-breathing"],
                total_days=400, logged_today=False, stage_title=None,
            )
            for k in ("suggestion", "alternative"):
                assert not out[k] or out[k]["practice_id"] not in taught


def test_a_withdrawn_founding_lineage_is_gone_but_its_carriers_are_told(client, user, other):
    # As the live database holds it, from before it was withdrawn.
    doc = {**LINEAGE, "lineage_id": "lin_smallorbit3y", "author_id": "user_archive", "deleted_at": None, "created_at": server.now_utc()}
    run(server.db.lineages.delete_many({"lineage_id": "lin_smallorbit3y"}))
    run(server.db.lineages.insert_one(doc))
    run(
        server.db.lineage_members.insert_one(
            {"lineage_id": "lin_smallorbit3y", "user_id": user["user"]["user_id"], "started_at": server.now_utc(), "checkin_dates": []}
        )
    )
    run(server.db.meta.delete_many({}))
    run(server.seed_content())
    assert run(server.db.lineages.find_one({"lineage_id": "lin_smallorbit3y"}))["review_status"] == WITHDRAWN["review_status"]
    assert_unreachable(client, other, "lin_smallorbit3y")
    assert activity(client, user)["lin_smallorbit3y"]["taken_down"] is True


def test_every_course_day_carries_its_safety_page(client, user):
    for n in (1, 16, 53, 66, 83):
        p = client.get(f"/api/course/days/{n}", headers=user["headers"]).json()["practice"]
        assert p["safety_note"] and p["safety"]["stop"][-1].startswith("Stop and sit down")
