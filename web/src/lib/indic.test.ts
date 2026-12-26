import { describe, expect, it } from 'vitest';
import {
  countGraphemes,
  detectLanguage,
  romanizeScript,
  scriptStats,
  tokenizeWords,
  truncateGraphemes,
  type IndicLang,
} from './indic';
import { romanizeText } from './examine';

describe('detectLanguage', () => {
  it('recognises all six supported scripts', () => {
    const samples: [string, IndicLang][] = [
      ['வணக்கம்', 'ta'],
      ['नमस्ते', 'hi'],
      ['నమస్కారం', 'te'],
      ['നമസ്കാരം', 'ml'],
      ['ನಮಸ್ಕಾರ', 'kn'],
      ['নমস্কার', 'bn'],
    ];
    for (const [text, lang] of samples) {
      const result = detectLanguage(text);
      expect(result.language).toBe(lang);
      expect(result.confidence).toBe(1);
    }
  });

  it('reports mixed Latin and unknown text without inventing a language', () => {
    const mixed = detectLanguage('வணக்கம் hello');
    expect(mixed.language).toBe('ta');
    expect(mixed.mixedLatin).toBe(true);
    expect(mixed.latinChars).toBe(5);
    const latin = detectLanguage('hello');
    expect(latin.language).toBeNull();
    expect(latin.confidence).toBe(0);
  });

  it('picks the dominant script in mixed-script text', () => {
    const result = detectLanguage('வணக்கம் வணக்கம் नमस्ते');
    expect(result.language).toBe('ta');
    expect(result.confidence).toBeGreaterThan(0.5);
    expect(result.counts.hi).toBeGreaterThan(0);
  });
});

describe('romanizeScript', () => {
  it('reads Tamil with inherent vowels and pulli', () => {
    expect(romanizeScript('வணக்கம்', 'ta')).toBe('vanakkam');
    expect(romanizeScript('நன்றி', 'ta')).toBe('nandri');
    expect(romanizeScript('தமிழ்', 'ta')).toBe('thamizh');
    expect(romanizeScript('கதை', 'ta')).toBe('kathai');
    expect(romanizeScript('அம்மா', 'ta')).toBe('ammaa');
  });

  it('reads Hindi and drops the word-final inherent vowel', () => {
    expect(romanizeScript('नमस्ते', 'hi')).toBe('namaste');
    expect(romanizeScript('धन्यवाद', 'hi')).toBe('dhanyavaad');
    expect(romanizeScript('घर', 'hi')).toBe('ghar');
    expect(romanizeScript('किताब', 'hi')).toBe('kitaab');
    expect(romanizeScript('हिंदी', 'hi')).toBe('hindee');
  });

  it('reads Telugu, Malayalam, Kannada and Bengali', () => {
    expect(romanizeScript('నమస్కారం', 'te')).toBe('namaskaaram');
    expect(romanizeScript('నీళ్ళు', 'te')).toBe('neellu');
    expect(romanizeScript('ధన్యవాదాలు', 'te')).toBe('dhanyavaadaalu');
    expect(romanizeScript('നമസ്കാരം', 'ml')).toBe('namaskaaram');
    expect(romanizeScript('അച്ഛൻ', 'ml')).toBe('achchan');
    expect(romanizeScript('വീട്', 'ml')).toBe('veet');
    expect(romanizeScript('ಕಥ', 'kn')).toBe('katha');
    expect(romanizeScript('ನಮಸ್ಕಾರ', 'kn')).toBe('namaskaara');
    expect(romanizeScript('ಧನ್ಯವಾದ', 'kn')).toBe('dhanyavaada');
    expect(romanizeScript('নমস্কার', 'bn')).toBe('nomoskaar');
    expect(romanizeScript('বন্ধু', 'bn')).toBe('bondhu');
    expect(romanizeScript('জল', 'bn')).toBe('jol');
  });

  it('keeps punctuation, digits and Latin text readable', () => {
    expect(romanizeScript('வணக்கம்!', 'ta')).toBe('vanakkam!');
    expect(romanizeScript('நாள் 2', 'ta')).toBe('naal 2');
    expect(romanizeScript('किताब?', 'hi')).toBe('kitaab?');
  });
});

describe('romanizeText', () => {
  it('uses curated common-word spellings and detects the script per word', () => {
    expect(romanizeText('வணக்கம் நண்பன்')).toBe('vanakkam nanban');
    expect(romanizeText('தமிழ்')).toBe('tamizh');
    expect(romanizeText('नमस्ते')).toBe('namaste');
    expect(romanizeText('வணக்கம் hello')).toBe('vanakkam hello');
  });
});

describe('grapheme-safe helpers', () => {
  it('keeps combining marks with their word tokens', () => {
    const tokens = tokenizeWords('வணக்கம், நன்றி!');
    expect(tokens.map((t) => t.text)).toEqual(['வணக்கம்', 'நன்றி']);
    expect(tokens.every((t) => t.script === 'ta')).toBe(true);
  });

  it('counts and truncates without splitting a cluster', () => {
    expect(countGraphemes('வணக்கம்')).toBeGreaterThanOrEqual(4);
    const cut = truncateGraphemes('வணக்கம்', 3);
    expect(cut.endsWith('…')).toBe(true);
    expect(cut.slice(0, -1).length).toBeGreaterThan(0);
    expect(/[\u0B83-\u0BB9]$/.test(cut.slice(0, -1))).toBe(false);
  });

  it('collects descriptive script stats', () => {
    const stats = scriptStats('வணக்கம்', 'ta');
    expect(stats.scriptChars).toBeGreaterThan(0);
    expect(stats.viramas).toBe(2);
    const withSign = scriptStats('அம்மா', 'ta');
    expect(withSign.independentVowels).toBe(1);
    expect(withSign.vowelSigns).toBe(1);
  });
});
