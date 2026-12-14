// Product information extraction from retrieved content (HTML pages, pasted text, label photos, PDFs).
// The AI (or the heuristic parser) may only report what the source actually contains; unit conversions
// (kJ→kcal, salt↔sodium, per-serving→per-100 g) are done here in code and labelled "calculated".
import { msg } from './i18n/msg.js';
import { LIST_HEADER } from './i18n/ingredients.js';

const KEYS = ['kcal', 'protein', 'carbs', 'sugars', 'addedSugar', 'fat', 'satFat', 'fiber', 'sodium'];
const num = (v) => { if (v == null || v === '') return null; const n = Number(String(v).replace(',', '.').replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : null; };
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

/** Pull JSON-LD, meta tags and readable text out of an HTML page. */
export function parseHtml(html) {
  const jsonld = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1].trim()); jsonld.push(...(Array.isArray(j) ? j : j['@graph'] ? j['@graph'] : [j])); } catch { /* invalid block */ }
  }
  const meta = {};
  for (const m of html.matchAll(/<meta\s+[^>]*(?:property|name)=["']([^"']+)["'][^>]*content=["']([^"']*)["'][^>]*>/gi)) meta[m[1].toLowerCase()] = decode(m[2]);
  for (const m of html.matchAll(/<meta\s+[^>]*content=["']([^"']*)["'][^>]*(?:property|name)=["']([^"']+)["'][^>]*>/gi)) meta[m[2].toLowerCase()] ??= decode(m[1]);
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').trim());
  const lang = html.match(/<html[^>]*\blang=["']([^"']+)/i)?.[1] || null;
  const text = decode(html
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h\d|\/dt|\/dd|\/section)[^>]*>/gi, "\n")
    .replace(/<(td|th)[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t ]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  const products = jsonld.filter((o) => /Product|Food|MenuItem/i.test([].concat(o['@type'] || []).join(' ')));
  return { jsonld: products, meta, title, lang, text };
}

const KEYWORDS = /(ingredient|ingr[ée]dient|ingrediente|состав|المكونات|مكونات|רכיבים|מרכיבים|nutrition|nutricional|пищевая ценность|энергетическая ценность|الغذائية|ערכים תזונתיים|סימון תזונתי|energy|[ée]nergie|energ[íi]a|энерг|الطاقة|אנרגיה|kcal|ккал|سعرة|קלוריות|calories|allergen|allerg[èe]ne|al[ée]rgeno|аллерген|مسببات الحساسية|אלרגנים|serving|portion|porci[óo]n|порци|حصة|מנה|per 100|pour 100|por 100|на 100|в 100|لكل 100|ל-?100|100 ?(g|ml|г|мл|غ|مل|גרם|מ"ל))/i;
/** Keep the parts of the page text that matter (around ingredient/nutrition keywords), capped in size. */
export function focusText(text, max = 24000) {
  if (text.length <= max) return text;
  const lines = text.split('\n');
  const keep = new Set();
  lines.forEach((l, i) => { if (KEYWORDS.test(l)) for (let k = Math.max(0, i - 3); k <= Math.min(lines.length - 1, i + 25); k++) keep.add(k); });
  let out = lines.slice(0, 40).join('\n') + '\n…\n' + [...keep].sort((a, b) => a - b).map((i) => lines[i]).join('\n');
  return out.slice(0, max);
}

// ── Heuristic extraction (no AI) ────────────────────────────────────────
// Label words in English, Hebrew, French, Spanish, Russian and Arabic. A value counts only when it follows its own
// word; "fat" and "salt" must also start a cell, line or list item, so "saturated fat" or "salted" never count.
const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const GAP = String.raw`[^\n\d]{0,20}`;
const ITEM = String.raw`(?:^|[\n|,;:(،؛])\s*`;
const KJ = String.raw`(?:kj|кдж|كيلو ?جول)`;
const KCAL = String.raw`(?:kcal|ккал|كيلو ?كالوري|سعرة(?: حرارية)?|سعرات(?: حرارية)?)`;
const ENERGY = String.raw`(?:energy|[ée]nergie|energ[íi]a|valor energ[ée]tico|calories|энергетическая ценность|калорийность|энерги[яи]|الطاقة|السعرات(?: الحرارية)?)`;
const R = (src) => new RegExp(src, 'i');
const NUTRI_RE = [
  ['kcal', R(String.raw`(?:${ENERGY}|אנרגיה|קלוריות)[^\n\d]{0,40}?(?:${NUM}\s*${KJ}[^\n\d]{0,8})?${NUM}\s*(?:${KCAL}|קק"ל|קלוריות)`)],
  ['kcalHe', /(?:אנרגיה|קלוריות)\s*\(?\s*(?:קלוריות|קק"ל|kcal)?\s*\)?[^\n\d]{0,12}(\d+(?:[.,]\d+)?)/i],
  // The unit before the number: "ккал: 260", "(سعرة حرارية) 250", "(kcal) 250". Never a kJ value, and never after
  // a heading that names both units ("(kJ/kcal) 1850/441"), where the first number is kJ.
  ['kcalUnitFirst', R(String.raw`${ENERGY}(?:(?!${KJ})[^\n\d]){0,40}?${KCAL}\s*\)?\s*[:\-–]?\s*${NUM}(?![\d.,]|\s*${KJ})`)],
  ['satFat', R(String.raw`(?:saturat\w*|of which saturates|satur[ée]s|saturad[oa]s|насыщенн[а-яё]*(?:\s+жирн[а-яё]*\s+кислот[а-яё]*|\s+жир[а-яё]*)?|(?:ال)?دهون (?:ال)?مشبعة|שומן רווי|חומצות שומן רוויות|מתוכם שומן רווי|מתוכן שומן רווי)${GAP}${NUM}`)],
  ['fat', R(String.raw`${ITEM}(?:total fat|fat|mati[èe]res grasses|lipides|grasas(?: totales)?|l[íi]pidos|жиры|жир(?![а-яё])|(?:ال)?دهون(?: الكلية)?|שומנים|שומן)(?!\s*(?:רווי|satur|(?:ال)?مشبع))${GAP}${NUM}`)],
  ['sugars', R(String.raw`(?:of which sugars|sugars|sucres|az[úu]cares|сахара|сахар(?:ов)?(?![а-яё])|(?:ال)?سكريات|סוכרים|מתוכן סוכרים|מתוכם סוכרים)(?!\s*(?:ajout|a[ñn]adid|(?:ال)?مضاف))${GAP}${NUM}`)],
  ['addedSugar', R(String.raw`(?:added sugars?|sucres ajout[ée]s|az[úu]cares a[ñn]adidos|добавленн[а-яё]* сахар[а-яё]*|(?:ال)?سكريات (?:ال)?مضافة|سكر مضاف|סוכר מוסף|סוכרים מוספים)${GAP}${NUM}`)],
  ['carbs', R(String.raw`(?:carbohydrates?|glucides|hidratos de carbono|carbohidratos|углевод[а-яё]*|(?:ال)?كربوهيدرات|פחמימות)${GAP}${NUM}`)],
  ['fiber', R(String.raw`(?:fib(?:re|er)|dietary fib(?:re|er)|fibras?|пищев[а-яё]* волокн[а-яё]*|клетчатк[а-яё]*|(?:ال)?[أا]لياف|סיבים תזונתיים|סיבים)${GAP}${NUM}`)],
  ['protein', R(String.raw`(?:proteins?|prot[ée]ines?|prote[íi]nas?|белк[а-яё]*|белок|(?:ال)?بروتين(?:ات)?|חלבונים|חלבון)${GAP}${NUM}`)],
  ['sodium', R(String.raw`(?:sodium|sodio|натри[йя]|(?:ال)?صوديوم|נתרן)${GAP}${NUM}\s*(mg|g|мг|г|ملغ|مغ|ملجم|غ|جم|מ"ג|מג|גרם)?`)],
  ['salt', R(String.raw`${ITEM}(?:salt|sel|sal|сол[ьи]|(?:ال)?ملح|מלח)(?![a-zà-ÿа-яё؀-ۿ])${GAP}${NUM}`)],
];
// Where an ingredient list ends: the next section of the label.
const SECTION = [
  'nutrition', 'ערכים תזונתיים', 'סימון תזונתי', 'allergen', 'אלרגנים', 'may contain', 'עלול להכיל', 'storage', 'אחסון', 'best before',
  'valeurs? nutritionnelles?', 'informations? nutritionnelles?', 'd[ée]claration nutritionnelle', 'allerg[èe]nes?', 'peut contenir', 'traces? [ée]ventuelles?', '[àa] conserver', 'conditions de conservation', '[àa] consommer',
  'informaci[óo]n nutricional', 'valor(?:es)? nutricional(?:es)?', 'al[ée]rgenos?', 'puede contener', 'conservar', 'condiciones de conservaci[óo]n', 'consumir preferentemente',
  'пищевая ценность', 'энергетическая ценность', 'может содержать', 'хранить', 'условия хранения', 'срок годности', 'годен до',
  'القيم(?:ة)? الغذائية', '(?:ال)?معلومات (?:ال)?غذائية', 'الحقائق الغذائية', 'قد يحتوي', 'يحفظ', 'تاريخ الانتهاء',
].join('|');
const NEXT = `(?:${SECTION}|${LIST_HEADER})`;
// The list ends at a line or cell that opens the next section, or at ". Nutrition…" on one pasted line.
const ING_RE = R(String.raw`(?:${LIST_HEADER})\s*[:：]\s*([\s\S]{2,1500}?)(?=[.;]?\s*\n\s*(?:${NEXT}|$)|[.;]\s+${NEXT}|\s+\|\s*${NEXT}|[.;]?\s*$)`);
const NUTRI_HEAD = R(String.raw`(?:nutrition|ערכים תזונתיים|סימון תזונתי|informaci[óo]n nutricional|valor(?:es)? nutricional(?:es)?|пищевая ценность|энергетическая ценность|القيم(?:ة)? الغذائية|(?:ال)?معلومات (?:ال)?غذائية|الحقائق الغذائية)[\s\S]{0,1500}`);
// Arabic-Indic and Persian digits, and the Arabic decimal and thousands signs.
const westernDigits = (t) => t.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/٫/g, '.').replace(/٬/g, '');

function jsonldNutrition(prod) {
  const n = prod?.nutrition;
  if (!n) return null;
  const g = (k) => num(n[k]);
  return {
    basis: /100/.test(String(n.servingSize || '')) ? (/ml/i.test(n.servingSize) ? 'per100ml' : 'per100g') : n.servingSize ? 'perServing' : 'unknown',
    servingSize: n.servingSize || null,
    values: { kcal: g('calories'), protein: g('proteinContent'), carbs: g('carbohydrateContent'), sugars: g('sugarContent'), fat: g('fatContent'), satFat: g('saturatedFatContent'), fiber: g('fiberContent'), sodium: n.sodiumContent ? (/mg/i.test(n.sodiumContent) ? g('sodiumContent') : g('sodiumContent') * 1000) : null, transFat: g('transFatContent') },
  };
}

export function heuristicExtract({ text: raw = '', jsonld = [], meta = {}, title = '' }) {
  const text = westernDigits(String(raw));
  const prod = jsonld[0] || null;
  const brand = typeof prod?.brand === 'string' ? prod.brand : prod?.brand?.name || meta['product:brand'] || null;
  const name = prod?.name || meta['og:title'] || title || null;
  const ingM = text.match(ING_RE);
  const ingredientsText = (prod?.ingredients || ingM?.[1] || '').toString().replace(/\s+/g, ' ').trim().replace(/[\s.;,]+$/, '') || null;
  const jl = jsonldNutrition(prod);
  let values = jl?.values || {};
  let basis = jl?.basis || 'unknown';
  if (!jl) {
    const zone = text.match(NUTRI_HEAD)?.[0] || '';
    if (zone) {
      // "مل" is ml but "ملغ"/"ملجم" is mg.
      basis = /100\s*(ml|מ"ל|מל|мл|مل(?!غ|ج))/i.test(zone) ? 'per100ml' : /100\s*(g|גרם|gr|г|غ|جم|جرام)/i.test(zone) ? 'per100g' : 'unknown';
      for (const [k, re] of NUTRI_RE) {
        const m = zone.match(re); if (!m) continue;
        if (k === 'kcal') values.kcal = num(m[2]);
        else if (k === 'kcalHe' || k === 'kcalUnitFirst') values.kcal ??= num(m[1]);
        else if (k === 'sodium') values.sodium = m[2] && /^(g|г|غ|جم|גרם)$/i.test(m[2]) ? num(m[1]) * 1000 : num(m[1]);
        else values[k] ??= num(m[1]);
      }
    }
  }
  return {
    found: Boolean(ingredientsText || Object.values(values).some((v) => v != null)),
    productName: name, brand, manufacturer: prod?.manufacturer?.name || null,
    barcode: prod?.gtin13 || prod?.gtin || prod?.gtin12 || prod?.gtin8 || null, category: prod?.category || null, image: (Array.isArray(prod?.image) ? prod.image[0] : prod?.image?.url || prod?.image) || meta['og:image'] || null,
    ingredientsText, ingredientsComplete: null, processingInfo: null, claims: [], servingSize: jl?.servingSize || null, servingSizeG: null,
    basis, nutrition: values, quotes: { ingredients: ingM?.[0]?.slice(0, 300) || null, nutrition: null }, notes: 'Read automatically without AI — check against the label.',
  };
}

// ── AI extraction ──────────────────────────────────────────────────────
const NUTR_PROPS = Object.fromEntries(['kcal', 'kj', 'protein', 'carbs', 'sugars', 'addedSugar', 'fat', 'satFat', 'transFat', 'fiber', 'sodium', 'salt'].map((k) => [k, { type: ['number', 'null'] }]));
export const PRODUCT_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['found', 'productName', 'brand', 'manufacturer', 'barcode', 'category', 'ingredientsText', 'ingredientsComplete', 'processingInfo', 'claims', 'servingSize', 'servingSizeG', 'basis', 'nutrition', 'quotes', 'notes'],
  properties: {
    found: { type: 'boolean' }, productName: { type: ['string', 'null'] }, brand: { type: ['string', 'null'] }, manufacturer: { type: ['string', 'null'] },
    barcode: { type: ['string', 'null'] }, category: { type: ['string', 'null'] }, ingredientsText: { type: ['string', 'null'] }, ingredientsComplete: { type: ['boolean', 'null'] },
    processingInfo: { type: ['string', 'null'] }, claims: { type: 'array', items: { type: 'string' } }, servingSize: { type: ['string', 'null'] }, servingSizeG: { type: ['number', 'null'] },
    basis: { type: 'string', enum: ['per100g', 'per100ml', 'perServing', 'unknown'] },
    nutrition: { type: 'object', additionalProperties: false, required: Object.keys(NUTR_PROPS), properties: NUTR_PROPS },
    quotes: { type: 'object', additionalProperties: false, required: ['ingredients', 'nutrition'], properties: { ingredients: { type: ['string', 'null'] }, nutrition: { type: ['string', 'null'] } } },
    notes: { type: 'string' },
  },
};

export function productPrompt({ kind, url, retrievedAt, content, jsonld }) {
  return `You extract food-product information for a nutrition app. ${kind === 'url' ? `The content below was retrieved from ${url} on ${retrievedAt}.` : kind === 'image' ? 'The input is a photo of a product label or package.' : kind === 'pdf' ? 'The input is a product specification document.' : 'The input is text pasted by the user.'}

Strict rules:
- Report ONLY what the source states. Never fill gaps from your own knowledge of the brand or product, never guess ingredients or numbers. Use null for anything not present.
- ingredientsText: copy the ingredient list verbatim in its original language (Hebrew stays Hebrew), including percentages and sub-ingredients in brackets. Set ingredientsComplete=false if it looks cut off.
- nutrition: copy the numbers for ONE basis, preferring per 100 g / 100 ml if the source gives it; set basis accordingly ("perServing" only if no per-100 values exist). Give kcal and kJ as printed; give sodium in mg only if sodium is printed, and salt in g only if salt is printed. Do not convert units.
- servingSize as printed; servingSizeG only if a gram/ml amount is printed.
- processingInfo: only explicit statements about how it is made (e.g. "extruded", "fried", "cold-pressed", "pasteurised"); otherwise null.
- claims: marketing or health claims as printed (e.g. "high protein", "no added sugar").
- quotes: short verbatim excerpts of the source showing where you found the ingredients and the nutrition table.
- found=false if the source is not about a specific food product or shows neither ingredients nor nutrition (e.g. a login page, a category listing, a page whose content did not load).
- notes: one sentence on anything unclear (e.g. "nutrition table not in the page text; it may be an image").
${jsonld?.length ? `\nStructured data found in the page (JSON-LD):\n${JSON.stringify(jsonld).slice(0, 6000)}\n` : ''}${content ? `\nSOURCE CONTENT:\n"""\n${content}\n"""` : ''}`;
}

/** Turn an extraction (AI or heuristic) into a product record with provenance on every value. */
export function buildRecord(x, source, extraction) {
  const n = x.nutrition || {};
  const per100 = {};
  const set = (k, value, prov) => { if (value != null && Number.isFinite(value)) per100[k] = { value: Math.round(value * 100) / 100, prov }; };
  const factor = x.basis === 'perServing' ? (x.servingSizeG ? 100 / x.servingSizeG : null) : 1;
  const provBase = x.basis === 'perServing' ? 'calculated' : 'label';
  const notes = [];
  if (factor == null && Object.values(n).some((v) => v != null)) notes.push(msg('pe_perServingOnly'));
  if (factor != null) {
    for (const k of ['protein', 'carbs', 'sugars', 'addedSugar', 'fat', 'satFat', 'fiber']) set(k, num(n[k]) == null ? null : num(n[k]) * factor, provBase);
    if (num(n.kcal) != null) set('kcal', num(n.kcal) * factor, provBase);
    else if (num(n.kj) != null) set('kcal', (num(n.kj) / 4.184) * factor, 'calculated');
    if (num(n.sodium) != null) set('sodium', num(n.sodium) * factor, provBase);
    else if (num(n.salt) != null) set('sodium', num(n.salt) * 400 * factor, 'calculated');
    if (num(n.transFat) != null) set('transFat', num(n.transFat) * factor, provBase);
  }
  return {
    identity: { name: x.productName || null, brand: x.brand || null, manufacturer: x.manufacturer || null, barcode: x.barcode ? String(x.barcode).replace(/\D/g, '') || null : null, category: x.category || null, image: x.image || null },
    found: Boolean(x.found),
    ingredientsText: x.ingredientsText || null, ingredientsComplete: x.ingredientsComplete ?? null,
    processingInfo: x.processingInfo || null, claims: x.claims || [],
    nutrition: { basis: x.basis === 'perServing' && factor ? (/ml/i.test(x.servingSize || '') ? 'per100ml' : 'per100g') : x.basis, declaredBasis: x.basis, servingSize: x.servingSize || null, servingSizeG: x.servingSizeG ?? null, per100 },
    quotes: x.quotes || {}, aiNotes: x.notes || '', notes, source, extraction,
  };
}

export const NUTRITION_KEYS = KEYS;
