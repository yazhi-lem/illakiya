/**
 * Offline-first Local Note Manager store.
 * Persists drafts, converted Tamil snippets, and Avai/Pulavar citations locally.
 */

export interface NoteCitation {
  verse_id: string;
  poem?: string;
  tinai?: string;
  poet?: string;
}

export interface LocalNote {
  id: string;
  title: string;
  body: string;
  sourceText?: string;
  lang: string;
  tags: string[];
  pinned: boolean;
  citations?: NoteCitation[];
  fontId?: string;
  createdAt: string;
  updatedAt: string;
}

const NOTES_KEY = 'illakiya.notes.v1';

const newId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `note-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;

export function noteTitle(body: string): string {
  const line = body
    .normalize('NFC')
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .find(Boolean);
  if (!line) return 'புதிய குறிப்பு';
  // Slice by Unicode code points (never break surrogate pairs).
  const chars = Array.from(line);
  return chars.length > 60 ? `${chars.slice(0, 60).join('')}…` : line;
}

export function loadNotes(): LocalNote[] {
  try {
    const raw = window.localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is LocalNote =>
        Boolean(n) && typeof n === 'object' && typeof (n as LocalNote).id === 'string' && typeof (n as LocalNote).body === 'string'
    );
  } catch {
    return [];
  }
}

/** Returns false when storage is full or disabled. */
export function saveNotes(notes: LocalNote[]): boolean {
  try {
    window.localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}

export function createNote(input: {
  body: string;
  title?: string;
  sourceText?: string;
  lang?: string;
  tags?: string[];
  citations?: NoteCitation[];
  fontId?: string;
}): LocalNote {
  const now = new Date().toISOString();
  const body = input.body.normalize('NFC').trim();
  const tags = Array.from(new Set((input.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean)));
  return {
    id: newId(),
    title: input.title?.trim() || noteTitle(body),
    body,
    ...(input.sourceText?.trim() ? { sourceText: input.sourceText.normalize('NFC').trim() } : {}),
    lang: input.lang || 'ta-IN',
    tags,
    pinned: false,
    ...(input.citations?.length ? { citations: input.citations } : {}),
    ...(input.fontId ? { fontId: input.fontId } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

export function upsertNote(notes: LocalNote[], note: LocalNote): LocalNote[] {
  const next = notes.some((n) => n.id === note.id)
    ? notes.map((n) => (n.id === note.id ? { ...note, updatedAt: new Date().toISOString() } : n))
    : [note, ...notes];
  return sortNotes(next);
}

export function togglePinNote(notes: LocalNote[], id: string): LocalNote[] {
  return sortNotes(notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n)));
}

export function deleteNote(notes: LocalNote[], id: string): LocalNote[] {
  return notes.filter((n) => n.id !== id);
}

export function sortNotes(notes: LocalNote[]): LocalNote[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function filterNotes(notes: LocalNote[], query: string, tag?: string): LocalNote[] {
  const q = query.normalize('NFC').trim().toLowerCase();
  const activeTag = tag?.trim().toLowerCase();
  return sortNotes(
    notes.filter((n) => {
      if (activeTag && !n.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        n.title.normalize('NFC').toLowerCase().includes(q) ||
        n.body.normalize('NFC').toLowerCase().includes(q) ||
        (n.sourceText ?? '').normalize('NFC').toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
  );
}

export function collectTags(notes: LocalNote[]): string[] {
  const set = new Set<string>();
  for (const n of notes) for (const t of n.tags) set.add(t);
  return Array.from(set).sort();
}

export function exportNoteAsMarkdown(note: LocalNote): string {
  const lines: string[] = [`# ${note.title}`, '', note.body];
  if (note.sourceText) {
    lines.push('', '---', '', '## மூல உரை (Source)', '', note.sourceText);
  }
  if (note.citations?.length) {
    lines.push('', '---', '', '## ஆதாரங்கள் (Citations)', '');
    for (const c of note.citations) {
      const meta = [c.poem, c.tinai, c.poet].filter(Boolean).join(' · ');
      lines.push(`- \`${c.verse_id}\`${meta ? ` — ${meta}` : ''}`);
    }
  }
  return lines.join('\n') + '\n';
}

export function exportNotesBackup(notes: LocalNote[]): string {
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), notes }, null, 2);
}

export function importNotesBackup(jsonText: string): LocalNote[] {
  const parsed = JSON.parse(jsonText) as { notes?: unknown } | unknown[];
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.notes) ? parsed.notes : null;
  if (!list) throw new Error('Invalid notes backup JSON.');
  return list
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && typeof (item as Record<string, unknown>).body === 'string'
    )
    .map((item) =>
      createNote({
        title: typeof item.title === 'string' ? item.title : undefined,
        body: item.body as string,
        sourceText: typeof item.sourceText === 'string' ? item.sourceText : undefined,
        lang: typeof item.lang === 'string' ? item.lang : 'ta-IN',
        tags: Array.isArray(item.tags) ? item.tags.filter((t): t is string => typeof t === 'string') : [],
        citations: Array.isArray(item.citations) ? (item.citations as NoteCitation[]) : undefined,
        fontId: typeof item.fontId === 'string' ? item.fontId : undefined,
      })
    );
}
