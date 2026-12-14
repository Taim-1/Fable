import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { isValidWikidataId } from './wikidata-utils.mjs';
import {
  AUDIALA_ATTRIBUTION,
  AUDIALA_CSV_URL,
  AUDIALA_LICENSE,
  AUDIALA_MIN_SITELINKS,
  AUDIALA_REPOSITORY_URL,
  AUDIALA_SOURCE_COMMIT,
  makeAudialaLocalizedLabelsQuery,
  parseAudialaPlaceCandidates,
} from './audiala-places.mjs';

const TARGET_PER_CATEGORY = 12_500;
const TARGET_TOTAL = TARGET_PER_CATEGORY * 8;
const MAX_PER_CATEGORY = TARGET_PER_CATEGORY;
// Source-backed counts and the playable word bank are validated separately.
// Small Wikidata packs are supplemented by FABLE's reviewed multilingual starter bank.
const MIN_PER_CATEGORY = 0;
export const OUTSIDE_MIN_PER_CATEGORY = MIN_PER_CATEGORY;
export const OUTSIDE_MIN_SITELINKS = 50;
export const OUTSIDE_MIN_SITELINKS_BY_CATEGORY = Object.freeze({
  food: 50, drinks: 50, places: 50, animals: 50,
  tools: 50, clothing: 50, sports: 50, transport: 50,
});
export function minimumSitelinksForCategory(categoryId) {
  return OUTSIDE_MIN_SITELINKS_BY_CATEGORY[categoryId] ?? OUTSIDE_MIN_SITELINKS;
}
const PAGE_SIZE = 250; // Bounded query windows; cursor pagination resumes within each category root. Revisions are checkpointed.
export const OUTSIDE_LIBRARY_QUERY_REVISION = 17;

const LIBRARY_LANGUAGES = ['ar', 'en', 'fr', 'es'];

export function isGloballyUniqueEntry(qid, localizedLabels, seenIds, seenLabels) {
  return isValidWikidataId(qid)
    && !seenIds.has(qid)
    && LIBRARY_LANGUAGES.every(language => {
      const label = localizedLabels?.[language];
      if (typeof label !== 'string') return false;
      const normalized = normalize(label, language);
      const seen = seenLabels?.[language];
      return normalized.length > 0
        && seen instanceof Set
        && !seen.has(normalized)
        && !seen.has(label);
    });
}
export const SPARQL_ENDPOINTS = Object.freeze([
  {
    url: 'https://query-next.wikidata.org/sparql',
    timeout: '40s',
    bodyMode: 'form',
    requestTimeoutMs: 55_000,
  },
  {
    url: 'https://query.wikidata.org/sparql',
    timeout: '40s',
    bodyMode: 'form',
    requestTimeoutMs: 55_000,
  },
  {
    // Independent QLever mirror: a third fallback when both Wikimedia query
    // services are overloaded. It accepts raw SPARQL POST bodies and standard
    // SPARQL Results JSON, which keeps the parser identical across endpoints.
    url: 'https://qlever.dev/api/wikidata',
    timeout: null,
    bodyMode: 'raw',
    requestTimeoutMs: 120_000,
  },
]);

const categories = [
  { id: 'food', roots: ['Q2095', 'Q746549', 'Q19861951', 'Q25403900', 'Q951964', 'Q26902770', 'Q4498085', 'Q182940', 'Q772630', 'Q41415', 'Q477248', 'Q13270', 'Q13266', 'Q1401891', 'Q1470834', 'Q6460735', 'Q11004', 'Q3314483'], qualityRevision: 5 },
  {
    id: 'drinks',
    roots: ['Q2647467', 'Q40050', 'Q147538', 'Q893', 'Q8486', 'Q6097', 'Q8492', 'Q8495', 'Q1884224', 'Q19359564', 'Q1872262', 'Q11090700', 'Q125078160'],
    excludeRoots: ['Q154'],
    qualityRevision: 3,
  },
  {
    id: 'places',
    roots: [
      // Curated points of interest are preferred before broad settlement classes.
      'AUDIALA_PLACES_CSV',
      'Q2221906', 'Q515', 'Q3957', 'Q532', 'Q6256', 'Q82794', 'Q23442', 'Q23397', 'Q8502',
      // Additional high-level, well-defined place and landmark classes.
      'Q210272', 'Q41176', 'Q33506', 'Q22698', 'Q1107656', 'Q24398318', 'Q4989906',
      'Q2416723', 'Q16999091', 'Q1785071', 'Q9259', 'Q3395377', 'Q109607', 'Q7075',
      'Q811979', 'Q842858', 'Q3152824', 'Q11635', 'Q839954', 'Q39614', 'Q12280',
      'Q39715', 'Q483110', 'Q1200957', 'Q167346', 'Q2281788',
    ],
    qualityRevision: 10,
  },
  {
    id: 'animals',
    roots: ['Q729', 'Q16521', 'Q7377', 'Q5113', 'Q152', 'Q1390', 'Q10811', 'Q10908', 'Q622852', 'Q39201', 'Q1756633'],
    excludeRoots: ['Q5', 'Q41710'],
    qualityRevision: 8,
  },
  { id: 'tools', roots: ['Q39546', 'Q2578402', 'Q1310214', 'Q3773693', 'Q212920', 'Q2041172', 'Q875696'], excludeRoots: ['Q34379'], excludeWeapons: true, qualityRevision: 8 },
  { id: 'clothing', roots: ['Q11460', 'Q161928', 'Q14952', 'Q9053464', 'Q3172759', 'Q22676', 'Q76768', 'Q815554', 'Q200539', 'Q4388799', 'Q645292'], qualityRevision: 4 },
  { id: 'sports', roots: ['Q31629', 'Q349', 'Q2312410', 'Q542', 'Q31920', 'Q61065', 'Q877517', 'Q2426135', 'Q216048'], qualityRevision: 5 },
  {
    id: 'transport',
    roots: ['Q42889', 'Q106839123', 'Q334166', 'Q11436', 'Q1229765', 'Q11446', 'Q35872'],
    excludeWeapons: true,
    qualityRevision: 8,
  },
];

