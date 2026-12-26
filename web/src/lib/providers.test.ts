import { describe, expect, it } from 'vitest';
import {
  INDIAN_PROVIDERS,
  buildByokHeaders,
  defaultProviderConfig,
  isProviderReady,
  providerBadgeLabel,
} from './providers';

describe('providers (BYOK Indian services first)', () => {
  it('lists Sarvam AI as the first recommended Indian provider', () => {
    expect(INDIAN_PROVIDERS[0].id).toBe('sarvam');
    expect(INDIAN_PROVIDERS.map((p) => p.id)).toEqual(['sarvam', 'krutrim', 'bhashini', 'bharatgen', 'ollama']);
  });

  it('requires a key for Sarvam but not for local Ollama', () => {
    expect(isProviderReady(defaultProviderConfig())).toBe(false);
    expect(isProviderReady({ ...defaultProviderConfig(), provider: 'sarvam', apiKey: 'sk-test' })).toBe(true);
    expect(isProviderReady({ ...defaultProviderConfig(), provider: 'ollama' })).toBe(true);
  });

  it('builds stateless BYOK headers only for Sarvam with a key', () => {
    expect(buildByokHeaders(defaultProviderConfig())).toEqual({});
    expect(
      buildByokHeaders({ ...defaultProviderConfig(), provider: 'sarvam', apiKey: '  sk-123  ', model: 'sarvam-105b' })
    ).toEqual({
      'x-provider-id': 'sarvam',
      'x-provider-key': 'sk-123',
      'x-provider-model': 'sarvam-105b',
    });
    expect(buildByokHeaders({ ...defaultProviderConfig(), provider: 'krutrim', apiKey: 'sk-123' })).toEqual({});
  });

  it('formats honest badge labels', () => {
    expect(providerBadgeLabel(defaultProviderConfig())).toBe('Offline · Add key');
    expect(providerBadgeLabel({ ...defaultProviderConfig(), provider: 'ollama' })).toBe('Ollama (Local)');
    expect(providerBadgeLabel({ ...defaultProviderConfig(), provider: 'sarvam', apiKey: 'sk-123' })).toBe(
      'Sarvam AI · BYOK'
    );
  });
});
