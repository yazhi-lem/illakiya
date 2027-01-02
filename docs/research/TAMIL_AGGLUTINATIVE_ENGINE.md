# Tamil Agglutinative Engine — Deep Research and Hardening Plan

- **Status:** current · Owner: Illakiya maintainers · Verified: 2027-01-02
- **Scope:** `core-rust`, new pure-Blood `illakiya-engine/`, TPL-Bench, AIKosh model tryout, ThamizhiMorph, Agaram 2.5B
- **Expires:** 2027-04-02

## 1. Why the old engine broke on real Tamil

Tamil is agglutinative: case, person, number, gender/honorific, tense, polarity and
sandhi are suffixes layered onto a stem. `core-rust` previously classified a word by its
last Unicode scalar. That fails for three common cases:

1. **Uyirmei letters are two scalars** (`கொ` = `க` + `ொ`) and carry their own vowel.
   Classifying by code point saw `ொ`, not `க`.
2. **Vowel length lives in the sign**, not the base (`கா` ends in `ா`, `கொ` in `ொ`).
   The old `ends_with_short_vowel` treated the whole `0x0B95..=0x0BD7` range as short,
   so `கா` was wrongly classified as short.
3. **Suffixes surface with vowel signs**: `-இல்` appears as `ில்`, `-ஐ` as `ை`,
   `-உடன்` as `ுடன்`, `-இன்` as `ின்`. String suffix tables written in citation form
   miss almost every inflected word.

## 2. What the research says

### 2.1 TPL-Bench (`apoorvsingh090/tamil-bench`)

- MIT-licensed Tamil reading/writing benchmark; stdlib-only harness.
- v0.1 seed has **50 public dev items** (`n=50`, per-track CIs ±15–30%, not a leaderboard
  by itself) across `vasippu`, `anumanam`, `ilakkanam`, `surukkam`, `eluthu`, `nadai`,
  `grounded`; hidden test split is 70% target.
- `ilakkanam` seed (10 items) directly targets agglutinative grammar:
  - subject–verb agreement for plural, first person, feminine, neuter
    (`படித்தான்` → `படித்தார்கள்`, `பார்த்தான்` → `பார்த்தேன்`, `குடித்தான்` → `குடித்தாள்`,
    `வந்தான்` → `வந்தது`);
  - tense cue (`நாளை ... போனான்` → `போவான்`);
  - redundant double locative (`வீட்டில் உள்ளே` → `வீட்டில்`);
  - minimal pairs (`மனம்` vs `மணம்`) and case identification
    (`உடன்` = மூன்றாம் வேற்றுமை).
- `nadai` tests register and Roman→Tamil (`avan pallikku ponan` → `அவன் பள்ளிக்கு போனான்`),
  which needs a Tamil grapheme layer and ன/ண/ந awareness.
- **Use:** turn TPL-Bench items and prompts into regression/conformance tests; do **not**
  train on the hidden set or copy the public dev set as training data.

### 2.2 AIKosh link (`/home/model-tryout/3297`)

The URL identifies the AIKosh **Token Classification Model** tryout task, whose live
tryout is **Bhashini – IndicNER** (API-confirmed):

- Multilingual NER fine-tuned from `bert-base-multilingual-uncased` on 11 Indian
  languages including Tamil, using Indian NER datasets and Samanantar;
- tags persons, organisations, locations, dates etc.;
- AIKosh also exposes related tryouts: **IndicXlit** (transliteration),
  **IndicTrans2** (translation), **Bhashini language detection**, and **IndicNER**.

**Role in Illakiya:** IndicNER is *not* a morphology engine. It is useful as an
**entity-protection layer** so grammar cleanup, spacing fixes and transliteration do not
corrupt proper nouns, and as a sovereign fallback for NER/document extraction. IndicXlit
and IndicTrans2 are useful sovereign fallbacks for the web/cloud provider adapters.

### 2.3 ThamizhiMorph (`sarves/thamizhi-morph`)

- FST-based Tamil analyser **and** generator (foma), Apache-2.0.
- Covers ~80k noun lexicon, 38 noun classes (16 regular + irregular pronouns), ~220 noun
  conjugations, 18 verb classes (Graul-based) and ~140 conjugational forms per verb,
  plus adjectives/adverbs/particles, and sandhi in analyses.
- Ships FST models, lexicons and generated verb lists; known limitation is contextual
  disambiguation/POS integration (needs syntax/context).
- **Use:** license-clean source of paradigms/lexicons and a gold oracle for our rules.
  Do not re-implement all 10M generated forms by hand; import paradigm tables and keep
  a pure-Blood/JSON rule interpreter for the runtime.

### 2.4 Agaram 2.5B chat (`murai-labs/agaram-2.5b-instruct`)

- 2.5B parameters from scratch, 64k BPE tokenizer (1.55 tokens/Tamil word), 8,192-token
  context in SFT, ChatML, **no system prompt**, greedy decoding, ≤512 new tokens.
- Strong at Tamil grammar (MultiBLiMP 98.7) and translation (FLORES en→ta chrF 56.9);
  weak at factual knowledge, reading comprehension and some instruction following.
- The Hugging Face Space is a **ZeroGPU Gradio demo**, not a production API.
- **Use:** advisory layer only — rewrite/translation/explain, ambiguous-sandhi reranking,
  and synthetic data filtered by the deterministic engine. Never let it be the source of
  truth for morphology or safety-critical correction.

## 3. Blood (`blood-lang`) deep dive

Blood is pre-alpha; local toolchain is `0.0.29`, Blood Office pins `0.0.30`. Findings
from writing the pure-Blood engine prototype:

