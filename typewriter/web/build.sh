#!/usr/bin/env bash
# Build the typewriter for the browser into typewriter/dist.
# Needs the wasm32-unknown-unknown target and wasm-bindgen-cli at the
# version in Cargo.lock.
set -euo pipefail
cd "$(dirname "$0")/.."

cargo build --release --lib --target wasm32-unknown-unknown
rm -rf dist
wasm-bindgen --target web --no-typescript --out-dir dist \
  target/wasm32-unknown-unknown/release/illakiya_typewriter.wasm
cp web/index.html dist/
echo "built $(pwd)/dist — serve it over HTTP, for example: python3 -m http.server -d dist"
