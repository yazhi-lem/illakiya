import type { PlaneView } from '../types';
import type { SarvamStatus } from '../lib/sarvam-client';
import { t, type UiLang } from '../lib/ui';

type Tile = {
  view: PlaneView;
  icon: string;
  titleTa: string;
  titleEn: string;
  bodyTa: string;
  bodyEn: string;
  badge?: string;
  badgeKind?: 'live' | 'quiet';
};

const TILES: Tile[] = [
  {
    view: 'learner',
    icon: '🔤',
    titleTa: 'கற்றுக்கொள்',
    titleEn: 'Learner',
    bodyTa: 'எந்த இந்திய எழுத்தையும் ஆங்கில எழுத்தில் படித்து மகிழுங்கள் — ஒரு வரி டேக்கிளைனுடன்.',
    bodyEn: 'Read any Indic script in English letters, with a one-line quick-learning tagline.',
    badge: '6 மொழிகள் · 6 scripts',
    badgeKind: 'live',
  },
  {
    view: 'examine',
    icon: '🔎',
    titleTa: 'ஒட்டிப் பார்',
    titleEn: 'Paste → Examine → Analogy',
    bodyTa: 'எதையும் ஒட்டுங்கள்: மொழி, ஆங்கில எழுத்து, சொற்கள், பாதுகாப்பான குறிப்புகள், ஒப்புமைகள்.',
    bodyEn: 'Paste anything: detect language, read it in English letters, examine words and get analogies.',
    badge: 'ஆஃப்லைன் · Offline',
  },
  {
    view: 'type',
    icon: '⌨️',
    titleTa: 'Tanglish → தமிழ்',
    titleEn: 'Quick Type',
    bodyTa: 'Tanglish-ல் தட்டச்சு செய்தால் உடனே தமிழ் — இணையம் தேவையில்லை.',
    bodyEn: 'Type in Tanglish and get Tamil instantly — no network needed.',
    badge: 'ஆஃப்லைன் · Offline',
  },
  {
    view: 'sarvam',
    icon: '🛰️',
    titleTa: 'சர்வம் நிலை',
    titleEn: 'Sarvam status',
    bodyTa: 'Sarvam இணைப்பு இருக்கா, இல்லையா? இல்லையென்றாலும் உள்ளூர் இயந்திரம் தயார்.',
    bodyEn: 'Is the Sarvam live provider connected? Either way the local engine is ready.',
  },
  {
    view: 'chat',
    icon: '✍️',
    titleTa: 'இலக்கியாவிடம் கேளுங்கள்',
    titleEn: 'Ask Illakiya',
    bodyTa: 'ஆராய்ந்து எழுத, மொழிபெயர்க்க, தமிழைத் திருத்த — முழு எழுத்து அறை.',
    bodyEn: 'Research, write, translate or fix Tamil in the full writing room.',
  },
];

export function HomeView({
  uiLang,
  onOpen,
  status,
}: {
  uiLang: UiLang;
  onOpen: (view: PlaneView) => void;
  status: SarvamStatus | null;
}) {
  const tiles = TILES.map((tile) => {
    if (tile.view !== 'sarvam') return tile;
    if (!status) return { ...tile, badge: t(uiLang, 'சரிபார்க்கிறது…', 'Checking…'), badgeKind: 'quiet' as const };
    if (status.configured) {
      return { ...tile, badge: t(uiLang, 'நேரடி · Live', 'Live'), badgeKind: 'live' as const };
    }
    return {
      ...tile,
      badge: t(uiLang, 'ஆஃப்லைன் · Offline', 'Offline'),
      badgeKind: 'quiet' as const,
      bodyTa: 'SARVAM_API_KEY இல்லை — உள்ளூர் இயந்திரம் மட்டும். பொய்யாக “பாஸ்” சொல்ல மாட்டோம்!',
      bodyEn: 'No SARVAM_API_KEY here — local engine only. We will not fake a pass!',
    };
  });

  return (
    <div className="planeInner">
      <section className="controlHero">
        <p className="kicker">{t(uiLang, 'தமிழ் முதலில்', 'Tamil first')}</p>
        <h1>{t(uiLang, 'இலக்கியா கட்டுப்பாட்டு மையம்', 'The Illakiya control plane')}</h1>
        <p className="heroLede">
          {t(
            uiLang,
            'தமிழ் முதலில், மற்ற இந்திய மொழிகள் அடுத்து. படித்து, ஒட்டிப் பார்த்து, ஒப்பிட்டுப் பாருங்கள் — புரியும் வரை!',
            'Tamil goes first, other Indic languages follow right behind. Read, paste, examine and compare — until it clicks!'
          )}
        </p>
        <p className="heroSub">
          {t(
            uiLang,
            'இந்திய மொழிகளுக்கான தமிழ்-முதன்மை விளையாட்டுப் பெட்டி. கணக்கு வேண்டாம்; இணையம் இல்லாமலும் நிறைய வேலை செய்யும்.',
            'A Tamil-first play box for Indic languages. No sign-up, and plenty of it still works offline.'
          )}
        </p>
      </section>

      <div className="tiles" role="list">
        {tiles.map((tile) => (
          <button
            key={tile.view}
            type="button"
            role="listitem"
            className={tile.view === 'chat' ? 'tile tileChat' : 'tile'}
            onClick={() => onOpen(tile.view)}
          >
            <span className="tileTop">
              <span className="tileIcon" aria-hidden="true">
                {tile.icon}
              </span>
              {tile.badge ? <span className={`pill ${tile.badgeKind ?? 'quiet'}`}>{tile.badge}</span> : null}
            </span>
            <span className="tileTitle">{t(uiLang, tile.titleTa, tile.titleEn)}</span>
            <span className="tileTitleAlt">{t(uiLang, tile.titleEn, tile.titleTa)}</span>
            <span className="tileBody">{t(uiLang, tile.bodyTa, tile.bodyEn)}</span>
            <span className="tileGo">{t(uiLang, 'திறக்க →', 'Open →')}</span>
          </button>
        ))}
      </div>

      <p className="planeFoot">
        {t(
          uiLang,
          'தமிழ் உரைகள் வரைவு — தாய்மொழி மதிப்பாய்வாளர் சரிபார்த்த பிறகே இறுதி.',
          'Tamil UI copy is a draft until a native reviewer signs off.'
        )}
      </p>
    </div>
  );
}
