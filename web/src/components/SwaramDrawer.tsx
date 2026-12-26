import { useMemo, useState } from 'react';
import { analyzeText } from '../lib/swaram';

const SAMPLES = ['படித்துக்கொண்டிருந்தேன்', 'மரங்களில்', 'யாதும் ஊரே யாவரும் கேளிர்', 'இலக்கியா'];

export function SwaramDrawer({
  initialText,
  onAskAvaiEtymology,
  onClose,
}: {
  initialText: string;
  onAskAvaiEtymology: (word: string) => void;
  onClose: () => void;
}) {
  const [input, setInput] = useState(initialText.trim() || 'படித்துக்கொண்டிருந்தேன்');
  const analyses = useMemo(() => analyzeText(input), [input]);

  return (
    <div className="drawerBackdrop" role="dialog" aria-modal="true" aria-label="Swaram Grapheme & Etymology Breakdown">
      <div className="drawerCard wide">
        <div className="drawerHead">
          <div>
            <h2>சுவரம் · Grapheme &amp; Morphology Breakdown</h2>
            <p className="drawerSub">
              Offline Layer A akshara &amp; suffix analysis aligned with <code>adhan_slm</code> Swaram tokenizer + Tholkappiyam rules.
            </p>
          </div>
          <button type="button" className="ghostBtn small" onClick={onClose} aria-label="மூடு · Close">
            ✕
          </button>
        </div>

        <label className="field">
          <span>தமிழ்ச் சொல் அல்லது தொடர் · Word or phrase</span>
          <input
            type="text"
            value={input}
            placeholder="படித்துக்கொண்டிருந்தேன்…"
            onChange={(e) => setInput(e.target.value)}
          />
        </label>

        <div className="tagRow">
          {SAMPLES.map((s) => (
            <button key={s} type="button" className="chip small" onClick={() => setInput(s)}>
              {s}
            </button>
          ))}
        </div>

        <div className="swaramList">
          {analyses.length === 0 ? (
            <p className="emptyNotes">பகுப்பாய்வு செய்ய ஒரு தமிழ்ச் சொல்லை உள்ளிடவும்.</p>
          ) : (
            analyses.map((item, idx) => (
              <article key={`${item.word}-${idx}`} className="swaramCard">
                <div className="swaramHead">
                  <div>
                    <strong className="swaramWord">{item.word}</strong>
                    <span className="drawerMeta">
                      {' '}
                      · {item.aksharas.length} aksharas ·{' '}
                      {item.suffix ? (
                        <>
                          stem <code>{item.stem}</code> + suffix <code>{item.suffix}</code> ({item.suffixRole})
                        </>
                      ) : (
                        'no inflectional suffix stripped'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="ghostBtn tiny"
                    onClick={() => {
                      onAskAvaiEtymology(`"${item.word}" என்ற சொல்லின் வேர்ச்சொல், இலக்கணப் பகுப்பாய்வு மற்றும் சங்க இலக்கிய ஆட்சியை ஆதாரங்களுடன் கூறவும்.`);
                      onClose();
                    }}
                  >
                    Ask Avai Etymology →
                  </button>
                </div>

                <div className="aksharaGrid">
                  {item.aksharas.map((u, i) => (
                    <div key={`${u.glyph}-${i}`} className={`aksharaTile cls-${u.cls}`}>
                      <span className="akGlyph">{u.glyph}</span>
                      <span className="akParts">{u.parts.join(' + ')}</span>
                      <span className="akCls">{u.cls}</span>
                      <span className="akCode">{u.codePoints}</span>
                    </div>
                  ))}
                </div>

                {item.sandhiHint ? <p className="noteMeta">புணர்ச்சி குறிப்பு: {item.sandhiHint}</p> : null}
              </article>
            ))
          )}
        </div>

        <p className="drawerSub">
          Note: Structural stem/suffix splits run deterministically offline (<code>adhan/swaram</code>). For attested Sangam root etymology with verse citations, click <strong>Ask Avai Etymology →</strong> (Tholkappiyar / Kapilar).
        </p>
      </div>
    </div>
  );
}
