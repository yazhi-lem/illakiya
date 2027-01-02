//! Tamil agglutinative morphology + agreement grammar.
//!
//! Tamil packs person, number, gender/honorific, tense, polarity and case into
//! suffixes on a stem. This module analyses those suffixes, checks
//! subject–verb agreement, fixes it while preserving tense, analyses case
//! suffixes (வேற்றுமை), and flags redundant locatives. It is deliberately
//! rule-based and deterministic so it can run offline and be verified against
//! TPL-Bench-style items.

use crate::tamil::{self, TamilLetter};
use std::fmt;
use std::sync::Arc;

/// Errors returned across the FFI boundary.
#[derive(Debug, uniffi::Error)]
pub enum MorphError {
    EmptyInput { message: String },
}

impl fmt::Display for MorphError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            MorphError::EmptyInput { message } => write!(f, "{}", message),
        }
    }
}

impl std::error::Error for MorphError {}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum Person {
    First,
    Second,
    Third,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum Number {
    Singular,
    Plural,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
pub enum Gender {
    Masculine,
    Feminine,
    Neuter,
    Honorific,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Agreement {
    pub person: Person,
    pub number: Number,
    pub gender: Gender,
}

impl Agreement {
    fn suffix(self) -> &'static str {
        match (self.person, self.number, self.gender) {
            (Person::First, Number::Singular, _) => "ேன்",
            (Person::First, Number::Plural, _) => "ோம்",
            (Person::Second, Number::Singular, _) => "ாய்",
            (Person::Second, Number::Plural, _) => "ீர்கள்",
            (Person::Third, Number::Singular, Gender::Masculine) => "ான்",
            (Person::Third, Number::Singular, Gender::Feminine) => "ாள்",
            (Person::Third, Number::Singular, Gender::Neuter) => "து",
            (Person::Third, Number::Singular, Gender::Honorific) => "ார்",
            (Person::Third, Number::Plural, _) => "ார்கள்",
        }
    }
}

/// A finite-verb agreement suffix, longest first.
const AGREEMENT_SUFFIXES: [&str; 9] = ["ார்கள்", "ீர்கள்", "ோம்", "ேன்", "ாய்", "ான்", "ாள்", "ார்", "து"];

#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct WordAnalysis {
    pub word: String,
    pub stem: String,
    pub pos: String,
    pub person: Option<Person>,
    pub number: Option<Number>,
    pub gender: Option<Gender>,
    pub tense: Option<String>,
    pub case_name: Option<String>,
    pub suffix: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct Diagnostic {
    pub rule: String,
    pub message_ta: String,
    pub suggestion: Option<String>,
    pub token_start: u32,
    pub token_end: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, uniffi::Record)]
pub struct Correction {
    pub original: String,
    pub corrected: String,
    pub changed: bool,
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(uniffi::Object)]
pub struct GrammarEngine;

#[derive(Debug, Clone)]
struct Token {
    text: String,
    core: String,
    trailing: String,
    start_byte: usize,
    end_byte: usize,
}

fn is_punct(c: char) -> bool {
    matches!(
        c,
        '.' | ',' | '!' | '?' | ';' | ':' | '"' | '\'' | '(' | ')' | '[' | ']' | '—'
    )
}

fn tokenize(sentence: &str) -> Vec<Token> {
    let mut out = Vec::new();
    let mut start: Option<usize> = None;
    for (i, ch) in sentence.char_indices() {
        if ch.is_whitespace() {
            if let Some(st) = start.take() {
                out.push(make_token(&sentence[st..i], st, i));
            }
        } else if start.is_none() {
            start = Some(i);
        }
    }
    if let Some(st) = start {
        out.push(make_token(&sentence[st..], st, sentence.len()));
    }
    out
}

fn make_token(raw: &str, start_byte: usize, end_byte: usize) -> Token {
    let core = raw.trim_matches(is_punct).to_string();
    let core_len = core.len();
    let leading = raw.find(|c: char| !is_punct(c)).unwrap_or(raw.len());
    let trailing = if leading + core_len <= raw.len() {
        raw[leading + core_len..].to_string()
    } else {
        String::new()
    };
    Token {
        text: raw.to_string(),
        core,
        trailing,
        start_byte,
        end_byte,
    }
}

fn pronoun_subject(word: &str) -> Option<Agreement> {
    let a = |p, n, g| {
        Some(Agreement {
            person: p,
            number: n,
            gender: g,
        })
    };
    match word {
        "நான்" => a(Person::First, Number::Singular, Gender::Neuter),
        "நாம்" | "நாங்கள்" => {
            a(Person::First, Number::Plural, Gender::Neuter)
        }
        "நீ" => a(Person::Second, Number::Singular, Gender::Neuter),
        "நீங்கள்" | "தாங்கள்" => {
            a(Person::Second, Number::Plural, Gender::Honorific)
        }
        "அவன்" | "இவன்" | "உவன்" => {
            a(Person::Third, Number::Singular, Gender::Masculine)
        }
        "அவள்" | "இவள்" | "உவள்" => {
            a(Person::Third, Number::Singular, Gender::Feminine)
        }
        "அவர்" | "இவர்" => a(Person::Third, Number::Singular, Gender::Honorific),
        "அவர்கள்" | "இவர்கள்" => {
            a(Person::Third, Number::Plural, Gender::Honorific)
        }
        "அது" | "இது" | "எது" => {
            a(Person::Third, Number::Singular, Gender::Neuter)
        }
        "அவை" | "இவை" => a(Person::Third, Number::Plural, Gender::Neuter),
        _ => None,
    }
}

fn looks_plural_noun(word: &str) -> bool {
    word.ends_with("கள்")
        || word.ends_with("ங்கள்")
        || word.ends_with("ர்கள்")
        || word.ends_with("மக்கள்")
        || word.ends_with("பேர்கள்")
}

fn is_case_suffixed(word: &str) -> bool {
    [
        "க்கு",
        "ுக்கு",
        "ுடன்",
        "உடன்",
        "ோடு",
        "ஓடு",
        "ால்",
        "ஆல்",
        "ில்",
        "இல்",
        "ின்",
        "இன்",
        "ிடம்",
        "இடம்",
        "ுடைய",
        "உடை",
        "ை",
        "ஐ",
    ]
    .iter()
    .any(|s| word.ends_with(s) && tamil::letters(word).len() > tamil::letters(s).len())
}

fn is_pronoun(word: &str) -> bool {
    pronoun_subject(word).is_some()
}

/// Case suffix → Tamil case name (வேற்றுமை).
fn case_suffix(word: &str) -> Option<(&'static str, &'static str)> {
    // longest first
    const CASES: [(&str, &str); 20] = [
        ("ுடன்", "மூன்றாம் வேற்றுமை"),
        ("உடன்", "மூன்றாம் வேற்றுமை"),
        ("ோடு", "மூன்றாம் வேற்றுமை"),
        ("ஓடு", "மூன்றாம் வேற்றுமை"),
        ("ால்", "மூன்றாம் வேற்றுமை"),
        ("ஆல்", "மூன்றாம் வேற்றுமை"),
        ("க்கு", "நான்காம் வேற்றுமை"),
        ("ுக்கு", "நான்காம் வேற்றுமை"),
        ("ிடம்", "ஐந்தாம் வேற்றுமை"),
        ("இடம்", "ஐந்தாம் வேற்றுமை"),
        ("ின்", "ஐந்தாம் வேற்றுமை"),
        ("இன்", "ஐந்தாம் வேற்றுமை"),
        ("ில்", "ஏழாம் வேற்றுமை"),
        ("இல்", "ஏழாம் வேற்றுமை"),
        ("ுடைய", "ஆறாம் வேற்றுமை"),
        ("உடை", "ஆறாம் வேற்றுமை"),
        ("ை", "இரண்டாம் வேற்றுமை"),
        ("ஐ", "இரண்டாம் வேற்றுமை"),
        ("அது", "ஆறாம் வேற்றுமை"),
        ("து", "ஆறாம் வேற்றுமை"),
    ];
    for (suf, name) in CASES {
        if word.ends_with(suf) && tamil::letters(word).len() > tamil::letters(suf).len() {
            return Some((suf, name));
        }
    }
    None
}

/// Strip a finite-verb agreement suffix and return (stem, suffix, agreement).
fn verb_agreement(word: &str) -> Option<(String, &'static str, Agreement)> {
    for suf in AGREEMENT_SUFFIXES {
        if let Some(stem) = word.strip_suffix(suf) {
            if stem.is_empty() || is_pronoun(stem) || is_case_suffixed(stem) {
                continue;
            }
            let agreement = match suf {
                "ேன்" => Agreement {
                    person: Person::First,
                    number: Number::Singular,
                    gender: Gender::Neuter,
                },
                "ோம்" => Agreement {
                    person: Person::First,
                    number: Number::Plural,
                    gender: Gender::Neuter,
                },
                "ாய்" => Agreement {
                    person: Person::Second,
                    number: Number::Singular,
                    gender: Gender::Neuter,
                },
                "ீர்கள்" => Agreement {
                    person: Person::Second,
                    number: Number::Plural,
                    gender: Gender::Honorific,
                },
                "ான்" => Agreement {
                    person: Person::Third,
                    number: Number::Singular,
                    gender: Gender::Masculine,
                },
                "ாள்" => Agreement {
                    person: Person::Third,
                    number: Number::Singular,
                    gender: Gender::Feminine,
                },
                "ார்" => Agreement {
                    person: Person::Third,
                    number: Number::Singular,
                    gender: Gender::Honorific,
                },
                "ார்கள்" => Agreement {
                    person: Person::Third,
                    number: Number::Plural,
                    gender: Gender::Honorific,
                },
                "து" => Agreement {
                    person: Person::Third,
                    number: Number::Singular,
                    gender: Gender::Neuter,
                },
                _ => continue,
            };
            return Some((stem.to_string(), suf, agreement));
        }
    }
    None
}

fn detect_tense(stem: &str) -> &'static str {
    if stem.ends_with("கிற")
        || stem.ends_with("கின்ற")
        || stem.ends_with("கிற்ற")
        || stem.ends_with("கின்றன")
    {
        "present"
    } else if stem.ends_with("வ")
        || stem.ends_with("ப்ப")
        || stem.ends_with("வ்")
        || stem.ends_with("வேன்")
    {
        "future"
    } else {
        "past"
    }
}

