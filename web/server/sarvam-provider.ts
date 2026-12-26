/**
 * Typed Sarvam AI provider adapter for the Indic control plane.
 *
 * Configured through env (never hard-coded, never echoed in status):
 *   SARVAM_API_KEY              required to go live
 *   SARVAM_BASE_URL             default https://api.sarvam.ai
 *   SARVAM_MODEL                chat model, default sarvam-105b
 *   SARVAM_TRANSLATE_MODEL      optional translate model (e.g. mayura:v1)
 *   SARVAM_TRANSLITERATE_MODEL  optional transliterate model
 *
 * The browser always has a deterministic offline fallback; this adapter is the
 * optional live upgrade. Every failure becomes a typed SarvamProviderError so
 * routes can return a clear, non-secret error surface.
 */

import { DEFAULT_BASE_URL, DEFAULT_MODEL } from './sarvam';

export const SARVAM_LANGUAGE_CODES = [
  'ta-IN',
  'hi-IN',
  'te-IN',
  'ml-IN',
  'kn-IN',
  'bn-IN',
  'en-IN',
] as const;

export type SarvamLanguageCode = (typeof SARVAM_LANGUAGE_CODES)[number];
export type SarvamSourceLanguageCode = SarvamLanguageCode | 'auto';

export type SarvamProviderEnv = {
  SARVAM_API_KEY?: string;
  SARVAM_BASE_URL?: string;
  SARVAM_MODEL?: string;
  SARVAM_TRANSLATE_MODEL?: string;
  SARVAM_TRANSLITERATE_MODEL?: string;
};

export type SarvamProviderConfig = {
  apiKey: string;
  baseUrl: string;
  chatModel: string;
  translateModel?: string;
  transliterateModel?: string;
};

export type SarvamPublicStatus = {
  configured: boolean;
  mode: 'live' | 'offline';
  baseUrlHost: string;
  chatModel: string;
  translateModel: string | null;
  transliterateModel: string | null;
  languages: readonly SarvamLanguageCode[];
  endpoints: { chat: string; translate: string; transliterate: string };
  offlineFallback: string;
};

export type SarvamErrorCode =
  | 'auth_failed'
  | 'rate_limited'
  | 'bad_request'
  | 'not_found'
  | 'upstream_error'
  | 'network_error'
  | 'bad_response';

export class SarvamProviderError extends Error {
  constructor(
    readonly code: SarvamErrorCode,
    readonly status: number,
    message: string,
    readonly retryable = false
  ) {
    super(message);
    this.name = 'SarvamProviderError';
  }
}

export type FetchLike = typeof fetch;

/** Read provider config from env without exposing the key. Returns null when unset. */
export function readSarvamProviderConfig(env: SarvamProviderEnv): SarvamProviderConfig | null {
  const apiKey = env.SARVAM_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (env.SARVAM_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
  return {
    apiKey,
    baseUrl,
    chatModel: env.SARVAM_MODEL?.trim() || DEFAULT_MODEL,
    translateModel: env.SARVAM_TRANSLATE_MODEL?.trim() || undefined,
    transliterateModel: env.SARVAM_TRANSLITERATE_MODEL?.trim() || undefined,
  };
}

function hostOf(baseUrl: string | undefined): string {
  if (!baseUrl) return 'api.sarvam.ai';
  try {
    return new URL(baseUrl).host;
  } catch {
    return 'custom-endpoint';
  }
}

export function publicSarvamStatus(config: SarvamProviderConfig | null): SarvamPublicStatus {
  return {
    configured: Boolean(config),
    mode: config ? 'live' : 'offline',
    baseUrlHost: hostOf(config?.baseUrl),
    chatModel: config?.chatModel ?? DEFAULT_MODEL,
    translateModel: config?.translateModel ?? null,
    transliterateModel: config?.transliterateModel ?? null,
    languages: SARVAM_LANGUAGE_CODES,
    endpoints: {
      chat: '/v1/chat/completions',
      translate: '/translate',
      transliterate: '/transliterate',
    },
    offlineFallback: 'Deterministic local Indic romanizer (works offline)',
  };
}

export type SarvamTransliterateRequest = {
  input: string;
  source_language_code: SarvamSourceLanguageCode;
  target_language_code: SarvamLanguageCode;
};

export type SarvamTransliterateResult = {
  text: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  field: 'transliterated_text';
};

export type SarvamTranslateRequest = {
  text: string;
  source_language_code: SarvamSourceLanguageCode;
  target_language_code: SarvamLanguageCode;
  mode?: 'formal' | 'modern-colloquial' | 'classical-colloquial';
  speaker_gender?: 'Male' | 'Female';
};

export type SarvamTranslateResult = {
  text: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  field: 'translated_text';
  rawFields: string[];
};

const TRANSLATE_PATH = '/translate';
const TRANSLITERATE_PATH = '/transliterate';

function mapErrorCode(status: number): SarvamErrorCode {
  if (status === 401 || status === 403) return 'auth_failed';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status === 400 || status === 422) return 'bad_request';
  return 'upstream_error';
}

async function readErrorDetail(res: Response): Promise<string> {
  try {
    const text = await res.text();
    if (!text) return '';
    try {
      const data = JSON.parse(text) as { error?: { message?: unknown; code?: unknown } | string; detail?: unknown };
      if (data && typeof data.error === 'object' && data.error !== null) {
        const message = typeof data.error.message === 'string' ? data.error.message : '';
        return message.slice(0, 200);
      }
      if (data && typeof data.error === 'string') return data.error.slice(0, 200);
      if (data && typeof data.detail === 'string') return data.detail.slice(0, 200);
    } catch {
      /* non-JSON error body */
    }
    return text.replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    return '';
  }
}

