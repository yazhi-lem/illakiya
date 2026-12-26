/**
 * Offline Indic-script toolkit for Illakiya's Tamil-first control plane.
 *
 * Everything here is deterministic and dependency-free:
 *   - language detection from Unicode script blocks
 *   - readable English-writing romanisation tables for six Indic scripts
 *   - grapheme-safe tokenisation (combining marks stay with their letter)
 *
 * The romanisation is an English-reading aid, not a scholarly ISO scheme:
 * long a/i/u are written aa/ee/oo, long and short e/o share e/o, and common
 * words use curated spellings from `indic-glossary.ts` when available.
 */

export const INDIC_LANGS = ['ta', 'hi', 'te', 'ml', 'kn', 'bn'] as const;
export type IndicLang = (typeof INDIC_LANGS)[number];
export type LanguageChoice = IndicLang | 'auto';

export type LanguageMeta = {
  code: IndicLang;
  nativeName: string;
  englishName: string;
  bcp47: string;
  sample: string;
  sampleReading: string;
  /** One-line English description shown in the learner picker. */
  blurb: string;
};

export const LANGUAGE_META: Record<IndicLang, LanguageMeta> = {
  ta: {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    bcp47: 'ta-IN',
    sample: 'வணக்கம் நண்பன்',
    sampleReading: 'vanakkam nanban',
    blurb: 'Tamil script · read aloud in English letters',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    bcp47: 'hi-IN',
    sample: 'नमस्ते दोस्त',
    sampleReading: 'namaste dost',
    blurb: 'Devanagari script · read aloud in English letters',
  },
  te: {
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    bcp47: 'te-IN',
    sample: 'నమస్కారం స్నేహితుడు',
    sampleReading: 'namaskaram snehitudu',
    blurb: 'Telugu script · read aloud in English letters',
  },
  ml: {
    code: 'ml',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    bcp47: 'ml-IN',
    sample: 'നമസ്കാരം സുഹൃത്ത്',
    sampleReading: 'namaskaram suhurthu',
    blurb: 'Malayalam script · read aloud in English letters',
  },
  kn: {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    bcp47: 'kn-IN',
    sample: 'ನಮಸ್ಕಾರ ಸ್ನೇಹಿತ',
    sampleReading: 'namaskara snehita',
    blurb: 'Kannada script · read aloud in English letters',
  },
  bn: {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bengali',
    bcp47: 'bn-IN',
    sample: 'নমস্কার বন্ধু',
    sampleReading: 'nomoskaar bondhu',
    blurb: 'Bengali script · read aloud in English letters',
  },
};

export const LANGUAGE_ORDER: IndicLang[] = [...INDIC_LANGS];

/** Unicode script blocks, inclusive. */
const SCRIPT_RANGES: Record<IndicLang, readonly [number, number]> = {
  ta: [0x0b80, 0x0bff],
  hi: [0x0900, 0x097f],
  te: [0x0c00, 0x0c7f],
  kn: [0x0c80, 0x0cff],
  ml: [0x0d00, 0x0d7f],
  bn: [0x0980, 0x09ff],
};

function scriptOfCodePoint(cp: number): IndicLang | null {
  for (const lang of INDIC_LANGS) {
    const [start, end] = SCRIPT_RANGES[lang];
    if (cp >= start && cp <= end) return lang;
  }
  return null;
}

const LATIN_RE = /[A-Za-z]/;

export type LanguageDetection = {
  language: IndicLang | null;
  /** Share of script letters belonging to the dominant script, 0–1. */
  confidence: number;
  counts: Record<IndicLang, number>;
  scriptChars: number;
  latinChars: number;
  mixedLatin: boolean;
};

const emptyCounts = (): Record<IndicLang, number> => ({ ta: 0, hi: 0, te: 0, ml: 0, kn: 0, bn: 0 });

