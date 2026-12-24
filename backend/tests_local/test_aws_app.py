"""On AWS only CloudFront may call the server, and sign-in limits follow the visitor."""

import uuid

import pytest
from fastapi.testclient import TestClient

import server


@pytest.fixture
def aws(client, monkeypatch):  # `client` has already run the app's startup
    monkeypatch.setenv("ORIGIN_SECRET", "s3cret")
    import aws_app

    return TestClient(aws_app.app)


def attempt(aws, address, forwarded="203.0.113.9"):
    headers = {"X-Origin-Secret": "s3cret", "X-Viewer-IP": address, "X-Forwarded-For": forwarded}
    body = {"email": f"{uuid.uuid4().hex}@example.com", "password": "wrong-password"}
    return aws.post("/api/auth/login", json=body, headers=headers).status_code


def test_calls_that_skip_cloudfront_are_refused(aws):
    assert aws.get("/api/health").status_code == 403
    assert aws.get("/api/health", headers={"X-Origin-Secret": "wrong"}).status_code == 403
    assert aws.get("/api/practices", headers={"X-Origin-Secret": "s3cret"}).status_code == 200


def test_no_secret_configured_refuses_everyone(aws, monkeypatch):
    monkeypatch.delenv("ORIGIN_SECRET")
    assert aws.get("/api/practices", headers={"X-Origin-Secret": ""}).status_code == 403


def test_ready_needs_no_secret(aws):
    assert aws.get("/ready").status_code == 200


def test_limit_follows_the_visitor(aws):
    codes = [
        attempt(aws, "198.51.100.1", forwarded=f"192.0.2.{i}") for i in range(server.AUTH_MAX_ATTEMPTS + 1)
    ]
    assert codes[-1] == 429
    assert attempt(aws, "198.51.100.2") == 401
