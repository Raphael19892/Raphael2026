// Weekly portions for the Ben Ish Chai of the week: node luach.mjs > ../data/luach.json (needs @hebcal/core)
// il / gl: one number per Shabbat from `from` on, in Israel and abroad. 0-53 a portion, +100 joined with the next, -1 a festival.
import {HDate, getSedra} from '@hebcal/core';
const HE = 'בראשית נח לך_לך וירא חיי_שרה תולדות ויצא וישלח וישב מקץ ויגש ויחי שמות וארא בא בשלח יתרו משפטים תרומה תצוה כי_תשא ויקהל פקודי ויקרא צו שמיני תזריע מצורע אחרי_מות קדושים אמור בהר בחוקותי במדבר נשא בהעלותך שלח_לך קרח חקת בלק פנחס מטות מסעי דברים ואתחנן עקב ראה שופטים כי_תצא כי_תבוא נצבים וילך האזינו וזאת_הברכה'.split(' ').map(s => s.replace('_', ' '));
const out = {from: '2026-09-12', names: HE, il: [], gl: []};
for (let i = 0, d = new Date(2026, 8, 12); i < 1040; i++, d.setDate(d.getDate() + 7)) {
  const h = new HDate(new Date(d));
  for (const [k, il] of [['il', true], ['gl', false]]) {
    const r = getSedra(h.getFullYear(), il).lookup(h);
    out[k].push(r.chag ? -1 : [].concat(r.num)[0] - 1 + (r.parsha.length > 1 ? 100 : 0));
  }
}
console.log(JSON.stringify(out));
