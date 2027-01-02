# Map and read order — illakiya

Status: current · Verified: 2027-01-02 against `main`

## Read order

1. [`YAZHI.md`](../../YAZHI.md) — identity, ownership and final goals.
2. [`.yazhi/README.md`](../README.md) — index of `.yazhi/dev/` fragments and skills.
3. [`CONTRIBUTING.md`](../../CONTRIBUTING.md) — web, Rust core and Android commands; PR expectations.
4. [`README.md`](../../README.md) and [`docs/README.md`](../../docs/README.md) — product, architecture and doc index.
5. [`docs/ANDROID_SETTINGS_GUIDE.md`](../../docs/ANDROID_SETTINGS_GUIDE.md), [`docs/SPEC_NATIVE_V2.md`](../../docs/SPEC_NATIVE_V2.md) and [`docs/BRIDGE.md`](../../docs/BRIDGE.md) — Android structure, native scope and bridge.

## Repo map

| Path | Owns |
|---|---|
| `core-rust/` | Rust core: layout, transliteration, dictionary, sandhi |
| `web/` | React web writer and Cloudflare Pages function |
| `android/` | Android IME app and UniFFI Kotlin bindings |
| `typewriter/` | PM0100 keyboard renderer (Rust/GPU) |
| `data/`, `pm0100-keymap.json` | Dictionary data and keyboard layout keymap |
| `scripts/` | APK build and binding generation scripts |
| `docs/` | Specs, architecture plans, deployment, research |
| `skills/` | Repo-local skills pointer |

## Cross-repo

- Consumes: dictionary/transliteration data held in-repo; optional user-configured AI providers only.
- Produced for: Tamil users on web and Android; platform consumers of the Rust core.
- Shared skills: `yazhi-skills` (portable) — link, do not copy.
