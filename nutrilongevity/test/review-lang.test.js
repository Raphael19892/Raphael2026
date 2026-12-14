// Regressions found by code review of the six-language work: words matched inside other words, label claims
// that deny an ingredient read as that ingredient, foods not found by their translated names, and Russian
// singular forms counted as plurals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRequestsRules } from '../shared/menuBuilder.js';
import { analyzeIngredients, splitIngredients } from '../shared/nova.js';
import { assessNova } from '../shared/novaAssess.js';
import { searchFoods, FOOD_MAP } from '../shared/foods.js';
import { parseMeal } from '../shared/mealParser.js';
import { expandKeywords, fallbackAnswer } from '../shared/assistant.js';

test('menu requests: a request word inside another word is not a request', () => {
  for (const [t, lang] of [
    ['add raisins and walnuts', 'en'], ['ajouter des raisins secs et des noix', 'fr'], ['add a single egg', 'en'],
    ['add skipjack tuna', 'en'], ['добавь безлактозное молоко', 'ru'], ['יותר תבלינים וירקות', 'he'],
  ]) assert.deepEqual(parseRequestsRules(t, lang).remove, [], t);
  assert.ok(parseRequestsRules('add raisins and walnuts', 'en').add.includes('walnuts'));
  assert.ok(parseRequestsRules('ajouter des raisins secs et des noix', 'fr').add.includes('walnuts'));
});

test('menu requests: polite and prefixed forms still work', () => {
  for (const [t, lang] of [['ajoutez des noix', 'fr'], ['добавьте грецкие орехи', 'ru']]) assert.deepEqual(parseRequestsRules(t, lang).add, ['walnuts'], t);
  for (const [t, lang] of [['уберите рыбу', 'ru'], ['ובלי דגים', 'he'], ['وبدون سمك', 'ar'], ['skipping fish', 'en'], ['sin pescado', 'es'], ['sans poisson', 'fr']]) {
    assert.deepEqual(parseRequestsRules(t, lang).remove, ['cod'], t);
  }
});

test('a label claim that something is absent is not read as that ingredient, in six languages', () => {
  const claims = [
    'oats, no added sugar', 'oats, no preservatives', 'oats, sugar-free', 'gluten-free oats',
    'שיבולת שועל, ללא תוספת סוכר', 'שיבולת שועל, ללא חומרים משמרים', 'שיבולת שועל, ללא צבעי מאכל',
    "flocons d'avoine, sans sucres ajoutés", "flocons d'avoine, sans conservateurs", "flocons d'avoine, sans colorants ni conservateurs",
    "flocons d'avoine, sans colorants, ni conservateurs",
    'avena, sin azúcar añadido', 'avena, sin azúcares añadidos', 'avena, sin conservantes', 'avena, sin colorantes',
    'овсяные хлопья, без сахара', 'овсяные хлопья, без добавления сахара', 'овсяные хлопья, без консервантов', 'овсяные хлопья, без красителей',
    'شوفان، بدون سكر مضاف', 'شوفان، خالي من السكر', 'شوفان، بدون مواد حافظة', 'شوفان، بدون ألوان صناعية',
  ];
  for (const s of claims) {
    const a = analyzeIngredients(s);
    assert.deepEqual(a.addedSugars, [], s);
    assert.deepEqual(a.preservatives, [], s);
    assert.equal(a.nova, 1, s);
    assert.equal(assessNova(s).group, 1, s);
  }
});

test('the claim is cut from its part; ingredients and look-alike words stay', () => {
  assert.deepEqual(splitIngredients('chocolat sans sucre, farine'), ['chocolat', 'farine']);
  assert.deepEqual(splitIngredients('gluten-free oat flour, water'), ['oat flour', 'water']);
  assert.deepEqual(splitIngredients('non-hydrogenated palm oil, salt'), ['non-hydrogenated palm oil', 'salt']);
  assert.deepEqual(splitIngredients('nori, raisins secs, безе, free range eggs'), ['nori', 'raisins secs', 'безе', 'free range eggs']);
  assert.deepEqual(analyzeIngredients('avena, azúcar').addedSugars, ['azúcar']);
  assert.equal(assessNova('oats, sugar').group, 3);
});

test('foods are found by their name in every app language, ignoring accents', () => {
  const ids = (q) => searchFoods(q).map((f) => f.id);
  for (const [q, id] of [
    ['avoine', 'oats'], ['lentejas', 'lentils'], ['lentilles', 'lentils'], ['شوفان', 'oats'], ['овсяные', 'oats'],
    ["flocons d'avoine", 'oats'], ['epinards', 'spinach'], ['oats', 'oats'], ['שיבולת', 'oats'],
  ]) assert.ok(ids(q).includes(id), `${q} → ${id}`);
  const beet = FOOD_MAP.beetroot.name.ru;
  if (/ё/.test(beet)) assert.ok(ids(beet.replace(/ё/g, 'е').toLowerCase().split(' ')[0]).includes('beetroot'), 'е finds ё');
});

test('Russian: a singular genitive after a quantity word or preposition is not a plural', () => {
  // Only small countable foods are doubled for a plural (carrot 61 g, dates 24 g, mandarin 74 g each).
  const grams = (t, id) => parseMeal(t, 'ru').items.find((i) => i.foodId === id)?.grams;
  const single = grams('морковь', 'carrot');
  assert.equal(grams('немного моркови', 'carrot'), single);
  assert.equal(grams('салат из моркови', 'carrot'), single);
  assert.equal(grams('немного тёртой моркови', 'carrot'), single);
  assert.equal(grams('немного свеклы', 'beetroot'), grams('свекла', 'beetroot'));
  // Real plurals still count as two when no amount is given.
  assert.equal(grams('мандарины', 'mandarin'), 2 * FOOD_MAP.mandarin.unit[1]);
  assert.equal(grams('финики', 'dates'), 2 * FOOD_MAP.dates.unit[1]);
  assert.equal(grams('салат из фиников', 'dates'), 2 * FOOD_MAP.dates.unit[1]);
});

test('offline assistant keywords match whole words only', () => {
  const has = (q, kw) => expandKeywords(q).split(' ').join(' ').includes(` ${kw}`) || expandKeywords(q) === kw;
  for (const [q, kw] of [['transport', 'exercise'], ['passport', 'exercise'], ['هل هذا صحيح؟', 'healthy'], ['que mangent les végétariens ?', 'plant diversity'], ['du saint-nectaire', 'healthy']]) {
    assert.ok(!has(q, kw), `${q} must not add ${kw}`);
  }
  for (const [q, kw] of [
    ['le sport', 'exercise'], ['sports drinks', 'exercise'], ['التمارين', 'exercise'], ['هل الأكل الصحي مهم؟', 'healthy'], ['ما فوائد الألياف', 'fiber'],
    ['combien de végétaux différents par semaine ?', 'plant diversity'], ['¿son malos los ultraprocesados?', 'processed'], ['les aliments ultratransformés', 'processed'],
    ['ультрапереработанные продукты', 'processed'], ['est-ce sain ?', 'healthy'], ['клетчатка', 'fiber'],
  ]) assert.ok(has(q, kw), `${q} → ${kw}`);
  assert.notEqual(fallbackAnswer('transport', '', { lang: 'en' }).text ?? JSON.stringify(fallbackAnswer('transport', '', { lang: 'en' })),
    fallbackAnswer('exercise', '', { lang: 'en' }).text ?? JSON.stringify(fallbackAnswer('exercise', '', { lang: 'en' })));
});