/// Very small past→future stem map for high-frequency verbs (enough for
/// time-cue correction such as "நாளை ... போனான்" → "போவான்").
fn future_stem(past_stem: &str) -> String {
    let mapped = match past_stem {
        "போன" => Some("போவ"),
        "வந்த" => Some("வருவ"),
        "சென்ற" => Some("செல்வ"),
        "படித்த" => Some("படிப்ப"),
        "எழுதிய" => Some("எழுதுவ"),
        "செய்த" => Some("செய்வ"),
        "கொடுத்த" => Some("கொடுப்ப"),
        "பார்த்த" => Some("பார்ப்ப"),
        "சொன்ன" => Some("சொல்வ"),
        "குடித்த" => Some("குடிப்ப"),
        "சாப்பிட்ட" => Some("சாப்பிடுவ"),
        "இருந்த" => Some("இருப்ப"),
        "பேசின" => Some("பேசுவ"),
        "கற்ற" => Some("கற்ப"),
        "வாங்கின" => Some("வாங்குவ"),
        "விற்ற" => Some("விற்ப"),
        _ => None,
    };
    if let Some(s) = mapped {
        return s.to_string();
    }
    // Generic -ன → -வ is a useful first approximation for போன/போன்ற class.
    if past_stem.ends_with('ன') {
        let mut s = past_stem.to_string();
        s.pop();
        s.push('வ');
        return s;
    }
    past_stem.to_string()
}

