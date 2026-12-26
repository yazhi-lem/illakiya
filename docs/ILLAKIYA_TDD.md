# Illakiya Technical Design Document (TDD)

- **Status:** draft (orange)
- **Owner:** Illakiya Web & Ecosystem maintainers
- **Scope:** Simplified single-box UX, quick-action pills, universal paste-to-language conversion, BYOK (Indian services first), local note manager, Avai/Pulavars connector, and typography subsystem integration.
- **Verified:** 2026-12-24 against `illakiya@0b1a087`, `open-sangam` (`docs/api/api-contracts.md`, `docs/avai/pulavar-verifiable-citations.md`), and `thamizha/tamil-fonts@d823a05`
- **Expires:** 2027-01-23

> **Promotion decision:** Freeze into a blue architecture contract (v1.0) once the BYOK key-storage mode, note-manager schema, and Avai base URL are approved for implementation. Font generation and Thamizha import are scaffolded in [`design/FONT_GENERATION.md`](design/FONT_GENERATION.md).

## 1. Product thesis: simpler, faster, sovereign

Illakiya should open directly to **one calm, large text box in the center** — not a cluttered multi-page control plane. Users paste or type anything copied from anywhere, tap a small pill underneath if they want a specific action, and immediately get clean, grammatical **Tamil** (or their chosen target Indic language).

Core principles:
- **One composer first:** Large centered input box with instant keyboard submit (`Enter` / `Cmd+Enter`), automatic script/language detection, and inline result card above/beside it.
- **Small quick-action pills below:** Shrunk, scannable pills replace heavy mode cards and secondary navbars.
- **Bring Your Own Key (BYOK), Indian services first:** Zero lock-in to a hosted billing account; users plug in their own Indian AI provider key (or run fully offline).
- **Local-first memory:** Built-in local note manager stores drafts, converted snippets, and citations on-device with zero mandatory cloud sync.
- **Connected to Yazhi's Avai & Pulavars:** One pill sends a question or draft to **சங்க அவை (Sangam Avai)** and the five verified-citation **Pulavars** (`open-sangam`).

## 2. Core UI layout & quick-action pills

```text
+-------------------------------------------------------------------+
|  [இலக்கியா]  [Notes]  [Fonts]  [Key: Offline / Sarvam]  [தமிழ்|EN] |
+-------------------------------------------------------------------+
|                                                                   |
|        (Inline output / Pulavar citation card / live preview)     |
|                                                                   |
|  +-------------------------------------------------------------+  |
|  |  Paste or write anything here...                            |  |
|  |  (English, Tanglish, Tamil, Hindi, Telugu, Malayalam...)    |  |
|  |                                          [Target: தமிழ் ▾]  |  |
|  +-------------------------------------------------------------+  |
|                                                                   |
|   [Auto] [Clean Tamil] [Translate] [Grammar] [Formal] [Tanglish]  |
|   [Save Note] [Ask Avai] [Fonts]                                  |
+-------------------------------------------------------------------+
```

### Quick-action pill contract
| Pill | Offline? | Action |
|---|---|---|
| `Auto` (`தானியங்கு`) | Partial | Detects script/intent and picks the best conversion or reply |
| `Clean Tamil` (`தூய தமிழ்`) | Partial | Rewrites Tanglish, mixed, or noisy text into natural Tamil |
| `Translate` (`மொழிபெயர்`) | No (BYOK) | Converts pasted content to Tamil or selected target language (`ta-IN`, `hi-IN`, `te-IN`, `ml-IN`, `kn-IN`, `bn-IN`, `en-IN`) |
| `Grammar` (`இலக்கணம்`) | No (BYOK) | Minimal spelling, புணர்ச்சி, and வல்லினம் மிகுதல் fixes |
| `Formal` (`எழுத்து நடை`) | No (BYOK) | Spoken Tamil → formal written Tamil |
| `Tanglish` | Yes | Instant offline romanized ↔ Tamil transliteration |
| `Save Note` (`குறிப்பு`) | Yes | Saves input + output + citations into the Local Note Manager |
| `Ask Avai` (`அவையிடம் கேள்`) | Requires Avai URL | Routes query to Sangam Avai / Pulavars (`POST /avai/ask`) |
| `Fonts` (`எழுத்துரு`) | Yes | Opens the Thamizha Font Studio / AI font drawer ([`design/FONT_GENERATION.md`](design/FONT_GENERATION.md)) |

