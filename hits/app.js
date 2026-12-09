{
const LANGS = [["all", "הכל"], ["he", "עברית"], ["en", "אנגלית"]];
const TOPICS = ["הכל", "אמונה", "משפחה", "אובדן", "תקווה", "חברה", "זהות"];
const FAV_KEY = "deepHits.favs";        // ids of analyzed songs (unchanged key)
const CFAV_KEY = "deepHits.catFavs";    // catalog favorites: "lang|title|artist"
const REQ_KEY = "deepHits.requests";    // analysis requests: "title — artist"
const PAGE = 40;

const state = { tab: "new", lang: "all", topic: "הכל", genre: "הכל", decade: "הכל", q: "", shown: PAGE };
const load = k => { try { return new Set(JSON.parse(localStorage.getItem(k) || "[]")); } catch (e) { return new Set(); } };
const save = (k, set) => { try { localStorage.setItem(k, JSON.stringify([...set])); } catch (e) {} };
const favs = load(FAV_KEY), cfavs = load(CFAV_KEY), reqs = load(REQ_KEY);

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const decadeOf = y => Math.floor(y / 10) * 10;
const decadeLabel = d => d >= 2000 ? `שנות ה-${d}` : `שנות ה-${String(d).slice(2)}`;
const weeks = n => n === 1 ? "שבוע אחד" : n === 2 ? "שבועיים" : `${n} שבועות`;
const norm = s => String(s).toLowerCase().replace(/\(.*?\)/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/* ---------- catalog loading ---------- */
let CAT = null, catMeta = {}, catErr = "";
async function loadCatalog() {
  if (CAT || catErr) return;
  try {
    const [en, he] = await Promise.all(["data/catalog-en.json", "data/catalog-he.json"].map(u => fetch(u).then(r => r.json())));
    catMeta = { en, he };
    CAT = [
      ...en.rows.map(r => ({ lang: "en", title: r[0], artist: r[1], year: r[2], peak: r[3], wks: r[4], no1: r[5], genre: en.genres[r[6]], sp: r[7] })),
      ...he.rows.map(r => ({ lang: "he", title: r[0], artist: r[1], year: r[2], rank: r[3], genre: he.genres[r[4]], writers: r[5], wiki: r[6] })),
    ];
    const tkey = t => norm(t).replace(/\s+/g, "");  // "U.S.A." == "USA"
    const byTitle = new Map(SONGS.map(s => [tkey(s.title), s]));
    for (const c of CAT) {
      const s = byTitle.get(tkey(c.title));
      if (s && norm(c.artist).includes(norm(s.artist).split(" ")[0])) c.analyzed = s.id;
      c.key = `${c.lang}|${c.title}|${c.artist}`;
      c.hay = norm(`${c.title} ${c.artist}`);
    }
  } catch (e) { catErr = "לא הצלחנו לטעון את הקטלוג. נסו לרענן."; }
  render();
}

/* ---------- filters ---------- */
function chipRow(el, items, key) {
  el.innerHTML = items.map(([v, l]) =>
    `<button class="chip" data-v="${esc(v)}" aria-pressed="${state[key] === v}">${esc(l)}</button>`).join("");
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    state[key] = b.dataset.v; state.shown = PAGE; render();
  };
}
function fillSelect(sel, label, values, key, fmt = v => v) {
  sel.innerHTML = `<option value="הכל">${label}: הכל</option>` +
    values.map(v => `<option value="${esc(v)}">${esc(fmt(v))}</option>`).join("");
  if (![...sel.options].some(o => o.value === String(state[key]))) state[key] = "הכל";
  sel.value = state[key];
  sel.onchange = () => { state[key] = sel.value; state.shown = PAGE; render(); };
}

function listenLinks(title, artist, sp) {
  const q = encodeURIComponent(`${title} ${String(artist).replace(/\(.*?\)/g, "")}`);
  return { yt: `https://music.youtube.com/search?q=${q}`, sp: sp ? `https://open.spotify.com/track/${sp}` : `https://open.spotify.com/search/${q}` };
}

/* ---------- analyzed card ---------- */
function card(s) {
  const l = listenLinks(s.title, s.artist);
  const isFav = favs.has(s.id);
  const depth = s.depth
    ? `<div class="depth" aria-label="ציון עומק ${s.depth} מתוך 5"><div class="dots">${"●".repeat(s.depth)}${"○".repeat(5 - s.depth)}</div><small>עומק ${s.depth}/5</small><small>משמעות ${s.meaning} · כתיבה ${s.craft}</small></div>`
    : `<div class="depth"><span class="pending">ממתין לאימות</span></div>`;
  return `
  <article class="card" id="song-${s.id}">
    <div class="top">
      <div>
        <h2 class="title">${esc(s.title)}</h2>
        <div class="meta">${esc(s.artist)} · ${s.year}</div>
      </div>
      ${depth}
    </div>
    <div class="tags">
      <span class="tag">${s.lang === "he" ? "עברית" : "אנגלית"}</span>
      <span class="tag">${esc(s.genre)}</span>
      ${s.topics.map(t => `<span class="tag">${esc(t)}</span>`).join("")}
    </div>
    <h3>למה נחשב להיט</h3>
    <p>${esc(s.whyHit)}</p>
    ${s.pending ? `<h3>הערת אמינות</h3><p class="none">${esc(s.pending)}</p>` : `
    <h3>מה האמן/הכותב אמר</h3>
    <p class="${s.artistSaid ? "said" : "none"}">${esc(s.artistSaid || "לא מצאנו אמירה מאומתת של האמן על משמעות השיר.")}</p>
    <h3>פרשנות למשמעות</h3>
    <p class="interp">${esc(s.interpretation)}</p>
    <h3>מה מיוחד בכתיבה</h3>
    <p class="interp">${esc(s.craftNote)}</p>
    <h3>למה עומק ${s.depth}/5</h3>
    <p>${esc(s.depthWhy)}</p>`}
    <div class="actions">
      <a class="btn primary" href="${l.yt}" target="_blank" rel="noopener">▶ האזנה</a>
      <button class="btn" data-fav="${s.id}" aria-pressed="${isFav}">${isFav ? "★ במועדפים" : "☆ שמירה"}</button>
    </div>
    <a class="btn" style="margin-top:8px" href="${l.sp}" target="_blank" rel="noopener">פתיחה ב-Spotify</a>
    <details class="src">
      <summary>מקורות (${s.sources.length})</summary>
      <ul>${s.sources.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a> · ${esc(x.date)}</li>`).join("")}</ul>
    </details>
  </article>`;
}

/* ---------- catalog row ---------- */
function row(c) {
  const l = listenLinks(c.title, c.artist, c.sp);
  const fav = cfavs.has(c.key), req = reqs.has(`${c.title} — ${c.artist}`);
  const stats = c.lang === "en"
    ? `<span class="tag">שיא: מקום ${c.peak}</span><span class="tag">${weeks(c.wks)} במצעד</span>${c.no1 ? `<span class="tag">${weeks(c.no1)} במקום 1</span>` : ""}`
    : `<span class="tag">מקום ${c.rank} במצעד השנתי</span>`;
  const extra = c.lang === "he" && (c.writers || c.wiki)
    ? `<div class="a">${c.writers ? `מילים/לחן: ${esc(c.writers)}` : ""}${c.wiki ? ` · <a href="https://he.wikipedia.org/wiki/${encodeURIComponent(c.wiki.replace(/ /g, "_"))}" target="_blank" rel="noopener" style="color:var(--text)">על השיר בוויקיפדיה</a>` : ""}</div>` : "";
  const third = c.analyzed
    ? `<button class="btn badge" data-goto="${esc(c.analyzed)}">לניתוח</button>`
    : `<button class="btn" data-req="${esc(c.title)} — ${esc(c.artist)}" aria-pressed="${req}">${req ? "✓ ביקשת" : "בקש ניתוח"}</button>`;
  return `<div class="row-item">
    <div><div class="t">${esc(c.title)}</div><div class="a">${esc(c.artist)} · ${c.year}</div></div>
    ${extra}
    <div class="stats"><span class="tag">${esc(c.genre)}</span>${stats}</div>
    <div class="mini">
      <a class="btn primary" href="${esc(l.sp)}" target="_blank" rel="noopener">▶ האזנה</a>
      <button class="btn" data-cfav="${esc(c.key)}" aria-pressed="${fav}">${fav ? "★" : "☆ שמירה"}</button>
      ${third}
    </div>
  </div>`;
}

const ABOUT = `<details class="notice"><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer">איך מחושב ציון העומק?</summary><p>העומק הוא ממוצע של שני ציונים מ-1 עד 5: <b>משמעות</b> (כמה השיר אומר משהו אמיתי על החיים) ו<b>כתיבה</b> (בחירת מילים, מטאפורות, משחקי מילים, הפניות למקורות, מבנה ותפנית). הציונים וההסבר על הכתיבה הם הערכה שלנו. עובדות, כמו מקור של שורה, מסומנות במקורות.</p></details>`;

