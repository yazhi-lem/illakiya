# Cycle 3 — AI Key-Glyph Synthesis & Full Tamil Font Completion

- **Status:** draft (orange)
- **Owner:** Illakiya Web, Model & Typography maintainers
- **Scope:** Novel Tamil typeface generation from natural-language description via seed-glyph synthesis, few-shot 247+ glyph completion, automated `tml2` OpenType assembly, legibility QA, and per-glyph refinement.
- **Verified:** 2026-12-24 against `illakiya@0b1a087` and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Promote to a blue architecture ADR only after Cycle 2 ships and a 14-day GPU spike confirms OCR round-trip legibility ≥ 95% on synthetic Tamil test clusters. Parent overview: [`TAMIL_FONTS_PLAN.md`](TAMIL_FONTS_PLAN.md).

## Why Cycle 3 exists

Cycle 2 produces clean, instant Tamil fonts by parametrically transforming Cycle 1's SIL OFL 1.1 masters, which covers weight, width, slant, contrast, and corner style — but cannot invent genuinely new calligraphic, woodblock, palm-leaf (*ஓலைச்சுவடி*), Chola inscription (*கல்வெட்டு*), or brush letterforms. Cycle 3 adds **true novel glyph generation** while keeping Tamil OpenType shaping intact.

## Pipeline architecture

```mermaid
flowchart TD
    P["User description (Tamil / English)<br/>+ optional Cycle 2 style spec"] --> S["Stage 1: 24 Key-Glyph Seed Synthesis<br/>(sovereign text-to-glyph model)"]
    S --> R{"User seed review<br/>& prompt refinement"}
    R -->|iterate| S
    R -->|approve| V["Stage 2: Vectorization & Metric Lock<br/>(vtracer + skia-pathops + baseline/cap align)"]
    V --> F["Stage 3: Few-Shot Completion<br/>(24 → 247+ uyirmei, Grantha, ligated ு/ூ)"]
    F --> O["Stage 4: Automated tml2 OpenType Assembly<br/>(UFO → fontTools + verified FEA + GPOS anchors)"]
    O --> Q["Stage 5: 4-Part Automated QA Gate<br/>(HarfBuzz + FontBakery + Tamil OCR + confusables)"]
    Q -->|low-score glyphs flagged| U["Per-glyph regenerate UI<br/>+ .ttf / .woff2 / CSS / Android export"]
```

## Five technical stages

### 1. Canonical 24-glyph Tamil seed set
Generating all 250+ glyphs independently breaks stroke consistency. Stage 1 synthesizes a fast preview of **24 structural key-glyphs** that cover Tamil's recurring loops, stems, arches, hooks, and marks:
- **Uyir (7):** `அ, ஆ, இ, ஈ, உ, எ, ஒ`
- **Consonants (12):** `க, ச, ட, த, ந, ப, ம, ர, ல, வ, ழ, ற`
- **Structural marks (5):** `ா, ி, ு, ெ, ்` (pulli)

Users inspect these 24 glyphs within ~10–20 seconds and refine via natural language (*"தூரிகை நுனி மென்மையாக இருக்கட்டும்"*, *"sharper stone-cut terminals"*) before launching full-font completion.

### 2. Vectorization & typographic normalization
- Trace high-resolution glyph bitmaps (or directly consume SVG vector tokens if an SVG-native model is selected) into clean cubic Bézier contours (`vtracer` / `skia-pathops`).
- Enforce consistent contour winding direction, remove micro-artifacts/self-intersections, lock baseline / x-height / ascender / descender metrics, and auto-balance optical sidebearings.

