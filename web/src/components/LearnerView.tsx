import { useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_META, LANGUAGE_ORDER, type IndicLang, type LanguageChoice } from '../lib/indic';
import { buildLearnerReading } from '../lib/examine';
import { requestSarvamRomanize, type SarvamStatus } from '../lib/sarvam-client';
import { t, type UiLang } from '../lib/ui';

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function LearnerView({ uiLang, status }: { uiLang: UiLang; status: SarvamStatus | null }) {
  const [text, setText] = useState('');
  const [choice, setChoice] = useState<LanguageChoice>('auto');
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState('');
  const [sarvamReading, setSarvamReading] = useState<string | null>(null);
  const [sarvamNote, setSarvamNote] = useState('');
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => recRef.current?.stop(), []);

  const reading = useMemo(() => buildLearnerReading(text, choice), [text, choice]);
  const readingLang = reading.language;

  useEffect(() => {
    setSarvamReading(null);
    setSarvamNote('');
    if (!status?.configured || !reading.hasIndicScript || !readingLang || reading.input.length > 1500) {
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void requestSarvamRomanize(reading.input, readingLang as IndicLang, controller.signal)
        .then((result) => {
          if (cancelled) return;
          setSarvamReading(result.text);
          setSarvamNote('');
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          const message = error instanceof Error ? error.message : 'Sarvam unavailable';
          setSarvamNote(
            t(
              uiLang,
              `உள்ளூர் படிப்பு காட்டப்படுகிறது (${message}).`,
              `Showing the offline reading (${message}).`
            )
          );
        });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [reading.input, reading.hasIndicScript, readingLang, status?.configured, uiLang]);

  const toggleSpeech = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setSpeechNote(
        t(
          uiLang,
          'இந்த உலாவியில் குரல் அறிதல் இல்லை — தட்டச்சு செய்யலாம்.',
          'Speech recognition is not available in this browser — type instead.'
        )
      );
      return;
    }
    const rec = new Ctor();
    recRef.current = rec;
    rec.lang = choice === 'auto' ? 'ta-IN' : LANGUAGE_META[choice].bcp47;
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const alt = event.results[i][0];
        if (alt) transcript += alt.transcript;
      }
      if (transcript.trim()) setText(transcript.trim());
      setSpeechNote('');
    };
    rec.onerror = (event) => {
      setListening(false);
      setSpeechNote(
        t(
          uiLang,
          `குரல் பிழை (${event.error ?? 'unknown'}) — தட்டச்சு செய்யலாம்.`,
          `Speech error (${event.error ?? 'unknown'}) — you can type instead.`
        )
      );
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
      setListening(true);
      setSpeechNote('');
    } catch {
      setListening(false);
      setSpeechNote(t(uiLang, 'குரல் தொடங்க முடியவில்லை — தட்டச்சு செய்யலாம்.', 'Could not start speech — type instead.'));
    }
  };

  const displayRoman = sarvamReading ?? reading.roman;
  const providerBadge = sarvamReading
    ? t(uiLang, 'Sarvam படிப்பு', 'Sarvam reading')
    : status?.configured && reading.hasIndicScript
      ? t(uiLang, 'Sarvam தயார் · உள்ளூர் காட்டப்படுகிறது', 'Sarvam configured · offline showing')
      : t(uiLang, 'ஆஃப்லைன் · Offline', 'Offline');

  return (
    <div className="planeInner toolView">
      <section className="viewHead">
        <p className="kicker">{t(uiLang, 'கற்றுக்கொள்', 'Learner mode')}</p>
        <h1>{t(uiLang, 'எழுத்தைப் படித்து மகிழுங்கள்', 'Read it out, fast')}</h1>
        <p className="viewLede">
          {t(
            uiLang,
            'தமிழ், இந்தியம், తెలుగు, മലയാളം, ಕನ್ನಡ, বাংলা — எந்த எழுத்தையும் ஆங்கில எழுத்தில் படியுங்கள். தட்டச்சு செய்யுங்கள் அல்லது பேசுங்கள்; ஒரு வரி டேக்கிளைன் உங்களுக்கு உதவும்.',
            'Tamil, Hindi, Telugu, Malayalam, Kannada or Bengali — turn any of them into English-writing reading. Type or speak, and get a one-line tagline to speed up learning.'
          )}
        </p>
      </section>

      <section className="panel">
        <label className="fieldLabel" htmlFor="learner-text">
          {t(uiLang, 'உரையை இங்கே எழுதுங்கள் அல்லது ஒட்டுங்கள்', 'Type or paste text here')}
        </label>
        <textarea
          id="learner-text"
          className="textArea"
          rows={4}
          value={text}
          lang={reading.languageMeta?.bcp47 ?? (choice === 'auto' ? 'ta' : choice)}
          placeholder={t(uiLang, 'எ.கா. வணக்கம் நண்பன் · नमस्ते · నమస్కారం', 'e.g. வணக்கம் நண்பன் · नमस्ते · నమస్కారం')}
          onChange={(event) => setText(event.target.value)}
        />

        <div className="rowWrap">
          <label className="selectWrap" htmlFor="learner-lang">
            <span className="fieldLabel smallLabel">{t(uiLang, 'மொழி', 'Language')}</span>
            <select
              id="learner-lang"
              value={choice}
              onChange={(event) => setChoice(event.target.value as LanguageChoice)}
            >
              <option value="auto">{t(uiLang, 'தானியங்கு கண்டறி · Auto-detect', 'Auto-detect')}</option>
              {LANGUAGE_ORDER.map((lang) => (
                <option key={lang} value={lang}>
                  {LANGUAGE_META[lang].nativeName} · {LANGUAGE_META[lang].englishName}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className={listening ? 'btn listening' : 'btn'}
            onClick={toggleSpeech}
            aria-pressed={listening}
          >
            {listening ? t(uiLang, '⏹ நிறுத்து', '⏹ Stop') : t(uiLang, '🎤 பேசுங்கள்', '🎤 Speak')}
          </button>

          {text ? (
            <button type="button" className="btn ghost" onClick={() => setText('')}>
              {t(uiLang, 'அழி', 'Clear')}
            </button>
          ) : null}
        </div>

        {speechNote ? <p className="noteLine">{speechNote}</p> : null}

        <div className="sampleRow">
          <span className="mutedSmall">{t(uiLang, 'முயற்சிக்க:', 'Try:')}</span>
          {LANGUAGE_ORDER.map((lang) => (
            <button
              key={lang}
              type="button"
              className="sampleChip"
              onClick={() => {
                setText(LANGUAGE_META[lang].sample);
                setChoice(lang);
                setSpeechNote('');
              }}
            >
              {LANGUAGE_META[lang].nativeName}
            </button>
          ))}
        </div>
      </section>

      {reading.input ? (
        <section className="resultCard" aria-live="polite">
          <div className="resultTop">
            <span className="pill live">
              {reading.languageMeta
                ? `${reading.languageMeta.englishName} · ${reading.languageMeta.nativeName}`
                : t(uiLang, 'ஆங்கில எழுத்துகள்', 'English letters')}
            </span>
            <span className="pill quiet">{providerBadge}</span>
          </div>

          {reading.mismatch && reading.languageMeta ? (
            <p className="noteLine warn">
              {t(
                uiLang,
                `நீங்கள் ${LANGUAGE_META[reading.requested as IndicLang].englishName} தேர்ந்தெடுத்தீர்கள், ஆனால் உரை ${reading.languageMeta.englishName} எழுத்தில் உள்ளது — ${reading.languageMeta.englishName} படிப்பு காட்டப்படுகிறது.`,
                `You picked ${LANGUAGE_META[reading.requested as IndicLang].englishName}, but the text is in ${reading.languageMeta.englishName} script — showing the ${reading.languageMeta.englishName} reading.`
              )}
            </p>
          ) : null}

          {!reading.hasIndicScript ? (
            <>
              <p className="readingLabel">{t(uiLang, 'ஆங்கில எழுத்துகளே உள்ளன', 'Already English letters')}</p>
              <p className="bigReading latin">{displayRoman}</p>
              <p className="tagline">✨ {reading.tagline}</p>
            </>
          ) : (
            <>
              <p className="readingLabel">{t(uiLang, 'ஆங்கில எழுத்தில் படியுங்கள்', 'Read it in English writing')}</p>
              <p className="bigReading" lang="en">
                {displayRoman}
              </p>
              {sarvamReading && sarvamReading !== reading.roman ? (
                <p className="mutedSmall">
                  {t(uiLang, 'உள்ளூர்:', 'Local:')} {reading.roman}
                </p>
              ) : null}
              <p className="tagline">✨ {reading.tagline}</p>
            </>
          )}

          {reading.words.some((w) => w.script) ? (
            <div className="wordList">
              {reading.words
                .filter((w) => w.script)
                .map((word) => (
                  <div className="wordRow" key={word.text}>
                    <span className="wordSource" lang={LANGUAGE_META[word.script as IndicLang].bcp47}>
                      {word.text}
                    </span>
                    <span className="wordReading">{word.reading}</span>
                    <span className="wordMeaning">
                      {word.meaning ?? (word.known ? '' : t(uiLang, 'புதிய சொல்', 'new word'))}
                    </span>
                  </div>
                ))}
            </div>
          ) : null}

          {reading.scriptTips.length ? <p className="tipLine">💡 {reading.scriptTips[0]}</p> : null}
          {sarvamNote ? <p className="noteLine">{sarvamNote}</p> : null}
        </section>
      ) : (
        <p className="emptyHint">
          {t(
            uiLang,
            'மேலே ஒரு சொல் அல்லது வாக்கியம் எழுதுங்கள் — ஆங்கில எழுத்துப் படிப்பும் ஒரு வரி டேக்கிளைனும் இங்கே தோன்றும்.',
            'Type a word or sentence above — its English-writing reading and a one-line tagline will appear here.'
          )}
        </p>
      )}
    </div>
  );
}
