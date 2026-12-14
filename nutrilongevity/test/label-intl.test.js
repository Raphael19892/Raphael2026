// Labels pasted without the AI, in every app language: the ingredient list is cut at the right place, the
// list header is not read as an ingredient, and the nutrition table values are found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heuristicExtract, buildRecord } from '../shared/productExtract.js';
import { assessNova } from '../shared/novaAssess.js';
import { splitIngredients, analyzeIngredients } from '../shared/nova.js';
import { hasListHeader } from '../shared/i18n/ingredients.js';

const LABELS = {
  fr: {
    text: 'Pain de mie complet\nIngrédients : farine de blé complète 52 %, eau, huile de colza, sucre, levure, sel, gluten de blé.\nPeut contenir des traces de sésame.\nValeurs nutritionnelles pour 100 g : Énergie 1050 kJ / 250 kcal ; Matières grasses 4,1 g dont acides gras saturés 0,4 g ; Glucides 41 g dont sucres 4,5 g ; Fibres alimentaires 6,2 g ; Protéines 9,8 g ; Sel 1,1 g',
    ingredients: 'farine de blé complète 52 %, eau, huile de colza, sucre, levure, sel, gluten de blé',
    values: { kcal: 250, fat: 4.1, satFat: 0.4, carbs: 41, sugars: 4.5, fiber: 6.2, protein: 9.8, salt: 1.1 },
  },
  es: {
    text: 'Ingredientes: harina de trigo integral (55%), agua, aceite de girasol, azúcar, levadura, sal.\nPuede contener trazas de sésamo.\nInformación nutricional por 100 g: Valor energético 1050 kJ / 250 kcal; Grasas 4,1 g, de las cuales saturadas 0,4 g; Hidratos de carbono 41 g, de los cuales azúcares 4,5 g; Fibra alimentaria 6,2 g; Proteínas 9,8 g; Sal 1,1 g',
    ingredients: 'harina de trigo integral (55%), agua, aceite de girasol, azúcar, levadura, sal',
    values: { kcal: 250, fat: 4.1, satFat: 0.4, carbs: 41, sugars: 4.5, fiber: 6.2, protein: 9.8, salt: 1.1 },
  },
  ru: {
    text: 'Состав: мука пшеничная хлебопекарная высшего сорта, вода, масло подсолнечное, сахар, дрожжи хлебопекарные, соль поваренная пищевая.\nПищевая ценность в 100 г: белки 7,7 г, жиры 3,0 г, в том числе насыщенные жирные кислоты 0,5 г, углеводы 50,1 г, в том числе сахара 4,0 г, пищевые волокна 2,5 г, соль 1,2 г.\nЭнергетическая ценность 1100 кДж / 260 ккал.\nХранить при температуре не выше 25 °C.',
    ingredients: 'мука пшеничная хлебопекарная высшего сорта, вода, масло подсолнечное, сахар, дрожжи хлебопекарные, соль поваренная пищевая',
    values: { kcal: 260, fat: 3, satFat: 0.5, carbs: 50.1, sugars: 4, fiber: 2.5, protein: 7.7, salt: 1.2 },
  },
  ar: {
    text: 'المكونات: دقيق القمح الكامل، ماء، زيت دوار الشمس، سكر، خميرة، ملح.\nقد يحتوي على آثار من السمسم.\nالقيمة الغذائية لكل 100 غ: الطاقة 1050 كيلوجول / 250 كيلو كالوري، الدهون 4.1 غ، الدهون المشبعة 0.4 غ، الكربوهيدرات 41 غ، السكريات 4.5 غ، الألياف الغذائية 6.2 غ، البروتين 9.8 غ، الملح 1.1 غ',
    ingredients: 'دقيق القمح الكامل، ماء، زيت دوار الشمس، سكر، خميرة، ملح',
    values: { kcal: 250, fat: 4.1, satFat: 0.4, carbs: 41, sugars: 4.5, fiber: 6.2, protein: 9.8, salt: 1.1 },
  },
  // One pasted line, as copied from a shop page: the list still ends where the next section starts.
  en: {
    text: 'Ingredients: wholemeal wheat flour, water, rapeseed oil, sugar, yeast, salt. Nutrition per 100 g: Energy 1050 kJ / 250 kcal, Fat 4.1 g, of which saturates 0.4 g, Carbohydrate 41 g, of which sugars 4.5 g, Fibre 6.2 g, Protein 9.8 g, Salt 1.1 g',
    ingredients: 'wholemeal wheat flour, water, rapeseed oil, sugar, yeast, salt',
    values: { kcal: 250, fat: 4.1, satFat: 0.4, carbs: 41, sugars: 4.5, fiber: 6.2, protein: 9.8, salt: 1.1 },
  },
};

for (const [lang, L] of Object.entries(LABELS)) {
  test(`pasted ${lang} label: the ingredient list ends at the next section and the nutrition values are read`, () => {
    const x = heuristicExtract({ text: L.text });
    assert.equal(x.ingredientsText, L.ingredients);
    assert.equal(x.basis, 'per100g');
    for (const [k, v] of Object.entries(L.values)) assert.equal(x.nutrition[k], v, `${lang} ${k}`);
    const rec = buildRecord(x, { type: 'text' }, 'heuristic');
    assert.equal(rec.nutrition.per100.sodium.prov, 'calculated', 'sodium from salt is marked as calculated');
    assert.equal(assessNova(x.ingredientsText).insufficient, false, `${lang}: NOVA can be judged from the list`);
  });
}

