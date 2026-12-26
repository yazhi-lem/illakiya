# Font Generation & Thamizha Font Library — Full-Cycle Design Scaffold

- **Status:** draft (orange)
- **Owner:** Illakiya Web, Model & Typography maintainers
- **Scope:** End-to-end scaffold unifying the `thamizha/tamil-fonts` import and 3-cycle AI description-to-Tamil-font pipeline with [`../ILLAKIYA_TDD.md`](../ILLAKIYA_TDD.md) (BYOK Indian providers, quick-action pill UI, local note manager, and Avai citation cards).
- **Verified:** 2026-12-24 against `illakiya@0b1a087` and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Freeze individual section contracts into blue ADRs as each cycle enters implementation. Detailed per-cycle specs live in [`../architecture/TAMIL_FONTS_PLAN.md`](../architecture/TAMIL_FONTS_PLAN.md), [`../architecture/TAMIL_FONTS_CYCLE_1.md`](../architecture/TAMIL_FONTS_CYCLE_1.md), [`../architecture/TAMIL_FONTS_CYCLE_2.md`](../architecture/TAMIL_FONTS_CYCLE_2.md), and [`../architecture/TAMIL_FONTS_CYCLE_3.md`](../architecture/TAMIL_FONTS_CYCLE_3.md).

## 1. How Font Generation fits into the simplified Illakiya TDD

Per [`../ILLAKIYA_TDD.md`](../ILLAKIYA_TDD.md), Illakiya stays centered on **one large text box + small quick-action pills**:
- Clicking the **`Fonts` (`எழுத்துரு`)** pill opens the **Font Drawer** over the composer without leaving the user's draft or notes.
- Users can either **pick a self-hosted Thamizha font** (Cycle 1, 100% offline), **describe a font and compile one parametrically** using their BYOK Indian AI key (Cycle 2), or **generate novel letterforms via sovereign GPU seed synthesis** (Cycle 3).
- Applying a font updates the composer, Local Note Manager preview, and Avai/Pulavar citation cards using CSS custom property `--font-tamil-active`.
- Generated font metadata (`fontId`, `specJson`) can be attached directly to a `LocalNote` so a writer remembers which typeface they chose for a piece.

## 2. Full 3-cycle architecture scaffold

```mermaid
flowchart TB
    UI["Illakiya Simplified UI<br/>(Large Composer + Fonts Pill Drawer)"] --> C1
    UI --> C2
    UI --> C3

    subgraph C1["Cycle 1 — Thamizha Import & Offline Studio"]
      IMP["scripts/import-thamizha-fonts.py<br/>(pinned d823a05, 53 TTFs)"] --> MAN["web/public/fonts/manifest.json<br/>+ WOFF2 + license ledger"]
      MAN --> QA1["HarfBuzz 5-geometry QA<br/>(OFL-1.1 vs GPL split)"]
    end

    subgraph C2["Cycle 2 — BYOK Description → Parametric Font"]
      BYOK["BYOK Indian Provider<br/>(Sarvam / Krutrim / Bhashini / Ollama)"] --> SPEC["FontDesignSpec v1 JSON<br/>(clamped, no Reserved Names)"]
      SPEC --> COMP["fontTools + skia-pathops Compiler<br/>(OFL-1.1 masters only)"]
    end

    subgraph C3["Cycle 3 — Sovereign AI Glyph Synthesis"]
      SEED["24-Glyph Tamil Seed Synthesis<br/>(user review & refine)"] --> COMP3["Few-Shot 247+ Completion<br/>(OFL-only training data)"]
      COMP3 --> TML2["Automated tml2 Assembly<br/>+ 4-Part QA & Per-Glyph Repair"]
    end

    QA1 --> EXP["Live Specimen Preview<br/>+ .ttf / .woff2 / CSS / OFL-1.1 Export"]
    COMP --> EXP
    TML2 --> EXP
```

## 3. Repository & module scaffold (target layout)

```text
data/fonts/
  licenses/                    # Verbatim upstream OFL-1.1 & GPL texts
  training-provenance.json     # Cycle 3: signed OFL-only training manifest
scripts/
  import-thamizha-fonts.py     # Cycle 1: fetch pinned d823a05, verify SHA-256, WOFF2
  qa-tamil-shaping.py          # Shared: HarfBuzz 5-geometry & legacy-encoding check
services/font-compiler/        # Cycle 2 (CPU) + Cycle 3 (async GPU worker adapter)
  app.py                       # POST /compile, POST /jobs, GET /jobs/{id}
  parametric.py                # fontTools + skia-pathops OFL master transforms
  tml2_fea/                    # Tested Tamil OpenType .fea templates & anchor rules
web/public/fonts/
  manifest.json                # Generated catalog (53 faces, license + shaping status)
  *.woff2                      # Lazy-loaded self-hosted fonts (zero Google Fonts call)
web/src/
  lib/fonts/manifest.ts        # Loader, FontFace cache, filter helpers
  lib/fonts/spec.ts            # FontDesignSpec v1 Zod/TS schema + offline keyword mapper
  lib/fonts/storage.ts         # Save generated font specs into IndexedDB alongside notes
  components/FontDrawer.tsx    # Compact drawer opened by the Fonts quick-action pill
  components/FontCreateTab.tsx # Description input + BYOK spec sliders + export buttons
```

