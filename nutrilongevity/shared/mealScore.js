// NutriLongevity AI — meal evaluation.
// A transparent, rule-based Meal Quality Score (0–100) built from eight components, each shown
// with its value, points and the reason. It describes diet quality against current guidelines;
// it is NOT a validated medical measurement and does not predict longevity.
import { FOOD_MAP } from './foods.js';
import { sumItems, indicators, resolveFood } from './nutrition.js';
import { isFoodOk } from './planner.js';
import { msg, msgIn, joinT } from './i18n/msg.js';
import { pick } from './langs.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const r1 = (x) => Math.round(x * 10) / 10;
const DV2 = { potassium: 4700, calcium: 1300, iron: 18, magnesium: 420, vitC: 90, folate: 400 }; // FDA daily values

function tagsOf(it) { return resolveFood(it)?.tags || []; }
function has(items, tag) { return items.some((it) => tagsOf(it).includes(tag) && it.grams >= 5); }

/** Score a list of items. Returns null for (near) zero-energy intakes like water or black coffee. */
export function scoreMeal(items) {
  const n = sumItems(items);
  const ind = indicators(items);
  if (n.kcal < 40) return { score: null, components: [], totals: n, ind, reason: 'too_few_kcal' };
  const E = n.kcal;
  const comp = [];
  // text: the explanation in every app language ({ en, he, ar, … }).
  const add = (key, max, frac, value, text) => comp.push({ key, max, points: r1(max * clamp01(frac)), value, ...text });

  // 1 Fibre density (reference: 14 g per 1000 kcal)
  const fd = (n.fiber / E) * 1000;
  add('fiber', 15, (fd - 4) / (20 - 4), r1(n.fiber), msg('mc_fibre', { fiber: r1(n.fiber), fd: r1(fd) }));

  // 2 Protein share of energy and source quality
  const ps = (n.protein * 4) / E;
  const procMeat = has(items, 'processedmeat');
  add('protein', 10, (ps - 0.05) / (0.18 - 0.05) - (procMeat ? 0.3 : 0), r1(n.protein),
    msg('mc_protein', { g: r1(n.protein), pct: Math.round(ps * 100), proc: procMeat ? (l) => msgIn(l, 'mc_procMeat') : '' }));

  // 3 Fat quality: saturated fat share of energy (neutral when the meal has almost no fat)
  const sp = (n.satFat * 9) / E;
  const fatShare = (n.fat * 9) / E;
  add('fatQuality', 15, fatShare < 0.05 ? 0.5 : (0.15 - sp) / (0.15 - 0.06), r1(n.satFat),
    fatShare < 0.05 ? msg('mc_fatNone') : msg('mc_satFat', { g: r1(n.satFat), pct: Math.round(sp * 100) }));

  // 4 Added / free sugar share of energy
  const as = (n.addedSugar * 4) / E;
  add('addedSugar', 15, 1 - as / 0.10, r1(n.addedSugar), msg('mc_sugar', { g: r1(n.addedSugar), pct: Math.round(as * 100) }));

  // 5 Sodium density
  const nd = (n.sodium / E) * 1000;
  add('sodium', 10, (1600 - nd) / (1600 - 600), Math.round(n.sodium), msg('mc_sodium', { mg: Math.round(n.sodium), d: Math.round(nd) }));

  // 6 Processing (NOVA energy shares). Only foods with a known processing level count; unknown is never treated as ultra-processed.
  const known = E - ind.novaKcal.unknown;
  if (known / E < 0.5) {
    add('processing', 15, 0.5, null, msg('mc_procUnknown', { pct: Math.round((ind.novaKcal.unknown / E) * 100) }));
  } else {
    const n4 = ind.novaKcal[4] / known; const n3 = ind.novaKcal[3] / known;
    add('processing', 15, 1 - n4 - 0.3 * n3, Math.round(n4 * 100),
      msg('mc_proc', { p4: Math.round(n4 * 100), p3: Math.round(n3 * 100), excl: ind.novaKcal.unknown ? (l) => msgIn(l, 'mc_procExcl') : '' }));
  }

  // 7 Plant diversity
  const pc = ind.plantCount;
  add('plants', 10, [0, 0.3, 0.5, 0.7, 0.85, 1][Math.min(pc, 5)], pc, msg(pc === 1 ? 'mc_plants1' : 'mc_plants', { n: pc }));

  // 8 Micronutrient density (K, Ca, Fe, Mg, vit C, folate per 1000 kcal vs half the daily value)
  const micro = Object.entries(DV2).map(([k, dv]) => clamp01(((n[k] || 0) / E * 1000) / (dv / 2)));
  const mAvg = micro.reduce((a, b) => a + b, 0) / micro.length;
  add('micros', 10, mAvg, Math.round(mAvg * 100), msg('mc_micros', { pct: Math.round(mAvg * 100) }));

  const score = Math.round(comp.reduce((a, c) => a + c.points, 0));
  return { score, components: comp, totals: n, ind };
}

