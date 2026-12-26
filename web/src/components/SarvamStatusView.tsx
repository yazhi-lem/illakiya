import { useState } from 'react';
import { probeSarvamConnection, type SarvamStatus } from '../lib/sarvam-client';
import { t, type UiLang } from '../lib/ui';

export function SarvamStatusView({
  uiLang,
  status,
  onRefresh,
}: {
  uiLang: UiLang;
  status: SarvamStatus | null;
  onRefresh: () => Promise<void>;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [probing, setProbing] = useState(false);
  const [probe, setProbe] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = async () => {
    setRefreshing(true);
    setProbe(null);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const runProbe = async () => {
    setProbing(true);
    setProbe(null);
    try {
      const result = await probeSarvamConnection('ta');
      setProbe({
        ok: true,
        text: `${result.latencyMs}ms · ${result.field}${result.text ? ` · “${result.text}”` : ''}`,
      });
    } catch (error) {
      setProbe({ ok: false, text: error instanceof Error ? error.message : 'Probe failed.' });
    } finally {
      setProbing(false);
    }
  };

  if (!status) {
    return (
      <div className="planeInner toolView">
        <section className="viewHead">
          <p className="kicker">{t(uiLang, 'சர்வம் நிலை', 'Sarvam status')}</p>
          <h1>{t(uiLang, 'சரிபார்க்கிறது…', 'Checking provider status…')}</h1>
        </section>
        <p className="emptyHint">{t(uiLang, 'ஒரு நிமிடம்…', 'One moment…')}</p>
      </div>
    );
  }

  return (
    <div className="planeInner toolView">
      <section className="viewHead">
        <p className="kicker">{t(uiLang, 'சர்வம் நிலை', 'Sarvam status')}</p>
        <h1>{t(uiLang, 'இணைப்பு இருக்கா, இல்லையா?', 'Is the live provider connected?')}</h1>
        <p className="viewLede">
          {t(
            uiLang,
            'Sarvam இணைக்கப்பட்டிருந்தால் ஆங்கில எழுத்துப் படிப்பு மேலும் சிறப்பாகும்; இல்லையென்றால் உள்ளூர் இயந்திரம் அப்படியே வேலை செய்யும். எந்த ரகசியமும் இங்கே காட்டப்படாது.',
            'When Sarvam is connected, readings can be refined live; when not, the local engine keeps working. No secret is ever shown here.'
          )}
        </p>
      </section>

      <section className={status.configured ? 'resultCard statusCard live' : 'resultCard statusCard'}>
        <div className="resultTop">
          <span className={status.configured ? 'pill live' : 'pill quiet'}>
            {status.configured
              ? t(uiLang, 'இணைக்கப்பட்டது · Live', 'Configured · Live')
              : t(uiLang, 'ஆஃப்லைன் · Offline', 'Offline · local fallback')}
          </span>
          <span className="pill quiet">
            {status.reachable
              ? t(uiLang, 'நிலை முகவரி பதிலளிக்கிறது', 'Status endpoint responded')
              : t(uiLang, 'நிலை முகவரி கிடைக்கவில்லை', 'Status endpoint unreachable')}
          </span>
        </div>

        {status.configured ? (
          <p className="tagline">
            ✅ {t(uiLang, 'SARVAM_API_KEY உள்ளது — Learner மற்றும் Examine படிப்பு Sarvam-ஆல் மேம்படும்.', 'SARVAM_API_KEY is present — learner readings can be refined with Sarvam.')}
          </p>
        ) : (
          <>
            <p className="tagline">
              🛟{' '}
              {t(
                uiLang,
                'SARVAM_API_KEY இல்லை — போலி “பாஸ்” இல்லை. எல்லாக் கருவிகளும் ஆஃப்லைன் இயந்திரத்தில் இயங்குகின்றன.',
                'No SARVAM_API_KEY configured — no fake pass here. Every tool runs on the deterministic offline engine.'
              )}
            </p>
            <p className="noteLine">
              {t(
                uiLang,
                'இயக்க: web/.dev.vars அல்லது Cloudflare Pages secrets-இல் SARVAM_API_KEY அமைக்கவும். விருப்பம்: SARVAM_BASE_URL, SARVAM_MODEL, SARVAM_TRANSLATE_MODEL, SARVAM_TRANSLITERATE_MODEL.',
                'To enable: set SARVAM_API_KEY in web/.dev.vars or Cloudflare Pages secrets. Optional: SARVAM_BASE_URL, SARVAM_MODEL, SARVAM_TRANSLATE_MODEL, SARVAM_TRANSLITERATE_MODEL.'
              )}
            </p>
          </>
        )}

        <dl className="statusGrid">
          <div>
            <dt>{t(uiLang, 'முறை', 'Mode')}</dt>
            <dd>{status.mode}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'முகவரி', 'Endpoint host')}</dt>
            <dd>{status.baseUrlHost}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'அரட்டை மாதிரி', 'Chat model')}</dt>
            <dd>{status.chatModel}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'மொழிபெயர்ப்பு மாதிரி', 'Translate model')}</dt>
            <dd>{status.translateModel ?? 'default'}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'ஒலிபெயர்ப்பு மாதிரி', 'Transliterate model')}</dt>
            <dd>{status.transliterateModel ?? 'default'}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'ஆதரவு மொழிகள்', 'Languages')}</dt>
            <dd>{status.languages.join(', ')}</dd>
          </div>
          <div>
            <dt>{t(uiLang, 'Sarvam வழிகள்', 'Provider paths')}</dt>
            <dd>
              {status.endpoints.chat}, {status.endpoints.translate}, {status.endpoints.transliterate}
            </dd>
          </div>
          <div>
            <dt>{t(uiLang, 'ஆஃப்லைன் தயார்', 'Offline fallback')}</dt>
            <dd>{status.offlineFallback}</dd>
          </div>
        </dl>

        <div className="rowWrap">
          <button type="button" className="btn" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? t(uiLang, 'சரிபார்க்கிறது…', 'Checking…') : t(uiLang, 'மீண்டும் சரிபார்', 'Refresh status')}
          </button>
          {status.configured ? (
            <button type="button" className="btn ghost" onClick={() => void runProbe()} disabled={probing}>
              {probing ? t(uiLang, 'சோதிக்கிறது…', 'Testing…') : t(uiLang, 'இணைப்பைச் சோதி', 'Test connection')}
            </button>
          ) : null}
        </div>

        {probe ? (
          <p className={probe.ok ? 'probeLine ok' : 'probeLine err'}>
            {probe.ok ? '✅ ' : '⚠️ '}
            {probe.text}
          </p>
        ) : null}
      </section>
    </div>
  );
}
