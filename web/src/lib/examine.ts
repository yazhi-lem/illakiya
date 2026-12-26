/**
 * Offline learner reading and "paste → examine → analogy" logic.
 *
 * All functions are deterministic and network-free; the UI can refine the
 * English reading with Sarvam when a key is configured, but the local result
 * is always available and is what tests assert against.
 */

import {
  LANGUAGE_META,
  countGraphemes,
  detectLanguage,
  lastGraphemes,
  romanizeScript,
  scriptOf,
  scriptStats,
  tokenizeWords,
  type IndicLang,
  type LanguageChoice,
  type LanguageMeta,
} from './indic';
import {
  GLOSSARY,
  SCRIPT_TIPS,
  glossaryEntry,
  type GlossaryEntry,
} from './indic-glossary';

const WORD_RE = /[\p{L}\p{M}\u200c\u200d]+/gu;

/** Romanise a whole line, using curated spellings for known common words. */
export function romanizeText(input: string): string {
  return input
    .normalize('NFC')
    .replace(WORD_RE, (word) => {
      const script = scriptOf(word);
      if (!script) return word;
      const entry = glossaryEntry(script, word);
      return entry ? entry.reading : romanizeScript(word, script);
    });
}

export type WordReading = {
  /** Surface form in the source script (or Latin word for mixed text). */
  text: string;
  reading: string;
  script: IndicLang | null;
  known: boolean;
  meaning?: string;
  tagline?: string;
  count: number;
  firstIndex: number;
};

function readWord(token: string, script: IndicLang | null, entry: GlossaryEntry | undefined): string {
  if (!script) return token;
  return entry?.reading ?? romanizeScript(token, script);
}

/** Unique words with English-writing readings, in first-appearance order. */
export function buildWordReadings(input: string): WordReading[] {
  const seen = new Map<string, WordReading>();
  const tokens = tokenizeWords(input);
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const script = token.script;
    const entry = script ? glossaryEntry(script, token.text) : undefined;
    const key = token.text.normalize('NFC').toLowerCase();
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    seen.set(key, {
      text: token.text,
      reading: readWord(token.text, script, entry),
      script,
      known: Boolean(entry),
      meaning: entry?.meaning,
      tagline: entry?.tagline,
      count: 1,
      firstIndex: i,
    });
  }
  return [...seen.values()];
}

function taglineFor(input: string, roman: string, words: WordReading[]): { tagline: string; source: 'glossary' | 'composed' } {
  const known = words.filter((w) => w.script && w.known);
  if (known.length) {
    const first = known[0];
    const firstEntry = glossaryEntry(first.script!, first.text);
    if (firstEntry) {
      if (known.length === 1) return { tagline: firstEntry.tagline, source: 'glossary' };
      const second = known[1];
      const secondEntry = glossaryEntry(second.script!, second.text);
      if (secondEntry) {
        return {
          tagline: `${firstEntry.tagline} Also spot “${secondEntry.reading}” = ${secondEntry.meaning}.`,
          source: 'glossary',
        };
      }
      return { tagline: firstEntry.tagline, source: 'glossary' };
    }
  }
  if (!words.some((w) => w.script)) {
    return {
      tagline: 'Already in English letters — paste an Indic-script word or sentence to get its reading.',
      source: 'composed',
    };
  }
  const lang = detectLanguage(input).language;
  const label = lang ? LANGUAGE_META[lang].englishName : 'this script';
  return {
    tagline: `Sound it out in ${label}: “${roman}”. Say it slowly, one syllable at a time.`,
    source: 'composed',
  };
}

export type LearnerReading = {
  input: string;
  /** Script that actually appears in the text (used for romanisation). */
  language: IndicLang | null;
  languageMeta: LanguageMeta | null;
  requested: LanguageChoice;
  /** True when the text's script differs from the language the user picked. */
  mismatch: boolean;
  hasIndicScript: boolean;
  roman: string;
  tagline: string;
  taglineSource: 'glossary' | 'composed';
  words: WordReading[];
  scriptTips: string[];
};

