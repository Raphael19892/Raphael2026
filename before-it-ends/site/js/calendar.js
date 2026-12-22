// The page sends no reminders, so it hands them to a calendar that does: a ready event for Google, or one file with every date.
import { plusDays, between, long } from './dates.js';
import { kind, called } from './kinds.js';
import { look, steps } from './plan.js';
const flat = s => s.replaceAll('-', '');
const body = (it, now) => [`בתוקף עד ${long(it.e)}.`, ...steps(it, now).map((s, i) => `${i ? '' : '\n'}${i + 1}. ${s.text}`), kind(it).link ? `\n${kind(it).link[0]}: ${kind(it).link[1]}` : ''].filter(Boolean).join('\n');
// The day to be reminded on: when it is time to begin, or tomorrow if that has passed, but never after the last day
export const nudge = (it, now) => { const { start } = look(it, now); if (between(now, start) > 0) return start; const soon = plusDays(now, 1); return between(soon, it.e) >= 0 ? soon : now; };
export function google(it, now) { const on = nudge(it, now); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: `לטפל: ${called(it)}`, dates: `${flat(on)}/${flat(plusDays(on, 1))}`, details: body(it, now) }); }

const esc = s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
// A line of the file holds at most 75 bytes; a longer one goes on in the next line after a space
function fold(line) { const out = []; let now = '', size = 0; for (const c of line) { const b = new TextEncoder().encode(c).length; if (size + b > (out.length ? 74 : 75)) { out.push(now); now = ''; size = 0; } now += c; size += b; } out.push(now); return out.join('\r\n '); }
export function ics(items, now, stamp = new Date()) {
  const at = stamp.toISOString().replace(/[-:]|\.\d+/g, ''), event = (uid, on, what, text) => ['BEGIN:VEVENT', `UID:${uid}@before-it-ends`, `DTSTAMP:${at}`, `DTSTART;VALUE=DATE:${flat(on)}`, `DTEND;VALUE=DATE:${flat(plusDays(on, 1))}`, `SUMMARY:${esc(what)}`, `DESCRIPTION:${esc(text)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(what)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'];
  const lines = items.flatMap(it => { const on = nudge(it, now), last = between(now, it.e); return last < 0 ? [] : [...(on !== it.e ? event(`${it.id}-start`, on, `לטפל: ${called(it)}`, body(it, now)) : []), ...event(`${it.id}-end`, it.e, `היום האחרון: ${called(it)}`, body(it, now))]; });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//before-it-ends//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:לפני שנגמר', ...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
