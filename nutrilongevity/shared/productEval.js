// Product evaluation: a transparent 0–100 NUTRITIONAL quality score (processing is assessed separately
// by NOVA and is deliberately not part of this score), advantages/disadvantages with references,
// goal-aware multi-product comparison and better alternatives.
import { assessNova } from './novaAssess.js';
import { msg, msgIn, joinT, quoted } from './i18n/msg.js';
import { pick } from './langs.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const r1 = (x) => Math.round(x * 10) / 10;
const val = (p, k) => (p?.[k]?.value ?? p?.[k] ?? null);
const num = (v) => (v == null || Number.isNaN(Number(v)) ? null : Number(v));

/** Flatten a nutrition record whose values may be {value, prov} objects. */
export function per100Values(nutrition) {
  const out = {};
  for (const [k, v] of Object.entries(nutrition?.per100 || {})) out[k] = num(typeof v === 'object' && v !== null ? v.value : v);
  return out;
}

/**
 * Nutritional score (0–100) per 100 kcal. Components with missing data are excluded and the score is
 * rescaled, which lowers its reliability (reported in `limitations`).
 */
export function productScore(nutrition, novaResult) {
  const p = per100Values(nutrition);
  const limitations = [];
  if (p.kcal == null) return { score: null, components: [], limitations: [msg('pe_noEnergy')] };
  if (p.kcal < 20) return { score: null, components: [], limitations: [msg('pe_lowEnergy')] };
  const E = p.kcal; const c = [];
  // text: the explanation in every app language.
  const add = (key, max, frac, text, estimated = false) => c.push({ key, max, points: r1(max * clamp01(frac)), ...text, estimated });

  if (p.fiber != null) { const d = (p.fiber / E) * 100; add('fiber', 20, d / 3, msg('pe_cFibre', { g: r1(p.fiber), d: r1(d) })); }
  else limitations.push(msg('pe_noFibre'));
  if (p.protein != null) { const s = (p.protein * 4) / E; add('protein', 15, (s - 0.03) / (0.2 - 0.03), msg('pe_cProtein', { g: r1(p.protein), pct: Math.round(s * 100) })); }
  else limitations.push(msg('pe_noProtein'));
  if (p.satFat != null) { const s = (p.satFat * 9) / E; add('satFat', 15, (0.2 - s) / (0.2 - 0.05), msg('pe_cSatFat', { g: r1(p.satFat), pct: Math.round(s * 100) })); }
  else limitations.push(msg('pe_noSatFat'));
  if (p.addedSugar != null) { const s = (p.addedSugar * 4) / E; add('sugar', 20, 1 - s / 0.25, msg('pe_cAddedSugar', { g: r1(p.addedSugar), pct: Math.round(s * 100) })); }
  else if (p.sugars != null) {
    const s = (p.sugars * 4) / E;
    add('sugar', 20, 1 - s / 0.4, msg('pe_cSugars', { g: r1(p.sugars), pct: Math.round(s * 100) }), true);
    limitations.push(msg('pe_noAddedSugar'));
  } else limitations.push(msg('pe_noSugars'));
  if (p.sodium != null) { const d = (p.sodium / E) * 100; add('sodium', 15, (250 - d) / (250 - 50), msg('pe_cSodium', { mg: Math.round(p.sodium), d: Math.round(d) })); }
  else limitations.push(msg('pe_noSodium'));
  const ings = novaResult?.ingredients || [];
  if (ings.length) {
    const first = ings.slice(0, 3);
    const w = { whole: 1, culinary: 0.3, aid: 0.6, fortificant: 0.6, preservative: 0.4, acidity: 0.4, other: 0.4, substance: 0, cosmetic: 0, unknown: 0.4 };
    const q = first.reduce((a, i) => a + (w[i.cls] ?? 0.4), 0) / first.length;
    // Each leading ingredient, quoted, with what it is ("whole food", "emulsifier", …) in the same language.
    const lead = first.map((i) => (l) => `${msgIn(l, 'q', { t: i.text })} (${(i.purposeT ? pick(i.purposeT, l) : i.purpose) || msgIn(l, 'pe_unidentified')})`);
    add('ingredients', 15, q, msg('pe_cIngredients', { list: joinT(lead) }));
  } else limitations.push(msg('pe_noIngredients'));

  const max = c.reduce((a, x) => a + x.max, 0);
  if (max < 50) return { score: null, components: c, limitations: [msg('pe_tooLittle'), ...limitations] };
  const score = Math.round((c.reduce((a, x) => a + x.points, 0) / max) * 100);
  const reliability = max === 100 && !c.some((x) => x.estimated) ? 'high' : max >= 80 ? 'medium' : 'low';
  return { score, components: c, maxAvailable: max, reliability, limitations };
}