export function buildLearnerReading(input: string, choice: LanguageChoice = 'auto'): LearnerReading {
  const trimmed = input.trim();
  const detection = detectLanguage(trimmed);
  const detected = detection.language;
  const language = detected;
  const meta = language ? LANGUAGE_META[language] : null;
  const roman = romanizeText(trimmed);
  const words = buildWordReadings(trimmed);
  const { tagline, source } = taglineFor(trimmed, roman, words);
  return {
    input: trimmed,
    language,
    languageMeta: meta,
    requested: choice,
    mismatch: Boolean(choice !== 'auto' && detected && detected !== choice),
    hasIndicScript: Boolean(detected),
    roman,
    tagline,
    taglineSource: source,
    words,
    scriptTips: language ? SCRIPT_TIPS[language].slice(0, 2) : [],
  };
}

export type ExamNote = {
  kind: 'language' | 'script' | 'pattern' | 'structure';
  text: string;
};

export type AnalogySuggestion = {
  kind: 'memory-hook' | 'related-word' | 'sound-neighbour' | 'script-tip';
  word: string;
  reading: string;
  text: string;
  /** Every analogy carries this reminder; suggestions are never citations. */
  disclaimer: string;
};

export const ANALOGY_DISCLAIMER =
  'Learner suggestion — a memory aid, not a citation or dictionary authority.';

export type Examination = {
  text: string;
  language: IndicLang | null;
  languageMeta: LanguageMeta | null;
  confidence: number;
  mixedLatin: boolean;
  roman: string;
  tagline: string;
  words: WordReading[];
  keyTerms: WordReading[];
  uniqueWordCount: number;
  wordCount: number;
  graphemeCount: number;
  sentenceCount: number;
  notes: ExamNote[];
  analogies: AnalogySuggestion[];
};

function makeAnalogy(
  kind: AnalogySuggestion['kind'],
  word: string,
  reading: string,
  text: string
): AnalogySuggestion {
  return { kind, word, reading, text, disclaimer: ANALOGY_DISCLAIMER };
}

function buildAnalogies(
  words: WordReading[],
  primary: IndicLang | null,
  fallbackText: string
): AnalogySuggestion[] {
  const out: AnalogySuggestion[] = [];
  const seen = new Set<string>();
  const add = (item: AnalogySuggestion) => {
    if (seen.has(item.text)) return;
    seen.add(item.text);
    out.push(item);
  };

  for (const word of words) {
    if (!word.script || out.length >= 5) continue;
    const lang = word.script;
    const entry = glossaryEntry(lang, word.text);

    if (entry?.analogy) {
      add(makeAnalogy('memory-hook', word.text, word.reading, entry.analogy));
    }

    if (entry?.related?.length) {
      for (const relatedWord of entry.related) {
        const related = glossaryEntry(lang, relatedWord);
        if (!related || related.word === entry.word) continue;
        add(
          makeAnalogy(
            'related-word',
            word.text,
            word.reading,
            `Compare “${entry.reading}” (${entry.meaning}) with “${related.reading}” (${related.meaning}) — a handy pair to practise together.`
          )
        );
        break;
      }
    }

    if (!entry) {
      const prefix = word.reading.slice(0, 2).toLowerCase();
      if (prefix.length === 2) {
        const neighbour = GLOSSARY[lang].find(
          (candidate) => candidate.reading.toLowerCase().startsWith(prefix) && candidate.word !== word.text
        );
        if (neighbour) {
          add(
            makeAnalogy(
              'sound-neighbour',
              word.text,
              word.reading,
              `“${word.reading}” starts with the same sound as “${neighbour.reading}” (${neighbour.meaning}) — try saying them back to back.`
            )
          );
        }
      }
    }
  }

  if (primary) {
    for (const tip of SCRIPT_TIPS[primary]) {
      if (out.length >= 6) break;
      add(makeAnalogy('script-tip', '', '', tip));
    }
  }

  if (!out.length && fallbackText.trim()) {
    const first = fallbackText.trim().split(/\s+/)[0] ?? fallbackText.trim();
    add(
      makeAnalogy(
        'sound-neighbour',
        first,
        romanizeText(first),
        `Say “${romanizeText(first)}” slowly, clap once per syllable, then say it a little faster.`
      )
    );
  }

  return out.slice(0, 6);
}

