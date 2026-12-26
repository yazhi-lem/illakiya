/**
 * Cycle 1 & Cycle 2 font foundation matching docs/design/FONT_GENERATION.md:
 * - Thamizha pinned corpus summary (53 TTFs: 35 OFL-1.1 / 18 GPL)
 * - FontDesignSpec v1 schema, clamping, and Reserved Font Name stripping
 * - Deterministic offline Tamil/English keyword → FontDesignSpec mapper
 */

export interface FontDesignSpec {
  schemaVersion: 1;
  generatedName: string;
  baseMasterId: 'catamaran' | 'meera-tamil' | 'post-no-bills-jaffna' | 'yaldevi-jaffna' | 'lohit-tamil';
  weight: number;
  widthScale: number;
  slantDeg: number;
  strokeDelta: number;
  contrastAxis: number;
  cornerRadius: number;
  trackingEm: number;
  lineHeight: number;
  pulliScale: number;
  numeralStyle: 'western' | 'tamil';
  rationaleTa: string;
}

export const RESERVED_FONT_NAMES = ['catamaran', 'meera', 'post no bills', 'yaldevi', 'lohit'];

export const OFL_MASTERS: Array<{ id: FontDesignSpec['baseMasterId']; label: string; license: 'OFL-1.1'; weights: string }> = [
  { id: 'catamaran', label: 'Catamaran (Clean Sans)', license: 'OFL-1.1', weights: '100–900 (9 faces)' },
  { id: 'meera-tamil', label: 'Meera Tamil (Editorial)', license: 'OFL-1.1', weights: '400 (1 face)' },
  { id: 'post-no-bills-jaffna', label: 'Post No Bills Jaffna (Display)', license: 'OFL-1.1', weights: '300–800 (6 faces)' },
  { id: 'yaldevi-jaffna', label: 'Yaldevi Jaffna (Readable Sans)', license: 'OFL-1.1', weights: '200–700 (6 faces)' },
  { id: 'lohit-tamil', label: 'Lohit Tamil (System UI)', license: 'OFL-1.1', weights: '400 (1 face)' },
];

export const THAMIZHA_CORPUS_SUMMARY = {
  repo: 'thamizha/tamil-fonts',
  pinnedCommit: 'd823a05',
  totalTtf: 53,
  oflCount: 35,
  gplCount: 18,
  rawBytesMb: 8.35,
} as const;

