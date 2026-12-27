"""On AWS the sign-in limit must follow the address AWS saw, not one the caller claims."""

import json
import uuid

import pytest
from fastapi.testclient import TestClient

import aws_app
import server


@pytest.fixture
def aws(client):  # `client` has already run the app's startup
    return TestClient(aws_app.app)


def attempt(aws, address, forwarded="203.0.113.9"):
    headers = {"X-Forwarded-For": forwarded}
    if address:
        headers["x-amzn-request-context"] = json.dumps({"http": {"sourceIp": address}})
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "wrong-password"}
    return aws.post("/api/auth/login", json=body, headers=headers).status_code


def test_limit_follows_the_caller_and_cannot_be_dodged(aws):
    codes = [attempt(aws, "198.51.100.1", forwarded=f"192.0.2.{i}") for i in range(server.AUTH_MAX_PER_ADDRESS + 1)]
    assert codes[-1] == 429
    assert attempt(aws, "198.51.100.2") == 401


def test_a_missing_or_broken_context_still_works(aws):
    assert attempt(aws, None) == 401
    r = aws.get("/api/practices", headers={"x-amzn-request-context": "not json"})
    assert r.status_code == 200


def test_ready(aws):
    assert aws.get("/ready").text == "ready"