fn time_is_future(sentence: &str) -> bool {
    ["நாளை", "நாளைக்கு", "வரும்", "அடுத்த", "மறுநாள்"]
        .iter()
        .any(|w| sentence.contains(w))
}

fn subject_from_tokens(tokens: &[Token]) -> Option<(Agreement, usize)> {
    for (i, t) in tokens.iter().enumerate() {
        if let Some(a) = pronoun_subject(&t.core) {
            return Some((a, i));
        }
    }
    // Plural nouns like சிறுமிகள் / அவர்கள் / மாணவர்கள்.
    for (i, t) in tokens.iter().enumerate() {
        if looks_plural_noun(&t.core) && !is_case_suffixed(&t.core) {
            return Some((
                Agreement {
                    person: Person::Third,
                    number: Number::Plural,
                    gender: Gender::Honorific,
                },
                i,
            ));
        }
    }
    // No pronoun: first nominative content word (not case-suffixed) is the
    // subject; Tamil default agreement for an inanimate noun is neuter.sg.
    for (i, t) in tokens.iter().enumerate() {
        if !is_case_suffixed(&t.core)
            && !is_pronoun(&t.core)
            && verb_agreement(&t.core).is_none()
            && !t.core.is_empty()
        {
            return Some((
                Agreement {
                    person: Person::Third,
                    number: Number::Singular,
                    gender: Gender::Neuter,
                },
                i,
            ));
        }
    }
    None
}