export const OUTSIDE_CATEGORY_ORDER = Object.freeze(categories.map(category => category.id));
export const OUTSIDE_CATEGORY_ROOTS = Object.freeze(Object.fromEntries(
  categories.map(category => [category.id, Object.freeze([...category.roots])]),
));

/** A collection is publishable only when every category reaches the full target. */
export function findCategoriesBelowFullTarget(counts) {
  return OUTSIDE_CATEGORY_ORDER.filter(category =>
    !Number.isSafeInteger(counts?.[category]) || counts[category] < TARGET_PER_CATEGORY,
  );
}


const prompts = {
  food: 'كلمة من تصنيف الأكل',
  drinks: 'مشروب غير كحولي',
  places: 'مكان معروف أو موقع جغرافي',
  animals: 'حيوان أو نوع حيواني',
  tools: 'أداة أو غرض للاستعمال اليومي',
  clothing: 'قطعة ملابس أو إكسسوار',
  sports: 'رياضة أو نشاط رياضي',
  transport: 'وسيلة نقل',
};

const sleepMs = ms => sleep(ms);
const MIN_QUERY_INTERVAL_MS = 1_500;
let lastQueryStartedAt = 0;

export function parseRetryAfterMs(value, now = Date.now()) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1_000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

async function waitForQuerySlot() {
  const delay = MIN_QUERY_INTERVAL_MS - (Date.now() - lastQueryStartedAt);
  if (delay > 0) await sleepMs(delay);
  lastQueryStartedAt = Date.now();
}
const qidFromUri = uri => uri.slice(uri.lastIndexOf('/') + 1);
let audialaCandidateCache = null;

