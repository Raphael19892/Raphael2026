// A date here is a plain 'YYYY-MM-DD': a day on the calendar, with no hour and no time zone.
const DAY = 864e5, two = n => String(n).padStart(2, '0'), cut = s => [+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)];
export const num = s => Date.UTC(...cut(s)) / DAY;
export const iso = n => new Date(n * DAY).toISOString().slice(0, 10);
export const real = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(num(s)) === s;
export const today = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const between = (a, b) => num(b) - num(a);
export const plusDays = (s, n) => iso(num(s) + n);
// 31 January and a month is 28 February, not 3 March
export const plusMonths = (s, n) => { const [y, m, d] = cut(s), last = new Date(Date.UTC(y, m + n + 1, 0)).getUTCDate(); return iso(Date.UTC(y, m + n, Math.min(d, last)) / DAY); };
export const monthEnd = (y, m) => iso(Date.UTC(y, m, 0) / DAY);
const whole = (a, b) => { const [y, m, d] = cut(a), [Y, M, D] = cut(b); return (Y - y) * 12 + M - m - (D < d ? 1 : 0); };

export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const WEEK = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
// "3 במרץ", and the year only when it is not obvious which one
export const short = (s, now) => { const [y, m, d] = cut(s), far = Math.abs(between(now, s)) > 180 || (y !== cut(now)[0] && between(now, s) < 0); return `${d} ב${MONTHS[m]}${far ? ` ${y}` : ''}`; };
export const long = s => { const [y, m, d] = cut(s); return `${WEEK[new Date(num(s) * DAY).getUTCDay()]}, ${d} ב${MONTHS[m]} ${y}`; };

// How much time lies between two days, as [number or word, unit]: never more than there really is
const DAYS = n => n === 1 ? ['יום', ''] : n === 2 ? ['יומיים', ''] : [n, n > 10 ? 'יום' : 'ימים'];
export function span(a, b) {
  const d = between(a, b), m = whole(a, b), y = Math.floor(m / 12); if (d <= 60 || m < 2) return DAYS(d);
  if (m < 12) return m === 2 ? ['חודשיים', ''] : [m, 'חודשים'];
  const more = m % 12; if (y < 3) return [['שנה', 'שנתיים'][y - 1], ['', 'וחודש', 'וחודשיים'][more] ?? (more === 6 ? 'וחצי' : `ו־${more} חודשים`)]; return [y, y > 10 ? 'שנה' : 'שנים'];
}
const say = ([n, unit]) => unit ? `${n} ${unit}` : String(n);
// The two lines at the end of a strip
export function mark(now, end) {
  const d = between(now, end); if (d < 0) return ['עבר', d === -1 ? 'אתמול' : `לפני ${say(span(end, now))}`];
  return d === 0 ? ['היום', 'היום האחרון'] : d === 1 ? ['מחר', 'היום האחרון'] : span(now, end);
}
// The same in a sentence, with no gender: "נשארו 12 יום"
export function remain(now, end) {
  const d = between(now, end); if (d < -1) return `עברו ${say(span(end, now))}`; if (d === -1) return 'היום האחרון היה אתמול';
  if (d === 0) return 'היום הוא היום האחרון'; if (d === 1) return 'מחר הוא היום האחרון';
  const s = span(now, end), one = /^שנה/.test(s[0]); return `${one ? 'נשארה' : 'נשארו'} ${say(s)}`;
}
