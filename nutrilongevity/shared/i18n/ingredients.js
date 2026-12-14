// Ingredient-list words in French, Spanish, Russian and Arabic, mapped to the English words that the NOVA lexicon
// (shared/novaAssess.js) and the sugar/additive checks (shared/nova.js) recognise. A label read in any of these
// languages then gets the same assessment as its English translation.
//
// Used only for ingredients the English/Hebrew rules do not already recognise, so English and Hebrew lists keep
// their results. Words that are not listed here are dropped, never guessed: an ingredient with no listed word stays
// "unknown", which lowers the confidence of the NOVA estimate instead of inventing one.
//
// Matching, the same for the lists below and for label text:
//  * lower case; accents, Arabic vowel marks and letter variants (أ/إ/آ, ة, ى) and Russian ё are folded;
//  * French/Spanish: a final -s/-x and then a final -e are dropped, so plurals and feminine forms match;
//  * Russian: a common case ending is dropped, and the words of a phrase match in any order
//    ("масло подсолнечное" = "подсолнечное масло");
//  * Arabic: the article (ال, وال, بال, لل) is dropped; a leading و ("and") and a plural ات are dropped when that
//    gives a listed word;
//  * the longest listed phrase wins; '' marks words to ignore (label headings, "organic", "non-hydrogenated").

