/**
 * Text operations behind the Tamil writer. All of them work at the caret of a
 * plain textarea, so they stay correct when the writer moves around a document.
 * The PM0100 table is the same file the Rust core embeds.
 */
import pm0100 from '../../../data/layouts/pm0100.json';
import { transliterateWord } from './translit';

type Table = Record<string, string>;

export const LAYOUT = pm0100.layers as { base: Table; vowels: Table; vowels_long: Table; vowels_special: Table };
const COMBINATIONS = pm0100.modifiers.combinations as Table;

export type Edit = { value: string; caret: number };

/** The glyph on a key. ஐ and ஔ have no long form. */
export function glyphFor(key: string, long: boolean): string | undefined {
  return (
    LAYOUT.base[key] ?? (long ? LAYOUT.vowels_long[key] : undefined) ?? LAYOUT.vowels[key] ?? LAYOUT.vowels_special[key]
  );
}

const replaceRange = (value: string, from: number, to: number, text: string): Edit => ({
  value: value.slice(0, from) + text + value.slice(to),
  caret: from + text.length,
});

/** Type a glyph over the selection. A vowel after a mei (க்) joins it (கா). */
export function typeGlyph(value: string, start: number, end: number, glyph: string): Edit {
  if (start === end && start >= 2) {
    const joined = COMBINATIONS[`${value.slice(start - 2, start)}+${glyph}`];
    if (joined) return replaceRange(value, start - 2, end, joined);
  }
  return replaceRange(value, start, end, glyph);
}

const LAST_LETTER = /(?:[\s\S][\u0BBE-\u0BCD\u0BD7]+|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S])$/;

/** Delete the selection, or the whole letter before the caret. */
export function deleteLetter(value: string, start: number, end: number): Edit {
  if (start !== end) return replaceRange(value, start, end, '');
  const letter = LAST_LETTER.exec(value.slice(0, start))?.[0] ?? '';
  return replaceRange(value, start - letter.length, start, '');
}

/** The roman letters behind the Tamil word being typed in Tanglish mode. */
export type Session = { start: number; roman: string; length: number };

const ROMAN = /^[A-Za-z]+$/;

/**
 * Turn the change from `prev` to `next` into Tamil. Tamil spelling depends on
 * the letters that follow, so the whole word is converted again on every key.
 */
export function applyTanglish(
  prev: string,
  next: string,
  caret: number,
  session: Session | null
): Edit & { session: Session | null } {
  const tail = next.slice(caret);
  const asTyped = { value: next, caret, session: null };
  if (!prev.endsWith(tail)) return asTyped;

  const convert = (start: number, roman: string) => {
    const tamil = transliterateWord(roman);
    return {
      value: next.slice(0, start) + tamil + tail,
      caret: start + tamil.length,
      session: roman ? { start, roman, length: tamil.length } : null,
    };
  };

  const sessionEnd = session ? session.start + session.length : -1;

  // Backspace right after the word takes back one roman letter.
  if (session && caret === sessionEnd - 1 && next === prev.slice(0, caret) + prev.slice(sessionEnd)) {
    return convert(session.start, session.roman.slice(0, -1));
  }

  const delta = next.length - prev.length;
  let from = caret - delta;
  const pureInsert = delta > 0 && from >= 0 && prev === next.slice(0, from) + tail;
  if (!pureInsert) {
    // Typing over a selection.
    from = 0;
    while (from < caret && prev[from] === next[from]) from += 1;
  }
  const added = next.slice(from, caret);
  if (!ROMAN.test(added)) return asTyped;

  if (session && pureInsert && from === sessionEnd) return convert(session.start, session.roman + added);
  return convert(from, added);
}

export type Word = { tamil: string; freq?: number };

const WORD_BEFORE = /[\u0B80-\u0BFF]+$/;

/** Dictionary words that complete the Tamil word before the caret. */
export function suggest(value: string, caret: number, words: readonly Word[], limit = 4): string[] {
  const typed = WORD_BEFORE.exec(value.slice(0, caret))?.[0] ?? '';
  // A trailing mei has no vowel yet, so match it with any vowel.
  const prefix = typed.replace(/\u0BCD$/, '');
  if (prefix.length < 2) return [];
  const found = words
    .filter((w) => w.tamil !== typed && w.tamil.startsWith(prefix))
    .sort((a, b) => (b.freq ?? 0) - (a.freq ?? 0))
    .map((w) => w.tamil);
  return [...new Set(found)].slice(0, limit);
}

/** Replace the word before the caret with `word`. */
export function acceptSuggestion(value: string, caret: number, word: string): Edit {
  const typed = WORD_BEFORE.exec(value.slice(0, caret))?.[0] ?? '';
  return replaceRange(value, caret - typed.length, caret, word);
}

export const countWords = (text: string): number => text.split(/\s+/).filter(Boolean).length;
