"""Entry point for AWS Lambda: the same app, behind CloudFront.

CloudFront is the only intended caller. It adds a shared secret and the
visitor's own address (deploy/aws/template.yaml), so:
- requests that go straight to the Lambda address are refused, and
- server.client_ip, which trusts X-Forwarded-For, gets the real visitor and
  one person hitting the sign-in limit cannot lock out everyone else.
"""

import hmac
import os

SECRET_HEADER = b"x-origin-secret"
VISITOR_HEADER = b"x-viewer-ip"
READY_PATH = "/ready"


def load_database_address() -> None:
    """The connection string lives encrypted in Parameter Store, not in the function's settings."""
    name = os.environ.get("MONGO_URL_PARAMETER")
    if name and not os.environ.get("MONGO_URL"):
        import boto3  # part of the Lambda runtime, so not in the requirements

        value = boto3.client("ssm").get_parameter(Name=name, WithDecryption=True)["Parameter"]["Value"]
        os.environ["MONGO_URL"] = value.strip()


load_database_address()

from server import app as api  # noqa: E402  (needs MONGO_URL)


async def _plain(send, status: int, text: bytes) -> None:
    await send({"type": "http.response.start", "status": status, "headers": [(b"content-type", b"text/plain")]})
    await send({"type": "http.response.body", "body": text})


class BehindCloudFront:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        if scope["path"] == READY_PATH:  # asked by the Lambda adapter while starting
            return await _plain(send, 200, b"ready")
        headers = dict(scope["headers"])
        expected = os.environ.get("ORIGIN_SECRET", "").encode()
        if not expected or not hmac.compare_digest(headers.get(SECRET_HEADER, b""), expected):
            return await _plain(send, 403, b"Forbidden")
        drop = {SECRET_HEADER, VISITOR_HEADER, b"x-forwarded-for"}
        kept = [(k, v) for k, v in scope["headers"] if k not in drop]
        kept.append((b"x-forwarded-for", headers.get(VISITOR_HEADER, b"") or b"unknown"))
        await self.app({**scope, "headers": kept}, receive, send)


app = BehindCloudFront(api)
