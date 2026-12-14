import { addLangs } from './i18n/content.js';
import { STUDY_TEXT, STUDY_FIELDS } from './i18n/evidence.js';
// NutriLongevity AI — curated scientific evidence library.
//
// Rules for this file:
//  * Only real, published sources with a DOI or official URL. Run `npm run verify-refs`
//    (needs network access to api.crossref.org) to check every DOI resolves and the title matches.
//  * `inference` states what the design can support:
//      'causal'      – randomised controlled evidence for the stated outcome
//      'association' – observational; cannot prove causation
//      'mixed'       – review pooling RCTs (intermediate outcomes) and cohorts (hard outcomes)
//      'modelling'   – estimates derived from models built on other data
//      'consensus'   – expert definition/guideline
//      'mechanistic' – mechanism-focused review
//  * `n` is participants where reported; null when not applicable or not summarised here.

export const REFERENCES = [
  // ── Mediterranean & Green-Mediterranean ────────────────────────────────
  {
    id: 'predimed2018', title: 'Primary Prevention of Cardiovascular Disease with a Mediterranean Diet Supplemented with Extra-Virgin Olive Oil or Nuts',
    authors: 'Estruch R, Ros E, Salas-Salvadó J, et al.', journal: 'New England Journal of Medicine', year: 2018, doi: '10.1056/NEJMoa1800389',
    design: 'Multicentre randomised controlled trial (PREDIMED), median follow-up 4.8 years', n: 7447,
    findings: 'Adults at high cardiovascular risk assigned to a Mediterranean diet with extra-virgin olive oil (~1 L/week) or mixed nuts (30 g/day) had ~30% fewer major cardiovascular events (MI, stroke, CV death) than a reduced-fat control diet (HR ≈0.69 and ≈0.72).',
    strengths: 'Large RCT with hard clinical endpoints; re-analysed after correcting randomisation deviations.',
    limitations: 'Original 2013 report retracted and re-published because some sites did not randomise individually; control group did not reduce fat much; effect driven mainly by stroke; Spanish older high-risk population.',
    inference: 'causal', level: 'established', topics: ['cardiovascular', 'olive_oil', 'nuts', 'mediterranean'], frameworks: ['med'],
  },
  {
    id: 'tsaban2021', title: 'The effect of green Mediterranean diet on cardiometabolic risk; a randomised controlled trial',
    authors: 'Tsaban G, Yaskolka Meir A, Rinott E, et al.', journal: 'Heart', year: 2021, doi: '10.1136/heartjnl-2020-317802',
    design: 'Randomised controlled trial (DIRECT PLUS), 18 months, three arms', n: 294,
    findings: 'A "green" Mediterranean diet (Mediterranean diet + 28 g walnuts, 3–4 cups green tea and a Mankai/Wolffia globosa shake daily, less red/processed meat) improved LDL cholesterol, insulin resistance and a Framingham risk score more than a standard Mediterranean diet or healthy dietary guidelines.',
    strengths: 'Randomised; long duration; high retention; free-living participants.',
    limitations: 'Mostly men with abdominal obesity at a single workplace in Israel; intermediate risk markers, not clinical events; several components changed together, so the effect of each one is unknown.',
    inference: 'causal', level: 'emerging', topics: ['cardiovascular', 'polyphenols', 'metabolic'], frameworks: ['greenmed'],
  },
  {
    id: 'yaskolka2021', title: 'Effect of green-Mediterranean diet on intrahepatic fat: the DIRECT PLUS randomised controlled trial',
    authors: 'Yaskolka Meir A, Rinott E, Tsaban G, et al.', journal: 'Gut', year: 2021, doi: '10.1136/gutjnl-2020-323106',
    design: 'Randomised controlled trial (DIRECT PLUS, secondary outcome), 18 months', n: 294,
    findings: 'Green-Mediterranean diet roughly doubled the reduction in liver fat measured by MRI compared with the standard Mediterranean diet, with similar weight loss.',
    strengths: 'Randomised; liver fat measured by proton MRS/MRI.',
    limitations: 'Same population limits as DIRECT PLUS; surrogate outcome; multiple components.',
    inference: 'causal', level: 'emerging', topics: ['metabolic', 'polyphenols', 'liver'], frameworks: ['greenmed'],
  },
  {
    id: 'dinu2018', title: 'Mediterranean diet and multiple health outcomes: an umbrella review of meta-analyses of observational studies and randomised trials',
    authors: 'Dinu M, Pagliai G, Casini A, Sofi F.', journal: 'European Journal of Clinical Nutrition', year: 2018, doi: '10.1038/ejcn.2017.58',
    design: 'Umbrella review of meta-analyses (observational and randomised)', n: null,
    findings: 'Higher adherence to a Mediterranean diet was robustly associated with lower overall mortality, cardiovascular disease, coronary heart disease, myocardial infarction, overall cancer incidence, neurodegenerative disease and diabetes.',
    strengths: 'Systematically graded the credibility of evidence across many outcomes.',
    limitations: 'Most evidence is observational; adherence scores differ between studies; residual confounding (e.g. socioeconomic status).',
    inference: 'mixed', level: 'established', topics: ['longevity', 'cardiovascular', 'mediterranean'], frameworks: ['med'],
  },
  {
    id: 'ghosh2020', title: 'Mediterranean diet intervention alters the gut microbiome in older people reducing frailty and improving health status: the NU-AGE 1-year dietary intervention across five European countries',
    authors: 'Ghosh TS, Rampelli S, Jeffery IB, et al.', journal: 'Gut', year: 2020, doi: '10.1136/gutjnl-2019-319654',
    design: 'Randomised dietary intervention, 12 months, older adults in 5 countries (microbiome sub-study)', n: 612,
    findings: 'A Mediterranean-style diet shifted gut microbiome composition; taxa enriched with adherence were associated with lower frailty and inflammatory markers and better cognition.',
    strengths: 'Multinational; one-year intervention; older population.',
    limitations: 'Microbiome–outcome links are associations within the trial; modest changes; adherence-based analyses not fully randomised comparisons.',
    inference: 'mixed', level: 'emerging', topics: ['microbiome', 'aging', 'mediterranean'], frameworks: ['med', 'microbiome'],
  },
  {
    id: 'guaschferre2022', title: 'Consumption of Olive Oil and Risk of Total and Cause-Specific Mortality Among U.S. Adults',
    authors: 'Guasch-Ferré M, Li Y, Willett WC, et al.', journal: 'Journal of the American College of Cardiology', year: 2022, doi: '10.1016/j.jacc.2021.10.041',
    design: 'Two prospective cohorts (Nurses\' Health Study, Health Professionals Follow-up Study), 28 years', n: 92383,
    findings: 'Consuming more than 7 g/day (>½ tablespoon) of olive oil was associated with 19% lower all-cause mortality vs. never/rarely; replacing margarine, butter, mayonnaise or dairy fat with olive oil was associated with lower mortality.',
    strengths: 'Large, long follow-up with repeated diet assessment.',
    limitations: 'Observational; health-conscious US health professionals; self-reported intake.',
    inference: 'association', level: 'established', topics: ['olive_oil', 'longevity'], frameworks: ['med'],
  },

  // ── DASH, sodium ───────────────────────────────────────────────────────
  {
    id: 'appel1997', title: 'A clinical trial of the effects of dietary patterns on blood pressure',
    authors: 'Appel LJ, Moore TJ, Obarzanek E, et al.', journal: 'New England Journal of Medicine', year: 1997, doi: '10.1056/NEJM199704173361601',
    design: 'Randomised controlled feeding trial (DASH), 8 weeks', n: 459,
    findings: 'A diet rich in fruits, vegetables and low-fat dairy with reduced saturated and total fat lowered systolic blood pressure by 5.5 mmHg (11.4 mmHg in people with hypertension) vs. a typical control diet.',
    strengths: 'All food provided; strong internal validity.',
    limitations: 'Short duration; blood pressure is a surrogate outcome.',
    inference: 'causal', level: 'established', topics: ['blood_pressure', 'cardiovascular'], frameworks: ['dash'],
  },
  {
    id: 'sacks2001', title: 'Effects on blood pressure of reduced dietary sodium and the Dietary Approaches to Stop Hypertension (DASH) diet',
    authors: 'Sacks FM, Svetkey LP, Vollmer WM, et al.', journal: 'New England Journal of Medicine', year: 2001, doi: '10.1056/NEJM200101043440101',
    design: 'Randomised controlled feeding trial (DASH-Sodium), 3 sodium levels × 2 diets', n: 412,
    findings: 'Lowering sodium reduced blood pressure on both diets; the combination of DASH diet and low sodium produced the largest reductions.',
    strengths: 'Controlled feeding; dose–response for sodium.',
    limitations: 'Short-term; surrogate endpoint.',
    inference: 'causal', level: 'established', topics: ['blood_pressure', 'sodium'], frameworks: ['dash'],
  },
  {
    id: 'he2013', title: 'Effect of longer term modest salt reduction on blood pressure: Cochrane systematic review and meta-analysis of randomised trials',
    authors: 'He FJ, Li J, MacGregor GA.', journal: 'BMJ', year: 2013, doi: '10.1136/bmj.f1325',
    design: 'Systematic review and meta-analysis of RCTs (≥4 weeks)', n: 3230,
    findings: 'Modest salt reduction for ≥4 weeks lowered blood pressure in people with and without hypertension, with a dose–response relation.',
    strengths: 'Pooled randomised evidence.',
    limitations: 'Heterogeneity between trials; blood pressure is a surrogate outcome.',
    inference: 'causal', level: 'established', topics: ['sodium', 'blood_pressure'], frameworks: ['dash'],
  },
  {
    id: 'chiavaroli2019', title: 'DASH Dietary Pattern and Cardiometabolic Outcomes: An Umbrella Review of Systematic Reviews and Meta-Analyses',
    authors: 'Chiavaroli L, Viguiliouk E, Nishi SK, et al.', journal: 'Nutrients', year: 2019, doi: '10.3390/nu11020338',
    design: 'Umbrella review (cohorts for incidence outcomes, RCTs for risk factors)', n: null,
    findings: 'DASH adherence was associated with lower incidence of cardiovascular disease, coronary heart disease, stroke and diabetes; in trials DASH lowered blood pressure, LDL-cholesterol, HbA1c and body weight.',
    strengths: 'GRADE assessment of certainty.',
    limitations: 'Hard outcomes rest on observational data; certainty for many outcomes rated low to moderate.',
    inference: 'mixed', level: 'established', topics: ['cardiovascular', 'metabolic', 'blood_pressure'], frameworks: ['dash'],
  },

  // ── Fibre, whole grains, carbohydrate quality ──────────────────────────
  {
    id: 'reynolds2019', title: 'Carbohydrate quality and human health: a series of systematic reviews and meta-analyses',
    authors: 'Reynolds A, Mann J, Cummings J, et al.', journal: 'The Lancet', year: 2019, doi: '10.1016/S0140-6736(18)31809-9',
    design: 'Systematic reviews and meta-analyses of 185 prospective studies and 58 clinical trials (WHO-commissioned)', n: 4635,
    findings: 'Highest vs lowest dietary fibre intake was associated with 15–30% lower all-cause and cardiovascular mortality and lower incidence of coronary heart disease, stroke, type 2 diabetes and colorectal cancer; benefits greatest at 25–29 g/day and dose–response suggests more may be better. Trials showed lower body weight, blood pressure and cholesterol with more fibre.',
    strengths: 'Large, systematic; combines cohort dose–response with trials on risk factors.',
    limitations: 'Disease outcomes are observational; trial n refers to the clinical-trial participants; fibre is a marker of overall diet quality.',
    inference: 'mixed', level: 'established', topics: ['fiber', 'longevity', 'wholegrain', 'cardiovascular'], frameworks: ['fiber', 'plantforward'],
  },
  {
    id: 'aune2016wg', title: 'Whole grain consumption and risk of cardiovascular disease, cancer, and all cause and cause specific mortality: systematic review and dose-response meta-analysis of prospective studies',
    authors: 'Aune D, Keum N, Giovannucci E, et al.', journal: 'BMJ', year: 2016, doi: '10.1136/bmj.i2716',
    design: 'Systematic review and dose–response meta-analysis of prospective cohort studies', n: null,
    findings: 'Each 90 g/day of whole grains (≈3 servings) was associated with lower risk of coronary heart disease, cardiovascular disease, cancer and all-cause mortality.',
    strengths: 'Dose–response analysis across many cohorts.',
    limitations: 'Observational; definitions of whole grain vary.',
    inference: 'association', level: 'established', topics: ['wholegrain', 'longevity'], frameworks: ['plantforward', 'fiber'],
  },
  {
    id: 'vanderschoot2022', title: 'The effect of fiber supplementation on chronic constipation in adults: an updated systematic review and meta-analysis of randomized controlled trials',
    authors: 'van der Schoot A, Drysdale C, Whelan K, Dimidi E.', journal: 'The American Journal of Clinical Nutrition', year: 2022, doi: '10.1093/ajcn/nqac184',
    design: 'Systematic review and meta-analysis of RCTs', n: 1251,
    findings: 'Fibre supplementation improved constipation response; psyllium was most studied, and doses >10 g/day for at least 4 weeks appeared most effective.',
    strengths: 'Randomised evidence on a patient-relevant outcome.',
    limitations: 'Mostly supplements (not food fibre); small trials; heterogeneity.',
    inference: 'causal', level: 'established', topics: ['bowel', 'fiber'], frameworks: ['fiber'],
  },
  {
    id: 'chey2021', title: 'Exploratory Comparative Effectiveness Trial of Green Kiwifruit, Psyllium, or Prunes in US Patients With Chronic Constipation',
    authors: 'Chey SW, Chey WD, Jackson K, Eswaran S.', journal: 'The American Journal of Gastroenterology', year: 2021, doi: '10.14309/ajg.0000000000001149',
    design: 'Randomised comparative trial, 4 weeks', n: 79,
    findings: 'Two green kiwifruit per day, prunes and psyllium all increased complete spontaneous bowel movements; kiwifruit was best tolerated.',
    strengths: 'Randomised; practical whole-food comparison.',
    limitations: 'Small, exploratory, no placebo arm, short duration.',
    inference: 'causal', level: 'emerging', topics: ['bowel'], frameworks: ['fiber'],
  },
  {
    id: 'atkinson2021', title: 'International tables of glycemic index and glycemic load values 2021: a systematic review',
    authors: 'Atkinson FS, Brand-Miller JC, Foster-Powell K, Buyken AE, Goletzke J.', journal: 'The American Journal of Clinical Nutrition', year: 2021, doi: '10.1093/ajcn/nqab233',
    design: 'Systematic compilation of measured GI/GL values', n: null,
    findings: 'Reference GI/GL values; legumes, intact whole grains and most fruit have low-to-moderate GI, refined starches higher GI.',
    strengths: 'Standardised measurement methods.',
    limitations: 'Individual glycaemic responses vary considerably; values depend on preparation and the whole meal.',
    inference: 'consensus', level: 'established', topics: ['glucose'], frameworks: ['plantforward'],
  },
  {
    id: 'zeevi2015', title: 'Personalized Nutrition by Prediction of Glycemic Responses',
    authors: 'Zeevi D, Korem T, Zmora N, et al.', journal: 'Cell', year: 2015, doi: '10.1016/j.cell.2015.11.001',
    design: 'Prospective cohort with continuous glucose monitoring + small randomised dietary intervention', n: 800,
    findings: 'Post-meal glucose responses to identical foods varied widely between people and were partly predictable from clinical and gut microbiome features.',
    strengths: 'Large CGM dataset; validation cohort.',
    limitations: 'Short-term glycaemic responses only; prediction algorithm proprietary; clinical benefit not established.',
    inference: 'mixed', level: 'emerging', topics: ['glucose', 'microbiome'], frameworks: ['microbiome'],
  },

  // ── Ultra-processed foods / NOVA ───────────────────────────────────────
  {
    id: 'monteiro2019', title: 'Ultra-processed foods: what they are and how to identify them',
    authors: 'Monteiro CA, Cannon G, Levy RB, et al.', journal: 'Public Health Nutrition', year: 2019, doi: '10.1017/S1368980018003762',
    design: 'Definition / classification paper (NOVA)', n: null,
    findings: 'Defines the four NOVA groups and identifies ultra-processed foods by industrial ingredients rarely used in kitchens (e.g. hydrolysed proteins, maltodextrin, invert sugar, hydrogenated oils) and cosmetic additives (flavours, colours, emulsifiers, sweeteners).',
    strengths: 'Widely used, operational definition.',
    limitations: 'Classification can be ambiguous for some foods; NOVA describes processing, not nutrient content.',
    inference: 'consensus', level: 'established', topics: ['upf'], frameworks: ['nova'],
  },
  {
    id: 'hall2019', title: 'Ultra-Processed Diets Cause Excess Calorie Intake and Weight Gain: An Inpatient Randomized Controlled Trial of Ad Libitum Food Intake',
    authors: 'Hall KD, Ayuketah A, Brychta R, et al.', journal: 'Cell Metabolism', year: 2019, doi: '10.1016/j.cmet.2019.05.008',
    design: 'Inpatient randomised crossover trial, 2 weeks per diet', n: 20,
    findings: 'When offered ultra-processed vs unprocessed diets matched for presented calories, sugar, fat, fibre and macronutrients, participants ate ~500 kcal/day more and gained weight on the ultra-processed diet.',
    strengths: 'Tightly controlled metabolic-ward RCT.',
    limitations: 'Very small, short; diets differed in energy density and eating rate; may not generalise to long-term free-living diets.',
    inference: 'causal', level: 'established', topics: ['upf', 'weight'], frameworks: ['nova'],
  },
  {
    id: 'lane2024', title: 'Ultra-processed food exposure and adverse health outcomes: umbrella review of epidemiological meta-analyses',
    authors: 'Lane MM, Gamage E, Du S, et al.', journal: 'BMJ', year: 2024, doi: '10.1136/bmj-2023-077310',
    design: 'Umbrella review of 45 pooled analyses from 14 meta-analyses', n: 9888373,
    findings: 'Higher ultra-processed food exposure was associated with higher risk of 32 adverse outcomes; convincing evidence for cardiovascular disease mortality, type 2 diabetes and common mental disorders.',
    strengths: 'Very large pooled population; credibility grading.',
    limitations: 'Observational; residual confounding; UPF is a heterogeneous category (some products may not carry risk).',
    inference: 'association', level: 'established', topics: ['upf', 'longevity'], frameworks: ['nova'],
  },

  // ── Fruit, vegetables, nuts, plant-forward ──────────────────────────────
  {
    id: 'aune2017fv', title: 'Fruit and vegetable intake and the risk of cardiovascular disease, total cancer and all-cause mortality—a systematic review and dose-response meta-analysis of prospective studies',
    authors: 'Aune D, Giovannucci E, Boffetta P, et al.', journal: 'International Journal of Epidemiology', year: 2017, doi: '10.1093/ije/dyw319',
    design: 'Systematic review and dose–response meta-analysis of prospective cohorts', n: null,
    findings: 'Lower risk of cardiovascular disease and all-cause mortality was observed up to ~800 g/day of fruit and vegetables (≈10 portions), and of cancer up to ~600 g/day.',
    strengths: 'Dose–response modelling over many cohorts.',
    limitations: 'Observational; measurement error from food questionnaires; confounding by overall lifestyle.',
    inference: 'association', level: 'established', topics: ['fruit_veg', 'longevity'], frameworks: ['plantforward'],
  },
  {
    id: 'aune2016nuts', title: 'Nut consumption and risk of cardiovascular disease, total cancer, all-cause and cause-specific mortality: a systematic review and dose-response meta-analysis of prospective studies',
    authors: 'Aune D, Keum N, Giovannucci E, et al.', journal: 'BMC Medicine', year: 2016, doi: '10.1186/s12916-016-0730-3',
    design: 'Systematic review and dose–response meta-analysis of prospective cohorts', n: null,
    findings: 'A handful of nuts (28 g/day) was associated with lower risk of coronary heart disease, total cardiovascular disease, cancer and all-cause mortality.',
    strengths: 'Consistent findings across populations.',
    limitations: 'Observational; nut eaters tend to have healthier lifestyles.',
    inference: 'association', level: 'established', topics: ['nuts', 'longevity'], frameworks: ['med', 'plantforward'],
  },
  {
    id: 'satija2016', title: 'Plant-Based Dietary Patterns and Incidence of Type 2 Diabetes in US Men and Women: Results from Three Prospective Cohort Studies',
    authors: 'Satija A, Bhupathiraju SN, Rimm EB, et al.', journal: 'PLoS Medicine', year: 2016, doi: '10.1371/journal.pmed.1002039',
    design: 'Three prospective cohorts', n: 200727,
    findings: 'A healthful plant-based diet index (whole grains, fruit, vegetables, nuts, legumes) was associated with substantially lower type 2 diabetes risk, whereas an "unhealthful" plant-based index (refined grains, sweets, sugary drinks) was associated with higher risk.',
    strengths: 'Large cohorts, repeated measures; distinguishes plant-food quality.',
    limitations: 'Observational; mostly white health professionals.',
    inference: 'association', level: 'established', topics: ['metabolic', 'plantforward'], frameworks: ['plantforward'],
  },
  {
    id: 'gbd2019', title: 'Health effects of dietary risks in 195 countries, 1990–2017: a systematic analysis for the Global Burden of Disease Study 2017',
    authors: 'GBD 2017 Diet Collaborators', journal: 'The Lancet', year: 2019, doi: '10.1016/S0140-6736(19)30041-8',
    design: 'Comparative risk assessment modelling', n: null,
    findings: 'Estimated 11 million deaths in 2017 attributable to dietary risks; leading risks were high sodium, low whole grains and low fruit.',
    strengths: 'Global scope; systematic.',
    limitations: 'Model-based estimates relying on observational risk relationships and uncertain intake data.',
    inference: 'modelling', level: 'established', topics: ['longevity', 'sodium', 'wholegrain'], frameworks: ['plantforward'],
  },
  {
    id: 'fadnes2022', title: 'Estimating impact of food choices on life expectancy: A modeling study',
    authors: 'Fadnes LT, Økland JM, Haaland ØA, Johansson KA.', journal: 'PLoS Medicine', year: 2022, doi: '10.1371/journal.pmed.1003889',
    design: 'Modelling study based on meta-analyses and GBD data', n: null,
    findings: 'Modelled that a sustained change from a typical Western diet to an "optimised" diet (more legumes, whole grains, nuts; less red/processed meat) could be associated with gains in life expectancy, largest when started young.',
    strengths: 'Transparent model; translates evidence to an interpretable metric.',
    limitations: 'Not measured longevity — estimates inherit the uncertainty and confounding of the observational inputs. Should not be read as an individual prediction.',
    inference: 'modelling', level: 'emerging', topics: ['longevity', 'legumes'], frameworks: ['plantforward'],
  },
  {
    id: 'bouvard2015', title: 'Carcinogenicity of consumption of red and processed meat',
    authors: 'Bouvard V, Loomis D, Guyton KZ, et al. (IARC Monograph Working Group)', journal: 'The Lancet Oncology', year: 2015, doi: '10.1016/S1470-2045(15)00444-1',
    design: 'Expert evaluation (IARC Monographs)', n: null,
    findings: 'Processed meat classified as carcinogenic to humans (Group 1) for colorectal cancer; red meat as probably carcinogenic (Group 2A).',
    strengths: 'Systematic expert hazard identification.',
    limitations: 'Hazard classification reflects strength of evidence, not size of risk.',
    inference: 'consensus', level: 'established', topics: ['red_meat'], frameworks: ['plantforward'],
  },

  {
    id: 'imamura2015', title: 'Consumption of sugar sweetened beverages, artificially sweetened beverages, and fruit juice and incidence of type 2 diabetes: systematic review, meta-analysis, and estimation of population attributable fraction',
    authors: 'Imamura F, O’Connor L, Ye Z, et al.', journal: 'BMJ', year: 2015, doi: '10.1136/bmj.h3576',
    design: 'Systematic review and meta-analysis of prospective cohort studies', n: null,
    findings: 'Each additional daily serving of sugar-sweetened beverages was associated with ~18% higher incidence of type 2 diabetes (13% after adjusting for adiposity). Artificially sweetened beverages and fruit juice showed weaker associations, with likely bias.',
    strengths: 'Large pooled cohorts; sensitivity analyses for adiposity and publication bias.',
    limitations: 'Observational; residual confounding; dietary self-report.',
    inference: 'association', level: 'established', topics: ['metabolic', 'glucose'], frameworks: [],
  },

  // ── Polyphenols ────────────────────────────────────────────────────────
  {
    id: 'perezjimenez2010', title: 'Identification of the 100 richest dietary sources of polyphenols: an application of the Phenol-Explorer database',
    authors: 'Pérez-Jiménez J, Neveu V, Vos F, Scalbert A.', journal: 'European Journal of Clinical Nutrition', year: 2010, doi: '10.1038/ejcn.2010.221',
    design: 'Food composition database analysis', n: null,
    findings: 'Ranks foods by polyphenol content per 100 g and per serving; spices, cocoa, berries, nuts, olives, flaxseed, coffee and tea are among the richest sources.',
    strengths: 'Systematic compilation of analytical data.',
    limitations: 'Content varies widely by variety, processing and analytical method; content ≠ bioavailability or health effect.',
    inference: 'consensus', level: 'established', topics: ['polyphenols'], frameworks: ['polyphenols'],
  },

  // ── Microbiome, fermented foods, prebiotics ─────────────────────────────
  {
    id: 'wastyk2021', title: 'Gut-microbiota-targeted diets modulate human immune status',
    authors: 'Wastyk HC, Fragiadakis GK, Perelman D, et al.', journal: 'Cell', year: 2021, doi: '10.1016/j.cell.2021.06.019',
    design: 'Randomised prospective study, 10 weeks (high-fermented-food vs high-fibre diet)', n: 36,
    findings: 'A high-fermented-food diet (~6 servings/day) increased gut microbiota diversity and decreased 19 inflammatory markers; the high-fibre diet did not increase diversity over 10 weeks, with responses depending on baseline microbiota.',
    strengths: 'Randomised; deep immune and microbiome profiling.',
    limitations: 'Very small; short; healthy adults; clinical relevance of diversity change not established.',
    inference: 'causal', level: 'emerging', topics: ['microbiome', 'fermented'], frameworks: ['microbiome'],
  },
  {
    id: 'mcdonald2018', title: 'American Gut: an Open Platform for Citizen Science Microbiome Research',
    authors: 'McDonald D, Hyde E, Debelius JW, et al.', journal: 'mSystems', year: 2018, doi: '10.1128/mSystems.00031-18',
    design: 'Cross-sectional citizen-science cohort (>10,000 participants with stool samples)', n: null,
    findings: 'Participants reporting >30 different plant types per week had more diverse gut microbiota than those eating ≤10 types.',
    strengths: 'Very large microbiome dataset.',
    limitations: 'Cross-sectional, self-selected, self-reported diet — association only; the "30 plants" figure is a descriptive cut-off, not a tested target.',
    inference: 'association', level: 'emerging', topics: ['microbiome', 'plant_diversity'], frameworks: ['microbiome'],
  },
  {
    id: 'makki2018', title: 'The Impact of Dietary Fiber on Gut Microbiota in Host Health and Disease',
    authors: 'Makki K, Deehan EC, Walter J, Bäckhed F.', journal: 'Cell Host & Microbe', year: 2018, doi: '10.1016/j.chom.2018.05.012',
    design: 'Narrative review', n: null,
    findings: 'Fermentable fibres are metabolised by gut microbes into short-chain fatty acids (acetate, propionate, butyrate) that support colonic barrier function and have metabolic and immune effects; low-fibre diets erode microbial diversity in animal models.',
    strengths: 'Comprehensive mechanistic synthesis.',
    limitations: 'Much mechanistic evidence comes from animal and in-vitro models.',
    inference: 'mechanistic', level: 'established', topics: ['microbiome', 'fiber'], frameworks: ['microbiome', 'fiber'],
  },
  {
    id: 'gibson2017', title: 'Expert consensus document: The International Scientific Association for Probiotics and Prebiotics (ISAPP) consensus statement on the definition and scope of prebiotics',
    authors: 'Gibson GR, Hutkins R, Sanders ME, et al.', journal: 'Nature Reviews Gastroenterology & Hepatology', year: 2017, doi: '10.1038/nrgastro.2017.75',
    design: 'Expert consensus', n: null,
    findings: 'Defines a prebiotic as "a substrate that is selectively utilized by host microorganisms conferring a health benefit"; inulin-type fructans and galacto-oligosaccharides are the best-established.',
    strengths: 'International expert consensus.',
    limitations: 'Definition, not outcome evidence.',
    inference: 'consensus', level: 'established', topics: ['microbiome', 'prebiotics'], frameworks: ['microbiome', 'fiber'],
  },
  {
    id: 'marco2021', title: 'The International Scientific Association for Probiotics and Prebiotics (ISAPP) consensus statement on fermented foods',
    authors: 'Marco ML, Sanders ME, Gänzle M, et al.', journal: 'Nature Reviews Gastroenterology & Hepatology', year: 2021, doi: '10.1038/s41575-020-00390-5',
    design: 'Expert consensus', n: null,
    findings: 'Defines fermented foods as "foods made through desired microbial growth and enzymatic conversions of food components"; not all contain live microbes (e.g. pasteurised, baked), and only some qualify as probiotic.',
    strengths: 'Clarifies terminology used in research and labelling.',
    limitations: 'Definition; evidence for health effects of most individual fermented foods remains limited.',
    inference: 'consensus', level: 'established', topics: ['fermented', 'microbiome'], frameworks: ['microbiome'],
  },

  // ── Energy & protein ───────────────────────────────────────────────────
  {
    id: 'mifflin1990', title: 'A new predictive equation for resting energy expenditure in healthy individuals',
    authors: 'Mifflin MD, St Jeor ST, Hill LA, et al.', journal: 'The American Journal of Clinical Nutrition', year: 1990, doi: '10.1093/ajcn/51.2.241',
    design: 'Cross-sectional measurement study (indirect calorimetry)', n: 498,
    findings: 'Derived the Mifflin–St Jeor equation for resting energy expenditure from weight, height, age and sex.',
    strengths: 'Validated in later comparisons as among the most accurate common equations for adults.',
    limitations: 'Individual error can be ±10% or more; less accurate in some ethnic groups, very obese or very lean people and athletes.',
    inference: 'consensus', level: 'established', topics: ['energy'], frameworks: [],
  },
  {
    id: 'morton2018', title: 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults',
    authors: 'Morton RW, Murphy KT, McKellar SR, et al.', journal: 'British Journal of Sports Medicine', year: 2018, doi: '10.1136/bjsports-2017-097608',
    design: 'Systematic review and meta-analysis of 49 RCTs', n: 1863,
    findings: 'Protein supplementation modestly augmented resistance-training gains in muscle mass and strength; benefits plateaued around 1.6 g/kg/day total protein (95% CI up to ~2.2).',
    strengths: 'Randomised evidence; meta-regression for dose.',
    limitations: 'Effect sizes modest; mostly young trained men; supplementation context.',
    inference: 'causal', level: 'established', topics: ['protein', 'exercise'], frameworks: [],
  },
  {
    id: 'bauer2013', title: 'Evidence-based recommendations for optimal dietary protein intake in older people: a position paper from the PROT-AGE Study Group',
    authors: 'Bauer J, Biolo G, Cederholm T, et al.', journal: 'Journal of the American Medical Directors Association', year: 2013, doi: '10.1016/j.jamda.2013.05.021',
    design: 'Expert position paper', n: null,
    findings: 'Recommends 1.0–1.2 g/kg/day protein for healthy adults over 65, higher with acute or chronic disease (except severe kidney disease).',
    strengths: 'International expert synthesis.',
    limitations: 'Based partly on short-term studies; not universally adopted.',
    inference: 'consensus', level: 'established', topics: ['protein', 'aging'], frameworks: [],
  },
  {
    id: 'jager2017', title: 'International Society of Sports Nutrition Position Stand: protein and exercise',
    authors: 'Jäger R, Kerksick CM, Campbell BI, et al.', journal: 'Journal of the International Society of Sports Nutrition', year: 2017, doi: '10.1186/s12970-017-0177-8',
    design: 'Position stand (review)', n: null,
    findings: 'For exercising people, 1.4–2.0 g/kg/day protein, distributed as ~0.25–0.40 g/kg doses every 3–4 h, including after exercise, supports muscle protein synthesis.',
    strengths: 'Summarises a large body of acute and training studies.',
    limitations: 'Society position; many studies short-term with surrogate outcomes.',
    inference: 'consensus', level: 'established', topics: ['protein', 'exercise'], frameworks: [],
  },

  // ── Nutrient profiling & guidelines ────────────────────────────────────
  {
    id: 'fulgoni2009', title: 'Development and validation of the nutrient-rich foods index: a tool to measure nutritional quality of foods',
    authors: 'Fulgoni VL 3rd, Keast DR, Drewnowski A.', journal: 'The Journal of Nutrition', year: 2009, doi: '10.3945/jn.108.101360',
    design: 'Index development and validation against the Healthy Eating Index (NHANES)', n: null,
    findings: 'The NRF9.3 index (9 nutrients to encourage, 3 to limit, per 100 kcal) best predicted overall diet quality (HEI) among tested variants.',
    strengths: 'Validated against an independent diet-quality measure.',
    limitations: 'Validated against diet quality, not health outcomes; nutrient-based only (ignores processing and bioactives).',
    inference: 'consensus', level: 'established', topics: ['nutrient_density'], frameworks: [],
  },
  {
    id: 'who2015sugars', title: 'Guideline: Sugars intake for adults and children',
    authors: 'World Health Organization', journal: 'WHO', year: 2015, doi: null, url: 'https://www.who.int/publications/i/item/9789241549028',
    design: 'Guideline based on systematic reviews', n: null,
    findings: 'Recommends free sugars below 10% of energy intake, with a conditional recommendation to go below 5%.',
    strengths: 'GRADE-based guideline.',
    limitations: 'Main evidence for the <5% target is on dental caries; conditional recommendation.',
    inference: 'consensus', level: 'established', topics: ['sugar'], frameworks: [],
  },
  {
    id: 'iom2005', title: 'Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids',
    authors: 'Institute of Medicine', journal: 'The National Academies Press', year: 2005, doi: '10.17226/10490',
    design: 'Dietary Reference Intakes report', n: null,
    findings: 'Sets the Adequate Intake for fibre at 14 g per 1000 kcal, the protein RDA at 0.8 g/kg/day and Acceptable Macronutrient Distribution Ranges (carbohydrate 45–65%, fat 20–35%, protein 10–35% of energy).',
    strengths: 'Authoritative reference values.',
    limitations: 'Population reference values, not individual prescriptions.',
    inference: 'consensus', level: 'established', topics: ['fiber', 'protein', 'energy'], frameworks: [],
  },
  {
    id: 'dga2020', title: 'Dietary Guidelines for Americans, 2020–2025',
    authors: 'U.S. Department of Agriculture and U.S. Department of Health and Human Services', journal: 'USDA/HHS', year: 2020, doi: null, url: 'https://www.dietaryguidelines.gov/',
    design: 'National dietary guideline', n: null,
    findings: 'Limit added sugars and saturated fat to <10% of calories each and sodium to <2,300 mg/day; emphasises vegetables, fruits, whole grains, legumes, nuts and seafood.',
    strengths: 'Systematic evidence review process.',
    limitations: 'Population guidance; some recommendations based on limited evidence.',
    inference: 'consensus', level: 'established', topics: ['sodium', 'sugar', 'saturated_fat'], frameworks: ['dash'],
  },
];

