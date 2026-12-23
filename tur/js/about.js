// Where the texts come from, and what was made for this site.
import {esc, getJ} from './core.js';

export async function about(el) {
  const books = await getJ('data/books.json');
  el.innerHTML = `<article class="wrap1 plain"><h1>על האתר והמקורות</h1>
<p class="lead">השולחן ערוך של רבי יוסף קארו והמפה של הרמ״א הם שני ספרים שנדפסו כאחד. כאן הם שוב נפרדים לעין: דברי המחבר על השולחן, והגהות הרמ״א פרוסות מעליו.</p>
<h2>הספרים</h2><ul class="links">${books.map(b => `<li><div><b><i class="side" data-side="${b.side}"></i>${esc(b.name)}</b><span>${esc(b.by)}<small>${esc(b.from)}. ${esc(b.licence)}.</small></span></div></li>`).join('')}
<li><div><b>טור, בית יוסף, בית חדש, דרכי משה</b><span>רבי יעקב בן אשר, רבי יוסף קארו, רבי יואל סירקיש, הרמ״א<small>ויקיטקסט. CC BY-SA 4.0.</small></span></div></li></ul>
<p>הטקסטים לקוחים מהייצוא הפתוח של <a href="https://www.sefaria.org.il">ספריא</a> ומ<a href="https://he.wikisource.org">ויקיטקסט</a>. חלקם הומרו בסריקה ועלולות להיות בהם טעויות.</p>
<h2>מה נעשה כאן</h2>
<p>הביאור לכל סימן, רשימת ההבדלים והשאלות נכתבו בידי בינה מלאכותית (Claude) מתוך לשון השולחן ערוך והרמ״א. הם עזר ללימוד, עלולה ליפול בהם טעות, והם אינם פסק הלכה. למעשה שואלים רב.</p>
<p>״ספרדים״ ו״אשכנזים״ כאן הם פסק המחבר ופסק הרמ״א. לא כל קהילה נוהגת בכל דבר כאחד מהם, ופוסקי הדורות האחרונים הכריעו לפעמים אחרת.</p>
<p>העימוד בצורת הדף נעשה מחדש ואינו צילום של דפוס.</p>
<h2>ילקוט יוסף וחזון איש</h2>
<p>שני הספרים מוגנים בזכויות, ולכן הטקסט שלהם אינו מובא כאן.</p></article>`;
}