const FR = [
  // Industrial substances
  ['hydrolysé|hydrolysée|hydrolysat', 'hydrolysed'],
  ['isolat|isolé|isolée', 'isolate'],
  ['protéine', 'protein'],
  ['concentré|concentrée', 'concentrated'],
  ['végétal|végétale|végétaux', 'vegetable'],
  ['lactosérum en poudre|poudre de lactosérum|lactosérum doux en poudre|lactosérum déminéralisé en poudre|perméat de lactosérum', 'whey powder'],
  ['lactosérum|petit-lait', 'whey'],
  ['caséine|caséinate|caséinate de sodium|caséinate de calcium', 'casein'],
  ['maltodextrine', 'maltodextrin'],
  ['sirop de glucose-fructose|sirop de fructose-glucose|isoglucose', 'glucose-fructose syrup'],
  ['sirop de maïs|sirop de maïs à haute teneur en fructose', 'corn syrup'],
  ['sirop de glucose|sirop de glucose déshydraté|glucose déshydraté', 'glucose syrup'],
  ['sucre inverti|sirop de sucre inverti', 'invert sugar'],
  ['dextrose', 'dextrose'],
  ['fructose', 'fructose'],
  ['jus', 'juice'],
  ['hydrogéné|hydrogénée|partiellement hydrogéné|partiellement hydrogénée|totalement hydrogéné|totalement hydrogénée', 'hydrogenated'],
  ['non hydrogéné|non hydrogénée', ''],
  ['interestérifié|interestérifiée', 'interesterified'],
  ['modifié|modifiée|transformé|transformée', 'modified'],
  ['viande séparée mécaniquement|viande de volaille séparée mécaniquement', 'mechanically separated meat'],
  ['gluten de blé|gluten de froment', 'wheat gluten'],
  ['polydextrose', 'polydextrose'],
  ['inuline|fructo-oligosaccharide|oligofructose', 'inulin'],
  // Cosmetic additives
  ['arôme|arôme naturel|arôme artificiel|arôme de synthèse|arôme fumée|aromatisant|substance aromatisante|préparation aromatisante', 'flavouring'],
  ['vanilline|éthylvanilline', 'vanillin'],
  ['colorant|colorant naturel|colorant alimentaire', 'colour'],
  ['caramel ordinaire|colorant caramel|caramel colorant|caramel au sulfite d\'ammonium', 'caramel colour'],
  ['dioxyde de titane', 'titanium dioxide'],
  ['édulcorant|édulcorant de synthèse|édulcorant intense', 'sweetener'],
  ['acésulfame|acésulfame k|acésulfame de potassium', 'acesulfame'],
  ['saccharine|saccharinate de sodium', 'saccharin'],
  ['cyclamate|cyclamate de sodium', 'cyclamate'],
  ['glycoside de stéviol|stévia|extrait de stévia|rébaudioside', 'steviol'],
  ['sirop de sorbitol', 'sorbitol'],
  ['sirop de maltitol', 'maltitol'],
  ['érythritol', 'erythritol'],
  ['glutamate monosodique|glutamate de sodium|glutamate', 'monosodium glutamate'],
  ['inosinate disodique|guanylate disodique|ribonucléotide disodique', 'disodium inosinate'],
  ['extrait de levure', 'yeast extract'],
  ['exhausteur de goût|exhausteur de saveur|renforçateur de goût|renforçateur de saveur', 'flavour enhancer'],
  ['émulsifiant|émulsifiant naturel|agent émulsifiant', 'emulsifier'],
  ['lécithine|lécithine de soja|lécithine de tournesol|lécithine de colza', 'lecithin'],
  ['mono- et diglycéride d\'acide gras|mono- et diglycéride|monoglycéride|diglycéride', 'mono- and diglycerides'],
  ['épaississant|agent épaississant|stabilisant|stabilisateur|agent stabilisant', 'thickener'],
  ['gélifiant|agent gélifiant', 'gelling agent'],
  ['gomme xanthane|xanthane', 'xanthan gum'],
  ['gomme de guar|gomme guar|guar', 'guar gum'],
  ['carraghénane|carraghénine', 'carrageenan'],
  ['farine de graine de caroube|gomme de caroube|gomme de graine de caroube', 'locust bean gum'],
  ['gomme gellane|gellane', 'gellan gum'],
  ['agar-agar|gélose', 'agar'],
  ['gomme de cellulose|carboxyméthylcellulose|carboxyméthylcellulose de sodium', 'cellulose gum'],
  ['méthylcellulose|hydroxypropylméthylcellulose', 'methylcellulose'],
  ['gomme arabique|gomme d\'acacia', 'gum arabic'],
  ['pectine|pectine amidée|pectine de fruit', 'pectin'],
  ['gélatine|gélatine de porc|gélatine bovine|gélatine de poisson', 'gelatin'],
  ['agent d\'enrobage|agent de glaçage|cire d\'abeille|gomme-laque|cire de carnauba', 'glazing agent'],
  ['antimoussant|agent antimoussant|diméthylpolysiloxane', 'anti-foaming agent'],
  ['sel de fonte|sel émulsifiant', 'emulsifying salts'],
  ['polyphosphate', 'polyphosphate'], ['diphosphate', 'diphosphate'], ['triphosphate', 'triphosphate'],
  ['dioxyde de carbone|gaz carbonique|anhydride carbonique', 'carbon dioxide'],
  ['gazéifié|gazéifiée|gazeux|gazeuse', 'carbonated'],
  // Purposes that do not by themselves mark ultra-processing
  ['conservateur|agent conservateur', 'preservative'],
  ['acide sorbique|sorbate de potassium', 'potassium sorbate'],
  ['acide benzoïque|benzoate de sodium', 'sodium benzoate'],
  ['nitrite de sodium|nitrite de potassium', 'sodium nitrite'],
  ['nitrate de potassium|nitrate de sodium', 'potassium nitrate'],
  ['sel nitrité', 'nitrite salt'],
  ['anhydride sulfureux|dioxyde de soufre|sulfite|bisulfite|métabisulfite|métabisulfite de sodium|métabisulfite de potassium|disulfite de sodium', 'sulphite'],
  ['propionate de calcium|acide propionique', 'calcium propionate'],
  ['nisine', 'nisin'], ['natamycine', 'natamycin'],
  ['antioxydant|antioxygène|agent antioxydant', 'antioxidant'],
  ['acide ascorbique', 'ascorbic acid'],
  ['ascorbate de sodium|érythorbate de sodium', 'sodium ascorbate'],
  ['tocophérol|extrait riche en tocophérol', 'tocopherol'],
  ['extrait de romarin', 'rosemary extract'],
  ['acide citrique', 'citric acid'], ['acide lactique', 'lactic acid'], ['acide acétique', 'acetic acid'], ['acide malique', 'malic acid'],
  ['acide tartrique|correcteur d\'acidité|régulateur d\'acidité|citrate de sodium|citrate trisodique|citrate de calcium', 'acidity regulator'],
  ['acidifiant', 'acidifier'],
  ['vitamine', 'vitamin'],
  ['fer|fumarate ferreux|sulfate ferreux|pyrophosphate ferrique|fer réduit', 'iron'],
  ['zinc|oxyde de zinc', 'zinc'],
  ['iode|iodure de potassium|iodate de potassium', 'iodine'],
  ['carbonate de calcium', 'calcium carbonate'],
  ['phosphate tricalcique|phosphate de calcium', 'tricalcium phosphate'],
  ['acide folique', 'folic acid'], ['niacine|nicotinamide', 'niacin'], ['riboflavine', 'riboflavin'], ['thiamine', 'thiamin'],
  ['sel minéral|sels minéraux|minéraux', 'mineral'],
  ['levure|levure boulangère|levure de boulanger|levure fraîche|levure sèche|levure désactivée', 'yeast'],
  ['levain|levain de seigle|levain de blé|levain naturel', 'sourdough'],
  ['ferment|ferment lactique|culture|culture lactique|bactérie lactique|culture de bactérie lactique|bifidus', 'cultures'],
  ['enzyme', 'enzymes'],
  ['présure|coagulant', 'rennet'],
  ['poudre à lever|levure chimique|poudre levante', 'baking powder'],
  ['agent levant|carbonate de sodium|carbonate d\'ammonium|bicarbonate d\'ammonium', 'raising agent'],
  ['bicarbonate de sodium|carbonate acide de sodium|bicarbonate de soude', 'sodium bicarbonate'],
  ['antiagglomérant|agent antiagglomérant', 'anti-caking agent'],
  ['dioxyde de silicium|silice', 'silicon dioxide'],
  // Culinary ingredients
  ['sucre|sucre blanc|sucre en poudre|sucre glace|sucre cristallisé|sucre semoule|saccharose', 'sugar'],
  ['sucre de canne|sucre de canne roux|sucre roux de canne', 'cane sugar'],
  ['sucre roux|sucre brun|cassonade|vergeoise', 'brown sugar'],
  ['sucre de coco|sucre de fleur de coco', 'coconut sugar'],
  ['sucre complet|sucre de canne complet|rapadura|panela', 'raw sugar'],
  ['sel|sel iodé|sel fin|fleur de sel|chlorure de sodium', 'salt'],
  ['sel de mer|sel marin|sel de guérande', 'sea salt'],
  ['huile', 'oil'],
  ['huile végétale|huile de pépin de raisin|huile de noix|huile de lin|huile de noisette', 'vegetable oil'],
  ['huile de tournesol|huile de tournesol oléique|tournesol', 'sunflower oil'],
  ['huile d\'olive|huile d\'olive vierge|huile d\'olive vierge extra|huile de grignons d\'olive', 'olive oil'],
  ['huile de palme|huile de palmiste|graisse de palme|graisse de palmiste|stéarine de palme|oléine de palme|palme|palmiste', 'palm oil'],
  ['huile de colza|colza', 'rapeseed oil'],
  ['huile de coco|huile de coprah|graisse de coco|graisse de coprah|coprah', 'coconut oil'],
  ['huile de soja', 'soybean oil'], ['huile de maïs|huile de germe de maïs', 'corn oil'], ['huile de sésame', 'sesame oil'],
  ['huile d\'arachide', 'peanut oil'], ['huile d\'avocat', 'avocado oil'],
  ['graisse végétale|matière grasse végétale|beurre de karité|graisse de karité|karité', 'vegetable fat'],
  ['beurre|beurre doux|beurre demi-sel|beurre concentré|beurre pâtissier|matière grasse laitière|matière grasse lactique', 'butter'],
  ['beurre clarifié|ghee', 'ghee'],
  ['saindoux|graisse de porc|graisse de canard|graisse d\'oie', 'lard'],
  ['suif|graisse de bœuf', 'tallow'],
  ['vinaigre|vinaigre de vin|vinaigre de cidre|vinaigre d\'alcool|vinaigre balsamique|vinaigre de xérès', 'vinegar'],
  ['miel|miel d\'acacia|miel de fleurs', 'honey'],
  ['sirop d\'érable', 'maple syrup'], ['mélasse', 'molasses'], ['sirop de datte', 'date syrup'], ['sirop d\'agave', 'agave syrup'],
  ['amidon|fécule', 'starch'],
  ['amidon de maïs|fécule de maïs|maïzena', 'corn starch'],
  ['fécule de pomme de terre|amidon de pomme de terre', 'potato starch'],
  ['amidon de blé', 'wheat starch'], ['amidon de riz', 'rice starch'],
  ['amidon de tapioca|fécule de tapioca|tapioca|fécule de manioc', 'tapioca starch'],
  ['eau|eau de source|eau minérale|eau potable|eau minérale naturelle', 'water'],
  // Whole foods
  ['farine', 'flour'],
  ['farine de blé|farine de blé tendre|farine de froment', 'wheat flour'],
  ['farine de blé complète|farine de blé complet|farine complète|farine intégrale|farine de blé intégrale', 'whole wheat flour'],
  ['farine de seigle', 'rye flour'], ['farine d\'épeautre', 'spelt flour'], ['farine de riz', 'rice flour'], ['farine de maïs', 'corn flour'],
  ['farine de sarrasin|farine de blé noir', 'buckwheat flour'], ['farine d\'avoine', 'oat flour'], ['farine de pois chiche', 'chickpeas flour'], ['farine d\'orge', 'barley flour'],
  ['semoule|semoule de blé dur|semoule de blé|blé dur', 'durum wheat semolina'],
  ['blé|froment', 'wheat'], ['blé complet', 'whole wheat'], ['épeautre', 'spelt'], ['seigle', 'rye'], ['orge', 'barley'],
  ['avoine|flocon d\'avoine', 'oats'], ['riz|riz complet|riz blanc|riz basmati', 'rice'], ['maïs', 'corn'],
  ['sarrasin|blé noir', 'buckwheat'], ['quinoa', 'quinoa'], ['millet', 'millet'],
  ['son de blé|son d\'avoine', 'wheat bran'], ['germe de blé', 'wheat germ'],
  ['lait|lait entier|lait frais|lait pasteurisé|lait de vache|lait cru|lait demi-écrémé|lait fermenté|babeurre', 'milk'],
  ['lait écrémé', 'skimmed milk'],
  ['lait en poudre|poudre de lait|lait entier en poudre|poudre de lait entier', 'milk powder'],
  ['lait écrémé en poudre|poudre de lait écrémé|lait en poudre écrémé', 'skimmed milk powder'],
  ['crème|crème fraîche|crème liquide|crème de lait|crème fraîche épaisse', 'cream'],
  ['yaourt|yogourt|yoghourt', 'yogurt'], ['fromage|fromage blanc', 'cheese'],
  ['œuf|œuf entier|œuf frais|œuf de poule|œuf de poule élevée en plein air|œuf de poule élevée au sol|œuf liquide', 'egg'],
  ['jaune d\'œuf|jaune d\'œuf en poudre', 'egg yolk'], ['blanc d\'œuf|blanc d\'œuf en poudre', 'egg white'],
  ['œuf entier en poudre|œuf en poudre', 'egg powder'],
  ['poulet|viande de poulet|filet de poulet', 'chicken'], ['bœuf|viande de bœuf', 'beef'], ['porc|viande de porc', 'pork'],
  ['dinde|viande de dinde', 'turkey'], ['poisson', 'fish'], ['thon', 'tuna'], ['saumon', 'salmon'],
  ['tomate|tomate pelée|tomate fraîche', 'tomato'],
  ['purée de tomate|concentré de tomate|double concentré de tomate|pulpe de tomate|coulis de tomate|passata', 'tomato paste'],
  ['pomme de terre', 'potato'], ['oignon', 'onion'], ['ail', 'garlic'], ['carotte', 'carrot'], ['poivron|poivron rouge', 'pepper'],
  ['épinard', 'spinach'], ['petit pois|pois', 'peas'], ['haricot|haricot blanc|haricot rouge|haricot vert', 'beans'],
  ['lentille|lentille corail|lentille verte', 'lentils'], ['pois chiche', 'chickpeas'],
  ['soja|fève de soja|graine de soja|haricot de soja', 'soy'], ['légume', 'vegetables'], ['champignon', 'mushroom'], ['concombre', 'cucumber'],
  ['cacao|cacao en poudre|cacao maigre|cacao maigre en poudre|poudre de cacao|cacao dégraissé|cacao fortement dégraissé', 'cocoa powder'],
  ['pâte de cacao|masse de cacao|cacao en pâte', 'cocoa mass'], ['beurre de cacao', 'cocoa butter'],
  ['arachide|cacahuète|cacahouète|beurre de cacahuète|beurre d\'arachide', 'peanuts'], ['amande|poudre d\'amande', 'almonds'],
  ['noisette|purée de noisette|pâte de noisette', 'hazelnuts'], ['noix|cerneau de noix', 'walnuts'], ['noix de muscade|muscade', 'spices'],
  ['noix de cajou', 'cashews'], ['noix de coco|coco|coco râpée|noix de coco râpée', 'coconut'], ['pistache', 'pistachio'],
  ['sésame|graine de sésame', 'sesame'], ['tahin|tahini|purée de sésame|crème de sésame', 'tahini'],
  ['raisin sec', 'raisins'], ['datte', 'dates'], ['pomme', 'apple'], ['fraise', 'strawberries'], ['banane', 'banana'], ['fruit', 'fruit'],
  ['citron', 'lemon'], ['jus de citron', 'lemon juice'], ['orange', 'orange'], ['poire', 'pear'], ['raisin', 'grapes'],
  ['pêche', 'peach'], ['abricot', 'apricots'], ['cerise', 'cherries'], ['ananas', 'pineapple'], ['mangue', 'mango'],
  ['épice|mélange d\'épices', 'spices'], ['herbe|herbe aromatique|fines herbes|herbes de provence', 'herbs'],
  ['paprika', 'paprika'], ['curcuma', 'turmeric'], ['cumin', 'cumin'], ['cannelle', 'cinnamon'], ['poivre|poivre noir', 'black pepper'],
  ['origan', 'oregano'], ['basilic', 'basil'], ['persil', 'parsley'],
  ['vanille|gousse de vanille|extrait de vanille|extrait naturel de vanille|vanille bourbon', 'vanilla'],
  ['graine de chia|chia', 'chia'], ['graine de lin|lin', 'flaxseed'], ['graine de tournesol', 'sunflower seeds'], ['graine de courge', 'pumpkin seeds'],
  ['café', 'coffee'],
  // Headings and qualifiers that change nothing
  ['ingrédient|bio|biologique|issu de l\'agriculture biologique|équitable', ''],
];

