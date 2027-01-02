//! Tamil Unicode helpers — classifies characters by phonetic category.
//! Based on Tholkaappiyam's three-class system.

/// Vallinam (Hard consonants): க, ச, ட, த, ப, ற
const VALLINAM: [char; 6] = ['க', 'ச', 'ட', 'த', 'ப', 'ற'];

/// Mellinam (Soft/nasal consonants): ங, ஞ, ண, ந, ம, ன
const MELLINAM: [char; 6] = ['ங', 'ஞ', 'ண', 'ந', 'ம', 'ன'];

/// Idaiyinam (Medium consonants): ய, ர, ல, வ, ழ, ள
const IDAIYINAM: [char; 6] = ['ய', 'ர', 'ல', 'வ', 'ழ', 'ள'];

/// Short vowels (kuril): அ, இ, உ, எ, ஒ
const KURIL: [char; 5] = ['அ', 'இ', 'உ', 'எ', 'ஒ'];

/// Long vowels (nedil): ஆ, ஈ, ஊ, ஏ, ஓ, ஐ, ஔ
const NEDIL: [char; 7] = ['ஆ', 'ஈ', 'ஊ', 'ஏ', 'ஓ', 'ஐ', 'ஔ'];

/// Pulli (virama): ்
const PULLI: char = '்';

/// Vallinam → Mellinam pairing for nasal insertion.
/// க→ங, ச→ஞ, ட→ண, த→ந, ப→ம, ற→ன
pub fn vallinam_to_mellinam(c: char) -> Option<char> {
    match c {
        'க' => Some('ங'),
        'ச' => Some('ஞ'),
        'ட' => Some('ண'),
        'த' => Some('ந'),
        'ப' => Some('ம'),
        'ற' => Some('ன'),
        _ => None,
    }
}

pub fn is_vallinam(c: char) -> bool {
    VALLINAM.contains(&c)
}
pub fn is_mellinam(c: char) -> bool {
    MELLINAM.contains(&c)
}
pub fn is_idaiyinam(c: char) -> bool {
    IDAIYINAM.contains(&c)
}
pub fn is_kuril(c: char) -> bool {
    KURIL.contains(&c)
}
pub fn is_nedil(c: char) -> bool {
    NEDIL.contains(&c)
}
pub fn is_pulli(c: char) -> bool {
    c == PULLI
}
pub fn is_uyir(c: char) -> bool {
    is_kuril(c) || is_nedil(c)
}
pub fn is_mei(c: char) -> bool {
    is_vallinam(c) || is_mellinam(c) || is_idaiyinam(c)
}

/// Vowel signs, pulli and the au length mark: they belong to the letter before.
pub fn is_combining_mark(c: char) -> bool {
    matches!(c, '\u{0BBE}'..='\u{0BCD}' | '\u{0BD7}')
}

/// A Tamil grapheme-like letter: a base character plus any following
/// combining marks (vowel signs, pulli, au length mark). Tamil input must be
/// processed as letters, not bytes or code points, because a single visible
/// letter such as "கொ" is two Unicode scalars.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TamilLetter {
    pub text: String,
    pub base: char,
    pub sign: Option<char>,
}

impl TamilLetter {
    pub fn has_pulli(&self) -> bool {
        self.text.chars().any(is_pulli)
    }

    pub fn has_vowel_sign(&self) -> bool {
        self.sign.is_some() && !self.has_pulli()
    }

    pub fn is_ayutham(&self) -> bool {
        self.base == 'ஃ'
    }
}

/// Split a word into Tamil letters (base + combining marks). Non-Tamil
/// characters are returned as one-letter clusters, so mixed/Tanglish text is
/// preserved losslessly.
pub fn letters(word: &str) -> Vec<TamilLetter> {
    let mut out: Vec<TamilLetter> = Vec::new();
    let mut current: Option<TamilLetter> = None;
    for ch in word.chars() {
        if is_combining_mark(ch) {
            if let Some(letter) = current.as_mut() {
                letter.text.push(ch);
                if letter.sign.is_none() && !is_pulli(ch) {
                    letter.sign = Some(ch);
                }
                // pulli is kept on text but not as a vowel sign
                if is_pulli(ch) {
                    letter.sign = Some(ch);
                }
                continue;
            }
        }
        if let Some(letter) = current.take() {
            out.push(letter);
        }
        current = Some(TamilLetter {
            text: ch.to_string(),
            base: ch,
            sign: None,
        });
    }
    if let Some(letter) = current {
        out.push(letter);
    }
    out
}

