// The offline meal parser in French, Spanish, Russian and Arabic, plus the fixes that apply to every language:
// "without X", compound names that are not a database food, and words that mean a food in one language only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findFoods, parseMeal } from '../shared/mealParser.js';
import { parseRequestsRules } from '../shared/menuBuilder.js';
import { FOOD_MAP } from '../shared/foods.js';
import { INTL } from './fixtures/food-corpus.intl.js';
import FR from '../shared/i18n/aliases.fr.js';
import ES from '../shared/i18n/aliases.es.js';
import RU from '../shared/i18n/aliases.ru.js';
import AR from '../shared/i18n/aliases.ar.js';
import cFR from '../shared/i18n/content.fr.js';
import cES from '../shared/i18n/content.es.js';
import cRU from '../shared/i18n/content.ru.js';
import cAR from '../shared/i18n/content.ar.js';

const ids = (r) => r.items.map((i) => i.foodId);
const item = (r, id) => r.items.find((i) => i.foodId === id);

test('every database food has names in French, Spanish, Russian and Arabic', () => {
  for (const [lang, al] of Object.entries({ fr: FR, es: ES, ru: RU, ar: AR })) {
    assert.deepEqual(Object.keys(FOOD_MAP).filter((id) => !al[id]?.length), [], `${lang}: foods without a name`);
    assert.deepEqual(Object.keys(al).filter((id) => !FOOD_MAP[id]), [], `${lang}: names for foods that do not exist`);
  }
});

for (const [lang, corpus] of Object.entries(INTL)) {
  test(`food corpus (${lang}): no wrong matches, and at least 95% of phrases recognised exactly`, () => {
    const wrong = []; let right = 0; let scored = 0;
    for (const [phrase, exp] of corpus) {
      if (exp === '*') continue; scored++;
      const got = findFoods(phrase, lang);
      if (exp === null ? got.length === 0 : got.length === 1 && got[0] === exp) right++;
      else if (got.length) wrong.push(`${phrase} → ${got.join('+')} (expected ${exp ?? 'none'})`);
    }
    assert.deepEqual(wrong, []);
    assert.ok(right / scored >= 0.95, `${right}/${scored}`);
  });
}

test('the example meals shown in each language parse to the right foods and amounts', () => {
  for (const [lang, c] of Object.entries({ fr: cFR, es: cES, ru: cRU, ar: cAR })) {
    const [yogurt, toast, pizza, soup] = c.examples.analyze.map((t) => parseMeal(t, lang));
    assert.deepEqual(ids(yogurt), ['yogurt_plain', 'oats', 'chia', 'kiwi'], `${lang}: ${c.examples.analyze[0]}`);
    assert.deepEqual(ids(toast), ['ww_bread', 'avocado', 'eggs'], lang);
    assert.equal(item(toast, 'ww_bread').grams, 64, `${lang}: two slices`);
    assert.deepEqual(pizza.items.map((i) => [i.foodId, i.grams]), [['pizza', 214], ['cola', 330]], lang);
    assert.deepEqual(ids(soup).slice(0, 2), ['lentils', 'pita_ww'], lang);
    assert.ok(ids(soup).includes('cucumber'), `${lang}: a plain salad is assumed to be vegetables`);
    for (const r of [yogurt, toast, pizza, soup]) assert.deepEqual(r.unrecognized, [], lang);
  }
});

