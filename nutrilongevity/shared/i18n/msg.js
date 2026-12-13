// Messages built at run time (meal results, suggestions, NOVA and product notes, the offline
// assistant, the research agent, the weekly menu), in every app language.
// msg(key, params) returns { en, he, ar, ru, fr, es }, the same shape the views already read
// with `x[L] || x.en`. msgIn(lang, key, params) returns one string.
// A parameter can be a number (formatted for each language), a string, a language map
// ({ en, he, … }) or a function of the language code.
import en from './msg.en.js';
import he from './msg.he.js';
import ar from './msg.ar.js';
import ru from './msg.ru.js';
import fr from './msg.fr.js';
import es from './msg.es.js';
import { LANGS } from '../langs.js';

export const MSG = { en, he, ar, ru, fr, es };
const CODES = Object.keys(MSG);
const NUM = Object.fromEntries(CODES.map((l) => [l, new Intl.NumberFormat(LANGS[l].num, { maximumFractionDigits: 1, useGrouping: false })]));

function val(v, l) {
  if (v == null) return '';
  // `v || 0` turns -0 into 0, which Intl would otherwise print as "-0".
  if (typeof v === 'number') return Number.isFinite(v) ? NUM[l].format(v || 0) : '';
  if (typeof v === 'function') return String(v(l) ?? '');
  if (typeof v === 'object') return String(v[l] ?? v.en ?? '');
  return String(v);
}

export function msgIn(l, key, params = {}) {
  const tpl = MSG[l]?.[key] ?? MSG.en[key];
  if (tpl == null) throw new Error(`Unknown message: ${key}`);
  return tpl.replace(/\{(\w+)\}/g, (_, k) => val(params[k], MSG[l] ? l : 'en'));
}

export function msg(key, params = {}) {
  return Object.fromEntries(CODES.map((l) => [l, msgIn(l, key, params)]));
}

// A quoted piece of text, with the quotation marks each language uses.
export const quoted = (t) => (l) => msgIn(l, 'q', { t });

// A list of language maps joined per language: names in one language never mix with another.
// Arabic separates list items with the Arabic comma.
const SEP = { ar: '، ' };
export const joinT = (items, sep) => (l) => items.map((x) => val(x, l)).filter(Boolean).join(sep ?? SEP[l] ?? ', ');
