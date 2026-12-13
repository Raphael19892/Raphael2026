// The weekly menu builder must work for the general population, not only for one person's rules:
// defaults come from the profile (diet, allergies, conditions, kosher, energy-based fibre target).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyMenu, menuRulesFor, DEFAULT_MENU_RULES } from '../shared/menuBuilder.js';
import { computeTargets, conditionFoodRules } from '../shared/engine.js';
import { FOOD_MAP, foodIsAllowed } from '../shared/foods.js';
import { validateProfile } from '../server/index.js';

const base = { age: 40, sex: 'female', heightCm: 165, weightKg: 65, activity: 'light', diet: 'omnivore', allergies: [], conditions: [], mealsPerDay: 4 };
const PEOPLE = {
  'woman 30': { age: 30 }, 'man 45 active': { sex: 'male', age: 45, heightCm: 180, weightKg: 85, activity: 'active' },
  'woman 75': { age: 75, weightKg: 58, activity: 'sedentary' }, 'man 70': { sex: 'male', age: 70, weightKg: 78 },
  vegetarian: { diet: 'vegetarian' }, vegan: { diet: 'vegan' }, pescatarian: { diet: 'pescatarian' },
  'tree-nut allergy': { allergies: ['tree_nuts'] }, 'peanut + sesame': { allergies: ['peanut', 'sesame'] }, 'milk allergy': { allergies: ['milk'] },
  'egg allergy': { allergies: ['egg'] }, coeliac: { conditions: ['celiac'] }, pregnancy: { conditions: ['pregnancy'] },
  'vegan, soy allergy': { diet: 'vegan', allergies: ['soy'] }, 'small woman': { weightKg: 50, heightCm: 152, age: 60, activity: 'sedentary' },
  'tall active man': { sex: 'male', age: 25, heightCm: 190, weightKg: 95, activity: 'very_active' }, kosher: { kosher: true },
};
const targetsOf = (p) => { const t = computeTargets(p); return t.targets || t; };
const forbiddenFor = (p) => (id) => {
  const f = FOOD_MAP[id];
  const ex = conditionFoodRules(p.conditions).exclude;
  return !foodIsAllowed(f, p) || ex.has(id) || (p.conditions.includes('celiac') && f.allergens.some((a) => a.replace('*', '') === 'gluten'));
};

test('default rules come from the profile, not from one person\'s preferences', () => {
  const p = { ...base }; const tg = targetsOf(p);
  const r = menuRulesFor(p, tg);
  assert.deepEqual(r.exclude, []);
  assert.equal(r.kosher, false);
  assert.deepEqual(r.favorites, []);
  assert.equal(r.fiberMin, Math.round(tg.fiber));
  assert.ok(r.fiberMax > r.fiberMin);
  assert.equal(menuRulesFor({ ...p, kosher: true }, tg).kosher, true);
  // Rules the user saved are used as they are.
  const saved = { ...DEFAULT_MENU_RULES, exclude: ['fish', 'leafy'], kosher: true, fiberMin: 30, fiberMax: 45 };
  const fromSaved = menuRulesFor({ ...p, menuRules: saved }, tg);
  for (const k of ['exclude', 'fiberMin', 'fiberMax', 'kosher', 'favorites', 'daily']) assert.deepEqual(fromSaved[k], saved[k], k);
  // A daily "handful of nuts" is not required from someone who cannot eat nuts or seeds.
  assert.ok(!menuRulesFor({ ...p, allergies: ['tree_nuts', 'peanut', 'sesame'] }, tg).daily.includes('nuts'));
});

test('no one is served a food their diet, allergies or medical conditions exclude (main meal or alternative)', () => {
  for (const [name, o] of Object.entries(PEOPLE)) {
    const p = { ...base, ...o }; const tg = targetsOf(p); const bad = forbiddenFor(p);
    for (let seed = 1; seed <= 6; seed++) {
      const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed });
      for (const d of r.days) for (const m of d.meals) for (const i of [...(m.items || []), ...(m.alternative?.items || [])]) assert.ok(!bad(i.foodId), `${name}: ${i.foodId}`);
      if (p.kosher) assert.ok(r.qa.find((q) => q.key === 'kosher').ok, name);
    }
  }
});

