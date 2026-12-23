// Questions about the siman, answered by Claude from the texts of the siman itself. Hidden where the page may not ask.
import {$, POSKIM, SIDES, esc, heb, hebG, info, rec} from './core.js';

const IDEAS = ['להסביר את הסימן במילים פשוטות', 'מה ההבדל למעשה בין ספרדים לאשכנזים?', 'לתת דוגמה מהחיים לכל סעיף'];
let refused = false; // the reader said no; Claude asks again only after the page is reloaded
const plain = s => s.replace(/\{\d+\}/g, '');

async function sources(n, r, b, q) {
  const cut = (t, max) => t.length > max ? t.slice(0, max) + ' […]' : t;
  const text = r.s.map((s, i) => `סעיף ${heb(i + 1)}: ` + s.map(([k, t]) => (k === 1 ? 'הרמ״א: ' : '') + plain(t)).join(' ')).join('\n');
  // the notes on the seif that is asked about come first
  const words = (q.match(/[א-ת]{3,}/g) || []).map(w => w.replace(/^[והבלמשכ](?=[א-ת]{3})/, ''));
  const pick = async (book, max) => {
    const x = await rec(book, n).catch(() => null);
    if (!x) return '';
    const list = [...x.c.map(([s, h, t, no], i) => `סעיף ${heb(s)}, אות ${heb(no || i + 1)}: ${h} – ${t}`), ...(x.p || []).map(t => 'הקדמה: ' + t), ...(x.x || []).map(([h, t]) => `משנת סופרים${h && ', ' + h}: ${t}`)].map((l, i) => ({i, l: cut(l, 7000)}));
    const score = c => words.filter(w => c.l.includes(w)).length;
    let len = 0;
    return list.map(c => [score(c), c]).sort((a, c) => c[0] - a[0] || a[1].i - c[1].i).filter(([, c]) => len + c.l.length < max && (len += c.l.length)).map(([, c]) => c).sort((a, c) => a.i - c.i).map(c => c.l).join('\n');
  };
  const [mb, kh] = await Promise.all([pick('mb', 22000), pick('kh', 22000)]);
  return `שולחן ערוך אורח חיים סימן ${heb(n)}, ${info(n).title}\n${cut(text, 40000)}\n\nמשנה ברורה (פוסק אשכנזי):\n${mb}\n\nכף החיים (פוסק ספרדי):\n${kh}${b?.q ? `\n\nמה פוסקים הפוסקים בכל הלכה, בתמצית של האתר:\n${b.q.map(brief).join('\n')}` : ''}${b?.c ? `\n\nהיכן חזון איש דן בסימן, לפי המפתח של ספרו (נושאים בלבד, בלי הפסק שלו):\n${b.c.map(([s, t]) => `סימן ${heb(s)} בספר חזון איש: ${t}`).join('\n')}` : ''}`;
}

// One halacha of the siman in lines: each posek with his side, and the differences among them.
const brief = ([s, t, rows, ...d]) => `סעיף ${heb(s)}, ${t}:\n` + rows.map(([w, x]) => `- ${POSKIM[w][0]} (${SIDES[POSKIM[w][1]]}): ${x}\n`).join('') + d.map((x, i) => x && `- ההבדל בין ${Object.values(SIDES)[i]}: ${x === '=' ? 'אין' : x}\n`).join('');

export async function ask(el, n, r, b) {
  const sample = await window.claude?.use?.('sample').catch(() => null);
  if (!sample || refused || !el.isConnected) return;
  el.innerHTML = `<h2>לשאול את קלוד על הסימן</h2><p class="soft">התשובה נכתבת מתוך השולחן ערוך, המשנה ברורה${b?.q ? ', כף החיים ופוסקי זמננו' : ' וכף החיים'} שעל הסימן הזה, ואינה פסק הלכה.</p>
<div class="ideas">${IDEAS.map(t => `<button class="btn">${t}</button>`).join('')}</div>
<form><label for="q">שאלה על סימן ${hebG(n)}</label><textarea id="q" rows="2" maxlength="600"></textarea><button class="btn main">לשאול</button></form><div class="answer" aria-live="polite"></div>`;
  const f = $('form', el), q = $('#q', el), out = $('.answer', el), go = $('form .btn', el);
  // a question half written is kept if the page reloads
  const KEY = 'shulchan-ask-' + n, keep = t => { try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch {} };
  try { q.value = sessionStorage.getItem(KEY) || ''; } catch {}
  q.oninput = () => keep(q.value);
  let stop = null;
  const run = async text => {
    if (!text.trim()) { q.focus(); return; }
    stop?.abort();
    keep('');
    const my = stop = new AbortController();
    go.textContent = 'לשאול שוב';
    out.innerHTML = `<h3>${esc(text)}</h3><p>קורא את הסימן…</p>`;
    const p = $('p', out);
    try {
      const src = await sources(n, r, b, text);
      const a = await sample(`אתה עוזר ללומד הלכה. ענה בעברית פשוטה וקצרה על השאלה, רק מתוך המקורות שלפניך. ליד כל טענה כתוב בסוגריים את המקור: סעיף, משנה ברורה / כף החיים עם האות, או שם הפוסק מזמננו. הפרד בין פוסקי ספרד (המחבר, בן איש חי, כף החיים, ילקוט יוסף) לפוסקי אשכנז (הרמ״א, משנה ברורה, ערוך השולחן, חזון איש, אגרות משה) כשיש ביניהם הבדל, ואמור גם במה חלוקים פוסקים מאותו צד. אם התשובה לא נמצאת במקורות, אמור זאת. אל תפסוק למעשה. כתוב טקסט רגיל, בלי סימני עיצוב.\n\nהשאלה: ${text}\n\nהמקורות:\n${src}`,
        {signal: my.signal, cache: false, onText: ({text: t}) => { if (my === stop) p.textContent = t; }});
      if (my === stop) p.textContent = a.text;
    } catch (e) {
      if (my !== stop || e.name === 'AbortError') return;
      if (e.code === 'not_granted') { refused = true; el.innerHTML = '<p class="soft" role="status">בלי רשות להשתמש בקלוד אין כאן תשובות. אפשר לתת אותה אחרי טעינה מחדש של הדף.</p>'; return; }
      p.textContent = e.code === 'rate_limited' ? 'נשאלו הרבה שאלות בזמן קצר. נסו שוב בעוד כמה דקות.' : 'לא התקבלה תשובה. נסו לשאול שוב.';
    }
  };
  f.onsubmit = e => { e.preventDefault(); run(q.value); };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(q.value); } };
  $('.ideas', el).onclick = e => { if (e.target.matches('.btn')) run(e.target.textContent); };
}
