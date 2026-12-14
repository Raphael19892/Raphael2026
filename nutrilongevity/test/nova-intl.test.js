// NOVA from ingredient labels written in French, Spanish, Russian or Arabic (translated word by word into the
// English the rules know), plus the false positives fixed along the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessNova } from '../shared/novaAssess.js';
import { analyzeIngredients, splitIngredients } from '../shared/nova.js';
import { INGREDIENT_TERMS, CONFLICTS, translateIngredient } from '../shared/i18n/ingredients.js';
import { fallbackAnswer, answerLang } from '../shared/assistant.js';
import { msgIn } from '../shared/i18n/msg.js';

const LABELS = [
  // [language, label, NOVA group, confidence]
  ['fr', 'Sucre, huile de palme, noisettes 13%, cacao maigre 7,4%, lait écrémé en poudre 6,6%, lactosérum en poudre, émulsifiants: lécithines [soja], vanilline', 4, 'high'],
  ['fr', 'Farine de blé, eau, sel, levure', 3, 'high'],
  ['fr', 'Lait entier, ferments lactiques', 1, 'high'],
  ['fr', 'Riz soufflé, sucre, sel', 4, 'medium'],
  ['fr', 'Pois chiches, eau, sel', 3, 'high'],
  ['es', 'Harina de trigo, azúcar, aceite de palma, jarabe de glucosa, emulgente (lecitina de soja), gasificantes (bicarbonato sódico), sal, aroma', 4, 'high'],
  ['es', 'Aceite de oliva virgen extra', 2, 'high'],
  ['es', 'Tomate, sal', 3, 'high'],
  ['ru', 'Мука пшеничная хлебопекарная высшего сорта, вода, дрожжи хлебопекарные, соль', 3, 'high'],
  ['ru', 'Сахар, какао тертое, какао-масло, эмульгатор (лецитин соевый), ароматизатор', 4, 'high'],
  ['ru', 'Молоко нормализованное, закваска', 1, 'high'],
  ['ar', 'دقيق القمح، سكر، زيت نخيل، شراب الجلوكوز، مستحلب (ليسيثين الصويا)، منكهات طبيعية ومطابقة للطبيعة، ملح', 4, 'high'],
  ['ar', 'حمص، ماء، طحينة، عصير ليمون، ثوم، ملح', 3, 'high'],
  ['ar', 'زيت زيتون بكر ممتاز', 2, 'high'],
  ['ar', 'حليب كامل الدسم، بكتيريا اللبن', 1, 'high'],
];

test('labels in French, Spanish, Russian and Arabic get a NOVA group, with every ingredient recognised', () => {
  for (const [l, label, group, confidence] of LABELS) {
    const r = assessNova(label);
    assert.equal(r.insufficient, false, `${l}: ${label}`);
    assert.equal(r.group, group, `${l}: ${label}`);
    assert.equal(r.confidence, confidence, `${l}: ${label}`);
    assert.equal(r.counts.unknown, 0, `${l}: unknown ingredients in ${label}`);
    // The label's own words are reported, not the English reading.
    assert.equal(r.ingredients[0].text, splitIngredients(label)[0]);
  }
});

test('a label in a language the app cannot read is "cannot be determined", not a guess', () => {
  const r = assessNova('Weizenmehl, Zucker, Palmöl, Emulgator (Sojalecithin), Aroma');
  assert.equal(r.insufficient, true);
  assert.equal(r.group, null);
});

test('the older sugar/additive detector reads the four languages too', () => {
  assert.deepEqual(analyzeIngredients('Farine de blé, sucre, sirop de glucose, sel').addedSugars, ['sucre', 'sirop de glucose']);
  assert.ok(analyzeIngredients('Harina, azúcar, sal').addedSugars.includes('azúcar'));
  assert.ok(analyzeIngredients('Мука, сахар, соль').addedSugars.includes('сахар'));
  assert.ok(analyzeIngredients('دقيق، سكر، ملح').addedSugars.includes('سكر'));
  assert.deepEqual(analyzeIngredients('Farine de blé, eau, sel').addedSugars, []);
});

test('Arabic commas and semicolons separate ingredients; decimal commas do not', () => {
  assert.deepEqual(splitIngredients('سكر، دقيق القمح؛ ملح'), ['سكر', 'دقيق القمح', 'ملح']);
  assert.deepEqual(splitIngredients('cacao 7,4%, sucre'), ['cacao', 'sucre']);
  assert.deepEqual(splitIngredients('mono- and diglycerides, water'), ['mono- and diglycerides', 'water']);
});

test('the dictionary has no word with two different English readings', () => {
  assert.deepEqual(CONFLICTS, []);
});