async function loadAudialaCandidates() {
  if (audialaCandidateCache) return audialaCandidateCache;
  const response = await fetch(AUDIALA_CSV_URL, {
    headers: { Accept: 'text/csv' },
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error('Audiala Places source returned HTTP ' + response.status + '.');
  const csv = await response.text();
  audialaCandidateCache = parseAudialaPlaceCandidates(csv, AUDIALA_MIN_SITELINKS);
  console.log('Loaded ' + audialaCandidateCache.length.toLocaleString('en-US')
    + ' curated Audiala place candidates with at least ' + AUDIALA_MIN_SITELINKS
    + ' Wikimedia sitelinks.');
  return audialaCandidateCache;
}

async function fetchAudialaPage(cursor) {
  const candidates = await loadAudialaCandidates();
  const remaining = cursor === null ? candidates : candidates.filter(candidate => candidate.qid > cursor);
  return remaining.slice(0, PAGE_SIZE).map(candidate => ({
    item: { value: 'http://www.wikidata.org/entity/' + candidate.qid },
    en: { value: candidate.name_en },
    fr: { value: candidate.name_fr },
    es: { value: candidate.name_es },
    sitelinks: { value: String(candidate.sitelinks) },
  }));
}

async function fetchAudialaLocalizedLabels(qids) {
  if (!qids.length) return [];
  return requestBindings(
    makeAudialaLocalizedLabelsQuery(qids),
    'loading canonical Arabic, English, French, and Spanish labels for ' + qids.length + ' Audiala places',
  );
}
const normalize = (value, language) => {
  let normalized = value.normalize('NFKC').toLocaleLowerCase(language).normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0640]/gu, '')
    .replace(/\p{M}/gu, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
  if (language === 'ar') normalized = normalized.replace(/ة/g, 'ه');
  return normalized.replace(/[\s\p{P}\p{S}]+/gu, '');
};

const GLOBAL_UNSUITABLE_LABEL = /\b(?:weapon|weapons|military|armou?red|fighter|bomber|warship|firearm|ammunition|explosive|missile|torpedo|rifle|pistol|machine gun|bomb|alcohol|alcoholic|beer|wine|vodka|whisky|whiskey|liquor|rum|gin|tequila|brandy|sake|champagne|cocktail|cannabis|marijuana|cocaine|disambiguation|wikimedia category|wikimedia list|list of|trademark|registered trademark|brand of|brand name|product line|commercial product|manufacturer|DOP|PDO|AOP|PGI)\b/i;
const FOOD_NON_ITEM = /\b(?:cuisine|diet|dietary|vegetarianism|junk food|fast food|food waste|food industry|food security|food culture|food group|food system|nutrition|gastronomy|culinary practice|meal plan|eating habit|breakfast|brunch|lunch|dinner|supper|drink|beverage|juice|tea|coffee|shark|bleach|detergent|disinfectant|pesticide|fertilizer|naproxen|medication|medicine|pharmaceutical|painkiller|analgesic|household cleaning agent|solvent|antioxidant|beeswax|essential oil|food additive|dairy product|root vegetable|seafood|legume|nectar|probiotic|umami|buffer solution|drinking straw)\b/i;
const FOOD_LABEL_NON_ITEM = /^(?:seed|cereal|breakfast|meal|food|drink|beverage|bleach|naproxen|antioxidant|beeswax|essential oil|food additive|dairy product|root vegetable|seafood|legume|nectar|probiotic|probiotics|umami|buffer solution|drinking straw|grain|gadidae)$/i;
const FOOD_TAXONOMIC_DESCRIPTION = /\b(?:species of (?:tree|plant|fungus|fungi|mushroom)|plant species|fungal species|taxonomic group|genus of|family of fungi|scientific name|cultivar of|variety of|subspecies|botanical variety|taxonomic variety)\b/i;
const FOOD_TAXONOMIC_VARIANT_LABEL = /^[A-Z][a-z]{2,}\s+[a-z][a-z-]{2,}(?:\s+(?:var\.|subsp\.|ssp\.)\s*[a-z-]+)?$/;
const FOOD_AR_UNFAMILIAR = new Set(['أنبج', 'جاكية', 'قنبيط أخضر', 'محصول حبوب', 'بذرة'].map(value => normalize(value, 'ar')));
const FOOD_BRAND_LABEL = /\b(?:pepsi|coca[- ]cola|coke|sprite|fanta|snickers|oreo|nutella|pringles|kitkat|red bull|monster energy)\b/i;
const SCIENTIFIC_BINOMIAL_LABEL = /^[A-Z][a-z]{2,}(?:\s+[a-z][a-z-]{2,}){1,3}$/;
const ANIMAL_LABEL_NON_ITEM = /^(?:animal|animalia|animal kingdom|mammal|mammalia|reptile|reptilia|amphibian|amphibia|arthropod|arthropoda|insect|insecta|primate|hominidae|cetacea|livestock|vertebrate|invertebrate|apis|ursidae|felidae|canidae|bovidae|cervidae|lacertilia|king|eurasian eagle-owl|ungulate|cephalochordata|platyhelminthes|palaeognathae|poultry|bird of prey|seabird|marine mammal|imago|drone|war elephant|matsya)$/i;
const ANIMAL_DESCRIPTION_NON_ITEM = /\b(?:genus of|family of|subfamily of|order of|class of|phylum of|subphylum of|clade of|taxonomic group|biological taxon|subspecies|sub-species|superfamily|superorder|suborder|infraorder|subclass|infraclass|tribe of|genus|family|subfamily|order|class|phylum|subphylum|clade|taxon|taxonomy|group of animals|group of birds|bird of prey|seabird|marine mammal|mythological creature|fictional animal|individual animal)\b/i;
const ANIMAL_NON_ANIMAL_DESCRIPTION = /\b(?:plant|tree|fungus|fungi|alga|algae|bacterium|bacteria|microorganism)\b/i;
const TOOL_NON_ITEM = /\b(?:clothing|apparel|garment|footwear|trousers|pants|shirt|skirt|dress|socks?|shoes?|boots?|hats?|caps?|scarf|scarves|gloves?|bra|underwear|hijab|necktie|tie|musical instrument|music instrument|instrument of music|piano|guitar|violin|viola|cello|saxophone|clarinet|flute|trumpet|trombone|harp|accordion|drum|cannon|knife|sword|arrow|rifle|pistol|firearm|gun|barnstar|wikimedia|space telescope|space observatory|global positioning system|gps|laser|radar|computer hardware|motherboard|hard disk|random access memory|ram|central processing unit|cpu|compact disc|telescope|abacus|scythe|plough|plow|tattoo|crown|ring|lens|weapon|military|combat|ammunition|explosive|chemical|cleaning agent|detergent|pesticide|fertilizer|medication|medicine|pharmaceutical|electronic component|computer software|microcontroller|processor|video game|game console|smartphone|mobile phone|product model|award|medal|trophy|decoration|plant species|food additive)\b/i;
const SPORTS_NON_ITEM = /\b(?:art|poker|gambling|go|yoga|national basketball association|nba|formula one|la liga|premier league|world cup|championship|league|sports federation|sports association|governing body|video game|mobile game|computer game|online game|console game|e-sport|esport|skydiving|bungee jumping|base jumping|wingsuit flying|paintball|bullfighting|cockfight|cockfighting|arms race|extreme sport|dangerous sport|cliff diving|free solo climbing|stunt sport|hang gliding|paragliding|underwater diving|parkour|caving|speleology|falconry)\b/i;
const PLACE_NON_ITEM = /\b(?:empire|historical empire|administrative division|municipality|prefecture|department|district|former country|former state|autonomous region|subdivision|administrative region|european union|(?<!sovereign )state in|province of|territory of|terrorist attack|bombing|bombings|massacre|humanitarian award|honorary title|honorary award|service organization|service organisation|membership organization|membership organisation|nonprofit organization|non-profit organization|international organization|international organisation|charitable organization|charitable organisation)\b/i;
const PLACE_LABEL_NON_ITEM = /^(?:sea|river|continent|city|mountain|ocean|state|province|territory|county|district|municipality|administrative division)$/i;
const TRANSPORT_NON_ITEM = /\b(?:international space station|space station|artificial satellite|satellite|spacecraft|space shuttle|space telescope|space observatory|space probe|lunar probe|space mission|spaceflight|space vehicle|orbital vehicle|interplanetary|planetary probe|voyager|kite|unmanned aerial vehicle|drone|airbus|boeing|elevator|lift|escalator|aircraft|mule|donkey|horse|animal-powered vehicle|rms titanic|titanic|military helicopter|attack helicopter|fighter aircraft|bomber aircraft|siege|combat|offensive|assault|space debris|planetary rover|lunar lander|space exploration|historic warship|military vessel|military vehicle|fictional vehicle|vehicle model|ship model|aircraft model)\b/i;
const TRANSPORT_MODEL_LABEL = /\b(?:UH[- ]?1|Mi[- ]?8|Tu[- ]?134|Il[- ]?76|F[- ]?16|Boeing\s+\d{2,4}|Airbus\s+A\d{2,3})\b/i;
const DRINK_NON_ITEM = /\b(?:cheese|cheddar|roquefort|curd|breast milk|human milk)\b/i;
const DRINK_BRAND_LABEL = /\b(?:pepsi|coca[- ]cola|coke|sprite|fanta|red bull|monster energy)\b/i;
const PLACE_DESCRIPTION_NON_ITEM = /\b(?:bombing|bombings|terrorist attack|massacre|award|honorary title|humanitarian award|service organization|service organisation|membership organization|membership organisation|international organization|international organisation|nonprofit organization|non-profit organization|charitable organization|charitable organisation)\b/i;
const TOOL_DESCRIPTION_NON_ITEM = /\b(?:plant species|species of plant|species of [a-z]+ plant|food plant|edible plant|cereal crop|crop plant|plant extract|species of (?:herb|spice|grain|fruit|vegetable)|edible (?:herb|spice|grain|fruit|vegetable)|culinary (?:herb|spice)|semiconductor|electronic component|computer component|chemical reagent|pharmaceutical)\b/i;
const CLOTHING_NON_ITEM = /\b(?:hookah|shisha|waterpipe|tobacco pipe|smoking pipe|smoking device|tobacco|body armor|body armour|armour|armor|protective gear|protective clothing|military uniform|combat uniform|hazmat suit)\b/i;

export function isSuitableLocalizedLabel(categoryId, language, value) {
  if (typeof value !== 'string' || value.trim().length < 2 || value.length > 64) return false;
  if (language === 'ar' && !/[\u0600-\u06FF]/u.test(value)) return false;
  if (categoryId === 'food' && language === 'ar'
    && (normalize(value, 'ar') === normalize('معصوب', 'ar') || FOOD_AR_UNFAMILIAR.has(normalize(value, 'ar')))) return false;
  return true;
}

export function isSuitableLibraryConcept(categoryId, englishLabel, englishDescription = '', sitelinks = OUTSIDE_MIN_SITELINKS) {
  if (!Number.isSafeInteger(Number(sitelinks)) || Number(sitelinks) < minimumSitelinksForCategory(categoryId)) return false;
  const text = (String(englishLabel || '') + ' ' + String(englishDescription || ''))
    .normalize('NFKC')
    .toLocaleLowerCase('en')
    .replace(/[_-]+/g, ' ');

  if (!text.trim() || GLOBAL_UNSUITABLE_LABEL.test(text)) return false;
  if (categoryId === 'food'
    && (FOOD_NON_ITEM.test(text)
      || FOOD_TAXONOMIC_DESCRIPTION.test(String(englishDescription || ''))
      || FOOD_BRAND_LABEL.test(String(englishLabel || ''))
      || FOOD_LABEL_NON_ITEM.test(String(englishLabel || ''))
      || SCIENTIFIC_BINOMIAL_LABEL.test(String(englishLabel || ''))
      || FOOD_TAXONOMIC_VARIANT_LABEL.test(String(englishLabel || '')))) {
    return false;
  }
  if (categoryId === 'drinks' && (DRINK_NON_ITEM.test(text) || DRINK_BRAND_LABEL.test(String(englishLabel || '')))) return false;

  if (categoryId === 'animals') {
    const rawAnimalLabel = String(englishLabel || '').normalize('NFKC').trim();
    if (ANIMAL_LABEL_NON_ITEM.test(rawAnimalLabel)
      || /\b(?:gay men|trans woman|transgender|homosexual|sexual orientation|gender identity|human|people|person|hominid|hominin|hominoidea|hominini|homo sapiens)\b/i.test(text)
      || ANIMAL_DESCRIPTION_NON_ITEM.test(String(englishDescription || ''))
      || ANIMAL_NON_ANIMAL_DESCRIPTION.test(String(englishDescription || ''))
      || (SCIENTIFIC_BINOMIAL_LABEL.test(rawAnimalLabel)
        && /\b(?:species|genus|family|taxonomic|scientific name)\b/i.test(String(englishDescription || '')))) {
      return false;
    }
  }
  if (categoryId === 'tools' && (TOOL_NON_ITEM.test(text)
    || TOOL_DESCRIPTION_NON_ITEM.test(String(englishDescription || ''))
    || /\b(?:company|corporation|business|manufacturer|brand|brewery|firmware|software|hookah|shisha|waterpipe|tobacco|smoking)\b/i.test(text))) return false;
  if (categoryId === 'sports' && SPORTS_NON_ITEM.test(text)) return false;
  if (categoryId === 'places'
    && (PLACE_NON_ITEM.test(text)
      || PLACE_DESCRIPTION_NON_ITEM.test(String(englishDescription || ''))
      || PLACE_LABEL_NON_ITEM.test(String(englishLabel || '').trim()))) return false;
  if (categoryId === 'clothing'
    && (CLOTHING_NON_ITEM.test(text)
      || /\b(?:tattoo|barnstar|wikimedia|crown|award badge|honour badge)\b/i.test(text))) return false;
  if (categoryId === 'transport'
    && (TRANSPORT_NON_ITEM.test(text)
      || TRANSPORT_MODEL_LABEL.test(String(englishLabel || ''))
      || SCIENTIFIC_BINOMIAL_LABEL.test(String(englishLabel || '')))) {
    return false;
  }

  if (categoryId === 'animals'
    && /\b(?:people|person|human|human being|ethnic group|population group|human population|nationality|ethnicity)\b/i.test(text)) {
    return false;
  }
  if (categoryId === 'tools'
    && /\b(?:musical instrument|music instrument|instrument of music|buffo bass|flageolet|seal of|bass)\b/i.test(text)) {
    return false;
  }
  if (categoryId === 'transport'
    && /\b(?:military|combat|fighting|fighter|bomber|armou?red|tank|warship|attack aircraft)\b/i.test(text)) {
    return false;
  }
  if (categoryId === 'sports'
    && /\b(?:archery|target shooting|hunting sport|firearms sport)\b/i.test(text)) {
    return false;
  }
  return true;
}

export function makeQuery(category, root, cursor = null) {
  if (!isValidWikidataId(root)) throw new TypeError('Invalid Wikidata category root: ' + root);
  if (cursor !== null && !isValidWikidataId(cursor)) {
    throw new TypeError('Invalid Wikidata pagination cursor: ' + cursor);
  }
  if (category.excludeRoots !== undefined && (!Array.isArray(category.excludeRoots) || category.excludeRoots.some(id => !isValidWikidataId(id)))) {
    throw new TypeError('Invalid Wikidata exclusion roots for category query.');
  }

  // Keep the source query cheap and paginated. Complex recursive anti-joins
  // caused endpoint timeouts; the candidate filter applies exclusions locally
  // using canonical English labels/descriptions before localization.
  const cursorFilter = cursor ? 'FILTER(STR(?item) > "http://www.wikidata.org/entity/' + cursor + '")' : '';
  const minimumSitelinks = minimumSitelinksForCategory(category.id);
  const categoryFilter = category.id === 'animals'
    ? [
      'FILTER NOT EXISTS { ?item wdt:P31/wdt:P279* wd:Q5 . }',
      // Q16521 includes all biological taxa; parent-taxon ancestry limits this query to Animalia.
      ...(root === 'Q16521' ? ['FILTER EXISTS { ?item wdt:P171* wd:Q729 . }'] : []),
    ].join('\n')
    : '';
  return [
    'SELECT ?item ?en ?sitelinks ?description WHERE {',
    '  {',
    '    SELECT DISTINCT ?item ?en ?sitelinks WHERE {',
    '      { ?item wdt:P31/wdt:P279* wd:' + root + ' . }',
    '      UNION',
    '      { ?item wdt:P279+ wd:' + root + ' . }',
    '      ?item wikibase:sitelinks ?sitelinks ;',
    '            rdfs:label ?en .',
    '      FILTER(?item != wd:' + root + ')',
    '      FILTER(?sitelinks >= ' + minimumSitelinks + ')',
    '      FILTER(LANG(?en) = "en")',
    '      FILTER(STRLEN(STR(?en)) >= 2 && STRLEN(STR(?en)) <= 64)',
    '      ' + cursorFilter,
    '    }',
    '    ORDER BY ?item',
    '    LIMIT ' + PAGE_SIZE,
    '  }',
    '  OPTIONAL { ?item schema:description ?description . FILTER(LANG(?description) = "en") }',
    '  ' + categoryFilter,
    '}',
    'ORDER BY ?item',
  ].join('\n');
}

export function makeLabelsQuery(qids) {
  if (!Array.isArray(qids) || qids.some(qid => !isValidWikidataId(qid))) {
    throw new TypeError('Localized labels require valid Wikidata item IDs.');
  }
  const values = [...new Set(qids)].map(qid => 'wd:' + qid).join(' ');
  if (!values) return '';
  // Only canonical labels are accepted. Alias labels can be regional,
  // informal, or ambiguous, which is not suitable for a general party game.
  return [
    'SELECT ?item ?language ?label WHERE {',
    '  VALUES ?item { ' + values + ' }',
    '  ?item rdfs:label ?label .',
    '  BIND(LANG(?label) AS ?language)',
    '  FILTER(?language IN ("ar", "fr", "es"))',
    '  FILTER(STRLEN(STR(?label)) >= 2 && STRLEN(STR(?label)) <= 64)',
    '}',
    'ORDER BY ?item ?language',
  ].join('\n');
}

export function addQleverPrefixes(query) {
  return [
    'PREFIX wd: <http://www.wikidata.org/entity/>',
    'PREFIX wdt: <http://www.wikidata.org/prop/direct/>',
    'PREFIX wikibase: <http://wikiba.se/ontology#>',
    'PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>',
    'PREFIX schema: <http://schema.org/>',
    query,
  ].join('\n');
}

async function requestBindings(query, description) {
  let lastError;

  for (const endpoint of SPARQL_ENDPOINTS) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await waitForQuerySlot();
        const url = new URL(endpoint.url);
        if (endpoint.timeout) url.searchParams.set('timeout', endpoint.timeout);
        const rawQuery = endpoint.bodyMode === 'raw';
        const body = rawQuery ? addQleverPrefixes(query) : new URLSearchParams({ query }).toString();

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            Accept: 'application/sparql-results+json',
            'Content-Type': rawQuery ? 'application/sparql-query' : 'application/x-www-form-urlencoded',
            'User-Agent': 'FABLE-Game-Library/1.0 (open educational party-game content; github.com/Taim-1/Fable)',
          },
          body,
          signal: AbortSignal.timeout(endpoint.requestTimeoutMs),
        });

        if (response.status === 429) {
          const retryAfter = parseRetryAfterMs(response.headers.get('retry-after'));
          const message = (await response.text().catch(() => '')).slice(0, 500);
          const error = new Error(
            endpoint.url + ' returned HTTP 429 while ' + description +
            (message ? ': ' + message : ''),
          );
          error.status = 429;
          error.retryAfterMs = retryAfter ?? 60_000;

          // Honor Retry-After (or pause for one minute when the service omits it).
          // Do not immediately switch endpoints to evade a rate limit.
          if (attempt < 2) {
            console.warn(
              endpoint.url + ' rate limited ' + description +
              '; pausing for ' + Math.ceil(error.retryAfterMs / 1_000) + ' seconds.',
            );
            await sleepMs(error.retryAfterMs);
            lastError = error;
            continue;
          }
          throw error;
        }

        if (!response.ok) {
          const message = (await response.text().catch(() => '')).slice(0, 500);
          const error = new Error(
            endpoint.url + ' returned HTTP ' + response.status +
            (message ? ': ' + message : ''),
          );
          error.status = response.status;
          if (response.status !== 429 && response.status < 500) throw error;
          lastError = error;
          if (attempt < 2) await sleepMs(Math.min(30_000, 5_000 * (2 ** attempt)));
          continue;
        }

        const result = await response.json();
        if (!Array.isArray(result?.results?.bindings)) {
          throw new Error(endpoint.url + ' returned an invalid SPARQL response.');
        }
        return result.results.bindings;
      } catch (error) {
        if (error?.status === 429) throw error;
        if (error?.status && error.status < 500) throw error;
        lastError = error;
        if (attempt < 2) await sleepMs(Math.min(30_000, 2_500 * (2 ** attempt)));
      }
    }
  }

  throw new Error(
    'All Wikidata query endpoints failed while ' + description + ': ' + String(lastError),
  );
}

