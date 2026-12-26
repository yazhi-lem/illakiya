import { describe, expect, it } from 'vitest';
import {
  THAMIZHA_CORPUS_SUMMARY,
  clampFontSpec,
  describeFontOffline,
  sanitizeGeneratedName,
} from './font-spec';

describe('font-spec (Cycle 1 & 2 contract)', () => {
  it('tracks the pinned thamizha/tamil-fonts license split accurately', () => {
    expect(THAMIZHA_CORPUS_SUMMARY.oflCount + THAMIZHA_CORPUS_SUMMARY.gplCount).toBe(THAMIZHA_CORPUS_SUMMARY.totalTtf);
  });

  it('strips OFL Reserved Font Names and namespaces under Yazhi', () => {
    expect(sanitizeGeneratedName('Catamaran Bold')).toBe('Yazhi Bold');
    expect(sanitizeGeneratedName('Meera')).toBe('Yazhi Tamil Custom');
    expect(sanitizeGeneratedName('Yazhi Kalvettu')).toBe('Yazhi Kalvettu');
  });

  it('clamps extreme numeric inputs to Tamil-safe bounds', () => {
    const spec = clampFontSpec({ weight: 9999, widthScale: 5, slantDeg: -99, cornerRadius: 100 });
    expect(spec.weight).toBe(900);
    expect(spec.widthScale).toBe(1.35);
    expect(spec.slantDeg).toBe(-14);
    expect(spec.cornerRadius).toBe(40);
  });

  it('maps Tamil and English descriptions offline to distinct OFL specs', () => {
    const stone = describeFontOffline('கல்வெட்டு பாணி தடித்த எழுத்து');
    const kids = describeFontOffline('Rounded playful Tamil for storybooks');
    expect(stone.baseMasterId).toBe('post-no-bills-jaffna');
    expect(kids.baseMasterId).toBe('yaldevi-jaffna');
    expect(kids.cornerRadius).toBeGreaterThan(stone.cornerRadius);
  });
});