const ES = [
  // Industrial substances
  ['hidrolizado|hidrolizada', 'hydrolysed'],
  ['aislado|aislada', 'isolate'],
  ['proteína', 'protein'],
  ['concentrado|concentrada', 'concentrated'],
  ['vegetal', 'vegetable'],
  ['suero de leche en polvo|suero en polvo|lactosuero en polvo|suero lácteo en polvo|suero dulce en polvo|permeado de suero', 'whey powder'],
  ['suero de leche|suero lácteo|lactosuero|suero', 'whey'],
  ['caseína|caseinato|caseinato sódico|caseinato de sodio|caseinato cálcico', 'casein'],
  ['maltodextrina', 'maltodextrin'],
  ['jarabe de glucosa y fructosa|jarabe de glucosa-fructosa|jarabe de fructosa-glucosa|jarabe de fructosa y glucosa|jarabe de maíz alto en fructosa|jarabe de maíz de alta fructosa|jarabe de alta fructosa|isoglucosa', 'glucose-fructose syrup'],
  ['jarabe de maíz|sirope de maíz', 'corn syrup'],
  ['jarabe de glucosa|sirope de glucosa|glucosa deshidratada', 'glucose syrup'],
  ['azúcar invertido|jarabe de azúcar invertido', 'invert sugar'],
  ['dextrosa', 'dextrose'], ['fructosa', 'fructose'],
  ['zumo|jugo', 'juice'],
  ['hidrogenado|hidrogenada|parcialmente hidrogenado|parcialmente hidrogenada|totalmente hidrogenado|totalmente hidrogenada', 'hydrogenated'],
  ['no hidrogenado|no hidrogenada|sin hidrogenar', ''],
  ['interesterificado|interesterificada', 'interesterified'],
  ['modificado|modificada', 'modified'],
  ['carne separada mecánicamente|carne de ave separada mecánicamente|carne de pollo separada mecánicamente', 'mechanically separated meat'],
  ['gluten de trigo', 'wheat gluten'],
  ['polidextrosa', 'polydextrose'],
  ['inulina|fructooligosacárido|oligofructosa', 'inulin'],
  // Cosmetic additives
  ['aroma|aroma natural|aroma artificial|aromatizante|aroma de humo|aroma idéntico al natural', 'flavouring'],
  ['vainillina|etilvainillina', 'vanillin'],
  ['colorante|colorante natural|colorante alimentario|color', 'colour'],
  ['colorante caramelo|caramelo natural|color caramelo|caramelo de sulfito amónico|caramelo amónico', 'caramel colour'],
  ['dióxido de titanio', 'titanium dioxide'],
  ['edulcorante|edulcorante artificial|edulcorante no calórico', 'sweetener'],
  ['aspartamo', 'aspartame'],
  ['acesulfamo|acesulfamo k|acesulfamo potásico|acesulfame k|acesulfame potásico', 'acesulfame'],
  ['sacarina|sacarina sódica', 'saccharin'], ['ciclamato|ciclamato sódico', 'cyclamate'],
  ['glucósido de esteviol|estevia|extracto de estevia|rebaudiósido', 'steviol'], ['sucralosa', 'sucralose'],
  ['xilitol', 'xylitol'], ['eritritol', 'erythritol'], ['isomaltitol', 'isomalt'],
  ['glutamato monosódico|glutamato sódico|glutamato', 'monosodium glutamate'],
  ['inosinato disódico|guanilato disódico|ribonucleótido disódico', 'disodium inosinate'],
  ['extracto de levadura', 'yeast extract'],
  ['potenciador del sabor|potenciador de sabor|resaltador de sabor|resaltador del sabor|realzador del sabor|acentuador del sabor', 'flavour enhancer'],
  ['emulgente|emulsionante|emulsificante|agente emulsionante', 'emulsifier'],
  ['lecitina|lecitina de soja|lecitina de girasol|lecitina de soya', 'lecithin'],
  ['mono- y diglicérido de ácido graso|mono- y diglicérido|monoglicérido|diglicérido', 'mono- and diglycerides'],
  ['espesante|estabilizante|estabilizador|agente espesante|agente estabilizante', 'thickener'],
  ['gelificante|agente gelificante', 'gelling agent'],
  ['goma xantana|goma xantano|xantana|xantano', 'xanthan gum'], ['goma guar', 'guar gum'],
  ['carragenina|carragenano|carragenato', 'carrageenan'],
  ['goma garrofín|goma de garrofín|goma de algarrobo|harina de semilla de algarrobo|goma de semilla de algarrobo', 'locust bean gum'],
  ['goma gellan|gelano|goma gelano|goma gelana', 'gellan gum'], ['agar-agar', 'agar'],
  ['goma de celulosa|carboximetilcelulosa|carboximetilcelulosa sódica', 'cellulose gum'],
  ['metilcelulosa|hidroxipropilmetilcelulosa', 'methylcellulose'],
  ['goma arábiga|goma arábica|goma de acacia', 'gum arabic'],
  ['pectina', 'pectin'], ['gelatina', 'gelatin'],
  ['agente de recubrimiento|agente de glaseado|cera de abeja|goma laca|cera de carnauba', 'glazing agent'],
  ['antiespumante|agente antiespumante|dimetilpolisiloxano', 'anti-foaming agent'],
  ['sal fundente|sal emulsionante', 'emulsifying salts'],
  ['polifosfato', 'polyphosphate'], ['difosfato|pirofosfato', 'diphosphate'], ['trifosfato', 'triphosphate'],
  ['dióxido de carbono|gas carbónico|anhídrido carbónico', 'carbon dioxide'],
  ['carbonatado|carbonatada|gasificado|gasificada|con gas', 'carbonated'],
  // Purposes that do not by themselves mark ultra-processing
  ['conservador|conservante|agente conservante', 'preservative'],
  ['sorbato potásico|sorbato de potasio|ácido sórbico', 'potassium sorbate'],
  ['benzoato sódico|benzoato de sodio|ácido benzoico', 'sodium benzoate'],
  ['nitrito sódico|nitrito de sodio|nitrito potásico', 'sodium nitrite'],
  ['nitrato potásico|nitrato de potasio|nitrato sódico', 'potassium nitrate'],
  ['sal nitrificante|sal nitrada|sal de curado', 'nitrite salt'],
  ['sulfito|bisulfito|metabisulfito|metabisulfito sódico|metabisulfito potásico|anhídrido sulfuroso|dióxido de azufre|disulfito sódico', 'sulphite'],
  ['propionato cálcico|propionato de calcio|ácido propiónico', 'calcium propionate'],
  ['nisina', 'nisin'], ['natamicina', 'natamycin'],
  ['antioxidante', 'antioxidant'], ['ácido ascórbico', 'ascorbic acid'],
  ['ascorbato sódico|ascorbato de sodio|eritorbato sódico', 'sodium ascorbate'],
  ['tocoferol|extracto rico en tocoferol', 'tocopherol'], ['extracto de romero', 'rosemary extract'],
  ['ácido cítrico', 'citric acid'], ['ácido láctico', 'lactic acid'], ['ácido acético', 'acetic acid'], ['ácido málico', 'malic acid'],
  ['ácido tartárico|corrector de acidez|regulador de acidez|regulador de la acidez|citrato sódico|citrato de sodio|citrato trisódico|citrato cálcico', 'acidity regulator'],
  ['acidulante', 'acidifier'],
  ['vitamina', 'vitamin'],
  ['hierro|fumarato ferroso|sulfato ferroso|pirofosfato férrico', 'iron'], ['zinc|óxido de zinc', 'zinc'],
  ['yodo|yoduro potásico|yodato potásico', 'iodine'],
  ['carbonato cálcico|carbonato de calcio', 'calcium carbonate'], ['fosfato tricálcico|fosfato cálcico', 'tricalcium phosphate'],
  ['ácido fólico', 'folic acid'], ['niacina|nicotinamida', 'niacin'], ['riboflavina', 'riboflavin'], ['tiamina', 'thiamin'],
  ['sal mineral|mineral', 'mineral'],
  ['levadura|levadura fresca|levadura seca|levadura de panadería|levadura panadera', 'yeast'],
  ['masa madre|masa madre de centeno|masa madre de trigo|masa madre natural', 'sourdough'],
  ['fermento|fermento láctico|cultivo|cultivo láctico|bacteria láctica|cultivo vivo|bífidus', 'cultures'],
  ['enzima', 'enzymes'], ['cuajo', 'rennet'],
  ['levadura química|polvo de hornear|polvo para hornear|levadura en polvo', 'baking powder'],
  ['gasificante|impulsor|impulsor químico|agente leudante|leudante|carbonato sódico|carbonato de sodio|carbonato amónico|bicarbonato amónico', 'raising agent'],
  ['bicarbonato sódico|bicarbonato de sodio|carbonato ácido de sodio', 'sodium bicarbonate'],
  ['antiaglomerante|antiapelmazante', 'anti-caking agent'], ['dióxido de silicio|sílice', 'silicon dioxide'],
  // Culinary ingredients
  ['azúcar|azúcar blanco|azúcar blanquilla|azúcar glas|azúcar en polvo|azúcar refinado|sacarosa', 'sugar'],
  ['azúcar de caña', 'cane sugar'],
  ['azúcar moreno|azúcar morena|azúcar moreno de caña|azúcar rubio', 'brown sugar'],
  ['azúcar de coco', 'coconut sugar'],
  ['panela|azúcar integral|azúcar integral de caña|azúcar de caña integral', 'raw sugar'],
  ['sal|sal yodada|sal refinada|cloruro sódico|cloruro de sodio', 'salt'], ['sal marina|sal de mar', 'sea salt'],
  ['aceite', 'oil'], ['aceite vegetal', 'vegetable oil'],
  ['aceite de girasol|aceite de girasol alto oleico|girasol', 'sunflower oil'],
  ['aceite de oliva|aceite de oliva virgen|aceite de oliva virgen extra|aceite de orujo de oliva', 'olive oil'],
  ['aceite de palma|aceite de palmiste|grasa de palma|estearina de palma|oleína de palma|palma|palmiste', 'palm oil'],
  ['aceite de colza|aceite de canola|colza|canola', 'rapeseed oil'],
  ['aceite de coco|grasa de coco', 'coconut oil'], ['aceite de soja|aceite de soya', 'soybean oil'],
  ['aceite de maíz|aceite de germen de maíz', 'corn oil'], ['aceite de sésamo', 'sesame oil'],
  ['aceite de cacahuete|aceite de maní', 'peanut oil'], ['aceite de aguacate', 'avocado oil'],
  ['grasa vegetal|manteca de karité', 'vegetable fat'],
  ['mantequilla|mantequilla sin sal|grasa láctea|materia grasa láctea', 'butter'],
  ['manteca de cacao', 'cocoa butter'],
  ['manteca de cerdo|manteca|grasa de cerdo', 'lard'], ['sebo|grasa de vacuno', 'tallow'], ['mantequilla clarificada|ghee', 'ghee'],
  ['vinagre|vinagre de vino|vinagre de manzana|vinagre de alcohol|vinagre balsámico|vinagre de jerez', 'vinegar'],
  ['miel', 'honey'], ['jarabe de arce|sirope de arce', 'maple syrup'], ['melaza', 'molasses'],
  ['sirope de dátil|jarabe de dátil', 'date syrup'], ['sirope de agave|jarabe de agave', 'agave syrup'],
  ['almidón|fécula', 'starch'], ['almidón de maíz|maicena|fécula de maíz', 'corn starch'],
  ['fécula de patata|almidón de patata|fécula de papa', 'potato starch'],
  ['almidón de trigo', 'wheat starch'], ['almidón de arroz', 'rice starch'],
  ['almidón de tapioca|fécula de tapioca|almidón de yuca|fécula de mandioca', 'tapioca starch'],
  ['agua|agua mineral|agua potable', 'water'],
  // Whole foods
  ['harina', 'flour'], ['harina de trigo|harina de trigo blando|harina de trigo panificable', 'wheat flour'],
  ['harina integral|harina de trigo integral|harina integral de trigo', 'whole wheat flour'],
  ['harina de centeno', 'rye flour'], ['harina de espelta', 'spelt flour'], ['harina de arroz', 'rice flour'], ['harina de maíz', 'corn flour'],
  ['harina de avena', 'oat flour'], ['harina de garbanzo', 'chickpeas flour'], ['harina de cebada', 'barley flour'],
  ['sémola|sémola de trigo duro|trigo duro', 'durum wheat semolina'],
  ['trigo', 'wheat'], ['trigo integral', 'whole wheat'], ['espelta', 'spelt'], ['centeno', 'rye'], ['cebada', 'barley'],
  ['avena|copo de avena', 'oats'], ['arroz|arroz integral', 'rice'], ['maíz', 'corn'],
  ['trigo sarraceno|alforfón', 'buckwheat'], ['quinua', 'quinoa'], ['mijo', 'millet'],
  ['salvado de trigo|salvado', 'wheat bran'], ['germen de trigo', 'wheat germ'],
  ['leche|leche entera|leche de vaca|leche pasteurizada|leche fresca|leche semidesnatada', 'milk'], ['leche desnatada', 'skimmed milk'],
  ['leche en polvo|leche entera en polvo', 'milk powder'], ['leche desnatada en polvo|leche en polvo desnatada', 'skimmed milk powder'],
  ['nata|nata líquida|crema de leche', 'cream'], ['yogur', 'yogurt'], ['queso', 'cheese'],
  ['huevo|huevo entero|huevo fresco|huevo campero|huevo pasteurizado|huevo líquido pasteurizado', 'egg'],
  ['yema de huevo|yema', 'egg yolk'], ['clara de huevo|clara', 'egg white'], ['huevo en polvo', 'egg powder'],
  ['pollo|carne de pollo|pechuga de pollo', 'chicken'], ['ternera|vacuno|carne de vacuno|carne de res', 'beef'],
  ['cerdo|carne de cerdo', 'pork'], ['pavo|carne de pavo', 'turkey'], ['pescado', 'fish'], ['atún', 'tuna'], ['salmón', 'salmon'],
  ['tomate|tomate triturado|tomate natural', 'tomato'],
  ['concentrado de tomate|pasta de tomate|tomate concentrado|puré de tomate|pulpa de tomate', 'tomato paste'],
  ['patata|papa', 'potato'], ['cebolla', 'onion'], ['ajo', 'garlic'], ['zanahoria', 'carrot'], ['pimiento|pimiento rojo', 'pepper'],
  ['espinaca', 'spinach'], ['guisante|arveja', 'peas'], ['judía|alubia|frijol|habichuela|judía verde', 'beans'],
  ['lenteja', 'lentils'], ['garbanzo', 'chickpeas'], ['soja|soya|haba de soja|semilla de soja', 'soy'],
  ['verdura|hortaliza', 'vegetables'], ['champiñón|seta', 'mushroom'], ['pepino', 'cucumber'],
  ['cacao|cacao en polvo|cacao desgrasado|cacao desgrasado en polvo|cacao magro en polvo', 'cocoa powder'],
  ['pasta de cacao|masa de cacao|licor de cacao', 'cocoa mass'],
  ['cacahuete|maní|cacahuate|crema de cacahuete', 'peanuts'], ['almendra', 'almonds'], ['avellana|pasta de avellana', 'hazelnuts'],
  ['nuez|nueces', 'walnuts'], ['nuez moscada', 'spices'], ['anacardo', 'cashews'], ['coco rallado', 'coconut'], ['pistacho', 'pistachio'],
  ['sésamo|ajonjolí|semilla de sésamo', 'sesame'], ['tahín|pasta de sésamo', 'tahini'],
  ['pasa|uva pasa', 'raisins'], ['dátil', 'dates'], ['manzana', 'apple'], ['fresa', 'strawberries'], ['plátano|banana', 'banana'], ['fruta', 'fruit'],
  ['limón', 'lemon'], ['zumo de limón|jugo de limón', 'lemon juice'], ['naranja', 'orange'], ['pera', 'pear'], ['uva', 'grapes'],
  ['melocotón|durazno', 'peach'], ['albaricoque|damasco', 'apricots'], ['cereza', 'cherries'], ['piña|ananá', 'pineapple'], ['mango', 'mango'],
  ['especia|mezcla de especias', 'spices'], ['hierba|hierba aromática|finas hierbas', 'herbs'],
  ['pimentón', 'paprika'], ['cúrcuma', 'turmeric'], ['comino', 'cumin'], ['canela', 'cinnamon'], ['pimienta|pimienta negra', 'black pepper'],
  ['orégano', 'oregano'], ['albahaca', 'basil'], ['perejil', 'parsley'],
  ['vainilla|vaina de vainilla|extracto de vainilla|extracto natural de vainilla', 'vanilla'],
  ['semilla de chía', 'chia'], ['semilla de lino|linaza|lino', 'flaxseed'],
  ['semilla de girasol|pipa de girasol', 'sunflower seeds'], ['semilla de calabaza|pipa de calabaza', 'pumpkin seeds'],
  // Headings and qualifiers that change nothing
  ['ingrediente|ecológico|ecológica|biológico|biológica|orgánico|orgánica', ''],
];