async function fetchPage(category, root, cursor) {
  return requestBindings(
    makeQuery(category, root, cursor),
    'collecting ' + category.id + ' items under root ' + root,
  );
}

async function fetchLabels(qids) {
  if (!qids.length) return [];
  return requestBindings(makeLabelsQuery(qids), 'loading localized labels for ' + qids.length + ' entries');
}
function cleanLabel(value) {
  return (value || '').normalize('NFC').replace(/\s+/gu, ' ').trim();
}


export function restoreCheckpointCursor(value, rootCount) {
  const validRootCount = Number.isSafeInteger(rootCount) && rootCount > 0;
  const validRootIndex = validRootCount && Number.isSafeInteger(value?.rootIndex)
    && value.rootIndex >= 0 && value.rootIndex <= rootCount;
  const validLastQid = value?.lastQid === null
    || (typeof value?.lastQid === 'string' && isValidWikidataId(value.lastQid));

  if (!validRootIndex || !validLastQid || (value.rootIndex === rootCount && value.lastQid !== null)) {
    return { rootIndex: 0, lastQid: null };
  }
  return { rootIndex: value.rootIndex, lastQid: value.lastQid };
}

export function isValidCheckpointBank(value, categoryId = null) {
  if (!Array.isArray(value) || value.length > TARGET_PER_CATEGORY) return false;

  const seenIds = new Set();
  const seenLabels = Object.fromEntries(
    LIBRARY_LANGUAGES.map(language => [language, new Set()]),
  );

  return value.every(row => {
    if (!Array.isArray(row) || row.length !== 5 || typeof row[0] !== 'string'
      || !row[0].startsWith('wd-') || !isValidWikidataId(row[0].slice(3))
      || row.slice(1).some(label => typeof label !== 'string' || label.trim().length < 2 || label.length > 64)
      || (categoryId !== null && (
        !isSuitableLibraryConcept(categoryId, row[2], '', minimumSitelinksForCategory(categoryId))
        || LIBRARY_LANGUAGES.some((language, index) =>
          !isSuitableLocalizedLabel(categoryId, language, row[index + 1]))
      ))) {
      return false;
    }

    const qid = row[0].slice(3);
    if (seenIds.has(qid)) return false;

    const normalized = Object.fromEntries(
      LIBRARY_LANGUAGES.map((language, index) => [language, normalize(row[index + 1], language)]),
    );
    if (LIBRARY_LANGUAGES.some(language =>
      !normalized[language] || seenLabels[language].has(normalized[language]))) {
      return false;
    }

    seenIds.add(qid);
    for (const language of LIBRARY_LANGUAGES) seenLabels[language].add(normalized[language]);
    return true;
  });
}

