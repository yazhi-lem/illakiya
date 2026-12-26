import { useMemo, useState } from 'react';
import { transliterateWord } from '../lib/translit';
import { t, type UiLang } from '../lib/ui';

export function QuickTypeView({ uiLang }: { uiLang: UiLang }) {
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);
  const output = useMemo(() => transliterateWord(input), [input]);

  const copy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="planeInner toolView">
      <section className="viewHead">
        <p className="kicker">{t(uiLang, 'எழுத்து', 'Quick Type')}</p>
        <h1>{t(uiLang, 'Tanglish → தமிழ்', 'Tanglish → Tamil')}</h1>
        <p className="viewLede">
          {t(
            uiLang,
            'ஆங்கில எழுத்தில் தமிழ் ஒலியை தட்டச்சு செய்யுங்கள் — உடனே தமிழ் எழுத்து. இணையம் தேவையில்லை.',
            'Type Tamil sounds in English letters and get Tamil script instantly. Works offline, no network needed.'
          )}
        </p>
      </section>

      <section className="panel">
        <label className="fieldLabel" htmlFor="quicktype-input">
          {t(uiLang, 'Tanglish உள்ளீடு', 'Tanglish input')}
        </label>
        <textarea
          id="quicktype-input"
          className="textArea"
          rows={3}
          value={input}
          lang="en"
          placeholder="vanakkam nanbargale…"
          onChange={(event) => setInput(event.target.value)}
        />
        <div className="sampleRow">
          <span className="mutedSmall">{t(uiLang, 'முயற்சிக்க:', 'Try:')}</span>
          {['vanakkam', 'nandri', 'thamizh', 'vanakkam nanbargale'].map((sample) => (
            <button key={sample} type="button" className="sampleChip" onClick={() => setInput(sample)}>
              {sample}
            </button>
          ))}
        </div>
      </section>

      <section className="resultCard">
        <div className="resultTop">
          <span className="pill live">{t(uiLang, 'தமிழ் எழுத்து', 'Tamil script')}</span>
          <span className="pill quiet">{t(uiLang, 'ஆஃப்லைன் · Offline', 'Offline')}</span>
        </div>
        {output ? (
          <>
            <p className="bigReading tamilOut" lang="ta">
              {output}
            </p>
            <div className="readActions">
              <button type="button" className="btn ghost" onClick={() => void copy()}>
                {copied ? t(uiLang, '✓ நகலெடுத்தது', '✓ Copied') : t(uiLang, 'நகலெடு', 'Copy')}
              </button>
            </div>
          </>
        ) : (
          <p className="emptyHint">
            {t(uiLang, 'மேலே Tanglish எழுதினால் இங்கே தமிழ் தோன்றும்.', 'Tamil appears here as you type Tanglish above.')}
          </p>
        )}
      </section>
    </div>
  );
}