const RU = [
  // Industrial substances
  ['гидролизованный|гидролизат', 'hydrolysed'],
  ['изолят|изолированный', 'isolate'],
  ['белок', 'protein'],
  ['концентрат|концентрированный|восстановленный|восстановленное', 'concentrated'], // восстановленный сок: juice made from concentrate
  ['растительный', 'vegetable'],
  ['молочный белок|сывороточный белок', 'milk protein'],
  ['сухая молочная сыворотка|сухая сыворотка|сухая подсырная сыворотка', 'whey powder'],
  ['молочная сыворотка|сыворотка|подсырная сыворотка', 'whey'],
  ['казеин|казеинат|казеинат натрия', 'casein'],
  ['мальтодекстрин', 'maltodextrin'],
  ['глюкозно-фруктозный сироп|фруктозно-глюкозный сироп|изоглюкоза', 'glucose-fructose syrup'],
  ['кукурузный сироп', 'corn syrup'],
  ['глюкозный сироп|сироп глюкозы|патока|крахмальная патока|мальтозная патока|карамельная патока', 'glucose syrup'],
  ['инвертный сироп|инвертный сахар|инвертированный сахарный сироп', 'invert sugar'],
  ['декстроза', 'dextrose'], ['фруктоза', 'fructose'],
  ['сок', 'juice'],
  ['гидрогенизированный|частично гидрогенизированный|саломас', 'hydrogenated'],
  ['негидрогенизированный|не гидрогенизированный', ''],
  ['переэтерифицированный|интерэтерифицированный', 'interesterified'],
  ['модифицированный', 'modified'],
  ['мясо механической обвалки|мясо птицы механической обвалки|ммо', 'mechanically separated meat'],
  ['пшеничная клейковина|клейковина|пшеничный глютен', 'wheat gluten'],
  ['полидекстроза', 'polydextrose'],
  ['инулин|олигофруктоза|фруктоолигосахарид', 'inulin'],
  // Cosmetic additives
  ['ароматизатор|ароматизирующее вещество|натуральный ароматизатор|ароматизатор идентичный натуральному', 'flavouring'],
  ['ванилин|этилванилин', 'vanillin'],
  ['краситель|пищевой краситель|натуральный краситель', 'colour'],
  ['сахарный колер|колер|карамельный колер', 'caramel colour'],
  ['диоксид титана', 'titanium dioxide'],
  ['подсластитель|сахарозаменитель|заменитель сахара', 'sweetener'],
  ['аспартам', 'aspartame'], ['ацесульфам|ацесульфам калия', 'acesulfame'], ['сахарин|сахаринат натрия', 'saccharin'],
  ['цикламат|цикламат натрия', 'cyclamate'], ['стевиозид|стевия|гликозиды стевиола|экстракт стевии|ребаудиозид', 'steviol'],
  ['сукралоза', 'sucralose'],
  ['сорбит|сорбитол', 'sorbitol'], ['мальтит|мальтитол', 'maltitol'], ['ксилит|ксилитол', 'xylitol'], ['эритрит|эритритол', 'erythritol'], ['изомальт', 'isomalt'],
  ['глутамат натрия|глутамат натрия однозамещенный|глутамат', 'monosodium glutamate'],
  ['инозинат натрия|гуанилат натрия|рибонуклеотиды натрия', 'disodium inosinate'],
  ['дрожжевой экстракт|экстракт дрожжей', 'yeast extract'],
  ['усилитель вкуса|усилитель вкуса и аромата', 'flavour enhancer'],
  ['эмульгатор', 'emulsifier'],
  ['лецитин|соевый лецитин|подсолнечный лецитин', 'lecithin'],
  ['моно- и диглицериды жирных кислот|моно- и диглицериды|моноглицериды|диглицериды', 'mono- and diglycerides'],
  ['загуститель|стабилизатор|структурообразователь|стабилизатор консистенции', 'thickener'],
  ['желирующий агент|желеобразователь|гелеобразователь', 'gelling agent'],
  ['ксантановая камедь|ксантан', 'xanthan gum'], ['гуаровая камедь', 'guar gum'], ['каррагинан|каррагенан', 'carrageenan'],
  ['камедь рожкового дерева|камедь бобов рожкового дерева|камедь плодов рожкового дерева', 'locust bean gum'],
  ['геллановая камедь', 'gellan gum'], ['агар|агар-агар', 'agar'],
  ['карбоксиметилцеллюлоза|натриевая соль карбоксиметилцеллюлозы|камедь целлюлозы', 'cellulose gum'],
  ['метилцеллюлоза', 'methylcellulose'], ['гуммиарабик|камедь акации|аравийская камедь', 'gum arabic'],
  ['пектин', 'pectin'], ['желатин', 'gelatin'],
  ['глазирователь|глазирующий агент|воск карнаубский|шеллак|пчелиный воск', 'glazing agent'],
  ['пеногаситель|антивспениватель|полидиметилсилоксан', 'anti-foaming agent'],
  ['соль-плавитель|эмульгирующая соль', 'emulsifying salts'],
  ['полифосфат', 'polyphosphate'], ['дифосфат|пирофосфат', 'diphosphate'], ['трифосфат', 'triphosphate'],
  ['диоксид углерода|углекислый газ|двуокись углерода', 'carbon dioxide'], ['газированный', 'carbonated'],
  // Purposes that do not by themselves mark ultra-processing
  ['консервант', 'preservative'],
  ['сорбат калия|сорбиновая кислота', 'potassium sorbate'], ['бензоат натрия|бензойная кислота', 'sodium benzoate'],
  ['нитрит натрия|фиксатор окраски', 'sodium nitrite'], ['нитрат калия|нитрат натрия', 'potassium nitrate'],
  ['нитритная соль|нитритно-посолочная смесь|посолочная смесь', 'nitrite salt'],
  ['диоксид серы|сернистый ангидрид|метабисульфит натрия|пиросульфит натрия|сульфит', 'sulphite'],
  ['пропионат кальция', 'calcium propionate'], ['низин', 'nisin'], ['натамицин', 'natamycin'],
  ['антиокислитель|антиоксидант', 'antioxidant'], ['аскорбиновая кислота', 'ascorbic acid'],
  ['аскорбат натрия|изоаскорбат натрия|эриторбат натрия', 'sodium ascorbate'],
  ['токоферол|концентрат смеси токоферолов', 'tocopherol'], ['экстракт розмарина', 'rosemary extract'],
  ['лимонная кислота', 'citric acid'], ['молочная кислота', 'lactic acid'], ['уксусная кислота', 'acetic acid'], ['яблочная кислота', 'malic acid'],
  ['винная кислота|регулятор кислотности|цитрат натрия|цитрат кальция', 'acidity regulator'],
  ['подкислитель', 'acidifier'],
  ['витамин', 'vitamin'], ['железо|фумарат железа|сульфат железа|пирофосфат железа', 'iron'], ['цинк|оксид цинка', 'zinc'],
  ['йод|йодат калия|йодид калия', 'iodine'], ['карбонат кальция', 'calcium carbonate'], ['трикальцийфосфат|фосфат кальция', 'tricalcium phosphate'],
  ['фолиевая кислота', 'folic acid'], ['ниацин|никотинамид', 'niacin'], ['рибофлавин', 'riboflavin'], ['тиамин', 'thiamin'],
  ['минеральные вещества|минеральные соли', 'mineral'],
  ['дрожжи|хлебопекарные дрожжи|прессованные дрожжи|сухие дрожжи', 'yeast'],
  ['закваска|заквасочные микроорганизмы|молочнокислые бактерии|молочнокислые микроорганизмы|бифидобактерии|бактериальная закваска', 'cultures'],
  ['фермент|ферментный препарат', 'enzymes'], ['сычужный фермент|молокосвертывающий фермент', 'rennet'],
  ['разрыхлитель|разрыхлитель теста|карбонат аммония|карбонат натрия|гидрокарбонат аммония', 'raising agent'],
  ['гидрокарбонат натрия|сода пищевая|бикарбонат натрия', 'sodium bicarbonate'],
  ['антислеживающий агент|антикомкователь|антислеживатель', 'anti-caking agent'], ['диоксид кремния', 'silicon dioxide'],
  // Culinary ingredients
  ['сахар|сахар белый|сахар-песок|сахароза|сахарная пудра', 'sugar'],
  ['тростниковый сахар', 'cane sugar'], ['коричневый сахар', 'brown sugar'], ['кокосовый сахар', 'coconut sugar'],
  ['соль|поваренная соль|пищевая соль|поваренная пищевая соль|йодированная соль', 'salt'], ['морская соль', 'sea salt'],
  ['масло', 'oil'], ['растительное масло', 'vegetable oil'],
  ['подсолнечное масло|рафинированное дезодорированное подсолнечное масло', 'sunflower oil'], ['оливковое масло', 'olive oil'],
  ['пальмовое масло|пальмовый жир|пальмоядровое масло|пальмовый олеин|пальмовый стеарин', 'palm oil'],
  ['рапсовое масло', 'rapeseed oil'], ['кокосовое масло', 'coconut oil'], ['соевое масло', 'soybean oil'], ['кукурузное масло', 'corn oil'],
  ['кунжутное масло', 'sesame oil'], ['арахисовое масло', 'peanut oil'],
  ['растительный жир|заменитель молочного жира|эквивалент масла какао|заменитель масла какао', 'vegetable fat'],
  ['сливочное масло|молочный жир', 'butter'], ['топленое масло|гхи', 'ghee'], ['сало|свиной жир|смалец', 'lard'], ['говяжий жир', 'tallow'],
  ['уксус|винный уксус|яблочный уксус|бальзамический уксус|спиртовой уксус', 'vinegar'],
  ['мед|натуральный мед', 'honey'], ['кленовый сироп', 'maple syrup'], ['меласса|черная патока', 'molasses'],
  ['финиковый сироп', 'date syrup'], ['сироп агавы', 'agave syrup'],
  ['крахмал', 'starch'], ['кукурузный крахмал', 'corn starch'], ['картофельный крахмал', 'potato starch'],
  ['пшеничный крахмал', 'wheat starch'], ['рисовый крахмал', 'rice starch'], ['тапиоковый крахмал|крахмал тапиоки', 'tapioca starch'],
  ['вода|питьевая вода|подготовленная вода|очищенная вода', 'water'],
  // Whole foods
  ['мука', 'flour'], ['пшеничная мука|пшеничная хлебопекарная мука', 'wheat flour'],
  ['цельнозерновая мука|пшеничная цельнозерновая мука|обойная мука', 'whole wheat flour'],
  ['ржаная мука|ржаная обдирная мука|ржаная сеяная мука', 'rye flour'], ['рисовая мука', 'rice flour'], ['кукурузная мука', 'corn flour'],
  ['овсяная мука', 'oat flour'], ['гречневая мука', 'buckwheat flour'], ['нутовая мука', 'chickpeas flour'],
  ['манная крупа|манка', 'semolina'],
  ['пшеница', 'wheat'], ['полба|спельта', 'spelt'], ['рожь', 'rye'], ['ячмень', 'barley'],
  ['овсяные хлопья|овес|овсяная крупа', 'oats'], ['рис', 'rice'], ['кукуруза', 'corn'], ['гречка|гречневая крупа', 'buckwheat'],
  ['киноа', 'quinoa'], ['пшено', 'millet'], ['пшеничные отруби|отруби', 'wheat bran'],
  ['молоко|цельное молоко|нормализованное молоко|коровье молоко|питьевое молоко', 'milk'], ['обезжиренное молоко', 'skimmed milk'],
  ['сухое молоко|сухое цельное молоко', 'milk powder'], ['сухое обезжиренное молоко', 'skimmed milk powder'],
  ['сливки', 'cream'], ['йогурт', 'yogurt'], ['сыр|творог', 'cheese'],
  ['яйца|яйцо|куриные яйца|меланж|яичный меланж', 'egg'], ['желток|яичный желток', 'egg yolk'], ['яичный белок', 'egg white'], ['яичный порошок', 'egg powder'],
  ['курица|мясо курицы|куриное филе|мясо цыплят', 'chicken'], ['говядина', 'beef'], ['свинина', 'pork'], ['индейка|мясо индейки', 'turkey'],
  ['рыба', 'fish'], ['тунец', 'tuna'], ['лосось|семга', 'salmon'],
  ['томаты|томат|помидоры', 'tomato'], ['томатная паста|томатное пюре', 'tomato paste'],
  ['картофель', 'potato'], ['лук|репчатый лук', 'onion'], ['чеснок', 'garlic'], ['морковь', 'carrot'], ['сладкий перец|болгарский перец', 'pepper'],
  ['шпинат', 'spinach'], ['горох|зеленый горошек', 'peas'], ['фасоль', 'beans'], ['чечевица', 'lentils'], ['нут', 'chickpeas'],
  ['соя|соевые бобы', 'soy'], ['овощи', 'vegetables'], ['грибы', 'mushroom'], ['огурцы', 'cucumber'],
  ['какао|какао-порошок|алкализованный какао-порошок', 'cocoa powder'], ['тертое какао|какао-масса', 'cocoa mass'], ['какао-масло', 'cocoa butter'],
  ['арахис', 'peanuts'], ['миндаль', 'almonds'], ['фундук|лесной орех', 'hazelnuts'], ['грецкий орех', 'walnuts'], ['кешью', 'cashews'],
  ['кокос|кокосовая стружка', 'coconut'], ['фисташки', 'pistachio'],
  ['кунжут|семена кунжута', 'sesame'], ['тахини|кунжутная паста', 'tahini'],
  ['изюм', 'raisins'], ['финики', 'dates'], ['яблоки|яблоко', 'apple'], ['клубника', 'strawberries'], ['банан', 'banana'], ['фрукты', 'fruit'],
  ['лимон', 'lemon'], ['лимонный сок|сок лимона', 'lemon juice'],
  ['яблочный|яблочное|яблочная', 'apple'], ['апельсин|апельсины|апельсиновый', 'orange'], ['виноград|виноградный', 'grapes'],
  ['груша|груши|грушевый', 'pear'], ['персик|персики|персиковый', 'peach'], ['абрикос|абрикосы|абрикосовый', 'apricots'],
  ['вишня|вишнёвый', 'cherries'], ['ананас|ананасовый', 'pineapple'], ['манго', 'mango'],
  ['специи|пряности', 'spices'], ['травы|пряные травы', 'herbs'], ['паприка', 'paprika'], ['куркума', 'turmeric'], ['кумин|зира', 'cumin'],
  ['корица', 'cinnamon'], ['перец|черный перец|черный молотый перец', 'black pepper'], ['орегано', 'oregano'], ['базилик', 'basil'], ['петрушка', 'parsley'],
  ['ваниль|экстракт ванили', 'vanilla'], ['семена чиа|чиа', 'chia'], ['семена льна|льняное семя', 'flaxseed'],
  ['семена подсолнечника', 'sunflower seeds'], ['семена тыквы|тыквенные семечки', 'pumpkin seeds'], ['кофе', 'coffee'],
  // Headings and qualifiers that change nothing
  ['состав|органический|био', ''],
];

