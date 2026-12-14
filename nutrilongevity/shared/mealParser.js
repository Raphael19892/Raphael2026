// Rule-based meal parser. Turns "I ate yogurt with oats, chia and a kiwi" /
// "אכלתי שתי פרוסות לחם מלא עם אבוקדו וביצה" into food items with gram amounts.
// English and Hebrew names are always recognised. French, Spanish, Russian and Arabic names are added for
// that app language, and for text written in Cyrillic or Arabic script, so a word in one language never
// matches a food in another (French "pain" in English text, Spanish "pan" in "pan-fried").
// Used offline and as the safety net behind the AI parser. Every quantity is marked as
// 'stated' (the user gave it) or 'assumed' (a standard portion), so the UI can ask about it.
import { FOOD_MAP } from './foods.js';
import { ALIASES } from './aliases.js';
import FR from './i18n/aliases.fr.js';
import ES from './i18n/aliases.es.js';
import RU from './i18n/aliases.ru.js';
import AR from './i18n/aliases.ar.js';

const HEB = /[֐-׿]/;
const AR_SCRIPT = /[\u0600-\u06FF]/;
const CYR = /[\u0400-\u04FF]/;
const EXTRA = { fr: FR, es: ES, ru: RU, ar: AR };
// Languages that put the cooking word after the food ("עוף צלוי", "poulet grillé", "دجاج مشوي").
const POSTFIX = new Set(['he', 'fr', 'es', 'ar']);

