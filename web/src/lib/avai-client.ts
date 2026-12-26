/**
 * Client adapter for Yazhi's Sangam Avai & Pulavars (open-sangam POST /avai/ask).
 * Never fabricates a source when Avai abstains or is unreachable.
 */

import type { NoteCitation } from './notes';

export type AvaiWorkflow = 'qa' | 'search' | 'reimagine' | 'scenario' | 'imagery' | 'general';

export interface PulavarInfo {
  workflow: AvaiWorkflow;
  poet: string;
  labelTa: string;
  labelEn: string;
  role: string;
}

export const PULAVARS: PulavarInfo[] = [
  { workflow: 'qa', poet: 'avvaiyar', labelTa: 'ஒளவையார்', labelEn: 'Avvaiyar', role: 'Q&A & literature' },
  { workflow: 'search', poet: 'kapilar', labelTa: 'கபிலர்', labelEn: 'Kapilar', role: 'Verse search' },
  { workflow: 'scenario', poet: 'tholkappiyar', labelTa: 'தொல்காப்பியர்', labelEn: 'Tholkappiyar', role: 'Grammar & prosody' },
  { workflow: 'imagery', poet: 'paranar', labelTa: 'பரணர்', labelEn: 'Paranar', role: 'Imagery & history' },
  { workflow: 'general', poet: 'nakkirar', labelTa: 'நக்கீரர்', labelEn: 'Nakkirar', role: 'Convener' },
];

export interface MuppalGate {
  gate: string;
  passed: boolean;
  score: number;
  reasons?: string[];
}

export interface AvaiAskResponse {
  session_id: string;
  workflow: AvaiWorkflow | string;
  poet: string;
  response_text: string;
  citations: NoteCitation[];
  is_abstained: boolean;
  abstention_reason: string;
  evidence_status: string;
  muppal?: {
    overall: boolean;
    failed_gates: string[];
    gates: Record<string, MuppalGate>;
  };
}

export const MAX_AVAI_CHARS = 2000;

export function resolveAvaiBaseUrl(override?: string): string {
  const fromOverride = override?.trim();
  if (fromOverride) return fromOverride.replace(/\/+$/, '');
  const fromEnv = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_AVAI_BASE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  return '';
}

export function pulavarLabel(poet: string): string {
  const found = PULAVARS.find((p) => p.poet === poet.toLowerCase());
  return found ? `${found.labelTa} (${found.labelEn})` : poet;
}

export async function askAvai(
  params: {
    message: string;
    workflow?: AvaiWorkflow;
    sessionId?: string;
    baseUrl: string;
  },
  signal?: AbortSignal
): Promise<AvaiAskResponse> {
  const baseUrl = params.baseUrl.replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error('Avai முகவரி அமைக்கப்படவில்லை (Add Avai URL in Key/Settings, e.g. http://127.0.0.1:5001).');
  }
  const message = params.message.trim();
  if (!message) throw new Error('கேள்வி காலியாக உள்ளது.');
  if (message.length > MAX_AVAI_CHARS) {
    throw new Error(`Avai கேள்வி ${MAX_AVAI_CHARS} எழுத்துகளுக்குள் இருக்க வேண்டும்.`);
  }

  const res = await fetch(`${baseUrl}/avai/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      message,
      ...(params.workflow && params.workflow !== 'general' ? { workflow: params.workflow } : {}),
      ...(params.sessionId ? { session_id: params.sessionId } : {}),
    }),
    signal,
  });

  if (!res.ok) {
    let msg = `Avai returned HTTP ${res.status}.`;
    try {
      const err = (await res.json()) as { message?: string; error?: string };
      if (err.message || err.error) msg = err.message || err.error || msg;
    } catch {
      /* non-JSON body */
    }
    throw new Error(msg);
  }

  return (await res.json()) as AvaiAskResponse;
}
