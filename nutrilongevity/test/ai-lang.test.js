// AI answers follow the user's language: the system prompt rule, the context line, localized refusals,
// and offline questions in Arabic, Russian, French and Spanish reaching the right rule-based answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEM_PROMPT, buildContext, refusalText, expandKeywords, fallbackAnswer, mealParsePrompt } from '../shared/assistant.js';
import { requestsPrompt } from '../shared/menuBuilder.js';
import { LANG_CODES, normLang } from '../shared/langs.js';
import { msgIn } from '../shared/i18n/msg.js';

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

// Each question must reach the offline answer of its topic, and the answer comes back in the question's language.
const OFFLINE = [
  ['ar', 'ما هي الأطعمة الغنية بالألياف؟', 'as_fibreIntro'],
  ['ru', 'Какие продукты богаты клетчаткой?', 'as_fibreIntro'],
  ['fr', 'Quels aliments sont riches en fibres ?', 'as_fibreIntro'],
  ['es', '¿Qué alimentos tienen más fibra?', 'as_fibreIntro'],
  ['ar', 'كيف أتحكم في سكر الدم بعد الأكل؟', 'as_glucose'],
  ['ru', 'Как снизить скачки глюкозы?', 'as_glucose'],
  ['fr', 'Comment éviter les pics de glycémie ?', 'as_glucose'],
  ['es', '¿Cómo controlar la glucosa después de comer?', 'as_glucose'],
  ['ar', 'ماذا آكل بعد التمرين؟', 'as_exercise'],
  ['ru', 'Что съесть после тренировки?', 'as_exercise'],
  ['fr', 'Que manger après le sport ?', 'as_exercise'],
  ['es', '¿Qué como después del ejercicio?', 'as_exercise'],
  ['ar', 'كيف أزيد تنوع النباتات؟', 'as_plants'],
  ['ru', 'Как увеличить разнообразие растений?', 'as_plants'],
  ['fr', 'Comment augmenter la diversité végétale ?', 'as_plants'],
  ['es', '¿Cómo aumentar la diversidad de plantas?', 'as_plants'],
  ['ar', 'كيف أحسن الفطور؟', 'as_breakfast'],
  ['ru', 'Как улучшить завтрак?', 'as_breakfast'],
  ['fr', 'Comment améliorer mon petit-déjeuner ?', 'as_breakfast'],
  ['es', '¿Cómo mejorar mi desayuno?', 'as_breakfast'],
];

test('offline questions in Arabic, Russian, French and Spanish reach the right topic, in their own language', () => {
  for (const [l, q, key] of OFFLINE) {
    // The app language is English here: the question's own script or accents decide the answer language.
    const { text } = fallbackAnswer(q, '', { lang: 'en' });
    assert.ok(text.includes(msgIn(l, key)), `${l}: ${q} should reach ${key} in ${l}`);
    assert.ok(!text.includes(msgIn(l, 'as_introServer')), `${l}: ${q} fell through to the generic answer`);
  }
});

test('the answer language follows the question, and Latin-script questions follow a French or Spanish app', async () => {
  const { answerLang } = await import('../shared/assistant.js');
  assert.equal(answerLang('מה עם סיבים?', 'en'), 'he');
  assert.equal(answerLang('ما هي الألياف؟', 'en'), 'ar');
  assert.equal(answerLang('Что такое клетчатка?', 'en'), 'ru');
  assert.equal(answerLang('what about fibre?', 'en'), 'en');
  assert.equal(answerLang('fibre?', 'fr'), 'fr', 'an unaccented question follows a French app');
  assert.equal(answerLang('fibra?', 'es'), 'es');
  assert.equal(answerLang('¿fibra?', 'en'), 'es', 'Spanish punctuation is enough');
  assert.equal(answerLang('Pourquoi les fibres sont-elles importantes ? Très utile', 'en'), 'fr');
  assert.equal(answerLang('what about fibre?', 'he'), 'en', 'a Latin-script question in a Hebrew app is answered in English');
});

test('offline answers exist in all six languages and use the right script', () => {
  for (const l of LANG_CODES) {
    const { text } = fallbackAnswer('glucose', '', { lang: l });
    assert.ok(text.length > 40, l);
  }
  assert.match(fallbackAnswer('ما هي الأطعمة الغنية بالألياف؟').text, /[\u0600-\u06FF]/);
  assert.match(fallbackAnswer('Какие продукты богаты клетчаткой?').text, /[А-Яа-яЁё]/);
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