test('"without X" leaves X out, in every language', () => {
  const cases = [
    ['coffee without sugar', 'en'], ['coffee with no milk', 'en'], ['tea, no sugar, and a cookie', 'en'], ['coffee without milk or sugar', 'en'],
    ['coffee without milk and sugar', 'en'], ['קפה בלי סוכר', 'he'], ['קפה בלי חלב וסוכר', 'he'], ['יוגורט ללא סוכר עם גרנולה', 'he'],
    ['café sans sucre', 'fr'], ['café sans lait ni sucre', 'fr'], ['café sin azúcar ni leche', 'es'], ['кофе без сахара', 'ru'],
    ['кофе без молока и сахара', 'ru'], ['قهوة بدون سكر', 'ar'], ['قهوة بدون حليب وسكر', 'ar'], ['شاي بلا سكر', 'ar'], ['شاي من غير سكر', 'ar'], ['قهوة دون سكر', 'ar'],
  ];
  for (const [t, lang] of cases) {
    const r = parseMeal(t, lang);
    assert.ok(!ids(r).some((id) => ['sugar', 'milk'].includes(id)), `${t} → ${ids(r)}`);
    assert.ok(!r.unrecognized.some((u) => /sugar|milk|סוכר|חלב|sucre|lait|az[úu]car|leche|сахар|молок|سكر|حليب/.test(u)), `${t}: not reported as unknown`);
  }
  assert.deepEqual(ids(parseMeal('יוגורט ללא סוכר עם גרנולה')), ['yogurt_plain', 'granola']);
  assert.deepEqual(ids(parseMeal('coffee without sugar and toast')), ['coffee', 'white_bread'], '"and" carries "without" only to add-ons');
  assert.deepEqual(ids(parseMeal('un café sans sucre et un croissant', 'fr')), ['coffee', 'croissant']);
});

test('coconut and palm oil are not canola oil', () => {
  for (const [t, lang] of [['coconut oil and rice', 'en'], ['שמן קוקוס', 'he'], ['huile de coco', 'fr'], ['huile de noix de coco', 'fr'],
    ['aceite de coco', 'es'], ['кокосовое масло', 'ru'], ['زيت جوز الهند', 'ar'], ['palm oil', 'en']]) {
    const r = parseMeal(t, lang);
    assert.ok(!ids(r).includes('canola_oil'), t);
    assert.ok(r.unrecognized.length > 0, `${t}: reported as unknown`);
  }
});

test('amounts in each language: spoons, halves, Arabic duals and digits', () => {
  const g = (t, lang, id) => item(parseMeal(t, lang), id)?.grams;
  for (const [t, lang] of [['deux cuillères à café de miel', 'fr'], ['2 чайные ложки мёда', 'ru'], ['ملعقتين شاي عسل', 'ar'], ['dos cucharaditas de miel', 'es']]) {
    assert.equal(g(t, lang, 'honey'), 14, t);
  }
  assert.equal(g('полстакана кефира', 'ru', 'kefir'), 122);
  assert.equal(g('полбанана', 'ru', 'banana'), 59);
  assert.equal(g('كوبين حليب', 'ar', 'milk'), 480);
  assert.equal(g('تفاحتين', 'ar', 'apple'), 364, 'the dual means two');
  assert.equal(g('٢ بيض', 'ar', 'eggs'), 100, 'Arabic-Indic digits');
  assert.equal(g('خبز 50 غرام', 'ar', 'white_bread'), 50);
  assert.ok(findFoods('أكلت خبزاً', 'ar').includes('white_bread'), 'accusative ending');
  assert.equal(g('Dos rebanadas de pan', 'es', 'white_bread'), 56);
  assert.equal(g('200 г творога', 'ru', 'cottage'), 200);
  assert.equal(g("un litre d'eau", 'fr', 'water'), 1000);
  assert.equal(g('une demi-baguette', 'fr', 'white_bread'), 125, 'half of a baguette, not half a slice');
  assert.equal(g('полбатона', 'ru', 'white_bread'), 200);
  assert.equal(g('ביצה ו2 פרוסות לחם', 'he', 'white_bread'), 56, 'Hebrew "and" attached to a number');
  assert.deepEqual(parseMeal('ביצה ו2 פרוסות לחם').unrecognized, []);
});

