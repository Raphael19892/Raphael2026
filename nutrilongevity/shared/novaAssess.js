// Evidence-based NOVA assessment of a product from its ACTUAL ingredient list
// (Monteiro et al., Public Health Nutr 2019; doi:10.1017/S1368980018003762).
//
// Principles enforced here:
//  * Never classify from a product name, category, brand or marketing text — only from ingredients
//    (and explicit processing information when the source states it).
//  * Judge each additive by its PURPOSE. Preservatives, antioxidants, acidity regulators, processing
//    aids and fortificants do not by themselves make a food ultra-processed. Ultra-processing is marked
//    by industrial substances rarely used in kitchens and by "cosmetic" additives (flavours, colours,
//    sweeteners, flavour enhancers, emulsifiers, thickeners/gelling agents, glazing agents...), weighed
//    against the overall formulation.
//  * Report confidence and missing information; with too little information return no group.
import { splitIngredients } from './nova.js';
import { ALIASES } from './aliases.js';
import { FOOD_MAP } from './foods.js';
import { addLangs } from './i18n/content.js';
import { msg, msgIn, quoted, joinT } from './i18n/msg.js';
import { PURPOSES } from './i18n/purposes.js';
import { translateIngredient, LIST_HEADER } from './i18n/ingredients.js';

export const INSUFFICIENT = {
  he: 'לא ניתן לקבוע סיווג NOVA באופן אמין על סמך המידע הזמין.',
  en: 'A NOVA group cannot be determined reliably from the available information.',
};
addLangs(INSUFFICIENT, (c) => c.insufficient);

