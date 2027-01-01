import { useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { glyphFor } from '../lib/writer';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** Upward travel, in CSS pixels, that makes a press a நெடில் swipe. */
const SWIPE = 16;

/** The PM0100 keyboard. Swipe up on a vowel, or press ⇧ first, for its long form. */
export function OnScreenKeyboard({
  onGlyph,
  onBackspace,
}: {
  onGlyph: (glyph: string) => void;
  onBackspace: () => void;
}) {
  const [long, setLong] = useState(false);
  const pressedAt = useRef(0);

  const press = (key: string, swiped: boolean) => {
    const glyph = glyphFor(key, long || swiped);
    if (!glyph) return;
    onGlyph(glyph);
    if (glyphFor(key, true) !== glyphFor(key, false)) setLong(false);
  };

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    // Keep the caret in the page while tapping keys.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pressedAt.current = event.clientY;
  };

  const click = (key: string, event: MouseEvent) => {
    // `detail` is 0 when a button is activated from a physical keyboard.
    press(key, event.detail > 0 && pressedAt.current - event.clientY >= SWIPE);
  };

  const keep = (event: PointerEvent) => event.preventDefault();

  return (
    <div className="osk" role="group" aria-label="PM0100" lang="ta">
      {ROWS.map((row, index) => (
        <div className="oskRow" key={row}>
          {index === 2 ? (
            <button
              type="button"
              className={long ? 'oskKey wide on' : 'oskKey wide'}
              aria-pressed={long}
              aria-label="நெடில்"
              onPointerDown={keep}
              onClick={() => setLong((v) => !v)}
            >
              ⇧
            </button>
          ) : null}
          {[...row].map((key) => (
            <button
              type="button"
              className="oskKey"
              key={key}
              onPointerDown={down}
              onClick={(event) => click(key, event)}
            >
              {glyphFor(key, long)}
            </button>
          ))}
          {index === 2 ? (
            <button type="button" className="oskKey wide" aria-label="அழி" onPointerDown={keep} onClick={onBackspace}>
              ⌫
            </button>
          ) : null}
        </div>
      ))}
      <div className="oskRow">
        <button type="button" className="oskKey space" aria-label="இடைவெளி" onPointerDown={keep} onClick={() => onGlyph(' ')}>
          ␣
        </button>
        <button type="button" className="oskKey wide" aria-label="புது வரி" onPointerDown={keep} onClick={() => onGlyph('\n')}>
          ⏎
        </button>
      </div>
    </div>
  );
}