async function postJson<T>(
  config: SarvamProviderConfig,
  path: string,
  body: unknown,
  fetchImpl: FetchLike,
  signal?: AbortSignal
): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(`${config.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'api-subscription-key': config.apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new SarvamProviderError('network_error', 0, 'Could not reach Sarvam AI. Try again in a moment.', true);
  }

  if (!res.ok) {
    const detail = await readErrorDetail(res);
    const code = mapErrorCode(res.status);
    const base =
      code === 'auth_failed'
        ? 'Sarvam API key was rejected or is missing.'
        : code === 'rate_limited'
          ? 'Sarvam AI is rate-limiting requests right now.'
          : code === 'bad_request'
            ? 'Sarvam AI rejected the request shape.'
            : `Sarvam AI returned HTTP ${res.status}.`;
    throw new SarvamProviderError(code, res.status, detail && code !== 'auth_failed' ? `${base} (${detail})` : base, res.status === 429 || res.status >= 500);
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new SarvamProviderError('bad_response', 502, 'Sarvam AI returned a response that was not JSON.');
  }
}

/** POST /transliterate — script-to-script/romanised transliteration. */
export async function sarvamTransliterate(
  config: SarvamProviderConfig,
  request: SarvamTransliterateRequest,
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal
): Promise<SarvamTransliterateResult> {
  const input = request.input.trim();
  if (!input) throw new SarvamProviderError('bad_request', 400, 'Text to transliterate is required.');
  const body: Record<string, unknown> = {
    input,
    source_language_code: request.source_language_code,
    target_language_code: request.target_language_code,
  };
  if (config.transliterateModel) body.model = config.transliterateModel;

  const raw = await postJson<{
    transliterated_text?: unknown;
    source_language_code?: unknown;
    target_language_code?: unknown;
  }>(config, TRANSLITERATE_PATH, body, fetchImpl, signal);

  if (typeof raw.transliterated_text !== 'string' || !raw.transliterated_text.trim()) {
    throw new SarvamProviderError('bad_response', 502, 'Sarvam AI response did not include transliterated_text.');
  }
  return {
    text: raw.transliterated_text,
    sourceLanguageCode:
      typeof raw.source_language_code === 'string' ? raw.source_language_code : request.source_language_code,
    targetLanguageCode:
      typeof raw.target_language_code === 'string' ? raw.target_language_code : request.target_language_code,
    field: 'transliterated_text',
  };
}

/** POST /translate — Indic translation with an optional register (mode). */
export async function sarvamTranslate(
  config: SarvamProviderConfig,
  request: SarvamTranslateRequest,
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal
): Promise<SarvamTranslateResult> {
  const text = request.text.trim();
  if (!text) throw new SarvamProviderError('bad_request', 400, 'Text to translate is required.');
  const body: Record<string, unknown> = {
    text,
    source_language_code: request.source_language_code,
    target_language_code: request.target_language_code,
  };
  if (request.mode) body.mode = request.mode;
  if (request.speaker_gender) body.speaker_gender = request.speaker_gender;
  if (config.translateModel) body.model = config.translateModel;

  const raw = await postJson<Record<string, unknown>>(config, TRANSLATE_PATH, body, fetchImpl, signal);
  if (typeof raw.translated_text !== 'string' || !raw.translated_text.trim()) {
    throw new SarvamProviderError('bad_response', 502, 'Sarvam AI response did not include translated_text.');
  }
  return {
    text: raw.translated_text,
    sourceLanguageCode:
      typeof raw.source_language_code === 'string' ? raw.source_language_code : request.source_language_code,
    targetLanguageCode:
      typeof raw.target_language_code === 'string' ? raw.target_language_code : request.target_language_code,
    field: 'translated_text',
    rawFields: Object.keys(raw),
  };
}

/** Tiny explicit live probe: translates "hello" and reports latency + field names. */
export async function probeSarvam(
  config: SarvamProviderConfig,
  target: SarvamLanguageCode = 'ta-IN',
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal
): Promise<{ ok: true; provider: 'sarvam'; latencyMs: number; text: string; field: string; rawFields: string[] }> {
  const started = Date.now();
  const result = await sarvamTranslate(
    config,
    {
      text: 'hello',
      source_language_code: 'en-IN',
      target_language_code: target,
    },
    fetchImpl,
    signal
  );
  return {
    ok: true,
    provider: 'sarvam',
    latencyMs: Date.now() - started,
    text: result.text,
    field: result.field,
    rawFields: result.rawFields,
  };
}

/** Map any provider failure to a public, non-secret JSON body + HTTP status. */
export function providerErrorResponse(error: unknown): { status: number; body: { ok: false; error: { code: string; message: string } } } {
  if (error instanceof SarvamProviderError) {
    const status =
      error.code === 'auth_failed'
        ? 503
        : error.code === 'rate_limited'
          ? 429
          : error.code === 'bad_request'
            ? 400
            : 502;
    return {
      status,
      body: { ok: false, error: { code: error.code, message: error.message } },
    };
  }
  return {
    status: 502,
    body: { ok: false, error: { code: 'upstream_error', message: 'The Sarvam provider failed unexpectedly.' } },
  };
}
