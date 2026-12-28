"""Consent, export, and deleted posts really going away."""

import re
from datetime import timedelta
from pathlib import Path

import privacy
import server
from conftest import make_user, run

ROOT = Path(__file__).resolve().parents[2]
YES = {"adult": True, "terms": True, "journal": True, "version": privacy.LEGAL_VERSION}


def _register(client, consent):
    return client.post(
        "/api/auth/register",
        json={"email": f"c{abs(hash(str(consent)))}@example.com", "password": "longpass1", "display_name": "Tester", "consent": consent},
    )


def _log(client, who, **extra):
    r = client.post("/api/logs", json={"body": "A quiet morning.", "visibility": "private", **extra}, headers=who["headers"])
    assert r.status_code == 200, r.text
    return r.json()["log"]["log_id"]


def test_sign_up_records_what_was_agreed_to(client):
    r = _register(client, YES)
    assert r.status_code == 200, r.text
    assert r.json()["user"]["legal_version"] == privacy.LEGAL_VERSION
    saved = run(server.db.users.find_one({"user_id": r.json()["user"]["user_id"]}))
    assert saved["legal_accepted_at"] and saved["journal_consent_at"]


def test_sign_up_with_an_unticked_box_is_refused(client):
    for box in ("adult", "terms", "journal"):
        assert _register(client, {**YES, box: False}).status_code == 400


def test_older_apps_can_still_sign_up_and_agree_later(client, user):
    assert user["user"]["legal_version"] is None
    assert client.post("/api/account/consent", json={**YES, "version": "2020-01-01"}, headers=user["headers"]).status_code == 409
    r = client.post("/api/account/consent", json=YES, headers=user["headers"])
    assert r.json()["user"]["legal_version"] == privacy.LEGAL_VERSION


def test_export_holds_your_own_words_and_no_password(client, user, other):
    _log(client, user, body="Mine to keep.")
    _log(client, other, body="Someone else entirely.")
    r = client.get("/api/account/export", headers=user["headers"])
    assert r.status_code == 200
    assert "Mine to keep." in r.text and "Someone else entirely." not in r.text
    assert "hashed_password" not in r.text and "session_token" not in r.text
    assert r.json()["profile"]["email"] == user["email"]
    assert client.get("/api/account/export").status_code == 401


def test_a_deleted_entry_is_erased_in_30_days_a_reported_one_in_180(client, user, other):
    plain, reported = _log(client, user), _log(client, user, visibility="public")
    client.post(
        "/api/reports", json={"kind": "log", "target_id": reported, "reason": "spam"}, headers=other["headers"]
    )
    for log_id, days in ((plain, 30), (reported, 180)):
        assert client.delete(f"/api/logs/{log_id}", headers=user["headers"]).status_code == 200
        doc = run(server.db.logs.find_one({"log_id": log_id}))
        assert doc["purge_at"] - doc["deleted_at"] == timedelta(days=days)
    assert client.delete(f"/api/logs/{plain}", headers=other["headers"]).status_code == 404


def test_every_deletable_collection_has_a_purge_index():
    purged = {c for c, k, o in server.INDEXES if k == "purge_at" and o == {"expireAfterSeconds": 0}}
    assert purged == {"logs", "comments", "lineages", "lineage_notes", "meetups"}


def test_old_deletions_get_a_purge_date_and_live_items_do_not(client, user):
    old, live = _log(client, user), _log(client, user)
    run(server.db.logs.update_one({"log_id": old}, {"$set": {"deleted_at": server.now_utc()}}))
    run(privacy.schedule_old_deletions(server.db))
    assert run(server.db.logs.find_one({"log_id": old}))["purge_at"]
    assert "purge_at" not in run(server.db.logs.find_one({"log_id": live}))


def test_app_server_and_documents_carry_the_same_version():
    app = (ROOT / "frontend/src/legal/version.ts").read_text()
    assert f'LEGAL_VERSION = "{privacy.LEGAL_VERSION}"' in app
    from datetime import date

    shown = date.fromisoformat(privacy.LEGAL_VERSION).strftime("%-d %B %Y")
    generated = (ROOT / "frontend/src/legal/generated.ts").read_text()
    for doc in ("terms-of-service.md", "privacy-policy.md"):
        text = (ROOT / "docs" / doc).read_text()
        assert re.search(rf"Last updated: {shown}", text), doc
    assert generated.count(f"Last updated: {shown}") >= 2
