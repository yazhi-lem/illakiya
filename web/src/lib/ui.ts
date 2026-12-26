export type UiLang = 'ta' | 'en';

/** Pick the primary copy for the current UI language. */
export function t(lang: UiLang, ta: string, en: string): string {
  return lang === 'ta' ? ta : en;
}
