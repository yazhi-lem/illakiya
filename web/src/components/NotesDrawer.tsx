import { useMemo, useRef, useState } from 'react';
import {
  collectTags,
  createNote,
  exportNoteAsMarkdown,
  exportNotesBackup,
  filterNotes,
  importNotesBackup,
  type LocalNote,
} from '../lib/notes';

function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function NotesDrawer({
  notes,
  onSaveAll,
  onLoadIntoComposer,
  onClose,
}: {
  notes: LocalNote[];
  onSaveAll: (next: LocalNote[]) => void;
  onLoadIntoComposer: (text: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('');
  const [newBody, setNewBody] = useState('');
  const [newTags, setNewTags] = useState('');
  const [status, setStatus] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const tags = useMemo(() => collectTags(notes), [notes]);
  const visible = useMemo(() => filterNotes(notes, query, activeTag || undefined), [notes, query, activeTag]);

  const addQuickNote = () => {
    const body = newBody.trim();
    if (!body) return;
    const tagList = newTags.split(',').map((t) => t.trim()).filter(Boolean);
    onSaveAll([createNote({ body, tags: tagList }), ...notes]);
    setNewBody('');
    setNewTags('');
    setStatus('குறிப்பு சேமிக்கப்பட்டது.');
  };

  const togglePin = (id: string) => {
    onSaveAll(notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n)));
  };

  const remove = (id: string) => {
    onSaveAll(notes.filter((n) => n.id !== id));
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const imported = importNotesBackup(text);
      onSaveAll([...imported, ...notes]);
      setStatus(`${imported.length} குறிப்புகள் சேர்க்கப்பட்டன.`);
    } catch {
      setStatus('காப்புக் கோப்பு தவறாக உள்ளது (Invalid JSON).');
    }
  };

  return (
    <div className="drawerBackdrop" role="dialog" aria-modal="true" aria-label="Local Notes">
      <div className="drawerCard wide">
        <div className="drawerHead">
          <div>
            <h2>உள்ளூர் குறிப்புகள் · Local Notes ({notes.length})</h2>
            <p className="drawerSub">Stored privately in this browser — export Markdown or JSON anytime.</p>
          </div>
          <div className="drawerHeadActions">
            <button
              type="button"
              className="ghostBtn small"
              onClick={() => downloadText('illakiya-notes-backup.json', exportNotesBackup(notes), 'application/json')}
              disabled={notes.length === 0}
            >
              Export JSON
            </button>
            <button type="button" className="ghostBtn small" onClick={() => fileRef.current?.click()}>
              Import
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
                e.target.value = '';
              }}
            />
            <button type="button" className="ghostBtn small" onClick={onClose} aria-label="மூடு · Close">
              ✕
            </button>
          </div>
        </div>

        <div className="noteQuickAdd">
          <textarea
            rows={2}
            value={newBody}
            placeholder="புதிய குறிப்பு எழுதவும்… (New local note)"
            onChange={(e) => setNewBody(e.target.value)}
          />
          <div className="fieldRow">
            <input
              type="text"
              value={newTags}
              placeholder="tags: sangam, draft"
              onChange={(e) => setNewTags(e.target.value)}
            />
            <button type="button" className="primaryBtn" onClick={addQuickNote} disabled={!newBody.trim()}>
              + சேமி
            </button>
          </div>
        </div>

        <input
          type="search"
          className="noteSearch"
          value={query}
          placeholder="குறிப்புகளில் தேடவும்… (Search notes)"
          onChange={(e) => setQuery(e.target.value)}
        />

        {tags.length ? (
          <div className="tagRow">
            <button
              type="button"
              className={activeTag === '' ? 'chip small on' : 'chip small'}
              onClick={() => setActiveTag('')}
            >
              அனைத்தும்
            </button>
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={activeTag === tag ? 'chip small on' : 'chip small'}
                onClick={() => setActiveTag(activeTag === tag ? '' : tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        ) : null}

        {status ? <p className="drawerStatus">{status}</p> : null}

        <div className="notesList">
          {visible.length === 0 ? (
            <p className="emptyNotes">குறிப்புகள் இல்லை. எந்தப் பதிலையும் “குறிப்பு” பொத்தான் மூலம் சேமிக்கலாம்.</p>
          ) : (
            visible.map((note) => (
              <article key={note.id} className="noteCard">
                <div className="noteCardHead">
                  <strong>
                    {note.pinned ? '📌 ' : ''}
                    {note.title}
                  </strong>
                  <div className="noteCardActions">
                    <button type="button" className="ghostBtn tiny" onClick={() => togglePin(note.id)}>
                      {note.pinned ? 'Unpin' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      className="ghostBtn tiny"
                      onClick={() => {
                        onLoadIntoComposer(note.body);
                        onClose();
                      }}
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      className="ghostBtn tiny"
                      onClick={() => downloadText(`${note.id.slice(0, 8)}.md`, exportNoteAsMarkdown(note), 'text/markdown')}
                    >
                      .md
                    </button>
                    <button type="button" className="ghostBtn tiny danger" onClick={() => remove(note.id)}>
                      நீக்கு
                    </button>
                  </div>
                </div>
                <p className="noteCardBody">{note.body}</p>
                {note.citations?.length ? (
                  <p className="noteMeta">ஆதாரங்கள்: {note.citations.map((c) => c.verse_id).join(', ')}</p>
                ) : null}
                {note.tags.length ? <p className="noteMeta">{note.tags.map((t) => `#${t}`).join(' ')}</p> : null}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
