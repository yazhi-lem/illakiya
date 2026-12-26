# Cycle 1 — Thamizha Tamil Font Import & Typography Studio

- **Status:** draft (orange)
- **Owner:** Illakiya Web & Typography maintainers
- **Scope:** Pinned ingestion, license classification, Tamil OpenType validation, WOFF2 packaging, and browser Font Studio for all fonts in `thamizha/tamil-fonts`.
- **Verified:** 2026-12-24 against `illakiya@0b1a087` and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Freeze into a blue asset contract before running the import script and committing font binaries. Parent overview: [`TAMIL_FONTS_PLAN.md`](TAMIL_FONTS_PLAN.md).

## Source inventory (`thamizha/tamil-fonts@d823a05`)

Verified repository contents: **53 `.ttf` files** totaling **8,351,456 bytes (~8.35 MB uncompressed)** across three directories, plus legacy source archives:

| Source folder | TTF count | Raw size | Families included | Upstream license | AI derivative eligible? |
|---|---:|---:|---|---|---|
| `open-sourced/` | 34 | 5.29 MB | `Catamaran` (9), `MeeraTamil` (1), `PostNoBillsColombo` (6), `PostNoBillsJaffna` (6), `YaldeviColombo` (6), `YaldeviJaffna` (6) | SIL OFL 1.1 | Yes (respect Reserved Font Names) |
| `fonts-installer/fontfiles/` | 1 | 62 KB | `Lohit-Tamil` (1) | SIL OFL 1.1 | Yes (respect Reserved Font Names) |
| `fonts-installer/fontfiles/` | 6 | 1.45 MB | ICTA.lk `1094_Chemmozhi{Comic,Paranar,Thendral,Thenee,Times,Vaigai}` | GNU GPL | No (redistribute read-only) |
| `fonts-installer/fontfiles/` | 10 | 1.40 MB | Gopi `TABUni-Tamil{021,032}`, `TAMUni-Tamil{042,046,150,195}`, `Uni-Tamil{042,046,150,195}` | GNU GPL | No (redistribute read-only) |
| `umar/ThendralUni/` | 2 | 153 KB | `ThendralUni` (`ver-1.0` + `ver-2.0-dev`, plus `.sfd` FontForge sources) | GNU GPL v2 | No (redistribute read-only) |

> **Archive note:** `umar/ver-1.0-zip/` also contains `ThamizhaWebFonts.tar.gz` and `TmlUniGNU-GPL.zip` (covering `ThendralUni`, `TheneeUni`, `TheneeUniTx`, `VaigaiUni` by the late Umar Thamby). Cycle 1 inspects these archives in the ingestion script to record whether they contain additional unique GPL Unicode faces not already in `fonts-installer/`.

## Workstreams

### 1. Reproducible ingestion & license ledger (`scripts/import-thamizha-fonts.py`)
- Fetch from pinned commit `d823a050738b29f9e0c29366452d9257668c2242` (or local clone), verify SHA-256 checksums for every `.ttf`, and copy upstream license files verbatim into `data/fonts/licenses/`.
- Deduplicate versioned variants cleanly (e.g., flag `ThendralUni` v1.0 vs v2.0-dev vs `1094_ChemmozhiThendral` by `id` and `upstreamPath` instead of silently overwriting).
- Convert each validated `.ttf` to `.woff2` (`fonttools` + `brotli`) for web delivery, targeting ~50–65% size reduction (~3–4 MB total across all 53 faces, lazy-loaded per family so initial page load stays tiny).
- Emit a single generated manifest `web/public/fonts/manifest.json` (`"generated": true`) containing:
  - `id`, `family`, `displayNameTa`, `displayNameEn`, `weight`, `style`, `category` (`sans`, `serif`, `display`, `handwriting`, `traditional`)
  - `woff2Path`, `ttfSourceUrl`, `sha256`, `bytesWoff2`
  - `license` (`OFL-1.1` | `GPL-2.0` | `GPL`), `licenseFile`, `copyright`, `reservedFontNames`, `aiBaseEligible`
  - `shapingStatus` (`pass` | `warn` | `legacy-encoding`), `coverage247` (fraction of 247 Tamil syllables + Grantha covered)

### 2. Automated Tamil OpenType QA gate
Run `fonttools` + HarfBuzz (`hb-shape`) over every imported `.ttf` before accepting it into the active manifest:
- **Encoding check:** Confirm Tamil Unicode block coverage (`U+0B80–U+0BFF`). Flag any `TABUni-*` / `TAMUni-*` build that relies on legacy Latin-range codepoints instead of Unicode Tamil as `legacy-encoding` so it never renders gibberish in the UI.
- **5-geometry shaping matrix:** Verify non-`.notdef` shaping and glyph positioning on:
  1. Right-side signs: `கா, கி, கீ`
  2. Consonant-specific `ு/ூ` ligatures: `கு, கூ, டு, டூ, று, றூ, மு, மூ`
  3. Left-reordered signs: `கெ, கே, கை`
  4. Two-part split signs: `கொ, கோ, கௌ`
  5. Pulli & conjuncts: `க், க்ஷ, ஸ்ரீ, ற்ற, ன்ற`
- Store the generated QA report under `docs/reports/` (never hand-edited).

### 3. Self-hosted default & Illakiya Font Studio UI (`web/`)
- Replace the external Google Fonts `<link>` in `web/index.html` with a self-hosted OFL default (`Catamaran` or `MeeraTamil` WOFF2) so Illakiya makes zero third-party font network requests.
- Add a **Font Studio (`எழுத்துருக்கள்` / Fonts)** view and global font selector in the web control plane:
  - Lazy-load `@font-face` rules on demand via `FontFace` API (never preload all 53 faces on page boot).
  - Filter by category (Sans, Serif, Display, Traditional), license (`OFL-1.1` / `GPL`), and shaping status.
  - Interactive Tamil specimen box (preloaded with Sangam verse, everyday prose, and the 5-geometry test pangram) with size, weight, line-height, and light/dark preview controls.
  - One-click **Apply to Illakiya UI**, **Copy CSS `@font-face`**, and **Download `.ttf` / `.woff2` + License**.

## Storage & Cloudflare Pages budget check

Cloudflare Pages enforces a 25 MiB per-file limit and benefits from lean static assets. All 53 `.woff2` files (~3–4 MB combined, largest single file < 200 KB) fit comfortably in `web/public/fonts/` without needing R2 in Cycle 1; raw `.ttf` source binaries should either stay fetched by build script from pinned upstream or live in a dedicated release asset/LFS bucket if git repo bloat exceeds 10 MB.

## Acceptance criteria & rollback

- [ ] All 53 `.ttf` files from `thamizha/tamil-fonts@d823a05` audited and accounted for in `manifest.json` + `THIRD_PARTY_LICENSES`.
- [ ] Every face with `shapingStatus: "pass"` renders all 5 Tamil geometries cleanly in headless Chromium + HarfBuzz CI.
- [ ] Zero requests to `fonts.googleapis.com` / `fonts.gstatic.com` on initial load.
- [ ] Existing `cd web && npm test && npm run build` stays green; UI works 100% offline.
- **Rollback:** Revert the Cycle 1 PR (`git revert`) to restore the prior `web/index.html` and remove `web/public/fonts/` cleanly.
