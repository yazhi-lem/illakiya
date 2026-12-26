import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet, onRequestPost } from './sarvam';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('/api/sarvam status', () => {
  it('reports offline mode with no key and never exposes env secrets', async () => {
    const res = await onRequestGet({ request: new Request('https://x.test/api/sarvam'), env: {} });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, configured: false, mode: 'offline' });
    expect(JSON.stringify(body)).not.toContain('SARVAM_API_KEY');
  });

  it('reports live mode when configured without returning the key', async () => {
    const res = await onRequestGet({
      request: new Request('https://x.test/api/sarvam'),
      env: { SARVAM_API_KEY: 'secret-test-value', SARVAM_BASE_URL: 'https://gateway.example' },
    });
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, configured: true, mode: 'live', baseUrlHost: 'gateway.example' });
    expect(JSON.stringify(body)).not.toContain('secret-test-value');
  });
});

describe('/api/sarvam POST', () => {
  const request = (payload: unknown) =>
    new Request('https://x.test/api/sarvam', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });

  it('returns a typed offline error when no key is configured', async () => {
    const res = await onRequestPost({
      request: request({ action: 'romanize', text: 'வணக்கம்', source: 'ta-IN', target: 'en-IN' }),
      env: {},
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      ok: false,
      mode: 'offline',
      error: { code: 'not_configured' },
    });
  });

  it('validates action, text and language codes', async () => {
    const env = { SARVAM_API_KEY: 'k' };
    expect((await onRequestPost({ request: request({ action: 'nope' }), env })).status).toBe(400);
    expect((await onRequestPost({ request: request({ action: 'romanize' }), env })).status).toBe(400);
    expect(
      (await onRequestPost({ request: request({ action: 'romanize', text: 'x', source: 'xx-XX' }), env })).status
    ).toBe(400);
    expect(
      (
        await onRequestPost({
          request: request({ action: 'romanize', text: 'x'.repeat(4001) }),
          env,
        })
      ).status
    ).toBe(400);
  });

  it('calls the provider and returns transliterated text', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ transliterated_text: 'vanakkam' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const res = await onRequestPost({
      request: request({ action: 'romanize', text: 'வணக்கம்', source: 'ta-IN', target: 'en-IN' }),
      env: { SARVAM_API_KEY: 'k' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      ok: true,
      provider: 'sarvam',
      mode: 'live',
      action: 'romanize',
      text: 'vanakkam',
      field: 'transliterated_text',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('maps an upstream auth failure to a clean 503', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { message: 'Invalid or missing authentication credentials' } }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        })
      )
    );
    const res = await onRequestPost({
      request: request({ action: 'translate', text: 'hello', target: 'ta-IN' }),
      env: { SARVAM_API_KEY: 'k' },
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ ok: false, mode: 'live', error: { code: 'auth_failed' } });
  });
});