const checkpointDir = new URL('../.cache/', import.meta.url);
const checkpointPath = new URL('../.cache/outside-library-progress.json', import.meta.url);
const checkpointTempPath = new URL('../.cache/outside-library-progress.json.tmp', import.meta.url);

let stopRequested = false;
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopRequested = true;
    console.warn('Received ' + signal + '; will stop after the current page and preserve the checkpoint.');
  });
}
const categorySignatures = new Map(categories.map(category => [
  category.id,
  JSON.stringify({
    revision: OUTSIDE_LIBRARY_QUERY_REVISION,
    minimumSitelinks: minimumSitelinksForCategory(category.id),
    canonicalLabelsOnly: true,
    globalUniqueness: true,
    id: category.id,
    roots: category.roots,
    excludeWeapons: Boolean(category.excludeWeapons),
    excludeRoots: category.excludeRoots ?? [],
    qualityRevision: category.qualityRevision ?? 1,
  }),
]));
const categorySignature = JSON.stringify({
  revision: OUTSIDE_LIBRARY_QUERY_REVISION,
  globalUniqueness: true,
  categorySignatures: Object.fromEntries(categorySignatures),
});

/**
 * Checkpoint roots may be extended at the end without invalidating already
 * verified rows. This lets collection resume at the first newly-added root.
 */
