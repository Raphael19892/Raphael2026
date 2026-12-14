// Weekly menu builder — the user's weekly-menu-builder agent ported into the app.
// Builds a 7-day × 4-meal menu from the food database (so fibre is calculated, not guessed), enforces the
// fixed rules, runs the quality checks, and produces a shopping list by department and one alternative per meal.
import { FOOD_MAP, foodIsAllowed } from './foods.js';
import { sumItems, indicators, roundGrams } from './nutrition.js';
import { shoppingList, rng } from './planner.js';
import { findFoods } from './mealParser.js';
import { conditionFoodRules } from './engine.js';
import { langName, LANGS } from './langs.js';
import { msg, msgIn } from './i18n/msg.js';
import { addLangs } from './i18n/content.js';

// General defaults for anyone (Mediterranean/DASH). Diet, allergies and medical conditions come from the profile;
// personal exclusions, kosher and favourites are the user's own saved choices (see menuRulesFor).
export const DEFAULT_MENU_RULES = {
  fiberMin: 25, fiberMax: 40,
  exclude: [],
  daily: ['legume', 'wholegrain', 'vegetable', 'fruit', 'nuts', 'oliveoil'],
  kosher: false, simplePrep: true,
  favorites: [],
  fishPerWeek: 2, // Mediterranean pattern; only applies to people who eat fish
};

/**
 * Rules for this person: the rules they saved, or defaults derived from their profile and targets
 * (fibre range from the energy-based fibre target, kosher only if chosen, no daily nuts with a tree-nut allergy).
 */
export function menuRulesFor(profile = {}, targets = {}) {
  const allergies = new Set(profile.allergies || []);
  const noNuts = (daily) => daily.filter((k) => !(k === 'nuts' && allergies.has('tree_nuts')));
  const maxMinutes = Math.min(25, Number(profile.cookingTime) || 30);
  if (profile.menuRules && typeof profile.menuRules === 'object') {
    // Saved personal rules, plus the profile's safety choices made after saving (kosher, allergies, cooking time).
    const r = profile.menuRules;
    return { ...r, kosher: r.kosher === true || profile.kosher === true, daily: noNuts(r.daily || []), maxMinutes: Math.min(r.maxMinutes || 25, maxMinutes) };
  }
  const fiberMin = Math.min(60, Math.round(Number(targets.fiber) || DEFAULT_MENU_RULES.fiberMin));
  return {
    ...DEFAULT_MENU_RULES,
    // No established upper limit for fibre; the cap is for digestive comfort and never falls below min + 5.
    fiberMin, fiberMax: Math.max(fiberMin + 5, Math.min(fiberMin + 25, 70)),
    daily: noNuts(DEFAULT_MENU_RULES.daily),
    kosher: profile.kosher === true,
    simplePrep: (Number(profile.cookingTime) || 30) <= 30,
    maxMinutes,
  };
}

// Medical conditions narrow what can be served (e.g. coeliac disease: no gluten).
function effectiveProfile(profile = {}) {
  const conditions = profile.conditions || [];
  const allergies = new Set(profile.allergies || []);
  if (conditions.includes('celiac')) allergies.add('gluten');
  return { ...profile, allergies: [...allergies], conditions };
}
const FISH = new Set(['salmon', 'sardines', 'tuna', 'cod']);
const hasFish = (items) => items.some((i) => FISH.has(i.foodId));

export const EXCLUDE_GROUPS = {
  fish: ['salmon', 'sardines', 'tuna', 'cod'], seafood: [],
  leafy: ['spinach', 'kale', 'arugula', 'romaine', 'parsley'],
  processedmeat: ['hot_dog', 'deli_turkey'], whitebread: ['white_bread', 'pita_white', 'hamburger_bun', 'croissant'],
  cereals: ['granola'], redmeat: ['beef_ground'], dairy: ['greek_yogurt', 'yogurt_plain', 'kefir', 'cottage', 'feta', 'cheese_yellow', 'milk'], eggs: ['eggs'], poultry: ['chicken'],
};

const MEAT = new Set(['chicken', 'beef_ground', 'hot_dog', 'deli_turkey']);
const isDairy = (id) => FOOD_MAP[id]?.animal === 'dairy';