function renderCatalog() {
  $("#topicRow").previousElementSibling.hidden = $("#topicRow").hidden = true;
  if (!CAT) {
    $("#list").innerHTML = `<div class="empty">${catErr || "טוען קטלוג…"}</div>`;
    fillSelect($("#genreSel"), "ז'אנר", [], "genre"); fillSelect($("#decadeSel"), "עשור", [], "decade");
    return loadCatalog();
  }
  const langPool = CAT.filter(c => state.lang === "all" || c.lang === state.lang);
  fillSelect($("#genreSel"), "ז'אנר", [...new Set(langPool.map(c => c.genre))].sort((a, b) => a === "לא ידוע" ? 1 : b === "לא ידוע" ? -1 : a.localeCompare(b, "he")), "genre");
  fillSelect($("#decadeSel"), "עשור", [...new Set(langPool.map(c => decadeOf(c.year)))].sort().map(String), "decade", d => decadeLabel(+d));
  const q = norm(state.q);
  const items = langPool.filter(c =>
    (state.genre === "הכל" || c.genre === state.genre) &&
    (state.decade === "הכל" || decadeOf(c.year) === +state.decade) &&
    (!q || c.hay.includes(q)));
  if (q) {  // relevance: exact title, then title starts with, then the rest (stable)
    const score = c => { const t = norm(c.title); return t === q ? 0 : t.startsWith(q) ? 1 : norm(c.artist).startsWith(q) ? 2 : 3; };
    items.sort((a, b) => score(a) - score(b));
  }
  const src = `<details class="notice"><summary style="min-height:44px;display:flex;align-items:center;cursor:pointer">על הקטלוג ומקורותיו</summary>
    <p><b>אנגלית:</b> כל שיר שהגיע ל-40 הראשונים בבילבורד Hot 100, 1958 עד ${esc(catMeta.en.updated)}. מקור: ארכיון המצעד השבועי (utdata/rwd-billboard-data). ז'אנר לפי תגיות האמן בספוטיפיי (מאגר TidyTuesday, עד 2021); לשירים חדשים יותר הז'אנר "לא ידוע".</p>
    <p style="margin-top:8px"><b>עברית:</b> ${esc(catMeta.he.note)}</p>
    <p style="margin-top:8px">בקטלוג אין ניתוח משמעות. שיר עם כפתור "לניתוח" נותח לעומק; על השאר אפשר ללחוץ "בקש ניתוח".</p></details>`;
  $("#list").innerHTML = src + `<div class="count">${items.length.toLocaleString("he-IL")} שירים</div>` +
    (items.length ? items.slice(0, state.shown).map(row).join("") +
      (items.length > state.shown ? `<button class="btn more" data-more>עוד ${Math.min(PAGE, items.length - state.shown)} שירים</button>` : "")
      : `<div class="empty">לא נמצאו שירים.</div>`);
}