export const FIVE_GEOMETRY_SPECIMEN =
  'தமிழ் எழுத்துருச் சோதனை: கா கி கீ · கு கூ டு டூ று றூ மு மூ · கெ கே கை · கொ கோ கௌ · க் க்ஷ ஸ்ரீ ற்ற ன்ற';

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeGeneratedName(raw: string): string {
  let clean = raw.trim().replace(/[^a-zA-Z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const reserved of RESERVED_FONT_NAMES) {
    clean = clean.replace(new RegExp(reserved, 'gi'), '').replace(/\s+/g, ' ').trim();
  }
  if (!clean) clean = 'Tamil Custom';
  return clean.toLowerCase().startsWith('yazhi ') ? clean : `Yazhi ${clean}`;
}

export function clampFontSpec(spec: Partial<FontDesignSpec>): FontDesignSpec {
  const validMasters = new Set(OFL_MASTERS.map((m) => m.id));
  const baseMasterId = spec.baseMasterId && validMasters.has(spec.baseMasterId) ? spec.baseMasterId : 'catamaran';
  return {
    schemaVersion: 1,
    generatedName: sanitizeGeneratedName(spec.generatedName || 'Yazhi Tamil Custom'),
    baseMasterId,
    weight: Math.round(clamp(spec.weight ?? 500, 100, 900)),
    widthScale: Number(clamp(spec.widthScale ?? 1.0, 0.75, 1.35).toFixed(2)),
    slantDeg: Math.round(clamp(spec.slantDeg ?? 0, -14, 14)),
    strokeDelta: Math.round(clamp(spec.strokeDelta ?? 0, -30, 45)),
    contrastAxis: Number(clamp(spec.contrastAxis ?? 0.2, 0, 1).toFixed(2)),
    cornerRadius: Math.round(clamp(spec.cornerRadius ?? 8, 0, 40)),
    trackingEm: Number(clamp(spec.trackingEm ?? 0.0, -0.04, 0.12).toFixed(3)),
    lineHeight: Number(clamp(spec.lineHeight ?? 1.55, 1.2, 2.0).toFixed(2)),
    pulliScale: Number(clamp(spec.pulliScale ?? 1.0, 0.8, 1.3).toFixed(2)),
    numeralStyle: spec.numeralStyle === 'tamil' ? 'tamil' : 'western',
    rationaleTa: spec.rationaleTa?.trim() || 'தமிழ் வாசிப்புத் தெளிவுக்காகச் சமநிலையான அமைப்பு தேர்ந்தெடுக்கப்பட்டது.',
  };
}

/** Deterministic offline mapper from Tamil/English style descriptions to FontDesignSpec v1. */
export function describeFontOffline(description: string): FontDesignSpec {
  const q = description.normalize('NFC').toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));

  let baseMasterId: FontDesignSpec['baseMasterId'] = 'catamaran';
  let name = 'Tamil Balanced';
  let weight = 500;
  let widthScale = 1.0;
  let slantDeg = 0;
  let strokeDelta = 0;
  let contrastAxis = 0.2;
  let cornerRadius = 8;
  let trackingEm = 0;
  let lineHeight = 1.55;
  let rationaleTa = 'வாசிப்புத் தெளிவான நவீன தமிழ் எழுத்துரு அமைப்பு.';

  if (has('கல்வெட்டு', 'inscription', 'chola', 'stone', 'சோழ')) {
    baseMasterId = 'post-no-bills-jaffna';
    name = 'Kalvettu Stone';
    weight = 750;
    widthScale = 1.06;
    strokeDelta = 16;
    contrastAxis = 0.35;
    cornerRadius = 2;
    trackingEm = 0.03;
    rationaleTa = 'கல்வெட்டுத் தோற்றத்திற்குத் தடித்த, கூர்மையான முனைகள் கொண்ட எழுத்துகள்.';
  } else if (has('குழந்தை', 'storybook', 'playful', 'rounded', 'மென்மை', 'வளைந்த')) {
    baseMasterId = 'yaldevi-jaffna';
    name = 'Kuzhandhai Rounded';
    weight = 520;
    widthScale = 1.02;
    cornerRadius = 26;
    lineHeight = 1.7;
    trackingEm = 0.015;
    rationaleTa = 'குழந்தைகள் எளிதில் வாசிக்க மென்மையான வளைவுகளும் கூடுதல் வரி இடைவெளியும்.';
  } else if (has('செய்தி', 'editorial', 'book', 'புத்தகம்', 'நூல்', 'serif')) {
    baseMasterId = 'meera-tamil';
    name = 'Nool Editorial';
    weight = 450;
    contrastAxis = 0.55;
    cornerRadius = 4;
    lineHeight = 1.65;
    rationaleTa = 'நீண்ட வாசிப்பிற்கு இதமான பாரம்பரியப் புத்தக வடிவமைப்பு.';
  } else if (has('தலைப்பு', 'poster', 'bold', 'தடித்த', 'வலிமை')) {
    baseMasterId = 'post-no-bills-jaffna';
    name = 'Thalaippu Bold';
    weight = 800;
    strokeDelta = 22;
    cornerRadius = 4;
    trackingEm = 0.01;
    lineHeight = 1.3;
    rationaleTa = 'தலைப்புகளுக்கும் சுவரொட்டிகளுக்கும் வலிமையான தடித்த அமைப்பு.';
  }

  if (has('சாய்வு', 'italic', 'slant', 'calligraph', 'கையெழுத்து')) slantDeg = 10;
  if (has('குறுகிய', 'condensed', 'narrow')) widthScale = 0.86;
  if (has('அகல', 'wide', 'extended')) widthScale = 1.18;
  if (has('மெல்லிய', 'light', 'thin')) {
    weight = Math.min(weight, 300);
    strokeDelta = -12;
  }

  return clampFontSpec({
    generatedName: name,
    baseMasterId,
    weight,
    widthScale,
    slantDeg,
    strokeDelta,
    contrastAxis,
    cornerRadius,
    trackingEm,
    lineHeight,
    numeralStyle: has('தமிழ் எண்', 'tamil numeral') ? 'tamil' : 'western',
    rationaleTa,
  });
}

export function fontSpecToPreviewStyle(spec: FontDesignSpec): Record<string, string | number> {
  return {
    fontWeight: spec.weight,
    letterSpacing: `${spec.trackingEm}em`,
    lineHeight: spec.lineHeight,
    transform: `skewX(${-spec.slantDeg}deg) scaleX(${spec.widthScale})`,
    transformOrigin: 'left center',
  };
}