// One advantage or disadvantage: the text in every app language plus its references.
const P = (text, refs = []) => ({ ...text, refs });

/** Advantages / disadvantages based on declared values (per 100 g) and ingredients. */
export function prosCons(nutrition, nova, product = {}) {
  const p = per100Values(nutrition);
  const pros = []; const cons = [];
  const liquid = nutrition?.basis === 'per100ml';
  const u = (l) => msgIn(l, liquid ? 'u_ml' : 'u_g');
  if (p.fiber != null && p.fiber >= 6) pros.push(P(msg('pe_highFibre', { g: r1(p.fiber) }), ['reynolds2019']));
  else if (p.fiber != null && p.fiber >= 3) pros.push(P(msg('pe_srcFibre', { g: r1(p.fiber) }), ['reynolds2019']));
  if (p.protein != null && p.kcal && (p.protein * 4) / p.kcal >= 0.2) pros.push(P(msg('pe_highProtein', { g: r1(p.protein), pct: Math.round((p.protein * 400) / p.kcal) }), ['morton2018']));
  const sugarLimit = liquid ? 2.5 : 5;
  if (p.sugars != null && p.sugars <= sugarLimit) pros.push(P(msg('pe_lowSugar', { g: r1(p.sugars), u }), ['who2015sugars']));
  if (p.sodium != null && p.sodium <= 120) pros.push(P(msg('pe_lowSalt', { mg: Math.round(p.sodium) }), ['he2013']));
  if (p.satFat != null && p.satFat <= 1.5 && (p.fat ?? 0) > 3) pros.push(P(msg('pe_unsatFat'), ['predimed2018']));
  const ings = nova?.ingredients || [];
  if (ings[0]?.cls === 'whole') pros.push(P(msg('pe_firstWhole', { q: quoted(ings[0].text) })));
  if (ings.length && ings.length <= 4 && ings.every((i) => ['whole', 'culinary', 'aid', 'fortificant'].includes(i.cls))) pros.push(P(msg('pe_shortList')));

  const sugarHigh = liquid ? 11.25 : 22.5;
  if (p.sugars != null && p.sugars > sugarHigh) cons.push(P(msg('pe_highSugar', { g: r1(p.sugars), u }), ['who2015sugars']));
  else if (p.addedSugar != null && p.addedSugar >= 10) cons.push(P(msg('pe_addedSugar', { g: r1(p.addedSugar) }), ['who2015sugars']));
  if (p.satFat != null && p.satFat > (liquid ? 2.5 : 5)) cons.push(P(msg('pe_highSatFat', { g: r1(p.satFat) }), ['dga2020']));
  if (p.sodium != null && p.sodium > (liquid ? 300 : 600)) cons.push(P(msg('pe_highSalt', { mg: Math.round(p.sodium), salt: r1(p.sodium * 2.5 / 1000) }), ['he2013']));
  if (ings.some((i) => /sweetener|sugar alcohol/.test(i.purpose || ''))) cons.push(P(msg('pe_sweeteners'), ['who2015sugars']));
  if (ings.some((i) => /hydrogenated/.test(i.purpose || ''))) cons.push(P(msg('pe_hydrogenated'), ['dga2020']));
  if (nova?.group === 4 && !nova.borderline) cons.push(P(msg('pe_upf'), ['hall2019', 'lane2024']));
  if (/sweetdrink|soft drink|soda|cola|משקה מוגז/.test(`${product.category || ''} ${product.name || ''}`.toLowerCase()) && (p.sugars ?? 0) > 5) cons.push(P(msg('pe_ssb'), ['imamura2015']));
  return { pros, cons };
}