Secondary views (`Notes`, `Fonts`, `Key Settings`) open as lightweight drawers or overlays so the centered text box remains the home screen.

## 3. Universal paste-to-language conversion

Any pasted/copied content — email, WhatsApp forward, news clip, Tanglish note, English paragraph, or another Indic script — runs through a single bounded pipeline:

1. **Client pre-flight (instant, offline):** Normalize Unicode (`NFC`), detect script distribution (Tamil, Devanagari, Telugu, Malayalam, Kannada, Bengali, Latin), detect Tanglish vocabulary heuristics, and strip zero-width garbage.
2. **Offline fast path:** If the user selects `Tanglish` or has no API key configured, run local deterministic transliteration / Romanizer / script analysis and clearly display `Offline mode`.
3. **Live conversion path (BYOK):** Send `{ text, mode, sourceLang, targetLang, strictGrammar }` to the selected provider adapter. Target language defaults to `ta-IN` (Tamil) and switches via the compact target dropdown inside the text box.
4. **Post-check & one-click actions:** Return result with `Copy`, `Save as Note`, `Swap`, and `Retry shorter/formal` pills. Preserve code/URLs and never drop Tamil combining marks (`grapheme-cluster` safe).

## 4. Bring Your Own Key (BYOK) — Indian services preferred

Users provide their own API key in the compact `Key` modal. **Indian sovereign/domestic services are listed first:**

| Priority | Provider ID | Service | Default use |
|---|---|---|---|
| 1 | `sarvam` | **Sarvam AI** (`sarvam-105b`, `/translate`, `/transliterate`) | Recommended default for Tamil & Indic chat, translation, transliteration |
| 2 | `krutrim` | **Krutrim** (Ola Krutrim API) | Alternative Indian LLM adapter |
| 3 | `bhashini` | **Bhashini** (ULCA pipeline API) | Public-sector Indic translation & transliteration |
| 4 | `bharatgen` | **BharatGen / Sovereign vLLM** | Custom OpenAI-compatible Indian/self-hosted endpoint |
| 5 | `ollama` | **Local Ollama** (`http://localhost:11434`) | Fully air-gapped on-device execution |

### Key-storage & security contract
- **Zero central secret storage:** User keys live **only in browser `localStorage` or `sessionStorage`** (explicit toggle: *"Remember on this device"* vs *"This session only"*), never written to Yazhi servers, analytics, or logs.
- **Direct-to-provider vs stateless proxy:** Prefer direct browser `fetch` where provider CORS allows; when CORS requires a relay (e.g., `web/functions/api/tamil.ts`), send the key in a request header (`x-provider-key`) that the stateless edge function forwards in memory without logging or persisting.
- **Honest offline state:** If no key is present, show a concise prompt pill (`Add Indian AI key →`) while keeping offline Tanglish, Local Notes, and Thamizha Font Studio 100% functional.
- **Unified adapter interface (`web/src/lib/providers/types.ts`):**
  ```ts
  export type ProviderId = 'sarvam' | 'krutrim' | 'bhashini' | 'bharatgen' | 'ollama';
  export interface ProviderConfig {
    provider: ProviderId;
    apiKey?: string;          // omitted for local Ollama
    baseUrl?: string;         // required for custom sovereign/Ollama endpoints
    model?: string;
    persist: 'session' | 'local';
  }
  export interface ConvertRequest {
    text: string;
    action: 'auto' | 'clean' | 'translate' | 'grammar' | 'formal' | 'font_spec';
    sourceLang: string;       // BCP-47 or 'auto'
    targetLang: string;       // default 'ta-IN'
  }
  ```

## 5. Local Note Manager (offline-first)

