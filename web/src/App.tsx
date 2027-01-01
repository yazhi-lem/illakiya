import { useEffect, useRef, useState } from 'react';
import ChatView from './components/ChatView';
import { HomeView } from './components/HomeView';
import { LearnerView } from './components/LearnerView';
import { PasteExamineView } from './components/PasteExamineView';
import { SarvamStatusView } from './components/SarvamStatusView';
import { WriterView } from './components/WriterView';
import { fetchSarvamStatus, type SarvamStatus } from './lib/sarvam-client';
import { t, type UiLang } from './lib/ui';
import type { PlaneView } from './types';

const VIEW_TITLES: Record<Exclude<PlaneView, 'write' | 'home' | 'chat'>, { ta: string; en: string }> = {
  learner: { ta: 'கற்றுக்கொள்', en: 'Learner' },
  examine: { ta: 'ஒட்டிப் பார்', en: 'Paste → Examine → Analogy' },
  sarvam: { ta: 'சர்வம் நிலை', en: 'Sarvam status' },
};

export default function App() {
  const [view, setView] = useState<PlaneView>('write');
  const [uiLang, setUiLang] = useState<UiLang>('ta');
  const [status, setStatus] = useState<SarvamStatus | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetchSarvamStatus(controller.signal).then(setStatus);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [view]);

  const refreshStatus = async () => {
    setStatus(await fetchSarvamStatus());
  };

  if (view === 'chat') {
    return (
      <ChatView
        onBack={() => {
          setView('home');
        }}
      />
    );
  }

  const toolTitle = view === 'write' || view === 'home' || view === 'sarvam' ? null : VIEW_TITLES[view];

  return (
    <main className="app plane">
      <header className="planeBar">
        <div className="barLeft">
          {view === 'home' ? (
            <button type="button" className="ghostBtn small" onClick={() => setView('write')}>
              ← {t(uiLang, 'எழுது', 'Write')}
            </button>
          ) : view !== 'write' ? (
            <button type="button" className="ghostBtn small" onClick={() => setView('home')}>
              ← {t(uiLang, 'கருவிகள்', 'Tools')}
            </button>
          ) : null}
          <div className="barBrand">
            <Logo size={28} />
            <span className="barName">இலக்கியா</span>
            {view === 'home' || view === 'write' ? (
              <span className="barBy">{t(uiLang, 'யாழி · தமிழ் முதலில்', 'by Yazhi · Tamil first')}</span>
            ) : toolTitle ? (
              <span className="barBy">· {t(uiLang, toolTitle.ta, toolTitle.en)}</span>
            ) : view === 'sarvam' ? (
              <span className="barBy">· {t(uiLang, 'சர்வம் நிலை', 'Sarvam status')}</span>
            ) : null}
          </div>
        </div>
        {view === 'write' ? (
          <button type="button" className="ghostBtn small toolsBtn" onClick={() => setView('home')}>
            {t(uiLang, 'கருவிகள்', 'Tools')}
          </button>
        ) : null}
        <div className="langToggle" role="group" aria-label="Interface language">
          <button
            type="button"
            className={uiLang === 'ta' ? 'langBtn on' : 'langBtn'}
            aria-pressed={uiLang === 'ta'}
            onClick={() => setUiLang('ta')}
          >
            தமிழ்
          </button>
          <button
            type="button"
            className={uiLang === 'en' ? 'langBtn on' : 'langBtn'}
            aria-pressed={uiLang === 'en'}
            onClick={() => setUiLang('en')}
          >
            English
          </button>
        </div>
      </header>
      <div className={view === 'write' ? 'planeScroll writerScroll' : 'planeScroll'} ref={scrollRef}>
        {view === 'write' ? <WriterView uiLang={uiLang} /> : null}
        {view === 'home' ? <HomeView uiLang={uiLang} onOpen={setView} status={status} /> : null}
        {view === 'learner' ? <LearnerView uiLang={uiLang} status={status} /> : null}
        {view === 'examine' ? <PasteExamineView uiLang={uiLang} /> : null}
        {view === 'sarvam' ? (
          <SarvamStatusView uiLang={uiLang} status={status} onRefresh={refreshStatus} />
        ) : null}
      </div>
    </main>
  );
}

/** Yazhi mark: cobalt tile with யா. */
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
