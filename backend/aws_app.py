"""Entry point for AWS Lambda, called through its function URL.

server.client_ip trusts the last X-Forwarded-For entry. Here that is replaced
with the address AWS itself saw, which the Lambda Web Adapter passes along in
x-amzn-request-context (it overwrites anything a caller puts there). So one
person hitting the sign-in limit can't lock out others or dodge it.
"""

import json
import os

CONTEXT_HEADER = b"x-amzn-request-context"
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


def caller_address(headers: dict) -> bytes:
    try:
        return json.loads(headers[CONTEXT_HEADER])["http"]["sourceIp"].encode()
    except (KeyError, TypeError, ValueError, AttributeError):
        return b"unknown"


class LambdaCallerAddress:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        if scope["path"] == READY_PATH:  # asked by the adapter while starting
            await send({"type": "http.response.start", "status": 200, "headers": [(b"content-type", b"text/plain")]})
            return await send({"type": "http.response.body", "body": b"ready"})
        address = caller_address(dict(scope["headers"]))
        kept = [(k, v) for k, v in scope["headers"] if k != b"x-forwarded-for"]
        await self.app({**scope, "headers": [*kept, (b"x-forwarded-for", address)]}, receive, send)


app = LambdaCallerAddress(api)
