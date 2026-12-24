#!/bin/sh
# Builds server.zip (for Lambda, Python 3.12 x86_64) and web/ into $1.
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
# The site and the API share one address, so the web build calls /api on its own host.
(cd "$root/frontend" && rm -rf "$out/web" && EXPO_PUBLIC_BACKEND_URL="" npx expo export -p web --clear --output-dir "$out/web")
