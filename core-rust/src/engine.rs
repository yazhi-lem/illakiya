use crate::dictionary::{Dictionary, DictionaryError};
use crate::layout::{LayoutDef, LayoutError};
use crate::sandhi::AdhanSandhi;
use crate::tamil;
use std::fmt;
use std::sync::{Arc, RwLockReadGuard, RwLockWriteGuard};

/// Errors returned by `KeyboardEngine` across the FFI boundary.
#[derive(Debug, uniffi::Error)]
pub enum EngineError {
    LockPoisoned { message: String },
    LayoutInit { message: String },
    Dictionary { message: String },
}

impl fmt::Display for EngineError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            EngineError::LockPoisoned { message } => write!(f, "{}", message),
            EngineError::LayoutInit { message } => write!(f, "{}", message),
            EngineError::Dictionary { message } => write!(f, "{}", message),
        }
    }
}

impl std::error::Error for EngineError {}

impl From<LayoutError> for EngineError {
    fn from(err: LayoutError) -> Self {
        EngineError::LayoutInit {
            message: err.to_string(),
        }
    }
}

impl From<DictionaryError> for EngineError {
    fn from(err: DictionaryError) -> Self {
        EngineError::Dictionary {
            message: err.to_string(),
        }
    }
}

#[derive(uniffi::Object)]
pub struct KeyboardEngine {
    layout: LayoutDef,
    dict: Arc<Dictionary>,
    sandhi: Arc<AdhanSandhi>,
    state: std::sync::RwLock<EngineState>,
}

struct EngineState {
    buffer: String,
    pending_consonant: Option<String>,
    nedil_active: bool,
    words: Vec<String>,
    current_word: String,
}

// Private helpers — not exported via FFI
impl KeyboardEngine {
    fn read_state(&self) -> Result<RwLockReadGuard<'_, EngineState>, EngineError> {
        self.state.read().map_err(|_| EngineError::LockPoisoned {
            message: "keyboard engine state lock poisoned".to_string(),
        })
    }

    fn write_state(&self) -> Result<RwLockWriteGuard<'_, EngineState>, EngineError> {
        self.state.write().map_err(|_| EngineError::LockPoisoned {
            message: "keyboard engine state lock poisoned".to_string(),
        })
    }

    fn handle_vowel(&self, state: &mut EngineState, vowel: &str) -> String {
        if let Some(consonant) = state.pending_consonant.take() {
            if let Some(combined) = self.layout.combine(&consonant, vowel) {
                state.buffer.push_str(combined);
                state.current_word.push_str(combined);
                combined.clone()
            } else {
                state.buffer.push_str(&consonant);
                state.buffer.push_str(vowel);
                state.current_word.push_str(&consonant);
                state.current_word.push_str(vowel);
                format!("{}{}", consonant, vowel)
            }
        } else {
            state.buffer.push_str(vowel);
            state.current_word.push_str(vowel);
            vowel.to_string()
        }
    }

    fn handle_consonant(&self, state: &mut EngineState, consonant: &str) -> String {
        let mut output = String::new();
        if let Some(prev) = state.pending_consonant.take() {
            state.buffer.push_str(&prev);
            state.current_word.push_str(&prev);
            output.push_str(&prev);
        }
        state.pending_consonant = Some(consonant.to_string());
        output
    }

    /// Delete one whole letter. Returns one `\x08` for each code point the
    /// host must delete from its own text field.
    fn delete_letter(&self, state: &mut EngineState) -> String {
        // A pending consonant has not reached the host yet.
        if state.pending_consonant.take().is_some() {
            return String::new();
        }
        if state.buffer.is_empty() {
            // Text typed before this session: let the host delete one.
            return "\x08".to_string();
        }
        let mut removed = 0;
        while let Some(c) = state.buffer.pop() {
            removed += 1;
            if !tamil::is_combining_mark(c) {
                break;
            }
        }
        // Re-derive the words, so deleting a space reopens the last word.
        let tail = state.buffer.rfind(char::is_whitespace).map_or(0, |i| i + 1);
        state.words = state.buffer[..tail]
            .split_whitespace()
            .map(str::to_string)
            .collect();
        state.current_word = state.buffer[tail..].to_string();
        "\x08".repeat(removed)
    }

    fn handle_special(&self, state: &mut EngineState, key: &str) -> Result<String, EngineError> {
        match key {
            " " | "space" => {
                let mut output = String::new();
                if let Some(pending) = state.pending_consonant.take() {
                    state.buffer.push_str(&pending);
                    state.current_word.push_str(&pending);
                    output.push_str(&pending);
                }
                if !state.current_word.is_empty() {
                    self.dict.record_usage_str(&state.current_word)?;
                    state.words.push(state.current_word.clone());
                    state.current_word.clear();
                }
                output.push(' ');
                state.buffer.push(' ');
                Ok(output)
            }
            "backspace" => Ok(self.delete_letter(state)),
            "enter" => {
                let mut output = String::new();
                if let Some(pending) = state.pending_consonant.take() {
                    state.buffer.push_str(&pending);
                    state.current_word.push_str(&pending);
                    output.push_str(&pending);
                }
                if !state.current_word.is_empty() {
                    state.words.push(state.current_word.clone());
                    state.current_word.clear();
                }
                output.push('\n');
                state.buffer.push('\n');
                Ok(output)
            }
            "nedil" | "swipe_up" => {
                state.nedil_active = true;
                Ok(String::new())
            }
            "clear" => {
                // Inline reset: avoids re-locking self.state (deadlock)
                state.buffer.clear();
                state.pending_consonant = None;
                state.nedil_active = false;
                state.words.clear();
                state.current_word.clear();
                Ok(String::new())
            }
            _ => {
                let mut output = String::new();
                if let Some(pending) = state.pending_consonant.take() {
                    state.buffer.push_str(&pending);
                    state.current_word.push_str(&pending);
                    output.push_str(&pending);
                }
                state.buffer.push_str(key);
                state.current_word.push_str(key);
                output.push_str(key);
                Ok(output)
            }
        }
    }
}

