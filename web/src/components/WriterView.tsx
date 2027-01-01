import { useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import dictionary from '../../../data/dictionary/tamil_base.json';
import { createNote, loadNotes, noteTitle, saveNotes, upsertNote, type LocalNote } from '../lib/notes';
import { load, save } from '../lib/storage';
import { t, type UiLang } from '../lib/ui';
import {
  LAYOUT,
  acceptSuggestion,
  applyTanglish,
  countWords,
  deleteLetter,
  glyphFor,
  suggest,
  typeGlyph,
  type Edit,
  type Session,
} from '../lib/writer';
import { OnScreenKeyboard } from './OnScreenKeyboard';
import { SpeakButton } from './SpeakButton';

type InputMode = 'tanglish' | 'keyboard' | 'system';

const MODES: { id: InputMode; ta: string; en: string }[] = [
  { id: 'tanglish', ta: 'Tanglish', en: 'Tanglish' },
  { id: 'keyboard', ta: 'விசைப்பலகை', en: 'Keyboard' },
  { id: 'system', ta: 'நேரடி', en: 'Direct' },
];

const DOC_KEY = 'illakiya.writer.doc';
const MODE_KEY = 'illakiya.writer.mode';
const SIZE_KEY = 'illakiya.writer.size';
const SIZES = [1, 1.15, 1.3, 1.5, 1.75];

const savedMode = (): InputMode => {
  const mode = load(MODE_KEY, 'tanglish');
  return MODES.find((m) => m.id === mode)?.id ?? 'tanglish';
};

const blankDoc = (): LocalNote => ({ ...createNote({ body: '' }), body: '' });

export function WriterView({ uiLang }: { uiLang: UiLang }) {
  // A blank page is kept only once something is written on it.
  const [initial] = useState(() => {
    const notes = loadNotes();
    const last = load(DOC_KEY, '');
    return { notes, doc: notes.find((n) => n.id === last) ?? notes[0] ?? blankDoc() };
  });
  const [notes, setNotes] = useState(initial.notes);
  const [doc, setDoc] = useState(initial.doc);
  const [caret, setCaret] = useState(initial.doc.body.length);
  const [mode, setMode] = useState<InputMode>(savedMode);
  const [size, setSize] = useState(() => Number(load(SIZE_KEY, '1')) || 1);
  const [saved, setSaved] = useState(true);
  const [copied, setCopied] = useState(false);

  const area = useRef<HTMLTextAreaElement>(null);
  const session = useRef<Session | null>(null);
  const composingFrom = useRef<string | null>(null);
  const pendingCaret = useRef<number | null>(null);

  const text = doc.body;
  const suggestions = suggest(text, caret, dictionary.words);

  // Setting a textarea's value moves the caret to the end, so put it back.
  useLayoutEffect(() => {
    const at = pendingCaret.current;
    if (at === null) return;
    pendingCaret.current = null;
    area.current?.focus();
    area.current?.setSelectionRange(at, at);
  });

  const write = (body: string) => {
    const next: LocalNote = { ...doc, body, title: noteTitle(body), updatedAt: new Date().toISOString() };
    const list = upsertNote(notes, next);
    setDoc(next);
    setNotes(list);
    setSaved(saveNotes(list));
    save(DOC_KEY, next.id);
    setCopied(false);
  };

  const apply = (edit: Edit) => {
    pendingCaret.current = edit.caret;
    setCaret(edit.caret);
    write(edit.value);
  };

  const selection = (): [number, number] => {
    const el = area.current;
    return el ? [el.selectionStart, el.selectionEnd] : [text.length, text.length];
  };

  const glyph = (g: string) => apply(typeGlyph(text, ...selection(), g));
  const backspace = () => apply(deleteLetter(text, ...selection()));

  const convert = (prev: string, next: string, at: number) => {
    const result = applyTanglish(prev, next, at, session.current);
    session.current = result.session;
    if (result.value === next) {
      setCaret(at);
      write(next);
    } else {
      apply(result);
    }
  };

  const onChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value, selectionStart } = event.target;
    // Phone keyboards compose a word before committing it; convert it then.
    if (mode === 'tanglish' && composingFrom.current === null) {
      convert(text, value, selectionStart);
    } else {
      setCaret(selectionStart);
      write(value);
    }
  };

  const onCompositionEnd = () => {
    const prev = composingFrom.current;
    composingFrom.current = null;
    const el = area.current;
    if (mode === 'tanglish' && prev !== null && el) convert(prev, el.value, el.selectionStart);
  };

  // In keyboard mode a physical keyboard follows the same layout.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mode !== 'keyboard' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Backspace') {
      event.preventDefault();
      backspace();
      return;
    }
    const key = event.key.toLowerCase();
    if (event.key.length !== 1 || !(key in LAYOUT.base || key in LAYOUT.vowels || key in LAYOUT.vowels_special)) return;
    event.preventDefault();
    glyph(glyphFor(key, event.key !== key)!);
  };

  const open = (next: LocalNote) => {
    session.current = null;
    setDoc(next);
    setCaret(next.body.length);
    setCopied(false);
    save(DOC_KEY, next.id);
  };

  const remove = () => {
    if (text && !window.confirm(t(uiLang, 'இந்த ஆவணத்தை நீக்கவா?', 'Delete this document?'))) return;
    const list = notes.filter((n) => n.id !== doc.id);
    setNotes(list);
    setSaved(saveNotes(list));
    open(list[0] ?? blankDoc());
  };

  const chooseMode = (next: InputMode) => {
    session.current = null;
    setMode(next);
    save(MODE_KEY, next);
  };

  const resize = (step: number) => {
    const next = SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(size) + step))] ?? 1;
    setSize(next);
    save(SIZE_KEY, String(next));
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      area.current?.select();
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${doc.title.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 40)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const unsavedNew = !notes.some((n) => n.id === doc.id);

  return (
    <div className="writer">
      <div className="writerBar">
        <select
          className="docSelect"
          aria-label={t(uiLang, 'ஆவணம்', 'Document')}
          value={doc.id}
          onChange={(event) => {
            const next = notes.find((n) => n.id === event.target.value);
            if (next) open(next);
          }}
        >
          {unsavedNew ? <option value={doc.id}>{t(uiLang, 'புதிய ஆவணம்', 'New document')}</option> : null}
          {notes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
        </select>
        <button type="button" className="ghostBtn small" onClick={() => open(blankDoc())}>
          ＋ {t(uiLang, 'புதிது', 'New')}
        </button>
        <button type="button" className="ghostBtn small" onClick={remove} disabled={unsavedNew}>
          {t(uiLang, 'நீக்கு', 'Delete')}
        </button>
      </div>

      <textarea
        ref={area}
        className="sheet"
        style={{ fontSize: `${size * 1.15}rem` }}
        lang="ta"
        value={text}
        aria-label={t(uiLang, 'எழுதும் பக்கம்', 'Writing page')}
        placeholder={t(uiLang, 'இங்கே எழுதுங்கள்…', 'Write here…')}
        inputMode={mode === 'keyboard' ? 'none' : 'text'}
        autoCapitalize="none"
        autoCorrect={mode === 'tanglish' ? 'off' : undefined}
        spellCheck={false}
        autoFocus
        onChange={onChange}
        onKeyDown={onKeyDown}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onCompositionStart={() => (composingFrom.current = text)}
        onCompositionEnd={onCompositionEnd}
      />

      {mode === 'tanglish' ? (
        <p className="writerStatus">
          aa → ஆ · ee → ஈ · th → த் · zh → ழ் · N → ண் · L → ள் · R → ற்
        </p>
      ) : null}

      <div className="suggestRow" lang="ta">
        {suggestions.map((word) => (
          <button
            type="button"
            className="suggestChip"
            key={word}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              session.current = null;
              apply(acceptSuggestion(text, selection()[0], word));
            }}
          >
            {word}
          </button>
        ))}
      </div>

      <div className="writerBar">
        <div className="langToggle" role="group" aria-label={t(uiLang, 'தட்டச்சு முறை', 'Typing mode')}>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={mode === m.id ? 'langBtn on' : 'langBtn'}
              aria-pressed={mode === m.id}
              onClick={() => chooseMode(m.id)}
            >
              {t(uiLang, m.ta, m.en)}
            </button>
          ))}
        </div>
        <span className="writerStatus" role="status">
          {t(uiLang, 'சொற்கள்', 'Words')}: {countWords(text)} ·{' '}
          {saved ? t(uiLang, 'இந்த உலாவியில் சேமிப்பு', 'Saved in this browser') : t(uiLang, 'சேமிக்க முடியவில்லை!', 'Could not save!')}
        </span>
        <div className="writerActions">
          <button type="button" className="ghostBtn small" aria-label={t(uiLang, 'சிறிய எழுத்து', 'Smaller text')} onClick={() => resize(-1)}>
            அ−
          </button>
          <button type="button" className="ghostBtn small" aria-label={t(uiLang, 'பெரிய எழுத்து', 'Larger text')} onClick={() => resize(1)}>
            அ+
          </button>
          <SpeakButton getText={() => text} />
          <button type="button" className="ghostBtn small" onClick={() => void copy()} disabled={!text}>
            {copied ? t(uiLang, '✓ நகலெடுத்தது', '✓ Copied') : t(uiLang, 'நகலெடு', 'Copy')}
          </button>
          <button type="button" className="ghostBtn small" onClick={download} disabled={!text}>
            {t(uiLang, 'பதிவிறக்கு', 'Download')}
          </button>
        </div>
      </div>

      {mode === 'keyboard' ? <OnScreenKeyboard onGlyph={glyph} onBackspace={backspace} /> : null}
    </div>
  );
}
