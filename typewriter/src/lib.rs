//! Illakiya typewriter: the PM0100 keyboard drawn with Rune, composing
//! Tamil through `illakiya-core`.

use std::sync::Arc;

use illakiya_core::layout::LayoutDef;
use illakiya_core::KeyboardEngine;
use rune::tok::{self, type_};
use rune::{col, el, row, text, AppSpec, Cx, Drag, El, Key, KeyEvent, Phase, Tx};

/// PM0100 rows, as the Latin keys that address them.
const ROWS: [&str; 3] = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

/// Upward travel, in points, that turns a tap into a நெடில் swipe.
const SWIPE: f32 = 16.0;

const KEY_W: f32 = 34.0;
const KEY_H: f32 = 48.0;
const GAP: f32 = 4.0;
const BOARD_W: f32 = 10.0 * KEY_W + 9.0 * GAP;

/// Element keys of the suggestion chips; also how many are shown.
const CHIPS: [&str; 3] = ["suggestion-0", "suggestion-1", "suggestion-2"];
const CHIP_H: f32 = 36.0;

const FONT: &[u8] = include_bytes!("../fonts/NotoSansTamil-Regular.ttf");

struct Keyboard {
    engine: Arc<KeyboardEngine>,
    layout: LayoutDef,
}

pub struct State {
    keyboard: Result<Keyboard, String>,
    pub text: String,
    pub nedil: bool,
    /// Dictionary words that complete the word being typed.
    pub suggestions: Vec<String>,
}

impl Default for State {
    fn default() -> Self {
        let keyboard = KeyboardEngine::new()
            .map_err(|e| e.to_string())
            .and_then(|engine| {
                let layout = LayoutDef::load_pm0100().map_err(|e| e.to_string())?;
                Ok(Keyboard { engine, layout })
            });
        Self {
            keyboard,
            text: String::new(),
            nedil: false,
            suggestions: Vec::new(),
        }
    }
}

impl State {
    /// Send one key to the engine. `long` asks for the நெடில் form of a vowel.
    pub fn press(&mut self, key: &str, long: bool) {
        let Ok(kb) = &self.keyboard else { return };
        let result = (|| {
            if long && kb.layout.any_vowel_lookup(key, false).is_some() && !self.nedil {
                kb.engine.toggle_nedil()?;
            }
            kb.engine.process_input(key.to_string())?;
            Ok::<_, illakiya_core::engine::EngineError>((
                kb.engine.get_buffer()?,
                kb.engine.is_nedil_active()?,
                kb.engine.get_suggestions(CHIPS.len() as u32)?,
            ))
        })();
        match result {
            Ok((text, nedil, suggestions)) => {
                self.text = text;
                self.nedil = nedil;
                self.suggestions = suggestions;
            }
            Err(e) => self.keyboard = Err(e.to_string()),
        }
    }

    /// Replace the word being typed with a suggestion.
    pub fn accept(&mut self, index: usize) {
        let Ok(kb) = &self.keyboard else { return };
        let Some(word) = self.suggestions.get(index) else {
            return;
        };
        match kb
            .engine
            .accept_suggestion(word.clone())
            .and_then(|_| kb.engine.get_buffer())
        {
            Ok(text) => {
                self.text = text;
                self.suggestions.clear();
            }
            Err(e) => self.keyboard = Err(e.to_string()),
        }
    }

    pub fn toggle_nedil(&mut self) {
        let Ok(kb) = &self.keyboard else { return };
        match kb
            .engine
            .toggle_nedil()
            .and_then(|()| kb.engine.is_nedil_active())
        {
            Ok(nedil) => self.nedil = nedil,
            Err(e) => self.keyboard = Err(e.to_string()),
        }
    }
}