// Better alternatives by product type (detected from the declared name/ingredients).
const ALTS = [
  [/cereal|granola|muesli|flakes|דגני בוקר|גרנולה|פתיתי/, 'pe_altCereal'],
  [/yog(h)?urt|יוגורט|מעדן/, 'pe_altYogurt'],
  [/cola|soda|soft drink|juice|nectar|drink|משקה|מיץ|נקטר|קולה|תרכיז/, 'pe_altDrink'],
  [/bread|bun|roll|toast|pita|לחם|לחמני|פיתה|טוסט/, 'pe_altBread'],
  [/chips|crisps|snack|puff|cracker|ביסלי|במבה|חטיף|קרקר|צ׳יפס|צ'יפס/, 'pe_altSnack'],
  [/spread|nutella|ממרח/, 'pe_altSpread'],
  [/sausage|salami|ham|hot dog|nugget|schnitzel|pastrami|נקניק|פסטרמה|שניצל|נאגטס|סלמי/, 'pe_altMeat'],
  [/(soy|almond|oat|rice) (drink|milk)|משקה (סויה|שקדים|שיבולת)/, 'pe_altPlantDrink'],
  [/protein bar|bar\b|חטיף חלבון|חטיף אנרגיה/, 'pe_altBar'],
  [/chocolate|cookie|biscuit|cake|wafer|candy|sweets|שוקולד|עוגי|ביסקוויט|עוגה|וופל|ממתק/, 'pe_altSweets'],
];
export function alternatives(product = {}, nova) {
  const hay = `${product.name || ''} ${product.category || ''} ${(nova?.ingredients || []).slice(0, 3).map((i) => i.text).join(' ')}`.toLowerCase();
  const out = ALTS.filter(([re]) => re.test(hay)).map(([, key]) => msg(key));
  if (!out.length) out.push(msg('pe_altDefault'));
  return out.slice(0, 3);
}

/** Full evaluation of one extracted product record. */
export function evaluateProduct(rec) {
  const nova = assessNova(rec.ingredientsText, { processingInfo: rec.processingInfo, listComplete: rec.ingredientsComplete });
  const score = productScore(rec.nutrition, nova);
  const pc = prosCons(rec.nutrition, nova, rec.identity || {});
  const good = score.score != null && score.score >= 80 && [1, 2, 3].includes(nova.group);
  return { nova, score, ...pc, alternatives: good ? [] : alternatives(rec.identity || {}, nova), alreadyGood: good };
}

// Goal weights for comparisons (keys = productScore components).
const GOAL_W = {
  heart: { satFat: 1.6, sodium: 1.6, fiber: 1.2 }, metabolic: { sugar: 1.6, fiber: 1.4 }, gut: { fiber: 1.7, ingredients: 1.3 },
  digestion: { fiber: 1.5 }, bodycomp: { protein: 1.7, sugar: 1.2 }, longevity: { fiber: 1.2, ingredients: 1.2 }, chronic: { sodium: 1.2, sugar: 1.2, fiber: 1.2 },
};
export function goalScore(evalResult, goals = []) {
  const comps = evalResult.score.components || [];
  if (!comps.length) return null;
  let pts = 0; let max = 0;
  for (const c of comps) {
    const w = goals.reduce((a, g) => a * (GOAL_W[g]?.[c.key] || 1), 1);
    pts += c.points * w; max += c.max * w;
  }
  return Math.round((pts / max) * 100);
}

/** Compare 2+ evaluated products for this person's goals. */
export function compareMany(entries, goals = []) {
  const rows = entries.map((e, i) => ({ i, name: e.rec.identity?.name || `#${i + 1}`, score: e.eval.score.score, goal: goalScore(e.eval, goals), nova: e.eval.nova.group, conf: e.eval.nova.confidence, v: per100Values(e.rec.nutrition) }));
  const ranked = rows.filter((r) => r.goal != null).sort((a, b) => b.goal - a.goal);
  if (ranked.length < 2) return { rows, best: null, reasons: [], close: false };
  const best = ranked[0]; const second = ranked[1];
  const reasons = [];
  // label and unit are message keys, so both follow the language of the sentence.
  const diff = (k, label, better, unit, min) => {
    const a = best.v[k]; const b = second.v[k];
    if (a == null || b == null) return;
    if (Math.abs(a - b) < min) return;
    const good = better === 'lower' ? a < b : a > b;
    reasons.push({ good, ...msg('pe_cmp', { label: (l) => msgIn(l, label), a: r1(a), b: r1(b), unit: (l) => msgIn(l, unit) }) });
  };
  diff('fiber', 'pe_lFibre', 'higher', 'u_g', 1); diff('protein', 'pe_lProtein', 'higher', 'u_g', 2); diff('sugars', 'pe_lSugars', 'lower', 'u_g', 2);
  diff('addedSugar', 'pe_lAddedSugar', 'lower', 'u_g', 2); diff('satFat', 'pe_lSatFat', 'lower', 'u_g', 1); diff('sodium', 'pe_lSodium', 'lower', 'u_mg', 60); diff('kcal', 'pe_lEnergy', 'lower', 'u_kcal', 40);
  if (best.nova && second.nova && best.nova !== second.nova) reasons.push({ good: best.nova < second.nova, ...msg('pe_cmpNova', { a: best.nova, b: second.nova }) });
  return { rows, best, reasons, close: best.goal - second.goal < 6 };
}