/// Return the letter base (consonant or independent vowel) of a cluster.
pub fn letter_base(letter: &TamilLetter) -> char {
    letter.base
}

pub fn is_vallinam_letter(letter: &TamilLetter) -> bool {
    is_vallinam(letter.base)
}

pub fn is_mellinam_letter(letter: &TamilLetter) -> bool {
    is_mellinam(letter.base)
}

pub fn is_idaiyinam_letter(letter: &TamilLetter) -> bool {
    is_idaiyinam(letter.base)
}

/// Vowel sound carried by a letter (inherent vowel for bare consonants).
pub fn letter_vowel(letter: &TamilLetter) -> Option<char> {
    if letter.is_ayutham() {
        return None;
    }
    match letter.sign {
        Some(p) if is_pulli(p) => None,
        Some('ா') => Some('ஆ'),
        Some('ி') => Some('இ'),
        Some('ீ') => Some('ஈ'),
        Some('ு') => Some('உ'),
        Some('ூ') => Some('ஊ'),
        Some('ெ') => Some('எ'),
        Some('ே') => Some('ஏ'),
        Some('ை') => Some('ஐ'),
        Some('ொ') => Some('ஒ'),
        Some('ோ') => Some('ஓ'),
        Some('ௌ') => Some('ஔ'),
        _ => {
            if is_uyir(letter.base) {
                Some(letter.base)
            } else if is_mei(letter.base) {
                Some('அ')
            } else {
                None
            }
        }
    }
}

/// Whether the last letter of a word carries a short vowel (குறில்).
/// Handles uyirmei letters (e.g. "கொ") and distinguishes short from long
/// vowel signs (fixes the old code-point range check that treated "கா" as
/// short).
pub fn ends_with_short_vowel(word: &str) -> bool {
    let Some(last) = letters(word).pop() else {
        return false;
    };
    if last.has_pulli() || last.is_ayutham() {
        return false;
    }
    match letter_vowel(&last) {
        Some(v) => is_kuril(v),
        None => false,
    }
}

/// Whether the last letter of a word is a pure consonant (pulli).
pub fn ends_with_pulli_letter(word: &str) -> bool {
    letters(word).pop().is_some_and(|l| l.has_pulli())
}

/// Check if word ends with pulli (virama).
pub fn ends_with_pulli(word: &str) -> bool {
    word.chars().last().is_some_and(is_pulli)
}

/// Get the first consonant character of a word.
pub fn first_consonant(word: &str) -> Option<char> {
    word.chars().next().filter(|&c| is_mei(c))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_keep_uyirmei_and_pulli_clusters() {
        let ls = letters("கொடி");
        assert_eq!(ls.len(), 2);
        assert_eq!(ls[0].text, "கொ");
        assert_eq!(ls[0].base, 'க');
        assert_eq!(ls[0].sign, Some('ொ'));
        assert_eq!(ls[1].text, "டி");

        let pulli = letters("தமிழ்");
        assert_eq!(pulli.len(), 3);
        assert_eq!(pulli[2].text, "ழ்");
        assert!(pulli[2].has_pulli());
    }

    #[test]
    fn short_vs_long_vowel_ending() {
        assert!(ends_with_short_vowel("க"));
        assert!(ends_with_short_vowel("கொ"));
        assert!(ends_with_short_vowel("படி"));
        assert!(!ends_with_short_vowel("கா"));
        assert!(ends_with_short_vowel("படித்த"));
        assert!(!ends_with_short_vowel("படித்தான்"));
        assert!(!ends_with_short_vowel("தமிழ்"));
        assert!(!ends_with_short_vowel("அம்மா"));
    }

    #[test]
    fn vowel_of_letter_handles_inherent_and_marks() {
        let l = letters("கா").remove(0);
        assert_eq!(letter_vowel(&l), Some('ஆ'));
        let l = letters("க").remove(0);
        assert_eq!(letter_vowel(&l), Some('அ'));
        let l = letters("க்").remove(0);
        assert_eq!(letter_vowel(&l), None);
        let l = letters("ஔ").remove(0);
        assert_eq!(letter_vowel(&l), Some('ஔ'));
    }
}
