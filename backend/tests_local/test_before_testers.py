"""Bugs found in the check before testers got the link."""

import uuid
from datetime import datetime, timedelta, timezone

import server
from conftest import make_user


def circle(**over):
    starts = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    base = {"title": "Morning circle", "location_name": "Lodhi Garden", "city": "Delhi", "tradition": "dao",
            "starts_at": starts, "lat": 28.6, "lng": 77.2}
    return {**base, **over}


def test_a_room_of_testers_can_sign_up_on_one_address(client):
    codes = [
        client.post("/api/auth/register", json={
            "email": f"{uuid.uuid4().hex[:10]}@example.com", "password": "longpass1", "display_name": "Tester"
        }).status_code
        for _ in range(12)
    ]
    assert codes == [200] * 12


def test_guessing_one_password_still_stops(client, user):
    body = {"email": user["email"], "password": "wrong-password"}
    codes = [client.post("/api/auth/login", json=body).status_code for _ in range(server.AUTH_MAX_ATTEMPTS + 1)]
    assert codes == [401] * server.AUTH_MAX_ATTEMPTS + [429]


def test_text_made_of_spaces_is_refused(client, user):
    r = client.post("/api/auth/register", json={"email": "sp@example.com", "password": "longpass1", "display_name": "     "})
    assert r.status_code == 422
    assert client.patch("/api/profile", json={"display_name": "a "}, headers=user["headers"]).status_code == 400
    for field in ("title", "location_name", "city"):
        assert client.post("/api/meetups", json=circle(**{field: "      "}), headers=user["headers"]).status_code == 422


def test_a_refused_request_never_repeats_the_password(client):
    r = client.post("/api/auth/register", json={"email": "x@example.com", "password": "s3cret", "display_name": "Tester"})
    assert r.status_code == 422 and "s3cret" not in r.text
    assert r.json()["detail"][0]["loc"][-1] == "password"


def test_impossible_places_and_dates_are_not_server_errors(client, user):
    h = user["headers"]
    assert client.post("/api/meetups", json=circle(), headers=h).status_code == 200
    for q in ("lat=nan&lng=nan", "lat=inf&lng=0", "lat=999&lng=999", "lat=10"):
        r = client.get(f"/api/meetups?{q}", headers=h)
        assert r.status_code == 200 and all(m["distance_km"] is None for m in r.json()["meetups"])
    near = client.get("/api/meetups?lat=28.6&lng=77.2", headers=h).json()["meetups"]
    assert near[0]["distance_km"] == 0
    assert client.post("/api/meetups", json=circle(starts_at="0001-01-01T00:00:00+14:00"), headers=h).status_code == 400
    r = client.post("/api/meetups", content='{"title": "abc", "lat": NaN}', headers={**h, "Content-Type": "application/json"})
    assert r.status_code == 422


def test_saving_a_day_twice_after_a_lost_answer_adds_one_entry(client, user):
    h = user["headers"]
    body = {"body": "", "visibility": "private", "practice_ids": ["ba-duan-jin"], "request_id": "save_1"}
    first = client.post("/api/logs", json=body, headers=h).json()
    again = client.post("/api/logs", json=body, headers=h).json()
    assert again["log"]["log_id"] == first["log"]["log_id"] and again["growth"] == first["growth"]
    assert len(client.get("/api/logs/me", headers=h).json()["logs"]) == 1
    # Another save, and another member using the same name, are their own entries.
    client.post("/api/logs", json={**body, "request_id": "save_2"}, headers=h)
    assert len(client.get("/api/logs/me", headers=h).json()["logs"]) == 2
    other = make_user(client)
    assert client.post("/api/logs", json=body, headers=other["headers"]).json()["log"]["log_id"] != first["log"]["log_id"]


def test_a_course_day_saved_twice_counts_once(client, user):
    body = {"visibility": "private", "course_day": 1, "request_id": "c1"}
    first = client.post("/api/logs", json=body, headers=user["headers"]).json()
    again = client.post("/api/logs", json=body, headers=user["headers"]).json()
    assert first["course"]["days_done"] == again["course"]["days_done"] == 1
    assert again["log"]["course_day"] == 1


def test_a_blocked_persons_lineage_leaves_my_lists(client, user):
    author = make_user(client)
    body = {"title": "Dawn standing", "summary": "Stand every day.", "method": "Stand still and breathe.", "horizon_days": 100, "daily_minutes": 5}
    parent = client.post("/api/lineages", json=body, headers=author["headers"]).json()["lineage"]["lineage_id"]
    h = user["headers"]
    client.post(f"/api/lineages/{parent}/join", headers=h)
    branch = client.post("/api/lineages", json={**body, "parent_id": parent}, headers=h).json()["lineage"]["lineage_id"]
    assert client.get(f"/api/lineages/{branch}", headers=h).json()["lineage"]["parent"]["lineage_id"] == parent

    client.post(f"/api/blocks/{author['user']['user_id']}", headers=h)
    mine = [l["lineage_id"] for l in client.get("/api/lineages?scope=mine", headers=h).json()["lineages"]]
    assert mine == [branch]
    active = [l["lineage_id"] for l in client.get("/api/lineages/activity", headers=h).json()["lineages"]]
    assert parent not in active
    assert client.get(f"/api/lineages/{branch}", headers=h).json()["lineage"]["parent"] is None


def test_usage_events_drop_numbers_that_are_not_numbers(client):
    r = client.post(
        "/api/events",
        content='{"device_id": "dev_abcdefgh", "events": [{"name": "practice_finished", "props": {"seconds": NaN, "ok": 1}}]}',
        headers={"Content-Type": "application/json"},
    )
    assert r.status_code == 200
