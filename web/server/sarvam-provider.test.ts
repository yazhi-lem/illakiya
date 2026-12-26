import { describe, expect, it } from 'vitest';
import {
  SarvamProviderError,
  probeSarvam,
  providerErrorResponse,
  publicSarvamStatus,
  readSarvamProviderConfig,
  sarvamTransliterate,
  sarvamTranslate,
  type FetchLike,
  type SarvamProviderConfig,
} from './sarvam-provider';

const config: SarvamProviderConfig = {
  apiKey: 'test-key-not-a-real-secret',
  baseUrl: 'https://example.test',
  chatModel: 'sarvam-105b',
  translateModel: 'mayura:v1',
  transliterateModel: 'translit-model',
};

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl: FetchLike = (async (input, init) => {
    calls.push({ url: String(input), init: init ?? {} });
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as FetchLike;
  return { impl, calls };
}

describe('provider config and public status', () => {
  it('returns null without SARVAM_API_KEY', () => {
    expect(readSarvamProviderConfig({})).toBeNull();
    expect(readSarvamProviderConfig({ SARVAM_API_KEY: '   ' })).toBeNull();
  });

  it('reads env config with defaults and trims the base URL', () => {
    expect(readSarvamProviderConfig({ SARVAM_API_KEY: 'k' })).toEqual({
      apiKey: 'k',
      baseUrl: 'https://api.sarvam.ai',
      chatModel: 'sarvam-105b',
      translateModel: undefined,
      transliterateModel: undefined,
    });
    expect(
      readSarvamProviderConfig({
        SARVAM_API_KEY: 'k',
        SARVAM_BASE_URL: 'https://gateway.test///',
        SARVAM_MODEL: 'custom-chat',
        SARVAM_TRANSLATE_MODEL: 'custom-translate',
        SARVAM_TRANSLITERATE_MODEL: 'custom-translit',
      })
    ).toEqual({
      apiKey: 'k',
      baseUrl: 'https://gateway.test',
      chatModel: 'custom-chat',
      translateModel: 'custom-translate',
      transliterateModel: 'custom-translit',
    });
  });

  it('publishes status without ever exposing the key', () => {
    const offline = publicSarvamStatus(null);
    expect(offline).toMatchObject({ configured: false, mode: 'offline', baseUrlHost: 'api.sarvam.ai' });
    const live = publicSarvamStatus(config);
    expect(live).toMatchObject({ configured: true, mode: 'live', baseUrlHost: 'example.test' });
    expect(live).not.toHaveProperty('apiKey');
    expect(JSON.stringify(live)).not.toContain(config.apiKey);
  });
});

describe('sarvamTransliterate', () => {
  it('posts the documented transliterate body and parses transliterated_text', async () => {
    const { impl, calls } = fakeFetch({
      transliterated_text: 'vanakkam',
      source_language_code: 'ta-IN',
      target_language_code: 'en-IN',
    });
    const result = await sarvamTransliterate(
      config,
      { input: ' வணக்கம் ', source_language_code: 'ta-IN', target_language_code: 'en-IN' },
      impl
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://example.test/transliterate');
    expect(calls[0].init.method).toBe('POST');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['api-subscription-key']).toBe(config.apiKey);
    expect(headers['content-type']).toBe('application/json');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      input: 'வணக்கம்',
      source_language_code: 'ta-IN',
      target_language_code: 'en-IN',
      model: 'translit-model',
    });
    expect(result).toEqual({
      text: 'vanakkam',
      sourceLanguageCode: 'ta-IN',
      targetLanguageCode: 'en-IN',
      field: 'transliterated_text',
    });
  });

  it('throws bad_response when the field is missing', async () => {
    const { impl } = fakeFetch({ translated_text: 'wrong field' });
    await expect(
      sarvamTransliterate(
        config,
        { input: 'வணக்கம்', source_language_code: 'ta-IN', target_language_code: 'en-IN' },
        impl
      )
    ).rejects.toMatchObject({ code: 'bad_response', status: 502 });
  });
});

describe('sarvamTranslate', () => {
  it('posts translate fields and parses translated_text', async () => {
    const { impl, calls } = fakeFetch({
      translated_text: 'வணக்கம்',
      source_language_code: 'en-IN',
      target_language_code: 'ta-IN',
    });
    const result = await sarvamTranslate(
      config,
      {
        text: 'hello',
        source_language_code: 'en-IN',
        target_language_code: 'ta-IN',
        mode: 'formal',
        speaker_gender: 'Female',
      },
      impl
    );
    expect(calls[0].url).toBe('https://example.test/translate');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      text: 'hello',
      source_language_code: 'en-IN',
      target_language_code: 'ta-IN',
      mode: 'formal',
      speaker_gender: 'Female',
      model: 'mayura:v1',
    });
    expect(result.text).toBe('வணக்கம்');
    expect(result.field).toBe('translated_text');
    expect(result.rawFields.sort()).toEqual(['source_language_code', 'target_language_code', 'translated_text']);
  });
});

describe('provider error surface', () => {
  it('maps auth, rate limit and network failures without leaking the key', async () => {
    const auth = fakeFetch({ error: { message: 'Invalid or missing authentication credentials' } }, 403);
    await expect(
      sarvamTranslate(config, { text: 'hi', source_language_code: 'en-IN', target_language_code: 'ta-IN' }, auth.impl)
    ).rejects.toMatchObject({ code: 'auth_failed', status: 403 });

    const limited = fakeFetch({ error: { message: 'slow down' } }, 429);
    try {
      await sarvamTranslate(
        config,
        { text: 'hi', source_language_code: 'en-IN', target_language_code: 'ta-IN' },
        limited.impl
      );
      throw new Error('expected failure');
    } catch (error) {
      expect(error).toBeInstanceOf(SarvamProviderError);
      expect(error).toMatchObject({ code: 'rate_limited', status: 429, retryable: true });
      expect(String((error as Error).message)).not.toContain(config.apiKey);
    }

    const offlineFetch = (async () => {
      throw new TypeError('fetch failed');
    }) as FetchLike;
    await expect(
      sarvamTranslate(config, { text: 'hi', source_language_code: 'en-IN', target_language_code: 'ta-IN' }, offlineFetch)
    ).rejects.toMatchObject({ code: 'network_error' });
  });

  it('maps errors to public HTTP responses and probes with one tiny translate', async () => {
    expect(providerErrorResponse(new SarvamProviderError('auth_failed', 403, 'x'))).toMatchObject({ status: 503 });
    expect(providerErrorResponse(new SarvamProviderError('rate_limited', 429, 'x'))).toMatchObject({ status: 429 });
    expect(providerErrorResponse(new SarvamProviderError('bad_request', 400, 'x'))).toMatchObject({ status: 400 });
    expect(providerErrorResponse(new Error('boom'))).toMatchObject({ status: 502 });

    const { impl, calls } = fakeFetch({
      translated_text: 'வணக்கம்',
      source_language_code: 'en-IN',
      target_language_code: 'ta-IN',
    });
    const probe = await probeSarvam(config, 'ta-IN', impl);
    expect(probe).toMatchObject({ ok: true, provider: 'sarvam', text: 'வணக்கம்', field: 'translated_text' });
    expect(typeof probe.latencyMs).toBe('number');
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({
      text: 'hello',
      source_language_code: 'en-IN',
      target_language_code: 'ta-IN',
    });
  });
});