/** Detect the dominant Indic script in `text`. */
export function detectLanguage(text: string): LanguageDetection {
  const counts = emptyCounts();
  let scriptChars = 0;
  let latinChars = 0;
  for (const ch of text.normalize('NFC')) {
    const cp = ch.codePointAt(0) ?? 0;
    const script = scriptOfCodePoint(cp);
    if (script) {
      counts[script] += 1;
      scriptChars += 1;
    } else if (LATIN_RE.test(ch)) {
      latinChars += 1;
    }
  }
  let language: IndicLang | null = null;
  let best = 0;
  for (const lang of INDIC_LANGS) {
    if (counts[lang] > best) {
      best = counts[lang];
      language = lang;
    }
  }
  return {
    language,
    confidence: language && scriptChars > 0 ? best / scriptChars : 0,
    counts,
    scriptChars,
    latinChars,
    mixedLatin: scriptChars > 0 && latinChars > 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Romanisation tables                                                        */
/* -------------------------------------------------------------------------- */

type Pair = readonly [string, string];

type TableSpec = {
  vowels: readonly Pair[];
  signs: readonly Pair[];
  consonants: readonly Pair[];
  virama: string;
  marks: readonly Pair[];
  digits?: string;
  /** Vowel attached to a bare consonant (e.g. 'a', or 'o' in Bengali). */
  inherent: string;
  /** Hindi/Bengali drop a word-final inherent vowel (ghar, jol). */
  dropFinal?: boolean;
  /** Consonants that never take a vowel (Malayalam chillus, Bengali ৎ). */
  noVowel?: readonly Pair[];
  ignored?: string;
};

type ScriptTable = {
  vowels: Map<string, string>;
  signs: Map<string, string>;
  consonants: Map<string, string>;
  noVowel: Map<string, string>;
  marks: Map<string, string>;
  digits: Map<string, string>;
  virama: string;
  inherent: string;
  dropFinal: boolean;
  ignored: Set<string>;
};

const toMap = (pairs: readonly Pair[]) => new Map(pairs);

function makeTable(spec: TableSpec): ScriptTable {
  return {
    vowels: toMap(spec.vowels),
    signs: toMap(spec.signs),
    consonants: toMap(spec.consonants),
    noVowel: toMap(spec.noVowel ?? []),
    marks: toMap(spec.marks),
    digits: new Map(Array.from(spec.digits ?? '').map((ch, i) => [ch, String(i)])),
    virama: spec.virama,
    inherent: spec.inherent,
    dropFinal: Boolean(spec.dropFinal),
    ignored: new Set(Array.from(spec.ignored ?? '')),
  };
}

const TAMIL = makeTable({
  vowels: [
    ['அ', 'a'],
    ['ஆ', 'aa'],
    ['இ', 'i'],
    ['ஈ', 'ee'],
    ['உ', 'u'],
    ['ஊ', 'oo'],
    ['எ', 'e'],
    ['ஏ', 'e'],
    ['ஐ', 'ai'],
    ['ஒ', 'o'],
    ['ஓ', 'o'],
    ['ஔ', 'au'],
    ['ௐ', 'om'],
  ],
  signs: [
    ['ா', 'aa'],
    ['ி', 'i'],
    ['ீ', 'ee'],
    ['ு', 'u'],
    ['ூ', 'oo'],
    ['ெ', 'e'],
    ['ே', 'e'],
    ['ை', 'ai'],
    ['ொ', 'o'],
    ['ோ', 'o'],
    ['ௌ', 'au'],
  ],
  consonants: [
    ['க', 'k'],
    ['ங', 'ng'],
    ['ச', 'ch'],
    ['ஜ', 'j'],
    ['ஞ', 'ny'],
    ['ட', 't'],
    ['ண', 'n'],
    ['த', 'th'],
    ['ந', 'n'],
    ['ன', 'n'],
    ['ப', 'p'],
    ['ம', 'm'],
    ['ய', 'y'],
    ['ர', 'r'],
    ['ற', 'r'],
    ['ல', 'l'],
    ['ள', 'l'],
    ['ழ', 'zh'],
    ['வ', 'v'],
    ['ஶ', 'sh'],
    ['ஷ', 'sh'],
    ['ஸ', 's'],
    ['ஹ', 'h'],
  ],
  virama: '்',
  marks: [
    ['ஂ', 'm'],
    ['ஃ', 'h'],
  ],
  digits: '௦௧௨௩௪௫௬௭௮௯',
  inherent: 'a',
  ignored: '\u200c\u200d',
});

const HINDI = makeTable({
  vowels: [
    ['अ', 'a'],
    ['आ', 'aa'],
    ['इ', 'i'],
    ['ई', 'ee'],
    ['उ', 'u'],
    ['ऊ', 'oo'],
    ['ऋ', 'ri'],
    ['ऌ', 'li'],
    ['ॠ', 'ree'],
    ['ॡ', 'lee'],
    ['ऍ', 'e'],
    ['ऎ', 'e'],
    ['ए', 'e'],
    ['ऐ', 'ai'],
    ['ऑ', 'o'],
    ['ऒ', 'o'],
    ['ओ', 'o'],
    ['औ', 'au'],
    ['ॐ', 'om'],
  ],
  signs: [
    ['ा', 'aa'],
    ['ि', 'i'],
    ['ी', 'ee'],
    ['ु', 'u'],
    ['ू', 'oo'],
    ['ृ', 'ri'],
    ['ॄ', 'ree'],
    ['ॅ', 'e'],
    ['ॆ', 'e'],
    ['े', 'e'],
    ['ै', 'ai'],
    ['ॉ', 'o'],
    ['ॊ', 'o'],
    ['ो', 'o'],
    ['ौ', 'au'],
    ['ॢ', 'li'],
    ['ॣ', 'lee'],
  ],
  consonants: [
    ['क', 'k'],
    ['ख', 'kh'],
    ['ग', 'g'],
    ['घ', 'gh'],
    ['ङ', 'ng'],
    ['च', 'ch'],
    ['छ', 'chh'],
    ['ज', 'j'],
    ['झ', 'jh'],
    ['ञ', 'ny'],
    ['ट', 't'],
    ['ठ', 'th'],
    ['ड', 'd'],
    ['ढ', 'dh'],
    ['ण', 'n'],
    ['त', 't'],
    ['थ', 'th'],
    ['द', 'd'],
    ['ध', 'dh'],
    ['न', 'n'],
    ['ऩ', 'n'],
    ['प', 'p'],
    ['फ', 'ph'],
    ['ब', 'b'],
    ['भ', 'bh'],
    ['म', 'm'],
    ['य', 'y'],
    ['र', 'r'],
    ['ऱ', 'r'],
    ['ल', 'l'],
    ['ळ', 'l'],
    ['ऴ', 'zh'],
    ['व', 'v'],
    ['श', 'sh'],
    ['ष', 'sh'],
    ['स', 's'],
    ['ह', 'h'],
    ['क़', 'k'],
    ['ख़', 'kh'],
    ['ग़', 'g'],
    ['ज़', 'z'],
    ['ड़', 'r'],
    ['ढ़', 'rh'],
    ['फ़', 'f'],
    ['य़', 'y'],
  ],
  virama: '्',
  marks: [
    ['ँ', 'n'],
    ['ं', 'n'],
    ['ः', 'h'],
    ['ऽ', ''],
    ['़', ''],
  ],
  digits: '०१२३४५६७८९',
  inherent: 'a',
  dropFinal: true,
  ignored: '\u200c\u200d',
});

const TELUGU = makeTable({
  vowels: [
    ['అ', 'a'],
    ['ఆ', 'aa'],
    ['ఇ', 'i'],
    ['ఈ', 'ee'],
    ['ఉ', 'u'],
    ['ఊ', 'oo'],
    ['ఋ', 'ri'],
    ['ఌ', 'li'],
    ['ౠ', 'ree'],
    ['ౡ', 'lee'],
    ['ఎ', 'e'],
    ['ఏ', 'e'],
    ['ఐ', 'ai'],
    ['ఒ', 'o'],
    ['ఓ', 'o'],
    ['ఔ', 'au'],
  ],
  signs: [
    ['ా', 'aa'],
    ['ి', 'i'],
    ['ీ', 'ee'],
    ['ు', 'u'],
    ['ూ', 'oo'],
    ['ృ', 'ri'],
    ['ౄ', 'ree'],
    ['ె', 'e'],
    ['ే', 'e'],
    ['ై', 'ai'],
    ['ొ', 'o'],
    ['ో', 'o'],
    ['ౌ', 'au'],
    ['ౢ', 'li'],
    ['ౣ', 'lee'],
  ],
  consonants: [
    ['క', 'k'],
    ['ఖ', 'kh'],
    ['గ', 'g'],
    ['ఘ', 'gh'],
    ['ఙ', 'ng'],
    ['చ', 'ch'],
    ['ఛ', 'chh'],
    ['జ', 'j'],
    ['ఝ', 'jh'],
    ['ఞ', 'ny'],
    ['ట', 't'],
    ['ఠ', 'th'],
    ['డ', 'd'],
    ['ఢ', 'dh'],
    ['ణ', 'n'],
    ['త', 't'],
    ['థ', 'th'],
    ['ద', 'd'],
    ['ధ', 'dh'],
    ['న', 'n'],
    ['ప', 'p'],
    ['ఫ', 'ph'],
    ['బ', 'b'],
    ['భ', 'bh'],
    ['మ', 'm'],
    ['య', 'y'],
    ['ర', 'r'],
    ['ఱ', 'r'],
    ['ల', 'l'],
    ['ళ', 'l'],
    ['ఴ', 'zh'],
    ['వ', 'v'],
    ['శ', 'sh'],
    ['ష', 'sh'],
    ['స', 's'],
    ['హ', 'h'],
    ['ౘ', 'ts'],
    ['ౙ', 'dz'],
    ['ౝ', 'n'],
  ],
  virama: '్',
  marks: [
    ['ఁ', 'n'],
    ['ం', 'm'],
    ['ః', 'h'],
    ['ఽ', ''],
    ['఼', ''],
  ],
  digits: '౦౧౨౩౪౫౬౭౮౯',
  inherent: 'a',
  ignored: '\u200c\u200d',
});

const KANNADA = makeTable({
  vowels: [
    ['ಅ', 'a'],
    ['ಆ', 'aa'],
    ['ಇ', 'i'],
    ['ಈ', 'ee'],
    ['ಉ', 'u'],
    ['ಊ', 'oo'],
    ['ಋ', 'ri'],
    ['ಌ', 'li'],
    ['ೠ', 'ree'],
    ['ೡ', 'lee'],
    ['ಎ', 'e'],
    ['ಏ', 'e'],
    ['ಐ', 'ai'],
    ['ಒ', 'o'],
    ['ಓ', 'o'],
    ['ಔ', 'au'],
  ],
  signs: [
    ['ಾ', 'aa'],
    ['ಿ', 'i'],
    ['ೀ', 'ee'],
    ['ು', 'u'],
    ['ೂ', 'oo'],
    ['ೃ', 'ri'],
    ['ೄ', 'ree'],
    ['ೆ', 'e'],
    ['ೇ', 'e'],
    ['ೈ', 'ai'],
    ['ೊ', 'o'],
    ['ೋ', 'o'],
    ['ೌ', 'au'],
    ['ೢ', 'li'],
    ['ೣ', 'lee'],
  ],
  consonants: [
    ['ಕ', 'k'],
    ['ಖ', 'kh'],
    ['ಗ', 'g'],
    ['ಘ', 'gh'],
    ['ಙ', 'ng'],
    ['ಚ', 'ch'],
    ['ಛ', 'chh'],
    ['ಜ', 'j'],
    ['ಝ', 'jh'],
    ['ಞ', 'ny'],
    ['ಟ', 't'],
    ['ಠ', 'th'],
    ['ಡ', 'd'],
    ['ಢ', 'dh'],
    ['ಣ', 'n'],
    ['ತ', 't'],
    ['ಥ', 'th'],
    ['ದ', 'd'],
    ['ಧ', 'dh'],
    ['ನ', 'n'],
    ['ಪ', 'p'],
    ['ಫ', 'ph'],
    ['ಬ', 'b'],
    ['ಭ', 'bh'],
    ['ಮ', 'm'],
    ['ಯ', 'y'],
    ['ರ', 'r'],
    ['ಱ', 'r'],
    ['ಲ', 'l'],
    ['ಳ', 'l'],
    ['ೞ', 'zh'],
    ['ವ', 'v'],
    ['ಶ', 'sh'],
    ['ಷ', 'sh'],
    ['ಸ', 's'],
    ['ಹ', 'h'],
    ['ೝ', 'n'],
  ],
  virama: '್',
  marks: [
    ['ಁ', 'n'],
    ['ಂ', 'm'],
    ['ಃ', 'h'],
    ['ಽ', ''],
    ['಼', ''],
  ],
  digits: '೦೧೨೩೪೫೬೭೮೯',
  inherent: 'a',
  ignored: '\u200c\u200d',
});

const MALAYALAM = makeTable({
  vowels: [
    ['അ', 'a'],
    ['ആ', 'aa'],
    ['ഇ', 'i'],
    ['ഈ', 'ee'],
    ['ഉ', 'u'],
    ['ഊ', 'oo'],
    ['ഋ', 'ri'],
    ['ഌ', 'li'],
    ['ൠ', 'ree'],
    ['ൡ', 'lee'],
    ['എ', 'e'],
    ['ഏ', 'e'],
    ['ഐ', 'ai'],
    ['ഒ', 'o'],
    ['ഓ', 'o'],
    ['ഔ', 'au'],
  ],
  signs: [
    ['ാ', 'aa'],
    ['ി', 'i'],
    ['ീ', 'ee'],
    ['ു', 'u'],
    ['ൂ', 'oo'],
    ['ൃ', 'ri'],
    ['ൄ', 'ree'],
    ['െ', 'e'],
    ['േ', 'e'],
    ['ൈ', 'ai'],
    ['ൊ', 'o'],
    ['ോ', 'o'],
    ['ൌ', 'au'],
    ['ൢ', 'li'],
    ['ൣ', 'lee'],
  ],
  consonants: [
    ['ക', 'k'],
    ['ഖ', 'kh'],
    ['ഗ', 'g'],
    ['ഘ', 'gh'],
    ['ങ', 'ng'],
    ['ച', 'ch'],
    ['ഛ', 'ch'],
    ['ജ', 'j'],
    ['ഝ', 'jh'],
    ['ഞ', 'ny'],
    ['ട', 't'],
    ['ഠ', 'th'],
    ['ഡ', 'd'],
    ['ഢ', 'dh'],
    ['ണ', 'n'],
    ['ത', 'th'],
    ['ഥ', 'th'],
    ['ദ', 'd'],
    ['ധ', 'dh'],
    ['ന', 'n'],
    ['ഩ', 'n'],
    ['പ', 'p'],
    ['ഫ', 'ph'],
    ['ബ', 'b'],
    ['ഭ', 'bh'],
    ['മ', 'm'],
    ['യ', 'y'],
    ['ര', 'r'],
    ['റ', 'r'],
    ['ല', 'l'],
    ['ള', 'l'],
    ['ഴ', 'zh'],
    ['വ', 'v'],
    ['ശ', 'sh'],
    ['ഷ', 'sh'],
    ['സ', 's'],
    ['ഹ', 'h'],
    ['ഺ', 't'],
  ],
  noVowel: [
    ['ൺ', 'n'],
    ['ൻ', 'n'],
    ['ർ', 'r'],
    ['ൽ', 'l'],
    ['ൾ', 'l'],
    ['ൿ', 'k'],
    ['ൔ', 'm'],
    ['ൕ', 'y'],
    ['ൖ', 'l'],
  ],
  virama: '്',
  marks: [
    ['ഁ', 'n'],
    ['ം', 'm'],
    ['ഃ', 'h'],
    ['ഽ', ''],
    ['഼', ''],
  ],
  digits: '൦൧൨൩൪൫൬൭൮൯',
  inherent: 'a',
  ignored: '\u200c\u200d',
});

const BENGALI = makeTable({
  vowels: [
    ['অ', 'o'],
    ['আ', 'aa'],
    ['ই', 'i'],
    ['ঈ', 'ee'],
    ['উ', 'u'],
    ['ঊ', 'oo'],
    ['ঋ', 'ri'],
    ['ঌ', 'li'],
    ['ৠ', 'ree'],
    ['ৡ', 'lee'],
    ['এ', 'e'],
    ['ঐ', 'ai'],
    ['ও', 'o'],
    ['ঔ', 'au'],
  ],
  signs: [
    ['া', 'aa'],
    ['ি', 'i'],
    ['ী', 'ee'],
    ['ু', 'u'],
    ['ূ', 'oo'],
    ['ৃ', 'ri'],
    ['ৄ', 'ree'],
    ['ে', 'e'],
    ['ৈ', 'ai'],
    ['ো', 'o'],
    ['ৌ', 'au'],
    ['ৢ', 'li'],
    ['ৣ', 'lee'],
  ],
  consonants: [
    ['ক', 'k'],
    ['খ', 'kh'],
    ['গ', 'g'],
    ['ঘ', 'gh'],
    ['ঙ', 'ng'],
    ['চ', 'ch'],
    ['ছ', 'chh'],
    ['জ', 'j'],
    ['ঝ', 'jh'],
    ['ঞ', 'ny'],
    ['ট', 't'],
    ['ঠ', 'th'],
    ['ড', 'd'],
    ['ঢ', 'dh'],
    ['ণ', 'n'],
    ['ত', 't'],
    ['থ', 'th'],
    ['দ', 'd'],
    ['ধ', 'dh'],
    ['ন', 'n'],
    ['প', 'p'],
    ['ফ', 'ph'],
    ['ব', 'b'],
    ['ভ', 'bh'],
    ['ম', 'm'],
    ['য', 'y'],
    ['র', 'r'],
    ['ল', 'l'],
    ['শ', 'sh'],
    ['ষ', 'sh'],
    ['স', 's'],
    ['হ', 'h'],
    ['ড়', 'r'],
    ['ঢ়', 'rh'],
    ['য়', 'y'],
    ['ৰ', 'r'],
    ['ৱ', 'w'],
  ],
  noVowel: [['ৎ', 't']],
  virama: '্',
  marks: [
    ['ঁ', 'n'],
    ['ং', 'ng'],
    ['ঃ', 'h'],
    ['ঽ', ''],
    ['়', ''],
    ['ৗ', ''],
  ],
  digits: '০১২৩৪৫৬৭৮৯',
  inherent: 'o',
  dropFinal: true,
  ignored: '\u200c\u200d',
});

const TABLES: Record<IndicLang, ScriptTable> = {
  ta: TAMIL,
  hi: HINDI,
  te: TELUGU,
  ml: MALAYALAM,
  kn: KANNADA,
  bn: BENGALI,
};

const DANDA = new Set(['।', '॥']);
const DANDA_MAP: Record<string, string> = { '।': '.', '॥': '.' };

export type ScriptStats = {
  scriptChars: number;
  consonants: number;
  independentVowels: number;
  vowelSigns: number;
  viramas: number;
  marks: number;
};

/** Descriptive counts for the examination panel (never a grammar verdict). */
export function scriptStats(text: string, lang: IndicLang): ScriptStats {
  const table = TABLES[lang];
  const stats: ScriptStats = {
    scriptChars: 0,
    consonants: 0,
    independentVowels: 0,
    vowelSigns: 0,
    viramas: 0,
    marks: 0,
  };
  for (const ch of text.normalize('NFC')) {
    const cp = ch.codePointAt(0) ?? 0;
    if (scriptOfCodePoint(cp) !== lang) continue;
    stats.scriptChars += 1;
    if (ch === table.virama) stats.viramas += 1;
    else if (table.vowels.has(ch)) stats.independentVowels += 1;
    else if (table.signs.has(ch)) stats.vowelSigns += 1;
    else if (table.consonants.has(ch) || table.noVowel.has(ch)) stats.consonants += 1;
    else if (table.marks.has(ch)) stats.marks += 1;
  }
  return stats;
}

/**
 * Romanise text in a known script using the table for `lang`.
 * Unknown characters (spaces, punctuation, Latin) pass through untouched.
 */
export function romanizeScript(input: string, lang: IndicLang): string {
  const table = TABLES[lang];
  const chars = Array.from(input.normalize('NFC'));
  let out = '';
  let pending: string | null = null;

  const flush = (withInherent: boolean) => {
    if (pending !== null) {
      out += pending + (withInherent ? table.inherent : '');
      pending = null;
    }
  };

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (table.ignored.has(ch)) continue;

    // Tamil consonant clusters read more naturally in English writing:
    // ன்ற -> ndr (நன்றி nandri) and ற்ற -> ttr (பற்றி pattri).
    if (lang === 'ta') {
      if (ch === 'ன' && chars[i + 1] === '்' && chars[i + 2] === 'ற') {
        flush(true);
        out += 'ndr';
        i += 2;
        continue;
      }
      if (ch === 'ற' && chars[i + 1] === '்' && chars[i + 2] === 'ற') {
        flush(true);
        out += 'ttr';
        i += 2;
        continue;
      }
    }

    if (ch === table.virama) {
      // A virama closes the pending consonant with no vowel.
      if (pending !== null) {
        out += pending;
        pending = null;
      }
      continue;
    }

    const noVowel = table.noVowel.get(ch);
    if (noVowel !== undefined) {
      flush(true);
      out += noVowel;
      continue;
    }

    const vowel = table.vowels.get(ch);
    if (vowel !== undefined) {
      flush(true);
      out += vowel;
      continue;
    }

    const sign = table.signs.get(ch);
    if (sign !== undefined) {
      if (pending !== null) {
        out += pending + sign;
        pending = null;
      } else {
        out += sign;
      }
      continue;
    }

    const consonant = table.consonants.get(ch);
    if (consonant !== undefined) {
      flush(true);
      pending = consonant;
      continue;
    }

    const mark = table.marks.get(ch);
    if (mark !== undefined) {
      if (mark === '') continue;
      flush(true);
      out += mark;
      continue;
    }

    const digit = table.digits.get(ch);
    if (digit !== undefined) {
      flush(true);
      out += digit;
      continue;
    }

    // Any other character ends the current word/syllable run.
    flush(!table.dropFinal);
    if (DANDA.has(ch)) out += DANDA_MAP[ch];
    else out += ch;
  }

  flush(!table.dropFinal);
  return out;
}

/** The script that a single token (or text) is written in, if any. */
export function scriptOf(text: string): IndicLang | null {
  return detectLanguage(text).language;
}

/**
 * Word tokens with their Unicode positions. Combining marks and joiners stay
 * attached to their word, so Tamil vowel signs and viramas are never split.
 */
const WORD_RE = /[\p{L}\p{M}\u200c\u200d]+/gu;

export type WordToken = {
  text: string;
  start: number;
  end: number;
  script: IndicLang | null;
};

export function tokenizeWords(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  const normalized = text.normalize('NFC');
  WORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = WORD_RE.exec(normalized)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
      script: scriptOf(match[0]),
    });
  }
  return tokens;
}