function renderFav() {
  const mine = SONGS.filter(s => favs.has(s.id));
  const cat = CAT ? CAT.filter(c => cfavs.has(c.key)) : [];
  if (!CAT && cfavs.size) loadCatalog();
  const reqList = [...reqs];
  const reqBox = reqList.length ? `<div class="notice"><b>בקשות ניתוח (${reqList.length})</b><p>${reqList.map(esc).join("<br>")}</p>
    <div class="actions"><button class="btn primary" data-copyreq>העתקת הרשימה</button><button class="btn" data-clearreq>ניקוי</button></div>
    <p style="margin-top:8px">שלחו את הרשימה ל-Claude, והשירים ינותחו בסבב הבא.</p></div>` : "";
  $("#list").innerHTML = reqBox + (mine.length || cat.length
    ? mine.map(card).join("") + cat.map(row).join("")
    : `<div class="empty">עדיין לא שמרת שירים. לחצו ☆ שמירה על שיר כדי להוסיף אותו.</div>`);
}

function render() {
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === state.tab));
  chipRow($("#langRow"), LANGS, "lang");
  chipRow($("#topicRow"), TOPICS.map(t => [t, t]), "topic");
  const isCat = state.tab === "cat";
  $("#q").hidden = !isCat;
  $("#topicRow").hidden = $("#topicRow").previousElementSibling.hidden = isCat || state.tab === "fav";
  $("#genreSel").hidden = state.tab === "fav";
  $("#decadeSel").hidden = state.tab === "new" || state.tab === "fav";
  $("#sub").textContent = {
    new: `להיטים מ-3 החודשים האחרונים · עודכן ${DATA_UPDATED.split("-").reverse().join(".")}`,
    classic: `${SONGS.filter(s => s.period === "classic").length} קלאסיקות עם ניתוח עומק`,
    cat: "כל הלהיטים: חיפוש לפי שיר, אמן, ז'אנר ועשור",
    fav: "השירים ששמרת (נשמר רק במכשיר הזה)",
  }[state.tab];
  if (isCat) return renderCatalog();
  if (state.tab === "fav") return renderFav();

  const pool = SONGS.filter(s => s.period === state.tab);
  fillSelect($("#genreSel"), "ז'אנר", [...new Set(pool.map(s => s.genre))].sort(), "genre");
  fillSelect($("#decadeSel"), "עשור", [...new Set(pool.map(s => decadeOf(s.year)))].sort().map(String), "decade", d => decadeLabel(+d));
  const items = pool.filter(s =>
    (state.lang === "all" || s.lang === state.lang) &&
    (state.topic === "הכל" || s.topics.includes(state.topic)) &&
    (state.genre === "הכל" || s.genre === state.genre) &&
    (state.tab === "new" || state.decade === "הכל" || decadeOf(s.year) === +state.decade));
  const notice = ABOUT + (state.tab === "new" ? `<div class="notice">מוצגים רק שירים שמצאנו להם מקור מצעד עדכני. בתחילת דצמבר מצעד בילבורד מלא בשירי חג המולד, ולכן הם לא נכללו. לחצו על "מקורות" בכל שיר כדי לבדוק.</div>` : "");
  $("#list").innerHTML = notice + (items.length ? items.map(card).join("") : `<div class="empty">אין שירים שמתאימים לסינון הזה.</div>`);
}