test('Arabic-Indic digits on an Arabic label are read as numbers', () => {
  const ind = (s) => s.replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d))).replace(/(\d|[\u0660-\u0669])\.(?=[\u0660-\u0669])/g, '$1\u066b');
  const x = heuristicExtract({ text: ind(LABELS.ar.text) });
  assert.equal(x.basis, 'per100g');
  assert.equal(x.nutrition.kcal, 250);
  assert.equal(x.nutrition.fat, 4.1);
  assert.equal(x.nutrition.salt, 1.1);
});

test('saturated fat listed first is not read as total fat', () => {
  const es = heuristicExtract({ text: 'Información nutricional por 100 g:\nGrasas saturadas 0,4 g\nGrasas 4,1 g' });
  assert.equal(es.nutrition.fat, 4.1); assert.equal(es.nutrition.satFat, 0.4);
  const ru = heuristicExtract({ text: 'Пищевая ценность в 100 г: насыщенные жиры 1,2 г, жиры 3,0 г' });
  assert.equal(ru.nutrition.fat, 3); assert.equal(ru.nutrition.satFat, 1.2);
  const ar = heuristicExtract({ text: 'القيمة الغذائية لكل 100 غ: الدهون المشبعة 0.4 غ، الدهون 4.1 غ' });
  assert.equal(ar.nutrition.fat, 4.1); assert.equal(ar.nutrition.satFat, 0.4);
});

test('the kcal value is never taken from kJ', () => {
  const x = heuristicExtract({ text: 'القيمة الغذائية لكل 100 غ: الطاقة 1050 كيلوجول' });
  assert.equal(x.nutrition.kcal ?? null, null);
  const ru = heuristicExtract({ text: 'Пищевая ценность в 100 г. Энергетическая ценность (калорийность), ккал: 260' });
  assert.equal(ru.nutrition.kcal, 260);
  const ar = heuristicExtract({ text: 'القيمة الغذائية لكل 100 غ: الطاقة (سعرة حرارية) 250' });
  assert.equal(ar.nutrition.kcal, 250);
  for (const t of ['Nutrition per 100 g: Energy (kJ/kcal) 1850/441', 'Valeurs nutritionnelles pour 100 g : Énergie (kcal/kJ) 441/1850']) assert.notEqual(heuristicExtract({ text: t }).nutrition.kcal, 1850, t);
});

test('the list header is not read as the first ingredient, in any language', () => {
  const lists = {
    en: 'Ingredients: wheat flour, water, yeast, salt',
    he: 'רכיבים: קמח חיטה, מים, שמרים, מלח',
    fr: 'Ingrédients : farine de blé, eau, levure, sel',
    es: 'Ingredientes: harina de trigo, agua, levadura, sal',
    ru: 'Состав: мука пшеничная, вода, дрожжи, соль',
    ar: 'المكونات: دقيق القمح، ماء، خميرة، ملح',
  };
  for (const [lang, text] of Object.entries(lists)) {
    const parts = splitIngredients(text);
    assert.equal(parts.length, 4, `${lang}: ${parts.join(' | ')}`);
    assert.ok(!/ingr|רכיב|состав|المكون/i.test(parts[0]), `${lang}: header left in "${parts[0]}"`);
    assert.equal(assessNova(text).ingredients[0].text, parts[0]);
    assert.equal(analyzeIngredients(text).ingredients[0], parts[0]);
  }
  // Only a header at the start is removed: an ingredient that merely contains the word stays.
  assert.equal(splitIngredients('flour, ingredients of natural origin')[1], 'ingredients of natural origin');
});

test('pasted text is recognised as a label with its list header in every language', () => {
  for (const text of ['Ingredients: oats', 'רכיבים: שיבולת שועל', 'Ingrédients : avoine', 'INGREDIENTES: avena', 'Состав: овсяные хлопья', 'المكونات: شوفان', 'المكوّنات: شوفان']) assert.ok(hasListHeader(text), text);
  for (const text of ['oats, water, salt', 'Le produit contient des ingrédients naturels', 'в составе нет сахара']) assert.ok(!hasListHeader(text), text);
});

test('added sugars are found in Hebrew lists; sweeteners, claims and look-alike words are not', () => {
  const sugars = (t) => analyzeIngredients(t).addedSugars;
  assert.deepEqual(sugars('קמח חיטה, סוכר, שמן דקלים, מלח'), ['סוכר']);
  assert.deepEqual(sugars('מים, סירופ גלוקוז, דבש, מיץ תפוחים מרוכז, סילאן'), ['סירופ גלוקוז', 'דבש', 'מיץ תפוחים מרוכז', 'סילאן']);
  assert.deepEqual(sugars('יוגורט, ממתיק (סוכרלוז), חומרי טעם וריח'), [], 'sucralose is a sweetener, not sugar');
  assert.deepEqual(sugars('חלב, תרבית, ללא תוספת סוכר'), [], 'a claim is not an ingredient');
  assert.deepEqual(sugars('מלטודקסטרין, גלוקונו דלתא לקטון, תרכיז חלבוני חלב'), [], 'not sugars');
  // The English results stay as they were.
  assert.deepEqual(sugars('wheat flour, sugar, palm oil, salt'), ['sugar']);
  assert.deepEqual(sugars('yogurt, sweetener (sucralose)'), []);
});

test('a barcode product gets "0 g added sugar" only when every ingredient was read', async () => {
  const { normalizeOff } = await import('../server/products.js');
  const off = (ingredients) => normalizeOff({ product_name: 'x', ingredients_text: ingredients, nutriments: { 'energy-kcal_100g': 100 } }, '7290000000001').per100.addedSugar;
  assert.equal(off('חלב, תרבית'), 0, 'plain yogurt: no added sugar');
  assert.equal(off('חלב, סוכר, תרבית'), null, 'Hebrew sugar is seen: the amount stays unknown');
  assert.equal(off('Milch, Zucker, Joghurtkulturen'), null, 'a German list is not read, so no sugar-free claim');
});