// Simple, mostly assembled meals built around the user's favourites. fav = which favourite it serves.
const M = (id, slot, he, en, emoji, hue, items, prepHe, prepEn, minutes, fav = [], opts = {}) => ({ id, slot, name: { he, en }, emoji, hue, items: items.map(([foodId, grams]) => ({ foodId, grams })), prep: { he: prepHe, en: prepEn }, minutes, fav, ...opts });
export const MENU_MEALS = [
  // Breakfast
  M('mb_overnight_oats', 'breakfast', 'אוברנייט אוטס עם פירות יער ואגוזי מלך', 'Overnight oats with berries & walnuts', '🫐', 250, [['oats', 50], ['yogurt_plain', 150], ['chia', 10], ['blueberries', 80], ['walnuts', 15]], 'לערבב בערב שיבולת שועל, צ׳יה ויוגורט; בבוקר להוסיף פירות ואגוזים.', 'Mix oats, chia and yogurt the night before; add fruit and nuts in the morning.', 5, ['overnight_oats']),
  M('mb_yogurt_bowl', 'breakfast', 'קערת יוגורט עם אגס, שיבולת שועל ושקדים', 'Yogurt bowl with pear, oats & almonds', '🥣', 340, [['greek_yogurt', 170], ['oats', 30], ['pear', 120], ['flax', 10], ['almonds', 15]], 'להרכיב בקערה: יוגורט, שיבולת שועל, אגס חתוך, פשתן ושקדים.', 'Assemble: yogurt, oats, sliced pear, flax and almonds.', 5, ['yogurt_bowl']),
  M('mb_shakshuka', 'breakfast', 'שקשוקה עם לחם שיפון', 'Shakshuka with rye bread', '🍳', 15, [['eggs', 100], ['tomato', 200], ['onion', 50], ['red_pepper', 60], ['evoo', 10], ['rye_bread', 64]], 'לטגן בצל ופלפל בשמן זית, להוסיף עגבניות 5 דק׳, לשבור ביצים ולכסות.', 'Soften onion and pepper in olive oil, add tomatoes for 5 min, crack in the eggs and cover.', 15, ['eggs', 'rye_sourdough']),
  M('mb_omelette_toast', 'breakfast', 'חביתה, אבוקדו וסלט עם לחם מחמצת מלא', 'Omelette, avocado & salad on wholemeal sourdough', '🥑', 110, [['eggs', 100], ['ww_bread', 64], ['avocado', 50], ['tomato', 100], ['cucumber', 100], ['evoo', 5]], 'חביתה במחבת עם מעט שמן זית; לצד לחם, אבוקדו וירקות חתוכים.', 'Omelette with a little olive oil; serve with bread, avocado and chopped vegetables.', 10, ['eggs', 'avocado', 'rye_sourdough']),
  M('mb_oat_pancake', 'breakfast', 'פנקייק שיבולת שועל עם יוגורט ותותים', 'Oat pancakes with yogurt & strawberries', '🥞', 30, [['oats', 50], ['eggs', 50], ['banana', 100], ['greek_yogurt', 100], ['strawberries', 100], ['walnuts', 10]], 'לטחון שיבולת שועל, ביצה ובננה; לאפות פנקייקים קטנים במחבת; להגיש עם יוגורט ותותים.', 'Blend oats, egg and banana; cook small pancakes; serve with yogurt and strawberries.', 15, ['oat_pancake']),
  M('mb_hummus_toast', 'breakfast', 'טוסט שיפון עם חומוס, אבוקדו ועגבנייה', 'Rye toast with hummus, avocado & tomato', '🍞', 90, [['rye_bread', 64], ['hummus', 40], ['avocado', 50], ['tomato', 100], ['pumpkin_seeds', 10]], 'למרוח חומוס ואבוקדו על טוסט, להוסיף עגבנייה וגרעיני דלעת.', 'Spread hummus and avocado on toast; top with tomato and pumpkin seeds.', 5, ['hummus', 'avocado', 'rye_sourdough']),
  M('mb_spinach_omelette', 'breakfast', 'חביתת תרד ופטה עם לחם מלא וירקות', 'Spinach & feta omelette with wholemeal bread and vegetables', '🥬', 120, [['eggs', 100], ['spinach', 60], ['feta', 20], ['ww_bread', 64], ['tomato', 100], ['evoo', 5]], 'לטגן תרד דקה, להוסיף ביצים ופטה; להגיש עם לחם וירקות.', 'Wilt the spinach, add the eggs and feta; serve with bread and vegetables.', 10, ['eggs']),
  M('mb_buckwheat_bowl', 'breakfast', 'כוסמת עם תפוח, צ׳יה וגרעיני דלעת', 'Buckwheat with apple, chia & pumpkin seeds', '🍎', 40, [['buckwheat', 180], ['apple', 140], ['chia', 10], ['pumpkin_seeds', 15], ['dates', 24]], 'לחמם כוסמת מבושלת, להוסיף תפוח קצוץ, צ׳יה, גרעינים ותמר.', 'Warm cooked buckwheat; top with chopped apple, chia, seeds and a date.', 5),
  // Lunch
  M('mb_tuna_bean_salad', 'lunch', 'סלט טונה ושעועית לבנה עם פיתה מלאה', 'Tuna & white bean salad with wholemeal pita', '🐟', 200, [['tuna', 80], ['white_beans', 120], ['tomato', 100], ['cucumber', 100], ['onion', 20], ['evoo', 10], ['lemon_juice', 10], ['pita_ww', 64]], 'לערבב טונה מסוננת, שעועית, ירקות קצוצים, שמן זית ולימון.', 'Mix drained tuna, beans, chopped vegetables, olive oil and lemon.', 10, [], { cold: true }),
  M('mb_sardine_rye', 'lunch', 'סרדינים על לחם שיפון עם רוקט וירקות', 'Sardines on rye with rocket and vegetables', '🐟', 190, [['sardines', 80], ['rye_bread', 64], ['arugula', 30], ['tomato', 100], ['cucumber', 80], ['chickpeas', 60], ['lemon_juice', 5]], 'להניח סרדינים על לחם, לצד רוקט, ירקות וגרגירים.', 'Serve sardines on bread with rocket, vegetables and chickpeas.', 5, [], { cold: true }),
  M('mb_green_lentil_salad', 'lunch', 'סלט עדשים, קינואה ורוקט', 'Lentil, quinoa & rocket salad', '🥗', 110, [['lentils', 150], ['quinoa', 100], ['arugula', 40], ['tomato', 100], ['cucumber', 80], ['pumpkin_seeds', 15], ['evoo', 10], ['lemon_juice', 10]], 'לערבב עדשים וקינואה מוכנות עם רוקט, ירקות, גרעינים ורוטב לימון.', 'Toss ready lentils and quinoa with rocket, vegetables, seeds and a lemon dressing.', 10, ['lentils'], { cold: true }),
  M('mb_potato_chickpea', 'lunch', 'תפוחי אדמה וגרגירי חומוס בתנור עם עגבניות', 'Roast potatoes & chickpeas with tomatoes', '🥔', 50, [['potato', 200], ['chickpeas', 120], ['tomato', 120], ['onion', 40], ['evoo', 10], ['parsley', 10]], 'לצלות תפוחי אדמה וגרגירים 25 דק׳; להוסיף עגבניות ופטרוזיליה.', 'Roast potatoes and chickpeas for 25 min; add tomatoes and parsley.', 25),
  M('mb_lentil_bowl', 'lunch', 'קערת עדשים, בורגול וירקות', 'Lentil, bulgur & vegetable bowl', '🥗', 95, [['lentils', 150], ['bulgur', 100], ['tomato', 100], ['cucumber', 100], ['red_pepper', 60], ['evoo', 10], ['lemon_juice', 10]], 'עדשים מבושלות (מוכנות/קופסה) עם בורגול וירקות קצוצים, שמן זית ולימון.', 'Ready-cooked lentils with bulgur, chopped vegetables, olive oil and lemon.', 10, ['lentils']),
  M('mb_hummus_plate', 'lunch', 'צלחת חומוס עם גרגירים, פיתה מלאה וירקות', 'Hummus plate with chickpeas, wholemeal pita & veg', '🥙', 300, [['hummus', 80], ['chickpeas', 60], ['pita_ww', 64], ['tomato', 100], ['cucumber', 100], ['carrot', 60], ['evoo', 5]], 'להרכיב: חומוס, גרגירים, ירקות חתוכים ופיתה מלאה.', 'Assemble: hummus, chickpeas, sliced vegetables and wholemeal pita.', 5, ['hummus']),
  M('mb_sweetpotato_bowl', 'lunch', 'בטטה עם שעועית שחורה, תירס ואבוקדו', 'Sweet potato with black beans, corn & avocado', '🍠', 280, [['sweet_potato', 200], ['black_beans', 120], ['corn', 60], ['avocado', 50], ['red_pepper', 60], ['evoo', 5], ['lemon_juice', 10]], 'בטטה במיקרוגל/תנור; למלא בשעועית מקופסה, תירס, פלפל ואבוקדו.', 'Microwave or bake the sweet potato; fill with canned beans, corn, pepper and avocado.', 15, ['sweet_potato', 'avocado']),
  M('mb_broccoli_quinoa', 'lunch', 'קינואה, ברוקולי וגרגירים עם טחינה', 'Quinoa, broccoli & chickpeas with tahini', '🥦', 120, [['quinoa', 150], ['broccoli', 150], ['chickpeas', 80], ['tahini', 15], ['lemon_juice', 10], ['evoo', 5]], 'ברוקולי קפוא מאודה; לערבב עם קינואה מוכנה וגרגירים; לזלף טחינה ולימון.', 'Steam frozen broccoli; mix with ready quinoa and chickpeas; drizzle tahini and lemon.', 10, ['broccoli']),
  M('mb_bean_salad', 'lunch', 'סלט שעועית לבנה וירקות עם לחם שיפון', 'White bean salad with rye bread', '🫘', 60, [['white_beans', 150], ['tomato', 120], ['red_pepper', 60], ['onion', 30], ['evoo', 10], ['lemon_juice', 10], ['rye_bread', 32]], 'לערבב שעועית מקופסה עם ירקות קצוצים, שמן זית ולימון.', 'Toss canned beans with chopped vegetables, olive oil and lemon.', 5, ['rye_sourdough'], { cold: true }),
  M('mb_chickpea_salad', 'lunch', 'סלט גרגירי חומוס, בורגול ואבוקדו', 'Chickpea, bulgur & avocado salad', '🥗', 200, [['chickpeas', 150], ['bulgur', 100], ['avocado', 50], ['tomato', 100], ['cucumber', 100], ['evoo', 10], ['lemon_juice', 10]], 'להרכיב בקערה גרגירים, בורגול מוכן, ירקות ואבוקדו; לתבל.', 'Combine chickpeas, ready bulgur, vegetables and avocado; dress.', 5, ['hummus', 'avocado'], { cold: true }),
  // Dinner
  M('mb_salmon_tray', 'dinner', 'סלמון, בטטה וברוקולי בתנור', 'Salmon, sweet potato & broccoli tray bake', '🐟', 15, [['salmon', 120], ['sweet_potato', 180], ['broccoli', 150], ['white_beans', 60], ['evoo', 8], ['lemon_juice', 5]], 'הכל על מגש אחד, 20 דק׳ ב-200 מעלות.', 'Everything on one tray, 20 min at 200 °C.', 25, ['sweet_potato', 'broccoli']),
  M('mb_cod_potato', 'dinner', 'דג קוד עם תפוחי אדמה וקישואים', 'Cod with potatoes and courgettes', '🐟', 200, [['cod', 150], ['potato', 200], ['zucchini', 150], ['lentils', 80], ['evoo', 10], ['garlic', 5], ['parsley', 5]], 'לאפות דג וירקות 20 דק׳; להגיש עם עדשים מוכנות.', 'Bake the fish and vegetables for 20 min; serve with ready lentils.', 25),
  M('mb_chickpea_spinach', 'dinner', 'תבשיל גרגירי חומוס ותרד עם אורז מלא', 'Chickpea & spinach stew with brown rice', '🍛', 100, [['chickpeas', 150], ['spinach', 100], ['tomato', 150], ['onion', 50], ['garlic', 5], ['evoo', 10], ['brown_rice', 150]], 'לבשל בצל, עגבניות וגרגירים 15 דק׳; להוסיף תרד בסוף.', 'Simmer onion, tomatoes and chickpeas for 15 min; stir in the spinach at the end.', 25),
  M('mb_lentil_soup', 'dinner', 'מרק עדשים פשוט עם לחם שיפון', 'Simple lentil soup with rye bread', '🍲', 35, [['lentils', 180], ['carrot', 80], ['onion', 50], ['tomato', 100], ['evoo', 10], ['rye_bread', 32]], 'לבשל 20 דק׳ עדשים עם גזר, בצל ועגבניות; לסיים בשמן זית.', 'Simmer lentils with carrot, onion and tomato for 20 min; finish with olive oil.', 25, ['lentils', 'rye_sourdough']),
  M('mb_shakshuka_beans', 'dinner', 'שקשוקה עם שעועית לבנה ופיתה מלאה', 'Bean shakshuka with wholemeal pita', '🍳', 20, [['eggs', 100], ['white_beans', 100], ['tomato', 200], ['onion', 40], ['red_pepper', 60], ['evoo', 10], ['pita_ww', 64]], 'כמו שקשוקה רגילה, עם שעועית מקופסה ברוטב.', 'Like regular shakshuka, with canned beans in the sauce.', 15, ['eggs']),
  M('mb_chicken_tray', 'dinner', 'מגש עוף, בטטה וברוקולי בתנור', 'Chicken, sweet potato & broccoli tray bake', '🍗', 330, [['chicken', 120], ['sweet_potato', 180], ['broccoli', 150], ['chickpeas', 60], ['evoo', 10]], 'הכול על מגש אחד עם שמן זית ותבלינים, 30 דק׳ ב-200 מעלות.', 'Everything on one tray with olive oil and spices, 30 min at 200 °C.', 10, ['sweet_potato', 'broccoli'], { meat: true }),
  M('mb_pasta_beans', 'dinner', 'פסטה מלאה עם שעועית לבנה וברוקולי', 'Wholemeal pasta with white beans & broccoli', '🍝', 120, [['ww_pasta', 150], ['white_beans', 80], ['broccoli', 150], ['garlic', 5], ['evoo', 10]], 'לבשל פסטה ולהוסיף ברוקולי ב-3 הדקות האחרונות; לערבב עם שעועית ושום בשמן זית.', 'Cook pasta, adding broccoli for the last 3 min; toss with beans and garlic in olive oil.', 15, ['broccoli']),
  M('mb_sweetpotato_cottage', 'dinner', 'בטטה אפויה עם קוטג׳, עדשים וברוקולי', 'Baked sweet potato with cottage cheese, lentils & broccoli', '🍠', 30, [['sweet_potato', 200], ['cottage', 100], ['lentils', 80], ['broccoli', 120], ['evoo', 5], ['pumpkin_seeds', 10]], 'בטטה במיקרוגל/תנור, לצד קוטג׳, עדשים מוכנות וברוקולי מאודה.', 'Microwave or bake the sweet potato; serve with cottage cheese, ready lentils and steamed broccoli.', 10, ['sweet_potato', 'broccoli']),
  M('mb_tofu_rice', 'dinner', 'טופו מוקפץ עם ירקות ואורז מלא', 'Tofu & vegetable stir-fry with brown rice', '🥢', 160, [['tofu', 150], ['broccoli', 100], ['red_pepper', 80], ['onion', 40], ['evoo', 8], ['brown_rice', 140]], 'להקפיץ טופו וירקות קפואים 8 דק׳; להגיש עם אורז מלא מוכן.', 'Stir-fry tofu with frozen vegetables for 8 min; serve with ready brown rice.', 15, ['broccoli']),
  M('mb_shabbat', 'dinner', 'ארוחת שבת: עוף בתנור, אורז מלא וירקות צלויים', 'Shabbat dinner: roast chicken, brown rice & roasted vegetables', '🕯️', 40, [['chicken', 140], ['brown_rice', 150], ['zucchini', 120], ['carrot', 80], ['chickpeas', 60], ['evoo', 10]], 'מכינים ביום שישי: עוף וירקות על מגש בתנור, אורז מלא בסיר.', 'Prepare on Friday: chicken and vegetables on one tray, brown rice in a pot.', 15, [], { meat: true, shabbat: true }),
  // Snacks
  M('mb_apple_walnuts', 'snack', 'תפוח ואגוזי מלך', 'Apple & walnuts', '🍎', 0, [['apple', 160], ['walnuts', 25]], 'מוכן לאכילה.', 'Ready to eat.', 1),
  M('mb_dates_almonds', 'snack', 'תמרים ושקדים', 'Dates & almonds', '🌴', 25, [['dates', 48], ['almonds', 25]], 'מוכן לאכילה.', 'Ready to eat.', 1),
  M('mb_kiwi_pistachio', 'snack', 'שני קיווי ופיסטוקים', 'Two kiwis & pistachios', '🥝', 90, [['kiwi', 140], ['pistachios', 25]], 'לחצות ולאכול בכפית.', 'Halve and scoop.', 2),
  M('mb_yogurt_fruit', 'snack', 'יוגורט עם תותים ושקדים', 'Yogurt with strawberries & almonds', '🍓', 345, [['yogurt_plain', 150], ['strawberries', 100], ['almonds', 20]], 'להרכיב בכוס.', 'Assemble in a cup.', 2),
  M('mb_veg_hummus', 'snack', 'מקלות גזר ומלפפון עם חומוס ואגוזים', 'Carrot & cucumber sticks with hummus and nuts', '🥕', 30, [['carrot', 100], ['cucumber', 100], ['hummus', 50], ['almonds', 20]], 'לחתוך ירקות למקלות.', 'Cut vegetables into sticks.', 5, ['hummus']),
  // Nut-free snacks (tree-nut or peanut allergy)
  M('mb_apple_seeds', 'snack', 'תפוח וגרעיני דלעת', 'Apple & pumpkin seeds', '🍏', 100, [['apple', 160], ['pumpkin_seeds', 20]], 'מוכן לאכילה.', 'Ready to eat.', 1),
  M('mb_yogurt_berries_chia', 'snack', 'יוגורט עם תותים וצ׳יה', 'Yogurt with strawberries & chia', '🍓', 330, [['yogurt_plain', 150], ['strawberries', 100], ['chia', 10]], 'להרכיב בכוס.', 'Assemble in a cup.', 2),
  M('mb_veg_hummus_plain', 'snack', 'מקלות ירקות עם חומוס', 'Vegetable sticks with hummus', '🥕', 20, [['carrot', 100], ['cucumber', 100], ['hummus', 60]], 'לחתוך ירקות ולטבול.', 'Cut the vegetables and dip.', 3),
  M('mb_orange_edamame', 'snack', 'אדממה ותפוז', 'Edamame & an orange', '🫛', 120, [['edamame', 100], ['orange', 150]], 'אדממה מופשרת או מוכנה, עם תפוז.', 'Thawed or ready edamame with an orange.', 2),
  M('mb_orange_hazelnut', 'snack', 'תפוז ואגוזי לוז', 'Orange & hazelnuts', '🍊', 35, [['orange', 150], ['hazelnuts', 25]], 'לקלף וליהנות.', 'Peel and enjoy.', 2),
];

