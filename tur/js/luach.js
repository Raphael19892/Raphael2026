// The Hebrew date, the simanim that belong to the season, and the weekly portion.
import {getJ, hebG} from './core.js';

const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', {day: 'numeric', month: 'long'});
export function hebDate(d = new Date()) {
  const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value]));
  return {d: +p.day, m: p.month};
}
export const hebText = (d = new Date()) => new Intl.DateTimeFormat('he-u-ca-hebrew', {day: 'numeric', month: 'long'}).formatToParts(d).map(x => x.type === 'day' ? hebG(+x.value) : x.value).join('');

// a month and a year: סיוון תשפ״ח
export const hebYear = d => new Intl.DateTimeFormat('he-u-ca-hebrew', {month: 'long'}).format(d) + ' ' + hebG(+new Intl.DateTimeFormat('en-u-ca-hebrew', {year: 'numeric'}).format(d).match(/\d+/)[0] - 5000);

// [month, from day, to day, first siman, last siman, what for]
const SEASON = [
  ['Tishri', 1, 2, 582, 601, 'ראש השנה'], ['Tishri', 3, 10, 602, 624, 'עשרת ימי תשובה ויום הכיפורים'], ['Tishri', 11, 14, 625, 658, 'בניית הסוכה וארבעת המינים'],
  ['Tishri', 15, 23, 639, 669, 'סוכות ושמחת תורה'], ['Heshvan', 1, 30, 114, 117, 'הזכרת גשמים ושאלתם'], ['Kislev', 1, 24, 670, 676, 'הכנה לחנוכה'],
  ['Kislev', 25, 30, 670, 684, 'חנוכה'], ['Tevet', 1, 10, 549, 550, 'צום עשרה בטבת'], ['Shevat', 1, 15, 202, 208, 'ברכות הפירות לט״ו בשבט'],
  ['Adar I', 1, 30, 697, 697, 'פורים קטן'], ['Adar', 1, 13, 685, 690, 'ארבע פרשיות ומגילה'], ['Adar', 14, 15, 690, 696, 'פורים'], ['Adar', 16, 30, 429, 442, 'שלושים יום לפני הפסח'],
  ['Adar II', 1, 13, 685, 690, 'ארבע פרשיות ומגילה'], ['Adar II', 14, 15, 690, 696, 'פורים'], ['Adar II', 16, 30, 429, 442, 'שלושים יום לפני הפסח'],
  ['Nisan', 1, 13, 431, 460, 'בדיקת חמץ, הגעלה ומצות'], ['Nisan', 14, 21, 471, 491, 'ליל הסדר והפסח'], ['Nisan', 22, 30, 489, 493, 'ספירת העומר'], ['Iyar', 1, 30, 489, 493, 'ספירת העומר'],
  ['Sivan', 1, 7, 494, 494, 'שבועות'], ['Tamuz', 10, 30, 549, 551, 'שבעה עשר בתמוז ובין המצרים'], ['Av', 1, 10, 551, 559, 'תשעת הימים ותשעה באב'], ['Elul', 1, 29, 581, 581, 'חודש אלול'],
];
const MONTH = {Tishrei: 'Tishri', Cheshvan: 'Heshvan', Marheshvan: 'Heshvan', Shvat: 'Shevat', Tammuz: 'Tamuz', Teveth: 'Tevet', Iyyar: 'Iyar'};
// Without a festival near, the end of the week brings the laws of the eve of Shabbat.
export function season(day = new Date()) {
  // Hanukkah ends on the second or the third of Tevet, by the length of Kislev: seven days after the 25th.
  const back = day => { const {d, m} = hebDate(day); return {d, name: MONTH[m] || m}; }, week = back(new Date(day - 7 * 864e5));
  const {d, name} = back(day).name === 'Tevet' && week.name === 'Kislev' && week.d <= 25 ? {d: 25, name: 'Kislev'} : back(day);
  const x = SEASON.find(([k, a, b]) => k === name && d >= a && d <= b);
  return x ? {a: x[3], b: x[4], what: x[5]} : day.getDay() > 2 ? {a: 249, b: 263, what: 'ערב שבת והדלקת נרות'} : null;
}

// Units of Ben Ish Chai for this week's portion, in the Land of Israel or abroad.
export async function portion(day = new Date()) {
  const [L, bi] = await Promise.all([getJ('data/luach.json'), getJ('data/bi/index.json')]);
  const start = Date.parse(L.from + 'T12:00'), i = Math.ceil((new Date(day).setHours(12, 0, 0, 0) - start) / 6048e5 - .02);
  const names = v => v < 0 || v === undefined ? [] : v > 99 ? [L.names[v - 100], L.names[v - 99]] : [L.names[v]];
  const il = names(L.il[i]), gl = names(L.gl[i]), home = /Jerusalem|Tel_Aviv|Israel/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
  const p = home || il.join() === gl.join() ? il : gl;
  if (!p.length) return null;
  const units = bi.map((x, u) => ({...x, u})).filter(x => p.some(n => x.p === n || x.p.split(' ').join(' ').includes(n) && /תזריע|אחרי|בהר/.test(x.p)));
  return units.length ? {name: p.join('־'), units} : null;
}