/** Count user-perceived characters (grapheme clusters) when available. */
export function countGraphemes(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = Intl.Segmenter as new (
      locale?: string,
      options?: { granularity: 'grapheme' }
    ) => { segment(input: string): Iterable<{ segment: string }> };
    const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    let n = 0;
    for (const _ of seg.segment(text)) n += 1;
    return n;
  }
  return Array.from(text).length;
}

/** Truncate by grapheme cluster without ever cutting a Tamil combining mark. */
export function truncateGraphemes(text: string, max: number): string {
  if (max <= 0) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = Intl.Segmenter as new (
      locale?: string,
      options?: { granularity: 'grapheme' }
    ) => { segment(input: string): Iterable<{ segment: string }> };
    const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    let out = '';
    let n = 0;
    for (const part of seg.segment(text)) {
      if (n >= max) {
        out += '…';
        break;
      }
      out += part.segment;
      n += 1;
    }
    return out;
  }
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : text;
}

/** Last `n` grapheme clusters of a string (used for shared-ending notes). */
export function lastGraphemes(text: string, n: number): string {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = Intl.Segmenter as new (
      locale?: string,
      options?: { granularity: 'grapheme' }
    ) => { segment(input: string): Iterable<{ segment: string }> };
    const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    const parts = Array.from(seg.segment(text), (p) => p.segment);
    return parts.slice(-n).join('');
  }
  return Array.from(text).slice(-n).join('');
}
