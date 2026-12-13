// Everyday food phrases in French, Spanish, Russian and Arabic, with the expected database food.
// Same rules as food-corpus.js: null = the database has no such food, so the parser must NOT match it to a
// different one (a wrong match is worse than none); '*' = several matches are acceptable (not scored).
export const INTL = {
  fr: [
    // Bread & grains
    ['pain complet', 'ww_bread'], ['pain de seigle', 'rye_bread'], ['pain blanc', 'white_bread'], ['pain', 'white_bread'], ['baguette', 'white_bread'],
    ['pita', 'pita_white'], ['pita complète', 'pita_ww'], ['pain à hamburger', 'hamburger_bun'], ['croissant', 'croissant'], ['riz', 'white_rice'],
    ['riz complet', 'brown_rice'], ['pâtes', 'white_pasta'], ['pâtes complètes', 'ww_pasta'], ['couscous', null], ['boulgour', 'bulgur'],
    ['quinoa', 'quinoa'], ['sarrasin', 'buckwheat'], ["flocons d'avoine", 'oats'], ['granola', 'granola'], ['muesli', 'granola'],
    ['galettes de riz', null], ['maïs', 'corn'], ['orge', 'barley'],
    // Dairy & alternatives
    ['lait', 'milk'], ['lait de soja', 'soy_milk'], ['boisson au soja', 'soy_milk'], ["lait d'amande", 'almond_milk'], ["boisson à l'avoine", 'oat_drink'],
    ["lait d'avoine", 'oat_drink'], ['lait de riz', null], ['lait de coco', null], ['yaourt', 'yogurt_plain'], ['yaourt grec', 'greek_yogurt'],
    ['yaourt au soja', 'soy_yogurt'], ['yaourt aux fruits', 'yogurt_fruit'], ['fromage blanc', null], ['emmental', 'cheese_yellow'], ['feta', 'feta'],
    ['crème fraîche', null], ['beurre', 'butter'], ['kéfir', 'kefir'],
    // Protein
    ['blanc de poulet', 'chicken'], ['poulet', 'chicken'], ['escalope panée', null], ['boulettes', null], ['bœuf haché', 'beef_ground'],
    ['saucisse', 'hot_dog'], ['blanc de dinde', 'deli_turkey'], ['thon', 'tuna'], ['saumon', 'salmon'], ['sardines', 'sardines'], ['cabillaud', 'cod'],
    ['œuf', 'eggs'], ['oeufs', 'eggs'], ['omelette', 'eggs'], ['œuf dur', 'eggs'], ['tofu', 'tofu'], ['edamame', 'edamame'],
    // Legumes
    ['lentilles', 'lentils'], ['houmous', 'hummus'], ['pois chiches', 'chickpeas'], ['haricots blancs', 'white_beans'], ['haricots noirs', 'black_beans'],
    ['haricots rouges', 'kidney_beans'], ['haricots verts', null], ['petits pois', 'green_peas'], ['falafel', null], ['tahini', 'tahini'],
    // Vegetables
    ['tomate', 'tomato'], ['concombre', 'cucumber'], ['carotte', 'carrot'], ['poivron rouge', 'red_pepper'], ['oignon', 'onion'], ['ail', 'garlic'],
    ['brocoli', 'broccoli'], ['chou-fleur', 'cauliflower'], ['chou rouge', 'red_cabbage'], ['laitue', 'romaine'], ['épinards', 'spinach'],
    ['epinards', 'spinach'], ['roquette', 'arugula'], ['courgette', 'zucchini'], ['aubergine', 'eggplant'], ['champignons', 'mushrooms'],
    ['betterave', 'beetroot'], ['pomme de terre', 'potato'], ['pommes de terre', 'potato'], ['patate douce', 'sweet_potato'], ['frites', 'fries'],
    ['choucroute', 'sauerkraut'], ['cornichons', null], ['olives', 'olives'], ['avocat', 'avocado'], ['poireau', 'leek'], ['asperges', 'asparagus'],
    ['chou kale', 'kale'], ['persil', 'parsley'], ['chips', 'chips'],
    // Fruit
    ['pomme', 'apple'], ['banane', 'banana'], ['orange', 'orange'], ['clémentine', 'mandarin'], ['pastèque', 'watermelon'], ['melon', null],
    ['raisin', 'grapes'], ['mangue', 'mango'], ['poire', 'pear'], ['fraises', 'strawberries'], ['framboises', 'raspberries'], ['cerises', 'cherries'],
    ['myrtilles', 'blueberries'], ['kiwi', 'kiwi'], ['grenade', 'pomegranate'], ['dattes', 'dates'], ['pruneaux', 'prunes'], ['figues sèches', 'figs_dried'],
    ['prune', null], ['prunes', null], ['pêche', null], ["jus d'orange", 'orange_juice'], ['jus de pomme', null], ['jus de citron', 'lemon_juice'],
    ['raisins secs', null], ['compote de pommes', null],
    // Nuts & seeds
    ['amandes', 'almonds'], ['noix', 'walnuts'], ['noisettes', 'hazelnuts'], ['cacahuètes', null], ['beurre de cacahuète', 'peanut_butter'],
    ['noix de cajou', null], ['noix de coco', null], ['pistaches', 'pistachios'], ['graines de courge', 'pumpkin_seeds'], ['graines de chia', 'chia'],
    ['graines de lin', 'flax'],
    // Sweets & snacks
    ['chocolat', null], ['chocolat noir', 'dark_chocolate'], ['chocolat au lait', null], ['pain au chocolat', null], ['nutella', 'choc_spread'],
    ['pâte à tartiner', 'choc_spread'], ['biscuits', 'cookies'], ['gâteau', null], ['glace', 'ice_cream'], ['confiture', 'jam'], ['miel', 'honey'],
    ['sucre', 'sugar'], ['barre protéinée', null], ['pizza', 'pizza'], ['cacao', 'cocoa'], ['miso', 'miso'], ['kimchi', 'kimchi'],
    // Drinks & fats
    ['café', 'coffee'], ['thé vert', 'green_tea'], ['thé', '*'], ['coca', 'cola'], ['coca zéro', 'diet_cola'], ['eau', 'water'], ['bière', null],
    ['vin', null], ["huile d'olive", 'evoo'], ['huile de colza', 'canola_oil'], ['huile de coco', null],
  ],
  es: [
    // Bread & grains
    ['pan integral', 'ww_bread'], ['pan de centeno', 'rye_bread'], ['pan blanco', 'white_bread'], ['pan', 'white_bread'], ['pita', 'pita_white'],
    ['pan pita integral', 'pita_ww'], ['pan de hamburguesa', 'hamburger_bun'], ['cruasán', 'croissant'], ['croissant', 'croissant'], ['arroz', 'white_rice'],
    ['arroz integral', 'brown_rice'], ['pasta', 'white_pasta'], ['pasta integral', 'ww_pasta'], ['cuscús', null], ['bulgur', 'bulgur'], ['quinoa', 'quinoa'],
    ['trigo sarraceno', 'buckwheat'], ['avena', 'oats'], ['copos de avena', 'oats'], ['granola', 'granola'], ['tortitas de arroz', null], ['maíz', 'corn'],
    ['cebada', 'barley'],
    // Dairy & alternatives
    ['leche', 'milk'], ['leche de soja', 'soy_milk'], ['bebida de soja', 'soy_milk'], ['leche de almendras', 'almond_milk'], ['bebida de avena', 'oat_drink'],
    ['leche de avena', 'oat_drink'], ['leche de arroz', null], ['leche de coco', null], ['yogur', 'yogurt_plain'], ['yogur griego', 'greek_yogurt'],
    ['yogur de soja', 'soy_yogurt'], ['yogur de frutas', 'yogurt_fruit'], ['requesón', 'cottage'], ['queso crema', null], ['queso amarillo', 'cheese_yellow'],
    ['queso feta', 'feta'], ['nata', null], ['mantequilla', 'butter'], ['kéfir', 'kefir'],
    // Protein
    ['pechuga de pollo', 'chicken'], ['pollo', 'chicken'], ['milanesa', null], ['albóndigas', null], ['carne picada', 'beef_ground'], ['bistec', null],
    ['salchicha', 'hot_dog'], ['pechuga de pavo', 'deli_turkey'], ['atún', 'tuna'], ['atun', 'tuna'], ['salmón', 'salmon'], ['sardinas', 'sardines'],
    ['bacalao', 'cod'], ['huevo', 'eggs'], ['huevos', 'eggs'], ['tortilla francesa', 'eggs'], ['huevo duro', 'eggs'], ['tofu', 'tofu'], ['edamame', 'edamame'],
    ['jamón', null],
    // Legumes
    ['lentejas', 'lentils'], ['hummus', 'hummus'], ['garbanzos', 'chickpeas'], ['alubias blancas', 'white_beans'], ['frijoles negros', 'black_beans'],
    ['frijoles rojos', 'kidney_beans'], ['judías verdes', null], ['guisantes', 'green_peas'], ['falafel', null], ['tahini', 'tahini'],
    // Vegetables
    ['tomate', 'tomato'], ['pepino', 'cucumber'], ['zanahoria', 'carrot'], ['pimiento rojo', 'red_pepper'], ['cebolla', 'onion'], ['ajo', 'garlic'],
    ['brócoli', 'broccoli'], ['brocoli', 'broccoli'], ['coliflor', 'cauliflower'], ['col lombarda', 'red_cabbage'], ['lechuga', 'romaine'],
    ['espinacas', 'spinach'], ['rúcula', 'arugula'], ['calabacín', 'zucchini'], ['berenjena', 'eggplant'], ['champiñones', 'mushrooms'],
    ['remolacha', 'beetroot'], ['patata', 'potato'], ['papa', 'potato'], ['batata', 'sweet_potato'], ['boniato', 'sweet_potato'], ['chucrut', 'sauerkraut'],
    ['pepinillos', null], ['aceitunas', 'olives'], ['aguacate', 'avocado'], ['palta', 'avocado'], ['puerro', 'leek'], ['espárragos', 'asparagus'],
    ['col rizada', 'kale'], ['perejil', 'parsley'],
    // Fruit
    ['manzana', 'apple'], ['plátano', 'banana'], ['naranja', 'orange'], ['mandarina', 'mandarin'], ['sandía', 'watermelon'], ['melón', null],
    ['uvas', 'grapes'], ['mango', 'mango'], ['pera', 'pear'], ['fresas', 'strawberries'], ['frambuesas', 'raspberries'], ['cerezas', 'cherries'],
    ['arándanos', 'blueberries'], ['kiwi', 'kiwi'], ['granada', 'pomegranate'], ['dátiles', 'dates'], ['ciruelas pasas', 'prunes'], ['higos secos', 'figs_dried'],
    ['ciruela', null], ['melocotón', null], ['zumo de naranja', 'orange_juice'], ['jugo de naranja', 'orange_juice'], ['jugo de manzana', null],
    ['zumo de limón', 'lemon_juice'], ['pasas', null], ['tunas', null],
    // Nuts & seeds
    ['almendras', 'almonds'], ['nueces', 'walnuts'], ['avellanas', 'hazelnuts'], ['cacahuetes', null], ['maní', null],
    ['mantequilla de cacahuete', 'peanut_butter'], ['anacardos', null], ['pistachos', 'pistachios'], ['pipas de calabaza', 'pumpkin_seeds'],
    ['semillas de chía', 'chia'], ['linaza', 'flax'], ['nuez moscada', null],
    // Sweets & snacks
    ['chocolate', null], ['chocolate negro', 'dark_chocolate'], ['chocolate con leche', null], ['nutella', 'choc_spread'], ['galletas', 'cookies'],
    ['pastel', null], ['helado', 'ice_cream'], ['mermelada', 'jam'], ['miel', 'honey'], ['azúcar', 'sugar'], ['azucar', 'sugar'],
    ['barrita de proteínas', null], ['pizza', 'pizza'], ['cacao', 'cocoa'], ['patatas fritas', '*'],
    // Drinks & fats
    ['café', 'coffee'], ['té verde', 'green_tea'], ['té', '*'], ['coca-cola', 'cola'], ['coca cola zero', 'diet_cola'], ['agua', 'water'],
    ['cerveza', null], ['vino', null], ['aceite de oliva', 'evoo'], ['aceite de canola', 'canola_oil'], ['aceite de coco', null],
  ],
  ru: [
    // Bread & grains
    ['цельнозерновой хлеб', 'ww_bread'], ['ржаной хлеб', 'rye_bread'], ['белый хлеб', 'white_bread'], ['хлеб', 'white_bread'], ['батон', 'white_bread'],
    ['пита', 'pita_white'], ['цельнозерновая пита', 'pita_ww'], ['булочка для бургера', 'hamburger_bun'], ['круассан', 'croissant'], ['рис', 'white_rice'],
    ['бурый рис', 'brown_rice'], ['макароны', 'white_pasta'], ['цельнозерновые макароны', 'ww_pasta'], ['кускус', null], ['булгур', 'bulgur'],
    ['киноа', 'quinoa'], ['гречка', 'buckwheat'], ['овсянка', 'oats'], ['овсяные хлопья', 'oats'], ['гранола', 'granola'], ['мюсли', 'granola'],
    ['хлебцы', null], ['кукуруза', 'corn'], ['перловка', 'barley'],
    // Dairy & alternatives
    ['молоко', 'milk'], ['соевое молоко', 'soy_milk'], ['миндальное молоко', 'almond_milk'], ['овсяное молоко', 'oat_drink'], ['рисовое молоко', null],
    ['кокосовое молоко', null], ['сгущёнка', null], ['йогурт', 'yogurt_plain'], ['греческий йогурт', 'greek_yogurt'], ['соевый йогурт', 'soy_yogurt'],
    ['фруктовый йогурт', 'yogurt_fruit'], ['творог', 'cottage'], ['плавленый сыр', null], ['сыр', 'cheese_yellow'], ['фета', 'feta'], ['брынза', 'feta'],
    ['сметана', null], ['сливочное масло', 'butter'], ['кефир', 'kefir'],
    // Protein
    ['куриная грудка', 'chicken'], ['курица', 'chicken'], ['шницель', null], ['котлеты', null], ['фарш', 'beef_ground'], ['стейк', null],
    ['сосиска', 'hot_dog'], ['тунец', 'tuna'], ['лосось', 'salmon'], ['сардины', 'sardines'], ['треска', 'cod'], ['яйцо', 'eggs'], ['яйца', 'eggs'],
    ['омлет', 'eggs'], ['варёное яйцо', 'eggs'], ['тофу', 'tofu'], ['эдамаме', 'edamame'],
    // Legumes
    ['чечевица', 'lentils'], ['хумус', 'hummus'], ['нут', 'chickpeas'], ['белая фасоль', 'white_beans'], ['чёрная фасоль', 'black_beans'],
    ['красная фасоль', 'kidney_beans'], ['стручковая фасоль', null], ['зелёный горошек', 'green_peas'], ['фалафель', null], ['тахини', 'tahini'],
    // Vegetables
    ['помидор', 'tomato'], ['огурец', 'cucumber'], ['морковь', 'carrot'], ['красный перец', 'red_pepper'], ['лук', 'onion'], ['чеснок', 'garlic'],
    ['брокколи', 'broccoli'], ['цветная капуста', 'cauliflower'], ['краснокочанная капуста', 'red_cabbage'], ['шпинат', 'spinach'], ['руккола', 'arugula'],
    ['кабачок', 'zucchini'], ['баклажан', 'eggplant'], ['грибы', 'mushrooms'], ['свёкла', 'beetroot'], ['свекла', 'beetroot'], ['картофель', 'potato'],
    ['картошка', 'potato'], ['батат', 'sweet_potato'], ['картошка фри', 'fries'], ['квашеная капуста', 'sauerkraut'], ['морская капуста', null],
    ['оливки', 'olives'], ['маслины', 'olives'], ['авокадо', 'avocado'], ['лук-порей', 'leek'], ['спаржа', 'asparagus'], ['кале', 'kale'],
    ['петрушка', 'parsley'], ['чипсы', 'chips'], ['чёрный перец', null],
    // Fruit
    ['яблоко', 'apple'], ['банан', 'banana'], ['апельсин', 'orange'], ['мандарин', 'mandarin'], ['арбуз', 'watermelon'], ['дыня', null],
    ['виноград', 'grapes'], ['манго', 'mango'], ['груша', 'pear'], ['клубника', 'strawberries'], ['малина', 'raspberries'], ['вишня', 'cherries'],
    ['черника', 'blueberries'], ['киви', 'kiwi'], ['гранат', 'pomegranate'], ['финики', 'dates'], ['чернослив', 'prunes'], ['сушёный инжир', 'figs_dried'],
    ['слива', null], ['персик', null], ['апельсиновый сок', 'orange_juice'], ['яблочный сок', null], ['лимонный сок', 'lemon_juice'], ['изюм', null],
    // Nuts & seeds
    ['миндаль', 'almonds'], ['грецкие орехи', 'walnuts'], ['фундук', 'hazelnuts'], ['арахис', null], ['арахисовая паста', 'peanut_butter'],
    ['кешью', null], ['фисташки', 'pistachios'], ['семечки', null], ['тыквенные семечки', 'pumpkin_seeds'], ['семена чиа', 'chia'], ['льняное семя', 'flax'],
    ['кокосовый орех', null],
    // Sweets & snacks
    ['шоколад', null], ['тёмный шоколад', 'dark_chocolate'], ['горький шоколад', 'dark_chocolate'], ['молочный шоколад', null], ['нутелла', 'choc_spread'],
    ['печенье', 'cookies'], ['торт', null], ['мороженое', 'ice_cream'], ['варенье', 'jam'], ['джем', 'jam'], ['мёд', 'honey'], ['мед', 'honey'],
    ['сахар', 'sugar'], ['протеиновый батончик', null], ['пицца', 'pizza'], ['какао', 'cocoa'], ['мисо', 'miso'], ['кимчи', 'kimchi'], ['печень', null],
    // Drinks & fats
    ['кофе', 'coffee'], ['зелёный чай', 'green_tea'], ['чай', '*'], ['кола', 'cola'], ['вода', 'water'], ['пиво', null], ['вино', null],
    ['оливковое масло', 'evoo'], ['рапсовое масло', 'canola_oil'], ['кокосовое масло', null],
  ],
  ar: [
    // Bread & grains
    ['خبز قمح كامل', 'ww_bread'], ['خبز أسمر', 'ww_bread'], ['خبز أبيض', 'white_bread'], ['خبز', 'white_bread'], ['الخبز', 'white_bread'],
    ['خبز عربي', 'pita_white'], ['خبز برجر', 'hamburger_bun'], ['كرواسون', 'croissant'], ['رز', 'white_rice'], ['أرز', 'white_rice'],
    ['الأرز', 'white_rice'], ['رز بني', 'brown_rice'], ['معكرونة', 'white_pasta'], ['مكرونة', 'white_pasta'], ['كسكس', null], ['برغل', 'bulgur'],
    ['كينوا', 'quinoa'], ['شوفان', 'oats'], ['جرانولا', 'granola'], ['ذرة', 'corn'], ['شعير', 'barley'],
    // Dairy & alternatives
    ['حليب', 'milk'], ['حليب صويا', 'soy_milk'], ['حليب لوز', 'almond_milk'], ['حليب الشوفان', 'oat_drink'], ['حليب الأرز', null], ['حليب جوز الهند', null],
    ['زبادي', 'yogurt_plain'], ['لبن زبادي', 'yogurt_plain'], ['زبادي يوناني', 'greek_yogurt'], ['زبادي صويا', 'soy_yogurt'], ['جبنة قريش', 'cottage'],
    ['جبنة صفراء', 'cheese_yellow'], ['جبنة فيتا', 'feta'], ['جبنة بيضاء', 'feta'], ['لبنة', null], ['قشطة', null], ['زبدة', 'butter'], ['كفير', 'kefir'],
    // Protein
    ['صدر دجاج', 'chicken'], ['دجاج', 'chicken'], ['فراخ', 'chicken'], ['شنيتزل', null], ['كفتة', 'beef_ground'], ['لحم مفروم', 'beef_ground'], ['ستيك', null],
    ['نقانق', 'hot_dog'], ['تونة', 'tuna'], ['سلمون', 'salmon'], ['سردين', 'sardines'], ['بيضة', 'eggs'], ['بيض', 'eggs'], ['عجة', 'eggs'],
    ['بيض مسلوق', 'eggs'], ['توفو', 'tofu'], ['شاورما', null],
    // Legumes
    ['عدس', 'lentils'], ['حمص', 'hummus'], ['حمص حب', 'chickpeas'], ['فاصوليا بيضاء', 'white_beans'], ['فاصوليا سوداء', 'black_beans'],
    ['فاصوليا حمراء', 'kidney_beans'], ['فاصوليا خضراء', null], ['بازلاء', 'green_peas'], ['فلافل', null], ['طحينة', 'tahini'], ['فول', null],
    // Vegetables
    ['طماطم', 'tomato'], ['بندورة', 'tomato'], ['خيار', 'cucumber'], ['جزر', 'carrot'], ['فلفل أحمر', 'red_pepper'], ['بصل', 'onion'], ['ثوم', 'garlic'],
    ['بروكلي', 'broccoli'], ['قرنبيط', 'cauliflower'], ['ملفوف أحمر', 'red_cabbage'], ['خس', 'romaine'], ['سبانخ', 'spinach'], ['جرجير', 'arugula'],
    ['كوسا', 'zucchini'], ['باذنجان', 'eggplant'], ['فطر', 'mushrooms'], ['مشروم', 'mushrooms'], ['شمندر', 'beetroot'], ['بطاطس', 'potato'],
    ['بطاطا حلوة', 'sweet_potato'], ['بطاطس مقلية', 'fries'], ['مخلل', null], ['زيتون', 'olives'], ['أفوكادو', 'avocado'], ['كراث', 'leek'],
    ['هليون', 'asparagus'], ['بقدونس', 'parsley'], ['ورق عنب', null], ['فلفل أسود', null],
    // Fruit
    ['تفاح', 'apple'], ['تفاحة', 'apple'], ['موز', 'banana'], ['برتقال', 'orange'], ['يوسفي', 'mandarin'], ['بطيخ', 'watermelon'], ['شمام', null],
    ['عنب', 'grapes'], ['مانجو', 'mango'], ['كمثرى', 'pear'], ['فراولة', 'strawberries'], ['توت العليق', 'raspberries'], ['كرز', 'cherries'],
    ['توت أزرق', 'blueberries'], ['كيوي', 'kiwi'], ['رمان', 'pomegranate'], ['تمر', 'dates'], ['تين مجفف', 'figs_dried'], ['خوخ', null],
    ['عصير برتقال', 'orange_juice'], ['عصير تفاح', null], ['عصير ليمون', 'lemon_juice'], ['زبيب', null], ['تمر هندي', null],
    // Nuts & seeds
    ['لوز', 'almonds'], ['جوز', 'walnuts'], ['عين جمل', 'walnuts'], ['بندق', 'hazelnuts'], ['فول سوداني', null], ['زبدة الفول السوداني', 'peanut_butter'],
    ['كاجو', null], ['فستق حلبي', 'pistachios'], ['فستق', 'pistachios'], ['فستق عبيد', null], ['بذور اليقطين', 'pumpkin_seeds'], ['بذور الشيا', 'chia'],
    ['بذور الكتان', 'flax'], ['جوز الهند', null],
    // Sweets & snacks
    ['شوكولاتة', null], ['شوكولاتة داكنة', 'dark_chocolate'], ['شوكولاتة بالحليب', null], ['نوتيلا', 'choc_spread'], ['بسكويت', 'cookies'],
    ['كعكة', null], ['آيس كريم', 'ice_cream'], ['بوظة', 'ice_cream'], ['مربى', 'jam'], ['عسل', 'honey'], ['سكر', 'sugar'], ['بيتزا', 'pizza'],
    ['كاكاو', 'cocoa'], ['دبس رمان', null],
    // Drinks & fats
    ['قهوة', 'coffee'], ['شاي أخضر', 'green_tea'], ['شاي', '*'], ['كولا', 'cola'], ['كوكا كولا', 'cola'], ['دايت كولا', 'diet_cola'], ['ماء', 'water'],
    ['بيرة', null], ['نبيذ', null], ['زيت زيتون', 'evoo'], ['زيت الكانولا', 'canola_oil'], ['زيت جوز الهند', null],
  ],
};