function sharedEndingNotes(primary: IndicLang | null, words: WordReading[]): ExamNote[] {
  if (!primary) return [];
  const groups = new Map<string, string[]>();
  for (const word of words) {
    if (word.script !== primary) continue;
    const clusters = countGraphemes(word.text);
    if (clusters < 4) continue;
    const ending = lastGraphemes(word.text, 2);
    if (!ending || ending === word.text) continue;
    const list = groups.get(ending) ?? [];
    list.push(word.text);
    groups.set(ending, list);
  }
  const notes: ExamNote[] = [];
  for (const [ending, list] of groups) {
    if (list.length < 2) continue;
    notes.push({
      kind: 'pattern',
      text: `Several words share the ending “${ending}” (${list.slice(0, 3).join(', ')}) — compare them side by side to spot a pattern.`,
    });
    if (notes.length >= 2) break;
  }
  return notes;
}

function countSentences(text: string): number {
  const parts = text
    .split(/[.!?।॥]+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length || (text.trim() ? 1 : 0);
}

/** Examine pasted Indic content offline. Returns null for blank input. */
export function examineText(input: string): Examination | null {
  if (!input.trim()) return null;
  const normalized = input.normalize('NFC');
  const detection = detectLanguage(normalized);
  const primary = detection.language;
  const meta = primary ? LANGUAGE_META[primary] : null;
  const roman = romanizeText(normalized);
  const words = buildWordReadings(normalized);
  const scriptWords = words.filter((w) => w.script);
  const knownUnique = scriptWords.filter((w) => w.known);
  const totalWords = tokenizeWords(normalized).length;
  const sentenceCount = countSentences(normalized);

  const keyTerms = [...knownUnique]
    .sort((a, b) => b.count - a.count || a.firstIndex - b.firstIndex)
    .slice(0, 8);

  const notes: ExamNote[] = [];
  if (primary && meta) {
    notes.push({
      kind: 'language',
      text: `Detected ${meta.englishName} (${meta.nativeName}) script — ${Math.round(detection.confidence * 100)}% of the script letters are ${meta.englishName}.`,
    });
  } else {
    notes.push({
      kind: 'language',
      text: 'No Indic script detected — Latin text passes through unchanged.',
    });
  }

  if (detection.mixedLatin) {
    notes.push({
      kind: 'script',
      text: `This text mixes ${meta?.englishName ?? 'Indic'} script with Latin letters — common when typing casually.`,
    });
  }

  if (primary) {
    const stats = scriptStats(normalized, primary);
    if (stats.viramas > 0) {
      notes.push({
        kind: 'script',
        text: `Found ${stats.viramas} virama/pulli mark(s) — they close a syllable or join consonants together.`,
      });
    }
    if (stats.vowelSigns > 0) {
      notes.push({
        kind: 'script',
        text: `Found ${stats.vowelSigns} vowel sign(s) — they replace the consonant's built-in vowel.`,
      });
    }
    notes.push({
      kind: 'pattern',
      text: `Offline starter glossary recognises ${knownUnique.length} of ${scriptWords.length} unique script word(s); unknown words are still read by table.`,
    });
    notes.push(...sharedEndingNotes(primary, scriptWords));
  }

  notes.push({
    kind: 'structure',
    text: `Reads as about ${sentenceCount} sentence(s), ${totalWords} word(s) and ${countGraphemes(normalized)} grapheme(s).`,
  });
  notes.push({
    kind: 'structure',
    text: 'Pattern notes are descriptive hints, not grammar rules — use them as a starting point for questions.',
  });

  const tag = taglineFor(normalized, roman, words);

  return {
    text: normalized,
    language: primary,
    languageMeta: meta,
    confidence: detection.confidence,
    mixedLatin: detection.mixedLatin,
    roman,
    tagline: tag.tagline,
    words,
    keyTerms,
    uniqueWordCount: words.length,
    wordCount: totalWords,
    graphemeCount: countGraphemes(normalized),
    sentenceCount,
    notes,
    analogies: buildAnalogies(words, primary, normalized),
  };
}
