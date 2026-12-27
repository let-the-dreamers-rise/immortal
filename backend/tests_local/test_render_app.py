"""On Render the sign-in limit must follow the member, not the shared proxy."""

import uuid

import pytest
from fastapi.testclient import TestClient

import render_app
import server


@pytest.fixture
def render(client):  # `client` has already run the app's startup
    return TestClient(render_app.app)


def attempt(render, address, forwarded="203.0.113.9, 10.0.0.1"):
    headers = {"X-Forwarded-For": forwarded}
    if address:
        headers["CF-Connecting-IP"] = address
    # A new email each time: failures also count against the email itself.
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "wrong-password"}
    return render.post("/api/auth/login", json=body, headers=headers).status_code


def test_one_member_hitting_the_limit_does_not_lock_out_another(render):
    codes = [attempt(render, "198.51.100.1") for _ in range(server.AUTH_MAX_PER_ADDRESS + 1)]
    assert codes[-1] == 429
    assert attempt(render, "198.51.100.2") == 401


def test_changing_forwarded_for_does_not_dodge_the_limit(render):
    codes = [
        attempt(render, "198.51.100.3", forwarded=f"192.0.2.{i}") for i in range(server.AUTH_MAX_PER_ADDRESS + 1)
    ]
    assert codes[-1] == 429


def test_without_the_header_requests_still_work(render):
    assert attempt(render, None) == 401