/// Physical keys: letters follow PM0100 and Shift gives நெடில்.
fn on_key(s: &mut State, ev: &KeyEvent, _: &mut Tx) -> bool {
    if ev.mods.cmd || ev.mods.ctrl {
        return false;
    }
    match &ev.key {
        Key::Backspace => s.press("backspace", false),
        Key::Enter => s.press("enter", false),
        Key::Text(t) => {
            let mut chars = t.chars();
            match (chars.next(), chars.next()) {
                (Some(c), None) if c.is_ascii_alphabetic() => {
                    s.press(&c.to_ascii_lowercase().to_string(), c.is_ascii_uppercase())
                }
                _ => s.press(t, false),
            }
        }
        _ => return false,
    }
    true
}

/// One key cap. A tap types `id`; a swipe up types its நெடில் form.
fn cap(id: &'static str, label: String, name: String, width: f32, lit: bool) -> El {
    let t = tok::theme(true);
    el().key(id)
        .role("button")
        .label(name)
        .size(width, KEY_H)
        .radius(8.0)
        .fill(if lit {
            tok::accent(0, true)
        } else {
            t.control_off
        })
        .center()
        .on_drag(move |s: &mut State, d: &mut Drag, _| {
            if d.phase != Phase::Up {
                return;
            }
            if id == "shift" {
                s.toggle_nedil();
            } else {
                s.press(id, -d.dy >= SWIPE);
            }
        })
        .child(text(label).font(type_::TITLE).color(t.text))
}

/// The strip above the keys. Its height is fixed so the keys do not move.
fn suggestion_bar(s: &State) -> El {
    let t = tok::theme(true);
    let mut bar = row().size(BOARD_W, CHIP_H).gap(GAP);
    for (i, (id, word)) in CHIPS.iter().zip(&s.suggestions).enumerate() {
        bar = bar.child(
            el().key(*id)
                .role("button")
                .label(word.clone())
                .focusable(true)
                .size((BOARD_W - 2.0 * GAP) / 3.0, CHIP_H)
                .radius(8.0)
                .fill(t.control_off)
                .center()
                .on_press(move |s: &mut State| s.accept(i))
                .child(text(word.clone()).color(t.text)),
        );
    }
    bar
}

fn letter_cap(s: &State, layout: &LayoutDef, key: &'static str) -> El {
    let label = layout
        .any_vowel_lookup(key, s.nedil)
        .or_else(|| layout.base_lookup(key))
        .cloned()
        .unwrap_or_default();
    cap(key, label.clone(), label, KEY_W, false)
}

/// The Latin key names, borrowed for the life of the program.
fn key_id(c: char) -> &'static str {
    const IDS: &str = "abcdefghijklmnopqrstuvwxyz";
    IDS.find(c).map_or("", |i| &IDS[i..i + 1])
}

fn view(s: &State, _: &mut Cx<State>) -> El {
    let t = tok::theme(true);
    let page = col().w_full().h_full().center().gap(12.0).fill(t.bg);
    let kb = match &s.keyboard {
        Ok(kb) => kb,
        Err(e) => return page.child(text(e.clone()).color(t.text)),
    };

    let shown = if s.text.is_empty() {
        // Draft Tamil: needs a native reviewer.
        "தமிழில் தட்டச்சு செய்யுங்கள்".to_string()
    } else {
        s.text.clone()
    };
    let paper = col()
        .key("paper")
        .size(BOARD_W, 220.0)
        .child(text(shown).font(type_::TITLE).color(t.text).wrap());

    let mut board = col().gap(8.0).center();
    for (i, keys) in ROWS.iter().enumerate() {
        let mut line = row().gap(GAP);
        if i == 2 {
            line = line.child(cap("shift", "⇧".into(), "நெடில்".into(), 48.0, s.nedil));
        }
        for c in keys.chars() {
            line = line.child(letter_cap(s, &kb.layout, key_id(c)));
        }
        if i == 2 {
            line = line.child(cap(
                "backspace",
                "⌫".into(),
                "Backspace".into(),
                48.0,
                false,
            ));
        }
        board = board.child(line);
    }
    board = board.child(
        row()
            .gap(GAP)
            .child(cap("space", "␣".into(), "Space".into(), 220.0, false))
            .child(cap("enter", "⏎".into(), "Enter".into(), 72.0, false)),
    );

    page.child(paper).child(suggestion_bar(s)).child(board)
}

