# docs/

Status: current · Owner: Thozhar · Verified: 2026-11-20 against `main`

Documentation index for Illakiya. Product status and the quick start live in
[`../README.md`](../README.md); repo-local skills are in [`../skills/README.md`](../skills/README.md).
This file is the canonical map of the docs tree.

## Guides and specs

| Document | Covers |
|---|---|
| [`ANDROID_SETTINGS_GUIDE.md`](ANDROID_SETTINGS_GUIDE.md) | Android settings implementation |
| [`BRIDGE.md`](BRIDGE.md) | Kotlin ↔ Rust bridge (Bifrost) engineering spec |
| [`DEPLOY.md`](DEPLOY.md) | Web app deployment |
| [`SPEC_NATIVE_V2.md`](SPEC_NATIVE_V2.md) | Native Kotlin + Rust scope |
| [`v2/multilingual.md`](v2/multilingual.md) | Multilingual keyboard approach |
| [`app-store-strategy.md`](app-store-strategy.md) | Store strategy |
| [`dictionary-expansion.md`](dictionary-expansion.md) | Dictionary work |
| [`THOLKAAPIUM.md`](THOLKAAPIUM.md) · [`LAYOUT.md`](LAYOUT.md) | Design inspiration and PM0100 layout |

## Research and reference

| Document | Covers |
|---|---|
| [`research/SANGAM-MODEL.md`](research/SANGAM-MODEL.md) | Sangam Tamil model research |
| [`research/huffman-map.md`](research/huffman-map.md) | PM0100 frequency map |

## Rules

- One H1; a `Status:`/`Owner:`/`Verified:` header on new or rewritten docs.
- Add a row here in the same change as a new doc.
- Retired docs go to `../archives/2026-11-20-docs-digest.md` (compressed), not a stale banner in place.
- Generated status planning files were removed on 2026-11-21; do not relink to them.