export const REF_MAP = Object.fromEntries(REFERENCES.map((r) => [r.id, r]));

/** A study's design, findings, strengths or limitations in a language; English when there is no translation. */
export function refText(r, field, lang) {
  const i = STUDY_FIELDS.indexOf(field);
  return (lang && lang !== 'en' && i >= 0 && STUDY_TEXT[lang]?.[r.id]?.[i]) || r[field];
}
/** True when a study has its own text in this language (English counts as its own). */
export const hasRefText = (r, lang) => lang === 'en' || Boolean(STUDY_TEXT[lang]?.[r.id]);

export function refLink(r) {
  return r.doi ? `https://doi.org/${r.doi}` : r.url;
}

// ── Nutritional frameworks compared in the research screen ────────────────
export const FRAMEWORKS = [
  { id: 'greenmed', name: { en: 'Green Mediterranean', he: 'ים-תיכוני ירוק' },
    summary: { en: 'Mediterranean diet plus extra polyphenols (green tea 3–4 cups/day, walnuts 28 g/day, a Mankai/duckweed shake) and minimal red/processed meat.', he: 'תזונה ים-תיכונית בתוספת פוליפנולים (3–4 כוסות תה ירוק ביום, 28 ג׳ אגוזי מלך ביום, שייק מנקאי) ומינימום בשר אדום/מעובד.' },
    evidence: { en: 'Promising RCT evidence on risk markers (DIRECT PLUS); no hard-outcome trials yet; one population.', he: 'ראיות RCT מבטיחות על סמני סיכון (DIRECT PLUS); עדיין אין ניסויים עם תוצאים קליניים; אוכלוסייה אחת.' },
    strength: 2, refs: ['tsaban2021', 'yaskolka2021'] },
  { id: 'med', name: { en: 'Traditional Mediterranean', he: 'ים-תיכוני מסורתי' },
    summary: { en: 'Vegetables, fruit, legumes, whole grains, nuts, extra-virgin olive oil as main fat, fish, moderate dairy, little red meat and sweets.', he: 'ירקות, פירות, קטניות, דגנים מלאים, אגוזים, שמן זית כתית כשומן עיקרי, דגים, מוצרי חלב במתינות, מעט בשר אדום וממתקים.' },
    evidence: { en: 'Strongest overall evidence: a large RCT with clinical events (PREDIMED) plus consistent cohort data.', he: 'הראיות החזקות ביותר: RCT גדול עם אירועים קליניים (PREDIMED) ונתוני עוקבה עקביים.' },
    strength: 3, refs: ['predimed2018', 'dinu2018', 'guaschferre2022', 'ghosh2020'] },
  { id: 'dash', name: { en: 'DASH', he: 'DASH' },
    summary: { en: 'Fruit, vegetables, low-fat dairy, whole grains, nuts, legumes; limited sodium, sweets and saturated fat.', he: 'פירות, ירקות, מוצרי חלב דלי שומן, דגנים מלאים, אגוזים, קטניות; הגבלת נתרן, ממתקים ושומן רווי.' },
    evidence: { en: 'Strong causal evidence for lowering blood pressure; observational evidence for lower CVD incidence.', he: 'ראיות סיבתיות חזקות להורדת לחץ דם; ראיות תצפיתיות לירידה בתחלואת לב.' },
    strength: 3, refs: ['appel1997', 'sacks2001', 'chiavaroli2019', 'he2013'] },
  { id: 'plantforward', name: { en: 'Whole-food plant-forward', he: 'מבוסס צמחים ממזון מלא' },
    summary: { en: 'Mostly minimally processed plant foods; animal foods optional and modest. Quality of plant foods matters (healthful vs unhealthful plant-based indices).', he: 'בעיקר מזון צמחי מעובד מינימלית; מזון מן החי אופציונלי ובמתינות. איכות המזון הצמחי קובעת.' },
    evidence: { en: 'Consistent cohort associations with lower diabetes, CVD and mortality; mainly observational.', he: 'קשרים עקביים במחקרי עוקבה לסיכון נמוך יותר לסוכרת, מחלות לב ותמותה; בעיקר תצפיתי.' },
    strength: 2, refs: ['satija2016', 'aune2017fv', 'aune2016wg', 'aune2016nuts', 'fadnes2022'] },
  { id: 'nova', name: { en: 'NOVA classification', he: 'סיווג NOVA' },
    summary: { en: 'Classifies foods by degree of processing: 1 unprocessed/minimally processed, 2 culinary ingredients, 3 processed, 4 ultra-processed.', he: 'סיווג מזון לפי מידת העיבוד: 1 לא מעובד/מעובד מינימלית, 2 רכיבי בישול, 3 מעובד, 4 אולטרה-מעובד.' },
    evidence: { en: 'One small inpatient RCT shows overeating on UPF diets; large observational literature links UPF to many outcomes.', he: 'RCT קטן אחד מראה אכילת יתר בתזונה אולטרה-מעובדת; ספרות תצפיתית רחבה מקשרת לתוצאים רבים.' },
    strength: 2, refs: ['monteiro2019', 'hall2019', 'lane2024'] },
  { id: 'microbiome', name: { en: 'Microbiome diversity research', he: 'מחקר מגוון המיקרוביום' },
    summary: { en: 'Diet diversity, fibre and fermented foods shape gut microbial communities and their metabolites.', he: 'מגוון תזונתי, סיבים ומזון מותסס מעצבים את קהילת חיידקי המעי ותוצריהם.' },
    evidence: { en: 'Emerging: mechanisms are plausible and composition changes are reproducible, but links to clinical outcomes in humans are not yet established.', he: 'מתפתח: המנגנונים סבירים ושינויי הרכב ניתנים לשחזור, אך הקשר לתוצאים קליניים בבני אדם טרם הוכח.' },
    strength: 1, refs: ['wastyk2021', 'mcdonald2018', 'makki2018', 'ghosh2020'] },
  { id: 'fiber', name: { en: 'Dietary fibre & prebiotics', he: 'סיבים תזונתיים ופרה-ביוטיקה' },
    summary: { en: '25–30+ g/day fibre from varied whole foods; prebiotic fibres (inulin/fructans, GOS) selectively feed beneficial microbes.', he: '25–30+ ג׳ סיבים ביום ממגוון מזונות מלאים; סיבים פרה-ביוטיים מזינים באופן סלקטיבי חיידקים מועילים.' },
    evidence: { en: 'Strong, consistent dose–response associations with lower mortality and chronic disease; trials show improved risk factors and bowel function.', he: 'קשרי מינון-תגובה חזקים ועקביים עם תמותה ותחלואה נמוכות; ניסויים מראים שיפור בגורמי סיכון ובתפקוד המעי.' },
    strength: 3, refs: ['reynolds2019', 'vanderschoot2022', 'gibson2017', 'makki2018'] },
  { id: 'polyphenols', name: { en: 'Polyphenol-rich patterns', he: 'דפוסים עשירים בפוליפנולים' },
    summary: { en: 'Berries, cocoa, tea, coffee, olives/EVOO, nuts, herbs and spices supply polyphenols, many of which are metabolised by gut microbes.', he: 'פירות יער, קקאו, תה, קפה, זיתים/שמן זית, אגוזים ותבלינים מספקים פוליפנולים, שרבים מהם מפורקים ע״י חיידקי המעי.' },
    evidence: { en: 'Food-composition data are solid; health effects of specific polyphenol intakes are mostly observational or from short-term trials.', he: 'נתוני ההרכב מוצקים; ההשפעות הבריאותיות בעיקר תצפיתיות או מניסויים קצרים.' },
    strength: 1, refs: ['perezjimenez2010', 'tsaban2021'] },
];