/// A filled page, for headless screenshots (`--snap out.png --scene typed`).
fn typed(s: &mut State) {
    for key in "uzpxg zqqnqz iuqx".chars() {
        s.press(
            &if key == ' ' {
                "space".into()
            } else {
                key.to_string()
            },
            false,
        );
    }
}

pub fn app() -> AppSpec<State> {
    AppSpec {
        scenes: &[("typed", typed)],
        fonts: &[FONT],
        families: ("Noto Sans Tamil", "ui-monospace"),
        on_key: Some(on_key),
        ..AppSpec::new("இலக்கியா", (390.0, 640.0), State::default, view)
    }
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen(start)]
pub fn start() {
    rune::run(app());
}

#[cfg(test)]
mod tests {
    use super::*;
    use rune::{App, Env, Mods, Runtime};

    fn runtime() -> Runtime<State> {
        let mut rt = App::new(app()).headless_runtime((390.0, 640.0), Env::new(true, 2.0));
        rt.frame(0.0);
        rt
    }

    /// Press on a key, travel `dy` points, release.
    fn touch(rt: &mut Runtime<State>, key: &str, dy: f32) {
        let (x, y) = rt.find(key).expect(key);
        rt.pointer_down(x, y);
        rt.pointer_move(x, y + dy);
        rt.pointer_up(x, y + dy);
        rt.frame(1.0 / 60.0);
    }

    fn type_key(rt: &mut Runtime<State>, key: Key) {
        rt.key(KeyEvent {
            key,
            mods: Mods::default(),
        });
        rt.frame(1.0 / 60.0);
    }

    #[test]
    fn taps_compose_a_word() {
        let mut rt = runtime();
        for key in ["u", "z", "p", "x", "g"] {
            touch(&mut rt, key, 0.0);
        }
        assert_eq!(rt.state.text, "தமிழ்");
    }

    #[test]
    fn swipe_up_types_the_long_vowel_once() {
        let mut rt = runtime();
        touch(&mut rt, "q", 0.0);
        touch(&mut rt, "z", -40.0);
        assert_eq!(rt.state.text, "கா");
        assert!(!rt.state.nedil);
    }

    #[test]
    fn shift_arms_one_long_vowel() {
        let mut rt = runtime();
        touch(&mut rt, "shift", 0.0);
        assert!(rt.state.nedil);
        touch(&mut rt, "z", 0.0);
        touch(&mut rt, "z", 0.0);
        assert_eq!(rt.state.text, "ஆஅ");
    }

    #[test]
    fn backspace_removes_the_whole_letter() {
        let mut rt = runtime();
        for key in ["q", "z", "q", "b", "backspace"] {
            touch(&mut rt, key, 0.0);
        }
        assert_eq!(rt.state.text, "க");
    }

    #[test]
    fn tapping_a_suggestion_completes_the_word() {
        let mut rt = runtime();
        for key in ["u", "z", "p", "x"] {
            touch(&mut rt, key, 0.0);
        }
        let i = rt
            .state
            .suggestions
            .iter()
            .position(|w| w == "தமிழ்")
            .expect("தமிழ் is suggested for தமி");
        touch(&mut rt, CHIPS[i], 0.0);
        assert_eq!(rt.state.text, "தமிழ்");
        assert!(rt.state.suggestions.is_empty());
    }

    #[test]
    fn physical_keys_follow_the_layout() {
        let mut rt = runtime();
        for k in ["q", "Z", " ", "p"] {
            type_key(&mut rt, Key::Text(k.into()));
        }
        assert_eq!(rt.state.text, "கா ம்");
        type_key(&mut rt, Key::Backspace);
        assert_eq!(rt.state.text, "கா ");
    }
}
