import { langName, normLang, pick } from './langs.js';
import { msgIn } from './i18n/msg.js';
// Offline assistant + context builder, shared by the server and the browser-only demo.
import { REF_MAP, REFERENCES } from './evidence.js';
import { FOODS, FOOD_MAP } from './foods.js';
import { sumItems } from './nutrition.js';
import { assessNova } from './novaAssess.js';

const LIBRARY = REFERENCES.map((r) => `[${r.id}] ${r.title} — ${r.journal} ${r.year}. Design: ${r.design}${r.n ? `, n=${r.n}` : ''}. Inference: ${r.inference}. Finding: ${r.findings} Limitations: ${r.limitations}`).join('\n');

export const SYSTEM_PROMPT = `You are the nutrition assistant inside NutriLongevity AI, an evidence-based app focused on healthy ageing, cardiometabolic health, gut health and diet quality.

How to answer:
- Be practical and specific to the user's profile, targets and logged/planned food (given in <user_context>). Prefer whole-food, Mediterranean / Green-Mediterranean, DASH and plant-forward patterns.
- Ground claims in the evidence library below. Cite with the exact tag [ref:ID] using only IDs from the library. Never invent studies, numbers or DOIs. If no library entry supports a point, say it is general nutrition knowledge or that evidence is limited.
- Always distinguish association from causation, and established findings from emerging research (e.g. most microbiome findings are emerging). State uncertainty plainly, including inter-individual variation (e.g. glucose responses).
- Nutrient numbers for foods must come from the food table provided in the user context; if a value is not there, say it is an estimate.
- Safety: you do not diagnose, treat or replace a physician or registered dietitian. Respect the user's allergies, conditions and medications; flag anything potentially unsafe (e.g. warfarin and vitamin K, kidney disease and potassium/protein, glucose-lowering drugs and carbohydrate changes, pregnancy, eating-disorder history — never encourage restriction in that case). Recommend professional care for symptoms, red flags or medical decisions.
- Do not present any composite score as a validated measure of longevity.
- Reply in the language of the user's latest message, whatever language it is. If that is unclear (only food names or numbers), use the app language given in the user context. Keep food names, numbers and [ref:ID] tags exact. Keep answers concise: short paragraphs or bullets, under ~250 words unless asked for more.

<evidence_library>
${LIBRARY}
</evidence_library>`;

function foodTable(ids) {
  return ids.map((id) => FOOD_MAP[id]).filter(Boolean).map((f) => {
    const p = f.per100;
    return `${f.id}: ${f.name.en} per100g kcal ${p.kcal}, protein ${p.protein} g, carbs ${p.carbs} g, fiber ${p.fiber} g, fat ${p.fat} g (sat ${p.satFat}), sugars ${p.sugars} g, sodium ${p.sodium} mg, NOVA ${f.nova ?? (f.novaRange ? f.novaRange.join('-') + ' (depends on the product)' : 'unknown')}, source ${f.status}`;
  }).join('\n');
}

