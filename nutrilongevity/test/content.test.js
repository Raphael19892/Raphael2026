// Translated content: every food, meal, template, research text, safety message and label in every extra language.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, STATUS_LABEL } from '../shared/foods.js';
import { MENU_MEALS } from '../shared/menuBuilder.js';
import { TEMPLATES } from '../shared/templates.js';
import { FRAMEWORKS, GUT_TOPICS } from '../shared/evidence.js';
import { safetyScreen } from '../shared/engine.js';
import { INSUFFICIENT } from '../shared/novaAssess.js';
import { EXTRA_LANGS, CONTENT } from '../shared/i18n/content.js';

const ALL_CONDITIONS = ['pregnancy', 'breastfeeding', 'ckd', 'diabetes_meds', 'warfarin', 'ibs', 'celiac', 'hypertension', 'eating_disorder', 'maoi', 'heart_failure', 'gout'];
const messages = [...safetyScreen({ age: 16, sex: 'female', heightCm: 150, weightKg: 38, conditions: ALL_CONDITIONS }), ...safetyScreen({ age: 40, sex: 'male', heightCm: 170, weightKg: 130, conditions: [] })];

for (const l of EXTRA_LANGS) {
  test(`${l}: every food, meal, template, research text, safety message and label is translated`, () => {
    const miss = [];
    for (const f of FOODS) if (!f.name[l]) miss.push(`food ${f.id}`);
    for (const m of MENU_MEALS) { if (!m.name[l]) miss.push(`menu ${m.id}`); if (!m.prep[l]) miss.push(`menu prep ${m.id}`); }
    for (const t of TEMPLATES) { if (!t.name[l]) miss.push(`tpl ${t.id}`); if (t.prep && !t.prep[l]) miss.push(`tpl prep ${t.id}`); }
    for (const f of FRAMEWORKS) for (const k of ['name', 'summary', 'evidence']) if (!f[k][l]) miss.push(`framework ${f.id}.${k}`);
    for (const g of GUT_TOPICS) for (const k of ['title', 'mechanism']) if (!g[k][l]) miss.push(`gut ${g.id}.${k}`);
    for (const s of messages) if (!s[l]) miss.push(`safety ${s.code}`);
    for (const [k, v] of Object.entries(STATUS_LABEL)) if (!v[l]) miss.push(`status ${k}`);
    if (!INSUFFICIENT[l]) miss.push('insufficient');
    for (const screen of ['analyze', 'agent']) if (!(CONTENT[l].examples?.[screen]?.length >= 4)) miss.push(`examples ${screen}`);
    assert.deepEqual(miss, []);
    // No translation for an id that does not exist (typos would silently do nothing).
    const ids = { food: new Set(FOODS.map((f) => f.id)), menu: new Set(MENU_MEALS.map((m) => m.id)), tpl: new Set(TEMPLATES.map((t) => t.id)),
      framework: new Set(FRAMEWORKS.map((f) => f.id)), gut: new Set(GUT_TOPICS.map((g) => g.id)), safety: new Set(messages.map((m) => m.code)), status: new Set(Object.keys(STATUS_LABEL)) };
    const stray = Object.entries(ids).flatMap(([sec, set]) => Object.keys(CONTENT[l][sec] || {}).filter((id) => !set.has(id)).map((id) => `${sec} ${id}`));
    assert.deepEqual(stray, []);
  });
}