test('cooking words stay with their own food in every language', () => {
  const cook = (t, lang, id) => item(parseMeal(t, lang), id)?.cooking ?? null;
  assert.equal(cook('poulet grillé avec du riz', 'fr', 'chicken'), 'grilled');
  assert.equal(cook('poulet grillé avec du riz', 'fr', 'white_rice'), null);
  const es = parseMeal('pollo a la plancha con arroz', 'es');
  assert.equal(item(es, 'chicken').cooking, 'grilled');
  assert.equal(item(es, 'white_rice').quantity, 'assumed', 'Spanish "a" is not "one"');
  assert.deepEqual(es.unrecognized, []);
  assert.equal(cook('жареная курица с рисом', 'ru', 'chicken'), 'fried');
  assert.equal(cook('жареная курица с рисом', 'ru', 'white_rice'), null);
  const ru = parseMeal('брокколи на пару и запечённый батат', 'ru');
  assert.equal(item(ru, 'broccoli').cooking, 'boiled');
  assert.equal(item(ru, 'sweet_potato').cooking, 'baked');
  assert.equal(item(ru, 'sweet_potato').quantity, 'assumed', '"на пару" is "steamed", not "a couple"');
  assert.equal(cook('دجاج مشوي مع رز', 'ar', 'chicken'), 'grilled');
  assert.equal(cook('دجاج مشوي مع رز', 'ar', 'white_rice'), null);
  assert.equal(cook('des brocolis vapeur', 'fr', 'broccoli'), 'boiled');
  assert.deepEqual(ids(parseMeal('сырая морковь', 'ru')), ['carrot'], '"сырая" is raw, not cheese');
  assert.equal(cook('сырая морковь', 'ru', 'carrot'), 'raw');
  assert.equal(cook('confiture de fraises', 'fr', 'jam'), null, '"fraises" is not "frais"');
  assert.equal(cook('eggs fried and toast', 'en', 'white_bread'), null);
});

test('a word that is a food in one language only is not matched in another', () => {
  assert.deepEqual(findFoods('un sándwich de jamón', 'es'), [], '"jamón" is not jam');
  assert.deepEqual(findFoods('des prunes', 'fr'), [], 'French "prunes" are fresh plums');
  assert.deepEqual(findFoods('des pruneaux', 'fr'), ['prunes']);
  assert.deepEqual(findFoods('tunas', 'es'), [], 'Spanish "tunas" are prickly pears');
  assert.deepEqual(findFoods('أكلت موزة بعد التمرين', 'ar'), ['banana'], '"التمرين" is a workout, not dates');
  assert.deepEqual(findFoods('du riz mais pas de pain', 'fr'), ['white_rice'], '"mais" is "but"; "pas de pain" is no bread');
  assert.deepEqual(findFoods('pain', 'en'), [], 'French names apply only with French');
  assert.deepEqual(findFoods('pain', 'fr'), ['white_bread']);
  assert.deepEqual(findFoods('pan-fried chicken'), ['chicken']);
  assert.deepEqual(findFoods('хлеб'), ['white_bread'], 'Cyrillic text is read as Russian whatever the app language');
  assert.deepEqual(findFoods('خبز', 'he'), ['white_bread'], 'Arabic script is read as Arabic');
  assert.deepEqual(ids(parseMeal('confiture de fraises', 'fr')), ['jam'], 'the fruit of a jam is not a separate food');
  assert.deepEqual(ids(parseMeal('пицца с сыром', 'ru')), ['pizza']);
  assert.deepEqual(parseMeal('Полбатона с клубничным вареньем', 'ru').unrecognized, []);
});

test('compound names the database lacks are reported, not guessed', () => {
  assert.deepEqual(parseMeal('jus de pomme', 'fr').unrecognized, ['jus de pomme']);
  assert.deepEqual(ids(parseMeal('ورق عنب محشي', 'ar')), []);
  assert.ok(parseMeal('leche de coco', 'es').unrecognized.length);
  assert.deepEqual(ids(parseMeal('galettes de riz', 'fr')), []);
  assert.deepEqual(ids(parseMeal('морская капуста', 'ru')), [], 'seaweed is not cabbage');
});

