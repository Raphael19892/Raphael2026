// The explanation read aloud in the voice Claude gives the page. The button stays hidden where there is none.
import {$, $$, toast} from './core.js';

const SAY = [[/רמ״א/g, 'רמא'], [/ה׳/g, 'השם'], [/ט״ו/g, 'טו'], [/ט״ז/g, 'טז'], [/[״"]/g, '']];
let voice = null, lines = [], on = null;

function mark(e) {
  on?.classList.remove('saying');
  const r = on?.getBoundingClientRect(), near = !r || (r.bottom > 0 && r.top < innerHeight);
  on = e;
  if (!e) return;
  e.classList.add('saying');
  if (near) e.scrollIntoView({block: 'nearest'}); // a reader who has scrolled away is left alone
}
function label(busy) {
  const b = $('#hear');
  if (!b) return;
  $('span', b).textContent = busy ? 'לעצור' : 'להקשיב';
  b.setAttribute('aria-pressed', busy);
}

export const hush = () => { if (voice?.active()) voice.stop().catch(() => {}); };
export async function listen(el) {
  const b = $('#hear', el);
  if (!b || !window.claude?.use) return;
  if (!voice) {
    const v = await window.claude.use('tts').catch(() => null);
    if (!v) return;
    if (!voice) {
      voice = v;
      voice.onState(({state}) => { label(state !== 'idle'); if (state === 'idle') mark(null); });
      voice.onLine(({id}) => mark(lines[id]));
    }
  }
  if (!b.isConnected) return;
  b.hidden = false;
  b.onclick = async () => {
    if (voice.active()) { hush(); return; }
    lines = $$('[data-say]', el).filter(e => !e.closest('.fold:not([open])'));
    const text = e => SAY.reduce((s, [a, c]) => s.replace(a, c), e.dataset.say || e.textContent);
    try {
      await voice.speak(lines.map((e, i) => ({text: text(e), id: String(i), gapBeforeMs: 250})), {language: 'he'});
    } catch (e) {
      if (['not_granted', 'unavailable'].includes(e.code)) b.hidden = true;
      else if (e.code === 'rate_limited') toast('הקראנו הרבה בזמן קצר. נסו שוב בעוד כמה דקות.');
      else if (e.code !== 'stopped') toast('ההקראה לא הצליחה. נסו שוב.');
    }
  };
}
