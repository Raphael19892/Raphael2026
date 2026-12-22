// What the wall says: which things need handling now, which can wait, and the one sentence at the top. No drawing here.
import { between, plusDays, plusMonths, short, remain } from './dates.js';
import { KINDS, kind, called, brief } from './kinds.js';
export const look = (it, now) => { const lead = it.l ?? kind(it).lead, left = between(now, it.e); return { it, lead, left, start: plusDays(it.e, -lead), hot: left <= lead, late: left < 0 }; };
export function plan(items, now) {
  const all = items.map(it => look(it, now)), by = f => (a, b) => f(a) - f(b) || called(a.it).localeCompare(called(b.it), 'he');
  return { hot: all.filter(x => x.hot).sort(by(x => x.left)), wait: all.filter(x => !x.hot).sort(by(x => x.left)), next: all.filter(x => !x.hot).sort(by(x => x.left - x.lead))[0] };
}
const many = (n, one) => n === 1 ? one : n === 2 ? 'שני דברים' : `${n} דברים`;
// The sentence, the line under it, and how much paper is left on the big roll: the days until there is something to do
export function headline({ hot, wait, next }, now) {
  const late = hot.filter(x => x.late), rest = hot.length - 1, more = rest ? ` ועוד ${rest === 1 ? 'דבר אחד מחכה' : rest === 2 ? 'שני דברים מחכים' : `${rest} דברים מחכים`}.` : '';
  if (late.length) return { say: `עבר התאריך: ${brief(late[0].it)}`, also: `${kind(late[0].it).late || `${remain(now, late[0].it.e)}.`}${more}`, left: 0, hot: true };
  if (hot.length) return { say: `${many(hot.length, 'דבר אחד')} לטפל ${hot.length === 1 ? 'בו' : 'בהם'} עכשיו`, also: `${rest ? 'הכי דחוף: ' : ''}${brief(hot[0].it)}. ${remain(now, hot[0].it.e)}.`, left: 0, hot: true };
  if (wait.length) return { say: `עד ${short(next.start, now)} אין מה לעשות`, also: `הבא בתור: ${brief(next.it)}.`, left: next.left - next.lead, hot: false };
  return { say: 'מה נגמר אצלך?', also: 'בוחרים גליל וכותבים עד מתי הוא בתוקף. הדף אומר מתי להתחיל לטפל, ומה לעשות.', left: 730, hot: false, empty: true };
}
// {0} is the last day, {-60} sixty days before it, {-6m} six months before it
export const fill = (text, it, now) => text.replace(/\{(-?\d+)(m?)\}/g, (_, n, m) => short(m ? plusMonths(it.e, +n) : plusDays(it.e, +n), now));
// Every step of an item with the key its tick is saved under: the known ones, then a line of the note for a thing of one's own
export const steps = (it, now) => [...Object.entries(kind(it).steps).map(([key, text]) => ({ key, text: fill(text, it, now) })), ...(kind(it) === KINDS.other ? (it.t || '').split('\n').map(s => s.trim()).filter(Boolean).map((text, i) => ({ key: `u${i}`, text })) : [])];
// The date a renewal most likely gets: a year (or ten) after the old one, or after today when the old one is long gone
export const renewed = (it, now, m = kind(it).again) => { const from = plusMonths(it.e, m); return between(now, from) > 0 ? from : plusMonths(now, m); };
