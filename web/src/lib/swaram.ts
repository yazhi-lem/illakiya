/**
 * Offline Tamil grapheme (akshara), Swaram syllable & morphological breakdown.
 * Rules mirror `adhan_slm.tokenizer.swaram_tokenizer` and
 * `adhan_slm.tokenizer.morphology` (Tholkappiyam letter classes & suffixes).
 */

export type AksharaClass = 'uyir' | 'mei' | 'uyirmei' | 'grantha' | 'aytham' | 'numeral' | 'other';

export interface AksharaUnit {
  glyph: string;
  cls: AksharaClass;
  labelTa: string;
  parts: string[];
  codePoints: string;
}

export interface MorphemeAnalysis {
  word: string;
  stem: string;
  suffix: string;
  suffixRole: string;
  aksharas: AksharaUnit[];
  finalClass: AksharaClass;
  sandhiHint: string;
}

const UYIR = new Set(['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'எ', 'ஏ', 'ஐ', 'ஒ', 'ஓ', 'ஔ']);
const TAMIL_CONSONANTS = new Set(['க', 'ங', 'ச', 'ஞ', 'ட', 'ண', 'த', 'ந', 'ப', 'ம', 'ய', 'ர', 'ல', 'வ', 'ழ', 'ள', 'ற', 'ன']);
const GRANTHA_CONSONANTS = new Set(['ஜ', 'ஶ', 'ஷ', 'ஸ', 'ஹ']);
const ALL_CONSONANTS = new Set([...TAMIL_CONSONANTS, ...GRANTHA_CONSONANTS]);
const VOWEL_SIGNS: Record<string, string> = {
  'ா': 'ஆ',
  'ி': 'இ',
  'ீ': 'ஈ',
  'ு': 'உ',
  'ூ': 'ஊ',
  'ெ': 'எ',
  'ே': 'ஏ',
  'ை': 'ஐ',
  'ொ': 'ஒ',
  'ோ': 'ஓ',
  'ௌ': 'ஔ',
};
const PULLI = '்';
const AYTHAM = 'ஃ';
const TAMIL_NUMERALS = new Set(['௦', '௧', '௨', '௩', '௪', '௫', '௬', '௭', '௮', '௯']);
const FRONT_VOWELS = new Set(['ி', 'ீ', 'ை', 'இ', 'ஈ', 'ஐ']);

// Canonical longest-first suffix table mirrored from adhan_slm/tokenizer/morphology.py
const SUFFIX_RULES: Array<[string, string]> = [
  ['களிலிருந்து', 'Plural + Ablative (from …s)'],
  ['களுக்கு', 'Plural + Dative (to/for …s)'],
  ['களில்', 'Plural + Locative (in …s)'],
  ['களின்', 'Plural + Genitive (of …s)'],
  ['களால்', 'Plural + Instrumental (by …s)'],
  ['களை', 'Plural + Accusative (…s obj)'],
  ['கள்', 'Plural marker'],
  ['ிலிருந்து', 'Ablative (from)'],
  ['இலிருந்து', 'Ablative (from)'],
  ['இருந்து', 'Ablative (from)'],
  ['க்காக', 'Purposive (for the sake of)'],
  ['த்தில்', 'Locative allomorph (in)'],
  ['உடைய', 'Genitive (belonging to)'],
  ['உக்கு', 'Dative (to/for)'],
  ['க்கு', 'Dative (to/for)'],
  ['கொண்டு', 'Converb (with / using)'],
  ['ஆவது', 'Ordinal / indefinite particle'],
  ['உடன்', 'Sociative (with)'],
  ['ஓடு', 'Sociative (along with)'],
  ['ஆக', 'Adverbial / transformative (as)'],
  ['இல்', 'Locative (in/at)'],
  ['ில்', 'Locative (in/at)'],
  ['இன்', 'Genitive / oblique (of)'],
  ['ின்', 'Genitive / oblique (of)'],
  ['ஆல்', 'Instrumental (by/with)'],
  ['ால்', 'Instrumental (by/with)'],
  ['உம்', 'Inclusive / conjunctive (also/and)'],
  ['ஐ', 'Accusative (object)'],
  ['ை', 'Accusative / oblique'],
  ['ஏ', 'Emphatic clitic'],
].sort((a, b) => b[0].length - a[0].length) as Array<[string, string]>;

const CLASS_LABEL_TA: Record<AksharaClass, string> = {
  uyir: 'உயிர் (uyir)',
  mei: 'மெய் (mei)',
  uyirmei: 'உயிர்மெய் (uyirmei)',
  grantha: 'கிரந்தம் (grantha)',
  aytham: 'ஆய்தம் (āytam)',
  numeral: 'எண் (numeral)',
  other: 'பிற (other)',
};

function formatCodePoints(glyph: string): string {
  return Array.from(glyph)
    .map((ch) => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ');
}

function classifyCluster(glyph: string): { cls: AksharaClass; parts: string[] } {
  if (UYIR.has(glyph)) return { cls: 'uyir', parts: [glyph] };
  if (glyph === AYTHAM) return { cls: 'aytham', parts: [glyph] };
  if (TAMIL_NUMERALS.has(glyph)) return { cls: 'numeral', parts: [glyph] };

  const chars = Array.from(glyph);
  const base = chars[0];
  const mark = chars[1];
  if (ALL_CONSONANTS.has(base)) {
    const isGrantha = GRANTHA_CONSONANTS.has(base);
    if (!mark) {
      return {
        cls: isGrantha ? 'grantha' : 'uyirmei',
        parts: [`${base}${PULLI}`, 'அ'],
      };
    }
    if (mark === PULLI) {
      return { cls: isGrantha ? 'grantha' : 'mei', parts: [glyph] };
    }
    if (mark in VOWEL_SIGNS) {
      return {
        cls: isGrantha ? 'grantha' : 'uyirmei',
        parts: [`${base}${PULLI}`, VOWEL_SIGNS[mark]],
      };
    }
  }
  return { cls: 'other', parts: [glyph] };
}

/**
 * Layer A lossless Tamil akshara / grapheme segmentation.
 * Guarantees `segmentAksharas(text).join('') === text.normalize('NFC')`.
 */
export function segmentAksharas(text: string): AksharaUnit[] {
  const nfc = text.normalize('NFC');
  const chars = Array.from(nfc);
  const clusters: string[] = [];

  for (const ch of chars) {
    if ((ch === PULLI || ch in VOWEL_SIGNS) && clusters.length > 0) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }

  return clusters.map((glyph) => {
    const { cls, parts } = classifyCluster(glyph);
    return {
      glyph,
      cls,
      labelTa: CLASS_LABEL_TA[cls],
      parts,
      codePoints: formatCodePoints(glyph),
    };
  });
}

function sandhiHintFor(aksharas: AksharaUnit[]): string {
  const nonSpace = aksharas.filter((a) => a.glyph.trim().length > 0);
  const last = nonSpace[nonSpace.length - 1];
  if (!last) return '';
  if (last.cls === 'uyir') return 'உயிரீறு (vowel-final): takes ய் glide after front vowels, வ் after back vowels.';
  if (last.cls === 'mei') return 'மெய்யீறு (consonant-final): eligible for உடம்படுமெய் / sandhi assimilation.';
  if (last.cls === 'aytham') return 'ஆய்தம் (āytam): special classical morphophonemic marker.';
  const lastChar = Array.from(last.glyph).pop() ?? '';
  if (FRONT_VOWELS.has(lastChar) || last.parts.some((p) => FRONT_VOWELS.has(p))) {
    return 'முன் உயிரீறு (front-vowel ending): prefers ய் glide before following vowel.';
  }
  if (last.cls === 'uyirmei') {
    return 'உயிர்மெய்யீறு (uyirmei-final): check வல்லினம் மிகுதல் before க, ச, த, ப.';
  }
  return '';
}

export function analyzeWord(word: string): MorphemeAnalysis {
  const nfc = word.normalize('NFC').trim();
  let stem = nfc;
  let suffix = '';
  let suffixRole = '';

  for (const [candidate, role] of SUFFIX_RULES) {
    if (nfc.endsWith(candidate) && Array.from(nfc).length > Array.from(candidate).length) {
      stem = nfc.slice(0, -candidate.length);
      suffix = candidate;
      suffixRole = role;
      break;
    }
  }

  const aksharas = segmentAksharas(nfc);
  const last = aksharas[aksharas.length - 1];
  return {
    word: nfc,
    stem,
    suffix,
    suffixRole,
    aksharas,
    finalClass: last?.cls ?? 'other',
    sandhiHint: sandhiHintFor(aksharas),
  };
}

export function analyzeText(text: string): MorphemeAnalysis[] {
  const tokens = text
    .normalize('NFC')
    .split(/[\s,.;:!?()[\]{}"'“”‘’]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  return tokens.slice(0, 12).map(analyzeWord);
}