for (const m of MENU_MEALS) { addLangs(m.name, (c) => c.menu?.[m.id]?.[0]); addLangs(m.prep, (c) => c.menu?.[m.id]?.[1]); }

const SLOTS = [['breakfast', 0.25], ['lunch', 0.32], ['dinner', 0.30], ['snack', 0.13]];
const DAY_NAMES = { he: ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
// The weekday of a date in a sentence: Hebrew and English from the table above (Hebrew without "יום",
// which the sentence already has), other languages from Intl.
const dayName = (date, dow) => (l) => (DAY_NAMES[l] ? DAY_NAMES[l][dow]
  : new Intl.DateTimeFormat(LANGS[l]?.date || 'en-GB', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)));

export function excludedIds(rules, requests = {}, profile = {}) {
  const out = new Set((requests.remove || []));
  for (const g of rules.exclude || []) for (const id of EXCLUDE_GROUPS[g] || []) out.add(id);
  const cond = conditionFoodRules(profile.conditions || []);
  for (const id of cond.exclude) out.add(id);
  // Foods flagged for caution (e.g. tuna in pregnancy, leafy greens with warfarin) are not put into a generated menu.
  for (const id of Object.keys(cond.caution || {})) if (!cond.menuOk?.has(id)) out.add(id);
  return out;
}
const tags = (id) => FOOD_MAP[id]?.tags || [];
const VEG = (id) => tags(id).includes('fv') && ['vegetables', 'starchy', 'legumes'].includes(FOOD_MAP[id].group);
const FRUIT = (id) => tags(id).includes('fv') && FOOD_MAP[id].group === 'fruits' && id !== 'avocado';
export const DAILY_CHECK = {
  legume: (items) => items.some((i) => tags(i.foodId).includes('legume')),
  wholegrain: (items) => items.some((i) => tags(i.foodId).includes('wholegrain')),
  vegetable: (items) => items.some((i) => VEG(i.foodId) && !tags(i.foodId).includes('legume')),
  fruit: (items) => items.some((i) => FRUIT(i.foodId)),
  nuts: (items) => items.filter((i) => tags(i.foodId).includes('nut') || tags(i.foodId).includes('seed')).reduce((a, i) => a + i.grams, 0) >= 20,
  oliveoil: (items) => items.some((i) => i.foodId === 'evoo'),
};

