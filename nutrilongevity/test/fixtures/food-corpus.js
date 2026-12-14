// Everyday food phrases with the expected database food.
// null = the database has no such food: the parser must NOT match it to a different food (a wrong match is worse than none).
// '*' = several matches are acceptable (not scored).
export const CORPUS = [
  // Bread & grains
  ['לחם מלא', 'ww_bread'], ['לחם שיפון', 'rye_bread'], ['לחם לבן', 'white_bread'], ['לחם', 'white_bread'], ['פיתה', 'pita_white'],
  ['פיתה מלאה', 'pita_ww'], ['לחמניה', 'hamburger_bun'], ['קרואסון', 'croissant'], ['אורז', 'white_rice'], ['אורז מלא', 'brown_rice'],
  ['פסטה', 'white_pasta'], ['פסטה מלאה', 'ww_pasta'], ['קוסקוס', null], ['פתיתים', null], ['בורגול', 'bulgur'], ['קינואה', 'quinoa'],
  ['כוסמת', 'buckwheat'], ['שיבולת שועל', 'oats'], ['קורנפלקס', null], ['גרנולה', 'granola'], ['פריכיות', null], ['קרקרים', null], ['תירס', 'corn'],
  // Dairy & alternatives
  ['חלב', 'milk'], ['חלב סויה', 'soy_milk'], ['משקה סויה', 'soy_milk'], ['חלב שקדים', 'almond_milk'], ['משקה שיבולת שועל', 'oat_drink'], ['חלב שיבולת שועל', 'oat_drink'],
  ['חלב אורז', null], ['חלב קוקוס', null], ['יוגורט', 'yogurt_plain'], ['יוגורט יווני', 'greek_yogurt'], ['יוגורט סויה', 'soy_yogurt'],
  ['קוטג׳', 'cottage'], ['גבינה לבנה', null], ['גבינה צהובה', 'cheese_yellow'], ['בולגרית', 'feta'], ['פטה', 'feta'], ['לבנה', null],
  ['שמנת', null], ['חמאה', 'butter'], ['קפיר', 'kefir'], ['מילקי', null], ['שוקו', null],
  // Protein
  ['חזה עוף', 'chicken'], ['עוף', 'chicken'], ['שניצל', null], ['קציצות', null], ['בשר טחון', 'beef_ground'], ['סטייק', null],
  ['נקניקיה', 'hot_dog'], ['פסטרמה', 'deli_turkey'], ['שווארמה', null], ['טונה', 'tuna'], ['סלמון', 'salmon'], ['סרדינים', 'sardines'],
  ['ביצה', 'eggs'], ['חביתה', 'eggs'], ['ביצה קשה', 'eggs'], ['טופו', 'tofu'], ['אדממה', 'edamame'],
  // Legumes
  ['עדשים', 'lentils'], ['חומוס', 'hummus'], ['גרגרי חומוס', 'chickpeas'], ['שעועית לבנה', 'white_beans'], ['שעועית שחורה', 'black_beans'],
  ['שעועית אדומה', 'kidney_beans'], ['שעועית ירוקה', null], ['אפונה', 'green_peas'], ['פלאפל', null], ['טחינה', 'tahini'],
  // Vegetables
  ['עגבנייה', 'tomato'], ['מלפפון', 'cucumber'], ['גזר', 'carrot'], ['פלפל אדום', 'red_pepper'], ['בצל', 'onion'], ['שום', 'garlic'],
  ['ברוקולי', 'broccoli'], ['כרובית', 'cauliflower'], ['כרוב סגול', 'red_cabbage'], ['חסה', 'romaine'], ['תרד', 'spinach'], ['רוקט', 'arugula'],
  ['קישוא', 'zucchini'], ['חציל', 'eggplant'], ['פטריות', 'mushrooms'], ['סלק', 'beetroot'], ['תפוח אדמה', 'potato'], ['בטטה', 'sweet_potato'],
  ['צ׳יפס', 'fries'], ['כרוב כבוש', 'sauerkraut'], ['חמוצים', null], ['זיתים', 'olives'], ['אבוקדו', 'avocado'],
  // Fruit
  ['תפוח', 'apple'], ['תפוח עץ', 'apple'], ['בננה', 'banana'], ['תפוז', 'orange'], ['קלמנטינה', 'mandarin'], ['אבטיח', 'watermelon'], ['מלון', null],
  ['ענבים', 'grapes'], ['מנגו', 'mango'], ['אגס', 'pear'], ['תותים', 'strawberries'], ['אוכמניות', 'blueberries'], ['קיווי', 'kiwi'], ['רימון', 'pomegranate'],
  ['תמרים', 'dates'], ['שזיפים מיובשים', 'prunes'], ['שזיף', null], ['אפרסק', null], ['מיץ תפוזים', 'orange_juice'], ['מיץ תפוחים', null],
  ['מיץ לימון', 'lemon_juice'], ['צימוקים', null],
  // Nuts & seeds
  ['שקדים', 'almonds'], ['אגוזי מלך', 'walnuts'], ['בוטנים', null], ['חמאת בוטנים', 'peanut_butter'], ['במבה', null], ['קשיו', null],
  ['פיסטוקים', 'pistachios'], ['גרעינים', null], ['גרעיני דלעת', 'pumpkin_seeds'], ['צ׳יה', 'chia'], ['פשתן', 'flax'],
  // Sweets & snacks
  ['שוקולד', null], ['שוקולד מריר', 'dark_chocolate'], ['שוקולד חלב', null], ['נוטלה', 'choc_spread'], ['ממרח שוקולד', 'choc_spread'],
  ['עוגיות', 'cookies'], ['עוגה', null], ['גלידה', 'ice_cream'], ['ריבה', 'jam'], ['דבש', 'honey'], ['סוכר', 'sugar'], ['ביסלי', null],
  ['חטיף חלבון', null], ['אבקת חלבון', 'whey'], ['בורקס', null], ['פיצה', 'pizza'],
  // Drinks & fats
  ['קפה', 'coffee'], ['תה ירוק', 'green_tea'], ['תה', '*'], ['קולה', 'cola'], ['קולה זירו', 'diet_cola'], ['דיאט קולה', 'diet_cola'], ['מים', 'water'],
  ['בירה', null], ['יין', null], ['שמן זית', 'evoo'], ['שמן קנולה', 'canola_oil'],
  // English
  ['soy milk', 'soy_milk'], ['oat milk', 'oat_drink'], ['oat drink', 'oat_drink'], ['rice milk', null], ['coconut milk', null], ['green beans', null], ['peanuts', null],
  ['apple juice', null], ['melon', null], ['plum', null], ['raisins', null], ['schnitzel', null], ['steak', null], ['cornflakes', null],
  ['bread', 'white_bread'], ['brown rice', 'brown_rice'], ['chicken breast', 'chicken'], ['greek yogurt', 'greek_yogurt'], ['cottage cheese', 'cottage'],
  ['cream cheese', null], ['sweet potato', 'sweet_potato'], ['peanut butter', 'peanut_butter'], ['dark chocolate', 'dark_chocolate'],
  ['milk chocolate', null], ['ice cream', 'ice_cream'], ['orange juice', 'orange_juice'], ['black tea', null], ['whole wheat pasta', 'ww_pasta'],
];