test('"vegetables" names a salad, but alone it is reported as not counted', () => {
  for (const [t, lang] of [['a vegetable salad', 'en'], ['סלט ירקות', 'he'], ['salade de légumes', 'fr'], ['ensalada de verduras', 'es'], ['овощной салат', 'ru'], ['سلطة خضار', 'ar']]) {
    const r = parseMeal(t, lang);
    assert.ok(r.items.some((i) => i.foodId === 'cucumber'), t);
    assert.deepEqual(r.unrecognized, [], t);
  }
  for (const [t, lang] of [['rice with vegetables', 'en'], ['אורז עם ירקות', 'he'], ['riz aux légumes', 'fr'], ['arroz con verduras', 'es'], ['рис с овощами', 'ru'], ['رز مع خضار', 'ar']]) {
    assert.equal(parseMeal(t, lang).unrecognized.length, 1, t);
  }
});

test('menu requests are understood offline in every language', () => {
  const cases = [
    ['אירוע ביום שלישי בערב, בלי דגים, להוסיף עדשים', 'he', 2, 'dinner'],
    ['event on tuesday lunch, no fish, add more lentils', 'en', 2, 'lunch'],
    ['restaurant mardi au petit-déjeuner, sans poisson, ajouter des lentilles', 'fr', 2, 'breakfast'],
    ['boda el sábado almuerzo; sin pescado; añadir lentejas', 'es', 6, 'lunch'],
    ['ресторан в среду на обед, без рыбы, добавить чечевицу', 'ru', 3, 'lunch'],
    ['عزومة يوم الخميس على الغداء، بدون سمك، أضف عدس', 'ar', 4, 'lunch'],
  ];
  for (const [t, lang, day, slot] of cases) {
    const r = parseRequestsRules(t, lang);
    assert.deepEqual(r.skip.map((s) => [s.day, s.slot]), [[day, slot]], t);
    assert.deepEqual(r.remove, ['cod'], t);
    assert.deepEqual(r.add, ['lentils'], t);
  }
  assert.deepEqual(parseRequestsRules('средний обед в ресторане в субботу', 'ru').skip.map((s) => s.day), [6], '"средний" is not Wednesday');
  assert.deepEqual(parseRequestsRules('مطعم مع أحد الأصدقاء', 'ar').skip, [], '"أحد" alone is "one of", not Sunday');
});

test('Hebrew and English: an amount after one food is not reused for the next, and cooking stops at "and"', () => {
  const he = parseMeal('יוגורט 200 גרם עם גרנולה');
  assert.equal(item(he, 'yogurt_plain').grams, 200);
  assert.equal(item(he, 'granola').quantity, 'assumed');
  assert.equal(item(parseMeal('yogurt (150g) with berries'), 'blueberries').quantity, 'assumed');
  assert.equal(item(parseMeal('fried oat milk, grilled green beans and chicken breast'), 'chicken').cooking, null,
    '"grilled" belongs to the green beans');
  assert.equal(item(parseMeal('rice and grilled chicken'), 'chicken').cooking, 'grilled');
});

test('the research library is searchable offline in every language', async () => {
  const { localCandidates } = await import('../shared/researchAgent.js');
  for (const topic of ['fibres et microbiote intestinal', 'fibra y estreñimiento', 'клетчатка и микробиом кишечника', 'الألياف وصحة الأمعاء']) {
    assert.ok(localCandidates(topic).some((c) => /fib(er|re)/i.test(c.title)), topic);
  }
  for (const topic of ['sel et tension artérielle', 'الملح وضغط الدم', 'соль и давление']) {
    assert.ok(localCandidates(topic).some((c) => /salt|sodium/i.test(c.title)), topic);
  }
  assert.deepEqual(localCandidates('через пять минут'), [], '"минут" does not contain the word for chickpeas');
});