const AR = [
  // Industrial substances
  ['متحلل|محلل مائيا|متحلل مائيا', 'hydrolysed'],
  ['معزول', 'isolate'],
  ['بروتين|بروتينات', 'protein'],
  ['مركز', 'concentrated'],
  ['نباتي', 'vegetable'],
  ['مسحوق مصل اللبن|مصل اللبن المجفف|مسحوق مصل الحليب|مصل الحليب المجفف', 'whey powder'],
  ['مصل اللبن|مصل الحليب|شرش اللبن', 'whey'],
  ['كازين|كازينات|كازينات الصوديوم', 'casein'],
  ['مالتوديكسترين|مالتودكسترين', 'maltodextrin'],
  ['شراب الجلوكوز والفركتوز|شراب الفركتوز والجلوكوز|شراب الذرة عالي الفركتوز|شراب الغلوكوز والفركتوز', 'glucose-fructose syrup'],
  ['شراب الذرة', 'corn syrup'],
  ['شراب الجلوكوز|شراب الغلوكوز|جلوكوز سائل', 'glucose syrup'],
  ['سكر محول|سكر منقلب|شراب السكر المحول', 'invert sugar'],
  ['دكستروز|ديكستروز', 'dextrose'], ['فركتوز|فروكتوز', 'fructose'],
  ['عصير', 'juice'],
  ['مهدرج|مهدرج جزئيا', 'hydrogenated'],
  ['غير مهدرج', ''],
  ['معدل', 'modified'],
  ['لحم مفصول ميكانيكيا|لحم دجاج مفصول ميكانيكيا|لحم مفصول آليا', 'mechanically separated meat'],
  ['جلوتين القمح|غلوتين القمح', 'wheat gluten'],
  ['بولي دكستروز|بوليدكستروز', 'polydextrose'], ['إينولين|انيولين', 'inulin'],
  // Cosmetic additives
  ['منكه|منكهات|نكهة|نكهات|مادة منكهة|مواد منكهة|نكهة طبيعية|نكهة صناعية|نكهة مطابقة للطبيعة', 'flavouring'],
  ['فانيلين|إيثيل فانيلين', 'vanillin'],
  ['ملون|ملونات|لون|ألوان|ملون غذائي|مادة ملونة|مواد ملونة|صبغة غذائية', 'colour'],
  ['كراميل ملون|ملون كراميل|لون كراميل', 'caramel colour'],
  ['ثاني أكسيد التيتانيوم', 'titanium dioxide'],
  ['محليات|محليات صناعية|محلي صناعي|مادة محلية', 'sweetener'],
  ['أسبارتام', 'aspartame'], ['أسيسولفام البوتاسيوم|أسيسولفام', 'acesulfame'], ['سكرين|سكارين|ساكرين', 'saccharin'],
  ['سيكلامات|سيكلامات الصوديوم', 'cyclamate'], ['ستيفيا|جلايكوسيدات الستيفيول|ستيفيول', 'steviol'], ['سكرالوز|سوكرالوز', 'sucralose'],
  ['سوربيتول', 'sorbitol'], ['مالتيتول', 'maltitol'], ['زيليتول', 'xylitol'], ['إريثريتول', 'erythritol'], ['إيزومالت', 'isomalt'],
  ['غلوتامات أحادية الصوديوم|جلوتامات أحادي الصوديوم|أحادي جلوتامات الصوديوم|جلوتامات الصوديوم|غلوتامات الصوديوم|جلوتامات|غلوتامات', 'monosodium glutamate'],
  ['إينوسينات ثنائي الصوديوم|جوانيلات ثنائي الصوديوم|غوانيلات ثنائي الصوديوم', 'disodium inosinate'],
  ['مستخلص الخميرة|خلاصة الخميرة', 'yeast extract'],
  ['محسن نكهة|محسنات النكهة|معزز نكهة|معززات النكهة|محسن طعم|محسنات الطعم', 'flavour enhancer'],
  ['مستحلب|مستحلبات|عامل استحلاب|مادة مستحلبة|مواد مستحلبة', 'emulsifier'],
  ['ليسيثين|ليستين|ليسيتين|ليسيثين الصويا|ليسيثين دوار الشمس|ليسيثين عباد الشمس', 'lecithin'],
  ['أحادي وثنائي الجليسريد|أحادي وثنائي الجليسريدات|أحادي وثنائي جليسريدات الأحماض الدهنية|جليسريدات أحادية وثنائية', 'mono- and diglycerides'],
  ['مكثف|مثخن|مادة مثخنة|مادة مكثفة|مثبت|مثبتات|عامل تثبيت|مادة مثبتة|مواد مثبتة|عامل تكثيف', 'thickener'],
  ['عامل تهلم|مادة هلامية|عامل هلام', 'gelling agent'],
  ['صمغ الزانثان|زانثان', 'xanthan gum'], ['صمغ الغوار|صمغ الجوار', 'guar gum'], ['كاراجينان|كاراجين|كاراجينين', 'carrageenan'],
  ['صمغ الخروب|صمغ بذور الخروب|صمغ حبوب الخروب', 'locust bean gum'], ['صمغ الجيلان|جيلان', 'gellan gum'], ['أجار|أجار أجار', 'agar'],
  ['كربوكسي ميثيل السليلوز|كاربوكسي ميثيل سيليلوز|صمغ السليلوز', 'cellulose gum'], ['ميثيل السليلوز', 'methylcellulose'],
  ['صمغ عربي|صمغ الأكاسيا', 'gum arabic'],
  ['بكتين', 'pectin'], ['جيلاتين|جيلاتين بقري', 'gelatin'],
  ['عامل تلميع|مادة تلميع|عامل تزجيج|شمع الكرنوبا|شيلاك|شمع العسل|شمع النحل', 'glazing agent'],
  ['مضاد للرغوة|مانع رغوة|مانع للرغوة', 'anti-foaming agent'],
  ['أملاح استحلاب|أملاح مستحلبة', 'emulsifying salts'],
  ['بولي فوسفات|متعدد الفوسفات', 'polyphosphate'], ['ثنائي الفوسفات|بيروفوسفات', 'diphosphate'], ['ثلاثي الفوسفات', 'triphosphate'],
  ['ثاني أكسيد الكربون', 'carbon dioxide'], ['مكربن|غازية', 'carbonated'],
  // Purposes that do not by themselves mark ultra-processing
  ['مادة حافظة|مواد حافظة|حافظ|حافظة', 'preservative'],
  ['سوربات البوتاسيوم|حمض السوربيك|سوربات', 'potassium sorbate'], ['بنزوات الصوديوم|حمض البنزويك|بنزوات', 'sodium benzoate'],
  ['نتريت الصوديوم|نيتريت الصوديوم|نتريت|نيتريت', 'sodium nitrite'], ['نترات البوتاسيوم|نترات الصوديوم|نترات', 'potassium nitrate'],
  ['ثاني أكسيد الكبريت|ميتابيسلفيت الصوديوم|ميتابيسلفيت|كبريتيت|كبريتيت الصوديوم', 'sulphite'],
  ['بروبيونات الكالسيوم', 'calcium propionate'], ['نيسين', 'nisin'], ['ناتاميسين', 'natamycin'],
  ['مضاد أكسدة|مضادات الأكسدة|مضاد للأكسدة|مانع تأكسد|مانع للأكسدة', 'antioxidant'],
  ['حمض الأسكوربيك|حامض الأسكوربيك', 'ascorbic acid'], ['أسكوربات الصوديوم', 'sodium ascorbate'], ['توكوفيرول|توكوفيرولات', 'tocopherol'],
  ['مستخلص إكليل الجبل|مستخلص الروزماري', 'rosemary extract'],
  ['حمض الستريك|حامض الستريك|حمض الليمون|حامض الليمون|حمض السيتريك|حمض الليمونيك', 'citric acid'],
  ['حمض اللاكتيك|حامض اللاكتيك|حمض اللبنيك', 'lactic acid'], ['حمض الأسيتيك|حمض الخليك', 'acetic acid'], ['حمض الماليك', 'malic acid'],
  ['حمض الطرطريك|منظم حموضة|منظم الحموضة|منظمات الحموضة|معدل حموضة|منظم للحموضة|سترات الصوديوم|سيترات الصوديوم', 'acidity regulator'],
  ['محمض|مادة محمضة', 'acidifier'],
  ['فيتامين|فيتامينات', 'vitamin'], ['حديد|فومارات الحديدوز|كبريتات الحديدوز', 'iron'], ['زنك|أكسيد الزنك', 'zinc'],
  ['يود|يودات البوتاسيوم|يوديد البوتاسيوم', 'iodine'], ['كربونات الكالسيوم', 'calcium carbonate'], ['فوسفات ثلاثي الكالسيوم', 'tricalcium phosphate'],
  ['حمض الفوليك', 'folic acid'], ['نياسين', 'niacin'], ['ريبوفلافين', 'riboflavin'], ['ثيامين', 'thiamin'],
  ['معادن|أملاح معدنية', 'mineral'],
  ['خميرة|خميرة فورية|خميرة جافة|خميرة الخبز|خميرة طازجة', 'yeast'], ['خميرة طبيعية|خميرة العجين|عجينة مخمرة', 'sourdough'],
  ['بادئ|مزارع بكتيرية|مزرعة بكتيرية|بكتيريا حمض اللاكتيك|بكتيريا نافعة|مزارع حية|بكتيريا حية', 'cultures'],
  ['إنزيم|إنزيمات', 'enzymes'], ['منفحة', 'rennet'],
  ['مسحوق الخبز|بيكنج باودر|بيكينج بودر', 'baking powder'], ['عامل رفع|عوامل رفع|مادة رافعة|مواد رافعة', 'raising agent'],
  ['بيكربونات الصوديوم|صودا الخبز|بيكربونات الصودا', 'sodium bicarbonate'],
  ['مانع للتكتل|مانع تكتل|عامل مانع للتكتل|مضاد للتكتل', 'anti-caking agent'], ['ثاني أكسيد السيليكون|ثاني أكسيد السليكون', 'silicon dioxide'],
  // Culinary ingredients
  ['سكر|سكر أبيض|سكروز|سكر ناعم|سكر بودرة|سكر مكرر', 'sugar'],
  ['سكر القصب|سكر قصب', 'cane sugar'], ['سكر بني|سكر أسمر', 'brown sugar'], ['سكر جوز الهند', 'coconut sugar'],
  ['ملح|ملح طعام|ملح الطعام|ملح مكرر|ملح ميودن|ملح مدعم باليود|كلوريد الصوديوم', 'salt'], ['ملح البحر|ملح بحري', 'sea salt'],
  ['زيت|زيوت', 'oil'], ['زيت نباتي|زيوت نباتية', 'vegetable oil'],
  ['زيت دوار الشمس|زيت عباد الشمس|زيت زهرة الشمس|دوار الشمس|عباد الشمس', 'sunflower oil'],
  ['زيت الزيتون|زيت زيتون بكر|زيت زيتون بكر ممتاز', 'olive oil'],
  ['زيت النخيل|زيت النخيل المكرر|دهن النخيل|زيت نواة النخيل|أولين النخيل|ستيارين النخيل|نخيل', 'palm oil'],
  ['زيت الكانولا|زيت بذور اللفت|كانولا', 'rapeseed oil'], ['زيت جوز الهند', 'coconut oil'], ['زيت الصويا|زيت فول الصويا', 'soybean oil'],
  ['زيت الذرة', 'corn oil'], ['زيت السمسم', 'sesame oil'], ['زيت الفول السوداني', 'peanut oil'], ['زيت الأفوكادو', 'avocado oil'],
  ['دهون نباتية|دهن نباتي|سمن نباتي', 'vegetable fat'],
  ['زبدة|زبدة حيوانية', 'butter'], ['زبدة الكاكاو', 'cocoa butter'], ['سمن|سمن حيواني|سمن بلدي|سمنة', 'ghee'],
  ['شحم|شحم البقر|دهن البقر|دهن حيواني', 'tallow'],
  ['خل|خل العنب|خل التفاح|خل أبيض|خل البلسميك', 'vinegar'],
  ['عسل|عسل نحل|عسل طبيعي', 'honey'], ['شراب القيقب', 'maple syrup'], ['دبس السكر|مولاس', 'molasses'],
  ['دبس التمر|دبس|عسل التمر|سيلان', 'date syrup'], ['شراب الأغاف', 'agave syrup'],
  ['نشا|نشاء', 'starch'], ['نشا الذرة|نشاء الذرة', 'corn starch'], ['نشا البطاطس|نشا البطاطا', 'potato starch'],
  ['نشا القمح', 'wheat starch'], ['نشا الأرز', 'rice starch'], ['نشا التابيوكا|تابيوكا', 'tapioca starch'],
  ['ماء|مياه|مياه شرب|ماء نقي|مياه معدنية', 'water'],
  // Whole foods
  ['دقيق|طحين', 'flour'], ['دقيق القمح|طحين القمح|دقيق أبيض|طحين أبيض|دقيق فاخر', 'wheat flour'],
  ['دقيق القمح الكامل|دقيق أسمر|طحين أسمر|طحين كامل|دقيق كامل|طحين القمح الكامل', 'whole wheat flour'],
  ['دقيق الشعير', 'barley flour'], ['دقيق الجاودار|دقيق الشيلم', 'rye flour'], ['دقيق الأرز', 'rice flour'], ['دقيق الذرة', 'corn flour'],
  ['دقيق الشوفان', 'oat flour'], ['دقيق الحمص', 'chickpeas flour'],
  ['سميد|سميد القمح القاسي|سميد القمح الصلب|قمح قاسي|قمح صلب', 'durum wheat semolina'],
  ['قمح|حبوب القمح', 'wheat'], ['جاودار|شيلم', 'rye'], ['شعير', 'barley'], ['شوفان|رقائق الشوفان', 'oats'], ['أرز|رز', 'rice'], ['ذرة', 'corn'],
  ['حنطة سوداء', 'buckwheat'], ['كينوا', 'quinoa'], ['دخن', 'millet'], ['نخالة القمح|نخالة', 'wheat bran'],
  ['حليب|لبن|حليب كامل الدسم|حليب طازج|حليب بقري|حليب البقر|حليب قليل الدسم', 'milk'], ['حليب خالي الدسم|حليب منزوع الدسم', 'skimmed milk'],
  ['حليب مجفف|حليب بودرة|مسحوق الحليب|حليب مجفف كامل الدسم|بودرة الحليب', 'milk powder'],
  ['حليب مجفف خالي الدسم|حليب مجفف منزوع الدسم|مسحوق حليب خالي الدسم', 'skimmed milk powder'],
  ['قشدة|كريمة|قشطة', 'cream'], ['زبادي|لبن زبادي|يوغرت|لبنة', 'yogurt'], ['جبن|جبنة', 'cheese'],
  ['بيض|بيضة|بيض كامل|بيض طازج', 'egg'], ['صفار البيض|صفار', 'egg yolk'], ['بياض البيض|زلال البيض', 'egg white'], ['مسحوق البيض|بيض مجفف', 'egg powder'],
  ['دجاج|لحم دجاج|صدر دجاج', 'chicken'], ['لحم بقر|لحم بقري|لحم عجل', 'beef'], ['لحم خنزير', 'pork'], ['ديك رومي|لحم ديك رومي', 'turkey'],
  ['سمك|أسماك', 'fish'], ['تونة|تونا', 'tuna'], ['سلمون|سالمون', 'salmon'],
  ['طماطم|بندورة', 'tomato'], ['معجون طماطم|معجون الطماطم|رب البندورة|رب الطماطم|طماطم مهروسة|مركز الطماطم|معجون بندورة', 'tomato paste'],
  ['بطاطس|بطاطا', 'potato'], ['بصل', 'onion'], ['ثوم', 'garlic'], ['جزر', 'carrot'], ['فلفل حلو|فليفلة|فلفل رومي', 'pepper'], ['سبانخ', 'spinach'],
  ['بازلاء|بازيلا|بسلة', 'peas'], ['فاصوليا|فول', 'beans'], ['عدس', 'lentils'], ['حمص|حمص حب', 'chickpeas'], ['صويا|فول الصويا', 'soy'],
  ['خضروات|خضار|خضراوات', 'vegetables'], ['فطر|مشروم', 'mushroom'], ['خيار', 'cucumber'],
  ['كاكاو|مسحوق الكاكاو|مسحوق كاكاو|كاكاو قليل الدسم|بودرة الكاكاو', 'cocoa powder'], ['كتلة الكاكاو|عجينة الكاكاو', 'cocoa mass'],
  ['فول سوداني|فستق سوداني|فستق العبيد', 'peanuts'], ['لوز', 'almonds'], ['بندق', 'hazelnuts'], ['جوز|عين الجمل', 'walnuts'],
  ['كاجو|كاشو', 'cashews'], ['جوز الهند|جوز الهند المبشور', 'coconut'], ['فستق حلبي|فستق', 'pistachio'],
  ['سمسم|بذور السمسم', 'sesame'], ['طحينة|طحينية', 'tahini'],
  ['زبيب', 'raisins'], ['تمر|تمور|عجوة', 'dates'], ['تفاح', 'apple'], ['فراولة|فريز', 'strawberries'], ['موز', 'banana'], ['فواكه|فاكهة', 'fruit'],
  ['ليمون', 'lemon'], ['عصير الليمون|عصير ليمون', 'lemon juice'],
  ['برتقال', 'orange'], ['عنب', 'grapes'], ['كمثرى|إجاص|اجاص', 'pear'], ['خوخ|دراق', 'peach'], ['مشمش', 'apricots'],
  ['كرز', 'cherries'], ['أناناس|اناناس', 'pineapple'], ['مانجو|مانجا|مانغو', 'mango'],
  ['بهارات|توابل', 'spices'], ['أعشاب', 'herbs'], ['بابريكا', 'paprika'], ['كركم', 'turmeric'], ['كمون', 'cumin'], ['قرفة', 'cinnamon'],
  ['فلفل|فلفل أسود', 'black pepper'], ['أوريجانو|زعتر بري', 'oregano'], ['ريحان', 'basil'], ['بقدونس', 'parsley'],
  ['فانيليا|فانيلا|مستخلص الفانيليا|خلاصة الفانيليا', 'vanilla'],
  ['بذور الشيا|شيا', 'chia'], ['بذور الكتان|كتان', 'flaxseed'], ['بذور دوار الشمس|بذور عباد الشمس', 'sunflower seeds'],
  ['بذور اليقطين|بذور القرع', 'pumpkin seeds'], ['قهوة|بن', 'coffee'], ['شاي', 'tea'],
  // Headings and qualifiers that change nothing
  ['المكونات|مكونات|عضوي|عضوية', ''],
];

