// Food recognition accuracy on everyday Hebrew and English phrases. A wrong match is worse than none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findFoods, parseMeal } from '../shared/mealParser.js';
import { CORPUS } from './fixtures/food-corpus.js';

test('food corpus: no wrong matches, and at least 95% of phrases recognised exactly', () => {
  const wrong = []; let right = 0; let scored = 0;
  for (const [phrase, exp] of CORPUS) {
    if (exp === '*') continue; scored++;
    const got = findFoods(phrase);
    if (exp === null ? got.length === 0 : got.length === 1 && got[0] === exp) right++;
    else if (got.length) wrong.push(`${phrase} → ${got.join('+')} (expected ${exp ?? 'none'})`);
  }
  assert.deepEqual(wrong, []);
  assert.ok(right / scored >= 0.95, `${right}/${scored}`);
});

test('unrecognised foods are reported, never silently dropped or borrowed quantities', () => {
  assert.deepEqual(parseMeal('בירה וצ׳יפס').unrecognized, ['בירה']);
  assert.ok(parseMeal('2 פרוסות לחם עם גבינה לבנה ועגבנייה').unrecognized.includes('גבינה לבנה'));
  assert.ok(parseMeal('שניצל עם פירה').unrecognized.includes('שניצל'));
  const toast = parseMeal('a glass of grape juice and toast');
  assert.ok(toast.unrecognized.includes('grape juice'));
  assert.ok(toast.items.find((i) => i.foodId === 'white_bread').grams < 60, 'the glass belongs to the juice, not the toast');
  assert.deepEqual(parseMeal('אני בדיאט').items, [], '"diet" is not a diet cola');
});

test('cooking words stay with their own food (Hebrew after the noun, English before it)', () => {
  const he = parseMeal('עוף צלוי עם אורז, וסלט').items;
  assert.equal(he.find((i) => i.foodId === 'chicken').cooking, 'grilled');
  assert.equal(he.find((i) => i.foodId === 'white_rice').cooking, null);
  assert.ok(he.some((i) => i.foodId === 'cucumber'), 'salad with the "ו" prefix is recognised');
  assert.equal(parseMeal('2 ביצים קשות, פרוסת לחם מלא').items.find((i) => i.foodId === 'ww_bread').cooking, null);
  assert.equal(parseMeal('fried eggs and toast').items.find((i) => i.foodId === 'white_bread').cooking, null);
});

test('plant drinks in coffee are a splash, like milk', () => {
  for (const t of ['קפה עם חלב סויה', 'coffee with oat milk', 'קפה עם חלב שקדים']) {
    const it = parseMeal(t).items.find((i) => ['soy_milk', 'oat_drink', 'almond_milk'].includes(i.foodId));
    assert.equal(it.grams, 50, t);
  }
});
