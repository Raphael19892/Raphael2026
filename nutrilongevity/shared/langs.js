// Supported languages (shared by the browser, the server and the artifact build).
// `num`/`date` are Intl locales: Arabic uses Western digits (as on Israeli food labels) via -u-nu-latn.
export const LANGS = {
  he: { name: 'עברית', short: 'עב', english: 'Hebrew', dir: 'rtl', num: 'he-IL', date: 'he-IL' },
  en: { name: 'English', short: 'EN', english: 'English', dir: 'ltr', num: 'en-US', date: 'en-GB' },
  ar: { name: 'العربية', short: 'ع', english: 'Arabic', dir: 'rtl', num: 'ar-u-nu-latn', date: 'ar-u-nu-latn' },
  ru: { name: 'Русский', short: 'RU', english: 'Russian', dir: 'ltr', num: 'ru-RU', date: 'ru-RU' },
  fr: { name: 'Français', short: 'FR', english: 'French', dir: 'ltr', num: 'fr-FR', date: 'fr-FR' },
  es: { name: 'Español', short: 'ES', english: 'Spanish', dir: 'ltr', num: 'es-ES', date: 'es-ES' },
};
export const LANG_CODES = Object.keys(LANGS);

/** A supported language code for any input ('he-IL' → 'he', unknown → fallback). */
export function normLang(l, fallback = 'en') {
  const code = String(l || '').toLowerCase().slice(0, 2);
  return LANGS[code] ? code : fallback;
}

/** English name of a language, for AI prompts ("Answer in Arabic"). */
export const langName = (l) => LANGS[normLang(l)].english;

/** Text in the given language from a { en, he, ar, … } object, falling back to English. */
export const pick = (obj, l) => (obj == null ? '' : typeof obj === 'string' ? obj : obj[l] ?? obj.en ?? '');