export function isCheckpointCategoryCompatible(savedSignature, currentSignature) {
  if (typeof savedSignature !== 'string' || typeof currentSignature !== 'string') return false;
  try {
    const saved = JSON.parse(savedSignature);
    const current = JSON.parse(currentSignature);
    if (!saved || !current || typeof saved !== 'object' || typeof current !== 'object') return false;
    const { roots: savedRoots, ...savedPolicy } = saved;
    const { roots: currentRoots, ...currentPolicy } = current;
    if (!Array.isArray(savedRoots) || !Array.isArray(currentRoots)
      || savedRoots.length === 0 || currentRoots.length <= savedRoots.length) return false;
    const rootsAreAppendOnly = savedRoots.every((root, index) => root === currentRoots[index]);
    return rootsAreAppendOnly && JSON.stringify(savedPolicy) === JSON.stringify(currentPolicy);
  } catch {
    return false;
  }
}

export function matchesCheckpointCategory(checkpoint, category) {
  const currentSignature = categorySignatures.get(category.id);
  if (checkpoint?.categorySignatures?.[category.id] === currentSignature) return true;
  if (isCheckpointCategoryCompatible(checkpoint?.categorySignatures?.[category.id], currentSignature)) return true;

  // Schema-5 checkpoints created before per-category signatures are migrated
  // by comparing their original category definition one category at a time.
  try {
    const previous = JSON.parse(checkpoint?.categorySignature || 'null');
    const savedCategory = previous?.categories?.find(item => item.id === category.id);
    if (!savedCategory) return false;
    const migratedSignature = JSON.stringify({
      revision: previous.revision,
      globalUniqueness: previous.globalUniqueness,
      id: savedCategory.id,
      roots: savedCategory.roots,
      excludeWeapons: Boolean(savedCategory.excludeWeapons),
      excludeRoots: savedCategory.excludeRoots ?? [],
      qualityRevision: 1,
    });
    return migratedSignature === currentSignature;
  } catch {
    return false;
  }
}

async function readCheckpoint() {
  try {
    const value = JSON.parse(await readFile(checkpointPath, 'utf8'));
    if (![3, 4, 5].includes(value?.schema) || value.targetPerCategory !== TARGET_PER_CATEGORY || !value.banks || typeof value.banks !== 'object') return null;
    return value;
  } catch {
    return null;
  }
}

