// Study summaries of the evidence library in Hebrew, Arabic, Russian, French and Spanish, for display.
// The English originals stay in shared/evidence.js: AI prompts and the claim checks read only those.
import he from './evidence.he.js';
import ar from './evidence.ar.js';
import ru from './evidence.ru.js';
import fr from './evidence.fr.js';
import es from './evidence.es.js';

export const STUDY_TEXT = { he, ar, ru, fr, es };
/** The order of the four texts in each study's entry. */
export const STUDY_FIELDS = ['design', 'findings', 'strengths', 'limitations'];
