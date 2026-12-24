#!/bin/sh
# Builds server.zip (for Lambda, Python 3.12 x86_64) and web.zip into $1.
set -eu
out=$(mkdir -p "${1:?output folder}" && cd "$1" && pwd)
root=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
python3 -m pip install -q --target "$work/lib" --platform manylinux2014_x86_64 --platform manylinux_2_28_x86_64 \
  --implementation cp --python-version 3.12 --only-binary=:all: -r "$root/backend/requirements.deploy.txt"
cp "$root"/backend/*.py "$work/"
cp "$root/deploy/aws/run.sh" "$work/run.sh"
chmod 755 "$work/run.sh"
find "$work" -name __pycache__ -type d -prune -exec rm -rf {} +
rm -f "$out/server.zip"
(cd "$work" && zip -qr "$out/server.zip" .)
rm -rf "$work"
# deploy.ps1 swaps the stand-in address for the real server's. Hashed file names stay the
# same, so a server that moves to a new address needs a fresh build with a code change.
(cd "$root/frontend" && rm -rf "$out/web" && EXPO_PUBLIC_BACKEND_URL="https://immortal-api.invalid" npx expo export -p web --clear --output-dir "$out/web")
rm -f "$out/web.zip"
(cd "$out/web" && zip -qr "$out/web.zip" .)