#[uniffi::export]
impl KeyboardEngine {
    #[uniffi::constructor]
    pub fn new() -> Result<Arc<Self>, EngineError> {
        Ok(Arc::new(Self {
            layout: LayoutDef::load_pm0100()?,
            dict: Dictionary::new()?,
            sandhi: AdhanSandhi::new(),
            state: std::sync::RwLock::new(EngineState {
                buffer: String::new(),
                pending_consonant: None,
                nedil_active: false,
                words: Vec::new(),
                current_word: String::new(),
            }),
        }))
    }

    pub fn toggle_nedil(&self) -> Result<(), EngineError> {
        self.write_state()?.nedil_active ^= true;
        Ok(())
    }

    pub fn process_input(&self, key: String) -> Result<String, EngineError> {
        let mut state = self.write_state()?;

        let vowel = self
            .layout
            .any_vowel_lookup(&key, state.nedil_active)
            .cloned();
        if state.nedil_active {
            state.nedil_active = false;
        }

        if let Some(vowel) = vowel {
            return Ok(self.handle_vowel(&mut state, &vowel));
        }

        if let Some(consonant) = self.layout.base_lookup(&key).cloned() {
            return Ok(self.handle_consonant(&mut state, &consonant));
        }

        self.handle_special(&mut state, &key)
    }

    pub fn get_suggestions(&self, limit: u32) -> Result<Vec<String>, EngineError> {
        let state = self.read_state()?;
        if state.current_word.is_empty() && state.pending_consonant.is_none() {
            return Ok(Vec::new());
        }
        let mut prefix = state.current_word.clone();
        if let Some(ref pending) = state.pending_consonant {
            // The vowel is not typed yet, so match the consonant with any
            // vowel: pending ம் still finds தமிழ்.
            prefix.push_str(pending.trim_end_matches('\u{0BCD}'));
        }
        Ok(self.dict.suggest_prefix(&prefix, limit)?)
    }

    pub fn get_sandhi_suggestion(&self) -> Result<Option<String>, EngineError> {
        let state = self.read_state()?;
        let Some(last_word) = state.words.last() else {
            return Ok(None);
        };
        if state.current_word.is_empty() {
            return Ok(None);
        }
        let result = self.sandhi.analyze(last_word, &state.current_word);
        if result.rule != crate::sandhi::SandhiRule::IyalbuPunarchi
            && result.rule != crate::sandhi::SandhiRule::NoRule
            && result.confidence > 0.6
        {
            Ok(Some(result.output))
        } else {
            Ok(None)
        }
    }

