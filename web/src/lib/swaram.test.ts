import { describe, expect, it } from 'vitest';
import { analyzeWord, segmentAksharas } from './swaram';

describe('swaram (adhan Layer A akshara + morphology port)', () => {
  it('segments Tamil text losslessly with exact NFC round-trip', () => {
    const sample = 'படித்துக்கொண்டிருந்தேன்';
    const units = segmentAksharas(sample);
    expect(units.map((u) => u.glyph).join('')).toBe(sample.normalize('NFC'));
    expect(units[0].glyph).toBe('ப');
    expect(units[0].parts).toEqual(['ப்', 'அ']);
    expect(units[1].glyph).toBe('டி');
    expect(units[1].parts).toEqual(['ட்', 'இ']);
    expect(units[2].glyph).toBe('த்');
    expect(units[2].cls).toBe('mei');
  });

  it('classifies Grantha, uyir, aytham, and numerals', () => {
    expect(segmentAksharas('அ')[0].cls).toBe('uyir');
    expect(segmentAksharas('ஃ')[0].cls).toBe('aytham');
    expect(segmentAksharas('ஸ')[0].cls).toBe('grantha');
    expect(segmentAksharas('௧')[0].cls).toBe('numeral');
  });

  it('peels longest canonical inflectional suffix like adhan morphology.py', () => {
    const plural = analyzeWord('மரங்களில்');
    expect(plural.stem).toBe('மரங்');
    expect(plural.suffix).toBe('களில்');
    expect(plural.suffixRole).toContain('Plural');

    const dative = analyzeWord('தமிழுக்கு');
    expect(dative.stem).toBe('தமிழு');
    expect(dative.suffix).toBe('க்கு');
  });
});
