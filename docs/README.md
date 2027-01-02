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
| [`research/TAMIL_AGGLUTINATIVE_ENGINE.md`](research/TAMIL_AGGLUTINATIVE_ENGINE.md) | Agglutinative hardening: TPL-Bench, IndicNER, ThamizhiMorph, Agaram, Blood constraints |

## Architecture plans (orange / draft)

| Document | Color | Expires | Covers |
|---|---|---|---|
| [`ILLAKIYA_TDD.md`](ILLAKIYA_TDD.md) | orange | 2027-01-23 | Simplified single-box UX, quick-action pills, BYOK (Indian services), local notes, and Avai/Pulavars connector |
| [`design/FONT_GENERATION.md`](design/FONT_GENERATION.md) | orange | 2027-01-23 | Full-cycle scaffold tying `thamizha/tamil-fonts` import and AI font generation to `ILLAKIYA_TDD.md` |
| [`architecture/TAMIL_FONTS_PLAN.md`](architecture/TAMIL_FONTS_PLAN.md) | orange | 2027-01-23 | 3-cycle plan for `thamizha/tamil-fonts` import and AI Tamil font generation |
| [`architecture/TAMIL_FONTS_CYCLE_1.md`](architecture/TAMIL_FONTS_CYCLE_1.md) | orange | 2027-01-23 | Cycle 1: Thamizha font corpus import, license ledger, shaping QA, and Font Studio |
| [`architecture/TAMIL_FONTS_CYCLE_2.md`](architecture/TAMIL_FONTS_CYCLE_2.md) | orange | 2027-01-23 | Cycle 2: AI description → Font Design Spec JSON and parametric OFL Tamil font compiler |
| [`architecture/TAMIL_FONTS_CYCLE_3.md`](architecture/TAMIL_FONTS_CYCLE_3.md) | orange | 2027-01-23 | Cycle 3: AI 24-glyph seed synthesis, few-shot Tamil completion, `tml2` assembly, and legibility QA |

## Rules

- One H1; a `Status:`/`Owner:`/`Verified:` header on new or rewritten docs.
- Add a row here in the same change as a new doc.
- Retired docs go to `../archives/2026-11-20-docs-digest.md` (compressed), not a stale banner in place.
- Generated status planning files were removed on 2026-11-21; do not relink to them.