> **Note:** This document is a **design scaffold**; none of the scripts, compiler services, or font binaries above exist on `main` yet.

## 4. Cycle-by-cycle execution matrix

| Cycle | Source / Trigger | AI Provider / Compute | License rule | Output artifact | Exit gate |
|---|---|---|---|---|---|
| **1. Import** | `thamizha/tamil-fonts@d823a05` (53 TTFs, 8.35 MB raw) | None (100% offline build step + browser) | Keep 35 `OFL-1.1` & 18 `GPL` strictly separated | `manifest.json`, `.woff2` bundle, Font Drawer | Zero Google Fonts requests; 5-geometry HarfBuzz QA report committed |
| **2. Parametric** | User Tamil/English description | BYOK Indian LLM (`sarvam` default, `krutrim`/`bhashini`/`ollama` fallback) + CPU `fontTools` | Derive **only** from `OFL-1.1` masters; strip Reserved Font Names | `<slug>.ttf`, `<slug>.woff2`, `spec.json`, `OFL-1.1.txt`, CSS | 20 prompt benchmark valid; compile p95 ≤ 4 s CPU; HarfBuzz 5-geometry pass |
| **3. Synthesis** | User description + optional Cycle 2 spec | Sovereign self-hosted GPU worker (async job queue) | Train **only** on audited `OFL-1.1`/Apache-2.0/CC0 Tamil fonts | Full 247+ uyirmei/Grantha font + `provenance.json` + per-glyph repair | 14-day spike ≥ 95% OCR legibility & ≥ 98% confusable-pair pass; seed ≤ 20 s, full ≤ 90 s |

## 5. Shared contracts across all cycles

### A. Font manifest entry (Cycle 1 output, Cycle 2 input)
```ts
export interface FontManifestEntry {
  id: string;
  family: string;
  displayNameTa: string;
  displayNameEn: string;
  weight: number;
  style: 'normal' | 'italic';
  category: 'sans' | 'serif' | 'display' | 'handwriting' | 'traditional';
  woff2Path: string;
  sha256: string;
  bytesWoff2: number;
  license: 'OFL-1.1' | 'GPL-2.0' | 'GPL';
  licenseFile: string;
  reservedFontNames: string[];
  aiBaseEligible: boolean;     // true ONLY for SIL OFL 1.1
  shapingStatus: 'pass' | 'warn' | 'legacy-encoding';
  coverage247: number;         // 0.0 .. 1.0
}
```

### B. Shared 5-geometry Tamil OpenType QA matrix (Cycles 1, 2 & 3)
Every imported or generated font must pass HarfBuzz shaping (`hb-shape`) on:
1. **Right-side vowel signs:** `கா, கி, கீ`
2. **Consonant-specific ligated `ு/ூ`:** `கு, கூ, டு, டூ, று, றூ, மு, மூ`
3. **Left-reordered vowel signs:** `கெ, கே, கை`
4. **Two-part split vowel signs:** `கொ, கோ, கௌ`
5. **Pulli & conjuncts:** `க், க்ஷ, ஸ்ரீ, ற்ற, ன்ற`

### C. BYOK integration contract (from `ILLAKIYA_TDD.md` §4)
- Cycle 2 sends `action: 'font_spec'` through the **same BYOK Indian provider adapter** as text conversion (`sarvam` → `krutrim` → `bhashini` → `bharatgen` → `ollama`).
- No API key is stored on the server; when no key is configured, `lib/fonts/spec.ts` runs the deterministic **offline keyword-to-spec mapper** and labels output `Offline preset mapper`.

## 6. Feature flags & rollback

| Flag | Default (initial) | Rollback action |
|---|---|---|
| `ENABLE_SELF_HOSTED_FONTS` | `true` (after Cycle 1 QA) | Revert `web/index.html` and disable `manifest.ts` |
| `ENABLE_FONT_GEN` | `false` (enable in Cycle 2) | Hides *Create from description* tab; Cycle 1 Font Drawer stays live |
| `ENABLE_AI_GLYPH_SYNTHESIS` | `false` (enable after Cycle 3 spike) | Falls back to Cycle 2 CPU parametric generator |

## 7. Related documents

- [`../ILLAKIYA_TDD.md`](../ILLAKIYA_TDD.md) — Simplified UX, BYOK, Local Note Manager, and Avai/Pulavars TDD
- [`../architecture/TAMIL_FONTS_PLAN.md`](../architecture/TAMIL_FONTS_PLAN.md) — 3-cycle overview & gates
- [`../architecture/TAMIL_FONTS_CYCLE_1.md`](../architecture/TAMIL_FONTS_CYCLE_1.md) — Thamizha import inventory (53 TTFs, 8.35 MB)
- [`../architecture/TAMIL_FONTS_CYCLE_2.md`](../architecture/TAMIL_FONTS_CYCLE_2.md) — Parametric OFL compiler & `FontDesignSpec` v1
- [`../architecture/TAMIL_FONTS_CYCLE_3.md`](../architecture/TAMIL_FONTS_CYCLE_3.md) — 24-glyph seed synthesis & few-shot completion