export const INGREDIENT_TERMS = { fr: FR, es: ES, ru: RU, ar: AR };

const CYR = /[Ѐ-ӿ]/;
const ARAB = /[؀-ۿ]/;
const TOKEN = /[a-zà-ÿЀ-ӿء-يٮ-ۓ]+/g;

const fold = (s) => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/([a-z])[̀-ͯ]+/g, '$1').normalize('NFC')
  .replace(/ё/g, 'е')
  .replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

// One canonical form per word, the same for the lists and for label text.
const RU_ENDINGS = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие', 'ый', 'ий', 'ой',
  'ую', 'юю', 'ых', 'их', 'ов', 'ев', 'ей', 'ам', 'ям', 'ах', 'ях', 'ом', 'ем', 'ою', 'ею', 'а', 'я', 'ы', 'и', 'у', 'ю', 'о', 'е', 'ь', 'й'];
function stemRu(t) {
  for (const e of RU_ENDINGS) if (t.endsWith(e) && t.length - e.length >= 3) return t.slice(0, -e.length);
  return t;
}
function stemLatin(t) {
  let s = t;
  if (s.length > 3 && /[sx]$/.test(s)) s = s.slice(0, -1);
  if (s.length > 3 && s.endsWith('e')) s = s.slice(0, -1);
  return s;
}
const stripArticle = (t) => t.replace(/^(?:وال|بال|لل|ال)(?=..)/, '');
const canon = (t) => (CYR.test(t) ? stemRu(t) : ARAB.test(t) ? stripArticle(t) : stemLatin(t));
const keyOf = (toks) => (toks.length && CYR.test(toks[0]) ? [...toks].sort() : toks).join(' ');

