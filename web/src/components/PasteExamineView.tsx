import { useMemo, useState } from 'react';
import { LANGUAGE_META, type IndicLang } from '../lib/indic';
import { ANALOGY_DISCLAIMER, examineText } from '../lib/examine';
import { t, type UiLang } from '../lib/ui';

const SAMPLES: { label: string; text: string }[] = [
  { label: 'தமிழ்', text: 'வணக்கம் நண்பன்! தமிழ் கதை.' },
  { label: 'हिन्दी', text: 'नमस्ते दोस्त, पानी कहाँ है?' },
  { label: 'తెలుగు', text: 'నమస్కారం స్నేహితుడు, నీళ్ళు ఇల్లు.' },
  { label: 'മലയാളം', text: 'നമസ്കാരം സുഹൃത്ത്, വീട് എവിടെ?' },
  { label: 'ಕನ್ನಡ', text: 'ನಮಸ್ಕಾರ ಸ್ನೇಹಿತ, ನೀರು ಮನೆ.' },
  { label: 'বাংলা', text: 'নমস্কার বন্ধু, জল কোথায়?' },
];

export function PasteExamineView({ uiLang }: { uiLang: UiLang }) {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const exam = useMemo(() => examineText(text), [text]);

  const copyReading = async () => {
    if (!exam) return;
    try {
      await navigator.clipboard.writeText(exam.roman);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="planeInner toolView">
      <section className="viewHead">
        <p className="kicker">{t(uiLang, 'ஒட்டிப் பார்', 'Paste → Examine → Analogy')}</p>
        <h1>{t(uiLang, 'உரையை ஒட்டுங்கள், பிரித்துப் பாருங்கள்', 'Paste it, pick it apart')}</h1>
        <p className="viewLede">
          {t(
            uiLang,
            'எந்த இந்திய மொழி உரையையும் ஒட்டுங்கள்: மொழி, ஆங்கில எழுத்துப் படிப்பு, சொற்கள், பாதுகாப்பான எழுத்து/இலக்கணக் குறிப்புகள், ஒப்புமைகள் — எல்லாம் இணையம் இல்லாமலும்.',
            'Paste any Indic-language text: language, English-writing reading, words, safe script/pattern notes and analogy suggestions — all offline-first.'
          )}
        </p>
      </section>

      <section className="panel">
        <label className="fieldLabel" htmlFor="examine-text">
          {t(uiLang, 'இங்கே ஒட்டுங்கள்', 'Paste content here')}
        </label>
        <textarea
          id="examine-text"
          className="textArea"
          rows={5}
          value={text}
          placeholder={t(
            uiLang,
            'எ.கா. வணக்கம் நண்பன்! தமிழ் கதை. · नमस्ते दोस्त · నమస్కారం…',
            'e.g. வணக்கம் நண்பன்! · नमस्ते दोस्त · నమస్కారం…'
          )}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="sampleRow">
          <span className="mutedSmall">{t(uiLang, 'மாதிரி:', 'Samples:')}</span>
          {SAMPLES.map((sample) => (
            <button key={sample.label} type="button" className="sampleChip" onClick={() => setText(sample.text)}>
              {sample.label}
            </button>
          ))}
          {text ? (
            <button type="button" className="sampleChip clearChip" onClick={() => setText('')}>
              {t(uiLang, 'அழி', 'Clear')}
            </button>
          ) : null}
        </div>
      </section>

      {!exam ? (
        <p className="emptyHint">
          {t(
            uiLang,
            'ஒரு வாக்கியம் ஒட்டுங்கள் — மொழி கண்டறிதல், ஆங்கில எழுத்துப் படிப்பு, சொற்கள், குறிப்புகள், ஒப்புமைகள் இங்கே வரும்.',
            'Paste a sentence — language detection, reading, words, notes and analogies will show up here.'
          )}
        </p>
      ) : (
        <>
          <section className="resultCard" aria-live="polite">
            <div className="resultTop">
              <span className="pill live">
                {exam.languageMeta
                  ? `${exam.languageMeta.englishName} · ${exam.languageMeta.nativeName} · ${Math.round(exam.confidence * 100)}%`
                  : t(uiLang, 'இந்திய எழுத்து இல்லை · Latin', 'No Indic script · Latin')}
              </span>
              <span className="pill quiet">{t(uiLang, 'ஆஃப்லைன் · deterministic', 'Offline · deterministic')}</span>
              {exam.mixedLatin ? <span className="pill quiet">{t(uiLang, 'கலவை · Mixed', 'Mixed')}</span> : null}
            </div>

            <p className="readingLabel">{t(uiLang, 'ஆங்கில எழுத்தில் படிப்பு', 'English-writing reading')}</p>
            <p className="bigReading" lang="en">
              {exam.roman}
            </p>
            <p className="tagline">✨ {exam.tagline}</p>

            <div className="readActions">
              <button type="button" className="btn ghost" onClick={() => void copyReading()}>
                {copied ? t(uiLang, '✓ நகலெடுத்தது', '✓ Copied') : t(uiLang, 'படிப்பை நகலெடு', 'Copy reading')}
              </button>
            </div>

            <div className="statGrid">
              <div className="statBox">
                <span className="statNum">{exam.wordCount}</span>
                <span className="statLabel">{t(uiLang, 'சொற்கள்', 'words')}</span>
              </div>
              <div className="statBox">
                <span className="statNum">{exam.uniqueWordCount}</span>
                <span className="statLabel">{t(uiLang, 'தனிச்சொற்கள்', 'unique')}</span>
              </div>
              <div className="statBox">
                <span className="statNum">{exam.graphemeCount}</span>
                <span className="statLabel">{t(uiLang, 'எழுத்துகள்', 'graphemes')}</span>
              </div>
              <div className="statBox">
                <span className="statNum">{exam.sentenceCount}</span>
                <span className="statLabel">{t(uiLang, 'வாக்கியங்கள்', 'sentences')}</span>
              </div>
            </div>
          </section>

          <div className="twoCol">
            <section className="resultCard">
              <h2 className="cardTitle">{t(uiLang, 'சொற்கள்', 'Words')}</h2>
              {exam.words.length ? (
                <div className="wordList">
                  {exam.words.slice(0, 16).map((word) => (
                    <div className="wordRow" key={word.text}>
                      <span
                        className="wordSource"
                        lang={word.script ? LANGUAGE_META[word.script as IndicLang].bcp47 : undefined}
                      >
                        {word.text}
                      </span>
                      <span className="wordReading">{word.reading}</span>
                      <span className="wordMeaning">
                        {word.meaning ?? (word.script ? t(uiLang, 'புதிய சொல்', 'new word') : 'Latin')}
                        {word.count > 1 ? ` ×${word.count}` : ''}
                      </span>
                    </div>
                  ))}
                  {exam.words.length > 16 ? (
                    <p className="mutedSmall">
                      {t(
                        uiLang,
                        `+ மேலும் ${exam.words.length - 16} சொற்கள்`,
                        `+ ${exam.words.length - 16} more words`
                      )}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mutedSmall">{t(uiLang, 'சொற்கள் இல்லை.', 'No words found.')}</p>
              )}
            </section>

            <section className="resultCard">
              <h2 className="cardTitle">{t(uiLang, 'முக்கியச் சொற்கள்', 'Key terms')}</h2>
              {exam.keyTerms.length ? (
                <div className="wordList">
                  {exam.keyTerms.map((word) => (
                    <div className="wordRow" key={word.text}>
                      <span className="wordSource" lang={LANGUAGE_META[word.script as IndicLang].bcp47}>
                        {word.text}
                      </span>
                      <span className="wordReading">{word.reading}</span>
                      <span className="wordMeaning">
                        {word.meaning}
                        {word.count > 1 ? ` ×${word.count}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mutedSmall">
                  {t(
                    uiLang,
                    'இந்த உரையில் எளிய சொற்களஞ்சியம் அறிந்த சொற்கள் இல்லை — புதிய சொற்களாகக் கற்போம்!',
                    'No starter-glossary words matched — treat these as new words to learn!'
                  )}
                </p>
              )}

              <h2 className="cardTitle spacedTitle">{t(uiLang, 'எழுத்து & இலக்கணக் குறிப்புகள்', 'Pattern notes')}</h2>
              <ul className="noteList">
                {exam.notes.map((note, index) => (
                  <li key={index} className={`noteItem note-${note.kind}`}>
                    <span className="noteKind">{note.kind}</span>
                    <span>{note.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="resultCard analogyCard">
            <div className="cardTitleRow">
              <h2 className="cardTitle">{t(uiLang, 'ஒப்புமைகள்', 'Analogies')}</h2>
              <span className="pill quiet">{t(uiLang, 'பரிந்துரை · Suggestion', 'Suggestion only')}</span>
            </div>
            <p className="disclaimer">⚠️ {ANALOGY_DISCLAIMER}</p>
            {exam.analogies.length ? (
              <ul className="analogyList">
                {exam.analogies.map((analogy, index) => (
                  <li key={index} className="analogyItem">
                    <span className="noteKind">{analogy.kind.replace('-', ' ')}</span>
                    <span>{analogy.text}</span>
                    {analogy.word ? (
                      <span className="analogyFor">
                        {analogy.word} → {analogy.reading}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mutedSmall">
                {t(uiLang, 'இப்போதைக்கு ஒப்புமைகள் இல்லை.', 'No analogies yet for this input.')}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
