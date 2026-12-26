import { describe, expect, it } from 'vitest';
import {
  collectTags,
  createNote,
  exportNoteAsMarkdown,
  exportNotesBackup,
  filterNotes,
  importNotesBackup,
  togglePinNote,
} from './notes';

describe('local note manager', () => {
  it('creates NFC-normalized notes with derived Tamil title and tags', () => {
    const note = createNote({
      body: 'வணக்கம் நண்பர்களே\nஇன்று நல்ல நாள்',
      tags: ['Sangam', 'draft', 'sangam'],
      citations: [{ verse_id: 'purananooru_001', poem: 'purananooru' }],
    });
    expect(note.title).toBe('வணக்கம் நண்பர்களே');
    expect(note.tags).toEqual(['sangam', 'draft']);
    expect(note.citations?.[0].verse_id).toBe('purananooru_001');
  });

  it('pins, searches (Tamil NFC), and filters by tag', () => {
    const a = createNote({ body: 'தமிழ் இலக்கியம்', tags: ['lit'] });
    const b = createNote({ body: 'குறிப்பு இரண்டாவது', tags: ['draft'] });
    const pinned = togglePinNote([a, b], b.id);
    expect(pinned[0].id).toBe(b.id);
    expect(filterNotes(pinned, 'இலக்கியம்')).toHaveLength(1);
    expect(filterNotes(pinned, '', 'lit')[0].id).toBe(a.id);
    expect(collectTags(pinned)).toEqual(['draft', 'lit']);
  });

  it('exports Markdown and round-trips JSON backups', () => {
    const note = createNote({
      body: 'யாதும் ஊரே யாவரும் கேளிர்',
      sourceText: 'Every place is home',
      citations: [{ verse_id: 'purananooru_192', poet: 'kaniyan_poonkundranar' }],
    });
    const md = exportNoteAsMarkdown(note);
    expect(md).toContain('# யாதும் ஊரே யாவரும் கேளிர்');
    expect(md).toContain('purananooru_192');
    const restored = importNotesBackup(exportNotesBackup([note]));
    expect(restored).toHaveLength(1);
    expect(restored[0].body).toBe(note.body);
  });
});
