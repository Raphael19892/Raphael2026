// Study summaries of the evidence library in every app language: complete, faithful to the English
// numbers, honest about association, and used by the offline research agent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REFERENCES, REF_MAP, refText, hasRefText } from '../shared/evidence.js';
import { STUDY_TEXT, STUDY_FIELDS } from '../shared/i18n/evidence.js';
import { localCandidates, rulePick, ruleVerify, ruleWrite } from '../shared/researchAgent.js';

const LANGS = ['he', 'ar', 'ru', 'fr', 'es'];
const IDS = REFERENCES.map((r) => r.id);

// Numbers as written in each language: thousands commas in English, Hebrew and Arabic; a space between
// groups of three and a decimal comma in French, Spanish and Russian.
const SPACE_GROUPS = new Set(['fr', 'es', 'ru']);
function numbers(text, l) {
  let s = String(text);
  if (SPACE_GROUPS.has(l)) s = s.replace(/(\d)[   ](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d)/g, '$1.');
  else s = s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  return [...new Set(s.match(/\d+(?:\.\d+)?/g) || [])].sort();
}

// The words each language uses for "associated with".
const ASSOC = {
  he: /קשור|קשר|נקשר/,
  ar: /ارتبط|يرتبط|ارتباط|مرتبط/,
  ru: /ассоци|связан/,
  fr: /associ/i,
  es: /asoci/i,
};

test('every library study has all four texts in every language, and no stray ids', () => {
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(STUDY_TEXT[l]).sort(), [...IDS].sort(), `${l}: ids differ from the library`);
    for (const id of IDS) {
      const row = STUDY_TEXT[l][id];
      assert.equal(row.length, STUDY_FIELDS.length, `${l}.${id}`);
      row.forEach((s, i) => assert.ok(typeof s === 'string' && s.trim().length > 0, `${l}.${id}.${STUDY_FIELDS[i]} is empty`));
    }
  }
});

test('translations keep every number of the English text', () => {
  const bad = [];
  for (const l of LANGS) {
    for (const r of REFERENCES) {
      STUDY_FIELDS.forEach((f, i) => {
        const en = numbers(r[f], 'en'); const tr = numbers(STUDY_TEXT[l][r.id][i], l);
        if (en.join() !== tr.join()) bad.push(`${l}.${r.id}.${f}: en [${en}] vs [${tr}]`);
      });
    }
  }
  assert.deepEqual(bad, []);
});

test('where the English says "associated", the translation says so too', () => {
  const bad = [];
  for (const l of LANGS) {
    for (const r of REFERENCES) {
      STUDY_FIELDS.forEach((f, i) => {
        if (/associat/i.test(r[f]) && !ASSOC[l].test(STUDY_TEXT[l][r.id][i])) bad.push(`${l}.${r.id}.${f}`);
      });
    }
  }
  assert.deepEqual(bad, []);
});

test('refText gives the translation, and falls back to English', () => {
  const r = REFERENCES[0];
  assert.equal(refText(r, 'findings', 'he'), STUDY_TEXT.he[r.id][1]);
  assert.equal(refText(r, 'limitations', 'ru'), STUDY_TEXT.ru[r.id][3]);
  assert.equal(refText(r, 'findings', 'en'), r.findings);
  assert.equal(refText(r, 'findings', 'de'), r.findings, 'unknown language');
  assert.equal(refText(r, 'findings'), r.findings, 'no language');
  assert.equal(refText(r, 'title', 'he'), r.title, 'titles stay as published');
  assert.equal(refText({ id: 'not_in_library', findings: 'x' }, 'findings', 'fr'), 'x');
  assert.ok(hasRefText(r, 'en') && hasRefText(r, 'ar'));
  assert.ok(!hasRefText(r, 'de'));
});

// The offline path, as the server and the artifact run it: search the library, verify, write.
function offlineRun(topic, lang) {
  const candidates = localCandidates(topic);
  const byId = Object.fromEntries(candidates.map((c) => [c.id, c]));
  const studies = rulePick(candidates, lang).map((p) => { const { curated, ...c } = byId[p.id]; return { ...c, ...p }; });
  const withText = studies.map((s) => ({ ...s, linkOpened: false, sourceText: s.findings || '' }));
  const v = ruleVerify(withText, lang);
  const ok = new Set(v.rows.filter((x) => x.verdict === 'approved').map((x) => x.id));
  const approved = studies.filter((s) => ok.has(s.id)).map((s) => ({ ...s, ...v.rows.find((x) => x.id === s.id) }));
  return { studies, approved, write: ruleWrite(topic, approved, v, {}, lang) };
}

test('offline research agent: shows Hebrew findings, still checks the English claim against the source', () => {
  const { studies, approved, write } = offlineRun('סיבים תזונתיים', 'he');
  assert.ok(studies.length >= 3, 'library has fibre studies');
  for (const s of studies) {
    assert.equal(s.claim, REF_MAP[s.id].findings, 'the claim checked by the verifier stays the English source text');
    assert.equal(s.claimLang, 'en');
    assert.equal(s.claimLocal, STUDY_TEXT.he[s.id][1]);
  }
  assert.ok(approved.length >= 3, 'library studies are still approved');
  assert.ok(write.summary.every((line) => /[֐-׿]/.test(line)), 'every summary line is in Hebrew');
  assert.ok(write.summary.some((line) => line.includes(STUDY_TEXT.he[approved[0].id][1])));
  assert.ok(!write.englishQuotes, 'nothing is quoted in English');
});

test('offline research agent in English is unchanged', () => {
  const { studies, write } = offlineRun('dietary fiber', 'en');
  assert.ok(studies.length >= 3);
  assert.ok(studies.every((s) => !('claimLocal' in s)));
  assert.ok(write.summary.some((line) => line.startsWith(REF_MAP[studies[0].id].findings) || studies.some((s) => line.startsWith(s.claim))));
  assert.ok(!write.englishQuotes);
});

test('a PubMed finding has no translation: the summary says it is quoted in English', () => {
  const pubmed = [1, 2, 3].map((i) => ({ id: `pm${i}`, title: `Trial ${i}`, year: 2024, types: ['Randomized Controlled Trial'], abstract: `CONCLUSIONS: Fibre intake improved bowel function in trial ${i}.`, source: 'pubmed' }));
  const picked = rulePick(pubmed, 'fr');
  assert.ok(picked.every((p) => p.claimLang === 'en' && !p.claimLocal));
  const write = ruleWrite('fibres', picked.map((p) => ({ ...p, verdict: 'approved' })), {}, {}, 'fr');
  assert.equal(write.englishQuotes, true);
  assert.ok(!ruleWrite('fiber', picked, {}, {}, 'en').englishQuotes, 'no note for English readers');
});