const DICT = new Map();
const AR_WORDS = new Set();
export const CONFLICTS = [];

// ── Label sections ───────────────────────────────────────────────────────
/** The heading that opens an ingredient list on a label, in the six app languages (a regex source). */
export const LIST_HEADER = 'ingredients?|(?:liste des )?ingr[ée]dients?|(?:lista de )?ingredientes?|состав(?:\\s+продукта)?|ингредиенты|(?:ال)?مكوّ?نات|מרכיבים|רכיבים';
const HEADER_WITH_COLON = new RegExp(`(?:^|[^a-zà-ÿа-яё\\u0590-\\u06ff])(?:${LIST_HEADER})\\s*[:：]`, 'i');
const HEADER_AT_START = new RegExp(`^\\s*(?:${LIST_HEADER})(?:\\s*[:：]\\s*|\\s+)`, 'i');
/** True when the text carries an ingredient-list heading with its colon ("Ingredients:", "Состав:", "المكونات:"). */
export const hasListHeader = (text) => HEADER_WITH_COLON.test(String(text));
/** The text without a list heading at its start. */
export const stripListHeader = (text) => String(text).replace(HEADER_AT_START, '');
let MAXN = 1;
for (const [lang, list] of Object.entries(INGREDIENT_TERMS)) {
  for (const [terms, en] of list) {
    for (const term of terms.split('|')) {
      const toks = (fold(term).match(TOKEN) || []).map(canon);
      if (!toks.length) continue;
      const key = keyOf(toks);
      if (DICT.has(key)) { if (DICT.get(key) !== en) CONFLICTS.push(`${lang}: "${term}" → ${en}, already ${DICT.get(key)}`); continue; }
      DICT.set(key, en);
      MAXN = Math.max(MAXN, toks.length);
      if (lang === 'ar') toks.forEach((x) => AR_WORDS.add(x));
    }
  }
}