### 3. Few-shot full Tamil font completion (open-weight & license-clean)
- **Model family:** Self-hosted open-weight few-shot font-generation model (candidate architectures to benchmark in spike: FontDiffuser / DG-Font / SVG-VAE style transfer) fine-tuned for Tamil's ligated `ு/ூ` and `ி/ீ` geometry.
- **Strict training-data provenance:** Train **exclusively** on verified **SIL OFL 1.1 / Apache-2.0 / CC0** Tamil fonts — combining the 35 SIL OFL 1.1 faces from Cycle 1 (`Catamaran`, `MeeraTamil`, `PostNoBills*`, `Yaldevi*`, `Lohit-Tamil`) with audited OFL Tamil families (`Noto Sans/Serif Tamil`, `Anek Tamil`, `Arima`, `Baloo Thambi 2`, `Kavivanar`, `Hind Madurai`). **Zero GPL-only or proprietary fonts** enter the training set; store a signed dataset manifest (`data/fonts/training-provenance.json`).
- **Complete character set:** 12 uyir + `ஃ`, 18 native consonants + 5 Grantha (`ஜ ஷ ஸ ஹ க்ஷ`) + `ஸ்ரீ`, all vowel signs + pulli, all 18×2 ligated `ு/ூ` forms (`கு..னூ`), `ி/ீ` joins, core punctuation, Western digits, and optional Tamil numerals (`௧–௯, ௰, ௱, ௲`).

### 4. Automated `tml2` OpenType assembly
- Compile completed UFO glyphs via `fontTools` + `ufo2ft` using a **shared, unit-tested Tamil `tml2` OpenType `.fea` template** (`akhn`, `nukt`, `pref`, `abvs`, `blws`, `psts`, `haln`, `abvm`, `blwm`).
- Compute `GPOS` mark-attachment anchors (`top` for pulli `்` and `ி/ீ`, `bottom` for below marks) programmatically from each consonant's optical center and bounding box, preventing floating pulli dots.

### 5. Automated 4-part QA gate & per-glyph regeneration
Every completed font runs through an automated gate before download is unlocked:
1. **HarfBuzz 5-geometry shaping check** (same matrix as Cycle 1: `கா/கி/கீ`, `கு/டு/று/மு`, `கெ/கே/கை`, `கொ/கோ/கௌ`, `க்/க்ஷ/ஸ்ரீ`).
2. **FontBakery structural check** (valid `cmap`, `OS/2`, `hhea`, zero empty/broken contours).
3. **Tamil legibility & confusable-pair check:** Render all 247 clusters and verify round-trip recognition with a local Tamil OCR/classifier, specifically checking visually close pairs (`ர/ா`, `ல/வ`, `ள/ழ`, `ன/ண/ந`, `க/ச`, `ப/ம`).
4. **Targeted per-glyph repair:** Any glyph scoring below threshold is highlighted in the Font Studio so the user can regenerate just those glyphs (`"regenerate ழ and கூ"`) without restarting the full job.

## Infrastructure, sovereignty & governance

- **Async sovereign GPU worker:** Pages Functions (`POST /api/fonts/generate`) only validate the request, enforce prompt safety and rate limits, and enqueue jobs on a sovereign self-hosted GPU worker (no foreign image/font APIs). Progress streams via status polling/SSE (`queued → seed → review → completing → qa → ready`).
- **Provenance & licensing:** Export packages include `<slug>.ttf`, `<slug>.woff2`, `OFL-1.1.txt`, `spec.json`, and `provenance.json` (model checkpoint ID, training license list, QA scores, generation timestamp). Generated outputs are clearly labeled AI-generated and carry zero Reserved Font Names.
- **Child & content safety:** Prompt filter rejects unsafe content and trademark-impersonating names before GPU dispatch; user prompts are never persisted into training data without explicit opt-in.

## Acceptance criteria & rollback

- [ ] Pre-implementation 14-day GPU spike proves ≥ 95% OCR legibility across the 247 Tamil syllable grid and ≥ 98% pass rate on confusable pairs.
- [ ] 100% of downloadable Cycle 3 fonts pass HarfBuzz 5-geometry shaping and FontBakery critical checks.
- [ ] End-to-end timing: seed preview ≤ 20 s, full 247+ glyph completion ≤ 90 s on a single sovereign GPU.
- [ ] Zero GPL or unlicensed fonts in `training-provenance.json`.
- **Rollback:** Toggle `ENABLE_AI_GLYPH_SYNTHESIS=false` to fall back immediately to Cycle 2's CPU-only parametric generator and Cycle 1's offline Thamizha Font Studio.
