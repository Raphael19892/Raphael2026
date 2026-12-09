/* שירים מנותחים: כל עובדה מגובה במקור שברשומה. artistSaid = מה האמן אמר (פרפרזה). interpretation/craftNote = פרשנות. בלי מילות שירים. */
const DATA_UPDATED = "2026-12-09";

const SONGS = [
  /* ---------- חדשים (ספטמבר–דצמבר 2026) ---------- */
  {
    id: "patient-zero", period: "new", lang: "en", genre: "פופ", topics: ["זהות", "תקווה"],
    title: "Patient Zero", artist: "Taylor Swift", year: 2026,
    whyHit: "מקום 1 בבילבורד Hot 100 בתחילת אוקטובר 2026 (שבועיים), וחזר לעשירייה הראשונה בנובמבר.",
    artistSaid: "לפי דיווח של IBTimes, סוויפט ייחסה את השיר לשיחה בין חברות, ולא אישרה שהוא עוסק באקס מסוים.",
    interpretation: "לפי סיקורי מוזיקה: השיר עוסק ביציאה ממערכת יחסים פוגענית, בהחלמה, ובאזהרה לאישה אחרת שעלולה לעבור את אותו הדבר. \"מטופלת אפס\" היא המטאפורה: הראשונה שנפגעה. הקישורים לאקסים מסוימים הם תיאוריות מעריצים בלבד.",
    depth: 4, meaning: 4, craft: 3, craftNote: "מטאפורה רפואית בכותרת: \"מטופלת אפס\", מי שנדבקה ראשונה, הופכת את הפרידה לאזהרה על \"מחלה\" שעוברת הלאה. לא ניתחנו את כל המילים לעומק, ולכן ציון הכתיבה זמני.", depthWhy: "מטאפורה חכמה שמארגנת את השיר, ומשמעות של סולידריות במקום נקמה.",
    sources: [
      { name: "Official Charts – Billboard Hot 100", date: "14.10.2026", url: "https://www.officialcharts.com/charts/billboard-hot-100-chart/20261014/hot100/" },
      { name: "Billboard – Hot 100 Top 10, 21.11.2026", date: "21.11.2026", url: "https://www.billboard.com/video/billboard-hot-100-top-10-countdown-for-november-21st-2026/" },
      { name: "IBTimes – Swift on Patient Zero", date: "2026", url: "https://www.ibtimes.co.uk/taylor-swift-explains-patient-zero-inspiration-1822032" },
      { name: "Hola – פרשנות השיר", date: "25.09.2026", url: "https://www.hola.com/us/entertainment/20260925925520/taylor-swift-unhealthy-relationship-escaping-toxic-love/" }
    ]
  },
  {
    id: "choosin-texas", period: "new", lang: "en", genre: "קאנטרי", topics: ["אובדן"],
    title: "Choosin' Texas", artist: "Ella Langley", year: 2025,
    whyHit: "השיר שהוביל את בילבורד Hot 100 הכי הרבה שבועות ב-2026: לפי הדיווחים 30 שבועות במקום 1, כולל אוקטובר–נובמבר 2026. ירד למקום 7 בתחילת דצמבר מול שירי חג המולד.",
    artistSaid: "לנגלי סיפרה שהשיר \"נפל\" בקלות בסשן כתיבה עם מירנדה למברט, ושהיא לא יודעת להסביר למה הוא נגע בכל כך הרבה אנשים, וזה מרגיש לה סוריאליסטי. היא לא אישרה אם הוא מבוסס על אדם אמיתי.",
    interpretation: "לפי סיקורים: ההבנה הכואבת שאדם שאוהבים כבר בחר רגשית במקום אחר ובמישהי אחרת. טקסס היא סמל, ולא העיקר (Texas Monthly ציין שאפשר להחליף אותה בכל מקום אחר).",
    depth: 4, meaning: 3, craft: 4, craftNote: "מקום במקום אדם: היא לא מאבדת אותו לאישה אחרת אלא ל\"טקסס\". ההסטה הזו הופכת את הכאב לעדין ולא ישיר, וזה גם ההוק של השיר.", depthWhy: "השורה המרכזית בנויה היטב, אבל המשמעות נשארת בגבולות סיפור פרידה.",
    sources: [
      { name: "Ratings Game Music – Hot 100", date: "07.12.2026", url: "https://ratingsgamemusic.com/2026/12/07/top-5-singles-billboard-hot-100-december-7-2026-mariah-carey/" },
      { name: "Billboard – Hot 100 Top 10, 31.10.2026", date: "31.10.2026", url: "https://www.billboard.com/video/billboard-hot-100-top-10-countdown-october-31-2026/" },
      { name: "Whiskey Riff – ראיון", date: "27.03.2026", url: "https://www.whiskeyriff.com/2026/03/27/ella-langley-says-she-doesnt-know-why-choosin-texas-has-resonated-with-so-many-people-it-feels-surreal/" },
      { name: "Texas Monthly", date: "2026", url: "https://www.texasmonthly.com/culture/texas-daily-ella-langley-choosin-texas/" }
    ]
  },
  {
    id: "matrix", period: "new", lang: "he", genre: "פופ", topics: [],
    title: "מטריקס", artist: "מור רביעי (כפי שנכתב בדיווח)", year: 2026,
    whyHit: "לפי דיווחים על נתוני מדיה פורסט: השיר הישראלי המושמע ביותר ברדיו (172 השמעות ב-16 תחנות בשבוע אחד), ומקום 1 במצעד הרשמי (הליסט).",
    artistSaid: null,
    interpretation: null,
    pending: "לא מצאתי מקור אמין שמסביר על מה השיר, לכן לא מוצגים פרשנות וציון עומק. גם שם האמן נלקח מדיווח בלבד וטרם אומת מול המצעד עצמו.",
    depth: null, depthWhy: null,
    sources: [
      { name: "ice – מדדים ומחקרים", date: "נובמבר 2026", url: "https://www.ice.co.il/research/news/article/1137798" },
      { name: "ice – תרבות ופנאי", date: "נובמבר 2026", url: "https://www.ice.co.il/culture/news/article/1139691" },
      { name: "mako – חדשות מוזיקה", date: "2026", url: "https://www.mako.co.il/music-news/Article-77972562f1ac1a1026.htm" }
    ]
  },

  /* ---------- קלאסיים: אנגלית ---------- */
  {
    id: "blowin", period: "classic", lang: "en", genre: "פולק", topics: ["חברה"],
    title: "Blowin' in the Wind", artist: "Bob Dylan", year: 1963,
    whyHit: "הגרסה של Peter, Paul and Mary הגיעה למקום 2 בבילבורד Hot 100 ב-1963, והשיר הפך להמנון של התנועה לזכויות האזרח.",
    artistSaid: null,
    interpretation: "סדרת שאלות על מלחמה, חירות וכבוד האדם, שהתשובות עליהן ידועות לכולם ובכל זאת לא נענות.",
    depth: 5, meaning: 5, craft: 4, craftNote: "שרשרת של שאלות רטוריות בלי אף תשובה, ופזמון שנשאר בכוונה עמום. הצורה עצמה היא המסר: התשובה \"באוויר\" וכולם מתעלמים ממנה.", depthWhy: "שאלות מוסריות פתוחות, בצורה שמשאירה את העבודה למאזין.",
    sources: [{ name: "Wikipedia – Blowin' in the Wind", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Blowin%27_in_the_Wind" }]
  },
  {
    id: "bridge", period: "classic", lang: "en", genre: "פופ", topics: ["תקווה", "חברה"],
    title: "Bridge Over Troubled Water", artist: "Simon & Garfunkel", year: 1970,
    whyHit: "6 שבועות במקום 1 בבילבורד Hot 100, וזכה בגראמי לתקליט השנה ולשיר השנה.",
    artistSaid: "פול סיימון סיפר שההשראה הגיעה ממוזיקת גוספל, ובמיוחד משורה בשיר של להקת Swan Silvertones.",
    interpretation: "הבטחה להיות שם בשביל מישהו כשהכל קורס: נאמנות ונחמה ללא תנאים.",
    depth: 4, meaning: 4, craft: 4, craftNote: "מטאפורה אחת פשוטה, \"גשר\", שמחזיקה את כל השיר ונבנית בהדרגה מבית לבית, יחד עם העיבוד שהולך וגדל.", depthWhy: "דימוי אחד מדויק שנושא רגש גדול של נתינה.",
    sources: [{ name: "Wikipedia – Bridge over Troubled Water (song)", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Bridge_over_Troubled_Water_(song)" }]
  },
  {
    id: "imagine", period: "classic", lang: "en", genre: "רוק", topics: ["תקווה", "חברה", "אמונה"],
    title: "Imagine", artist: "John Lennon", year: 1971,
    whyHit: "מקום 3 בבילבורד Hot 100 (1971), ומקום 1 בבריטניה ב-1981 אחרי רצח לנון.",
    artistSaid: "לנון אמר בראיון ל-Playboy (1980) שהשיר כמעט \"נגד הדת, נגד הלאומיות ונגד המוסכמות\", אבל מתקבל כי הוא \"מצופה סוכר\". ב-2017 יוקו אונו הוכרה רשמית ככותבת שותפה.",
    interpretation: "חזון של עולם בלי גבולות ומחיצות. רבים אוהבים את התקווה שבו, ורבים חולקים על הדחייה של דת ושל רכוש.",
    depth: 4, meaning: 4, craft: 4, craftNote: "מילים פשוטות מאוד, ומבנה של הזמנה (\"דמיינו\") במקום פקודה. כך רעיון רדיקלי נשמע רך, ולנון עצמו הסביר שזה מכוון.", depthWhy: "רעיון גדול ושנוי במחלוקת, שנארז בפשטות מחושבת.",
    sources: [{ name: "Wikipedia – Imagine (John Lennon song)", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Imagine_(John_Lennon_song)" }]
  },
  {
    id: "cats-cradle", period: "classic", lang: "en", genre: "פולק", topics: ["משפחה"],
    title: "Cat's in the Cradle", artist: "Harry Chapin", year: 1974,
    whyHit: "מקום 1 בבילבורד Hot 100 בדצמבר 1974. השיר מבוסס על שיר שכתבה אשתו, סנדרה צ'אפין.",
    artistSaid: null,
    interpretation: "אב שאין לו זמן לבנו, עד שהבן גדל ונעשה בדיוק כמוהו. מעגל שחוזר על עצמו בין הדורות.",
    depth: 5, meaning: 5, craft: 5, craftNote: "היפוך תפקידים בבית האחרון: הבן עונה לאב כמעט באותן מילים שהאב אמר לו בילדותו. התפנית מגיעה בלי הסבר, והמאזין מבין לבד.", depthWhy: "תפנית מבנית מבריקה שמעבירה את המסר בלי להטיף.",
    sources: [{ name: "Wikipedia – Cat's in the Cradle", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Cat%27s_in_the_Cradle" }]
  },
  {
    id: "hallelujah", period: "classic", lang: "en", genre: "פולק", topics: ["אמונה", "אובדן"],
    title: "Hallelujah", artist: "Leonard Cohen", year: 1984,
    whyHit: "לא היה להיט כשיצא. הפך לקלאסיקה דרך גרסאות כיסוי (בעיקר של ג'ף באקלי, 1994), וגרסת אלכסנדרה בורק הגיעה למקום 1 בבריטניה ב-2008.",
    artistSaid: "כהן סיפר שכתב עשרות בתים לשיר במשך שנים, לפני שבחר את הגרסה הסופית.",
    interpretation: "\"הללויה\" שבורה: שבח שנולד מתוך כישלון, תשוקה ואכזבה, ולא מתוך שלמות.",
    depth: 5, meaning: 5, craft: 5, craftNote: "השיר מתאר את עצמו: המילים מתארות את מהלך האקורדים בדיוק כשהם מתנגנים. בנוסף, דימויים מהתנ\"ך (דוד, שמשון) מתערבבים עם אהבה ואכזבה אנושית.", depthWhy: "שכבות של תנ\"ך, מוזיקה ואהבה, עם הומור עצמי באמצע.",
    sources: [{ name: "Wikipedia – Hallelujah (Leonard Cohen song)", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Hallelujah_(Leonard_Cohen_song)" }]
  },
  {
    id: "fast-car", period: "classic", lang: "en", genre: "פולק", topics: ["משפחה", "חברה", "תקווה"],
    title: "Fast Car", artist: "Tracy Chapman", year: 1988,
    whyHit: "מקום 6 בבילבורד Hot 100 (1988). גרסת הכיסוי של לוק קומבס (2023) הפכה את צ'פמן לאישה הראשונה שזכתה לבד בפרס \"שיר השנה\" של CMA.",
    artistSaid: null,
    interpretation: "ניסיון לברוח מעוני ומאחריות על הורה מכור, והחשש שהבריחה רק משחזרת את אותו מעגל.",
    depth: 5, meaning: 5, craft: 5, craftNote: "סיפור שמתקדם לאורך שנים, והמכונית חוזרת כסמל שמשנה משמעות: בהתחלה בריחה, ובסוף מלכודת. אותו פזמון נשמע אחרת בכל פעם.", depthWhy: "סמל אחד שמשנה משמעות לאורך הסיפור, וחושף מעגל של עוני.",
    sources: [{ name: "Wikipedia – Fast Car", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Fast_Car" }]
  },
  {
    id: "man-mirror", period: "classic", lang: "en", genre: "פופ", topics: ["זהות", "חברה"],
    title: "Man in the Mirror", artist: "Michael Jackson", year: 1988,
    whyHit: "מקום 1 בבילבורד Hot 100 (1988). נכתב על ידי סידה גארט וגלן באלארד.",
    artistSaid: null,
    interpretation: "שינוי בעולם מתחיל בשינוי של האדם עצמו. האחריות היא קודם כל אישית.",
    depth: 4, meaning: 4, craft: 3, craftNote: "דימוי המראה הופך את \"לשנות את העולם\" לפעולה פרטית ומיידית. המילים ישירות, והכוח בעיקר בבנייה ההדרגתית של השירה והמקהלה.", depthWhy: "רעיון חזק בדימוי ברור, בכתיבה פשוטה למדי.",
    sources: [{ name: "Wikipedia – Man in the Mirror", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Man_in_the_Mirror" }]
  },
  {
    id: "tears-heaven", period: "classic", lang: "en", genre: "רוק", topics: ["אובדן", "אמונה", "משפחה"],
    title: "Tears in Heaven", artist: "Eric Clapton", year: 1992,
    whyHit: "מקום 2 בבילבורד Hot 100, ו-3 פרסי גראמי (1993).",
    artistSaid: "קלפטון כתב את השיר עם וויל ג'נינגס אחרי מות בנו קונור, בן 4, ב-1991, ותיאר את המוזיקה כחלק מתהליך ההחלמה שלו.",
    interpretation: "שאלה של אב שכול: האם נפגש שוב, ואיך ממשיכים לחיות עד אז.",
    depth: 4, meaning: 5, craft: 3, craftNote: "שאלות קצרות וישירות, כמעט בלי דימויים. הפשטות כאן היא בחירה: אבל אמיתי לא מתקשט.", depthWhy: "משמעות עמוקה מאוד, בכתיבה פשוטה בכוונה.",
    sources: [{ name: "Wikipedia – Tears in Heaven", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Tears_in_Heaven" }]
  },
  {
    id: "lose-yourself", period: "classic", lang: "en", genre: "היפ הופ", topics: ["זהות", "תקווה"],
    title: "Lose Yourself", artist: "Eminem", year: 2002,
    whyHit: "12 שבועות במקום 1 בבילבורד Hot 100. שיר הראפ הראשון שזכה באוסקר לשיר המקורי הטוב ביותר.",
    artistSaid: null,
    interpretation: "על ההזדמנות האחת לשנות את החיים, והאומץ לקחת אותה למרות פחד ועוני.",
    depth: 4, meaning: 3, craft: 5, craftNote: "חרוזים פנימיים צפופים ורב-הברתיים, ומעבר מגוף שלישי בבית הראשון (\"הוא\") לגוף ראשון. כך הסיפור נהיה אישי.", depthWhy: "טכניקה יוצאת דופן, עם מסר שממוקד בהצלחה אישית.",
    sources: [{ name: "Wikipedia – Lose Yourself", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Lose_Yourself" }]
  },
  {
    id: "where-love", period: "classic", lang: "en", genre: "היפ הופ", topics: ["חברה", "אמונה"],
    title: "Where Is the Love?", artist: "The Black Eyed Peas", year: 2003,
    whyHit: "6 שבועות במקום 1 בבריטניה ומקום 8 בבילבורד Hot 100.",
    artistSaid: null,
    interpretation: "שאלה על שנאה, טרור, גזענות ואדישות. נכתב באווירה שאחרי 11 בספטמבר (רקע שדווח, לא ציטוט של הלהקה).",
    depth: 4, meaning: 4, craft: 3, craftNote: "פזמון שבנוי כשאלה אחת שחוזרת, ובתים שמונים בעיות חברתיות זו אחר זו. ישיר ונגיש, פחות מתוחכם.", depthWhy: "נושאים חברתיים קשים בשפה פשוטה.",
    sources: [{ name: "Wikipedia – Where Is the Love?", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Where_Is_the_Love%3F" }]
  },
  {
    id: "someone-like-you", period: "classic", lang: "en", genre: "פופ", topics: ["אובדן", "זהות"],
    title: "Someone Like You", artist: "Adele", year: 2011,
    whyHit: "מקום 1 בבילבורד Hot 100 ובבריטניה (2011).",
    artistSaid: "אדל סיפרה שכתבה אותו אחרי פרידה, כדי להשלים עם הסוף.",
    interpretation: "השלמה כואבת: לאחל לאחר טוב, ולהודות שזה עדיין כואב.",
    depth: 3, meaning: 3, craft: 3, craftNote: "כתיבה ישירה ושיחתית, עם תפנית רגשית של לאחל לאחר טוב. הכוח בעיקר בלחן ובביצוע.", depthWhy: "רגש מדויק, אבל בלי חידוש מיוחד בכתיבה.",
    sources: [{ name: "Wikipedia – Someone like You (Adele song)", date: "עיון: 12/2026", url: "https://en.wikipedia.org/wiki/Someone_like_You_(Adele_song)" }]
  },

  /* ---------- קלאסיים: עברית ---------- */
  {
    id: "yerushalayim", period: "classic", lang: "he", genre: "זמר עברי", topics: ["זהות", "אמונה"],
    title: "ירושלים של זהב", artist: "נעמי שמר (ביצוע: שולי נתן)", year: 1967,
    whyHit: "נכתב לפסטיבל הזמר 1967 לבקשת ראש העיר טדי קולק. אחרי מלחמת ששת הימים הוסיפה שמר בית, והשיר הפך לאחד המזוהים ביותר עם ישראל.",
    artistSaid: null,
    interpretation: "געגוע עתיק לירושלים, שמחבר בין תפילה, היסטוריה וזהות לאומית.",
    depth: 5, meaning: 4, craft: 5, craftNote: "הכותרת לקוחה מהתלמוד: \"ירושלים של זהב\" הוא התכשיט שרבי עקיבא הבטיח לאשתו. השיר גם מהפך שורה של רבי יהודה הלוי (\"אני כינור לשירייך\"). שפה עתיקה בלחן חדש.", depthWhy: "הפניות מדויקות למקורות הופכות געגוע אישי לשיחה עם דורות.",
    sources: [{ name: "ויקיפדיה – ירושלים של זהב", date: "עיון: 12/2026", url: "https://he.wikipedia.org/wiki/%D7%99%D7%A8%D7%95%D7%A9%D7%9C%D7%99%D7%9D_%D7%A9%D7%9C_%D7%96%D7%94%D7%91" }]
  },
  {
    id: "shir-lashalom", period: "classic", lang: "he", genre: "זמר עברי", topics: ["תקווה", "אובדן", "חברה"],
    title: "שיר לשלום", artist: "להקת הנח\"ל (מילים: יענקל רוטבלית, לחן: יאיר רוזנבלום)", year: 1969,
    whyHit: "שיר מחאה שהפך לסמל. יצחק רבין שר אותו בעצרת ב-4 בנובמבר 1995, ודף עם מילותיו נמצא בכיסו אחרי הרצח.",
    artistSaid: null,
    interpretation: "קריאה לשיר על שלום כאן ועכשיו, ולא רק להתאבל על הנופלים.",
    depth: 5, meaning: 5, craft: 4, craftNote: "לפי הפרשנות המקובלת, השיר נכתב בקולם של הנופלים, שפונים אל החיים. הקול הזה הוא מה שהופך אותו לטעון כל כך.", depthWhy: "נקודת מבט נועזת שמתעמתת עם שכול.",
    sources: [{ name: "ויקיפדיה – שיר לשלום", date: "עיון: 12/2026", url: "https://he.wikipedia.org/wiki/%D7%A9%D7%99%D7%A8_%D7%9C%D7%A9%D7%9C%D7%95%D7%9D" }]
  },
  {
    id: "ani-veata", period: "classic", lang: "he", genre: "רוק ישראלי", topics: ["תקווה", "חברה"],
    title: "אני ואתה", artist: "אריק איינשטיין (לחן: מיקי גבריאלוב)", year: 1971,
    whyHit: "אחד השירים המזוהים ביותר עם אריק איינשטיין, ומושר עד היום בטקסים ובאירועים.",
    artistSaid: null,
    interpretation: "תקווה צנועה: שני אנשים יכולים לנסות לשנות, גם אם אחרים כבר ניסו ולא הצליחו.",
    depth: 3, meaning: 3, craft: 3, craftNote: "שפה של שיחה בין שני אנשים, שמודה בגלוי שאחרים כבר אמרו את זה לפני. ההודאה הזו נותנת לתקווה כנות.", depthWhy: "פשוט וצנוע, עם רגע חכם אחד של כנות.",
    sources: [{ name: "ויקיפדיה – אני ואתה (שיר)", date: "עיון: 12/2026", url: "https://he.wikipedia.org/wiki/%D7%90%D7%A0%D7%99_%D7%95%D7%90%D7%AA%D7%94_(%D7%A9%D7%99%D7%A8)" }]
  },
  {
    id: "lu-yehi", period: "classic", lang: "he", genre: "זמר עברי", topics: ["תקווה", "אמונה", "אובדן"],
    title: "לו יהי", artist: "נעמי שמר (ביצוע: חוה אלברשטיין)", year: 1973,
    whyHit: "נכתב בזמן מלחמת יום כיפור והפך לשיר המזוהה עם התקופה.",
    artistSaid: null,
    interpretation: "תפילה בזמן משבר: בקשה שכל מה שמקווים לו אכן יתקיים.",
    depth: 5, meaning: 5, craft: 4, craftNote: "\"לו יהי\" הוא תרגום ל-Let It Be של הביטלס, שהופך כאן לנוסחה של תפילה. שמר כתבה בתחילה מילים עבריות ללחן של הביטלס ואחר כך לחן משלה.", depthWhy: "תפילה בזמן מלחמה, עם משחק חכם בין שיר פופ לשפת תפילה.",
    sources: [{ name: "ויקיפדיה – לו יהי", date: "עיון: 12/2026", url: "https://he.wikipedia.org/wiki/%D7%9C%D7%95_%D7%99%D7%94%D7%99" }]
  },
  {
    id: "halleluyah-he", period: "classic", lang: "he", genre: "פופ", topics: ["אמונה", "תקווה"],
    title: "הללויה", artist: "גלי עטרי וחלב ודבש (מילים: שמרית אור, לחן: קובי אושרת)", year: 1979,
    whyHit: "זכה באירוויזיון 1979 בירושלים, ומושר מאז בכל העולם.",
    artistSaid: null,
    interpretation: "הודיה פשוטה על העולם ועל החיים, שאינה שייכת לדת אחת.",
    depth: 3, meaning: 3, craft: 2, craftNote: "כתיבה פשוטה ורחבה, בנויה כדי להתאים לכל קהל ושפה. הכוח בעיקר בלחן ובפזמון.", depthWhy: "מסר אוניברסלי של הודיה, בלי עומק מיוחד בכתיבה.",
    sources: [{ name: "ויקיפדיה – הללויה (שיר)", date: "עיון: 12/2026", url: "https://he.wikipedia.org/wiki/%D7%94%D7%9C%D7%9C%D7%95%D7%99%D7%94_(%D7%A9%D7%99%D7%A8)" }]
  }
];

