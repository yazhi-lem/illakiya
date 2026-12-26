import { useState } from 'react';
import {
  FIVE_GEOMETRY_SPECIMEN,
  OFL_MASTERS,
  THAMIZHA_CORPUS_SUMMARY,
  describeFontOffline,
  fontSpecToPreviewStyle,
  type FontDesignSpec,
} from '../lib/font-spec';

const STARTERS = [
  'கல்வெட்டு பாணி தடித்த எழுத்து',
  'Rounded playful Tamil for storybooks',
  'புத்தகம் வாசிக்க இதமான எழுத்து',
  'தலைப்புக்கான அகலமான தடித்த எழுத்து',
];

export function FontDrawer({
  onClose,
}: {
  onClose: () => void;
}) {
  const [prompt, setPrompt] = useState('கல்வெட்டு பாணி தடித்த எழுத்து');
  const [spec, setSpec] = useState<FontDesignSpec>(() => describeFontOffline('கல்வெட்டு பாணி தடித்த எழுத்து'));
  const [specimen, setSpecimen] = useState(FIVE_GEOMETRY_SPECIMEN);
  const [copied, setCopied] = useState(false);

  const generate = (text = prompt) => {
    setSpec(describeFontOffline(text));
    setCopied(false);
  };

  const copySpec = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="drawerBackdrop" role="dialog" aria-modal="true" aria-label="Font Studio">
      <div className="drawerCard wide">
        <div className="drawerHead">
          <div>
            <h2>எழுத்துருக் கூடம் · Tamil Font Studio</h2>
            <p className="drawerSub">
              {THAMIZHA_CORPUS_SUMMARY.repo}@{THAMIZHA_CORPUS_SUMMARY.pinnedCommit} plan: {THAMIZHA_CORPUS_SUMMARY.totalTtf} TTFs (
              {THAMIZHA_CORPUS_SUMMARY.oflCount} OFL-1.1 AI-eligible · {THAMIZHA_CORPUS_SUMMARY.gplCount} GPL read-only)
            </p>
          </div>
          <button type="button" className="ghostBtn small" onClick={onClose} aria-label="மூடு · Close">
            ✕
          </button>
        </div>

        <label className="field">
          <span>விவரித்து எழுத்துரு உருவாக்கு · Describe a Tamil font (Cycle 2 offline spec mapper)</span>
          <div className="fieldRow">
            <input
              type="text"
              value={prompt}
              placeholder="e.g. கல்வெட்டு பாணி / rounded storybook Tamil…"
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button type="button" className="primaryBtn" onClick={() => generate()}>
              உருவாக்கு
            </button>
          </div>
        </label>

        <div className="tagRow">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              className="chip small"
              onClick={() => {
                setPrompt(s);
                generate(s);
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="fontPreviewBox">
          <div className="fontPreviewMeta">
            <strong>{spec.generatedName}</strong>
            <span>
              Base: {OFL_MASTERS.find((m) => m.id === spec.baseMasterId)?.label} · OFL-1.1
            </span>
          </div>
          <p className="fontPreviewText" style={fontSpecToPreviewStyle(spec)}>
            {specimen}
          </p>
          <p className="fontRationale">{spec.rationaleTa}</p>
        </div>

        <label className="field">
          <span>5-Geometry Tamil specimen test text</span>
          <input type="text" value={specimen} onChange={(e) => setSpecimen(e.target.value)} />
        </label>

        <div className="drawerFoot">
          <span className="drawerMeta">
            w:{spec.weight} · x:{spec.widthScale} · slant:{spec.slantDeg}° · radius:{spec.cornerRadius}
          </span>
          <button type="button" className="ghostBtn small" onClick={() => void copySpec()}>
            {copied ? '✓ Spec copied' : 'Copy FontDesignSpec JSON'}
          </button>
        </div>
      </div>
    </div>
  );
}