/* ---------- events ---------- */
let qTimer;
$("#q").addEventListener("input", e => { clearTimeout(qTimer); qTimer = setTimeout(() => { state.q = e.target.value; state.shown = PAGE; render(); }, 200); });

$("#list").addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.fav) { const id = t.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); save(FAV_KEY, favs); }
  else if (t.dataset.cfav) { const k = t.dataset.cfav; cfavs.has(k) ? cfavs.delete(k) : cfavs.add(k); save(CFAV_KEY, cfavs); }
  else if (t.dataset.req) { const k = t.dataset.req; reqs.has(k) ? reqs.delete(k) : reqs.add(k); save(REQ_KEY, reqs); }
  else if (t.hasAttribute("data-more")) { state.shown += PAGE; }
  else if (t.hasAttribute("data-clearreq")) { reqs.clear(); save(REQ_KEY, reqs); }
  else if (t.hasAttribute("data-copyreq")) {
    const text = "בקשות ניתוח:\n" + [...reqs].join("\n");
    try { await navigator.clipboard.writeText(text); t.textContent = "✓ הועתק"; } catch (err) { t.textContent = "ההעתקה נחסמה"; }
    return;
  }
  else if (t.dataset.goto) {
    const s = SONGS.find(x => x.id === t.dataset.goto);
    Object.assign(state, { tab: s.period, lang: "all", topic: "הכל", genre: "הכל", decade: "הכל" });
    render(); document.getElementById("song-" + s.id)?.scrollIntoView({ block: "start" });
    return;
  }
  else return;
  const y = window.scrollY; render(); window.scrollTo(0, y);
});

document.querySelector(".tabs").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  Object.assign(state, { tab: b.dataset.tab, genre: "הכל", decade: "הכל", shown: PAGE });
  render(); window.scrollTo(0, 0);
});
render();
}