// Arabic label text: "وملح" (and salt) and plural "منكهات" fall back to a listed word.
function canonInput(t) {
  const c = canon(t);
  if (!ARAB.test(t) || AR_WORDS.has(c)) return c;
  if (t.startsWith('و')) { const d = stripArticle(t.slice(1)); if (AR_WORDS.has(d)) return d; }
  if (c.endsWith('ات') && AR_WORDS.has(c.slice(0, -2))) return c.slice(0, -2);
  return c;
}

// Word order differs between languages ("amidon de maïs modifié", "белок соевый"): settle the few cases the
// English lexicon reads from word order.
function settle(s) {
  const has = (re) => re.test(s);
  if (has(/\bprotein\b/)) {
    if (has(/\bhydrolysed\b/)) return 'hydrolysed protein';
    if (has(/\bisolate\b/)) return 'protein isolate';
    if (has(/\b(milk|whey|casein)\b/)) return 'milk protein';
    if (has(/\bconcentrat(e|ed)\b/)) return 'protein concentrate';
    if (has(/\b(peas|soy|soybeans|rice|wheat|potato|chickpeas|beans|lentils|vegetable)\b/)) return 'plant protein';
    return 'protein';
  }
  if (has(/\bmodified\b/) && has(/\bstarch\b/)) return 'modified starch';
  if (has(/\bjuice\b/) && has(/\bconcentrat(e|ed)\b/)) return 'juice concentrate';
  return s;
}

/**
 * English reading of one ingredient written in French, Spanish, Russian or Arabic, or null when none of its words
 * is listed. Only listed words are kept: "farine de blé type 55" → "wheat flour".
 */
export function translateIngredient(text) {
  const toks = (fold(text).match(TOKEN) || []).map(canonInput);
  const out = [];
  for (let i = 0; i < toks.length;) {
    let n = Math.min(MAXN, toks.length - i);
    for (; n > 0; n--) {
      const v = DICT.get(keyOf(toks.slice(i, i + n)));
      if (v !== undefined) { if (v) out.push(v); break; }
    }
    i += n || 1;
  }
  return out.length ? settle(out.join(' ')) : null;
}