    pub fn accept_suggestion(&self, suggestion: String) -> Result<String, EngineError> {
        let mut state = self.write_state()?;
        let current_len = state.current_word.len();
        let buf_len = state.buffer.len();
        if buf_len >= current_len {
            state.buffer.truncate(buf_len - current_len);
        }
        state.buffer.push_str(&suggestion);
        state.current_word = suggestion.clone();
        state.pending_consonant = None;
        self.dict.record_usage_str(&suggestion)?;
        Ok(suggestion)
    }

    pub fn is_valid_word(&self, word: String) -> bool {
        self.dict.contains_str(&word)
    }

    pub fn translate_current(&self) -> Result<Option<String>, EngineError> {
        let state = self.read_state()?;
        if state.current_word.is_empty() {
            return Ok(None);
        }
        Ok(self.dict.translate_str(&state.current_word))
    }

    pub fn get_buffer(&self) -> Result<String, EngineError> {
        let state = self.read_state()?;
        let mut buf = state.buffer.clone();
        if let Some(ref pending) = state.pending_consonant {
            buf.push_str(pending);
        }
        Ok(buf)
    }

    pub fn get_pending(&self) -> Result<Option<String>, EngineError> {
        Ok(self.read_state()?.pending_consonant.clone())
    }

    pub fn get_current_word(&self) -> Result<String, EngineError> {
        let state = self.read_state()?;
        let mut word = state.current_word.clone();
        if let Some(ref pending) = state.pending_consonant {
            word.push_str(pending);
        }
        Ok(word)
    }

    pub fn is_nedil_active(&self) -> Result<bool, EngineError> {
        Ok(self.read_state()?.nedil_active)
    }

    pub fn dictionary_size(&self) -> u32 {
        self.dict.word_count()
    }

    pub fn reset(&self) -> Result<(), EngineError> {
        let mut state = self.write_state()?;
        state.buffer.clear();
        state.pending_consonant = None;
        state.nedil_active = false;
        state.words.clear();
        state.current_word.clear();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_vowel_standalone() {
        let eng = KeyboardEngine::new().unwrap();
        assert_eq!(eng.process_input("z".to_string()).unwrap(), "அ");
    }

    #[test]
    fn test_consonant_then_vowel() {
        let eng = KeyboardEngine::new().unwrap();
        assert_eq!(eng.process_input("q".to_string()).unwrap(), "");
        assert_eq!(eng.process_input("z".to_string()).unwrap(), "க");
    }

    #[test]
    fn test_long_vowel_nedil() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("q".to_string()).unwrap();
        eng.process_input("nedil".to_string()).unwrap();
        assert_eq!(eng.process_input("z".to_string()).unwrap(), "கா");
    }

    fn type_keys(keys: &[&str]) -> Arc<KeyboardEngine> {
        let eng = KeyboardEngine::new().unwrap();
        for key in keys {
            eng.process_input(key.to_string()).unwrap();
        }
        eng
    }

    #[test]
    fn test_backspace_removes_whole_letter() {
        // க, கொ
        let eng = type_keys(&["q", "z", "q", "b"]);
        assert_eq!(eng.get_buffer().unwrap(), "ககொ");
        assert_eq!(eng.process_input("backspace".into()).unwrap(), "\x08\x08");
        assert_eq!(eng.get_buffer().unwrap(), "க");
        assert_eq!(eng.get_current_word().unwrap(), "க");
    }

    #[test]
    fn test_backspace_drops_pending_consonant_only() {
        let eng = type_keys(&["z", "q"]);
        assert_eq!(eng.process_input("backspace".into()).unwrap(), "");
        assert_eq!(eng.get_buffer().unwrap(), "அ");
    }

    #[test]
    fn test_backspace_over_space_reopens_word() {
        let eng = type_keys(&["q", "z", "space"]);
        eng.process_input("backspace".into()).unwrap();
        assert_eq!(eng.get_current_word().unwrap(), "க");
        assert!(eng.state.read().unwrap().words.is_empty());
    }

    #[test]
    fn test_backspace_on_empty_engine_asks_host_to_delete() {
        let eng = type_keys(&[]);
        assert_eq!(eng.process_input("backspace".into()).unwrap(), "\x08");
    }

    #[test]
    fn test_nedil_on_vowel_without_long_form() {
        let eng = type_keys(&["nedil"]);
        assert_eq!(eng.process_input("n".into()).unwrap(), "ஐ");
    }