// Spoon sizes written as several words become one unit word, so "cuillère à café" is a teaspoon, not coffee.
const SPOONS = [
  [/cuill(?:ère|ere|erée|eree)s?\s+(?:à|a)\s+(?:café|cafe|thé|the)/g, ' tsp '],
  [/cuill(?:ère|ere|erée|eree)s?\s+(?:à|a)\s+soupe/g, ' tbsp '],
  [/(^|[^\p{L}])c\.\s?(?:à|a)\s?c\.?(?![\p{L}])/gu, '$1 tsp '], [/(^|[^\p{L}])c\.\s?(?:à|a)\s?s\.?(?![\p{L}])/gu, '$1 tbsp '],
  [/чайн\S*\s+лож\S*/g, ' tsp '], [/(?:столов|десертн)\S*\s+лож\S*/g, ' tbsp '], [/мерн\S*\s+лож\S*/g, ' scoop '],
  [/ملعق(?:تين|تان|تا)\s+(?:شاي|صغير\S*)/g, ' 2 tsp '], [/(?:ملعق[ةه]|ملاعق)\s+(?:شاي|صغير\S*)/g, ' tsp '],
];
/** Lower-case, unify quotes and spaces; Arabic: no vowel marks or tatweel, Western digits and punctuation. */
function norm(s) {
  let t = String(s || '').normalize('NFC').toLowerCase().replace(/[״“”]/g, '"').replace(/[׳’`]/g, "'")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // vowel marks and tatweel
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x6F0))
    .replace(/٫/g, '.').replace(/،/g, ',').replace(/؛/g, ';').replace(/؟/g, '?').replace(/(^|\s)[وف](?=\d)/g, '$1')
    .replace(/(^|[\s,])ו-?(?=\d)/g, '$1'); // "ו2 פרוסות", "و١٠٠ غرام": "and" attached to a number
  for (const [re, to] of SPOONS) t = t.replace(re, to);
  return t.replace(/\s+/g, ' ');
}
// Token key for number and unit words: Arabic letter variants and Russian ё folded, a trailing hyphen dropped.
const tokKey = (t) => t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ё/g, 'е').replace(/-$/, '');
const AR_PREFIX = /^(?:[وف]?(?:بال|وال|لل|ال|ب|ل|ك)|[وف])(?=..)/;

// ── Alias patterns ─────────────────────────────────────────────────────
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Each name gets an "anchor": a plain substring that any match must contain, in a folded form of the text
// (accents dropped, ё as е, Arabic letter variants unified). A pattern runs only when its anchor is in the text,
// so a parse compiles and runs a handful of patterns instead of all of them; the matches are the same.
const foldLatin = (t) => t.replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const foldRu = (t) => t.replace(/ё/g, 'е');
const foldAr = (t) => t.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const FOLD = { he: (t) => t, en: (t) => t, fr: foldLatin, es: foldLatin, ru: foldRu, ar: foldAr };

// Letters that continue a word, as explicit ranges (Latin with accents, Cyrillic, Hebrew, Arabic): much cheaper to
// compile than Unicode property classes, which matters with a thousand patterns on a phone.
const LATIN_L = 'a-z\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u024f\\u1e00-\\u1eff\\u0300-\\u036f';
const WORD_L = `${LATIN_L}\\u0400-\\u04ff\\u0590-\\u05ff\\u0620-\\u064a\\u066e-\\u06d3\\u06d5`;

function baseEntry(id, raw) {
  const alias = norm(raw);
  const he = HEB.test(alias);
  const src = he
    ? `(^|[\\s,.;:()\\-+/"'])([ובהלמשכ]{0,2})(${esc(alias)})(?=$|[\\s,.;:()\\-+/!?"'])`
    // A Latin letter next to the name, accented or not, means another word ("jamón" is not jam).
    : `(^|[^${LATIN_L}])()(${esc(alias)}(?:s|es)?)(?![${LATIN_L}])`;
  return { id, alias, lang: he ? 'he' : 'en', src, len: alias.length, anchor: alias };
}

// French and Spanish: a letter written with an accent also matches the plain letter (people often skip
// accents), but a plain letter does not match an accented one, so "glace" (ice cream) is not "glacé".
const ACCENT_BASE = {};
for (const [b, list] of Object.entries({ a: 'àâáä', e: 'éèêë', i: 'îïí', o: 'ôöó', u: 'ùûüú', c: 'ç', n: 'ñ' })) for (const ch of list) ACCENT_BASE[ch] = b;
const STRICT_ACCENTS = new Set(['maïs']); // "mais" is "but"
function latinBody(alias, plural) {
  const relax = alias.replace(/[^\p{L}]/gu, '').length >= 4 && !alias.split(/[\s-]+/).some((w) => STRICT_ACCENTS.has(w));
  let out = '';
  for (const ch of alias) {
    if (ch === ' ' || ch === '-') { if (!out.endsWith('[\\s-]+')) out += '[\\s-]+'; } else if (ch === 'œ') out += '(?:œ|oe)';
    else if (relax && ACCENT_BASE[ch]) out += `[${ch}${ACCENT_BASE[ch]}]`;
    else out += esc(ch);
  }
  return out + plural;
}
// Russian: "*" after a word allows any case ending; the ending of the last word is captured to tell plurals.
const RU_END = 'ями|ами|ого|его|ому|ему|ыми|ими|ьев|ью|ья|ой|ей|ом|ем|ам|ям|ах|ях|ов|ев|ую|юю|ая|яя|ое|ее|ые|ие|ый|ий|ых|их|ым|им|а|я|о|е|ы|и|у|ю|ь|й';
const RU_PLURAL = /^(?:ов|ев|ами|ями|ах|ях|ья|ьев)$/;
// "ы"/"и" end the plural ("бананы") but also a feminine noun in the singular genitive after a quantity word or a
// preposition ("немного моркови", "салат из моркови", "кусок дыни"); one adjective may come between. ("Ей" is left
// out: "с грушей" is one pear.)
const RU_PLURAL_YI = /^(?:ы|и)$/;
const RU_GENITIVE_BEFORE = /(?:^|[^а-яё])(?:немного|много|мало|чуть-чуть|чуть|из|от|до|для|у|около|вместо|кроме|пол|половин[а-яё]*|четверть|кус(?:ок|оч(?:ек|ка|ки)|ка|ки)|ломтик[а-яё]*|дольк[а-яё]*|стакан[а-яё]*|чашк[а-яё]*|ложк[а-яё]*|порци[а-яё]*|тарелк[а-яё]*|миск[а-яё]*|банк[а-яё]*|пачк[а-яё]*|горст[а-яё]*)\s+(?:[а-яё]+\s+)?$/i;
function ruBody(alias) {
  const words = alias.split(/[\s-]+/);
  return words.map((w, i) => {
    const star = w.endsWith('*');
    const stem = esc(star ? w.slice(0, -1) : w).replace(/[её]/g, '[её]');
    if (!star) return stem;
    return i === words.length - 1 ? `${stem}(${RU_END})?` : `${stem}(?:${RU_END})?`;
  }).join('[\\s-]+');
}
// Arabic: spelling variants, an optional "ال" (or "بال") on the following words, and plural, dual, feminine
// or accusative (خبزاً) endings after the last word, captured to tell plurals and duals. The masculine
// endings "ين"/"ان" apply only to names of four letters or more: "تمرين" is a workout, not two dates.
const AR_CLASS = { 'ا': '[اأإآ]', 'أ': '[اأإآ]', 'إ': '[اأإآ]', 'آ': '[اأإآ]', 'ي': '[يى]', 'ى': '[يى]', 'ة': '[ةه]' };
const arWord = (w) => [...w].map((ch, i) => AR_CLASS[ch] || (ch === 'ه' && i === w.length - 1 ? '[هة]' : esc(ch))).join('');
function arBody(alias) {
  const words = alias.split(/\s+/);
  const parts = words.map((w, i) => (i === 0 ? arWord(w) : `(?:ب)?(?:ال)?${arWord(w.startsWith('ال') ? w.slice(2) : w)}`));
  const last = words[words.length - 1].replace(/^ال/, '');
  return `${parts.join('\\s+')}(${last.length >= 4 ? 'ات|تين|تان|ين|ان|ة|ه|ا' : 'ات|تين|تان|ة|ه|ا'})?`;
}
// The attached "and", "with", "for", "the" in front. A one- or two-letter name ("رز", "خس") takes a
// preposition only together with "ال", so "برز" is not read as rice.
const arPrefix = (alias) => (alias.split(/\s/)[0].length <= 2 ? '(?:[وف]?(?:[بلك]?ال|لل)?)' : '(?:[وف]?(?:[بلك]?ال|لل|[بلك])?)');

function extraEntry(id, raw, lang) {
  const plural = raw.endsWith('+');
  const alias = norm(raw.replace(/\+$/, ''));
  let pre = ''; let body;
  if (lang === 'ru') { pre = '(?:пол-?)?'; body = ruBody(alias); }
  else if (lang === 'ar') { pre = arPrefix(alias); body = arBody(alias); }
  else body = latinBody(alias, lang === 'fr' ? '(?:s|x)?' : '(?:es|s)?');
  const src = `(^|[^${WORD_L}])(${pre})(${body})(?![${WORD_L}])`;
  const first = alias.split(/[\s-]+/)[0].replace(/\*$/, '');
  return { id, alias: alias.replace(/\*/g, ''), lang, src, plural, len: alias.replace(/\*/g, '').length, anchor: FOLD[lang](first) };
}

const BASE = Object.entries(ALIASES).flatMap(([id, arr]) => arr.map((a) => baseEntry(id, a))).sort((a, b) => b.len - a.len);
const EXTRA_ENTRIES = {};
const entryCache = new Map();
function entriesFor(langs) {
  const key = langs.join(',');
  if (!entryCache.has(key)) {
    for (const l of langs) EXTRA_ENTRIES[l] ||= Object.entries(EXTRA[l]).flatMap(([id, arr]) => arr.map((a) => extraEntry(id, a, l)));
    entryCache.set(key, [...BASE, ...langs.flatMap((l) => EXTRA_ENTRIES[l])].sort((a, b) => b.len - a.len));
  }
  return entryCache.get(key);
}
/** The extra languages whose names apply: the app language, plus Arabic or Russian when the text uses that script. */
function langsFor(text, lang) {
  const out = new Set(EXTRA[lang] ? [lang] : []);
  if (AR_SCRIPT.test(text)) out.add('ar');
  if (CYR.test(text)) out.add('ru');
  return [...out].sort();
}
function isPlural(e, m, before = '') {
  if (e.plural) return true;
  if (e.lang === 'he') return /(ים|ות)$/.test(e.alias);
  if (e.lang === 'ru') return RU_PLURAL.test(m[4] || '') || (RU_PLURAL_YI.test(m[4] || '') && !RU_GENITIVE_BEFORE.test(before));
  if (e.lang === 'ar') return /^(?:ات|تين|تان|ين|ان)$/.test(m[4] || '');
  return e.lang === 'fr' ? /[sx]$/.test(m[3]) : /s$/.test(m[3]);
}

// ── Numbers and units ──────────────────────────────────────────────────
const NUM_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, half: 0.5, quarter: 0.25, couple: 2, few: 3, several: 3, double: 2,
  'אחד': 1, 'אחת': 1, 'שתי': 2, 'שני': 2, 'שניים': 2, 'שתיים': 2, 'שלוש': 3, 'שלושה': 3, 'ארבע': 4, 'ארבעה': 4, 'חמש': 5, 'חמישה': 5, 'שש': 6, 'חצי': 0.5, 'רבע': 0.25, 'כמה': 3, 'זוג': 2,
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, demi: 0.5, demie: 0.5, 'moitié': 0.5, moitie: 0.5, quart: 0.25, quelques: 3, plusieurs: 3,
  uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, medio: 0.5, media: 0.5, mitad: 0.5, cuarto: 0.25, par: 2, varios: 3, varias: 3, doble: 2,
  'один': 1, 'одна': 1, 'одно': 1, 'одну': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'пол': 0.5, 'половина': 0.5, 'половину': 0.5,
  'половинка': 0.5, 'половинку': 0.5, 'четверть': 0.25, 'пара': 2, 'пару': 2, 'несколько': 3, 'полтора': 1.5, 'полторы': 1.5,
  'واحد': 1, 'واحده': 1, 'اثنين': 2, 'اثنان': 2, 'اتنين': 2, 'اثنتين': 2, 'اثنتان': 2, 'ثلاث': 3, 'ثلاثه': 3, 'تلات': 3, 'تلاته': 3, 'اربع': 4, 'اربعه': 4,
  'خمس': 5, 'خمسه': 5, 'سته': 6, 'نصف': 0.5, 'نص': 0.5, 'ربع': 0.25, 'عده': 3,
};
const UNITS = [
  ['kg', /^(kg|kilo|kilos|ק"ג|קילו|kilogrammes?|kilogramos?|кг|килограмма?|кило|كيلو|كغ|كجم|كيلوغرام|كيلوجرام)$/],
  ['g', /^(g|gr|gram|grams|grm|גרם|ג'|גר'|grammes?|gramos?|г|гр|грамма?|граммов|граммы|غرام|غرامات|غم|غ|جرام|جرامات|جم)$/],
  ['ml', /^(ml|מ"ל|מל|мл|مل|ملل|مليلتر|ميليلتر)$/], ['cl', /^cl$/], ['l', /^(l|litres?|litros?|литра?|литров|л|لتر|لترات)$/],
  ['cup', /^(cup|cups|glass|glasses|mug|mugs|כוס|כוסות|ספל|ספלים|tasses?|verres?|tazas?|vasos?|стакана?|стаканов|стаканы|чашка|чашки|чашку|чашек|кружка|кружки|кружку|кружек|كوب|اكواب|كاس|كاسات|فنجان|فناجين)$/],
  ['tbsp', /^(tbsp|tablespoon|tablespoons|spoon|spoons|כף|כפות|cuill(?:ère|ere|erée|eree)s?|cucharadas?|cucharas?|ложка|ложки|ложку|ложек|ложкой|ملعقه|ملاعق|معلقه)$/],
  ['tsp', /^(tsp|teaspoon|teaspoons|כפית|כפיות|cucharaditas?)$/],
  ['slice', /^(slice|slices|פרוסה|פרוסת|פרוסות|משולש|משולשים|tranches?|rebanadas?|rodajas?|lonchas?|tajadas?|ломтик|ломтика|ломтиков|ломтики|ломтиком|شريحه|شرائح|شرايح)$/],
  ['piece', /^(piece|pieces|unit|units|יחידה|יחידות|חתיכה|חתיכות|morceaux?|pi[eè]ces?|unit[ée]s?|parts?|piezas?|unidad|unidades|trozos?|pedazos?|porci[oó]n|porciones|raci[oó]n|raciones|кусок|куска|кусков|куски|кусочек|кусочка|кусочков|кусочки|штука|штуки|штук|шт|штуку|порция|порции|порцию|порций|قطعه|قطع|حبه|حبات|حصه)$/],
  ['can', /^(can|cans|bottle|bottles|פחית|פחיות|בקבוק|בקבוקים|בקבוקון|bo[iî]tes?|cann?ettes?|bouteilles?|latas?|botellas?|botell[ií]n|банка|банки|банку|банок|бутылка|бутылки|бутылку|бутылок|علبه|علب|زجاجه|قنينه)$/],
  ['bowl', /^(bowl|bowls|קערה|קערת|קערית|קערות|bols?|taz[oó]n|tazones|cuencos?|миска|миски|миску|мисок|тарелка|тарелки|тарелку|тарелок|وعاء|زبديه|سلطانيه)$/],
  ['handful', /^(handful|handfuls|חופן|חופנים|חופניים|poign[ée]es?|pu[ñn]ados?|горсть|горсти|горстью|حفنه|كمشه)$/],
  ['scoop', /^(scoop|scoops|סקופ|כדור|כדורים|boules?|doses?|bolas?|cacitos?|cazos?|шарик|шарика|шариков|шарики|سكوب|مغرفه)$/],
  ['serving', /^(serving|servings|portion|portions|plate|plates|מנה|מנות|צלחת|צלחות|assiettes?|pots?|platos?|صحن|صحون|طبق|اطباق)$/],
];
const GLUED = /^(\d+(?:\.\d+)?)(g|gr|גרם|ml|kg|г|гр|мл|кг|غ|غم|جم|مل|كغ|cl|l)$/;
const GLUED_UNIT = { kg: 'kg', 'кг': 'kg', 'كغ': 'kg', ml: 'ml', 'мл': 'ml', 'مل': 'ml', cl: 'cl', l: 'l' };
const DEFAULT_G = {
  oats: 40, granola: 45, yogurt_plain: 150, greek_yogurt: 150, yogurt_fruit: 150, soy_yogurt: 150, kefir: 200, cottage: 120, chia: 10, flax: 10, pumpkin_seeds: 15,
  hummus: 60, tahini: 20, evoo: 10, canola_oil: 10, butter: 10, peanut_butter: 20, choc_spread: 20, jam: 20, honey: 10, sugar: 5,
  white_rice: 150, brown_rice: 150, quinoa: 150, bulgur: 150, barley: 150, buckwheat: 150, white_pasta: 180, ww_pasta: 180,
  lentils: 150, chickpeas: 150, black_beans: 150, white_beans: 150, kidney_beans: 150, edamame: 100, green_peas: 100, tofu: 120,
  tomato: 100, cucumber: 100, romaine: 50, spinach: 50, kale: 40, arugula: 30, broccoli: 100, cauliflower: 100, red_cabbage: 80, carrot: 70,
  red_pepper: 80, onion: 40, mushrooms: 80, zucchini: 120, eggplant: 120, beetroot: 80, corn: 100, parsley: 10, garlic: 3, lemon_juice: 10,
  chicken: 120, salmon: 130, cod: 150, tuna: 100, sardines: 90, beef_ground: 120, deli_turkey: 40, cheese_yellow: 40, feta: 40,
  almonds: 25, walnuts: 25, hazelnuts: 25, pistachios: 25, dark_chocolate: 20, cocoa: 5, blueberries: 80, raspberries: 80, strawberries: 120,
  cherries: 100, grapes: 120, pomegranate: 50, mango: 150, watermelon: 300, olives: 30, avocado: 70, sauerkraut: 50, kimchi: 50, miso: 15,
  pizza: 214, fries: 117, chips: 50, ice_cream: 130, cookies: 32, milk: 200, almond_milk: 200, coffee: 240, green_tea: 240, cola: 330,
  diet_cola: 330, orange_juice: 250, water: 250, whey: 30, croissant: 57, potato: 170, sweet_potato: 150,
};
const COUNTABLE = new Set(['slice', 'medium', 'fruit', 'egg', 'pita', 'bun', 'croissant', 'cookie', 'date', 'prune', 'fig', 'olive', 'sausage', 'patty', 'fillet', 'breast', 'can', 'half', 'cob', 'wedge', 'clove', 'spear', 'square', 'scoop', 'bag', 'block 1/4', 'medium serving']);
const DRINKS = new Set(['cola', 'diet_cola', 'orange_juice', 'water', 'milk', 'almond_milk', 'coffee', 'green_tea', 'kefir']);
const COOKING = [
  ['fried', /(deep[- ]?fried|fried|pan[- ]fried|sauteed|sautéed|scrambled|omelett?e|מטוגנ\S*|מטוגן|טיגון|מוקפצ\S*|חביתה|frit(?:e|s|es)?(?![\p{L}])|po[eê]l[ée]\S*|saut[ée]\S*|brouill[ée]\S*|au plat|frit[oa]s?|saltead\S*|revuelt[oa]s?|rebozad\S*|жарен\S*|жарён\S*|обжарен\S*|яичниц\S*|омлет\S*|фритюр\S*|مقلي\S*|محمر\S*|عج[ةه]|[اأ]ومليت)/u],
  ['baked', /(baked|roasted|oven|אפוי\S*|בתנור|קלוי\S*|au four|r[oô]ti\S*|al horno|hornead\S*|asad[oa]s?|запеч[её]н\S*|печ[её]н(?:ый|ая|ое|ые|ой|ом|ых|ую)(?![а-яё])|в духовке|(?:في |ب)ال?فرن|محمص\S*)/u],
  ['grilled', /(grilled|bbq|barbecue|on the grill|צלוי\S*|על האש|בגריל|גריל|grill[ée]\S*|(?:(?:à|a) la )?plancha|a la parrilla|parrilla\S*|a la brasa|гриль|на гриле|на мангале|шашлык\S*|مشوي\S*|على الفحم|ع الفحم)/u],
  ['boiled', /(boiled|steamed|poached|מבושל\S*|מאודה\S*|שלוק\S*|קשה|קשות|קשים|bouilli\S*|(?:^|[^\p{L}])(?:(?:à|a) la )?vapeur(?![\p{L}])|poch[ée]\S*|(?:^|[^\p{L}])dur(?:[oa]s?|s)?(?![\p{L}])|hervid\S*|cocid[oa]s?|al vapor|pochad\S*|escalfad\S*|варен(?:ый|ая|ое|ые|ого|ой|ым|ых|ую|ом)(?![а-яё])|варён\S*|отварн\S*|на пару|вкрутую|всмятку|مسلوق\S*|على البخار|مبخر\S*)/u],
  ['raw', /(raw|fresh|טרי\S*|חי |(?:^|[^\p{L}])(?:cru(?:e|s|es)?|frais|fra[iî]ches?|crud[oa]s?|fresc[oa]s?)(?![\p{L}])|сыр(?:ой|ая|ое|ые|ую|ых)(?![а-яё])|свеж\S*|نيء|نيئ\S*|طازج\S*)/u],
];
// Cooking phrases, for removing from the words around a food ("на пару" is "steamed", not "a couple").
const COOKING_ANY = COOKING.map(([, re]) => new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`));
const stripCooking = (s) => COOKING_ANY.reduce((t, re) => t.replace(re, ' '), s);
// Words that end one food's clause: a cooking word after "and"/"with" belongs to the next food.
const CONJ = /\s(?:and|with|plus|then|עם|ועם|וגם|ואז|et|avec|ou|puis|y|con|o|luego|и|с|со|а|или|потом|مع|او|ثم)\s/u;
const CONJ_G = new RegExp(CONJ.source, 'gu');
// Whole loaves: half a baguette is half of a 250 g baguette, not half a slice.
const LOAF = { 'fr:baguette': [250, 60], 'es:baguette': [250, 60], 'es:barra de pan': [250, 60], 'ar:باجيت': [250, 60], 'ru:батон': [400, 60] };
const STOP = /^(salad|סלט|i|ate|had|have|drank|drink|eat|for|my|or|nor|after|before|around|workout|gym|training|breakfast|lunch|dinner|snack|today|this|morning|evening|with|and|of|the|some|a|an|also|then|plus|אכלתי|שתיתי|אכלנו|לארוחת|ארוחת|בוקר|צהריים|ערב|היום|עם|של|גם|ועוד|קצת|את|ה|ו|ב|ל|ארוחה|ביניים|j'ai|j|ai|mangé|mange|bu|pris|pour|le|la|les|l'|un|une|des|du|de|d'|au|aux|avec|et|ou|puis|aussi|ce|cet|cette|matin|midi|soir|aujourd'hui|petit-déjeuner|petit-dejeuner|déjeuner|dejeuner|dîner|diner|goûter|gouter|collation|en|mon|ma|mes|peu|encore|pas|sans|ni|sur|sous|dans|par|chez|vers|après|apres|avant|sport|entraînement|entrainement|manger|boire|prendre|mangé|bue|salade|comí|comi|he|comido|bebí|bebi|tomé|tome|desayuno|desayuné|almuerzo|almorcé|comida|cena|cené|merienda|hoy|esta|este|mañana|manana|tarde|noche|con|y|o|del|el|los|las|uno|unos|unas|también|tambien|luego|después|despues|más|mas|mi|mis|al|para|poco|sin|no|ni|u|sobre|desayunar|almorzar|cenar|merendar|comer|beber|tomar|desayuné|desayune|almorce|cene|merendé|merende|antes|gimnasio|entrenamiento|ensalada|я|съел|съела|ел|ела|поел|поела|выпил|выпила|пил|пила|на|завтрак|обед|ужин|перекус|сегодня|утром|вечером|днем|и|с|со|а|или|также|тоже|потом|еще|немного|мой|моя|мои|в|во|за|к|из|без|не|ни|под|около|после|до|тренировки|тренировка|тренировкой|спортзала|позавтракал|позавтракала|пообедал|пообедала|поужинал|поужинала|перекусил|перекусила|кушал|кушала|покушал|покушала|салат|салатом|салата|اكلت|اكلنا|تناولت|شربت|شربنا|افطرت|تغديت|تعشيت|علي|عند|قبل|بعد|ظهر|ظهرا|عصر|عصرا|تمرين|رياضه|نادي|فطور|افطار|غداء|عشاء|وجبه|اليوم|صباح|صباحا|مساء|مع|و|ف|ب|ل|ال|بال|وال|لل|من|في|ثم|ايضا|قليل|بعض|انا|طعام|بدون|بلا|او|سلطه|سلطات)$/;
// Size, container and serving words that describe a food rather than name one.
const FILLER = /^(גדול|גדולה|גדולים|גדולות|קטן|קטנה|קטנים|קטנות|בינוני|בינונית|חצי|רבע|טרי|טריה|טריים|ביתי|ביתית|חם|חמה|קר|קרה|מנה|מנת|צלחת|קערה|קערת|כף|כפית|כפות|כפיות|כוס|כוסות|פרוסה|פרוסות|יחידה|יחידות|חתיכה|חתיכות|בלי|ללא|קצת|הרבה|big|small|large|medium|bowl|plate|cup|cups|glass|slice|slices|piece|pieces|portion|serving|homemade|fresh|hot|cold|on|in|at|to|from|without|no|little|lot|lots|bit|soup|מרק|ישראלי|israeli|greek|יווני|chopped|קצוץ|קצוצה|grand|grande|grands|grandes|petit|petite|petits|petites|moyen|moyenne|maison|chaud|chaude|froid|froide|nature|entier|entière|entiere|soupe|potage|velouté|veloute|plat|beaucoup|gros|grosse|frais|fraîche|fraiche|filet|trait|pincée|pincee|pequeño|pequeña|pequeños|pequeñas|pequeno|pequena|mediano|mediana|casero|casera|caliente|frío|fría|frio|fria|natural|sopa|crema|caldo|mucho|mucha|fresco|fresca|chorrito|chorro|pizca|большой|большая|большое|большие|маленький|маленькая|маленькое|маленькие|средний|средняя|среднее|домашний|домашняя|домашнее|горячий|горячая|горячее|холодный|холодная|натуральный|натуральная|суп|супа|супом|супе|бульон|бульона|много|свежий|свежая|свежие|щепотка|щепотку|كبير|كبيره|صغير|صغيره|متوسط|متوسطه|بيتي|منزلي|ساخن|بارد|ساده|شوربه|حساء|كثير|طازج|طازجه|رشه)$/;
const SPLIT = /\s*(?:,|;|\.|\+|\n|\band\b|\bwith\b|\bthen\b|\bplus\b|\s+עם\s+|\s+ועם\s+|\s+וגם\s+|\s+ואז\s+|\s+(?:et|avec|puis|ou|y|con|luego|o|и|с|со|потом|или|а|مع|ثم|او)\s+)\s*/u;

function readNumber(tok, lang) {
  if (!tok || ((lang === 'fr' || lang === 'es') && /^(a|an)$/.test(tok))) return null;
  const t = tokKey(tok).replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  if (t === '½') return 0.5; if (t === '¼') return 0.25; if (t === '¾') return 0.75;
  const m = t.match(GLUED);
  if (m) return Number(m[1]);
  return NUM_WORDS[t] ?? NUM_WORDS[t.replace(/^[ומבהלש]/, '')] ?? NUM_WORDS[t.replace(/^[ומבהלש]{2}/, '')] ?? NUM_WORDS[t.replace(/^[وف]/, '')] ?? null;
}
const unitOf = (k) => UNITS.find(([, re]) => re.test(k))?.[0] ?? null;
/** The unit a token names, with a count when the word itself carries one ("полстакана", Arabic duals "كوبين"). */
function readUnitN(tok) {
  if (!tok) return null;
  const t = tokKey(tok).replace(/^[ו]/, '');
  const glued = t.match(GLUED);
  if (glued) return { unit: GLUED_UNIT[glued[2]] || 'g', n: null };
  const u = unitOf(t) || (AR_SCRIPT.test(t) ? unitOf(t.replace(/^[وف]/, '')) : null);
  if (u) return { unit: u, n: null };
  const half = t.match(/^пол(.{3,})$/);
  if (half) { const h = unitOf(half[1]); if (h) return { unit: h, n: 0.5 }; }
  const dual = AR_SCRIPT.test(t) && t.replace(/^[وف]/, '').match(/^(.{2,}?)(?:تين|تان|تا|ين|ان)$/);
  if (dual) { const d = unitOf(dual[1]) || unitOf(`${dual[1]}ه`); if (d) return { unit: d, n: 2 }; }
  return null;
}
const readUnit = (tok) => readUnitN(tok)?.unit ?? null;

function gramsFor(foodId, n, unit) {
  const f = FOOD_MAP[foodId];
  const unitG = f.unit?.[1];
  const unitName = f.unit?.[0];
  const count = n ?? 1;
  switch (unit) {
    case 'g': return n;
    case 'kg': return n * 1000;
    case 'ml': return n;
    case 'cl': return (n ?? 33) * 10;
    case 'l': return (n ?? 1) * 1000;
    case 'cup': return count * (unitName === 'cup' ? unitG : DRINKS.has(foodId) ? 240 : 150);
    case 'tbsp': return count * (unitName === 'tbsp' ? unitG : foodId === 'evoo' ? 13.5 : 15);
    case 'tsp': return count * (unitName === 'tsp' ? unitG : 5);
    case 'slice': return count * (unitName === 'slice' ? unitG : f.group === 'grains' ? 30 : 20);
    case 'can': return count * (unitName === 'can' ? unitG : 330);
    case 'bowl': return count * (['oats', 'granola'].includes(foodId) ? 60 : 250);
    case 'handful': return count * 28;
    case 'scoop': return count * (unitName === 'scoop' ? unitG : 30);
    case 'serving': return count * (DEFAULT_G[foodId] || unitG || 100);
    case 'piece': return count * (unitG && COUNTABLE.has(unitName) ? unitG : DEFAULT_G[foodId] || 100);
    default:
      if (n == null) return DEFAULT_G[foodId] || unitG || 100;
      if (unitG && COUNTABLE.has(unitName)) return n * unitG;
      return n * (DEFAULT_G[foodId] || unitG || 100);
  }
}

// Compound names made of other foods' words ("rice milk", "apple juice", "milk chocolate"). The database has no such
// food, so the phrase stays unrecognised (and is estimated or asked about) instead of becoming a wrong match.
const NOT_A_MATCH = [
  /(?:חלב|משקה)\s+(?:אורז|קוקוס|קשיו)/g, /שוקולד\s+(?:חלב|לבן)/g, /מיץ\s+(?!תפוזים|לימון)[^\s,.;]+/g, /גבינה\s+לבנה|גבינת\s+שמנת/g,
  /\b(?:rice|coconut|cashew|hemp)\s+(?:milk|drink)\b/g, /\b(?:milk|white)\s+chocolate\b/g, /\b(?!orange\b|lemon\b)[a-z]+\s+juice\b/g, /\bcream\s+cheese\b/g,
  /\b(?:coconut|palm)\s+oil\b/g, /שמן\s+(?:קוקוס|דקלים)/g,
];
const NOT_A_MATCH_X = {
  fr: [
    /(?:^|[^\p{L}])(prunes?)(?![\p{L}])/gu, // fresh plums in French; dried ones are "pruneaux"
    /huiles?\s+de\s+(?:noix\s+de\s+)?(?:coco|palme)/gu, /galettes?\s+de\s+(?:riz|ma[iï]s)/gu,
    /lait\s+(?:de\s+|d')(?:riz|coco|noix de coco|cajou|chanvre|noisettes?)/gu, /boissons?\s+(?:au|à la|a la|de|d')\s*(?:riz|coco)/gu,
    /chocolats?\s+(?:au\s+lait|blanc)/gu, /jus\s+(?:de\s+|d')(?!citron|orange)[\p{L}'-]+/gu, /fromages?\s+(?:blanc|frais)/gu,
    /noix\s+(?:de|du)\s+[\p{L}-]+/gu, /choux?\s+de\s+bruxelles/gu, /raisins?\s+secs?/gu, /(?:p[aâ]tes?|beurre)\s+d'amandes?/gu,
    /eau\s+de\s+coco/gu, /pains?\s+(?:au\s+chocolat|aux\s+raisins|d'[ée]pices?)/gu,
    /pur[ée]e\s+de\s+(?:pommes?(?!\s+de\s+terre)|fruits?|carottes?|l[ée]gumes|potiron|courge)/gu, /compotes?(?:\s+de\s+\p{L}+)?/gu,
    /(?:infusions?|th[ée]s?|tisanes?)\s+aux\s+herbes/gu,
  ],
  es: [
    /(?:^|[^\p{L}])(tunas?)(?![\p{L}])/gu, // prickly pear in Spanish; the fish is "atún"
    /(?:tortitas|galletas)\s+de\s+(?:arroz|ma[ií]z)/gu,
    /leches?\s+(?:de\s+)?(?:arroz|coco|condensada|en\s+polvo)/gu, /bebidas?\s+de\s+(?:arroz|coco)/gu, /chocolates?\s+(?:con\s+leche|blanco)/gu,
    /(?:zumo|jugo)s?\s+de\s+(?!naranja|lim[oó]n)\p{L}+/gu, /coles\s+de\s+bruselas/gu, /uvas?\s+pasas?/gu, /agua\s+de\s+coco/gu,
    /aceites?\s+de\s+(?:coco|palma)/gu, /nuez\s+moscada|nue(?:z|ces)\s+de\s+(?:la\s+india|macadamia|pec[aá]n|brasil)/gu, /pan\s+dulce/gu,
    /pur[ée]\s+de\s+(?:manzana|frutas?|verduras|calabaza|zanahoria)/gu, /compotas?(?:\s+de\s+\p{L}+)?/gu, /pepitas\s+de\s+chocolate/gu,
    /(?:infusi[oó]n|t[ée])\s+de\s+hierbas/gu,
  ],
  ru: [
    /(?:кокосов|рисов|сгущ[её]нн?|сух)\S*\s+молок\S*/gu, /(?:плавлен|сливочн|творожн|коз)\S*\s+сыр\S*/gu, /томатн\S*\s+паст\S*/gu,
    /(?:морск|брюссельск)\S*\s+капуст\S*/gu, /(?:ч[её]рн|молот|остр|душист)\S*\s+пер(?:ец|ц\S*)|перец\s+чили|чили/gu, /рыб\S*\s+жир\S*/gu,
    /(?:кокосов|кедров|бразильск)\S*\s+орех\S*|орех\S*\s+(?:кешью|пекан|макадами\S*)/gu,
    /(?:яблочн|фруктов|овощн|тыквенн|морковн|бананов)\S*\s+пюре/gu, /(?:кокосов|пальмов)\S*\s+масл\S*/gu,
  ],
  ar: [
    /زيت\s+(?:ال)?(?:جوز\s+(?:ال)?هند|نخيل|كتان)/gu,
    /(?:حليب|لبن|مشروب)\s+(?:ال)?(?:[اأ]رز|رز|جوز\s+(?:ال)?هند|كاجو)/gu, /شوكولا\S*\s+(?:بالحليب|بيضاء|بيضا)/gu,
    /عصير\s+(?!(?:ال)?(?:برتقال|ليمون))\S+/gu, /جوز\s+(?:ال)?(?:هند|بقان|برازيل|مكاديميا)|جوز[ةه]\s+(?:ال)?طيب/gu,
    /ورق\s+(?:ال)?عنب/gu, /محشي\s+\S+|\S+\s+محشي/gu, /تمر\s+(?:ال)?هندي/gu, /دبس\s+\S+/gu, /عسل\s+(?:ال)?[اأ]سود/gu,
    /بطيخ\s+(?:ال)?[اأ]صفر/gu, /(?:زبد[ةه]|عجين[ةه])\s+(?:ال)?لوز/gu,
    /فلفل\s+(?:ال)?(?:[اأ]سود|حار)/gu, /فستق\s+(?:ال)?(?:عبيد|سوداني)/gu, /شاي\s+(?:ال)?[اأ]عشاب/gu,
  ],
};
// Words that only describe the food before them (a pizza's cheese, a jam's or an ice cream's fruit): skipped,
// neither counted as a food nor reported as unrecognised. The skipped word is the first group, at the end of the
// match. (No lookbehind anywhere in this file: Safari before 16.4 cannot parse it, and the app would not load.)
const IGNORE_X = {
  fr: [/confitures?\s+(?:de\s+|d'|aux?\s+)([\p{L}'-]+)/gu, /glaces?\s+(?:(?:à|a)\s+la\s+|aux?\s+)([\p{L}'-]+)/gu],
  es: [/mermeladas?\s+de\s+(\p{L}+)/gu, /helados?\s+de\s+(\p{L}+)/gu],
  ru: [/пицц\S*\s+с\s+(сыр\S*)/gu, /(?:^|[^\p{L}])([а-яё]{4,}(?:ое|ым|ой|ая|ый|ую|ом|ого))(?=\s+(?:варень|джем|конфитюр|морожен)\S*)/gu, /(?:варень|джем|конфитюр)\S*\s+из\s+(\S+)/gu, /морожен\S*\s+с\s+(\S+)/gu],
  ar: [/مربى\s+(\S+)/gu, /(?:[اآ]يس\s+كريم|بوظ[ةه]|جيلاتي)\s+(ب\S+)/gu],
};
// "without sugar", "sans sucre", "sin azúcar", "без сахара", "بدون سكر", "בלי סוכר": the food is not eaten.
const NEG = /(?:^|[^\p{L}'])(?:(?:without|w\/o|no|sans|sin|без|ו?בלי|ו?ללא|و?بدون|و?بلا|و?دون|و?من\s+غير)\s+|pas\s+d(?:e\s+|'))(?:[\p{L}'-]+\s+){0,2}$/u;
const OR_JOIN = /^\s*(?:or|nor|ou|ni|o|u|или|ни|ו?או|او|أو)\s+$/u;
// "without milk and sugar" / "без молока и сахара" / "بدون حليب وسكر": a bare "and" carries the "without" on,
// but only to add-ons, so "coffee without sugar and toast" keeps the toast.
const AND_JOIN = /^\s*(?:and|&|et|y|e|и|ו|و)\s*$/u;
const ADD_ONS = new Set(['sugar', 'honey', 'milk', 'soy_milk', 'oat_drink', 'almond_milk', 'butter', 'evoo', 'canola_oil', 'jam', 'choc_spread', 'cheese_yellow', 'feta', 'tahini', 'peanut_butter']);

function findMatches(text, langs) {
  const taken = new Array(text.length).fill(false);
  const claim = (s, e) => { for (let i = s; i < e; i++) taken[i] = true; };
  // A pattern's span is the whole match, or its first group when it has one (always at the end of the match).
  const spans = (list, into) => {
    for (const re of list) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(text))) {
        if (!m[0]) { re.lastIndex++; continue; }
        const end = m.index + m[0].length;
        const start = m[1] != null ? end - m[1].length : m.index;
        if (taken.slice(start, end).some(Boolean)) continue;
        claim(start, end); into.push({ start, end, text: text.slice(start, end) });
      }
    }
  };
  const blocked = []; const ignored = [];
  spans([...NOT_A_MATCH, ...langs.flatMap((l) => NOT_A_MATCH_X[l] || [])], blocked);
  spans(langs.flatMap((l) => IGNORE_X[l] || []), ignored);
  const found = [];
  const hay = {};
  for (const e of entriesFor(langs)) {
    if (!(hay[e.lang] ??= FOLD[e.lang](text)).includes(e.anchor)) continue;
    const re = (e.re ||= new RegExp(e.src, 'g'));
    re.lastIndex = 0; let m;
    while ((m = re.exec(text))) {
      const start = m.index + m[1].length + m[2].length;
      const end = start + m[3].length;
      if (taken.slice(start, end).some(Boolean)) continue;
      claim(start, end);
      found.push({ id: e.id, start, end, alias: e.alias, lang: e.lang, plural: isPlural(e, m, text.slice(Math.max(0, start - 40), start)), dual: e.lang === 'ar' && /^(?:تين|تان|ين|ان)$/.test(m[4] || '') });
    }
  }
  found.sort((a, b) => a.start - b.start);
  const out = [];
  let prev = null;
  for (const mt of found) {
    const gap = text.slice(prev ? prev.end : 0, mt.start);
    const clause = gap.slice(Math.max(gap.search(/[^,;.\n]*$/), 0));
    mt.negated = NEG.test(clause) || (prev?.negated && (OR_JOIN.test(gap) || (AND_JOIN.test(gap) && ADD_ONS.has(mt.id))));
    if (mt.negated) ignored.push({ start: mt.start, end: mt.end, text: text.slice(mt.start, mt.end) }); else out.push(mt);
    prev = mt;
  }
  out.blocked = blocked.sort((a, b) => a.start - b.start);
  out.ignored = ignored.sort((a, b) => a.start - b.start);
  return out;
}

/** Food ids mentioned in a text, in order of appearance. `lang` adds that language's names. */
export function findFoods(input, lang) {
  const text = norm(input);
  return [...new Set(findMatches(text, langsFor(text, lang)).map((m) => m.id))];
}

const SALAD = /(?:^|[^\p{L}])(?:[ובה]|[وف]?(?:بال|ال|ب)|[وف])?(?:salad|סלט|סלט ירקות|סלט ישראלי|salade|ensalada|салат(?:а|у|ом|е|ы|ов)?|سلط[ةه]|سلطات)(?![\p{L}])/u;
const HOT_DRINK = /(coffee|tea|קפה|תה)|(?:^|[^\p{L}])(?:café|cafe|thé|té|cortado|кофе|ча[йяюе]|чаем)(?![\p{L}])|قهو|شاي/u;
// "Vegetables" says nothing countable on its own ("rice with vegetables" is reported as not recognised),
// but in a salad it only names the salad, which is counted below.
const VEG_WORD = /^(?:vegetables?|veggies?|ירקות|légumes|legumes|verduras|vegetales|овощи|овощей|овощами|овощн(?:ой|ая|ое|ые|ого|ым|ом|ых|ую)|خضار|خضروات|خضراوات)$/;
const noise = (w, salad) => {
  const k = tokKey(w); const a = k.replace(AR_PREFIX, ''); const h = k.replace(/^[ובהל]/, '');
  return STOP.test(k) || STOP.test(h) || FILLER.test(k) || FILLER.test(k.replace(/^[ובהלמש]/, ''))
    || (a !== k && (STOP.test(a) || FILLER.test(a))) || (salad && (VEG_WORD.test(k) || VEG_WORD.test(h) || VEG_WORD.test(a)));
};

/**
 * Parse a free-text meal description. `lang` (the app language) adds that language's food names.
 * Returns { items: [{foodId, grams, label, quantity: 'stated'|'assumed', cooking}], questions: [...], unrecognized: [...] }
 */
export function parseMeal(input, lang) {
  const text = norm(input);
  const matches = findMatches(text, langsFor(text, lang));
  const edges = [...matches.blocked, ...matches.ignored];
  const items = [];
  let prevEnd = 0;
  matches.forEach((mt, i) => {
    // Quantity: words between the previous food (or an unrecognised compound, or the clause start) and this food.
    const from = Math.max(prevEnd, ...edges.filter((b) => b.end <= mt.start).map((b) => b.end));
    const before = text.slice(from, mt.start);
    const clauseStart = Math.max(before.search(/[^,;.+\n]*$/), 0);
    const toks = stripCooking(before.slice(clauseStart)).split(/\s+/).map((x) => x.replace(/[(),:¿¡]/g, '')).filter(Boolean)
      .filter((x) => !/^(of|של|מ|from|de|d'|du|des|del|l'|из|من)$/.test(x));
    let n = null; let unit = null;
    for (let k = toks.length - 1; k >= Math.max(0, toks.length - 4); k--) {
      const tk = toks[k];
      if (unit == null) {
        const u = readUnitN(tk);
        if (u) {
          unit = u.unit;
          if (u.n != null) { n = u.n; break; }
          const num = readNumber(tk, lang); if (num != null && /^\d/.test(tk)) { n = num; break; }
          continue;
        }
      }
      const num = readNumber(tk, lang);
      if (num != null) {
        n = num;
        if (/^(a|an)$/.test(tk) && /^(half|חצי)$/.test(toks[k - 1] || '')) n = 0.5;
        break;
      }
    }
    // Quantity written after the food: "yogurt 200g", "יוגורט (200 גרם)", "خبز 50 غرام".
    const am = text.slice(mt.end, matches[i + 1]?.start ?? text.length).slice(0, 18).match(/^\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(g|gr|grams?|grammes?|gramos?|גרם|ג'|ml|מ"ל|г|гр|грамм\S*|мл|غ|غم|غرام|جم|جرام|مل)(?![\p{L}])/u);
    if (am) { n = Number(am[1].replace(',', '.')); unit = /ml|מ"ל|мл|مل/.test(am[2]) ? 'ml' : 'g'; }
    const qtyEnd = mt.end + (am ? am[0].length : 0); // that amount is used up: it is not also the next food's
    if (n === 1 && unit == null && /^(a|an)$/.test(toks[toks.length - 1] || '')) n = 1;
    if (n == null && unit == null && mt.dual) n = 2; // Arabic dual: "تفاحتين" is two apples

    // Cooking words apply only inside this food's own clause (between commas), not across to the next food.
    const segStart = Math.max(...[',', ';', '.', '\n'].map((c) => text.lastIndexOf(c, mt.start - 1))) + 1;
    const nextBreak = Math.min(...[',', ';', '.', '\n'].map((c) => { const k = text.indexOf(c, mt.end); return k < 0 ? text.length : k; }));
    // Hebrew, French, Spanish and Arabic put the cooking word after the food; English and Russian usually before it
    // ("grilled salmon"), though a phrase can follow ("лосось на гриле"). Either way the clause stops at "and"/"with".
    const clauseEnd = Math.min(matches[i + 1]?.start ?? text.length, nextBreak);
    const after = text.slice(mt.end, clauseEnd);
    const cut = after.search(CONJ);
    let head = '';
    if (!POSTFIX.has(mt.lang)) {
      head = text.slice(Math.max(prevEnd, segStart), mt.start);
      let last = 0; CONJ_G.lastIndex = 0; let cm;
      while ((cm = CONJ_G.exec(head))) { last = cm.index + cm[0].length; CONJ_G.lastIndex = cm.index + 1; }
      head = head.slice(last);
    }
    const clause = head + text.slice(mt.start, mt.end) + (cut < 0 ? after : after.slice(0, cut));
    const cooking = COOKING.find(([, re]) => re.test(clause))?.[0] || null;
    const countable = COUNTABLE.has(FOOD_MAP[mt.id].unit?.[0]);
    const stated = n != null || unit != null;
    if (!stated && mt.plural && countable && FOOD_MAP[mt.id].unit[1] < 100) n = 2;
    let grams = Math.max(1, Math.round(gramsFor(mt.id, n, unit)));
    const loaf = LOAF[`${mt.lang}:${mt.alias}`];
    if (loaf && (unit == null || unit === 'piece')) grams = Math.round(n == null ? loaf[1] : n * (unit === 'piece' ? loaf[1] : loaf[0]));
    if (!stated && ['milk', 'soy_milk', 'oat_drink', 'almond_milk'].includes(mt.id) && HOT_DRINK.test(text)) grams = 50;
    // Merge repeated mentions of the same food.
    const existing = items.find((x) => x.foodId === mt.id);
    if (existing) { if (stated) { existing.grams = grams; existing.quantity = 'stated'; } }
    else items.push({ foodId: mt.id, grams, label: text.slice(mt.start, mt.end), quantity: stated ? 'stated' : 'assumed', cooking });
    prevEnd = qtyEnd;
  });

  // A plain "salad" with no vegetables named: assume a typical chopped vegetable salad.
  if (SALAD.test(text) && !items.some((x) => ['tomato', 'cucumber', 'romaine', 'spinach', 'arugula', 'kale', 'red_pepper', 'red_cabbage', 'carrot'].includes(x.foodId))) {
    items.push({ foodId: 'tomato', grams: 80, label: 'salad', quantity: 'assumed', cooking: 'raw', note: 'salad_assumed' },
      { foodId: 'cucumber', grams: 80, label: 'salad', quantity: 'assumed', cooking: 'raw' }, { foodId: 'romaine', grams: 30, label: 'salad', quantity: 'assumed', cooking: 'raw' });
  }

  // Frying adds oil the description rarely mentions.
  const fried = items.filter((x) => x.cooking === 'fried' && (FOOD_MAP[x.foodId].per100.fat < 15) && FOOD_MAP[x.foodId].id !== 'fries');
  if (fried.length && !items.some((x) => ['evoo', 'canola_oil', 'butter'].includes(x.foodId))) {
    items.push({ foodId: 'canola_oil', grams: 5 * fried.length, label: 'frying oil', quantity: 'assumed', cooking: null, note: 'fry_oil' });
  }

  // Questions for assumed quantities that matter for the totals.
  const questions = items.filter((x) => x.quantity === 'assumed' && (FOOD_MAP[x.foodId].per100.kcal * x.grams) / 100 >= 90)
    .map((x) => ({ foodId: x.foodId, grams: x.grams, unit: FOOD_MAP[x.foodId].unit }));

  // Unrecognised food words: compounds the database does not have, and leftover words between recognised foods.
  const unrecognized = matches.blocked.map((b) => b.text);
  const spans = [...matches, ...edges].sort((a, b) => a.start - b.start);
  let pos = 0;
  const gaps = [];
  for (const sp of spans) { if (sp.start > pos) gaps.push(text.slice(pos, sp.start)); pos = Math.max(pos, sp.end); }
  gaps.push(text.slice(pos));
  const salad = SALAD.test(text);
  for (const gap of gaps) {
    for (const part of stripCooking(gap).split(SPLIT)) {
      const words = part.split(/\s+/).filter((w) => !/^\d{1,2}(?:[hч:]\d{0,2})$/.test(w)).map((w) => w.replace(/[(),:!?"¿¡«»]/g, '')).filter((w) => w && !noise(w, salad)
        && readNumber(w) == null && !readUnit(w) && !COOKING.some(([, re]) => re.test(w)));
      if (words.length) unrecognized.push(words.join(' '));
    }
  }
  return { items, questions, unrecognized, mode: 'rules' };
}