// cls: whole | culinary | preservative | acidity | fortificant | aid | substance | cosmetic | other
// strength (for substance/cosmetic): 'strong' = clear ultra-processing marker; 'moderate' = depends on formulation
const L = (re, cls, purpose, strength = null) => ({ re, cls, purpose, strength });
const LEX = [
  // Industrial substances (rarely or never used in home kitchens)
  L(/hydroly[sz]ed|חלבון מפורק|hydrolysate/, 'substance', 'hydrolysed protein', 'strong'),
  L(/protein isolate|isolated (soy|pea|whey)|soy isolate|חלבון .*מבודד|מבודד חלבון/, 'substance', 'protein isolate', 'strong'),
  // Added milk proteins in any form (concentrate, whey protein, casein) share one purpose and are counted once.
  L(/milk protein concentrate|milk proteins?\b|תרכיז חלבוני חלב|תרכיז חלבון חלב|חלבוני חלב|חלבון חלב|whey protein|whey powder|אבקת מי גבינה|חלבון מי גבינה|casein|caseinate|קזאין|קזאינט/, 'substance', 'added milk protein', 'moderate'),
  L(/protein concentrate|תרכיז חלבון|תרכיז חלבוני|\b(pea|soy|soya|rice|wheat|potato|fava|faba|chickpea|mung bean|hemp|plant|vegetable) protein|חלבון (אפונה|סויה|אורז|חיטה|תפוחי אדמה)/, 'substance', 'protein concentrate', 'moderate'),
  L(/maltodextrin|מלטודקסטרין/, 'substance', 'maltodextrin', 'strong'),
  L(/glucose[- ]fructose|high[- ]fructose|fructose[- ]glucose|hfcs|isoglucose|corn syrup|סירופ תירס|סירופ גלוקוז[- ]פרוקטוז/, 'substance', 'high-fructose / glucose-fructose syrup', 'strong'),
  L(/glucose syrup|סירופ גלוקוז/, 'substance', 'glucose syrup', 'strong'),
  // Rice syrup is glucose syrup made from rice starch; counted as moderate, since it is sold for home use too.
  L(/rice (malt )?syrup|סירופ אורז/, 'substance', 'glucose syrup', 'moderate'),
  L(/invert(ed)? sugar|סוכר אינוורטי|סוכר אינברטי/, 'substance', 'invert sugar', 'strong'),
  L(/\bdextrose\b|דקסטרוז/, 'substance', 'dextrose', 'strong'),
  L(/\bfructose\b|פרוקטוז/, 'substance', 'fructose', 'moderate'),
  L(/juice concentrate|concentrated .*juice|juices? from concentrate|מיץ מרוכז|מיץ .*מרוכז|תרכיז מיץ/, 'substance', 'fruit-juice concentrate', 'moderate'),
  L(/hydrogenated|interesterified|מוקשה|מעובר אסטר/, 'substance', 'hydrogenated / interesterified fat', 'strong'),
  L(/modified (corn |maize |potato |tapioca |wheat )?starch|e14\d\d|עמילן מעובד|עמילן מותמר/, 'substance', 'modified starch', 'moderate'),
  L(/mechanically separated|בשר מופרד מכנית/, 'substance', 'mechanically separated meat', 'strong'),
  L(/vital wheat gluten|wheat gluten|גלוטן חיטה/, 'substance', 'gluten', 'moderate'),
  L(/polydextrose|e1200|פולידקסטרוז/, 'cosmetic', 'bulking agent', 'strong'),
  L(/inulin|fructooligosaccharide|oligofructose|chicory (root )?fib(re|er)|\b(pea|oat|bamboo|citrus|potato|wheat|soluble|insoluble|vegetable) fib(re|er)s?\b|אינולין|סיבי (עולש|אפונה|שיבולת שועל|במבוק|הדרים)/, 'substance', 'added fibre isolate', 'moderate'),
  // Cosmetic additives
  L(/flavou?r(ing)?s?\b|aroma\b|vanillin|חומרי? טעם וריח|חומר טעם|ונילין|תמצית(?! וניל טבעית)/, 'cosmetic', 'flavouring', 'strong'),
  L(/colou?r(s|ing)?\b|e1[0-8]\d\b|caramel colou?r|e150[a-d]?|titanium dioxide|beta[- ]carotene \(colou?r\)|צבע מאכל|צבעי מאכל|\bצבע\b|קרמל \(צבע\)/, 'cosmetic', 'colour', 'strong'),
  L(/sweetener|aspartame|sucralose|acesulfame|saccharin|cyclamate|steviol|stevia|e95[0-9]|e96[0-9]|neotame|advantame|ממתיק|אספרטיים|אספרטם|סוכרלוז|אצסולפם|סכרין|ציקלמט|סטיביה/, 'cosmetic', 'non-sugar sweetener', 'strong'),
  L(/sorbitol|maltitol|xylitol|erythritol|isomalt|lactitol|e42[01]|e96[5-8]|סורביטול|מלטיטול|קסיליטול|אריתריטול/, 'cosmetic', 'sugar alcohol (sweetener)', 'strong'),
  L(/monosodium glutamate|\bmsg\b|e62[0-9]|e63[0-9]|disodium (inosinate|guanylate)|yeast extract|flavou?r enhancer|מונוסודיום גלוטמט|משפרי? טעם|תמצית שמרים/, 'cosmetic', 'flavour enhancer', 'strong'),
  L(/emulsifier|lecithin|e322|mono-? ?and di-?glycerides|e47[0-9]|e481|e482|polysorbate|e43[2-6]|e491|e492|מתחלב|לציטין/, 'cosmetic', 'emulsifier', 'moderate'),
  L(/carrageenan|e407|carboxymethyl ?cellulose|cellulose gum|e466|xanthan|e415|guar|e412|locust bean|carob gum|e410|gellan|e418|agar|e406|methylcellulose|e461|e464|gum arabic|acacia gum|e414|thicken(er|ing agent)|stabili[sz](er|ing agent)|קרגינן|קסנטן|גואר|חרובית|מסמיך|מייצב|ג'לן|גלאן/, 'cosmetic', 'thickener / stabiliser', 'moderate'),
  L(/pectin|e440|gelatin|gelling agent|פקטין|ג'לטין|ג׳לטין|חומר ג'ל/, 'cosmetic', 'gelling agent', 'moderate'),
  L(/glazing agent|shellac|carnauba|e90[1-4]|חומר הברקה|שלאק/, 'cosmetic', 'glazing agent', 'strong'),
  L(/anti-?foaming|dimethylpolysiloxane|e900|נוגד קצף/, 'cosmetic', 'anti-foaming agent', 'strong'),
  L(/emulsifying salts?|sodium (citrate|phosphate)s? \(emulsif|e33[19] \(emulsif|e45[0-2]|polyphosphate|diphosphate|triphosphate|מלחי התחלבות|פוספט/, 'cosmetic', 'emulsifying salts / phosphates', 'moderate'),
  L(/carbonat(ing|ed)|carbon dioxide|e290|פחמן דו חמצני|מוגז/, 'cosmetic', 'carbonation', 'moderate'),
  // Purposes that do NOT by themselves indicate ultra-processing
  L(/preservative|sorbate|sorbic|benzoate|benzoic|e2[01]\d\b|nitrite|nitrate|e25[0-2]|sulphite|sulfite|metabisulphite|e22[0-8]|propionate|e28[0-3]|natamycin|nisin|חומר משמר|חומרים משמרים|משמר|סורבט|בנזואט|ניטריט|ניטראט|סולפיט|פרופיונט/, 'preservative', 'preservative'),
  L(/antioxidant|ascorbic|ascorbate|tocopherol|rosemary extract|e30[0-9]|e31[0-9]|e320|e321|bha|bht|נוגד חמצון|נוגדי חמצון|חומצה אסקורבית|טוקופרול/, 'preservative', 'antioxidant'),
  L(/citric acid|lactic acid|acetic acid|malic acid|acidity regulator|acidifier|e33[0-3]|e270|e26[0-3]|e296|sodium bicarbonate \(acid|חומצת לימון|חומצה ציטרית|חומצה לקטית|מווסת חומציות|מחמצן/, 'acidity', 'acidity regulator'),
  L(/vitamin|minerals?\b|niacin|riboflavin|thiamin|folic acid|cholecalciferol|calcium carbonate|tricalcium phosphate|iron|ferrous|zinc|iodine|iodate|ויטמין|ניאצין|ריבופלבין|תיאמין|חומצה פולית|ברזל|אבץ|יוד|סידן/, 'fortificant', 'fortificant (vitamin/mineral)'),
  L(/\byeast\b|sourdough|culture|cultures|starter|enzymes?|rennet|baking powder|raising agent|leavening|sodium bicarbonate|baking soda|ammonium (bi)?carbonate|e500|e503|שמרים|מחמצת|תרבית|תרביות|חיידקי|אנזים|אבקת אפייה|סודה לשתייה|מחמיר/, 'aid', 'processing aid / culture'),
  L(/anti-?caking|silicon dioxide|e551|e470|e341|e170 \(anti|נוגד התגבשות|נוגד גיבוש/, 'other', 'anti-caking agent'),
  // Culinary ingredients (NOVA 2)
  L(/^(cane |brown |raw |white |coconut )?sugar$|^sucrose$|^סוכר( קנים| חום| לבן)?$/, 'culinary', 'sugar'),
  L(/\bsalt\b|sea salt|sodium chloride|^מלח|מלח ים/, 'culinary', 'salt'),
  L(/\b(olive|sunflower|rapeseed|canola|palm|coconut|soybean|soya|vegetable|corn|sesame|peanut|cottonseed|avocado|rice bran) oil\b|^oil$|palm fat|vegetable fat|שמן|שומן צמחי|שומן דקלים|שמן דקל/, 'culinary', 'oil / fat'),
  L(/\bbutter\b|ghee|lard|tallow|חמאה|גהי|שומן חזיר/, 'culinary', 'butter / animal fat'),
  L(/vinegar|חומץ/, 'culinary', 'vinegar'),
  L(/\bhoney\b|maple syrup|agave syrup|molasses|treacle|golden syrup|date syrup|silan|דבש|סילאן|מולסה|סירופ מייפל/, 'culinary', 'honey / syrup'),
  L(/^(corn |potato |tapioca |wheat |rice )?starch$|^עמילן( תירס| תפוחי אדמה)?$/, 'culinary', 'starch'),
  L(/\bwater\b|^מים$/, 'aid', 'water'),
];

// Whole foods (NOVA 1 items as ingredients): from the food database aliases plus common ingredient words.
const WHOLE_WORDS = [
  'wheat', 'flour', 'whole wheat', 'whole grain', 'wholemeal', 'oat', 'oats', 'rice', 'corn', 'maize', 'barley', 'rye', 'spelt', 'semolina', 'durum', 'buckwheat', 'quinoa', 'millet',
  'milk', 'skimmed milk', 'cream', 'yogurt', 'cheese', 'egg', 'eggs', 'chicken', 'beef', 'pork', 'turkey', 'fish', 'tuna', 'salmon',
  'tomato', 'tomatoes', 'potato', 'potatoes', 'onion', 'garlic', 'carrot', 'pepper', 'peppers', 'spinach', 'peas', 'beans', 'lentils', 'chickpeas', 'soy', 'soybeans', 'soya beans',
  'cocoa', 'cocoa butter', 'cocoa mass', 'peanuts', 'almonds', 'hazelnuts', 'walnuts', 'cashews', 'sesame', 'tahini', 'raisins', 'dates', 'apple', 'apples', 'strawberries', 'banana', 'coconut', 'lime', 'fruit', 'fruits', 'vegetables',
  'spices', 'herbs', 'paprika', 'turmeric', 'cumin', 'cinnamon', 'black pepper', 'oregano', 'basil', 'parsley', 'vanilla', 'vanilla bean', 'chia', 'flaxseed', 'sunflower seeds', 'pumpkin seeds', 'coffee', 'tea',
  'ginger', 'chilli', 'chili', 'thyme', 'rosemary', 'dill', 'mint', 'coriander', 'cardamom', 'cloves', 'nutmeg', 'mustard seeds', 'poppy seeds', 'celery', 'bran', 'wheat bran', 'oat bran', 'lupin',
  'peach', 'peaches', 'apricot', 'apricots', 'pineapple', 'papaya', 'guava', 'cranberries', 'pecans', 'pecan nuts', 'macadamia', 'macadamia nuts', 'juice', 'fruit juice',
  'קמח', 'קמח חיטה', 'קמח חיטה מלא', 'קמח מלא', 'חיטה', 'שיבולת שועל', 'אורז', 'תירס', 'שעורה', 'שיפון', 'כוסמין', 'סולת', 'קוואקר',
  'חלב', 'אבקת חלב', 'שמנת', 'יוגורט', 'גבינה', 'ביצים', 'ביצה', 'אבקת ביצים', 'עוף', 'בקר', 'הודו', 'דג', 'טונה',
  'עגבניות', 'עגבנייה', 'רסק עגבניות', 'תפוחי אדמה', 'בצל', 'שום', 'גזר', 'פלפל', 'תרד', 'אפונה', 'שעועית', 'עדשים', 'חומוס', 'סויה', 'פולי סויה',
  'קקאו', 'אבקת קקאו', 'חמאת קקאו', 'מסת קקאו', 'בוטנים', 'שקדים', 'אגוזי לוז', 'אגוזי מלך', 'קשיו', 'שומשום', 'טחינה', 'צימוקים', 'תמרים', 'תפוחים', 'תותים', 'בננה', 'קוקוס', 'ליים', 'פירות', 'ירקות',
  'זנגביל', 'ג׳ינג׳ר', 'צ׳ילי', 'טימין', 'רוזמרין', 'שמיר', 'נענע', 'כוסברה', 'הל', 'ציפורן', 'אגוז מוסקט', 'זרעי חרדל', 'פרג', 'סלרי', 'סובין', 'תורמוס',
  'אפרסק', 'אפרסקים', 'משמש', 'מישמש', 'אננס', 'פפאיה', 'גויאבה', 'חמוציות', 'פקאן', 'מקדמיה', 'מיץ',
  'תבלינים', 'פפריקה', 'כורכום', 'כמון', 'קינמון', 'פלפל שחור', 'אורגנו', 'בזיליקום', 'פטרוזיליה', 'וניל', 'צ׳יה', 'צ\'יה', 'פשתן', 'גרעיני חמנייה', 'גרעיני דלעת', 'קפה', 'תה', 'שקדים טחונים', 'מלח ים',
];
// Only foods the database marks as NOVA 1: those whose group depends on the product (nova: null — bread, cookies,
// whey, chips…) are not whole foods.
const WHOLE_SET = new Set([...WHOLE_WORDS, ...Object.entries(ALIASES).filter(([id]) => FOOD_MAP[id]?.nova === 1).flatMap(([, a]) => a)].map((s) => s.toLowerCase()));

export const PURPOSE_HE = {
  'hydrolysed protein': 'חלבון מפורק', 'protein isolate': 'חלבון מבודד', 'protein concentrate': 'תרכיז חלבון', 'added milk protein': 'חלבון חלב מוסף', 'whey protein': 'חלבון מי גבינה', casein: 'קזאין',
  maltodextrin: 'מלטודקסטרין', 'high-fructose / glucose-fructose syrup': 'סירופ גלוקוז-פרוקטוז', 'glucose syrup': 'סירופ גלוקוז', 'invert sugar': 'סוכר אינוורטי', dextrose: 'דקסטרוז', fructose: 'פרוקטוז',
  'fruit-juice concentrate': 'תרכיז מיץ פירות', 'hydrogenated / interesterified fat': 'שומן מוקשה / מעובר אסטר', 'modified starch': 'עמילן מעובד', 'mechanically separated meat': 'בשר מופרד מכנית', gluten: 'גלוטן',
  'bulking agent': 'חומר מנפח', 'added fibre isolate': 'סיב מבודד מוסף', flavouring: 'חומרי טעם וריח', colour: 'צבע מאכל', 'non-sugar sweetener': 'ממתיק', 'sugar alcohol (sweetener)': 'רב-כוהל (ממתיק)',
  'flavour enhancer': 'משפר טעם', emulsifier: 'מתחלב', 'thickener / stabiliser': 'מסמיך / מייצב', 'gelling agent': 'חומר ג׳ל', 'glazing agent': 'חומר הברקה', 'anti-foaming agent': 'נוגד קצף',
  'emulsifying salts / phosphates': 'מלחי התחלבות / פוספטים', carbonation: 'הגזה', preservative: 'חומר משמר', antioxidant: 'נוגד חמצון', 'acidity regulator': 'מווסת חומציות',
  'fortificant (vitamin/mineral)': 'העשרה (ויטמין/מינרל)', 'processing aid / culture': 'חומר עזר / תרבית', 'anti-caking agent': 'נוגד התגבשות', sugar: 'סוכר', salt: 'מלח', 'oil / fat': 'שמן / שומן',
  'butter / animal fat': 'חמאה / שומן מן החי', vinegar: 'חומץ', 'honey / syrup': 'דבש / סירופ', starch: 'עמילן', water: 'מים', 'whole food': 'מזון מלא',
};
const he = (p) => PURPOSE_HE[p] || p;
// A purpose label in every app language.
export const purposeT = (p) => (p ? { en: p, he: he(p), ...PURPOSES[p] } : null);

// "Non-hydrogenated" says the fat was NOT hydrogenated (Hebrew, French, Spanish, Russian, Arabic forms too).
const NOT_HYDROGENATED = /\b(non|not|un)[- ]?hydrogenated\b|(לא|שאינו|שאינה|שאינם) מוקש(ה|ים|ות)?|non[- ]hydrogéné(e|s|es)?|no hidrogenad[oa]s?|sin hidrogenar|не ?гидрогенизированн[а-я]*|غير مهدرج[ةه]?/g;

// A list heading left at the start of a part ("ingredients flour" once the colon is gone), in all six languages.
const PART_HEADING = new RegExp(`^(?:${LIST_HEADER})\\s+`);
const clean = (s) => s.toLowerCase()
  .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
  // E-numbers as labels write them: "E 471" as its own item, "E-471", and Russian labels' Cyrillic "Е471".
  .replace(/^[eе][\s-]?(?=\d{3,4}[a-z]?\b)/, 'e').replace(/(^|[^a-zа-я])[eе]-?(?=\d{3,4}[a-z]?\b)/g, '$1e')
  .replace(/[*•]/g, '')
  .replace(NOT_HYDROGENATED, '')
  .replace(PART_HEADING, '')
  .replace(/\b(organic|אורגני(ת|ים)?)\b/g, '').replace(/\s+/g, ' ').trim();

function classifyText(s) {
  for (const e of LEX) if (e.re.test(s)) return { cls: e.cls, purpose: e.purpose, strength: e.strength };
  if (WHOLE_SET.has(s)) return { cls: 'whole', purpose: 'whole food' };
  // Partial match: "toasted hazelnuts", "קמח חיטה מלא (60%)"
  for (const w of WHOLE_SET) if (w.length >= 3 && (s.startsWith(w + ' ') || s.endsWith(' ' + w) || s === w || s.includes(` ${w} `))) return { cls: 'whole', purpose: 'whole food' };
  return null;
}

function classifyIngredient(raw) {
  const s = clean(raw);
  // An ingredient the English/Hebrew lexicon does not know may be written in French, Spanish, Russian or Arabic.
  let hit = classifyText(s);
  if (!hit) { const en = translateIngredient(s); if (en) hit = classifyText(clean(en)); }
  if (!hit) return { text: raw, cls: 'unknown', purpose: null, purposeHe: null, purposeT: null };
  return { text: raw, cls: hit.cls, purpose: hit.purpose, purposeHe: he(hit.purpose), purposeT: purposeT(hit.purpose), ...(hit.strength ? { strength: hit.strength } : { strength: null }) };
}

// Read in English, Hebrew, French, Spanish, Russian and Arabic.
const PROC_INDICATORS = [
  [/extru(ded|sion)|puffed|נפוח|אקסטרוז|extrud|soufflé|extruid|inflad[oa]|экструд|воздушн|منفوخ|مبثوق/, 'nv_indExtrusion', 'strong'],
  [/reconstituted|reformed|moulded|molded|משוחזר|מעוצב|reconstitu|восстановленн|معاد تكوين|معاد تشكيل/, 'nv_indReconstitution', 'strong'],
  [/pre-?fried|deep-?fried|מטוגן מראש|pré-?frit|pre-?frit|предварительно обжарен|مقلي مسبق/, 'nv_indPrefrying', 'moderate'],
  [/hydrogenat|hydrogéné|hidrogenad|гидрогенизир|саломас|مهدرج/, 'nv_indHydrogenation', 'strong'],
  [/pasteuri[sz]ed|uht|sterili[sz]ed|מפוסטר|מעוקר|pasteuris|stérilis|pasteuriz|esteriliz|пастериз|стерилиз|مبستر|معقم/, 'nv_indPasteurisation', 'neutral'],
  [/fermented|מותסס|fermenté|fermentad|ферментирован|сквашен|مخمر/, 'nv_indFermentation', 'neutral'],
  [/smoked|cured|מעושן|כבוש|fumé|ahumad|копчен|مدخن/, 'nv_indSmoking', 'neutral'],
];
// Reconstituted milk (milk powder and water), juice or tomato is not a reformed product: such a part does not count
// as the reconstitution sign (juice from concentrate is judged as an ingredient instead).
const RECON_EXEMPT = /\b(milk|juice|tomato)|חלב|מיץ|עגבני/;

/**
 * @param {string} ingredientsText  verbatim ingredient list (Hebrew, English, French, Spanish, Russian or Arabic)
 * @param {object} opts { processingInfo?: string, listComplete?: boolean, source?: string }
 */
export function assessNova(ingredientsText, opts = {}) {
  const text = String(ingredientsText || '').trim();
  const missing = [];
  if (!text || text.length < 3) {
    missing.push(msg('nv_noList'));
    if (!opts.processingInfo) missing.push(msg('nv_noProcInfo'));
    return { group: null, confidence: null, insufficient: true, message: INSUFFICIENT, explanation: msg('nv_onlyFromList'), ingredients: [], supporting: [], indicators: [], missing };
  }
  const parts = splitIngredients(text);
  const ings = parts.map(classifyIngredient);
  const by = (cls) => ings.filter((i) => i.cls === cls);
  // Count each additive PURPOSE once ("emulsifiers (E471, E481)" is one emulsifier function).
  const distinct = (arr) => arr.filter((x, i, a) => a.findIndex((y) => y.purpose === x.purpose) === i);
  const strong = distinct(ings.filter((i) => (i.cls === 'cosmetic' || i.cls === 'substance') && i.strength === 'strong'));
  const moderate = distinct(ings.filter((i) => (i.cls === 'cosmetic' || i.cls === 'substance') && i.strength === 'moderate'));
  const unknown = by('unknown');
  const whole = by('whole'); const culinary = by('culinary');
  const procText = `${opts.processingInfo || ''}`.toLowerCase();
  // Each list part is read together with its English reading, so the signs are found in all six languages.
  const partText = parts.map((p) => { const en = translateIngredient(p); return `${p} ${en || ''}`.replace(NOT_HYDROGENATED, ''); });
  const inList = (re, key) => partText.some((p) => re.test(p) && !(key === 'nv_indReconstitution' && RECON_EXEMPT.test(p)));
  const indicators = PROC_INDICATORS.filter(([re, key]) => re.test(procText.replace(NOT_HYDROGENATED, '')) || inList(re, key)).map(([, key, weight]) => ({ label: msgIn('en', key), labelT: msg(key), weight }));
  const strongProc = indicators.filter((x) => x.weight === 'strong').length;

  const unknownShare = ings.length ? unknown.length / ings.length : 1;
  const firstThree = ings.slice(0, 3);
  const culinaryLed = firstThree.some((i) => i.cls === 'culinary' && /sugar|oil/.test(i.purpose));

  let group; let confidence; let borderline = false; let explanation;
  if (strong.length + strongProc >= 1 || moderate.length >= 2) {
    group = 4;
    confidence = strong.length + strongProc >= 2 || (strong.length >= 1 && moderate.length >= 1) ? 'high' : 'medium';
    explanation = msg('nv_g4', { purposes: joinT(distinct([...strong, ...moderate]).map((i) => i.purposeT)), proc: strongProc ? (l) => msgIn(l, 'nv_procAnd') : '' });
  } else if (moderate.length === 1) {
    borderline = true;
    group = culinaryLed || whole.length === 0 ? 4 : 3;
    confidence = 'low';
    explanation = msg('nv_borderline', {
      what: (l) => msgIn(l, moderate[0].cls === 'substance' ? 'nv_whatSubstance' : 'nv_whatCosmetic'),
      purpose: moderate[0].purposeT, text: quoted(moderate[0].text),
      lean: (l) => msgIn(l, group === 4 ? 'nv_leanSugar' : 'nv_leanWhole'),
    });
  } else if (whole.length && !culinary.length && !by('preservative').length && !by('acidity').length) {
    group = 1; confidence = 'high';
    explanation = msg('nv_g1');
  } else if (!whole.length && culinary.length) {
    group = 2; confidence = 'high';
    explanation = msg('nv_g2');
  } else {
    group = 3; confidence = 'high';
    const extras = distinct([...culinary, ...by('preservative'), ...by('acidity')]).map((i) => i.purposeT);
    explanation = msg('nv_g3', { extras: joinT(extras) });
  }

  // Confidence adjustments
  const down = (c) => (c === 'high' ? 'medium' : 'low');
  if (unknownShare > 0.3) { confidence = down(confidence); missing.push(msg('nv_unknownIngs', { n: unknown.length, list: joinT(unknown.map((u) => u.text).slice(0, 5)) })); }
  if (opts.listComplete === false || /\.\.\.|…$/.test(text)) { confidence = down(confidence); missing.push(msg('nv_incomplete')); }
  if (!opts.processingInfo) missing.push(msg('nv_noProcSource'));
  if (ings.length > 0 && unknownShare > 0.6) {
    return { group: null, confidence: null, insufficient: true, message: INSUFFICIENT, explanation: msg('nv_mostUnknown'), ingredients: ings, supporting: [], indicators, missing };
  }

  const supporting = ings.filter((i) => ['substance', 'cosmetic', 'preservative', 'acidity', 'culinary'].includes(i.cls) || (group === 1 && i.cls === 'whole'));
  return { group, confidence, borderline, insufficient: false, explanation, ingredients: ings, supporting, indicators, missing, counts: { total: ings.length, whole: whole.length, culinary: culinary.length, strong: strong.length, moderate: moderate.length, unknown: unknown.length } };
}