A lightweight, fast note manager built into Illakiya so converted Tamil text, drafts, and Avai citations stay organized on-device.

### Storage & schema (`IndexedDB` `illakiya_notes_v1`)
```ts
export interface LocalNote {
  id: string;                 // crypto.randomUUID()
  title: string;              // auto-derived from first grapheme-safe line
  body: string;               // Markdown / Tamil text
  sourceText?: string;        // optional original pasted snippet
  lang: string;               // e.g. 'ta-IN', 'en-IN', 'hi-IN'
  tags: string[];
  pinned: boolean;
  citations?: AvaiCitation[]; // preserved when saved from Ask Avai
  fontId?: string;            // optional Thamizha or generated font preview id
  createdAt: string;          // ISO-8601
  updatedAt: string;          // ISO-8601
}
```

### Capabilities
- **Instant capture:** `Save Note` pill saves the active input/output pair in one click.
- **Find & organize:** Full-text local search (Tamil Unicode `NFC` normalized), tag filter pills, pin/unpin, delete with undo toast.
- **No lock-in / exit:** One-click export of one note as `.md` or all notes as a single `.json` backup, plus `.json`/`.md` import.
- **Send back to composer:** Click any note to load it into the main text box for rewriting, translating, or asking Avai.

## 6. Connecting with Avai & Pulavars (Yazhi ecosystem)

Illakiya connects to **சங்க அவை (Sangam Avai)** and its five verifiable-citation **Pulavars** in `open-sangam` via a thin, typed client adapter (`web/src/lib/avai-client.ts`) targeting `POST /avai/ask` (served by `open-sangam/agents/avai/api/app.py`, contract in `open-sangam/docs/api/api-contracts.md`).

### Pulavar workflow routing
| Workflow | Pulavar (poet agent) | When Illakiya routes here |
|---|---|---|
| `qa` | **Avvaiyar** | General Sangam / Tamil literature & usage questions |
| `search` / `reimagine` | **Kapilar** | Verse lookup, word parallels, creative reimagining |
| `scenario` | **Tholkappiyar** | Grammar (தொல்காப்பியம்), prosody, structural checks |
| `imagery` | **Paranar** | Imagery, historical & landscape references |
| `general` | **Nakkirar** (convener) | Open-ended queries when no specific Pulavar is picked |

### Request/response handling contract
- Sends `{ message, workflow?, session_id?, user_id?, context?: { tinai?, poem?, limit? } }` (message capped at 2,000 chars per Avai contract).
- Renders **inline citations (`[^n]`)**, `evidence_status`, **முப்பால் (`muppal`) gate badges** (`aram`, `porul`, `inbam`), and honest **abstention messages** when `is_abstained: true`. Never fabricates a source when Avai abstains or is unreachable.
- **Default endpoint config:** `VITE_AVAI_BASE_URL` (user-overridable in settings for local emulator `http://127.0.0.1:5001` or sovereign deployment).
- **Save to Notes:** Every Avai answer carries a `Save Note` action that preserves `citations[]`, `poet`, `workflow`, and `evidence_status`.

## 7. Typography & AI Font Generation integration

All Tamil font management — importing all 53 `.ttf` files from `thamizha/tamil-fonts@d823a05` and generating custom Tamil fonts from natural-language descriptions using the user's BYOK Indian AI provider (Cycle 2) or sovereign GPU worker (Cycle 3) — is scaffolded end-to-end in [`design/FONT_GENERATION.md`](design/FONT_GENERATION.md).

## 8. Non-negotiable gates & rollback

- **Data stays home:** BYOK defaults to Indian services; zero silent calls to foreign clouds; Google Fonts `<link>` replaced by self-hosted OFL Tamil fonts in Cycle 1.
- **No claim without a source:** Avai abstentions and unverified claims are shown verbatim; offline heuristic modes are labeled `Offline`.
- **Reversibility:** Implement in small slices behind feature flags (`ENABLE_BYOK_RELAY`, `ENABLE_AVAI_BRIDGE`, `ENABLE_FONT_GEN`). Every slice keeps `cd web && npm test && npm run build` green.
