/**
 * Browser client for /api/sarvam. Offline-safe: every call rejects with a
 * readable Error the UI catches and falls back to the local romanizer.
 */

import { LANGUAGE_META, type IndicLang } from './indic';

export type SarvamStatus = {
  configured: boolean;
  mode: 'live' | 'offline';
  baseUrlHost: string;
  chatModel: string;
  translateModel: string | null;
  transliterateModel: string | null;
  languages: string[];
  endpoints: { chat: string; translate: string; transliterate: string };
  offlineFallback: string;
  /** False when the static site could not reach the /api/sarvam function. */
  reachable: boolean;
};

export function fallbackSarvamStatus(reachable = false): SarvamStatus {
  return {
    configured: false,
    mode: 'offline',
    baseUrlHost: 'not reachable',
    chatModel: 'sarvam-105b',
    translateModel: null,
    transliterateModel: null,
    languages: ['ta-IN', 'hi-IN', 'te-IN', 'ml-IN', 'kn-IN', 'bn-IN', 'en-IN'],
    endpoints: { chat: '/v1/chat/completions', translate: '/translate', transliterate: '/transliterate' },
    offlineFallback: 'Deterministic local Indic romanizer (works offline)',
    reachable,
  };
}

async function readError(res: Response): Promise<Error> {
  try {
    const data = (await res.json()) as { error?: { message?: string; code?: string } };
    if (data.error?.message) {
      const err = new Error(data.error.message);
      if (data.error.code) (err as Error & { code?: string }).code = data.error.code;
      return err;
    }
  } catch {
    /* non-JSON error */
  }
  return new Error(`Sarvam request failed (${res.status}).`);
}

export async function fetchSarvamStatus(signal?: AbortSignal): Promise<SarvamStatus> {
  try {
    const res = await fetch('/api/sarvam', { headers: { accept: 'application/json' }, signal });
    if (!res.ok) return fallbackSarvamStatus(false);
    const data = (await res.json()) as Partial<SarvamStatus>;
    if (typeof data.configured !== 'boolean') return fallbackSarvamStatus(false);
    const base = fallbackSarvamStatus(true);
    return {
      ...base,
      ...data,
      languages: Array.isArray(data.languages) ? data.languages : base.languages,
      endpoints: { ...base.endpoints, ...(data.endpoints ?? {}) },
      reachable: true,
    };
  } catch {
    return fallbackSarvamStatus(false);
  }
}

export type SarvamRomanizeResult = {
  ok: true;
  provider: 'sarvam';
  text: string;
  source_language_code: string;
  target_language_code: string;
  field: string;
};

export async function requestSarvamRomanize(
  text: string,
  sourceLanguage: IndicLang,
  signal?: AbortSignal
): Promise<SarvamRomanizeResult> {
  const res = await fetch('/api/sarvam', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      action: 'romanize',
      text,
      source: LANGUAGE_META[sourceLanguage].bcp47,
      target: 'en-IN',
    }),
    signal,
  });
  if (!res.ok) throw await readError(res);
  const data = (await res.json()) as Partial<SarvamRomanizeResult>;
  if (typeof data.text !== 'string' || !data.text.trim()) {
    throw new Error('Sarvam returned an empty reading.');
  }
  return {
    ok: true,
    provider: 'sarvam',
    text: data.text,
    source_language_code: data.source_language_code ?? LANGUAGE_META[sourceLanguage].bcp47,
    target_language_code: data.target_language_code ?? 'en-IN',
    field: data.field ?? 'transliterated_text',
  };
}

export type SarvamProbeResult = {
  ok: true;
  provider: 'sarvam';
  latencyMs: number;
  text: string;
  field: string;
  rawFields: string[];
};

export async function probeSarvamConnection(target: IndicLang = 'ta'): Promise<SarvamProbeResult> {
  const res = await fetch('/api/sarvam', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ action: 'probe', target: LANGUAGE_META[target].bcp47 }),
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as SarvamProbeResult;
}
