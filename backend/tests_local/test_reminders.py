"""Email reminders: who gets one, when, once, and how it stops."""

from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

import pytest

import auth_extra
import reminders
import server
from conftest import run

ENV = {
    "SMTP_HOST": "smtp.test",
    "SMTP_USER": "u",
    "SMTP_PASSWORD": "p",
    "REMINDER_JOB_SECRET": "job-secret",
    "PUBLIC_API_URL": "https://api.test/",
}
IST = {"X-Timezone": "Asia/Kolkata"}


@pytest.fixture
def mail(monkeypatch):
    for k, v in ENV.items():
        monkeypatch.setenv(k, v)
    run(server.db.users.update_many({}, {"$set": {"email_reminder_enabled": False}}))
    sent = []
    monkeypatch.setattr(auth_extra, "_send_mail", lambda to, subject, body, headers=None: sent.append((to, subject, body, headers)))
    return sent


def enable(client, who, hour=8, **extra):
    body = {"enabled": True, "hour": hour, "minute": 0, "channel": "email", **extra}
    return client.patch("/api/profile/reminder", json=body, headers={**who["headers"], **IST})


def at(hour, minute=0, days=0):
    """That hour in India, as UTC, today plus `days`."""
    ist = timezone(timedelta(hours=5, minutes=30))
    day = datetime.now(ist) + timedelta(days=days)
    return day.replace(hour=hour, minute=minute, second=0, microsecond=0).astimezone(timezone.utc)


def send(now):
    return run(reminders.send_due(server.db, now))["sent"]


def test_hidden_and_refused_until_email_is_set_up(client, user, monkeypatch):
    for k in ENV:
        monkeypatch.delenv(k, raising=False)
    assert client.get("/api/auth/providers").json()["email_reminders"] is False
    assert enable(client, user).status_code == 409
    assert client.post("/api/internal/reminders/send", headers={"X-Job-Secret": ""}).status_code == 404


def test_old_apps_still_set_the_phone_reminder(client, user):
    r = client.patch("/api/profile/reminder", json={"enabled": True, "hour": 6, "minute": 30}, headers=user["headers"])
    u = r.json()["user"]
    assert u["reminder_enabled"] is True and u["email_reminder_enabled"] is False and u["reminder_hour"] == 6


def test_sent_once_a_day_at_the_members_own_hour(client, user, mail):
    assert client.get("/api/auth/providers").json()["email_reminders"] is True
    u = enable(client, user).json()["user"]
    assert u["email_reminder_enabled"] is True and u["reminder_enabled"] is False
    assert send(at(7, 59, days=1)) == 0
    assert send(at(8, 0, days=1)) == 1
    assert send(at(8, 15, days=1)) == 0
    assert send(at(8, 0, days=2)) == 1
    assert mail[0][0] == user["email"] and "List-Unsubscribe" in mail[0][3]


def test_never_hours_late(client, user, mail):
    enable(client, user)
    assert send(at(9, 59, days=1)) == 1
    assert send(at(10, 0, days=2)) == 0


def test_not_sent_once_the_day_is_counted(client, user, mail):
    enable(client, user)
    client.post("/api/logs", json={}, headers={**user["headers"], **IST})
    assert send(at(8)) == 0
    assert send(at(8, days=1)) == 1


def test_goes_quiet_after_two_weeks_away(client, user, mail):
    enable(client, user)
    assert send(at(8, days=14)) == 1
    assert send(at(8, days=15)) == 0


def test_a_failed_send_is_retried(client, user, mail, monkeypatch):
    enable(client, user)

    def boom(*a, **k):
        raise OSError("down")

    with monkeypatch.context() as m:
        m.setattr(auth_extra, "_send_mail", boom)
        assert run(reminders.send_due(server.db, at(8, days=1))) == {"sent": 0, "failed": 1}
    assert send(at(8, 15, days=1)) == 1


def test_suspended_members_get_nothing(client, user, mail):
    enable(client, user)
    run(server.db.users.update_one({"email": user["email"]}, {"$set": {"suspended": True}}))
    assert send(at(8, days=1)) == 0


def test_the_job_needs_its_secret(client, user, mail):
    assert client.post("/api/internal/reminders/send").status_code == 404
    assert client.post("/api/internal/reminders/send", headers={"X-Job-Secret": "wrong"}).status_code == 404
    r = client.post("/api/internal/reminders/send", headers={"X-Job-Secret": "job-secret"})
    assert r.status_code == 200 and r.json()["failed"] == 0


def test_unsubscribe_link_asks_first_then_stops(client, user, mail):
    enable(client, user)
    send(at(8, days=1))
    parts = urlparse(mail[0][3]["List-Unsubscribe"].strip("<>"))
    link = f"{parts.path}?{parts.query}"
    assert parts.netloc == "api.test"
    enabled = lambda: client.get("/api/auth/me", headers=user["headers"]).json()["user"]["email_reminder_enabled"]
    # A mail scanner opening the link changes nothing.
    assert "Stop the emails" in client.get(link).text and enabled() is True
    assert client.post(link[:-1] + ("0" if link[-1] != "0" else "1")).status_code == 400 and enabled() is True
    assert client.post(link, data={"List-Unsubscribe": "One-Click"}).status_code == 200 and enabled() is False
    assert send(at(8, days=2)) == 0


def test_real_message_carries_the_headers(monkeypatch):
    for k, v in ENV.items():
        monkeypatch.setenv(k, v)
    got = []

    class FakeSMTP:
        def __init__(self, *a, **k): pass
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def starttls(self): pass
        def login(self, *a): pass
        def send_message(self, m): got.append(m)

    monkeypatch.setattr(auth_extra.smtplib, "SMTP", FakeSMTP)
    subject, body, headers = reminders.compose({"user_id": "user_x"}, "2026-12-22")
    auth_extra._send_mail("a@example.com", subject, body, headers)
    assert got[0]["List-Unsubscribe-Post"] == "List-Unsubscribe=One-Click"