export function band(score) {
  if (score == null) return 'na';
  return score >= 75 ? 'excellent' : score >= 60 ? 'good' : score >= 45 ? 'fair' : 'poor';
}

// One evaluation line: the text in every app language plus its references.
const L = (text, refs = []) => ({ ...text, refs });

/** Health evaluation: what is beneficial, less beneficial, missing — with references. */
export function evaluateMeal(items, scored = scoreMeal(items)) {
  const { totals: n, ind } = scored;
  const good = []; const bad = []; const missing = [];
  if (n.kcal < 40) return { good, bad, missing, frameworks: {} };
  const E = n.kcal;
  const fd = (n.fiber / E) * 1000;
  // Food names with this tag, joined per language.
  const names = (tag) => joinT(items.filter((it) => tagsOf(it).includes(tag) && it.grams >= 5).map((it) => resolveFood(it).name));

  if (fd >= 14) good.push(L(msg('ms_goodFibre', { fiber: r1(n.fiber), fd: r1(fd) }), ['reynolds2019']));
  if (has(items, 'legume')) good.push(L(msg('ms_legumes', { names: names('legume') }), ['reynolds2019', 'fadnes2022']));
  if (has(items, 'wholegrain')) good.push(L(msg('ms_wholegrain', { names: names('wholegrain') }), ['aune2016wg']));
  if (has(items, 'nut') || has(items, 'seed')) good.push(L(msg('ms_nuts'), ['aune2016nuts']));
  if (has(items, 'oliveoil')) good.push(L(msg('ms_evoo'), ['predimed2018', 'guaschferre2022']));
  if (has(items, 'oilyfish')) good.push(L(msg('ms_oilyfish'), ['dinu2018']));
  if (has(items, 'fermented')) good.push(L(msg('ms_fermented'), ['wastyk2021']));
  if (ind.polyphenolServings > 0) good.push(L(msg('ms_polyphenols'), ['perezjimenez2010']));
  if (ind.fruitVegG >= 150) good.push(L(msg('ms_fruitveg', { g: Math.round(ind.fruitVegG) }), ['aune2017fv']));
  if (ind.plantCount >= 4) good.push(L(msg('ms_plants', { n: ind.plantCount }), ['mcdonald2018']));
  if (n.protein >= 20) good.push(L(msg('ms_protein', { g: Math.round(n.protein) }), ['bauer2013', 'jager2017']));

  const knownE = E - ind.novaKcal.unknown;
  const n4 = knownE > 0 ? ind.novaKcal[4] / knownE : 0;
  const upfNames = items.filter((it) => resolveFood(it)?.nova === 4);
  if ((knownE / E >= 0.5 && n4 >= 0.3) || ind.novaKcal[4] / E >= 0.3) bad.push(L(msg('ms_upf', { names: joinT(upfNames.map((it) => resolveFood(it).name)) }), ['hall2019', 'lane2024']));
  if (has(items, 'sweetdrink')) bad.push(L(msg('ms_sweetdrink'), ['imamura2015', 'who2015sugars']));
  else if ((n.addedSugar * 4) / E >= 0.1 || n.addedSugar >= 15) bad.push(L(msg('ms_addedSugar', { g: r1(n.addedSugar) }), ['who2015sugars']));
  if ((n.satFat * 9) / E > 0.1 && n.satFat >= 5) bad.push(L(msg('ms_satFat', { g: r1(n.satFat), pct: Math.round((n.satFat * 900) / E) }), ['dga2020']));
  if (n.sodium >= 800 || (n.sodium / E) * 1000 > 1200) bad.push(L(msg('ms_sodium', { mg: Math.round(n.sodium) }), ['he2013']));
  if (has(items, 'processedmeat')) bad.push(L(msg('ms_processedMeat'), ['bouvard2015']));
  else if (has(items, 'redmeat')) bad.push(L(msg('ms_redMeat'), ['bouvard2015']));
  if (has(items, 'refinedgrain') && !has(items, 'wholegrain')) bad.push(L(msg('ms_refined'), ['reynolds2019']));

  const main = E >= 300;
  if (ind.fruitVegG < 50) missing.push(L(msg('ms_needVeg'), ['aune2017fv']));
  if (main && n.fiber < 6) missing.push(L(msg('ms_needFibre'), ['reynolds2019']));
  if (main && n.protein < 15) missing.push(L(msg('ms_needProtein'), ['bauer2013']));
  if (main && fatShareLow(n) && !has(items, 'nut') && !has(items, 'oliveoil')) missing.push(L(msg('ms_needFat'), ['predimed2018']));

  return { good, bad, missing, frameworks: frameworkFit(items, scored) };
}
const fatShareLow = (n) => (n.fat * 9) / Math.max(n.kcal, 1) < 0.15;