function kosherOk(items) {
  return !(items.some((i) => MEAT.has(i.foodId)) && items.some((i) => isDairy(i.foodId)));
}
function mealOk(meal, excluded, profile) {
  return meal.items.every((i) => !excluded.has(i.foodId) && foodIsAllowed(FOOD_MAP[i.foodId], profile));
}
function scale(meal, target) {
  const kcal = sumItems(meal.items).kcal || 1;
  const f = Math.max(0.7, Math.min(1.6, target / kcal));
  return { ...meal, targetKcal: target, items: meal.items.map((i) => ({ ...i, grams: roundGrams(['lemon_juice', 'garlic'].includes(i.foodId) ? i.grams : i.grams * f) })) };
}
const nextSunday = (from = new Date()) => { const d = new Date(Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())); const add = (7 - d.getUTCDay()) % 7; return new Date(d.getTime() + add * 86400000).toISOString().slice(0, 10); };

// ── Special requests ─────────────────────────────────────────────────────
export function requestsPrompt(text, lang) {
  return `Interpret these special requests for a weekly menu (Sunday to Saturday). Reply with only JSON:
{"shabbat": boolean (true if a Shabbat meal is wanted), "skip": [{"day": 0-6 (0=Sunday), "slot": "breakfast"|"lunch"|"dinner"|"snack", "reason": string}], "add": [food names in English], "remove": [food names in English], "notes": string (in ${langName(lang)}, anything that could not be applied)}
Requests: """${String(text).slice(0, 1000)}"""`;
}
// Day names in every app language. Arabic needs "ال" or "يوم" in front: "أحد" alone means "anyone", "اثنين" is "two".
const AR_DAY = (w) => new RegExp(`(?:^|[^\\p{L}])(?:[وب]?ال|يوم\\s+)${w}(?![\\p{L}])`, 'iu');
const DAY_RE = [
  [/ראשון|sunday|dimanche|domingo|воскресень[еяю]/i, AR_DAY('[أا]حد')],
  [/שני(?!ים)|monday|lundi|lunes|понедельник/i, AR_DAY('[إا]ثنين')],
  [/שלישי|tuesday|mardi|martes|вторник/i, AR_DAY('ثلاثاء')],
  [/רביעי|wednesday|mercredi|mi[ée]rcoles|сред(?:а|у|ы|е)(?![а-яё])/i, AR_DAY('[أا]ربعاء')],
  [/חמישי|thursday|jeudi|jueves|четверг/i, AR_DAY('خميس')],
  [/שישי|friday|vendredi|viernes|пятниц/i, AR_DAY('جمع[ةه]')],
  [/שבת(?!ות)|saturday|samedi|s[áa]bado|суббот/i, AR_DAY('سبت')],
].map((res) => ({ test: (x) => res.some((re) => re.test(x)) }));
const SHABBAT = /שבת|shabbat|sabbath|chabbat|sabbat|shabat|шаббат|шабат|شبات|شابات|السبت اليهودي/i;
const EVENT = /אירוע|מסעדה|בחוץ|חתונה|event|eating out|restaurant|wedding|party|[ée]v[ée]nement|resto|mariage|f[êe]te|soir[ée]e|dehors|invit[ée]|evento|restaurante|boda|fiesta|fuera|comida fuera|мероприяти|ресторан|свадьб|праздник|вечеринк|в гостях|кафе|مناسب[ةه]|مطعم|عرس|زفاف|حفل|عزوم[ةه]|خارج البيت|برا البيت/i;
const LUNCH = /צהריים|lunch|d[ée]jeuner|almuerzo|обед|غداء|غدا(?![\p{L}])/iu; // tested with "petit-déjeuner" removed
const BREAKFAST = /בוקר|breakfast|petit[- ]d[ée]jeuner|desayuno|завтрак|فطور|[إا]فطار/i;
// Request words count only as whole words, so "sin" is not found in "raisins", "skip" in "skipjack" or "без" in
// "безлактозное". Hebrew and Arabic words may carry "and" (ו, و), "so" (ف) or "with" (ب) in front.
const REQ_WORD = (words) => new RegExp(String.raw`(?:^|[^\p{L}])(?:[וש]|[وفب])?(?:${words})(?![\p{L}])\s*(.+)`, 'iu');
const REMOVE = REQ_WORD([
  'בלי|ללא|להוריד|להוציא',
  'without|no|remove[sd]?|skip(?:s|ped|ping)?',
  'sans|pas de|enl[eè]ve[rz]?|retire[rz]?|supprime[rz]?|[ée]vite[rz]?',
  'sin|quit(?:ar|a|e)|elimin(?:ar|a|e)|evit(?:ar|a|e)|nada de',
  'без|убрать|убери(?:те)?|исключить|исключи(?:те)?|не надо|не хочу',
  'بدون|بلا|احذف(?:ي|وا)?|[أا]زل|[إا]زال[ةه]|شيل(?:ي|وا)?|من غير',
].join('|'));
// French "pas d'œufs" runs straight into the food.
const REMOVE_ELIDED = /(?:^|[^\p{L}])pas d['’](.+)/iu;
const ADD = REQ_WORD([
  'להוסיף|יותר|תוסיף',
  'add(?:s|ed|ing)?|more|include[sd]?|including',
  'ajoute[rz]?|plus de|davantage|inclu(?:re|ez|s)',
  'a[ñn]ad(?:ir|e|a)|agreg(?:ar|a|ue)|m[áa]s|inclu(?:ir|ye|ya)',
  'добавить|добавь(?:те)?|больше|включить|включи(?:те)?',
  '[أا]ضف|[أا]ضيف(?:ي|وا)|[إا]ضاف[ةه]|[أا]كثر|المزيد|زياد[ةه]|زو[ّ]?د(?:ي|وا)?',
].join('|'));
/** Rule-based request reader (works without AI). `lang` adds that language's food names. */
export function parseRequestsRules(text = '', lang) {
  const t = String(text);
  const out = { shabbat: SHABBAT.test(t), skip: [], add: [], remove: [], notes: '' };
  for (const part of t.split(/[,.;\n،؛]|\sו(?=ב?יום)|\sو(?=يوم)/)) {
    if (EVENT.test(part)) {
      const day = DAY_RE.findIndex((re) => re.test(part));
      const lunch = LUNCH.test(part.replace(/petit[- ]d[ée]jeuner/gi, ' '));
      if (day >= 0) out.skip.push({ day, slot: lunch ? 'lunch' : BREAKFAST.test(part) ? 'breakfast' : 'dinner', reason: part.trim() });
    }
    const rem = part.match(REMOVE) || part.match(REMOVE_ELIDED);
    const addM = part.match(ADD);
    if (rem) out.remove.push(...findFoods(rem[1], lang));
    else if (addM) out.add.push(...findFoods(addM[1], lang));
  }
  return out;
}
export function normalizeRequests(r = {}, lang) {
  const ids = (arr) => [...new Set((arr || []).flatMap((x) => (FOOD_MAP[x] ? [x] : findFoods(String(x), lang))))];
  return {
    shabbat: Boolean(r.shabbat), notes: r.notes || '',
    skip: (r.skip || []).filter((s) => Number.isInteger(s.day) && s.day >= 0 && s.day <= 6 && ['breakfast', 'lunch', 'dinner', 'snack'].includes(s.slot)),
    add: ids(r.add), remove: ids(r.remove),
  };
}

/**
 * Build the week. Returns { plan (compatible with the app's plan format), days[] with fibre/checks,
 * alternatives, shopping (by department), plants, qa[], notes[] }.
 */
export function buildWeeklyMenu({ rules = DEFAULT_MENU_RULES, profile = {}, kcalTarget = 2000, requests = {}, startDate, seed = Date.now(), lang } = {}) {
  const R = { ...DEFAULT_MENU_RULES, ...rules };
  const req = normalizeRequests(requests, lang || profile.lang);
  profile = { ...effectiveProfile(profile), menuKosher: R.kosher === true };
  const rand = rng(seed);
  const excluded = excludedIds(R, req, profile);
  const start = startDate || nextSunday();
  const allowed = MENU_MEALS.filter((m) => mealOk(m, excluded, profile) && (!R.kosher || kosherOk(m.items)) && (!R.simplePrep || m.minutes <= (R.maxMinutes || 25)));
  const notes = [];
  const conds = profile.conditions || [];
  if (conds.includes('pregnancy') || conds.includes('breastfeeding')) notes.push(msg('mb_pregnancyFish'));
  if (conds.includes('warfarin')) notes.push(msg('mb_warfarin'));
  const used = {};
  const days = [];
  for (let d = 0; d < 7; d++) {
    const date = new Date(new Date(`${start}T00:00:00Z`).getTime() + d * 86400000).toISOString().slice(0, 10);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    const meals = [];
    for (const [slot, frac] of SLOTS) {
      const skip = req.skip.find((s) => s.day === dow && s.slot === slot);
      if (skip) { meals.push({ id: `skip-${d}-${slot}`, slot, skipped: true, reason: skip.reason, name: msg('mb_skipName'), items: [] }); continue; }
      let pool = allowed.filter((m) => m.slot === slot && !m.shabbat);
      if (req.shabbat && dow === 5 && slot === 'dinner') { const sh = allowed.find((m) => m.shabbat); if (sh) pool = [sh]; }
      if (dow === 6 && slot === 'lunch' && req.shabbat) pool = pool.filter((m) => m.cold) .length ? pool.filter((m) => m.cold) : pool; // Shabbat lunch: no cooking
      // Fibre-aware choice: projected day fibre = fibre so far + this meal (scaled) + a typical share for the remaining slots.
      const soFar = sumItems(meals.flatMap((x) => x.items)).fiber;
      const fracLeft = SLOTS.slice(SLOTS.findIndex(([sl]) => sl === slot) + 1).reduce((a, [, fr]) => a + fr, 0);
      const mid = (R.fiberMin + R.fiberMax) / 2;
      const fiberOf = (m) => { const n = sumItems(m.items); return n.kcal ? (n.fiber * kcalTarget * frac) / n.kcal : 0; };
      const fiberPenalty = (m) => { const proj = soFar + fiberOf(m) + fracLeft * mid; return proj > R.fiberMax ? (proj - R.fiberMax) * 0.9 : proj < R.fiberMin ? (R.fiberMin - proj) * 0.5 : 0; };
      const score = (m) => -fiberPenalty(m) + (R.favorites || []).filter((f) => m.fav.includes(f)).length * 2
        + m.items.filter((i) => req.add.includes(i.foodId)).length * 4
        - (used[m.id] || 0) * 3 - (days[d - 1]?.meals.some((x) => x.templateId === m.id) ? 8 : 0) + rand() * 2.5
        + (hasFish(m.items) ? fishBonus() : 0);
      // Fish about twice a week (Mediterranean pattern), spread out, for people who eat it.
      function fishBonus() {
        const fishSoFar = days.flatMap((x) => x.meals).concat(meals).filter((x) => hasFish(x.items || [])).length;
        if (meals.some((x) => hasFish(x.items || []))) return -8; // at most one fish meal a day
        if (fishSoFar >= (R.fishPerWeek || 0)) return -8;
        const due = Math.round(((R.fishPerWeek || 0) * (d + 1)) / 7); // fish meals expected by the end of this day
        const yesterday = days[d - 1]?.meals.some((x) => hasFish(x.items || []));
        if (yesterday) return -8; // not on consecutive days
        return fishSoFar < due ? 7 : -2;
      }
      const pick = pool.sort((a, b) => score(b) - score(a))[0];
      if (!pick) { notes.push(msg('mb_noMeal', { slot: (l) => msgIn(l, `slot_${slot}`), day: dayName(date, dow) })); continue; }
      used[pick.id] = (used[pick.id] || 0) + 1;
      const meal = scale({ ...pick, id: `${pick.id}-${d}`, templateId: pick.id, adaptations: [] }, kcalTarget * frac);
      const altPick = pool.filter((m) => m.id !== pick.id).sort((a, b) => score(b) - score(a))[0];
      meal.alternative = altPick ? scale({ ...altPick, id: `${altPick.id}-alt-${d}`, templateId: altPick.id }, kcalTarget * frac) : null;
      meals.push(meal);
    }
    let day = { date, dow, meals };
    const finalize = (dy) => { ensureDaily(dy, R, excluded, profile); tuneFiber(dy, R, excluded, profile); return dy; };
    const snapshot = JSON.stringify(day);
    let base = JSON.parse(snapshot);
    day = finalize(day);
    // Still outside the fibre range after trimming? Swap the meal that pushes it most for a lower/higher-fibre option.
    for (let attempt = 0; attempt < 4; attempt++) {
      const f = sumItems(day.meals.flatMap((m) => m.items)).fiber;
      if (f >= R.fiberMin && f <= R.fiberMax) break;
      const fresh = JSON.parse(snapshot);
      const tooHigh = f > R.fiberMax;
      const fiberOfMeal = (m) => sumItems(m.items).fiber;
      const target = fresh.meals.filter((m) => !m.skipped && !m.shabbat).sort((a, b) => (tooHigh ? fiberOfMeal(b) - fiberOfMeal(a) : fiberOfMeal(a) - fiberOfMeal(b)))[attempt % 3];
      if (!target) break;
      const frac = SLOTS.find(([sl]) => sl === target.slot)[1];
      const options = allowed.filter((m) => m.slot === target.slot && !m.shabbat && m.id !== target.templateId)
        .map((m) => scale({ ...m, id: `${m.id}-${d}`, templateId: m.id, adaptations: [] }, kcalTarget * frac))
        .filter((m) => (tooHigh ? fiberOfMeal(m) < fiberOfMeal(target) : fiberOfMeal(m) > fiberOfMeal(target)))
        .sort((a, b) => (tooHigh ? fiberOfMeal(a) - fiberOfMeal(b) : fiberOfMeal(b) - fiberOfMeal(a)));
      if (!options.length) continue;
      const idx = fresh.meals.indexOf(target);
      fresh.meals[idx] = { ...options[0], alternative: target.alternative && target.alternative.templateId !== options[0].templateId ? target.alternative : scale({ ...target, id: `${target.templateId}-alt-${d}` }, kcalTarget * frac) };
      base = JSON.parse(JSON.stringify(fresh));
      day = finalize(fresh);
    }
    topUpEnergy(day, dayEnergy(day, kcalTarget), excluded, profile, R);
    day.base = base;
    days.push(day);
  }
  return { ...summarize(days, R, excluded, start, seed), notes, requests: req, rules: R,
    context: { excluded: [...excluded], profile, kcalTarget } };
}

// Results, checks and shopping list for a finished week (also re-run after a meal is swapped).
function summarize(days, R, excluded, start, seed) {
  const all = days.flatMap((d) => d.meals.flatMap((m) => m.items));
  for (const day of days) {
    const items = day.meals.flatMap((m) => m.items);
    day.fiber = Math.round(sumItems(items).fiber);
    day.kcal = Math.round(sumItems(items).kcal);
    day.fiberOk = day.fiber >= R.fiberMin && day.fiber <= R.fiberMax;
    day.missing = (R.daily || []).filter((k) => !DAILY_CHECK[k](items));
  }
  const plants = indicators(all).plantCount;
  const plan = { kind: 'weekly-menu', startDate: start, createdAt: new Date().toISOString(), seed, days: days.map((d) => ({ date: d.date, meals: d.meals.filter((m) => !m.skipped) })) };
  const shopping = departments(shoppingList(plan));
  const forbidden = all.filter((i) => excluded.has(i.foodId));
  const shopIds = Object.values(shopping).flat().map((e) => e.foodId);
  const qa = [
    { key: 'noForbidden', ok: forbidden.length === 0, detail: [...new Set(forbidden.map((i) => i.foodId))] },
    { key: 'fiberRange', ok: days.every((d) => d.fiberOk), detail: days.filter((d) => !d.fiberOk).map((d) => `${d.date}: ${d.fiber} g`) },
    { key: 'dailyFoods', ok: days.every((d) => !d.missing.length), detail: days.filter((d) => d.missing.length).map((d) => `${d.date}: ${d.missing.join(', ')}`) },
    { key: 'shoppingUsed', ok: shopIds.every((id) => all.some((i) => i.foodId === id)), detail: [] },
    ...(R.kosher ? [{ key: 'kosher', ok: days.every((d) => d.meals.every((m) => kosherOk(m.items))), detail: [] }] : []),
  ];
  const fishPerDay = days.map((d) => d.meals.filter((m) => hasFish(m.items || [])).length);
  if (fishPerDay.some(Boolean)) qa.push({ key: 'fishSpread', ok: fishPerDay.every((n) => n <= 1) && fishPerDay.reduce((a, b) => a + b, 0) <= (R.fishPerWeek || 2) + 1,
    detail: days.filter((d, i) => fishPerDay[i] > 1).map((d) => d.date) });
  return { plan, days, plants, shopping, qa };
}

/**
 * Swap one meal with its alternative (the old meal becomes the new alternative, so it can be swapped back).
 * The day is re-balanced (daily groups, fibre) and fibre, checks and the shopping list are recalculated.
 */
export function swapMeal(result, dayIndex, mealIndex) {
  const r = structuredClone(result);
  const base = r.days[dayIndex]?.base;
  const bm = base?.meals[mealIndex];
  if (!bm || !bm.alternative) return result;
  const { alternative, ...rest } = bm;
  base.meals[mealIndex] = { ...alternative, id: `${alternative.templateId}-${dayIndex}`, alternative: { ...rest, id: `${rest.templateId}-alt-${dayIndex}` } };
  const excluded = new Set(r.context.excluded);
  const { profile, kcalTarget } = r.context;
  const day = structuredClone(base);
  ensureDaily(day, r.rules, excluded, profile);
  tuneFiber(day, r.rules, excluded, profile);
  topUpEnergy(day, dayEnergy(day, kcalTarget), excluded, profile, r.rules);
  day.base = base;
  r.days[dayIndex] = day;
  return { ...r, ...summarize(r.days, r.rules, excluded, r.plan.startDate, r.plan.seed) };
}
// Energy target for a day, minus the share of slots skipped for an event.
function dayEnergy(day, kcalTarget) {
  return kcalTarget * (1 - day.meals.filter((m) => m.skipped).reduce((a, m) => a + (SLOTS.find(([sl]) => sl === m.slot)?.[1] || 0), 0));
}

// Batch cooking: legumes, grains and roasting vegetables in two sessions, because cooked food keeps
// 3–4 days in the fridge (USDA FSIS leftovers guidance). Session 1 covers the menu's first four days, session 2 the last three.
const BATCH = new Set(['lentils', 'chickpeas', 'white_beans', 'black_beans', 'kidney_beans', 'bulgur', 'quinoa', 'brown_rice', 'white_rice',
  'buckwheat', 'barley', 'ww_pasta', 'white_pasta', 'sweet_potato', 'potato']);
export function prepPlan(result) {
  const ratio = {};
  for (const e of Object.values(result.shopping).flat()) if (e.dry && e.grams) ratio[e.foodId] = e.purchaseGrams / e.grams;
  const sessions = [{ key: 'first', days: [0, 1, 2, 3], items: {} }, { key: 'second', days: [4, 5, 6], items: {} }];
  result.days.forEach((d, di) => {
    const s = sessions.find((x) => x.days.includes(di));
    for (const m of d.meals) for (const i of m.items || []) if (BATCH.has(i.foodId)) s.items[i.foodId] = (s.items[i.foodId] || 0) + i.grams;
  });
  return sessions.map((s) => ({
    key: s.key, dates: s.days.map((i) => result.days[i]?.date).filter(Boolean),
    items: Object.entries(s.items).sort((a, b) => b[1] - a[1]).map(([foodId, grams]) => ({
      foodId, cookedGrams: Math.round(grams / 10) * 10, dryGrams: ratio[foodId] ? Math.round((grams * ratio[foodId]) / 10) * 10 : null,
    })),
  })).filter((s) => s.items.length);
}

// Add what a day is missing (respecting exclusions and kosher rules).
const BOOST = {
  legume: [['chickpeas', 60, 'lunch'], ['lentils', 80, 'lunch'], ['hummus', 40, 'snack']],
  wholegrain: [['rye_bread', 32, 'lunch'], ['ww_bread', 32, 'lunch'], ['oats', 30, 'breakfast']],
  vegetable: [['tomato', 100, 'lunch'], ['cucumber', 100, 'lunch'], ['carrot', 80, 'snack']],
  fruit: [['apple', 150, 'snack'], ['orange', 150, 'snack'], ['kiwi', 70, 'snack']],
  nuts: [['almonds', 20, 'snack'], ['walnuts', 20, 'snack'], ['pumpkin_seeds', 15, 'snack']],
  oliveoil: [['evoo', 7, 'lunch'], ['evoo', 7, 'dinner']],
};
function addTo(day, slot, foodId, grams, excluded, profile) {
  if (excluded.has(foodId) || !foodIsAllowed(FOOD_MAP[foodId], profile)) return false;
  const meal = day.meals.find((m) => m.slot === slot && !m.skipped) || day.meals.find((m) => !m.skipped);
  if (!meal) return false;
  const next = [...meal.items, { foodId, grams }];
  if (profile.menuKosher && !kosherOk(next)) return false;
  const ex = meal.items.find((i) => i.foodId === foodId);
  if (ex) ex.grams += grams; else meal.items.push({ foodId, grams });
  return true;
}
function ensureDaily(day, R, excluded, profile) {
  for (const k of R.daily || []) {
    const items = () => day.meals.flatMap((m) => m.items);
    if (DAILY_CHECK[k](items())) continue;
    for (const [id, g, slot] of BOOST[k] || []) {
      if (k === 'nuts') {
        const have = items().filter((i) => tags(i.foodId).includes('nut') || tags(i.foodId).includes('seed')).reduce((a, i) => a + i.grams, 0);
        if (addTo(day, slot, id, Math.max(10, 20 - have), excluded, profile)) break;
      } else if (addTo(day, slot, id, g, excluded, profile)) break;
    }
  }
}
function tuneFiber(day, R, excluded, profile) {
  const fiber = () => sumItems(day.meals.flatMap((m) => m.items)).fiber;
  const target = (R.fiberMin + R.fiberMax) / 2;
  for (let k = 0; k < 6 && fiber() < R.fiberMin; k++) {
    const adds = [['chia', 10, 'breakfast'], ['chickpeas', 50, 'lunch'], ['raspberries', 80, 'snack'], ['flax', 7, 'breakfast'], ['lentils', 60, 'dinner']];
    const [id, g, slot] = adds[k % adds.length];
    addTo(day, slot, id, g, excluded, profile);
  }
  // Too much fibre: trim the highest-fibre items step by step (never below half their original amount).
  const orig = new Map(day.meals.flatMap((m) => m.items).map((i) => [i, i.grams]));
  for (let k = 0; k < 30 && fiber() > R.fiberMax; k++) {
    const all = day.meals.flatMap((m) => m.items).filter((i) => !['evoo', 'lemon_juice', 'garlic'].includes(i.foodId) && i.grams > (orig.get(i) || i.grams) * 0.45 + 1);
    const top = all.sort((a, b) => sumItems([b]).fiber - sumItems([a]).fiber)[0];
    if (!top) break;
    top.grams = roundGrams(Math.max((orig.get(top) || top.grams) * 0.45, top.grams * 0.85));
  }
}

/** Keep energy near the target after fibre tuning, using low-fibre foods that fit the rules. */
function topUpEnergy(day, kcalTarget, excluded, profile, R) {
  const kcal = () => sumItems(day.meals.flatMap((m) => m.items)).kcal;
  const fiber = () => sumItems(day.meals.flatMap((m) => m.items)).fiber;
  const adds = [['evoo', 7, 'lunch'], ['eggs', 50, 'breakfast'], ['greek_yogurt', 100, 'snack'], ['evoo', 7, 'dinner'], ['tahini', 10, 'lunch'], ['cottage', 80, 'breakfast'], ['tofu', 60, 'dinner']];
  for (let k = 0; k < adds.length * 2 && kcal() < kcalTarget * 0.9; k++) {
    const [id, g, slot] = adds[k % adds.length];
    const before = fiber();
    if (addTo(day, slot, id, g, excluded, profile) && fiber() > R.fiberMax) {
      const meal = day.meals.find((m) => m.items.some((i) => i.foodId === id)); const it = meal.items.find((i) => i.foodId === id);
      it.grams -= g; if (it.grams <= 0) meal.items.splice(meal.items.indexOf(it), 1);
      if (fiber() !== before) break;
    }
  }
}

const DEPT = {
  vegetables: 'produce', fruits: 'produce', starchy: 'produce', legumes: 'legumes', grains: 'grains', dairy: 'dairy', fermented: 'dairy',
  nuts: 'nuts', seeds: 'nuts', fats: 'pantry', other: 'pantry', drinks: 'pantry', protein: 'protein',
};
function departments(groups) {
  const out = {};
  for (const [g, items] of Object.entries(groups)) {
    for (const e of items) {
      const dept = e.foodId === 'eggs' ? 'dairy' : (DEPT[g] || 'pantry');
      (out[dept] = out[dept] || []).push(e);
    }
  }
  return out;
}

export { DAY_NAMES, nextSunday };
