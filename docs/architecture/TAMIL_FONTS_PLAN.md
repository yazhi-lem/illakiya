# Tamil Font Library & AI Font Generation — 3-Cycle Plan

- **Status:** draft (orange)
- **Owner:** Illakiya Web & Typography maintainers
- **Scope:** Importing the open-source `thamizha/tamil-fonts` catalog and adding description-driven AI Tamil font generation across three delivery cycles.
- **Verified:** 2026-12-24 against `illakiya@0b1a087` and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Review this plan and approve Cycle 1 scope before importing font binaries. Promote each cycle doc from orange to a frozen blue contract once its interfaces are approved, or to green living docs once shipped; archive any unapproved cycle by `2027-01-23`.

## Goal

1. **Import and self-host the open-source Tamil font library** from [`thamizha/tamil-fonts`](https://github.com/thamizha/tamil-fonts) (53 `.ttf` files, 8.35 MB raw at commit `d823a05`), removing Illakiya's default dependency on Google Fonts (`fonts.googleapis.com`) and giving users a curated Tamil Typography Studio.
2. **Enable AI Tamil font generation from natural-language descriptions** (in Tamil or English — e.g., *"கல்வெட்டு பாணி தடித்த எழுத்து"* or *"rounded playful Tamil handwriting for storybooks"*), producing real, OpenType-valid, downloadable `.ttf` and `.woff2` fonts that shape Tamil correctly.

## Why three cycles

Tamil is not a 26-letter alphabet. A usable Unicode Tamil font requires 12 uyir, 18 native consonants + 5 Grantha consonants (`ஜ ஷ ஸ ஹ க்ஷ`) + `ஸ்ரீ`, pulli (`்`), vowel signs (`ா ி ீ ு ூ ெ ே ை ொ ோ ௌ`), consonant-specific ligated `ு`/`ூ` forms (247+ uyirmei clusters), and valid OpenType `GSUB`/`GPOS` shaping tables (`tml2`/`taml`). Shipping font generation in one leap risks broken vowel reordering and license leaks. Splitting into three cycles delivers usable value at the end of every cycle:

| Cycle | Focus | Deliverable | Plan doc |
|---|---|---|---|
| **Cycle 1** | Thamizha font import & studio | Pinned import of all 53 TTFs, license ledger, 5-geometry HarfBuzz QA gate, WOFF2 web bundle, offline font switcher & specimen view | [`TAMIL_FONTS_CYCLE_1.md`](TAMIL_FONTS_CYCLE_1.md) |
| **Cycle 2** | AI description → parametric Tamil font | Tamil/English prompt → validated Font Design Spec JSON (Sarvam/sovereign LLM) → deterministic compiler over SIL OFL 1.1 masters preserving `tml2` shaping → live preview & export | [`TAMIL_FONTS_CYCLE_2.md`](TAMIL_FONTS_CYCLE_2.md) |
| **Cycle 3** | AI key-glyph synthesis & full-font completion | Sovereign text-to-glyph synthesis for canonical Tamil seed glyphs → vectorization → few-shot 247+ glyph completion → automated `tml2` table injection, legibility gate & iterative refinement | [`TAMIL_FONTS_CYCLE_3.md`](TAMIL_FONTS_CYCLE_3.md) |

## Non-negotiable gates

| Gate | Requirement across all three cycles |
|---|---|
| **License hygiene** | Keep SIL OFL 1.1 fonts (35 TTFs) and GNU GPL fonts (18 TTFs) explicitly separated in the manifest and `THIRD_PARTY_LICENSES`. Never reuse OFL Reserved Font Names on modified or AI-generated outputs; restrict Cycle 2/3 derivative bases and training sets to SIL OFL 1.1 or clean-room sources unless GPL output is explicitly chosen. |
| **Tamil OpenType shaping** | Every imported or AI-generated font must pass automated HarfBuzz shaping checks across all five Tamil geometries: right-side signs (`கா, கி, கீ`), consonant-specific `ு/ூ` ligatures (`கு, டு, று, மு`), left-reordered signs (`கெ, கே, கை`), two-part split signs (`கொ, கோ, கௌ`), and pulli/conjuncts (`க், க்ஷ, ஸ்ரீ`). |
| **Sovereignty & offline-first** | Self-host WOFF2 assets so Illakiya stops calling Google Fonts by default. Cycle 1 works 100% offline. Cycle 2/3 AI inference targets sovereign/Sarvam or self-hosted open-weight models; when no live provider is configured, the UI degrades honestly to offline parametric presets. |
| **Child & prompt safety** | Sanitize and length-cap user descriptions before LLM/glyph generation; reject abusive or trademark-impersonating font names before export. |
| **Reversibility** | Every cycle lands behind feature flags or isolated routes/scripts with a one-command rollback and zero regressions to existing `web/` tests or `core-rust/`. |

## Cross-cycle architecture

```mermaid
flowchart LR
    U["thamizha/tamil-fonts<br/>(pinned d823a05)"] -->|Cycle 1: audit + WOFF2 + manifest| L["Self-hosted Tamil Font Library<br/>& Typography Studio"]
    L -->|OFL 1.1 masters| C2["Cycle 2: Description → Spec JSON<br/>→ Parametric Font Compiler"]
    L -->|OFL 1.1 training/metrics ref| C3["Cycle 3: AI Key-Glyph Synthesis<br/>→ Few-Shot 247-Glyph Completion"]
    C2 --> Q["HarfBuzz 5-Geometry QA<br/>+ License Metadata Stamping"]
    C3 --> Q
    Q --> E["Live Specimen Preview<br/>+ .ttf / .woff2 / CSS Export"]
```

## Out of scope for this planning PR

- No binary `.ttf`/`.woff2` files, scripts, UI code, or model weights are added here.
- Android keyboard packaging of imported fonts is tracked as a downstream consumer of Cycle 1's `fonts/manifest.json` contract.