fn find_verb(tokens: &[Token], subject_idx: usize) -> Option<usize> {
    for (i, t) in tokens.iter().enumerate().rev() {
        if i == subject_idx || is_pronoun(&t.core) {
            continue;
        }
        if verb_agreement(&t.core).is_some() {
            return Some(i);
        }
    }
    None
}

fn target_agreement_for(subject: Agreement, subject_word: &str) -> Agreement {
    // அவர் is honorific singular; அவர்கள் is plural.
    if subject_word == "அவர்" || subject_word == "இவர்" {
        Agreement {
            person: Person::Third,
            number: Number::Singular,
            gender: Gender::Honorific,
        }
    } else {
        subject
    }
}

fn token_start_char(sentence: &str, byte: usize) -> u32 {
    sentence[..byte].chars().count() as u32
}

impl GrammarEngine {
    fn check_and_fix(&self, sentence: &str) -> (String, Vec<Diagnostic>) {
        let mut tokens = tokenize(sentence);
        let mut diags: Vec<Diagnostic> = Vec::new();
        let Some((subject, subj_idx)) = subject_from_tokens(&tokens) else {
            return (sentence.to_string(), diags);
        };
        let subject_word = tokens[subj_idx].core.clone();
        let target = target_agreement_for(subject, &subject_word);
        let future_cue = time_is_future(sentence);

        // 1. Subject–verb agreement (and time cue).
        if let Some(v_idx) = find_verb(&tokens, subj_idx) {
            let word = tokens[v_idx].core.clone();
            if let Some((stem, _suf, _current)) = verb_agreement(&word) {
                let mut final_stem = stem.clone();
                let mut final_target = target;
                let mut rule = "agreement";
                let mut message = "வினை எழுவாய்க்கு ஏற்ப மாற வேண்டும் (எழுவாய்–வினை ஒப்பு).";

                if future_cue && detect_tense(&stem) == "past" {
                    final_stem = future_stem(&stem);
                    final_target = target;
                    rule = "tense";
                    message = "நாளைய செயலை எதிர்கால வினையால் எழுத வேண்டும்.";
                }

                let replacement = format!("{}{}", final_stem, final_target.suffix());
                if replacement != word {
                    let trailing = tokens[v_idx].trailing.clone();
                    let start_cp = token_start_char(sentence, tokens[v_idx].start_byte);
                    let end_cp = token_start_char(sentence, tokens[v_idx].end_byte);
                    diags.push(Diagnostic {
                        rule: rule.to_string(),
                        message_ta: message.to_string(),
                        suggestion: Some(format!("{}{}", replacement, trailing)),
                        token_start: start_cp,
                        token_end: end_cp,
                    });
                    tokens[v_idx].core = replacement;
                    tokens[v_idx].text =
                        format!("{}{}", tokens[v_idx].core, tokens[v_idx].trailing);
                }
            }
        }

        // 2. Redundant double locative ("வீட்டில் உள்ளே" / "வீட்டின் உள்ளே").
        let mut remove_indices: Vec<usize> = Vec::new();
        for i in 0..tokens.len().saturating_sub(1) {
            let a = tokens[i].core.clone();
            let b = tokens[i + 1].core.clone();
            if (a.ends_with("ில்") || a.ends_with("இல்") || a.ends_with("ின்") || a.ends_with("இன்"))
                && (b == "உள்ளே" || b == "உள்ளும்")
            {
                let start_cp = token_start_char(sentence, tokens[i].start_byte);
                let end_cp = token_start_char(sentence, tokens[i + 1].end_byte);
                diags.push(Diagnostic {
                    rule: "double_locative".to_string(),
                    message_ta: "இடப்பொருள் இரண்டு முறை வந்துள்ளது — ஒன்றை மட்டும் வைக்கவும்.".to_string(),
                    suggestion: Some("வீட்டில் / வீட்டின் உள்ளே — ஒன்றை மட்டும் பயன்படுத்தவும்.".to_string()),
                    token_start: start_cp,
                    token_end: end_cp,
                });
                if a.ends_with("ின்") {
                    tokens[i].core = format!("{}ில்", &a[..a.len() - "ின்".len()]);
                    tokens[i].text = format!("{}{}", tokens[i].core, tokens[i].trailing);
                } else if a.ends_with("இன்") {
                    tokens[i].core = format!("{}இல்", &a[..a.len() - "இன்".len()]);
                    tokens[i].text = format!("{}{}", tokens[i].core, tokens[i].trailing);
                }
                remove_indices.push(i + 1);
            }
        }
        let mut corrected = String::new();
        let mut prev_end = 0usize;
        for (i, t) in tokens.iter().enumerate() {
            if remove_indices.contains(&i) {
                continue;
            }
            if !corrected.is_empty() {
                corrected.push(' ');
            }
            corrected.push_str(&t.text);
            prev_end = t.end_byte;
        }
        let _ = prev_end;
        if corrected.is_empty() {
            corrected = sentence.to_string();
        }
        (corrected, diags)
    }
}

