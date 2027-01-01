use serde::Deserialize;
use std::collections::HashMap;
use std::fmt;
use std::sync::Arc;

/// Errors returned by `Dictionary` across the FFI boundary.
#[derive(Debug, uniffi::Error)]
pub enum DictionaryError {
    InvalidJson { message: String },
    LockPoisoned { message: String },
}

impl fmt::Display for DictionaryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DictionaryError::InvalidJson { message } => {
                write!(f, "invalid dictionary JSON: {}", message)
            }
            DictionaryError::LockPoisoned { message } => write!(f, "{}", message),
        }
    }
}

impl std::error::Error for DictionaryError {}

#[derive(Debug, Clone, Deserialize, uniffi::Record)]
pub struct DictEntry {
    pub tamil: String,
    pub translit: String,
    pub en: String,
    pub freq: u32,
}

#[derive(Deserialize)]
struct DictFile {
    words: Vec<DictEntry>,
}

#[derive(Default)]
struct TrieNode {
    children: HashMap<char, TrieNode>,
    is_word: bool,
    entries: Vec<usize>,
}

#[derive(uniffi::Object)]
pub struct Dictionary {
    entries: Vec<DictEntry>,
    trie: TrieNode,
    recents: std::sync::RwLock<Vec<String>>,
    max_recents: usize,
}

// Internal helpers — not exported via FFI, callable from within the crate
impl Dictionary {
    fn lookup_str(&self, word: &str) -> Option<&DictEntry> {
        let mut node = &self.trie;
        for ch in word.chars() {
            node = node.children.get(&ch)?;
        }
        if node.is_word {
            node.entries.first().map(|&idx| &self.entries[idx])
        } else {
            None
        }
    }

    fn collect_words(node: &TrieNode, entries: &[DictEntry], results: &mut Vec<(String, u32)>) {
        for &idx in &node.entries {
            results.push((entries[idx].tamil.clone(), entries[idx].freq));
        }
        for child in node.children.values() {
            Self::collect_words(child, entries, results);
        }
    }

    pub(crate) fn from_json(json: &str) -> Result<Arc<Self>, DictionaryError> {
        let dict_file: DictFile =
            serde_json::from_str(json).map_err(|err| DictionaryError::InvalidJson {
                message: err.to_string(),
            })?;

        let mut trie = TrieNode::default();
        let mut entries = Vec::new();
        for (i, entry) in dict_file.words.into_iter().enumerate() {
            entries.push(entry);
            let mut node = &mut trie;
            for ch in entries[i].tamil.chars() {
                node = node.children.entry(ch).or_default();
            }
            node.is_word = true;
            node.entries.push(i);
        }

        Ok(Arc::new(Self {
            entries,
            trie,
            recents: std::sync::RwLock::new(Vec::new()),
            max_recents: 100,
        }))
    }

    pub(crate) fn contains_str(&self, word: &str) -> bool {
        self.lookup_str(word).is_some()
    }

    pub(crate) fn suggest_prefix(
        &self,
        prefix: &str,
        limit: u32,
    ) -> Result<Vec<String>, DictionaryError> {
        if prefix.is_empty() {
            return Ok(Vec::new());
        }
        let mut node = &self.trie;
        for ch in prefix.chars() {
            match node.children.get(&ch) {
                Some(next) => node = next,
                None => return Ok(Vec::new()),
            }
        }
        let mut candidates: Vec<(String, u32)> = Vec::new();
        Self::collect_words(node, &self.entries, &mut candidates);

        let recents = self
            .recents
            .read()
            .map_err(|_| DictionaryError::LockPoisoned {
                message: "dictionary recents lock poisoned".to_string(),
            })?;
        for (word, freq) in candidates.iter_mut() {
            if recents.contains(word) {
                *freq += 50;
            }
        }
        candidates.sort_by_key(|c| std::cmp::Reverse(c.1));
        // The word list has repeated entries; offer each word once.
        let mut seen = std::collections::HashSet::new();
        candidates.retain(|(word, _)| seen.insert(word.clone()));
        candidates.truncate(limit as usize);
        Ok(candidates.into_iter().map(|(w, _)| w).collect())
    }

    pub(crate) fn record_usage_str(&self, word: &str) -> Result<(), DictionaryError> {
        let mut recents = self
            .recents
            .write()
            .map_err(|_| DictionaryError::LockPoisoned {
                message: "dictionary recents lock poisoned".to_string(),
            })?;
        recents.retain(|w| w.as_str() != word);
        recents.insert(0, word.to_string());
        if recents.len() > self.max_recents {
            recents.pop();
        }
        Ok(())
    }

    pub(crate) fn translate_str(&self, word: &str) -> Option<String> {
        self.lookup_str(word).map(|e| e.en.clone())
    }
}

#[uniffi::export]
impl Dictionary {
    /// Construct the dictionary, loading the embedded Tamil word list.
    #[uniffi::constructor]
    pub fn new() -> Result<Arc<Self>, DictionaryError> {
        let json = include_str!("../../data/dictionary/tamil_base.json");
        Self::from_json(json)
    }

    pub fn lookup(&self, word: String) -> Option<DictEntry> {
        self.lookup_str(&word).cloned()
    }

    pub fn contains(&self, word: String) -> bool {
        self.contains_str(&word)
    }

    pub fn suggest(&self, prefix: String, limit: u32) -> Result<Vec<String>, DictionaryError> {
        self.suggest_prefix(&prefix, limit)
    }

    pub fn record_usage(&self, word: String) -> Result<(), DictionaryError> {
        self.record_usage_str(&word)
    }

    pub fn word_count(&self) -> u32 {
        self.entries.len() as u32
    }

    pub fn translate(&self, word: String) -> Option<String> {
        self.translate_str(&word)
    }

    pub fn transliterate(&self, word: String) -> Option<String> {
        self.lookup_str(&word).map(|e| e.translit.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_suggestions_are_unique() {
        let dict = Dictionary::new().unwrap();
        let words = dict.suggest("தமி".into(), 50).unwrap();
        let unique: std::collections::HashSet<_> = words.iter().collect();
        assert_eq!(unique.len(), words.len(), "{words:?}");
    }

    #[test]
    fn test_new_loads_embedded_dictionary() {
        let dict = Dictionary::new().unwrap();
        assert!(dict.word_count() > 0);
    }

    #[test]
    fn test_invalid_json_returns_error() {
        let err = match Dictionary::from_json("{ invalid json") {
            Ok(_) => panic!("expected InvalidJson error"),
            Err(err) => err,
        };
        assert!(matches!(err, DictionaryError::InvalidJson { .. }));
        assert!(err.to_string().contains("invalid dictionary JSON"));
    }

    #[test]
    fn test_poisoned_recents_lock_returns_error() {
        let dict = Dictionary::new().unwrap();
        let dict_clone = Arc::clone(&dict);
        let _ = std::thread::spawn(move || {
            let _guard = dict_clone.recents.write().unwrap();
            panic!("poison recents lock");
        })
        .join();

        assert!(matches!(
            dict.record_usage("தமிழ்".to_string()),
            Err(DictionaryError::LockPoisoned { .. })
        ));
        assert!(matches!(
            dict.suggest("த".to_string(), 5),
            Err(DictionaryError::LockPoisoned { .. })
        ));
    }
}
