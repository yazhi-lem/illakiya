/**
 * BYOK (Bring Your Own Key) provider configuration — Indian services preferred.
 * Keys live ONLY in browser sessionStorage or localStorage; never sent to Yazhi
 * persistence or analytics.
 */

export type ProviderId = 'sarvam' | 'krutrim' | 'bhashini' | 'bharatgen' | 'ollama';

export type PersistScope = 'session' | 'local';

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  nameTa: string;
  origin: string;
  defaultModel: string;
  defaultBaseUrl: string;
  requiresKey: boolean;
  hint: string;
}

export const INDIAN_PROVIDERS: ProviderMeta[] = [
  {
    id: 'sarvam',
    name: 'Sarvam AI',
    nameTa: 'சர்வம் AI',
    origin: 'India · Recommended',
    defaultModel: 'sarvam-105b',
    defaultBaseUrl: 'https://api.sarvam.ai',
    requiresKey: true,
    hint: 'Best for Tamil & Indic writing, translation, and grammar.',
  },
  {
    id: 'krutrim',
    name: 'Krutrim',
    nameTa: 'க்ருத்ரிம்',
    origin: 'India',
    defaultModel: 'Krutrim-spectre-v2',
    defaultBaseUrl: 'https://cloud.olakrutrim.com/v1',
    requiresKey: true,
    hint: 'OpenAI-compatible Indian LLM API.',
  },
  {
    id: 'bhashini',
    name: 'Bhashini',
    nameTa: 'பாஷினி',
    origin: 'India · Public DPI',
    defaultModel: 'ulca-pipeline',
    defaultBaseUrl: 'https://dhruva-api.bhashini.gov.in',
    requiresKey: true,
    hint: 'Government of India Indic translation & transliteration pipeline.',
  },
  {
    id: 'bharatgen',
    name: 'BharatGen / Sovereign vLLM',
    nameTa: 'பாரத்ஜென் / சொந்த சேவையகம்',
    origin: 'India · Self-hosted',
    defaultModel: 'default',
    defaultBaseUrl: 'http://127.0.0.1:8000/v1',
    requiresKey: false,
    hint: 'Any OpenAI-compatible Indian or sovereign self-hosted endpoint.',
  },
  {
    id: 'ollama',
    name: 'Local Ollama',
    nameTa: 'உள்ளூர் Ollama',
    origin: 'On-device · Offline',
    defaultModel: 'llama3.2',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    requiresKey: false,
    hint: '100% private local inference with no API key.',
  },
];

export const TARGET_LANGUAGES = [
  { code: 'ta-IN', label: 'தமிழ்', name: 'Tamil' },
  { code: 'hi-IN', label: 'हिन्दी', name: 'Hindi' },
  { code: 'te-IN', label: 'తెలుగు', name: 'Telugu' },
  { code: 'ml-IN', label: 'മലയാളം', name: 'Malayalam' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ', name: 'Kannada' },
  { code: 'bn-IN', label: 'বাংলা', name: 'Bengali' },
  { code: 'en-IN', label: 'English', name: 'English' },
] as const;

export type TargetLanguageCode = (typeof TARGET_LANGUAGES)[number]['code'];

export interface ProviderConfig {
  provider: ProviderId;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  persist: PersistScope;
  avaiBaseUrl?: string;
}

const STORAGE_KEY = 'illakiya.byok.v1';

export function providerMeta(id: ProviderId): ProviderMeta {
  return INDIAN_PROVIDERS.find((p) => p.id === id) ?? INDIAN_PROVIDERS[0];
}

export function defaultProviderConfig(): ProviderConfig {
  return {
    provider: 'sarvam',
    apiKey: '',
    baseUrl: '',
    model: '',
    persist: 'session',
    avaiBaseUrl: '',
  };
}

function getStore(scope: PersistScope): Storage | null {
  try {
    return scope === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadProviderConfig(): ProviderConfig {
  for (const scope of ['session', 'local'] as const) {
    try {
      const raw = getStore(scope)?.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<ProviderConfig>;
      const provider = INDIAN_PROVIDERS.some((p) => p.id === parsed.provider)
        ? (parsed.provider as ProviderId)
        : 'sarvam';
      return {
        provider,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
        model: typeof parsed.model === 'string' ? parsed.model : '',
        persist: scope,
        avaiBaseUrl: typeof parsed.avaiBaseUrl === 'string' ? parsed.avaiBaseUrl : '',
      };
    } catch {
      /* ignore malformed storage */
    }
  }
  return defaultProviderConfig();
}

export function saveProviderConfig(config: ProviderConfig): void {
  const payload = JSON.stringify({
    provider: config.provider,
    apiKey: (config.apiKey ?? '').trim(),
    baseUrl: (config.baseUrl ?? '').trim(),
    model: (config.model ?? '').trim(),
    persist: config.persist,
    avaiBaseUrl: (config.avaiBaseUrl ?? '').trim(),
  });
  // Clear the other store so keys do not linger in two places.
  const other: PersistScope = config.persist === 'local' ? 'session' : 'local';
  try {
    getStore(other)?.removeItem(STORAGE_KEY);
    getStore(config.persist)?.setItem(STORAGE_KEY, payload);
  } catch {
    /* storage unavailable */
  }
}

export function clearProviderConfig(): void {
  try {
    getStore('session')?.removeItem(STORAGE_KEY);
    getStore('local')?.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function isProviderReady(config: ProviderConfig): boolean {
  const meta = providerMeta(config.provider);
  if (!meta.requiresKey) return Boolean((config.baseUrl || meta.defaultBaseUrl).trim());
  return Boolean(config.apiKey?.trim());
}

/** Headers forwarded statelessly to /api/tamil for BYOK Sarvam calls. */
export function buildByokHeaders(config: ProviderConfig): Record<string, string> {
  const headers: Record<string, string> = {};
  const key = config.apiKey?.trim();
  if (config.provider === 'sarvam' && key) {
    headers['x-provider-id'] = 'sarvam';
    headers['x-provider-key'] = key;
    if (config.model?.trim()) headers['x-provider-model'] = config.model.trim();
  }
  return headers;
}

export function providerBadgeLabel(config: ProviderConfig): string {
  const meta = providerMeta(config.provider);
  if (config.provider === 'ollama') return 'Ollama (Local)';
  if (!isProviderReady(config)) return 'Offline · Add key';
  return `${meta.name} · BYOK`;
}

/** Direct call to local Ollama or OpenAI-compatible Indian endpoints. */
export async function completeWithDirectProvider(
  config: ProviderConfig,
  systemPrompt: string,
  userPrompt: string,
  signal?: AbortSignal
): Promise<string> {
  const meta = providerMeta(config.provider);
  const baseUrl = (config.baseUrl?.trim() || meta.defaultBaseUrl).replace(/\/+$/, '');
  const model = config.model?.trim() || meta.defaultModel;

  if (config.provider === 'ollama') {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal,
    });
    if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}.`);
    const data = (await res.json()) as { message?: { content?: string } };
    return (data.message?.content ?? '').trim();
  }

  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (config.apiKey?.trim()) headers['authorization'] = `Bearer ${config.apiKey.trim()}`;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
    signal,
  });
  if (!res.ok) throw new Error(`${meta.name} returned HTTP ${res.status}.`);
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return (data.choices?.[0]?.message?.content ?? '').trim();
}