#[uniffi::export]
impl GrammarEngine {
    #[uniffi::constructor]
    pub fn new() -> Arc<Self> {
        Arc::new(Self)
    }

    /// Analyse one Tamil word: agreement, tense, case and stem.
    pub fn analyze_word(&self, word: String) -> Result<Vec<WordAnalysis>, MorphError> {
        let w = word.trim().to_string();
        if w.is_empty() {
            return Err(MorphError::EmptyInput {
                message: "word is empty".to_string(),
            });
        }
        let mut out = Vec::new();
        if let Some(a) = pronoun_subject(&w) {
            out.push(WordAnalysis {
                word: w.clone(),
                stem: w.clone(),
                pos: "pronoun".to_string(),
                person: Some(a.person),
                number: Some(a.number),
                gender: Some(a.gender),
                tense: None,
                case_name: None,
                suffix: None,
            });
        }
        if let Some((suffix, case_name)) = case_suffix(&w) {
            out.push(WordAnalysis {
                word: w.clone(),
                stem: w[..w.len() - suffix.len()].to_string(),
                pos: "noun".to_string(),
                person: None,
                number: None,
                gender: None,
                tense: None,
                case_name: Some(case_name.to_string()),
                suffix: Some(suffix.to_string()),
            });
        }
        if let Some((stem, suffix, a)) = verb_agreement(&w) {
            let tense = detect_tense(&stem);
            out.push(WordAnalysis {
                word: w.clone(),
                stem: stem.clone(),
                pos: "verb".to_string(),
                person: Some(a.person),
                number: Some(a.number),
                gender: Some(a.gender),
                tense: Some(tense.to_string()),
                case_name: None,
                suffix: Some(suffix.to_string()),
            });
        }
        if out.is_empty() {
            let letters: Vec<TamilLetter> = tamil::letters(&w);
            out.push(WordAnalysis {
                word: w.clone(),
                stem: w.clone(),
                pos: if letters.is_empty() {
                    "unknown"
                } else {
                    "noun"
                }
                .to_string(),
                person: None,
                number: None,
                gender: None,
                tense: None,
                case_name: None,
                suffix: None,
            });
        }
        Ok(out)
    }

