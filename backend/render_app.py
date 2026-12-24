"""Entry point for Render: the same app, with the caller's address put right.

server.client_ip trusts the last X-Forwarded-For entry, which on Cloud Run is
the caller. On Render, traffic passes through Cloudflare and then Render's own
proxy, so the last entry can be a proxy shared by everyone, and eight sign-ups
or sign-ins by anybody would lock out all members for five minutes.
Cloudflare puts the caller's address in CF-Connecting-IP and recommends it over
X-Forwarded-For, which callers can fill in themselves.

Use this only behind Cloudflare. Anywhere else a caller could forge the header.
"""

import logging
import os

import uvicorn

from server import app as api

logger = logging.getLogger("immortality")
CLIENT_HEADER = b"cf-connecting-ip"


class CloudflareClientAddress:
    def __init__(self, app):
        self.app = app
        self.warned = False

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            address = dict(scope["headers"]).get(CLIENT_HEADER, b"").strip()
            if address:
                headers = [(k, v) for k, v in scope["headers"] if k != b"x-forwarded-for"]
                scope = {**scope, "headers": [*headers, (b"x-forwarded-for", address)]}
            elif not self.warned and b"x-forwarded-for" in dict(scope["headers"]):
                self.warned = True
                logger.warning("No CF-Connecting-IP header: sign-in limits may be shared between members.")
        await self.app(scope, receive, send)


app = CloudflareClientAddress(api)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "10000")))
