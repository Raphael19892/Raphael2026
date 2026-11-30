import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyMenu, menuRulesFor, swapMeal, prepPlan } from '../shared/menuBuilder.js';
import { computeTargets } from '../shared/engine.js';
import { FOOD_MAP } from '../shared/foods.js';

const profile = { age: 40, sex: 'female', heightCm: 165, weightKg: 65, activity: 'light', diet: 'omnivore', allergies: [], conditions: [], mealsPerDay: 4, kosher: true };
const tg = (() => { const t = computeTargets(profile); return t.targets || t; })();
const week = () => buildWeeklyMenu({ rules: menuRulesFor(profile, tg), profile, kcalTarget: tg.kcal, seed: 11, startDate: '2026-12-06' });

test('swap a meal with its alternative, swap it back; the original week is not changed', () => {
  const r = week();
  const before = JSON.stringify(r);
  const main = r.days[2].meals[1].templateId; const alt = r.days[2].meals[1].alternative.templateId;
  const s = swapMeal(r, 2, 1);
  assert.equal(s.days[2].meals[1].templateId, alt);
  assert.equal(s.days[2].meals[1].alternative.templateId, main);
  assert.equal(JSON.stringify(r), before, 'swapMeal does not mutate its input');
  assert.equal(swapMeal(s, 2, 1).days[2].meals[1].templateId, main);
});

test('after swaps the checks and shopping list are recalculated and still hold', () => {
  let r = week();
  for (let d = 0; d < 7; d++) r = swapMeal(r, d, d % 4);
  const ok = (k) => r.qa.find((q) => q.key === k).ok;
  assert.ok(ok('noForbidden') && ok('kosher') && ok('shoppingUsed'));
  const shopIds = new Set(Object.values(r.shopping).flat().map((e) => e.foodId));
  for (const d of r.days) for (const m of d.meals) for (const i of m.items) assert.ok(shopIds.has(i.foodId), `${i.foodId} is on the shopping list`);
  for (const d of r.days) assert.equal(d.fiberOk, d.fiber >= r.rules.fiberMin && d.fiber <= r.rules.fiberMax);
  assert.equal(r.plan.days.length, 7);
});

test('prep plan: two sessions (food keeps 3–4 days), amounts match the menu, dry weight for legumes and grains', () => {
  const r = week();
  const plan = prepPlan(r);
  assert.ok(plan.length >= 1 && plan.length <= 2);
  assert.ok(plan[0].dates.length <= 4 && (plan[1]?.dates.length ?? 0) <= 3);
  for (const s of plan) {
    for (const it of s.items) {
      const dayIdx = s.dates.map((dt) => r.days.findIndex((d) => d.date === dt));
      const used = dayIdx.flatMap((i) => r.days[i].meals.flatMap((m) => m.items)).filter((x) => x.foodId === it.foodId).reduce((a, x) => a + x.grams, 0);
      assert.ok(Math.abs(used - it.cookedGrams) <= 5, `${it.foodId}: ${used} vs ${it.cookedGrams}`);
      if (it.dryGrams != null) assert.ok(it.dryGrams < it.cookedGrams, `${it.foodId} dry < cooked`);
      assert.ok(FOOD_MAP[it.foodId]);
    }
  }
});

test('fish: about twice a week, never twice on the same day', () => {
  const FISH = new Set(['salmon', 'sardines', 'tuna', 'cod']);
  const p = { ...profile, kosher: false };
  for (let seed = 1; seed <= 12; seed++) {
    const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed });
    const perDay = r.days.map((d) => d.meals.filter((m) => (m.items || []).some((i) => FISH.has(i.foodId))).length);
    assert.ok(perDay.every((n) => n <= 1), `seed ${seed}: ${perDay.join('')}`);
    const total = perDay.reduce((a, b) => a + b, 0);
    assert.ok(total >= 2 && total <= 3, `seed ${seed}: ${total}`);
  }
});

test('swap then swap back restores the day exactly (portions included), for every meal', () => {
  const strip = (d) => d.meals.map((m) => [m.templateId, m.items.map((i) => `${i.foodId}:${i.grams}`).join(',')]);
  for (const seed of [1, 7, 21]) {
    const r = buildWeeklyMenu({ rules: menuRulesFor(profile, tg), profile, kcalTarget: tg.kcal, seed });
    for (let d = 0; d < 7; d++) for (let m = 0; m < 4; m++) {
      const back = swapMeal(swapMeal(r, d, m), d, m);
      assert.deepEqual(strip(back.days[d]), strip(r.days[d]), `seed ${seed} day ${d} meal ${m}`);
    }
  }
});

test('a swapped day keeps its energy: same top-up as the builder', () => {
  let low = 0; let total = 0;
  for (const seed of [2, 5, 9]) {
    const r = buildWeeklyMenu({ rules: menuRulesFor(profile, tg), profile, kcalTarget: tg.kcal, seed });
    for (let d = 0; d < 7; d++) for (let m = 0; m < 4; m++) {
      total++;
      if (r.days[d].kcal >= tg.kcal * 0.9 && swapMeal(r, d, m).days[d].kcal < tg.kcal * 0.9) low++;
    }
  }
  assert.equal(low, 0, `${low}/${total} swaps dropped a day below 90% of its energy`);
});

test('quality checks include fish spread when the week has fish', () => {
  const p = { ...profile, kosher: false };
  const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed: 3 });
  const q = r.qa.find((x) => x.key === 'fishSpread');
  assert.ok(q && q.ok);
  const veg = { ...p, diet: 'vegetarian' };
  assert.ok(!buildWeeklyMenu({ rules: menuRulesFor(veg, tg), profile: veg, kcalTarget: tg.kcal, seed: 3 }).qa.some((x) => x.key === 'fishSpread'));
});
