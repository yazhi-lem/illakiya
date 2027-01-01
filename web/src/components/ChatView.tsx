import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { FontDrawer } from './FontDrawer';
import { KeyDrawer } from './KeyDrawer';
import { Markdown } from './Markdown';
import { NotesDrawer } from './NotesDrawer';
import { SpeakButton } from './SpeakButton';
import { SwaramDrawer } from './SwaramDrawer';
import { streamChat, type ChatTurn } from '../lib/api';
import { askAvai, pulavarLabel, resolveAvaiBaseUrl } from '../lib/avai-client';
import { createNote, loadNotes, saveNotes, type LocalNote } from '../lib/notes';
import {
  TARGET_LANGUAGES,
  buildByokHeaders,
  completeWithDirectProvider,
  loadProviderConfig,
  providerBadgeLabel,
  saveProviderConfig,
  type ProviderConfig,
  type TargetLanguageCode,
} from '../lib/providers';
import { load, save } from '../lib/storage';
import { INTENT_LABELS, MAX_INPUT_CHARS, TOOLS, toolById } from '../lib/tools';
import { transliterateWord } from '../lib/translit';
import type { Intent, Message, Mode } from '../types';

const CHAT_KEY = 'illakiya.chat.v2';
const MAX_KEPT = 40;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function loadChat(): Message[] {
  try {
    const parsed = JSON.parse(load(CHAT_KEY, '[]')) as Message[];
    return Array.isArray(parsed) ? parsed.filter((m) => m && typeof m.content === 'string') : [];
  } catch {
    return [];
  }
}