test('menus pass the quality checks for nearly every kind of person', () => {
  let ok = 0; let total = 0; const weak = [];
  for (const [name, o] of Object.entries(PEOPLE)) {
    const p = { ...base, ...o }; const tg = targetsOf(p); let mine = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed });
      for (const d of r.days) assert.equal(d.meals.filter((m) => !m.skipped && m.items?.length).length, 4, `${name}: every day has 4 meals`);
      if (r.qa.every((q) => q.ok)) mine++;
    }
    ok += mine; total += 8; if (mine < 6) weak.push(`${name} ${mine}/8`);
  }
  assert.ok(ok / total >= 0.9, `only ${ok}/${total} menus passed`);
  assert.deepEqual(weak, [], 'every group passes at least 6 of 8 menus');
});

test('Mediterranean defaults include fish twice a week for people who eat fish, never for those who do not', () => {
  const fishIds = new Set(['salmon', 'sardines', 'tuna', 'cod']);
  for (const diet of ['omnivore', 'pescatarian', 'vegetarian']) {
    const p = { ...base, diet }; const tg = targetsOf(p);
    const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed: 4 });
    const fishMeals = r.days.flatMap((d) => d.meals).filter((m) => (m.items || []).some((i) => fishIds.has(i.foodId))).length;
    if (diet === 'vegetarian') assert.equal(fishMeals, 0); else assert.ok(fishMeals >= 2, `${diet}: ${fishMeals} fish meals`);
  }
});

test('profile: menu rules are stored only when the user saved them; kosher is an explicit choice', () => {
  const p = validateProfile({ ...base });
  assert.equal(p.menuRules, null);
  assert.equal(p.kosher, false);
  const k = validateProfile({ ...base, kosher: true, menuRules: { exclude: ['fish'], fiberMin: 30, fiberMax: 45, daily: ['legume'] } });
  assert.equal(k.kosher, true);
  assert.equal(k.menuRules.kosher, false, 'kosher inside saved rules defaults to off unless set');
  assert.deepEqual(k.menuRules.exclude, ['fish']);
});

test('foods a condition flags for caution are not put into generated menus', () => {
  // Canned light tuna is a FDA/EPA "best choice" in pregnancy, so it may appear (fish stays at twice a week);
  // unpasteurised-cheese risk (feta) is left out. Warfarin: leafy greens are left out to keep vitamin K steady day to day.
  const cases = { pregnancy: ['feta'], warfarin: ['spinach', 'kale', 'arugula', 'parsley'], gout: ['sardines'] };
  for (const [cond, ids] of Object.entries(cases)) {
    const p = { ...base, conditions: [cond] }; const tg = targetsOf(p);
    for (let seed = 1; seed <= 6; seed++) {
      const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed });
      for (const d of r.days) for (const m of d.meals) for (const i of [...(m.items || []), ...(m.alternative?.items || [])]) assert.ok(!ids.includes(i.foodId), `${cond}: ${i.foodId}`);
    }
  }
});

test('saved rules still follow later profile choices; fibre range never inverts; cooking time is respected', () => {
  const saved = { ...DEFAULT_MENU_RULES, kosher: false, daily: ['legume', 'nuts'] };
  const r = menuRulesFor({ ...base, kosher: true, allergies: ['tree_nuts'], menuRules: saved }, targetsOf(base));
  assert.equal(r.kosher, true); assert.ok(!r.daily.includes('nuts'));
  const big = menuRulesFor(base, { fiber: 80, kcal: 5600 });
  assert.ok(big.fiberMax > big.fiberMin, `${big.fiberMin}-${big.fiberMax}`);
  const quick = { ...base, cookingTime: 15 }; const tg = targetsOf(quick);
  const menu = buildWeeklyMenu({ rules: menuRulesFor(quick, tg), profile: quick, kcalTarget: tg.kcal, seed: 3 });
  for (const d of menu.days) for (const m of d.meals) assert.ok(m.minutes <= 15, `${m.templateId} ${m.minutes} min`);
});

test('pregnancy: canned light tuna is allowed (FDA/EPA best choice) and fish stays at about twice a week', () => {
  const p = { ...base, conditions: ['pregnancy'] }; const tg = targetsOf(p);
  let tunaWeeks = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const r = buildWeeklyMenu({ rules: menuRulesFor(p, tg), profile: p, kcalTarget: tg.kcal, seed });
    if (r.days.some((d) => d.meals.some((m) => (m.items || []).some((i) => i.foodId === 'tuna')))) tunaWeeks++;
    assert.ok(r.qa.find((q) => q.key === 'fishSpread')?.ok !== false);
    assert.ok(r.notes.some((n) => /mercury/.test(n.en)), 'the menu explains the fish choice');
  }
  assert.ok(tunaWeeks > 0, 'light tuna is not excluded');
});