function frameworkFit(items, { totals: n, ind }) {
  const E = n.kcal;
  const fv = ind.fruitVegG >= 100; const fiberOk = (n.fiber / E) * 1000 >= 12;
  const plantProt = has(items, 'legume') || has(items, 'nut') || has(items, 'seed');
  const healthyFat = has(items, 'oliveoil') || has(items, 'nut') || items.some((i) => ['avocado', 'tahini', 'olives'].includes(i.foodId));
  const meat = has(items, 'redmeat') || has(items, 'processedmeat');
  const knownE = E - ind.novaKcal.unknown; const upf = knownE / E >= 0.5 && ind.novaKcal[4] / knownE >= 0.3;
  const sugar = (n.addedSugar * 4) / E >= 0.1;
  const lowSod = (n.sodium / E) * 1000 <= 1000;
  const lowSat = (n.satFat * 9) / E <= 0.1;
  const rate = (pos, neg) => (neg >= 2 || pos <= 1 ? 'low' : pos >= 3 && neg === 0 ? 'high' : 'partial');
  const polys = ind.polyphenolServings;
  return {
    med: { fit: rate([fv, fiberOk, healthyFat, plantProt || has(items, 'fish')].filter(Boolean).length, [meat, upf, sugar].filter(Boolean).length), refs: ['predimed2018', 'dinu2018'] },
    greenmed: { fit: rate([polys >= 1, plantProt, fv, items.some((i) => ['green_tea', 'walnuts'].includes(i.foodId))].filter(Boolean).length, [meat, upf].filter(Boolean).length), refs: ['tsaban2021'] },
    dash: { fit: rate([fv, lowSod, lowSat, plantProt || has(items, 'dairy')].filter(Boolean).length, [!lowSod, sugar].filter(Boolean).length), refs: ['appel1997', 'sacks2001'] },
    nova: { fit: knownE / E < 0.5 ? 'unknown' : upf ? 'low' : ind.novaKcal[4] / knownE > 0.1 ? 'partial' : 'high', share4: knownE > 0 ? Math.round((ind.novaKcal[4] / knownE) * 100) : null, typical: true, refs: ['monteiro2019'] },
    gut: { fit: rate([fiberOk, ind.plantCount >= 3, ind.prebioticServings > 0, ind.fermentedServings > 0 || ind.rsServings > 0].filter(Boolean).length, [upf && !fiberOk].filter(Boolean).length), refs: ['makki2018', 'wastyk2021'] },
    cardio: { fit: rate([fiberOk, lowSat, lowSod, fv].filter(Boolean).length, [!lowSat, !lowSod, sugar].filter(Boolean).length), refs: ['reynolds2019', 'he2013'] },
  };
}

// ── Improvement suggestions with before/after deltas ─────────────────────
// A food name inside a sentence: lower case in English (as before), a lower-case first letter in French,
// Spanish and Russian unless the name starts with an acronym; Hebrew and Arabic have no letter case.
const lowerName = (name) => (l) => {
  const s = pick(name, l);
  if (l === 'en') return s.toLowerCase();
  if ((l === 'fr' || l === 'es' || l === 'ru') && !/^\p{Lu}\p{Lu}/u.test(s)) return s.charAt(0).toLocaleLowerCase(l) + s.slice(1);
  return s;
};
const idx = (items, ids) => items.findIndex((i) => ids.includes(i.foodId));
const SWAPS = [
  ['white_bread', 'ww_bread'], ['yogurt_plain', 'greek_yogurt'], ['pita_white', 'pita_ww'], ['hamburger_bun', 'ww_bread'], ['white_rice', 'brown_rice'], ['white_pasta', 'ww_pasta'],
  ['yogurt_fruit', 'greek_yogurt'], ['butter', 'evoo'], ['cola', 'water'], ['orange_juice', 'orange'], ['choc_spread', 'peanut_butter'],
  ['jam', 'strawberries'], ['fries', 'potato'], ['chips', 'almonds'], ['hot_dog', 'chickpeas'], ['deli_turkey', 'eggs'], ['granola', 'oats'],
  ['cookies', 'dark_chocolate'], ['ice_cream', 'greek_yogurt'], ['canola_oil', 'evoo'], ['croissant', 'ww_bread'], ['cheese_yellow', 'cottage'],
];
const SWAP_G = { cola: 330, orange_juice: 130, chips: 28, cookies: 15, ice_cream: 150, jam: 60, choc_spread: 15, granola: 40 };