    #[test]
    fn test_suggestions() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("u".to_string()).unwrap(); // த்
        eng.process_input("z".to_string()).unwrap(); // த
        eng.process_input("p".to_string()).unwrap(); // ம்
        eng.process_input("x".to_string()).unwrap(); // மி
        let suggestions = eng.get_suggestions(5).unwrap();
        assert!(
            suggestions.iter().any(|s| s.contains("தமிழ")),
            "Expected suggestion containing 'தமிழ', got: {:?}",
            suggestions
        );
    }

    #[test]
    fn test_suggestions_with_pending_consonant() {
        // த then a pending ம்
        let eng = type_keys(&["u", "z", "p"]);
        let suggestions = eng.get_suggestions(50).unwrap();
        assert!(suggestions.iter().any(|s| s == "தமிழ்"), "{suggestions:?}");
    }

    #[test]
    fn test_word_boundary_tracking() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("z".to_string()).unwrap(); // அ
        eng.process_input(" ".to_string()).unwrap(); // space -> word boundary
        let state = eng.state.read().unwrap();
        assert_eq!(state.words.len(), 1);
        assert_eq!(state.words[0], "அ");
        assert!(state.current_word.is_empty());
    }

    #[test]
    fn test_dictionary_lookup() {
        let eng = KeyboardEngine::new().unwrap();
        assert!(eng.is_valid_word("நான்".to_string()));
        assert!(!eng.is_valid_word("abcdef".to_string()));
    }

    #[test]
    fn test_current_word_tracking() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("u".to_string()).unwrap(); // த்
        eng.process_input("z".to_string()).unwrap(); // த committed
        assert_eq!(eng.get_current_word().unwrap(), "த");
        eng.process_input("p".to_string()).unwrap(); // ம் pending
        assert_eq!(eng.get_current_word().unwrap(), "தம்");
    }

    #[test]
    fn test_dictionary_size() {
        let eng = KeyboardEngine::new().unwrap();
        assert!(eng.dictionary_size() >= 100);
    }

    #[test]
    fn test_accept_suggestion() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("u".to_string()).unwrap(); // த்
        eng.process_input("z".to_string()).unwrap(); // த
        let result = eng.accept_suggestion("தமிழ்".to_string()).unwrap();
        assert_eq!(result, "தமிழ்");
        assert_eq!(eng.get_current_word().unwrap(), "தமிழ்");
    }

    #[test]
    fn test_clear_resets_state() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("z".to_string()).unwrap(); // அ
        eng.process_input("q".to_string()).unwrap(); // க் pending
        eng.process_input("clear".to_string()).unwrap();
        assert_eq!(eng.get_buffer().unwrap(), "");
        assert_eq!(eng.get_current_word().unwrap(), "");
        assert!(eng.get_pending().unwrap().is_none());
    }

    #[test]
    fn test_full_sentence() {
        let eng = KeyboardEngine::new().unwrap();
        eng.process_input("i".to_string()).unwrap(); // ந்
        eng.process_input("z".to_string()).unwrap(); // ந
        let buf = eng.get_buffer().unwrap();
        assert!(!buf.is_empty());
    }

    #[test]
    fn test_poisoned_state_lock_returns_error() {
        let eng = KeyboardEngine::new().unwrap();
        let eng_clone = Arc::clone(&eng);
        let _ = std::thread::spawn(move || {
            let _guard = eng_clone.state.write().unwrap();
            panic!("poison engine state lock");
        })
        .join();

        assert!(matches!(
            eng.toggle_nedil(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.process_input("z".to_string()),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.get_suggestions(5),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.get_sandhi_suggestion(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.accept_suggestion("தமிழ்".to_string()),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.translate_current(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.get_buffer(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.get_pending(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.get_current_word(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(
            eng.is_nedil_active(),
            Err(EngineError::LockPoisoned { .. })
        ));
        assert!(matches!(eng.reset(), Err(EngineError::LockPoisoned { .. })));
    }

    #[test]
    fn test_layout_error_maps_to_engine_error() {
        let layout_err = LayoutDef::from_json("{ invalid json").unwrap_err();
        assert!(matches!(
            EngineError::from(layout_err),
            EngineError::LayoutInit { .. }
        ));
    }

    #[test]
    fn test_dictionary_error_maps_to_engine_error() {
        let dict_err = match Dictionary::from_json("{ invalid json") {
            Ok(_) => panic!("expected InvalidJson error"),
            Err(err) => err,
        };
        assert!(matches!(
            EngineError::from(dict_err),
            EngineError::Dictionary { .. }
        ));
    }
}
