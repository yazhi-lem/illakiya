import { describe, expect, it } from 'vitest';
import { ANALOGY_DISCLAIMER, buildLearnerReading, examineText } from './examine';

describe('buildLearnerReading', () => {
  it('transcribes a common Tamil word into English writing with a tagline', () => {
    const reading = buildLearnerReading('வணக்கம்', 'auto');
    expect(reading.language).toBe('ta');
    expect(reading.hasIndicScript).toBe(true);
    expect(reading.roman).toBe('vanakkam');
    expect(reading.taglineSource).toBe('glossary');
    expect(reading.tagline).toContain('vanakkam');
    expect(reading.words[0]).toMatchObject({
      text: 'வணக்கம்',
      reading: 'vanakkam',
      known: true,
      meaning: 'hello / greetings',
    });
    expect(reading.scriptTips.length).toBeGreaterThan(0);
  });

  it('auto-detects other languages', () => {
    expect(buildLearnerReading('नमस्ते').language).toBe('hi');
    expect(buildLearnerReading('नमस्ते').roman).toBe('namaste');
    expect(buildLearnerReading('నమస్కారం').language).toBe('te');
    expect(buildLearnerReading('നമസ്കാരം').language).toBe('ml');
    expect(buildLearnerReading('ನಮಸ್ಕಾರ').language).toBe('kn');
    expect(buildLearnerReading('নমস্কার').language).toBe('bn');
  });

  it('flags a requested language that differs from the pasted script', () => {
    const reading = buildLearnerReading('नमस्ते', 'ta');
    expect(reading.language).toBe('hi');
    expect(reading.mismatch).toBe(true);
    expect(reading.roman).toBe('namaste');
  });

  it('composes a sound-it-out tagline for unknown words', () => {
    const reading = buildLearnerReading('கமலா', 'ta');
    expect(reading.taglineSource).toBe('composed');
    expect(reading.tagline).toContain('Sound it out in Tamil');
    expect(reading.words[0].known).toBe(false);
  });

  it('handles Latin-only input without pretending to transliterate it', () => {
    const reading = buildLearnerReading('hello', 'auto');
    expect(reading.hasIndicScript).toBe(false);
    expect(reading.roman).toBe('hello');
    expect(reading.tagline).toContain('Already in English letters');
  });
});

describe('examineText', () => {
  it('returns null for blank input', () => {
    expect(examineText('   ')).toBeNull();
  });

  it('examines pasted Tamil: language, reading, words, notes and analogies', () => {
    const exam = examineText('வணக்கம் நண்பன்!');
    expect(exam).not.toBeNull();
    if (!exam) return;
    expect(exam.language).toBe('ta');
    expect(exam.languageMeta?.englishName).toBe('Tamil');
    expect(exam.roman).toContain('vanakkam');
    expect(exam.roman).toContain('nanban');
    expect(exam.uniqueWordCount).toBe(2);
    expect(exam.wordCount).toBe(2);
    expect(exam.keyTerms.map((w) => w.reading)).toEqual(expect.arrayContaining(['vanakkam', 'nanban']));
    expect(exam.notes.some((n) => n.text.includes('Detected Tamil'))).toBe(true);
    expect(exam.notes.some((n) => n.text.includes('descriptive hints'))).toBe(true);
    expect(exam.analogies.length).toBeGreaterThan(0);
    expect(exam.analogies.every((a) => a.disclaimer === ANALOGY_DISCLAIMER)).toBe(true);
    expect(exam.analogies.every((a) => !/https?:\/\//.test(a.text))).toBe(true);
    expect(exam.analogies.some((a) => a.kind === 'memory-hook')).toBe(true);
  });

  it('detects language for other scripts and reports mixed Latin', () => {
    const hindi = examineText('नमस्ते दोस्त');
    expect(hindi?.language).toBe('hi');
    expect(hindi?.roman).toContain('namaste');
    expect(hindi?.keyTerms.length).toBeGreaterThan(0);

    const mixed = examineText('வணக்கம் hello');
    expect(mixed?.mixedLatin).toBe(true);
    expect(mixed?.notes.some((n) => n.text.includes('mixes'))).toBe(true);
  });

  it('suggests related words or sound neighbours for unknown words', () => {
    const exam = examineText('கமலா');
    expect(exam?.language).toBe('ta');
    expect(exam?.keyTerms.length).toBe(0);
    expect(exam?.analogies.length).toBeGreaterThan(0);
    expect(exam?.notes.some((n) => n.text.includes('unknown words are still read by table'))).toBe(true);
  });
});