- **`str` is UTF-8 bytes.** Indexing/slicing is byte-based and cutting inside a character
  traps `utf8_boundary` (observed while trimming Tamil punctuation with `[len-1..len]`).
  Tamil must be decoded with `std.text.decode_char`, `std.text.chars`/`char_indices`
  or a UTF-8 byte scanner; never assume one char = one byte.
- **No `Char` Show.** Cannot build text from a `Char` with `"${c}"`; use `std.text.Builder`
  (`push_char`, `push_str`) or `std.bytes.Bytes.push_scalar`.
- **Strings/`Vec` are affine.** Passing `str` by read borrow then storing it needs
  `.clone()`; bytes/slices are views and cannot outlive the lender.
- **No imports:** call same-package items by their bare name or full namespace.
- **Pure Blood models are VM/native testable:** `blood test` ran 12 tests for the new
  engine with no host calls; `blood check` and `blood lint` are clean.
- **Integration boundary:** Blood Office’s pattern applies — pure Blood models/codecs,
  host calls only in the shell. For Agaram/IndicNER, put HTTP/inference behind an FFI or
  host/process service; keep morphology, sandhi and grammar pure Blood.

## 4. What was hardened in this change

### Rust (`core-rust`)

- `src/tamil.rs`
  - Added `TamilLetter`, `letters()` grapheme-cluster splitter (base + combining marks),
    base/sign classification, `letter_vowel`, `is_*_letter`, `ends_with_pulli_letter`.
  - Fixed `ends_with_short_vowel` to use the letter’s vowel sign/base (so `கா` is long,
    `கொ` is short, uyirmei works).
  - Added unit tests for uyirmei/pulli clusters and vowel length.
- `src/morphology.rs` (**new**)
  - `GrammarEngine` exported via UniFFI:
    - `analyze_word` — pronoun/verb/noun analysis with person, number, gender,
      tense and case;
    - `case_of` — Tamil case numbering from surface suffixes (`உடன்`/`ஓடு`/`ஆல்` = 3rd,
      `க்கு` = 4th, `இன்`/`இடம்` = 5th, `உடை` = 6th, `இல்` = 7th, `ஐ` = 2nd);
    - `check` / `correct` — subject–verb agreement across past/present/future,
      first/second/third person, singular/plural, masculine/feminine/neuter/honorific,
      future time cues, and redundant double locatives.
  - Tests include the 10 public TPL-Bench `ilakkanam` patterns distilled into 7
    correction cases plus case, analysis, no-false-positive and double-locative tests.
- `src/lib.rs` exports the new module and `GrammarEngine`.
- Full `core-rust` test suite: **46 passed**, clippy `-D warnings` clean, fmt clean.

### Blood (`illakiya-engine/`)

New pure-Blood package (toolchain pinned `0.0.29` in this checkout):

- `src/tamil.blood` — UTF-8-safe `letters`, vowel classification, short/long ending,
  pulli detection, `TextStats`.
- `src/sandhi.blood` — `join` for tontru punarchi (மண் + அழகு → மணழகு) and idaiyinam
  (தா + அம்மா → தாயம்மா), with plain join fallback.
- `src/morph.blood` — `VerbSplit`, `Agreement`, subject/pronoun detection, agreement
  suffix table, case suffix detection, tense detection, future-stem map and
  `correct_sentence` with double-locative removal.
- `src/*_tests.blood` — **12 tests**, all passing via `blood test`; `blood check` and
  `blood lint` clean.
- Hardening lessons encoded: parse suffix surface forms (வினை suffixes) with
  `.ends_with` before slicing; validate UTF-8 boundaries before slicing; use
  `std.text.Builder` to compose output; no host calls in the core.

> Note: the package currently pins `0.0.29` because that toolchain is installed in this
> workspace. Bump to `0.0.30` once the toolchain is installed/CI pins it.

## 5. Remaining gaps and next hardening steps

1. **Paradigm/FST ingestion:** import ThamizhiMorph noun/verb classes into a compact
   JSON/Blood table; replace the small future-stem map with class-based generation.
2. **Sandhi splitter + all 8 rules:** current `AdhanSandhi`/Blood sandhi has join rules
   only and is missing Nool/Vazhakku punarchi; add split analysis with confidence and
   exception lexicon.
3. **Lexicon coverage:** 838-word dictionary is tiny. Load ThamizhiMorph-derived Tamil
   lexicons offline (with license ledger) and add a compact frequency list.
4. **Minimal-pair/spelling checks:** add ன/ண/ந, ல/ள/ழ, ர/ற rules and a confusion
   lexicon; use TPL-Bench `nadai`/`ilakkanam` public items as a conformance suite.
5. **Contextual disambiguation:** use surrounding tokens/POS and Agaram as a reranker
   only; always verify the chosen form with the deterministic engine.
6. **Entity protection:** optionally call AIKosh IndicNER (or an offline substitute)
   before spacing/transliteration corrections so proper nouns are not rewritten.
7. **Conformance harness:** run the same JSON test vectors against `core-rust` and
   `illakiya-engine/` to prevent drift; add TPL-Bench scorer wiring for engine-produced
   corrections and report per-track metrics.

## 6. Verification commands

```bash
# Rust core
cd core-rust && cargo test && cargo clippy --all-targets -- -D warnings && cargo fmt --all -- --check

# Blood engine (toolchain 0.0.29 or 0.0.30)
cd illakiya-engine && BLOOD_TOOLCHAIN=local blood test && blood check && blood lint
```