export function buildContext({ profile, targets, todayMeals, week, lang, todayLogs = [] }) {
  const lines = [];
  lines.push(`Language: ${langName(lang)}`);
  if (profile) lines.push(`Profile: age ${profile.age}, sex ${profile.sex}, ${profile.heightCm} cm, ${profile.weightKg} kg, activity ${profile.activity}, goal ${profile.goal}, diet ${profile.diet}, allergies ${(profile.allergies || []).join(', ') || 'none'}, conditions ${(profile.conditions || []).join(', ') || 'none'}, medications: ${profile.medications || 'none stated'}, strength sessions/week ${profile.strengthTraining || 0}.`);
  if (targets) lines.push(`Targets: ${targets.kcal} kcal, protein ≥${targets.protein} g, fibre ≥${targets.fiber} g, sat fat <${targets.satFatMax} g, sodium <${targets.sodiumMax} mg, added sugar <${targets.addedSugarMax} g.`);
  const ids = new Set();
  if (todayMeals?.length) {
    lines.push("Today's planned meals:");
    for (const m of todayMeals) {
      const t = sumItems(m.items);
      m.items.forEach((i) => i.foodId && ids.add(i.foodId));
      lines.push(`- ${m.slot}: ${m.name?.en || m.title} — ${m.items.map((i) => `${i.foodId || i.product?.name?.en} ${i.grams} g`).join(', ')} | ${Math.round(t.kcal)} kcal, P ${Math.round(t.protein)} g, fibre ${Math.round(t.fiber)} g, sodium ${Math.round(t.sodium)} mg`);
    }
  }
  if (todayLogs.length) {
    lines.push("Meals logged today (food diary, most recent last):");
    for (const l of todayLogs) {
      const t = sumItems(l.items);
      lines.push(`- ${l.slot}: ${l.title || ''} — ${l.items.map((i) => `${i.foodId || i.product?.name?.en} ${i.grams} g`).join(', ')} | ${Math.round(t.kcal)} kcal, P ${Math.round(t.protein)} g, fibre ${Math.round(t.fiber)} g, added sugar ${Math.round(t.addedSugar)} g, sodium ${Math.round(t.sodium)} mg${l.meta?.score != null ? `, meal quality score ${l.meta.score}/100 (app's descriptive index)` : ''}`);
      l.items.forEach((i) => i.foodId && ids.add(i.foodId));
    }
  }
  if (week && week.nDays) {
    lines.push(`Last 7 days (${week.nDays} days logged): avg ${Math.round(week.avg.kcal)} kcal, protein ${Math.round(week.avg.protein)} g, fibre ${Math.round(week.avg.fiber)} g, sodium ${Math.round(week.avg.sodium)} mg, ${week.ind.plantCount} different plants, UPF ${Math.round(week.ind.upfPct)}% of energy.`);
  }
  // Fibre-rich and relevant foods so the model can quote real values.
  ['lentils', 'chickpeas', 'black_beans', 'white_beans', 'oats', 'chia', 'flax', 'raspberries', 'pear', 'kiwi', 'almonds', 'bulgur', 'barley', 'avocado', 'prunes'].forEach((i) => ids.add(i));
  lines.push('Food table (USDA SR Legacy reference values unless stated):');
  lines.push(foodTable([...ids]));
  return lines.join('\n');
}

export function extractRefs(text) {
  const ids = [...new Set([...String(text).matchAll(/\[ref:([a-z0-9_]+)\]/gi)].map((m) => m[1]))];
  return ids.filter((id) => REF_MAP[id]);
}

export function stripUnknownRefs(text) {
  return String(text).replace(/\[ref:([a-z0-9_]+)\]/gi, (m, id) => (REF_MAP[id] ? m : ''));
}

// ── Offline, rule-based assistant ─────────────────────────────────────────
// Deterministic answers built from the food table and evidence library, used when no API key is set.
function topBy(key, n = 8, filter = () => true) {
  return FOODS.filter(filter).filter((f) => f.per100.kcal > 0).sort((a, b) => b.per100[key] - a.per100[key]).slice(0, n);
}

const REFUSAL = {
  en: 'I can’t help with that request. For medical questions please speak with your physician or a registered dietitian.',
  he: 'אינני יכול לעזור בבקשה הזו. בשאלות רפואיות כדאי לפנות לרופא/ה או לדיאטנית קלינית.',
  ar: 'لا يمكنني المساعدة في هذا الطلب. للأسئلة الطبية يُرجى التحدث مع طبيبك أو أخصائي تغذية معتمد.',
  ru: 'Я не могу помочь с этим запросом. С медицинскими вопросами обратитесь к врачу или дипломированному диетологу.',
  fr: 'Je ne peux pas vous aider avec cette demande. Pour les questions médicales, adressez-vous à votre médecin ou à un diététicien diplômé.',
  es: 'No puedo ayudarte con esa petición. Para cuestiones médicas, consulta a tu médico o a un dietista-nutricionista titulado.',
};
export const refusalText = (lang) => REFUSAL[lang] || REFUSAL.en;

// Offline (rule-based) answers are written in all six app languages (shared/i18n/msg.*.js).
// Questions in Arabic, Russian, French or Spanish are matched by adding the English keyword the rules already know.
// A keyword must start a word, so "transport" is not "sport"; stems stay open at the end ("клетчатк…", "objectifs").
// Arabic words may carry "ال", "و", "ف", "ب", "ل" or "ك" in front ("الألياف", "للتمارين"). Words that would also
// start other words end at a word boundary: "صحي" (healthy) is not "صحيح" (correct), "végétaux" is not "végétarien".
const KW = (src) => new RegExp(String.raw`(?:^|[^\p{L}])(?:${src})`, 'u');
const AR = (src) => String.raw`[وف]?(?:[بلك]?ال|لل)?(?:${src})`;
const END = String.raw`(?![\p{L}])`;
const KEYWORDS = [
  [KW(`${AR('أكلت|وجبتي|تحسين|هدف')}|съел|мой приём|улучш|цел(?:ь|и|ью|ей)(?![а-яё])|j[’']ai mangé|mon repas|améliorer|objectif|he comido|comí|mi comida|mejorar|objetivo`), 'my meal improve target'],
  [KW(`${AR('[أا]لياف')}|клетчат|волокн|fibras?${END}`), 'fiber'],
  [KW(`${AR('سكر الدم|[غج]لوكوز|[إا]نسولين')}|глюкоз|сахар в крови|инсулин|glycémie|insuline|glucosa|azúcar en (?:la )?sangre|insulina`), 'glucose'],
  [KW(`${AR('معالج')}|(?:ультра)?переработ|(?:ultra-?)?transformé|(?:ultra-?)?procesad`), 'processed'],
  [KW(`${AR('تمرين|تمارين')}|спорт|тренир|sport(?:s|if|ive|ifs|ives)?${END}|entraînement|ejercicio|entrenamiento`), 'exercise'],
  [KW(`${AR(`نبات(?:ات)?${END}|تنوع`)}|растени|разнообраз|v[ée]g[ée]ta(?:l|le|les|ux)${END}|diversité|plantas|diversidad`), 'plant diversity'],
  [KW(`${AR('فطور|[إا]فطار')}|завтрак|petit[- ]déjeuner|desayuno`), 'breakfast'],
  [KW(`${AR(`صحي(?:[ةه])?${END}`)}|полезн|здоров|sain(?:e|s|es)?${END}|saludable`), 'healthy'],
];
export function expandKeywords(message) {
  const q = String(message || '').toLowerCase();
  const add = KEYWORDS.filter(([re]) => re.test(q)).map(([, en]) => en);
  return add.length ? `${q} ${add.join(' ')}` : q;
}

// The answer language, as the AI does it: the language of the question. Hebrew, Arabic and Cyrillic script decide
// at once. Latin script is scored on common question words and accents (English, French or Spanish); a question
// with no clue at all ("fibre?") is answered in the app language when that uses Latin script, else in English.
const LATIN = new Set(['en', 'fr', 'es']);
const words = (s) => new Set(s.split(' '));
const LATIN_WORDS = {
  en: words('what which how why when is are does do can should the my i to of with without for after before eat eating foods food rich more most best good much many every day healthy'),
  fr: words('quel quels quelle quelles comment pourquoi quand est sont les des du de la le une un mon ma mes je que qui avec sans pour après avant manger aliment aliments riche riches plus bon bonne meilleur repas légumes faut peux peut dois tous jours sain saine santé'),
  es: words('qué que cuál cuáles cómo como por cuándo es son los las el la un una mi mis yo con sin para después antes comer alimento alimentos rico ricos más bueno buena mejor comida verduras debo puedo tienen tiene todos días saludable'),
};
function latinScores(s) {
  const tokens = s.toLowerCase().match(/\p{L}+/gu) || [];
  const score = Object.fromEntries(Object.entries(LATIN_WORDS).map(([l, set]) => [l, tokens.filter((t) => set.has(t)).length]));
  if (/[ñ¿¡]/i.test(s)) score.es += 2;
  if (/[áíóú]/i.test(s)) score.es += 1;
  if (/[àâçèêëîïôùûœ]/i.test(s)) score.fr += 2;
  return score;
}
// The language a text clearly signals, or null when it gives no clue.
function langClue(s, fallback) {
  if (/[\u0590-\u05FF]/.test(s)) return 'he';
  if (/[\u0600-\u06FF]/.test(s)) return 'ar';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
  const score = latinScores(s);
  const top = Math.max(...Object.values(score));
  if (top === 0) return null;
  const best = Object.keys(score).filter((l) => score[l] === top);
  return best.includes(fallback) ? fallback : best[0];
}
export function answerLang(message, appLang) {
  const s = String(message || '');
  const app = appLang ? normLang(appLang) : 'en';
  const fallback = LATIN.has(app) ? app : 'en';
  // "Is this ultra-processed: <pasted label>": a label can be in another language than the question, so the text
  // before the colon decides when it gives a clue, and the whole text only when it does not.
  const colon = s.indexOf(':');
  return (colon > 0 && langClue(s.slice(0, colon), fallback)) || langClue(s, fallback) || fallback;
}

export function fallbackAnswer(message, contextText = '', extra = {}) {
  const q = expandKeywords(message);
  const l = answerLang(message, extra.lang);
  const M = (key, params) => msgIn(l, key, params);
  const tx = (x) => x[l] || x.en;
  const has = (...w) => w.some((x) => q.includes(x));
  const artifact = extra.where === 'artifact';
  let text; let refs = [];

  const last = extra.lastMeal;
  if (last && extra.analyze && has('i ate', 'what i ate', 'my meal', 'this meal', 'improve', 'target', 'אכלתי', 'הארוחה', 'לשפר', 'יעד')) {
    const a = extra.analyze(last.items);
    const tg = extra.targets;
    const pct = (v, tv) => (tv ? Math.round((v / tv) * 100) : null);
    const lines = [
      M('as_lastMeal', { title: last.title || '', score: a.score ?? '—' }),
      a.evaluation.good.length ? M('as_good', { list: a.evaluation.good.map(tx).join(' ') }) : '',
      a.evaluation.bad.length ? M('as_bad', { list: a.evaluation.bad.map(tx).join(' ') }) : '',
      a.evaluation.missing.length ? M('as_missing', { list: a.evaluation.missing.map(tx).join(' ') }) : '',
      a.suggestions.length ? M('as_improve', { list: a.suggestions.slice(0, 2).map((x) => M('as_sugg', { text: tx(x), before: x.before, after: x.after })).join(' ') }) : '',
      tg ? M('as_contrib', { fiber: pct(a.totals.fiber, tg.fiber), protein: pct(a.totals.protein, tg.protein), kcal: pct(a.totals.kcal, tg.kcal) }) : ''];
    const refs = [...new Set([...a.evaluation.good, ...a.evaluation.bad, ...a.evaluation.missing].flatMap((x) => x.refs))].slice(0, 6);
    return { text: lines.filter(Boolean).join('\n') + (refs.length ? '\n' + refs.map((r) => `[ref:${r}]`).join(' ') : ''), refs };
  }
  // "Is this ultra-processed: <ingredient list>" — the list itself may name sugar, glucose syrup or fibre, so the
  // question before the colon decides the topic.
  const colon = String(message).indexOf(':');
  const pasted = colon >= 0 ? String(message).slice(colon + 1).trim() : '';
  const UPF_WORDS = ['ultra', 'processed', 'nova', 'מעובד'];
  const upfList = pasted && UPF_WORDS.some((x) => expandKeywords(String(message).slice(0, colon)).includes(x));
  const upfAnswer = () => {
    // The same NOVA check as the scanner, so a pasted list in any of the six languages gets the same answer.
    const a = pasted ? assessNova(pasted) : null;
    return `${M('as_upf')}\n\n${!a ? M('as_upfTip')
      : a.insufficient ? `${tx(a.message)} ${tx(a.explanation)}`
        : M('as_upfYours', { nova: a.group, reason: tx(a.explanation) })}`;
  };
  if (upfList) {
    text = upfAnswer();
  } else if (has('fiber', 'fibre', 'סיב')) {
    const list = topBy('fiber', 10, (f) => f.per100.kcal < 450 || ['chia', 'flax'].includes(f.id))
      .map((f) => (f.unit
        ? M('as_fibreItemUnit', { name: pick(f.name, l), fiber: f.per100.fiber, per: Math.round(f.per100.fiber * f.unit[1] / 10) / 10, unit: f.unit[0], unitG: f.unit[1] })
        : M('as_fibreItem', { name: pick(f.name, l), fiber: f.per100.fiber }))).join('\n');
    text = `${M('as_fibreIntro')}\n${list}\n\n${M('as_fibreTip')}`;
  } else if (has('glucose', 'sugar spike', 'blood sugar', 'insulin', 'סוכר בדם', 'גלוקוז')) {
    text = M('as_glucose');
    refs = ['atkinson2021', 'zeevi2015'];
  } else if (has(...UPF_WORDS)) {
    text = upfAnswer();
  } else if (has('exercise', 'workout', 'training', 'after gym', 'אימון', 'ספורט')) {
    text = M('as_exercise');
  } else if (has('plant', 'diversity', 'variety', 'צמחים', 'מגוון')) {
    text = M('as_plants');
  } else if (has('breakfast', 'ארוחת בוקר')) {
    text = M('as_breakfast');
  } else if (has('healthy', 'בריא', 'meal')) {
    // The planned-meal lines in the context are written in English for the AI, so they are shown only in English answers.
    const m = l === 'en' && contextText.match(/Today's planned meals:\n([\s\S]*?)(\nLast 7|\nFood table)/);
    text = `${M('as_healthy')}${m ? `\n\n${M('as_mealsToday')}\n${m[1]}` : ''}\n\n${M(artifact ? 'as_offlineArtifact' : 'as_offlineServer')}`;
  } else {
    text = M(artifact ? 'as_introArtifact' : 'as_introServer');
  }
  refs = [...new Set([...refs, ...extractRefs(text)])];
  return { text, refs };
}


// ── AI meal parsing (shared by the Node server and the claude.ai page) ────
import { FOODS as ALL_FOODS } from './foods.js';
import { parseMeal } from './mealParser.js';

const VOCAB = ALL_FOODS.map((f) => `${f.id}: ${f.name.en} / ${f.name.he}${f.unit ? ` (1 ${f.unit[0]} ≈ ${f.unit[1]} g)` : ''}`).join('\n');

export const MEAL_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items', 'questions', 'mealName'],
  properties: {
    mealName: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['name', 'foodId', 'grams', 'quantity', 'cooking', 'per100', 'nova'],
        properties: {
          name: { type: 'string' },
          foodId: { type: ['string', 'null'] },
          grams: { type: 'number' },
          quantity: { type: 'string', enum: ['stated', 'estimated'] },
          cooking: { type: ['string', 'null'] },
          nova: { type: ['integer', 'null'] },
          per100: {
            type: ['object', 'null'], additionalProperties: false,
            required: ['kcal', 'protein', 'carbs', 'fat', 'satFat', 'fiber', 'sugars', 'addedSugar', 'sodium'],
            properties: Object.fromEntries(['kcal', 'protein', 'carbs', 'fat', 'satFat', 'fiber', 'sugars', 'addedSugar', 'sodium'].map((k) => [k, { type: 'number' }])),
          },
        },
      },
    },
    questions: { type: 'array', items: { type: 'string' } },
  },
};