async function main() {
  const outputDir = new URL('../public/content/outside/', import.meta.url);
  await mkdir(outputDir, { recursive: true });
  await mkdir(checkpointDir, { recursive: true });
  const checkpoint = await readCheckpoint();

  const seenIds = new Map(categories.map(category => [category.id, new Set()]));
  const languages = ['ar', 'en', 'fr', 'es'];
  const globalSeenIds = new Set();
  const globalSeenLabels = Object.fromEntries(languages.map(language => [language, new Set()]));
  const seenLabels = new Map(categories.map(category => [
    category.id,
    Object.fromEntries(languages.map(language => [language, new Set()])),
  ]));
  const validCheckpointBanks = new Map(categories.map(category => [
    category.id,
    checkpoint?.schema === 5
      && matchesCheckpointCategory(checkpoint, category)
      && isValidCheckpointBank(checkpoint?.banks?.[category.id], category.id),
  ]));
  const banks = new Map(categories.map(category => [
    category.id,
    validCheckpointBanks.get(category.id) ? checkpoint.banks[category.id].slice() : [],
  ]));
  const savedAudialaIds = Array.isArray(checkpoint?.audialaPlaceIds) ? checkpoint.audialaPlaceIds : [];
  const audialaAcceptedIds = new Set(savedAudialaIds.filter(qid =>
    isValidWikidataId(qid) && banks.get('places').some(([id]) => id === 'wd-' + qid),
  ));
  const cursors = new Map(categories.map(category => {
    const saved = validCheckpointBanks.get(category.id) ? checkpoint.cursors?.[category.id] : null;
    return [category.id, restoreCheckpointCursor(saved, category.roots.length)];
  }));
  const exhausted = new Set(Array.isArray(checkpoint?.exhausted)
    ? checkpoint.exhausted.filter(id =>
      categories.some(category => category.id === id) && validCheckpointBanks.get(id))
    : []);
  for (const category of categories) {
    if (exhausted.has(category.id)
      && banks.get(category.id).length < TARGET_PER_CATEGORY
      && cursors.get(category.id).rootIndex < category.roots.length) {
      exhausted.delete(category.id);
    }
  }
  for (const category of categories) {
    const rows = banks.get(category.id);
    const normalizedRows = rows.map(([id, ar, en, fr, es]) => ({
      id: id.slice(3),
      labels: { ar, en, fr, es },
    }));
    const conflictsWithEarlierCategory = normalizedRows.some(({ id, labels }) => {
      const normalized = Object.fromEntries(
        languages.map(language => [language, normalize(labels[language], language)]),
      );
      return !isGloballyUniqueEntry(id, normalized, globalSeenIds, globalSeenLabels);
    });

    // A corrupted or conflicting bank must restart from its first query page.
    // Keeping its old cursor would permanently skip candidates that were never saved.
    if (!isValidCheckpointBank(rows) || conflictsWithEarlierCategory) {
      banks.set(category.id, []);
      cursors.set(category.id, { rootIndex: 0, lastQid: null });
      exhausted.delete(category.id);
      continue;
    }

    for (const { id, labels } of normalizedRows) {
      const normalized = Object.fromEntries(
        languages.map(language => [language, normalize(labels[language], language)]),
      );
      globalSeenIds.add(id);
      seenIds.get(category.id).add(id);
      for (const language of languages) {
        globalSeenLabels[language].add(normalized[language]);
        seenLabels.get(category.id)[language].add(normalized[language]);
      }
    }
    if (rows.length >= TARGET_PER_CATEGORY) exhausted.add(category.id);
  }
  let total = categories.reduce((sum, category) => sum + banks.get(category.id).length, 0);

  async function saveCheckpoint() {
    const snapshot = {
      schema: 5,
      targetPerCategory: TARGET_PER_CATEGORY,
      categorySignature,
      categorySignatures: Object.fromEntries(categorySignatures),
      banks: Object.fromEntries(categories.map(category => [category.id, banks.get(category.id)])),
      audialaPlaceIds: [...audialaAcceptedIds],
      cursors: Object.fromEntries(cursors),
      exhausted: [...exhausted],
      savedAt: new Date().toISOString(),
    };
    // Write to a sibling temporary file and atomically replace the checkpoint.
    // A runner interruption cannot leave a half-written JSON checkpoint behind.
    await writeFile(checkpointTempPath, JSON.stringify(snapshot), 'utf8');
    await rename(checkpointTempPath, checkpointPath);
  }
  // Finish one category completely before opening the next category.
  // This keeps progress easy to audit and follows the requested Food -> Drinks -> Places order.
  for (const category of categories) {
    if (stopRequested) {
      await saveCheckpoint();
      throw new Error('Collection stopped gracefully after saving its latest checkpoint.');
    }

    const items = banks.get(category.id);
    while (items.length < MAX_PER_CATEGORY && cursors.get(category.id).rootIndex < category.roots.length) {
      if (stopRequested) {
        await saveCheckpoint();
        throw new Error('Collection stopped gracefully after saving its latest checkpoint.');
      }

      const cursorState = cursors.get(category.id);
      const root = category.roots[cursorState.rootIndex];
      const isAudialaPlacesPage = category.id === 'places' && root === 'AUDIALA_PLACES_CSV';
      const bindings = isAudialaPlacesPage
        ? await fetchAudialaPage(cursorState.lastQid)
        : await fetchPage(category, root, cursorState.lastQid);
      if (!bindings.length) {
        const nextRootIndex = cursorState.rootIndex + 1;
        cursors.set(category.id, { rootIndex: nextRootIndex, lastQid: null });
        if (nextRootIndex >= category.roots.length) exhausted.add(category.id);
        await saveCheckpoint();
        continue;
      }

      const qids = [...new Set(bindings.map(row => qidFromUri(row.item.value)).filter(isValidWikidataId))];
      const labelRows = isAudialaPlacesPage ? await fetchAudialaLocalizedLabels(qids) : await fetchLabels(qids);
      const localizedById = new Map();
      for (const labelRow of labelRows) {
        const qid = qidFromUri(labelRow.item.value);
        const language = labelRow.language.value;
        if (!localizedById.has(qid)) localizedById.set(qid, {});
        if (!localizedById.get(qid)[language]) localizedById.get(qid)[language] = labelRow.label.value;
      }

      let nextCursor = cursorState.lastQid;
      for (const row of bindings) {
        const qid = qidFromUri(row.item.value);
        nextCursor = qid;
        if (seenIds.get(category.id).has(qid) || globalSeenIds.has(qid)) continue;

        const en = cleanLabel(row.en && row.en.value);
        const description = cleanLabel(row.description && row.description.value);
        const sitelinks = Number(row.sitelinks?.value);
        if (!en || en.length < 2 || en.length > 64
          || !isSuitableLibraryConcept(category.id, en, description, sitelinks)) continue;

        const localized = localizedById.get(qid) ?? {};
        const labels = {
          ar: cleanLabel(localized.ar),
          en: isAudialaPlacesPage ? cleanLabel(localized.en) : en,
          fr: cleanLabel(localized.fr),
          es: cleanLabel(localized.es),
        };
        // Require canonical source labels in all four languages.
        // Never substitute aliases, regional synonyms, or English fallbacks.
        if (Object.entries(labels).some(([language, label]) =>
          !isSuitableLocalizedLabel(category.id, language, label))) continue;

        const normalizedLabels = Object.fromEntries(
          Object.entries(labels).map(([language, label]) => [language, normalize(label, language)]),
        );
        const categoryLabels = seenLabels.get(category.id);
        if (!isGloballyUniqueEntry(qid, normalizedLabels, globalSeenIds, globalSeenLabels)
          || Object.entries(normalizedLabels).some(([language, key]) => categoryLabels[language].has(key))) continue;

        seenIds.get(category.id).add(qid);
        globalSeenIds.add(qid);
        for (const [language, key] of Object.entries(normalizedLabels)) {
          categoryLabels[language].add(key);
          globalSeenLabels[language].add(key);
        }
        items.push(['wd-' + qid, labels.ar, labels.en, labels.fr, labels.es]);
        if (isAudialaPlacesPage) audialaAcceptedIds.add(qid);
        total += 1;
        if (items.length >= MAX_PER_CATEGORY) break;
      }

      if (items.length >= MAX_PER_CATEGORY) {
        exhausted.add(category.id);
      } else if (bindings.length < PAGE_SIZE || nextCursor === cursorState.lastQid) {
        const nextRootIndex = cursorState.rootIndex + 1;
        cursors.set(category.id, { rootIndex: nextRootIndex, lastQid: null });
        if (nextRootIndex >= category.roots.length) exhausted.add(category.id);
      } else {
        cursors.set(category.id, { rootIndex: cursorState.rootIndex, lastQid: nextCursor });
      }

      await saveCheckpoint();
      if (stopRequested) throw new Error('Collection stopped gracefully after saving its latest checkpoint.');
      console.log(category.id + ': ' + items.length.toLocaleString('en-US') + ' / ' + TARGET_PER_CATEGORY.toLocaleString('en-US'));
      await sleepMs(350);
    }

    if (items.length >= MAX_PER_CATEGORY || cursors.get(category.id).rootIndex >= category.roots.length) {
      exhausted.add(category.id);
    }
    await saveCheckpoint();
    console.log('Finished ' + category.id + ': ' + items.length.toLocaleString('en-US') + ' source entries. FABLE starter words complete the playable category bank.');


  }

  const counts = Object.fromEntries(categories.map(category => [category.id, banks.get(category.id).length]));
  const belowMinimum = Object.entries(counts).filter(([, count]) => count < MIN_PER_CATEGORY);
  const belowFullTarget = findCategoriesBelowFullTarget(counts);
  if (belowMinimum.length || belowFullTarget.length || Object.values(counts).some(count => count > TARGET_PER_CATEGORY)) {
    throw new Error(
      'The full Outside library is not publishable yet. Every category must reach ' +
      TARGET_PER_CATEGORY.toLocaleString('en-US') + ' unique localized entries. Collected ' +
      total.toLocaleString('en-US') + ' of ' + TARGET_TOTAL.toLocaleString('en-US') +
      ' entries. Per-category counts: ' + JSON.stringify(counts) +
      (belowFullTarget.length ? '. Below full target: ' + belowFullTarget.join(', ') : '') +
      (belowMinimum.length ? '. Below minimum: ' + JSON.stringify(belowMinimum) : ''),
    );
  }

  const generatedAt = new Date().toISOString();
  for (const category of categories) {
    const items = banks.get(category.id);
    const document = {
      schema: 1,
      category: category.id,
      source: 'Wikidata structured data (CC0)',
      generatedAt,
      count: items.length,
      prompt: prompts[category.id],
      items,
    };
    if (category.id === 'places') {
      document.sources = ['Wikidata structured data (CC0)'];
      if (audialaAcceptedIds.size > 0) {
        document.sources.push('Audiala Places (CC BY 4.0)');
        document.attributions = [{
          source: 'Audiala Places',
          license: AUDIALA_LICENSE,
          repository: AUDIALA_REPOSITORY_URL,
          pinnedCommit: AUDIALA_SOURCE_COMMIT,
          text: AUDIALA_ATTRIBUTION,
        }];
      }
    }
    await writeFile(new URL(category.id + '.json', outputDir), JSON.stringify(document), 'utf8');
  }

  const manifest = {
    schema: 1,
    source: 'Wikidata structured data (CC0)',
    generatedAt,
    targetPerCategory: TARGET_PER_CATEGORY,
    minimumPerCategory: TARGET_PER_CATEGORY,
    targetTotal: TARGET_TOTAL,
    total,
    counts,
    languages: ['ar', 'en', 'fr', 'es'],
    ...(audialaAcceptedIds.size > 0 ? {
      attributions: [{
        source: 'Audiala Places',
        license: AUDIALA_LICENSE,
        repository: AUDIALA_REPOSITORY_URL,
        pinnedCommit: AUDIALA_SOURCE_COMMIT,
        text: AUDIALA_ATTRIBUTION,
      }],
    } : {}),
    uniqueWithinEachCategory: true,
    uniqueAcrossAllCategories: true,
    categoryOverlapAllowed: false,
    minimumSitelinks: OUTSIDE_MIN_SITELINKS,
    minimumSitelinksByCategory: Object.fromEntries(categories.map(category => [category.id, minimumSitelinksForCategory(category.id)])),
    canonicalLabelsOnly: true,
    notes: [
      'Every row has a stable Wikidata item identifier; duplicate visible labels are removed globally across all eight categories in every supported language.',
      'Every entry must have distinct canonical labels in Arabic, English, French, and Spanish. Entries missing any supported language are excluded instead of using aliases or English fallbacks.',
      'Every published category pack must reach 12,500 globally unique concepts after the multilingual and popularity filters pass.',
      ...(audialaAcceptedIds.size > 0 ? ['Audiala entries are selected from the pinned Places source, while all four final language labels are fetched from canonical Wikidata labels; items missing any supported language are excluded.'] : []),
      'All categories require at least 50 Wikimedia sitelinks.',
      'FABLE keeps a separate curated multilingual starter bank available offline while a full source library is being collected.',
      'Regional low-recognition food entries such as معصوب are excluded.',
      'Alcoholic beverage descendants are excluded.',
      'Human descendants are excluded from animal collection; alcoholic beverage descendants are excluded from drinks.',
      'Weapon descendants are excluded from tools and transport.',
      'Items below the category-specific Wikimedia sitelink threshold are excluded.',
      'Human entities and non-animal taxonomic group labels are excluded from the animal pack; clothing, musical instruments and weapon-related objects are excluded from tools; leagues and gambling terms are excluded from sports; orbital objects and model-specific spacecraft/aircraft entries are excluded from transport.',
    ],
  };
  await writeFile(new URL('manifest.json', outputDir), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  await unlink(checkpointPath).catch(() => undefined);
  console.log('Wrote ' + total.toLocaleString('en-US') + ' globally unique popular entries (up to twelve thousand five hundred per category): ' + JSON.stringify(counts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
