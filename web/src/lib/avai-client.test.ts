import { describe, expect, it } from 'vitest';
import { PULAVARS, askAvai, pulavarLabel } from './avai-client';

describe('avai-client', () => {
  it('lists all five Pulavar workflows from open-sangam', () => {
    expect(PULAVARS.map((p) => p.poet)).toEqual(['avvaiyar', 'kapilar', 'tholkappiyar', 'paranar', 'nakkirar']);
  });

  it('formats bilingual Pulavar labels', () => {
    expect(pulavarLabel('tholkappiyar')).toBe('தொல்காப்பியர் (Tholkappiyar)');
    expect(pulavarLabel('unknown')).toBe('unknown');
  });

  it('rejects missing baseUrl or oversized messages honestly', async () => {
    await expect(askAvai({ message: 'hi', baseUrl: '' })).rejects.toThrow(/Avai முகவரி/);
    await expect(askAvai({ message: 'அ'.repeat(2001), baseUrl: 'http://127.0.0.1:5001' })).rejects.toThrow(/2000/);
  });
});