export function mealParsePrompt(text, lang, hasImage) {
  return `You convert a person's description${hasImage ? ' and photo' : ''} of what they ate into structured food items for a nutrition app.

Food database (id: English / Hebrew, typical unit):
${VOCAB}

Rules:
- Split the meal into its foods. Map each to the database id of the SAME food (e.g. "whole wheat toast" → ww_bread, "omelette" → eggs plus oil). Break home-made or composite dishes into their likely ingredients from the database when that is reasonable (e.g. a home-made protein pancake → oats, eggs, whey, banana; shakshuka → eggs, tomato, onion, red_pepper, evoo).
- For a food that is not in the database and cannot be broken down (e.g. a branded product, schnitzel, falafel), set foodId to null and give your best per-100 g estimate in per100; otherwise set per100 to null. Always set nova to null — processing is assessed only from a real ingredient list, never guessed.
- grams: use the stated amount; otherwise estimate a typical adult portion and set quantity "estimated". Weights are as eaten (cooked grains and legumes are cooked weight). Add cooking oil when something was fried or sautéed and no fat is mentioned (typically 5 g per item).
- cooking: fried, baked, grilled, boiled, raw or null.
- questions: at most 2 short questions, only where an unclear amount would change the result a lot (e.g. "How many slices of pizza?"). Write them in ${langName(lang)}.
- mealName: a short name for the meal in ${langName(lang)}.
- Never invent nutrition values for foods that have a database id.

Meal description: """${String(text || '').slice(0, 2000)}"""`;
}