test('every English reading is understood by the NOVA rules (except words that only qualify another)', () => {
  const QUALIFIERS = new Set(['isolate', 'protein', 'concentrated', 'vegetable', 'modified', 'whey']);
  const unknown = new Set();
  for (const list of Object.values(INGREDIENT_TERMS)) {
    for (const [, en] of list) {
      if (en && !QUALIFIERS.has(en) && assessNova(`${en}, water`).ingredients[0].cls === 'unknown') unknown.add(en);
    }
  }
  assert.deepEqual([...unknown], []);
});

test('qualifying words combine into the right ingredient', () => {
  assert.equal(translateIngredient('amidon de maïs modifié'), 'modified starch');
  assert.equal(translateIngredient('protéines de soja texturées'), 'plant protein');
  assert.equal(translateIngredient('jus de pomme concentré'), 'juice concentrate');
  assert.equal(translateIngredient('بروتين الصويا المعزول'), 'protein isolate');
  assert.equal(translateIngredient('сухая молочная сыворотка'), 'whey powder');
  assert.equal(translateIngredient('Мука пшеничная хлебопекарная высшего сорта'), 'wheat flour');
});

test('false positives fixed: "non-hydrogenated", an "Ingredients:" heading, foods whose group depends on the product', () => {
  for (const label of ['non-hydrogenated vegetable fat, wheat flour, salt', 'שמן צמחי לא מוקשה, קמח, מלח',
    'Graisse végétale non hydrogénée, farine de blé, sel', 'grasa vegetal no hidrogenada, harina de trigo, sal']) {
    const r = assessNova(label);
    assert.equal(r.group, 3, label);
    assert.ok(!r.indicators.some((x) => x.label.includes('hydrogenation')), label);
  }
  assert.equal(assessNova('partially hydrogenated soybean oil, sugar, flour').group, 4, 'real hydrogenation still counts');
  const headed = assessNova('Ingredients: sugar, wheat flour, palm oil');
  assert.equal(headed.ingredients[0].cls, 'culinary');
  assert.equal(assessNova('רכיבים: סוכר, קמח חיטה, שמן דקלים').ingredients[0].cls, 'culinary');
  // Whey (and bread, cookies, chips…) has no single NOVA group, so it is not counted as a whole food.
  assert.equal(assessNova('oats, whey').ingredients[1].cls, 'unknown');
});

test('reconstituted milk is not a reformed product; reformed meat still is', () => {
  for (const label of ['Молоко восстановленное', 'lait écrémé reconstitué', 'חלב משוחזר, סוכר', 'reconstituted skimmed milk, sugar']) {
    assert.ok(!assessNova(label).indicators.some((x) => x.weight === 'strong'), label);
  }
  assert.ok(assessNova('reformed chicken, water, salt').indicators.some((x) => x.weight === 'strong'));
});

test('English and Hebrew lists keep their groups', () => {
  assert.equal(assessNova('Wheat flour, water, salt, yeast').group, 3);
  assert.equal(assessNova('Carbonated water, sugar, colour (caramel E150d), phosphoric acid, natural flavourings, caffeine').group, 4);
  assert.equal(assessNova('Extra virgin olive oil').group, 2);
  assert.equal(assessNova('rolled oats').group, 1);
  assert.equal(assessNova('קמח חיטה, מים, שמרים, מלח').group, 3);
  assert.equal(assessNova('חלב, תרבית חיידקי יוגורט').group, 1);
});

test('the offline assistant judges a pasted label and answers in the language of the question', () => {
  const es = fallbackAnswer('¿Es ultraprocesado?: harina de trigo, azúcar, aceite de palma, jarabe de glucosa, emulgente', '', { lang: 'en' });
  assert.ok(es.text.includes(msgIn('es', 'as_upfYours', { nova: 4, reason: '' }).trim()), es.text);
  // A list that names sugar or fibre is still a question about processing.
  const en = fallbackAnswer('Is this ultra-processed: oats, chicory fibre, sugar', '', { lang: 'en' });
  assert.ok(en.text.startsWith(msgIn('en', 'as_upf').slice(0, 20)), en.text);
  const tip = fallbackAnswer('Is this ultra-processed?', '', { lang: 'en' });
  assert.ok(tip.text.includes(msgIn('en', 'as_upfTip')));
  const de = fallbackAnswer('Is this ultra-processed: Weizenmehl, Zucker, Palmöl', '', { lang: 'en' });
  assert.ok(de.text.includes(msgIn('en', 'nv_mostUnknown')), de.text);
});

test('the question before the colon decides the answer language, not the pasted label', () => {
  assert.equal(answerLang('Is this ultra-processed: молоко, закваска', 'en'), 'en');
  assert.equal(answerLang('האם זה מעובד: oats, sugar', 'en'), 'he');
  assert.equal(answerLang('NOVA: farine de blé, sucre, sel, levure', 'en'), 'fr', 'no clue before the colon: the whole text decides');
});
