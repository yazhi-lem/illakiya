import { describe, expect, it } from 'vitest';
import { acceptSuggestion, applyTanglish, deleteLetter, glyphFor, suggest, typeGlyph, type Session } from './writer';

/** Type roman text one key at a time at `at`, as the textarea reports it. */
function tanglish(text: string, initial = '', at = initial.length) {
  let value = initial;
  let caret = at;
  let session: Session | null = null;
  for (const ch of text) {
    const next =
      ch === '\b' ? value.slice(0, caret - 1) + value.slice(caret) : value.slice(0, caret) + ch + value.slice(caret);
    ({ value, caret, session } = applyTanglish(value, next, caret + (ch === '\b' ? -1 : 1), session));
  }
  return { value, caret };
}

const keys = (ids: string[], long = false) =>
  ids.reduce((e, id) => typeGlyph(e.value, e.caret, e.caret, glyphFor(id, long)!), { value: '', caret: 0 }).value;

describe('PM0100 typing', () => {
  it('joins a vowel to the mei before it', () => {
    expect(keys(['u', 'z', 'p', 'x', 'g'])).toBe('தமிழ்');
  });

  it('types the long vowel, and ஐ has no long form', () => {
    expect(glyphFor('z', true)).toBe('ஆ');
    expect(glyphFor('n', true)).toBe('ஐ');
    expect(typeGlyph('க்', 2, 2, 'ஆ').value).toBe('கா');
  });

  it('leaves a vowel alone after a finished letter', () => {
    expect(typeGlyph('க', 1, 1, 'அ').value).toBe('கஅ');
  });

  it('deletes a whole letter', () => {
    expect(deleteLetter('தமிழ்', 5, 5).value).toBe('தமி');
    expect(deleteLetter('கொ', 2, 2).value).toBe('');
    expect(deleteLetter('', 0, 0)).toEqual({ value: '', caret: 0 });
  });
});

describe('Tanglish typing', () => {
  it('converts as you type', () => {
    expect(tanglish('vaNakkam nanRi').value).toBe('வணக்கம் நன்றி');
    // The letters the on-page guide promises.
    expect(tanglish('thamizh paaL').value).toBe('தமிழ் பாள்');
  });

  it('converts in the middle of existing text', () => {
    expect(tanglish('ammaa', 'ஒரு  இங்கே', 4)).toEqual({ value: 'ஒரு அம்மா இங்கே', caret: 9 });
  });

  it('backspace takes back one roman letter', () => {
    expect(tanglish('ka\b').value).toBe('க்');
    expect(tanglish('ka\b\bma').value).toBe('ம');
  });

  it('replaces a selection', () => {
    expect(applyTanglish('தமிழ்', 'a', 1, null).value).toBe('அ');
  });

  it('leaves pasted punctuation and digits alone', () => {
    expect(applyTanglish('', '12, ok', 6, null).value).toBe('12, ok');
  });
});

describe('suggestions', () => {
  const words = [
    { tamil: 'தமிழ்', freq: 9 },
    { tamil: 'தமிழ்', freq: 9 },
    { tamil: 'தமிழன்', freq: 5 },
  ];

  it('offers each word once, and matches a pending mei', () => {
    expect(suggest('தம்', 3, words)).toEqual(['தமிழ்', 'தமிழன்']);
  });

  it('replaces the word before the caret', () => {
    expect(acceptSuggestion('நல்ல தமி', 8, 'தமிழ்').value).toBe('நல்ல தமிழ்');
  });
});