/** Convert the AI's JSON into app items; anything unusable falls back to the rule-based parser. */
export function normalizeAiMeal(json, text, lang) {
  const items = [];
  for (const it of json?.items || []) {
    const grams = Math.max(1, Math.min(3000, Math.round(Number(it.grams) || 0)));
    if (!grams) continue;
    if (it.foodId && FOOD_MAP[it.foodId]) { items.push({ foodId: it.foodId, grams, label: it.name, quantity: it.quantity === 'stated' ? 'stated' : 'assumed', cooking: it.cooking || null }); continue; }
    const p = it.per100;
    if (!p || !Number.isFinite(Number(p.kcal))) continue;
    const per100 = {};
    for (const k of ['kcal', 'protein', 'carbs', 'fat', 'satFat', 'fiber', 'sugars', 'addedSugar', 'sodium']) per100[k] = Math.max(0, Number(p[k]) || 0);
    items.push({ grams, label: it.name, quantity: it.quantity === 'stated' ? 'stated' : 'assumed', cooking: it.cooking || null,
      product: { id: `ai:${String(it.name).slice(0, 40)}`, name: { en: it.name, he: it.name }, per100, nova: null, novaBasis: 'unknown', status: 'ai-estimate', emoji: '🍽️', tags: [] } });
  }
  if (!items.length) return parseMeal(text, lang);
  return { items, questions: (json.questions || []).slice(0, 3).map((q) => ({ text: String(q) })), unrecognized: [], mealName: json.mealName || '', mode: 'ai' };
}
