/**
 * /api/sarvam — typed status and optional live calls for the Indic control plane.
 *
 * GET  -> public provider status (never exposes SARVAM_API_KEY)
 * POST -> { action: 'romanize' | 'translate' | 'probe', text?, source?, target?, mode? }
 *
 * All failures return a typed, non-secret error body so the browser can keep
 * showing its deterministic offline reading. Env: SARVAM_API_KEY (required for
 * live calls), SARVAM_BASE_URL, SARVAM_MODEL, SARVAM_TRANSLATE_MODEL,
 * SARVAM_TRANSLITERATE_MODEL.
 */
import {
  SARVAM_LANGUAGE_CODES,
  SarvamProviderError,
  probeSarvam,
  providerErrorResponse,
  publicSarvamStatus,
  readSarvamProviderConfig,
  sarvamTransliterate,
  sarvamTranslate,
  type SarvamLanguageCode,
  type SarvamProviderEnv,
  type SarvamSourceLanguageCode,
} from '../../server/sarvam-provider';

type PagesContext = { request: Request; env: SarvamProviderEnv };

const MAX_TEXT = 4000;
const json = (status: number, payload: unknown): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });

export const onRequestGet = async ({ env }: PagesContext): Promise<Response> => {
  const config = readSarvamProviderConfig(env);
  return json(200, { ok: true, ...publicSarvamStatus(config) });
};

const LANGUAGE_SET = new Set<string>(SARVAM_LANGUAGE_CODES);

function parseLanguage(value: unknown, fallback: string, allowAuto: boolean): SarvamLanguageCode | SarvamSourceLanguageCode | null {
  if (value === undefined || value === null || value === '') return fallback as SarvamLanguageCode;
  if (typeof value !== 'string') return null;
  if (allowAuto && value === 'auto') return 'auto';
  return LANGUAGE_SET.has(value) ? (value as SarvamLanguageCode) : null;
}

const bad = (message: string) => json(400, { ok: false, error: { code: 'bad_request', message } });

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad('Expected a JSON body.');
  }
  if (!body || typeof body !== 'object') return bad('Expected a JSON object.');
  const payload = body as Record<string, unknown>;
  const action = payload.action;
  if (action !== 'romanize' && action !== 'translate' && action !== 'probe') {
    return bad('action must be "romanize", "translate" or "probe".');
  }

  let text = '';
  if (action !== 'probe') {
    if (typeof payload.text !== 'string' || !payload.text.trim()) return bad('text is required.');
    text = payload.text.trim();
    if (text.length > MAX_TEXT) return bad(`text must be at most ${MAX_TEXT} characters.`);
  }

  let source: SarvamLanguageCode | SarvamSourceLanguageCode | null = 'auto';
  let target: SarvamLanguageCode | SarvamSourceLanguageCode | null = 'en-IN';
  if (action === 'romanize') {
    source = parseLanguage(payload.source, 'auto', true);
    target = parseLanguage(payload.target, 'en-IN', false);
  } else if (action === 'translate') {
    source = parseLanguage(payload.source, 'auto', true);
    target = parseLanguage(payload.target, 'ta-IN', false);
  } else {
    target = parseLanguage(payload.target, 'ta-IN', false);
  }
  if (!source || !target) return bad('Unknown language code. Use ta-IN, hi-IN, te-IN, ml-IN, kn-IN, bn-IN, en-IN (source may be "auto").');

  const mode = payload.mode;
  if (mode !== undefined && mode !== 'formal' && mode !== 'modern-colloquial' && mode !== 'classical-colloquial') {
    return bad('mode must be "formal", "modern-colloquial" or "classical-colloquial".');
  }

  const config = readSarvamProviderConfig(env);
  if (!config) {
    return json(503, {
      ok: false,
      mode: 'offline',
      error: {
        code: 'not_configured',
        message: 'Sarvam is not configured; the deterministic offline reader is active.',
      },
    });
  }

  try {
    if (action === 'romanize') {
      const result = await sarvamTransliterate(
        config,
        {
          input: text,
          source_language_code: source as SarvamSourceLanguageCode,
          target_language_code: target as SarvamLanguageCode,
        },
        fetch,
        request.signal
      );
      return json(200, {
        ok: true,
        provider: 'sarvam',
        mode: 'live',
        action: 'romanize',
        text: result.text,
        source_language_code: result.sourceLanguageCode,
        target_language_code: result.targetLanguageCode,
        field: result.field,
      });
    }

    if (action === 'translate') {
      const result = await sarvamTranslate(
        config,
        {
          text,
          source_language_code: source as SarvamSourceLanguageCode,
          target_language_code: target as SarvamLanguageCode,
          ...(mode ? { mode } : {}),
        },
        fetch,
        request.signal
      );
      return json(200, {
        ok: true,
        provider: 'sarvam',
        mode: 'live',
        action: 'translate',
        text: result.text,
        source_language_code: result.sourceLanguageCode,
        target_language_code: result.targetLanguageCode,
        field: result.field,
        rawFields: result.rawFields,
      });
    }

    const result = await probeSarvam(config, target as SarvamLanguageCode, fetch, request.signal);
    return json(200, result);
  } catch (error) {
    if (error instanceof SarvamProviderError) {
      const mapped = providerErrorResponse(error);
      return json(mapped.status, { ...mapped.body, mode: 'live' });
    }
    const mapped = providerErrorResponse(error);
    return json(mapped.status, mapped.body);
  }
};
