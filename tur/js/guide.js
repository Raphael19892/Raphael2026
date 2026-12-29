// How to use the site: a seif to try on the spot, what each button does, and links that open everything in its place.
import {$, S, copyDiff, esc, halacha, icon, info, hebG, rec} from './core.js';
import {cloth, seif} from './siman.js';
import {where} from './mine.js';

const N = 31, AT = 2; // tefillin on Chol HaMoed: one line of the Mechaber, and a gloss of the Rema against it
const row = (to, name, what) => `<li><a href="#${to}"><b>${name}</b><span>${what}</span></a></li>`;
const sign = (mark, name, what) => `<li><div><i class="sign" aria-hidden="true">${mark}</i><b>${name}</b><span>${what}</span></div></li>`;

export async function guide(el) {
  const [r, b] = await Promise.all([rec('sa', N), rec('biur', N).catch(() => null)]);
  if (!el.isConnected) return;
  const i = b?.q?.findIndex(h => h[0] === AT) ?? -1, last = S.last || 1;
  const words = r.s[AT - 1].map(([k, t]) => [k, t.replace(/\{\d+\}/g, '')]);
  el.innerHTML = `<article class="wrap1 plain guide"><h1>מדריך לאתר</h1>
<p class="lead">השולחן ערוך הוא השולחן, והגהות הרמ״א הן המפה שפרוסה עליו. כל האתר בנוי על זה: כחול הוא צד הספרדים, אדום הוא צד האשכנזים.</p>
<h2>מנסים כאן</h2>
<p>זה סעיף אחד: תפילין בחול המועד. לחצו על הכפתור, והגהת הרמ״א תתקפל או תיפרס.</p>
<div class="over"><button class="btn" id="lift" aria-pressed="false">להרים את המפה</button></div><div class="seifim" id="text">${seif(words, AT, N, {})}</div>
${i < 0 ? '' : `<p>ומה פוסקים בזה למעשה? פתחו את השורה, ותראו את פוסקי ספרד מול פוסקי אשכנז:</p><div class="try">${halacha(b.q[i], N, i + 1, true, false)}</div>`}
<h2>המנהג שלכם</h2>
<p>הכפתור שבפינה למעלה קובע מה ייפתח קודם: המחבר עם כף החיים, או הרמ״א עם המשנה ברורה. שם משנים גם את גודל האותיות.</p>
<div class="acts"><button class="btn" id="mine">לבחור מנהג וגודל אותיות</button></div>
<h2>מה יש בכל סימן</h2>
<p>לפי הסדר, מלמעלה למטה:</p>
<ol><li><b>ביאור הסימן.</b> תקציר והלכות עיקריות במילים פשוטות.</li>
<li><b>פוסקי זמננו.</b> הלכה אחר הלכה: מה פוסק כל אחד, ובמה הם חלוקים. ליד כל פסק קישור למקום שבו הוא כתוב.</li>
<li><b>לשון השולחן ערוך,</b> סעיף אחר סעיף. ״מפרשים לסעיף״ פותח את משנה ברורה, כף החיים והאחרים. גם האותיות הקטנות שבתוך הטקסט הן כפתורים, וכל אחת פותחת את ההערה שלה.</li>
<li><b>שאלות ושיעורים.</b> אפשר לשאול את קלוד על הסימן. בחלק מהסימנים יש גם שיעורים ביוטיוב.</li></ol>
<p>מעל הביאור אפשר לעבור לטור ובית יוסף, או לצורת הדף של ספר מודפס.</p>
<ul class="links">${row(last, 'סימן ' + hebG(last), S.last ? 'להמשיך מהמקום האחרון' : esc(info(last).title))}${row(N + '-tur', 'טור', 'הטור עם בית יוסף ובית חדש, סימן ל״א')}${row(N + '-daf', 'צורת הדף', 'הטקסט באמצע והמפרשים סביבו, סימן ל״א')}</ul>
<h2>איך מוצאים הלכה</h2>
<p>יודעים את הסימן? בתוך כל סימן, לחצו על מספר הסימן שלמעלה וכתבו מספר, אותיות או מילה מן הכותרת. לא יודעים? חפשו במילים של היום. למשל:</p>
<ul class="links">${row('find-מיקרוגל', 'מיקרוגל', 'חיפוש של מילה אחת בכל הספרים')}${row('find-נר חנוכה', 'נר חנוכה', 'כמה מילים יחד. אחר כך בוחרים באיזה ספר')}</ul>
<h2>ספרדים מול אשכנזים</h2>
<ul class="links">${row('diffs', 'הבדלים', 'איפה הרמ״א חולק על המחבר, לפי נושא')}${row('diffs-now', 'פוסקי זמננו', 'כל ההלכות ברשימה אחת. אפשר לבחור פוסק, נושא או מילה')}${row('diffs-who', 'מי הם', 'מי כל פוסק ואיך הוא פוסק')}${row('diffs-map', 'מפה', 'כמה מכל סימן כתב הרמ״א, ומה כבר למדתם')}${row('diffs-quiz', 'חידון', 'שני פסקים על אותה שאלה. מי מהם של המחבר?')}</ul>
<h2>הכפתורים הקטנים</h2>
<ul class="links signs">${sign(icon('mark'), 'סימנייה', 'הסימן יחכה לכם בדף הבית')}${sign(icon('note'), 'הערה', 'לכתוב לעצמכם משהו על הסימן')}${sign(icon('share'), 'העתקה', 'סעיף או הלכה, עם המקור, מוכנים לשליחה')}${sign(icon('done'), 'למדתי', 'בסוף כל סימן. דף הבית סופר כמה למדתם ומתי תסיימו')}${sign(icon('ear'), 'להקשיב', 'הקראה של הביאור. מופיע רק כשיש קול במכשיר')}</ul>
<p>הסימניות, ההערות והסימנים שלמדתם נשמרים ${where()}. אף אחד אחר לא רואה אותם.</p>
<h2>לפני שסומכים על זה</h2>
<p>הביאורים והתמציות נכתבו בידי בינה מלאכותית ועלולות להיות בהם טעויות. הם עזר ללימוד ולא פסק הלכה, ולמעשה שואלים רב. בחשש לסכנת חיים מתקשרים מיד לעזרה, גם בשבת.</p>
<div class="acts"><a class="btn main" href="#${last}">ללמוד את סימן ${hebG(last)}</a><a class="btn" href="#about">על האתר והמקורות</a></div></article>`;
  cloth(el, 0);
  $('#mine', el).onclick = () => $('#who').click();
  el.onclick = e => { const c = e.target.closest('.try .cp'); if (c) copyDiff(c); };
}