    /// Identify the Tamil case (வேற்றுமை) carried by a word's suffix.
    pub fn case_of(&self, word: String) -> Option<String> {
        case_suffix(word.trim()).map(|(_, name)| name.to_string())
    }

    /// Check a sentence and return diagnostics (does not modify input).
    pub fn check(&self, sentence: String) -> Vec<Diagnostic> {
        self.check_and_fix(&sentence).1
    }

    /// Correct agreement/time/locative issues in a sentence.
    pub fn correct(&self, sentence: String) -> Correction {
        let (corrected, diagnostics) = self.check_and_fix(&sentence);
        let changed = corrected != sentence;
        Correction {
            original: sentence,
            changed,
            corrected,
            diagnostics,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn correct(s: &str) -> String {
        GrammarEngine::new().correct(s.to_string()).corrected
    }

    #[test]
    fn tpl_bench_ilakkanam_examples() {
        // Public TPL-Bench v0.1 seed (ilakkanam track).
        assert_eq!(
            correct("சிறுமிகள் புத்தகம் படித்தான்."),
            "சிறுமிகள் புத்தகம் படித்தார்கள்."
        );
        assert_eq!(correct("அவர்கள் கடைக்கு போனான்."), "அவர்கள் கடைக்கு போனார்கள்.");
        assert_eq!(correct("நான் அவனை பார்த்தான்."), "நான் அவனை பார்த்தேன்.");
        assert_eq!(correct("அவள் பால் குடித்தான்."), "அவள் பால் குடித்தாள்.");
        assert_eq!(
            correct("அவர்கள் புத்தகங்கள் படித்தது."),
            "அவர்கள் புத்தகங்கள் படித்தார்கள்."
        );
        assert_eq!(correct("அவன் நாளை டெல்லி போனான்."), "அவன் நாளை டெல்லி போவான்.");
        assert_eq!(correct("எனக்கு பசி வந்தான்."), "எனக்கு பசி வந்தது.");
    }

    #[test]
    fn double_locative_is_reduced() {
        assert_eq!(correct("அவன் வீட்டில் உள்ளே இருக்கிறான்."), "அவன் வீட்டில் இருக்கிறான்.");
        assert_eq!(correct("அவன் வீட்டின் உள்ளே இருக்கிறான்."), "அவன் வீட்டில் இருக்கிறான்.");
    }

    #[test]
    fn case_suffixes_match_tholkappiyam_numbering() {
        let e = GrammarEngine::new();
        assert_eq!(
            e.case_of("ராமுவுடன்".to_string()),
            Some("மூன்றாம் வேற்றுமை".to_string())
        );
        assert_eq!(
            e.case_of("கடைக்கு".to_string()),
            Some("நான்காம் வேற்றுமை".to_string())
        );
        assert_eq!(
            e.case_of("வீட்டில்".to_string()),
            Some("ஏழாம் வேற்றுமை".to_string())
        );
        assert_eq!(
            e.case_of("அவனை".to_string()),
            Some("இரண்டாம் வேற்றுமை".to_string())
        );
    }

    #[test]
    fn analyze_verb_person_number_gender() {
        let e = GrammarEngine::new();
        let a = e.analyze_word("படித்தார்கள்".to_string()).unwrap();
        let v = a.iter().find(|x| x.pos == "verb").unwrap();
        assert_eq!(v.person, Some(Person::Third));
        assert_eq!(v.number, Some(Number::Plural));
        assert_eq!(v.stem, "படித்த");
        assert_eq!(v.tense.as_deref(), Some("past"));
    }

    #[test]
    fn no_false_positive_on_correct_sentence() {
        assert_eq!(correct("அவன் படித்தான்."), "அவன் படித்தான்.");
        assert_eq!(correct("அவள் படித்தாள்."), "அவள் படித்தாள்.");
        assert_eq!(correct("நான் படித்தேன்."), "நான் படித்தேன்.");
    }
}
