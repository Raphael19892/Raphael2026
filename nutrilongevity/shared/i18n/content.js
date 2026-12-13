// Translated content (food and meal names, preparation, safety messages, research texts) for the languages
// beyond Hebrew and English. Each data module merges its part into its own { en, he } objects at load time.
import ar from './content.ar.js';
import ru from './content.ru.js';
import fr from './content.fr.js';
import es from './content.es.js';

export const CONTENT = { ar, ru, fr, es };
export const EXTRA_LANGS = Object.keys(CONTENT);

/** Copy each extra language's text into a { en, he } object; `get` picks the text from a language's content. */
export function addLangs(target, get) {
  if (!target) return target;
  for (const l of EXTRA_LANGS) { const v = get(CONTENT[l]); if (v) target[l] = v; }
  return target;
}

/** Example phrases for a screen ('analyze' or 'agent') in a language, or null. */
export const examplesFor = (lang, screen) => CONTENT[lang]?.examples?.[screen] || null;
