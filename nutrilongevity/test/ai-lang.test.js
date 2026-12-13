// AI answers follow the user's language: the system prompt rule, the context line, localized refusals,
// and offline questions in Arabic, Russian, French and Spanish reaching the right rule-based answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEM_PROMPT, buildContext, refusalText, expandKeywords, fallbackAnswer, mealParsePrompt } from '../shared/assistant.js';
import { requestsPrompt } from '../shared/menuBuilder.js';
import { LANG_CODES, normLang } from '../shared/langs.js';

test('system prompt tells the model to answer in the language of the latest message', () => {
  assert.match(SYSTEM_PROMPT, /Reply in the language of the user's latest message/);
  assert.match(SYSTEM_PROMPT, /app language given in the user context/);
});

test('context and prompts name the app language in English', () => {
  assert.match(buildContext({ lang: 'ar' }), /^Language: Arabic$/m);
  assert.match(buildContext({ lang: 'ru' }), /^Language: Russian$/m);
  assert.match(buildContext({}), /^Language: English$/m);
  assert.match(mealParsePrompt('borscht', 'ru'), /questions[^\n]*Russian/);
  assert.match(mealParsePrompt('paella', 'es'), /mealName[^\n]*Spanish/);
  assert.match(requestsPrompt('pas de poisson', 'fr'), /notes[^\n]*French/);
});

test('every language has its own refusal text; unknown codes fall back to English', () => {
  const seen = new Set();
  for (const l of LANG_CODES) {
    const s = refusalText(l);
    assert.ok(s && s.length > 20, l);
    seen.add(s);
  }
  assert.equal(seen.size, LANG_CODES.length, 'refusals are distinct per language');
  assert.equal(refusalText('xx'), refusalText('en'));
  assert.equal(refusalText(undefined), refusalText('en'));
  assert.match(refusalText('ar'), /[؀-ۿ]/);
  assert.match(refusalText('ru'), /[А-Яа-яЁё]/);
});

test('normLang keeps known codes and maps the rest to the fallback', () => {
  assert.equal(normLang('fr-CA'), 'fr');
  assert.equal(normLang('AR'), 'ar');
  assert.equal(normLang('de'), 'en');
  assert.equal(normLang('de', 'he'), 'he');
  assert.equal(normLang(undefined), 'en');
});

// Each question must reach the offline answer of its topic (answers are in English for these languages).
const OFFLINE = [
  ['ar', 'ما هي الأطعمة الغنية بالألياف؟', /fibre/i],
  ['ru', 'Какие продукты богаты клетчаткой?', /fibre/i],
  ['fr', 'Quels aliments sont riches en fibres ?', /fibre/i],
  ['es', '¿Qué alimentos tienen más fibra?', /fibre/i],
  ['ar', 'كيف أتحكم في سكر الدم بعد الأكل؟', /glucose/i],
  ['ru', 'Как снизить скачки глюкозы?', /glucose/i],
  ['fr', 'Comment éviter les pics de glycémie ?', /glucose/i],
  ['es', '¿Cómo controlar la glucosa después de comer?', /glucose/i],
  ['ar', 'ماذا آكل بعد التمرين؟', /exercise/i],
  ['ru', 'Что съесть после тренировки?', /exercise/i],
  ['fr', 'Que manger après le sport ?', /exercise/i],
  ['es', '¿Qué como después del ejercicio?', /exercise/i],
  ['ar', 'كيف أزيد تنوع النباتات؟', /plant diversity/i],
  ['ru', 'Как увеличить разнообразие растений?', /plant diversity/i],
  ['fr', 'Comment augmenter la diversité végétale ?', /plant diversity/i],
  ['es', '¿Cómo aumentar la diversidad de plantas?', /plant diversity/i],
  ['ar', 'كيف أحسن الفطور؟', /breakfast/i],
  ['ru', 'Как улучшить завтрак?', /breakfast/i],
  ['fr', 'Comment améliorer mon petit-déjeuner ?', /breakfast/i],
  ['es', '¿Cómo mejorar mi desayuno?', /breakfast/i],
];

test('offline questions in Arabic, Russian, French and Spanish reach the right topic', () => {
  for (const [l, q, want] of OFFLINE) {
    const { text } = fallbackAnswer(q);
    assert.match(text, want, `${l}: ${q}`);
    assert.doesNotMatch(text, /offline mode \(no AI key/, `${l}: ${q} fell through to the generic answer`);
  }
});

test('keyword expansion only adds known English keywords and leaves Hebrew and English alone', () => {
  assert.equal(expandKeywords('what has the most fibre?'), 'what has the most fibre?');
  assert.equal(expandKeywords('מה עם סיבים?'), 'מה עם סיבים?');
  assert.match(expandKeywords('Какие продукты богаты клетчаткой?'), / fiber$/);
  assert.doesNotMatch(expandKeywords('Можно есть яблоко целиком?'), /improve/, 'целиком (whole) is not цель (goal)');
  assert.match(expandKeywords('Как достичь цели по белку?'), /improve target/);
  assert.equal(expandKeywords(''), '');
  assert.equal(expandKeywords(null), '');
});

test('Hebrew offline answers stay in Hebrew', () => {
  const { text } = fallbackAnswer('איזה מזונות עשירים בסיבים?');
  assert.match(text, /סיבים/);
});