/**
 * Candidate improvements, each applied to a copy of the meal and re-scored.
 * Returns up to `max` suggestions with positive score gain, filtered by the person's diet/allergies.
 */
export function suggestImprovements(items, profile = {}, max = 4) {
  const base = scoreMeal(items);
  if (base.score == null) return [];
  const n = base.totals; const ind = base.ind;
  const ok = (id) => isFoodOk(id, profile);
  const cands = [];
  // text: the suggestion in every app language.
  const push = (key, newItems, text) => { if (newItems) cands.push({ key, items: newItems, ...text }); };
  const nameOf = (id) => lowerName(FOOD_MAP[id].name);

  for (const [from, to] of SWAPS) {
    const i = idx(items, [from]);
    if (i < 0 || !ok(to)) continue;
    const g = SWAP_G[from] ?? items[i].grams;
    const next = items.map((x, j) => (j === i ? { foodId: to, grams: to === 'water' ? items[i].grams : Math.round(Math.min(items[i].grams, g)) } : x));
    push(`swap_${from}`, next, msg('sg_swap', { from: nameOf(from), to: nameOf(to) }));
  }
  const isBreakfasty = items.some((i) => ['oats', 'greek_yogurt', 'yogurt_plain', 'kefir', 'granola', 'soy_yogurt', 'cottage'].includes(i.foodId));
  if (isBreakfasty && !has(items, 'berry')) {
    const b = ['blueberries', 'raspberries', 'strawberries'].find(ok);
    if (b) push('add_berries', [...items, { foodId: b, grams: 80 }], msg('sg_addBerries', { name: nameOf(b) }));
  }
  if (isBreakfasty && !has(items, 'seed') && ok('chia')) push('add_chia', [...items, { foodId: 'chia', grams: 10 }], msg('sg_addChia'));
  if (ind.fruitVegG < 100 && !isBreakfasty) push('add_salad', [...items, { foodId: 'tomato', grams: 100 }, { foodId: 'cucumber', grams: 100 }, ...(ok('evoo') ? [{ foodId: 'evoo', grams: 5 }] : [])], msg('sg_addSalad'));
  if (ind.fruitVegG < 100 && isBreakfasty && ok('kiwi')) push('add_fruit', [...items, { foodId: 'kiwi', grams: 70 }], msg('sg_addFruit'));
  if (n.kcal >= 300 && (n.fiber / n.kcal) * 1000 < 12 && !isBreakfasty) {
    const l = ['chickpeas', 'lentils', 'white_beans'].find(ok);
    if (l) push('add_legume', [...items, { foodId: l, grams: 80 }], msg('sg_addGrams', { g: 80, name: nameOf(l) }));
  }
  if (!has(items, 'nut') && !has(items, 'seed') && n.kcal >= 200) {
    const nut = ['walnuts', 'almonds', 'pumpkin_seeds'].find(ok);
    if (nut) push('add_nuts', [...items, { foodId: nut, grams: 15 }], msg('sg_addGrams', { g: 15, name: nameOf(nut) }));
  }
  // Halve the saltiest high-sodium item.
  if (n.sodium > 800) {
    const salty = items.map((it, i) => ({ i, na: sumItems([it]).sodium })).sort((a, b) => b.na - a.na)[0];
    const it = items[salty.i];
    if (salty.na > 300) push('less_salt', items.map((x, j) => (j === salty.i ? { ...x, grams: Math.round(x.grams / 2) } : x)), msg('sg_lessSalt', { name: lowerName(resolveFood(it).name) }));
  }

  const out = cands.map((c) => {
    const after = scoreMeal(c.items);
    const d = (k) => after.totals[k] - n[k];
    return { ...c, before: base.score, after: after.score, gain: (after.score ?? 0) - base.score, delta: { kcal: d('kcal'), fiber: d('fiber'), protein: d('protein'), satFat: d('satFat'), addedSugar: d('addedSugar'), sodium: d('sodium'), polyphenols: d('polyphenols'), plants: after.ind.plantCount - ind.plantCount } };
  }).filter((c) => c.gain > 0).sort((a, b) => b.gain - a.gain);
  const seen = new Set();
  return out.filter((c) => { const k = c.key.split('_')[0] + c.key.split('_')[1]; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, max);
}

/** One-call analysis used by the analyzer, the diary and the assistant. */
export function analyzeMeal(items, profile = {}) {
  const scored = scoreMeal(items);
  return { ...scored, band: band(scored.score), evaluation: evaluateMeal(items, scored), suggestions: suggestImprovements(items, profile) };
}