function historyTurns(messages: Message[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (let i = 0; i + 1 < messages.length; i += 2) {
    const u = messages[i];
    const a = messages[i + 1];
    if (u.role !== 'user' || a.role !== 'assistant' || a.error || a.pending || a.avai || !a.content.trim()) continue;
    const used: Intent | 'auto' = a.intent ?? (u.mode === 'translit' ? 'clean' : u.mode);
    turns.push({ role: 'user', content: u.content, mode: used }, { role: 'assistant', content: a.content });
  }
  return turns;
}

type DrawerKind = 'none' | 'keys' | 'notes' | 'fonts' | 'swaram';

export default function ChatView({ onBack }: { onBack: () => void }) {
  const [messages, setMessages] = useState<Message[]>(loadChat);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState<Mode>('auto');
  const [targetLang, setTargetLang] = useState<TargetLanguageCode>('ta-IN');
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerKind>('none');
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(loadProviderConfig);
  const [notes, setNotes] = useState<LocalNote[]>(loadNotes);

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const sendAfterPaste = useRef(false);

  const activeTool = toolById(mode);
  const empty = messages.length === 0;
  const tooLong = draft.length > MAX_INPUT_CHARS;
  const targetMeta = TARGET_LANGUAGES.find((l) => l.code === targetLang) ?? TARGET_LANGUAGES[0];

  useEffect(() => {
    if (!busy) save(CHAT_KEY, JSON.stringify(messages.slice(-MAX_KEPT)));
  }, [messages, busy]);
  useEffect(() => {
    saveNotes(notes);
  }, [notes]);
  useEffect(() => () => abortRef.current?.abort(), []);

  useLayoutEffect(() => {
    const el = threadRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, window.innerHeight * 0.4)}px`;
  }, [draft, empty]);

  const patch = (id: string, change: (m: Message) => Partial<Message>) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));

  const updateProvider = (next: ProviderConfig) => {
    setProviderConfig(next);
    saveProviderConfig(next);
  };

  const send = async (text = draft, sendMode = mode) => {
    const content = text.trim();
    if (!content || busy || content.length > MAX_INPUT_CHARS) return;

    const userMsg: Message = { id: uid(), role: 'user', content, mode: sendMode };
    setDraft('');
    setMode('auto');
    stickToBottom.current = true;

    if (sendMode === 'translit') {
      const reply: Message = { id: uid(), role: 'assistant', content: transliterateWord(content), mode: sendMode };
      setMessages((prev) => [...prev, userMsg, reply]);
      return;
    }

    const replyId = uid();
    setMessages((prev) => [...prev, userMsg, { id: replyId, role: 'assistant', content: '', mode: sendMode, pending: true }]);

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    try {
      const useDirect = providerConfig.provider !== 'sarvam' && providerConfig.provider !== 'bhashini';
      if (useDirect) {
        const prompt =
          targetLang === 'ta-IN'
            ? `Respond in clean, grammatical Tamil (${sendMode} mode). Preserve facts and URLs.`
            : `Convert or answer the input in natural ${targetMeta.name} (${targetLang}).`;
        const out = await completeWithDirectProvider(providerConfig, prompt, content, controller.signal);
        patch(replyId, () => ({ content: out || '(Empty response)', pending: false }));
      } else {
        const contentForTarget =
          targetLang === 'ta-IN' ? content : `[Target language: ${targetMeta.name} (${targetLang})]\n${content}`;
        const turns: ChatTurn[] = [...historyTurns(messages), { role: 'user', content: contentForTarget, mode: sendMode }];
        await streamChat(
          turns,
          {
            onIntent: (intent, auto) => patch(replyId, () => ({ intent, auto })),
            onText: (delta) => patch(replyId, (m) => ({ content: m.content + delta })),
            onSearch: (q) => patch(replyId, (m) => ({ searches: [...(m.searches ?? []), q] })),
            onSources: (sources) => patch(replyId, () => ({ sources })),
            onNote: (note) => patch(replyId, () => ({ note })),
          },
          controller.signal,
          buildByokHeaders(providerConfig)
        );
        patch(replyId, () => ({ pending: false }));
      }
    } catch (err) {
      if (controller.signal.aborted) {
        patch(replyId, (m) => ({
          pending: false,
          note: m.content ? 'நிறுத்தப்பட்டது.' : undefined,
          error: m.content ? undefined : 'நிறுத்தப்பட்டது.',
        }));
      } else {
        patch(replyId, () => ({ pending: false, error: err instanceof Error ? err.message : 'பிழை. மீண்டும் முயலவும்.' }));
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const sendToAvai = async () => {
    const content = draft.trim();
    if (!content || busy) return;
    const baseUrl = resolveAvaiBaseUrl(providerConfig.avaiBaseUrl);
    const userMsg: Message = { id: uid(), role: 'user', content, mode: 'research' };
    const replyId = uid();
    setDraft('');
    stickToBottom.current = true;
    setMessages((prev) => [...prev, userMsg, { id: replyId, role: 'assistant', content: '', mode: 'research', pending: true }]);
    setBusy(true);
    try {
      const res = await askAvai({ message: content, baseUrl });
      patch(replyId, () => ({
        pending: false,
        content: res.response_text,
        avai: {
          poet: res.poet,
          workflow: String(res.workflow),
          evidenceStatus: res.evidence_status,
          isAbstained: res.is_abstained,
          abstentionReason: res.abstention_reason,
          citations: res.citations ?? [],
          muppalOverall: res.muppal?.overall,
          muppalFailed: res.muppal?.failed_gates,
        },
      }));
    } catch (err) {
      patch(replyId, () => ({
        pending: false,
        error: err instanceof Error ? err.message : 'Avai இணைப்புத் தோல்வி.',
      }));
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const stop = () => abortRef.current?.abort();

  const newChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setDraft('');
    setMode('auto');
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const handleChange = (value: string) => {
    setDraft(value);
    if (sendAfterPaste.current) {
      sendAfterPaste.current = false;
      void send(value, mode);
    }
  };

  const handlePaste = () => {
    const convert = mode === 'clean' || mode === 'translate' || mode === 'grammar' || mode === 'formal';
    if (!draft.trim() && convert && !busy) sendAfterPaste.current = true;
  };

  const copy = async (m: Message) => {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedId(m.id);
      window.setTimeout(() => setCopiedId((c) => (c === m.id ? null : c)), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  const saveMessageAsNote = (m: Message, idx: number) => {
    const prev = idx > 0 ? messages[idx - 1] : undefined;
    const note = createNote({
      body: m.content,
      sourceText: prev?.role === 'user' ? prev.content : undefined,
      lang: targetLang,
      tags: m.avai ? ['avai', m.avai.poet] : m.intent ? [m.intent] : [],
      citations: m.avai?.citations,
    });
    setNotes((curr) => [note, ...curr]);
    setSavedNoteId(m.id);
    window.setTimeout(() => setSavedNoteId((c) => (c === m.id ? null : c)), 1500);
  };

  const topTools = (
    <div className="topActions">
      <button type="button" className="ghostBtn small" onClick={() => setDrawer('swaram')}>
        சுவரம்
      </button>
      <button type="button" className="ghostBtn small" onClick={() => setDrawer('notes')}>
        குறிப்பு ({notes.length})
      </button>
      <button type="button" className="ghostBtn small" onClick={() => setDrawer('fonts')}>
        எழுத்துரு
      </button>
      <button type="button" className="ghostBtn small keyPill" onClick={() => setDrawer('keys')}>
        {providerBadgeLabel(providerConfig)}
      </button>
    </div>
  );

  const composer = (
    <div className="dock">
      <div className={tooLong ? 'composer over' : 'composer'}>
        <textarea
          ref={inputRef}
          value={draft}
          rows={empty ? 3 : 1}
          autoFocus
          lang="ta"
          aria-label="உங்கள் செய்தி"
          placeholder={empty ? 'எதையும் ஒட்டவும் அல்லது எழுதவும்… · Paste or write anything to convert' : 'தொடர்ந்து கேளுங்கள்… · Ask a follow-up'}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
        />
        <select
          className="langSelect"
          aria-label="Target language"
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value as TargetLanguageCode)}
          title="இலக்கு மொழி · Target language"
        >
          {TARGET_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        {busy ? (
          <button type="button" className="sendBtn" onClick={stop} aria-label="நிறுத்து · Stop" title="நிறுத்து">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="7" y="7" width="10" height="10" rx="2" />
            </svg>
          </button>
        ) : (
          <button
            type="button"
            className="sendBtn"
            onClick={() => void send()}
            disabled={!draft.trim() || tooLong}
            aria-label="அனுப்பு · Send"
            title="அனுப்பு (Enter)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        )}
      </div>

      <div className="chips" role="radiogroup" aria-label="முறை · Quick actions">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === mode}
            className={t.id === mode ? 'chip on' : 'chip'}
            onClick={() => {
              setMode(t.id);
              inputRef.current?.focus();
            }}
            title={t.hint}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          className="chip"
          onClick={() => setDrawer('swaram')}
          title="சுவரம் · தமிழ் எழுத்துக்கூட்டு, உருபன் மற்றும் வேர்ச்சொல் பகுப்பாய்வு"
        >
          சுவரம் · Swaram
        </button>
        <button
          type="button"
          className="chip"
          onClick={() => void sendToAvai()}
          disabled={!draft.trim() || busy}
          title="சங்க அவை / புலவர்களிடம் கேள் · Ask Yazhi Sangam Avai"
        >
          அவை · Avai
        </button>
      </div>
      <p className="hint">
        {tooLong ? `அதிகபட்சம் ${MAX_INPUT_CHARS.toLocaleString('ta-IN')} எழுத்துகள்.` : activeTool.hint}
      </p>
    </div>
  );

  const drawers = (
    <>
      {drawer === 'keys' ? (
        <KeyDrawer config={providerConfig} onSave={updateProvider} onClose={() => setDrawer('none')} />
      ) : null}
      {drawer === 'notes' ? (
        <NotesDrawer
          notes={notes}
          onSaveAll={setNotes}
          onLoadIntoComposer={(text) => {
            setDraft(text);
            inputRef.current?.focus();
          }}
          onClose={() => setDrawer('none')}
        />
      ) : null}
      {drawer === 'fonts' ? <FontDrawer onClose={() => setDrawer('none')} /> : null}
      {drawer === 'swaram' ? (
        <SwaramDrawer
          initialText={draft}
          onAskAvaiEtymology={(prompt) => {
            setDraft(prompt);
            inputRef.current?.focus();
          }}
          onClose={() => setDrawer('none')}
        />
      ) : null}
    </>
  );

  if (empty) {
    return (
      <main className="app home">
        <header className="homeBar"><button type="button" className="ghostBtn small" onClick={onBack}>
          ← முகப்பு
        </button>{topTools}</header>
        <section className="hero">
          <Logo size={52} />
          <h1>இலக்கியா</h1>
          <p className="lede">எதையும் ஒட்டி நல்ல தமிழில் மாற்றவும்.</p>
          <p className="ledeEn">Paste anything. Get clean Tamil or your chosen Indic language — BYOK, local notes & Avai.</p>
        </section>
        {composer}
        <footer className="byline">
          <span>யாழி</span> Yazhi · Indian AI BYOK
        </footer>
        {drawers}
      </main>
    );
  }

  return (
    <main className="app">
      <header className="bar">
        <div className="barLeft">
          <button type="button" className="ghostBtn small" onClick={onBack}>
            ← முகப்பு
          </button>
        </div>
        <div className="barBrand">
          <Logo size={28} />
          <span className="barName">இலக்கியா</span>
          <span className="barBy">by Yazhi</span>
        </div>
        <div className="barRight">
          {topTools}
          <button type="button" className="ghostBtn small" onClick={newChat}>
            + புதியது
          </button>
        </div>
      </header>

      <div
        className="thread"
        ref={threadRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <div className="threadInner">
          {messages.map((m, idx) =>
            m.role === 'user' ? (
              <div key={m.id} className="msg user">
                {m.mode !== 'auto' ? <span className="msgTool">{toolById(m.mode).label}</span> : null}
                <div className="bubble">{m.content}</div>
              </div>
            ) : (
              <article key={m.id} className="msg bot" lang="ta" aria-busy={m.pending}>
                {m.avai ? (
                  <span className="intent">
                    {pulavarLabel(m.avai.poet)} · {m.avai.isAbstained ? 'abstained' : m.avai.evidenceStatus}
                    {m.avai.muppalOverall !== undefined ? (m.avai.muppalOverall ? ' · முப்பால் ✓' : ' · முப்பால் !') : ''}
                  </span>
                ) : m.intent ? (
                  <span
                    className="intent"
                    title={m.auto ? 'தானாகக் கண்டறிந்தது · Detected automatically' : 'நீங்கள் தேர்ந்தெடுத்தது · Chosen by you'}
                  >
                    {m.auto ? <SparkIcon /> : null}
                    {INTENT_LABELS[m.intent]}
                  </span>
                ) : null}
                {m.searches?.length ? (
                  <ul className="searches" aria-label="இணையத் தேடல்">
                    {m.searches.map((q, i) => (
                      <li key={i}>
                        <SearchIcon /> {q || 'தேடுகிறது…'}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className={m.pending ? 'prose typing' : 'prose'}>
                  {m.content ? <Markdown text={m.content} /> : m.pending ? <span className="thinking">எழுதுகிறது…</span> : null}
                </div>
                {m.error ? <p className="err">{m.error}</p> : null}
                {m.note ? <p className="note">{m.note}</p> : null}
                {m.avai?.citations.length ? (
                  <div className="sources">
                    <span className="sourcesLabel">புலவர் ஆதாரங்கள்</span>
                    {m.avai.citations.map((c) => (
                      <span key={c.verse_id} className="citePill" title={[c.poem, c.tinai, c.poet].filter(Boolean).join(' · ')}>
                        {c.verse_id}
                      </span>
                    ))}
                  </div>
                ) : null}
                {m.sources?.length ? (
                  <div className="sources">
                    <span className="sourcesLabel">ஆதாரங்கள்</span>
                    {m.sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" title={s.title}>
                        {hostOf(s.url)}
                      </a>
                    ))}
                  </div>
                ) : null}
                {!m.pending && m.content ? (
                  <div className="actions">
                    <button type="button" className="ghostBtn small" onClick={() => void copy(m)}>
                      {copiedId === m.id ? '✓ நகலெடுத்தது' : 'நகலெடு'}
                    </button>
                    <button type="button" className="ghostBtn small" onClick={() => saveMessageAsNote(m, idx)}>
                      {savedNoteId === m.id ? '✓ சேமித்தது' : 'குறிப்பு'}
                    </button>
                    <SpeakButton getText={() => m.content} />
                  </div>
                ) : null}
              </article>
            )
          )}
        </div>
      </div>

      {composer}
      {drawers}
    </main>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function Logo({ size }: { size: number }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Yazhi">
      <rect width="48" height="48" rx="13" fill="var(--cobalt)" />
      <text
        x="24"
        y="31"
        textAnchor="middle"
        fontSize="20"
        fontWeight="700"
        fill="#fff"
        fontFamily="'Noto Sans Tamil', sans-serif"
      >
        யா
      </text>
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </svg>
  );
}
