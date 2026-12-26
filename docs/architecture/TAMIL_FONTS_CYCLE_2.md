# Cycle 2 — AI Description to Parametric Tamil Font Generator

- **Status:** draft (orange)
- **Owner:** Illakiya Web & Typography maintainers
- **Scope:** Natural-language (Tamil or English) font description → validated Font Design Spec JSON → deterministic SIL OFL 1.1 parametric Tamil font compiler, live preview, and `.ttf`/`.woff2` export.
- **Verified:** 2026-12-24 against `illakiya@0b1a087` and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Freeze into a blue API/schema contract once Cycle 1 ships and the compiler runtime host (local sovereign Python worker vs container) is confirmed. Parent overview: [`TAMIL_FONTS_PLAN.md`](TAMIL_FONTS_PLAN.md).

## Problem & approach

Generating 247+ Tamil glyphs from scratch with diffusion models is slow, GPU-heavy, and prone to broken `tml2` OpenType shaping. Cycle 2 delivers immediate, reliable **description → downloadable Tamil font** generation by splitting semantics from geometry:

1. **AI Semantic Planner (LLM):** Translates a Tamil or English description into a bounded, schema-validated **Font Design Spec JSON** plus a short Tamil rationale.
2. **Deterministic Parametric Compiler:** Builds a real `.ttf` and `.woff2` from Cycle 1's **SIL OFL 1.1 masters** (`Catamaran`, `MeeraTamil`, `PostNoBills{Colombo,Jaffna}`, `Yaldevi{Colombo,Jaffna}`, `Lohit-Tamil`) using reproducible outline/metric transforms while preserving and re-anchoring `GSUB`/`GPOS` Tamil shaping tables.

## Architecture

```mermaid
sequenceDiagram
    participant U as Browser (Font Studio)
    participant F as Pages Function (/api/fonts/spec)
    participant S as Sovereign / Sarvam LLM
    participant C as Font Compiler Worker (fontTools)
    U->>F: POST { prompt, uiLang }
    F->>S: Structured JSON schema prompt
    S-->>F: FontDesignSpec JSON + Tamil notes
    F-->>U: Validated spec (or offline heuristic spec)
    U->>U: Live tweak sliders + Tamil specimen preview
    U->>C: POST /compile { spec }
    C->>C: Interpolate/transform OFL master + scale GPOS + HarfBuzz QA
    C-->>U: Downloadable .ttf + .woff2 + OFL-1.1 notice
```

## Font Design Spec contract (`FontDesignSpec` v1)

Every generated font is completely reproducible from one JSON document:

```json
{
  "schemaVersion": 1,
  "generatedName": "Yazhi Kalvettu Bold",
  "baseMasterId": "catamaran",
  "weight": 760,
  "widthScale": 1.06,
  "slantDeg": 0,
  "strokeDelta": 18,
  "contrastAxis": 0.25,
  "cornerRadius": 12,
  "trackingEm": 0.02,
  "lineHeight": 1.45,
  "pulliScale": 1.05,
  "numeralStyle": "western",
  "rationaleTa": "தடித்த கல்வெட்டுத் தோற்றத்திற்கு அகலமான எழுத்துகளும் கூர்மையான முனைகளும் தேர்ந்தெடுக்கப்பட்டுள்ளன."
}
```

### Bounded validation rules
- `baseMasterId`: must reference an entry in Cycle 1's `manifest.json` with `aiBaseEligible: true` (`license === "OFL-1.1"`). GPL fonts are strictly excluded from parametric derivation.
- `generatedName`: prefixed or namespaced (`Yazhi <Name>`), stripped of all upstream OFL Reserved Font Names (`Catamaran`, `Meera`, `Post No Bills`, `Yaldevi`, `Lohit`) and blocked trademark terms.
- Numeric ranges hard-clamped (`weight: 100..900`, `widthScale: 0.75..1.35`, `slantDeg: -14..14`, `strokeDelta: -30..45`, `cornerRadius: 0..40`) so extreme inputs cannot collapse counters or overlap pulli dots.

## Compiler pipeline (Python `fontTools` + `skia-pathops`)

1. **Master selection & weight interpolation:** For multi-weight OFL families (`Catamaran`, `PostNoBills*`, `Yaldevi*`), interpolate intermediate weights cleanly between adjacent masters via `fontTools.varLib` / UFO masters rather than naive faux-bolding.
2. **Parametric geometry passes:** Apply clamped horizontal scale, oblique shear, path-offset stroke adjustment (`skia-pathops` union/simplify to prevent self-intersections), and corner rounding (`fontTools` pen filter).
3. **Tamil-safe metrics & anchor adjustment:** Scale `GPOS` mark-to-base anchors (`abvm`, `blwm` for pulli `்` and vowel marks) and advance widths in lockstep with outline transforms; verify zero contour collisions on `கி, கீ, கு, கூ, கொ, க்ஷ, ஸ்ரீ`.
4. **Metadata & license stamping:** Write `name` table (`Version`, `UniqueID`, `FullName`, `License = SIL OFL 1.1`, `LicenseURL`, upstream copyright attribution) without any Reserved Font Name.
5. **Automated QA gate before returning bytes:** Run the Cycle 1 HarfBuzz 5-geometry check; reject and surface a typed error if any Tamil cluster regresses.

## Offline fallback & sovereign defaults

- **Live mode (`SARVAM_API_KEY` set):** `POST /api/fonts/spec` uses `sarvam-105b` (or configured sovereign model) with strict JSON schema output and 8-second timeout.
- **Offline mode (no key / unreachable):** A deterministic browser rule mapper maps Tamil and English style keywords (e.g., `கல்வெட்டு`, `தடித்த`, `சாய்வு`, `குழந்தை`, `editorial`, `condensed`, `rounded`) directly to a valid `FontDesignSpec` and visibly labels the mode `Offline preset mapper` (never pretending an LLM ran).
- **Zero foreign API calls:** Prompt text stays within configured sovereign/Sarvam endpoints and is not logged with user PII.

## UI additions (`web/`)

- Add a **"Create from description" (`விவரித்து உருவாக்கு`)** tab inside Cycle 1's Font Studio:
  - Single description input (Tamil or English) + 6 quick starter chips.
  - Real-time spec inspector with sliders so the user can refine the AI's choices before compiling.
  - Instant preview on the 5-geometry Tamil test text + user's own text.
  - Export bundle: `<slug>.ttf`, `<slug>.woff2`, `spec.json`, `OFL-1.1.txt`, and copyable `@font-face` CSS.

## Acceptance criteria & rollback

- [ ] 20 benchmark Tamil & English prompts produce valid `FontDesignSpec` JSON with zero schema errors and distinct visual results.
- [ ] 100% of compiled `.ttf`/`.woff2` outputs pass the HarfBuzz 5-geometry Tamil shaping test and contain zero upstream Reserved Font Names.
- [ ] Compile latency p95 ≤ 4 seconds on CPU-only sovereign host (no GPU required).
- [ ] Offline fallback works with zero network calls when `SARVAM_API_KEY` is absent.
- **Rollback:** Disable the `/api/fonts/spec` and `/compile` routes behind `ENABLE_FONT_GEN=false` or revert the Cycle 2 PR; Cycle 1 Font Studio remains intact.