// ── Gut-health topics (mechanism + evidence level) ────────────────────────
export const GUT_TOPICS = [
  { id: 'fiber_div', tag: null, level: 'established',
    title: { en: 'Fibre quantity and variety', he: 'כמות וגיוון סיבים' },
    mechanism: { en: 'Different fibres (beta-glucans, pectins, arabinoxylans, fructans, resistant starch) are fermented by different microbes in the colon into short-chain fatty acids such as butyrate, the main fuel of colonocytes, which also supports gut barrier integrity.', he: 'סיבים שונים מותססים בידי חיידקים שונים במעי הגס לחומצות שומן קצרות שרשרת כמו בוטיראט – מקור האנרגיה העיקרי של תאי המעי, התומך בשלמות מחסום המעי.' },
    refs: ['makki2018', 'reynolds2019'] },
  { id: 'plants30', tag: 'plant', level: 'emerging',
    title: { en: 'Plant diversity (~30 plants/week)', he: 'מגוון צמחים (~30 בשבוע)' },
    mechanism: { en: 'Each plant brings a different mix of fibres and polyphenols, plausibly supporting a wider range of microbes. The 30-plants figure comes from a cross-sectional association, not a trial.', he: 'כל צמח מביא תמהיל שונה של סיבים ופוליפנולים, מה שעשוי לתמוך במגוון רחב יותר של חיידקים. המספר 30 מגיע מקשר חתך, לא מניסוי.' },
    refs: ['mcdonald2018'] },
  { id: 'prebiotic', tag: 'prebiotic', level: 'established',
    title: { en: 'Prebiotic foods', he: 'מזונות פרה-ביוטיים' },
    mechanism: { en: 'Inulin-type fructans (onion, garlic, leek, asparagus, chicory) and galacto-oligosaccharides (legumes) are selectively used by bifidobacteria and other beneficial taxa. They can cause gas/bloating, especially in IBS (high-FODMAP).', he: 'פרוקטנים מסוג אינולין (בצל, שום, כרישה, אספרגוס) וגלקטו-אוליגוסכרידים (קטניות) מנוצלים באופן סלקטיבי בידי ביפידובקטריה. עלולים לגרום לגזים, במיוחד ב-IBS.' },
    refs: ['gibson2017'] },
  { id: 'rs', tag: 'rs', level: 'emerging',
    title: { en: 'Resistant starch', he: 'עמילן עמיד' },
    mechanism: { en: 'Starch that escapes digestion in the small intestine (legumes, slightly green bananas, cooked-and-cooled potatoes, rice and pasta, oats) and is fermented in the colon, notably producing butyrate. Human outcome data are still limited.', he: 'עמילן שאינו מתעכל במעי הדק (קטניות, בננה ירקרקה, תפו״א/אורז/פסטה שבושלו וקוררו) ומותסס במעי הגס ליצירת בוטיראט. נתוני תוצאים בבני אדם עדיין מוגבלים.' },
    refs: ['makki2018'] },
  { id: 'fermented', tag: 'fermented', level: 'emerging',
    title: { en: 'Fermented foods', he: 'מזונות מותססים' },
    mechanism: { en: 'Yogurt, kefir, unpasteurised sauerkraut and kimchi can supply live microbes and fermentation metabolites. A small RCT found increased microbiota diversity and lower inflammatory markers; larger trials are needed. Many fermented foods are high in salt.', he: 'יוגורט, קפיר, כרוב כבוש לא מפוסטר וקימצ׳י יכולים לספק חיידקים חיים ותוצרי תסיסה. RCT קטן מצא עלייה במגוון ירידה בסמני דלקת; נדרשים ניסויים גדולים. רבים עתירי מלח.' },
    refs: ['wastyk2021', 'marco2021'] },
  { id: 'legumes', tag: 'legume', level: 'established',
    title: { en: 'Legumes', he: 'קטניות' },
    mechanism: { en: 'Combine soluble and insoluble fibre, resistant starch and oligosaccharides. Increase gradually and soak/rinse to improve tolerance.', he: 'משלבות סיבים מסיסים ובלתי מסיסים, עמילן עמיד ואוליגוסכרידים. להגדיל בהדרגה ולהשרות/לשטוף לשיפור הסבילות.' },
    refs: ['reynolds2019', 'fadnes2022'] },
  { id: 'wholegrain', tag: 'wholegrain', level: 'established',
    title: { en: 'Whole grains', he: 'דגנים מלאים' },
    mechanism: { en: 'Bran supplies arabinoxylans and beta-glucans; intact grains have slower digestion than refined flours.', he: 'הסובין מספק ארבינוקסילנים ובטא-גלוקנים; דגנים שלמים מתעכלים לאט יותר מקמח מזוקק.' },
    refs: ['aune2016wg', 'reynolds2019'] },
  { id: 'bowel', tag: null, level: 'established',
    title: { en: 'Bowel regularity', he: 'סדירות יציאות' },
    mechanism: { en: 'Fibre increases stool water and bulk; kiwifruit, prunes and psyllium have randomised evidence for constipation. Increase fibre gradually (≈5 g/week) with enough fluids.', he: 'סיבים מגדילים את נפח ולחות הצואה; לקיווי, שזיפים מיובשים ופסיליום יש ראיות אקראיות לעצירות. להעלות סיבים בהדרגה (~5 ג׳ בשבוע) עם שתייה מספקת.' },
    refs: ['vanderschoot2022', 'chey2021'] },
];
for (const f of FRAMEWORKS) ['name', 'summary', 'evidence'].forEach((k, i) => addLangs(f[k], (c) => c.framework?.[f.id]?.[i]));
for (const g of GUT_TOPICS) ['title', 'mechanism'].forEach((k, i) => addLangs(g[k], (c) => c.gut?.[g.id]?.[i]));
