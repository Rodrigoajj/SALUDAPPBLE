/**
 * SwapService - Intelligent, domain-safe clean product alternative ("Smart Swap") engine.
 *
 * Combines:
 * 1. Instant synchronous lookup over SaludAppble Verified catalog (`getQuickVerifiedSwapsSync`)
 * 2. Cached local products (`ProductService.readProductCache()`)
 * 3. Bounded remote fallback (`ProductService.searchByName`) ONLY when local + verified < maxResults
 *
 * Uses `computeProductHealthScore` from `HabitService` (single source of truth with AIService)
 * and guarantees strict domain isolation (never suggests shampoo for soda, peanut butter for
 * tomato sauce, snacks for deodorant, or alternatives for medications).
 */
import VerifiedService from './VerifiedService';
import ProductService from './ProductService';
import AIService from './AIService';
import { computeProductHealthScore } from './HabitService';

const VERDICT_RANK = {
  bad: 0,
  regular: 1,
  good: 2,
};

const KNOWN_SUBCATEGORIES = new Set([
  // Beverages
  'soda',
  'water',
  'tea-infusion',
  'beverage',
  'alcohol',
  // Dairy & Plant Milks
  'dairy',
  'dairy-milk',
  'dairy-yogurt',
  'plant-milk',
  // Breakfast, Grains, Pasta & Snacks
  'oats-cereal',
  'cereal',
  'pasta-grain',
  'grains',
  'snack-healthy',
  'chocolate-dark',
  'snack-sweet',
  'snack-salty',
  // Sauces, Oils & Meats
  'tomato-sauce',
  'sauce',
  'oil-healthy',
  'processed-meat',
  'food-general',
  // Personal Care & Dermocosmetics
  'hair-care',
  'shampoo',
  'oral-care',
  'deodorant',
  'skincare-face',
  'body-lotion',
  'sun-care',
  'sunscreen',
  'body-wash',
  'makeup',
  'fragrance',
  'skincare-general',
  // Supplements & Medications
  'protein',
  'creatine',
  'vitamin',
  'pre-workout',
  'supplement-general',
  'medicamento',
  'general',
]);

const SUBCATEGORY_ALIASES = {
  sunscreen: 'sun-care',
  shampoo: 'hair-care',
  cereal: 'oats-cereal',
  grains: 'pasta-grain',
};

const GENERIC_SUBCATEGORIES = new Set([
  'general',
  'food-general',
  'skincare-general',
  'supplement-general',
]);

const RELATED_SUBCATEGORIES = {
  // Beverages
  soda: ['soda', 'water', 'tea-infusion', 'beverage'],
  beverage: ['beverage', 'tea-infusion', 'water', 'soda'],
  'tea-infusion': ['tea-infusion', 'beverage', 'water'],
  water: ['water', 'tea-infusion', 'beverage', 'soda'],
  alcohol: ['water', 'tea-infusion', 'beverage', 'soda'],

  // Dairy & Plant Milks
  'dairy-yogurt': ['dairy-yogurt', 'dairy', 'dairy-milk', 'plant-milk'],
  'dairy-milk': ['dairy-milk', 'plant-milk', 'dairy', 'dairy-yogurt'],
  'plant-milk': ['plant-milk', 'dairy-milk', 'dairy', 'dairy-yogurt'],
  dairy: ['dairy', 'dairy-yogurt', 'dairy-milk', 'plant-milk'],

  // Breakfast, Grains & Pasta
  'oats-cereal': ['oats-cereal', 'cereal', 'pasta-grain', 'grains', 'snack-healthy', 'snack-sweet'],
  cereal: ['oats-cereal', 'cereal', 'pasta-grain', 'grains', 'snack-healthy', 'snack-sweet'],
  'pasta-grain': ['pasta-grain', 'grains', 'oats-cereal', 'cereal'],
  grains: ['pasta-grain', 'grains', 'oats-cereal', 'cereal'],

  // Sauces, Spreads & Oils
  'tomato-sauce': ['tomato-sauce'],
  sauce: ['sauce', 'tomato-sauce'],
  'oil-healthy': ['oil-healthy'],

  // Snacks & Cocoa
  'chocolate-dark': ['chocolate-dark', 'snack-healthy', 'snack-sweet'],
  'snack-healthy': ['snack-healthy', 'snack-salty', 'snack-sweet', 'chocolate-dark'],
  'snack-sweet': ['snack-sweet', 'chocolate-dark', 'snack-healthy', 'oats-cereal', 'snack-salty'],
  'snack-salty': ['snack-salty', 'snack-healthy', 'snack-sweet'],
  'processed-meat': ['snack-healthy', 'pasta-grain', 'snack-salty', 'food-general'],
  'food-general': [
    'snack-healthy',
    'oats-cereal',
    'pasta-grain',
    'dairy-yogurt',
    'dairy-milk',
    'tomato-sauce',
    'snack-salty',
    'snack-sweet',
    'food-general',
  ],

  // Personal Care & Dermocosmetics
  'hair-care': ['hair-care', 'shampoo'],
  shampoo: ['hair-care', 'shampoo'],
  'oral-care': ['oral-care'],
  deodorant: ['deodorant'],
  'skincare-face': ['skincare-face', 'body-lotion', 'sun-care'],
  'body-lotion': ['body-lotion', 'skincare-face'],
  'sun-care': ['sun-care', 'sunscreen', 'skincare-face'],
  sunscreen: ['sun-care', 'sunscreen', 'skincare-face'],
  'body-wash': ['body-wash', 'body-lotion', 'skincare-face'],
  makeup: ['skincare-face', 'sun-care'],
  fragrance: ['deodorant', 'body-wash'],
  'skincare-general': ['skincare-face', 'body-lotion', 'body-wash', 'sun-care', 'deodorant'],

  // Supplements
  protein: ['protein', 'creatine'],
  creatine: ['creatine', 'protein'],
  vitamin: ['vitamin', 'creatine', 'protein'],
  'pre-workout': ['creatine', 'vitamin', 'protein'],
  'supplement-general': ['creatine', 'protein', 'vitamin'],

  medicamento: [],
  general: [],
};

const CATEGORY_FALLBACK_SUBCATEGORIES = {
  bebida: ['water', 'tea-infusion', 'beverage'],
  alimento: ['oats-cereal', 'pasta-grain', 'dairy-yogurt', 'dairy-milk', 'snack-healthy', 'snack-salty'],
  higiene: ['skincare-face', 'body-wash', 'hair-care', 'deodorant', 'sun-care'],
  cosmetico: ['skincare-face', 'body-lotion', 'sun-care'],
  suplemento: ['creatine', 'protein', 'vitamin'],
  medicamento: [],
};

const SUBCATEGORY_RULES = {
  personalCareTrigger: [
    'shampoo', 'champu', 'acondicionador', 'conditioner', 'pasta dental', 'dentifrico',
    'enjuague bucal', 'desodorante', 'deodorant', 'antitranspirante', 'protector solar',
    'bloqueador solar', 'agua micelar', 'limpiador facial', 'cleanser', 'body wash',
    'gel de ducha', 'jabon', 'serum facial', 'crema facial', 'crema hidratante',
    'crema corporal', 'locion corporal', 'body lotion', 'moisturizing lotion',
    'cicaplast', 'lipikar', 'cerave', 'cetaphil', 'vanicream',
  ],
  personalCare: [
    { subCategory: 'sun-care', phrases: ['solar', 'bloqueador', 'sunscreen', 'sunblock', 'spf', 'fps', 'anthelios', 'proteccion solar'] },
    { subCategory: 'oral-care', phrases: ['pasta dental', 'pasta de dientes', 'dentifrico', 'toothpaste', 'oral', 'enjuague bucal', 'colgate', 'pepsodent', 'oral-b'] },
    { subCategory: 'hair-care', phrases: ['shampoo', 'champu', 'acondicionador', 'conditioner', 'cabello', 'pelo', 'capilar', 'mascarilla capilar', 'balsamo capilar'] },
    { subCategory: 'deodorant', phrases: ['desodorante', 'deodorant', 'antitranspirante', 'axila', 'rexona', 'axe'] },
    { subCategory: 'body-lotion', phrases: ['crema corporal', 'locion corporal', 'body lotion', 'moisturizing lotion', 'locion hidratante', 'lipikar', 'leche corporal', 'crema cuerpo'] },
    { subCategory: 'skincare-face', phrases: ['serum', 'facial', 'rostro', 'cara', 'cleanser', 'limpiador', 'agua micelar', 'agua termal', 'tonico', 'contorno', 'crema hidratante', 'cicaplast', 'ceramidas', 'niacinamida', 'hialuronico', 'retinol', 'cerave', 'cetaphil'] },
    { subCategory: 'makeup', phrases: ['maquillaje', 'makeup', 'labial', 'rimel', 'mascara de pestanas', 'base facial', 'polvo facial', 'rubor', 'corrector'] },
    { subCategory: 'fragrance', phrases: ['perfume', 'colonia', 'eau de', 'parfum'] },
    { subCategory: 'body-wash', phrases: ['jabon', 'soap', 'gel de ducha', 'shower gel', 'body wash', 'ducha', 'bano', 'castile'] },
  ],
  supplement: [
    { subCategory: 'creatine', phrases: ['creatina', 'creatine'] },
    { subCategory: 'pre-workout', phrases: ['pre-workout', 'pre workout', 'pre entreno'] },
    { subCategory: 'protein', phrases: ['proteina', 'protein', 'whey', 'caseina', 'aislado', 'isolate', 'pea protein'] },
    { subCategory: 'vitamin', phrases: ['magnesio', 'magnesium', 'vitamina', 'vitamin', 'multivitaminico', 'omega', 'zinc', 'hierro', 'colageno', 'probiotico', 'melatonina', 'ashwagandha', 'bcaa', 'glutamina', 'electrolitos'] },
  ],
  tomatoSauce: [
    'salsa de tomate', 'salsa tomate', 'salsa italiana', 'salsa bolognesa', 'salsa bolonesa',
    'salsa pomarola', 'pomarola', 'passata', 'pure de tomate', 'tomate triturado',
    'tuco', 'ketchup', 'salsa para pastas', 'salsa pasta', 'pasta sauce', 'tomato sauce', 'marinara',
  ],
  nutButterAndSpreads: [
    'mantequilla de mani', 'pasta de mani', 'crema de mani', 'peanut butter',
    'almond butter', 'mantequilla de almendra', 'hummus', 'tahini',
  ],
  oilHealthy: [
    'aceite de oliva', 'aceite oliva', 'olive oil', 'aceite vegetal', 'aceite de maravilla',
    'aceite de canola', 'aceite de palta', 'aceite de aguacate', 'aceite de coco',
    'aceite de girasol', 'margarina',
  ],
  plantMilk: [
    'bebida de avena', 'leche de avena', 'oat milk', 'bebida de almendra', 'bebida de almendras',
    'leche de almendra', 'leche de almendras', 'almond milk', 'bebida de arroz', 'leche de arroz',
    'bebida de soja', 'bebida de soya', 'leche de soja', 'leche de soya', 'soy milk',
    'bebida de coco', 'leche de coco', 'bebida vegetal', 'not milk', 'notmilk', 'vilay',
  ],
  dairyYogurt: [
    'yogurt', 'yogur', 'yoghurt', 'skyr', 'kefir', 'yogurt griego', 'yogur griego',
  ],
  dairyMilk: [
    'leche', 'milk', 'queso', 'cheese', 'quesillo', 'ricotta', 'mantequilla', 'butter', 'lacteo', 'nata', 'crema de leche',
  ],
  teaInfusion: [
    'te verde', 'te negro', 'te ceylan', 'te supremo', 'te club', 'te frio', 'te helado',
    'ice tea', 'iced tea', 'fuze tea', 'infusion', 'manzanilla', 'hierba', 'matcha', 'mate',
    'yerba mate', 'cafe', 'coffee', 'cold brew',
  ],
  soda: [
    'kombucha', 'gaseosa', 'refresco', 'soda', 'cola', 'coca cola', 'coca-cola', 'pepsi',
    'sprite', 'fanta', 'bilz', 'pap', 'kem', 'bebida energetica', 'energetica', 'energy drink',
    'red bull', 'monster', 'jugo', 'nectar', 'zumo', 'juice', 'isotonica', 'gatorade', 'powerade', 'limonada',
  ],
  sauce: [
    'salsa', 'mayonesa', 'mayo', 'mostaza', 'aderezo', 'vinagreta', 'pesto', 'alioli', 'bbq',
  ],
  processedMeat: [
    'jamon', 'salchicha', 'vienesa', 'embutido', 'tocino', 'chorizo', 'salame', 'mortadela', 'cecina',
  ],
  snackSalty: [
    'galletas de arroz', 'galleta de arroz', 'galletas saladas', 'cracker', 'crackers',
    'papas fritas', 'chips', 'nachos', 'doritos', 'ramitas', 'suflitos', 'garbanzos tostados',
    'mani salado', 'palomitas', 'popcorn', 'pretzel', 'snack salado', 'tostadas',
  ],
  oatsCereal: [
    'avena', 'oats', 'granola', 'cereal', 'cereales', 'muesli', 'corn flakes',
    'chocapic', 'zucaritas', 'froot loops', 'quinoa inflada',
  ],
  pastaGrain: [
    'fideo', 'fideos', 'spaghetti', 'espagueti', 'tallarines', 'tallarin', 'corbatas',
    'espirales', 'macarrones', 'penne', 'fetuccini', 'fettuccine', 'pasta',
    'quinoa', 'quinua', 'arroz', 'lentejas', 'garbanzos', 'porotos', 'cuscus', 'trigo',
    'sopa instantanea', 'maruchan', 'ramen',
  ],
  chocolateDark: [
    'cacao', 'cacao amargo', 'cacao en polvo', 'chocolate amargo', 'chocolate negro',
    'dark chocolate', 'colacao', 'nesquik', 'chocolate',
  ],
  snackHealthy: [
    'frutos secos', 'mix nuts', 'puro nuts', 'almendras', 'nueces', 'castanas de caju',
    'anacardos', 'pistachos', 'semillas', 'chia', 'linaza', 'mani sin sal',
  ],
  snackSweet: [
    'galleta', 'galletas', 'cookie', 'cookies', 'oreo', 'triton', 'super 8',
    'barra', 'barrita', 'protein bar', 'alfajor', 'brownie', 'queque', 'bizcocho',
    'dulce', 'caramelo', 'gomita', 'chicle', 'bombon', 'confite', 'postre', 'helado',
    'oblea', 'wafer', 'nutella', 'manjar', 'snack',
  ],
};

const REMOTE_SEARCH_KEYWORDS = {
  soda: { keyword: 'agua mineral cachantun', filter: 'alimento' },
  beverage: { keyword: 'te negro supremo', filter: 'alimento' },
  'tea-infusion': { keyword: 'te negro supremo', filter: 'alimento' },
  water: { keyword: 'agua mineral cachantun', filter: 'alimento' },
  alcohol: { keyword: 'agua mineral cachantun', filter: 'alimento' },
  dairy: { keyword: 'yogurt natural colun', filter: 'alimento' },
  'dairy-milk': { keyword: 'leche descremada colun', filter: 'alimento' },
  'dairy-yogurt': { keyword: 'yogurt natural colun', filter: 'alimento' },
  'plant-milk': { keyword: 'bebida de avena vilay', filter: 'alimento' },
  'oats-cereal': { keyword: 'avena integral quaker', filter: 'alimento' },
  cereal: { keyword: 'avena integral quaker', filter: 'alimento' },
  'pasta-grain': { keyword: 'spaghetti integral carozzi', filter: 'alimento' },
  grains: { keyword: 'spaghetti integral carozzi', filter: 'alimento' },
  'tomato-sauce': { keyword: 'passata tomate mutti', filter: 'alimento' },
  sauce: { keyword: 'pasta de mani natural', filter: 'alimento' },
  'oil-healthy': { keyword: 'aceite de oliva extra virgen', filter: 'alimento' },
  'chocolate-dark': { keyword: 'cacao amargo 100', filter: 'alimento' },
  'snack-healthy': { keyword: 'frutos secos sin sal', filter: 'alimento' },
  'snack-sweet': { keyword: 'cacao amargo', filter: 'alimento' },
  'snack-salty': { keyword: 'galleta de arroz quinoa', filter: 'alimento' },
  'processed-meat': { keyword: 'espirales lentejas', filter: 'alimento' },
  'food-general': { keyword: 'avena integral quaker', filter: 'alimento' },
  'hair-care': { keyword: 'shampoo sin sulfatos', filter: 'higiene' },
  shampoo: { keyword: 'shampoo sin sulfatos', filter: 'higiene' },
  'oral-care': { keyword: 'pasta dental natural', filter: 'higiene' },
  deodorant: { keyword: 'desodorante natural', filter: 'higiene' },
  'skincare-face': { keyword: 'cerave cleanser', filter: 'higiene' },
  'body-lotion': { keyword: 'cerave moisturizing lotion', filter: 'higiene' },
  'sun-care': { keyword: 'anthelios', filter: 'higiene' },
  sunscreen: { keyword: 'anthelios', filter: 'higiene' },
  'body-wash': { keyword: 'castile soap', filter: 'higiene' },
  makeup: { keyword: 'cerave', filter: 'higiene' },
  fragrance: { keyword: 'desodorante natural', filter: 'higiene' },
  'skincare-general': { keyword: 'cerave', filter: 'higiene' },
  protein: { keyword: 'whey protein', filter: 'suplemento' },
  creatine: { keyword: 'creatina monohidrato', filter: 'suplemento' },
  vitamin: { keyword: 'magnesio bisglicinato', filter: 'suplemento' },
  'pre-workout': { keyword: 'creatina monohidrato', filter: 'suplemento' },
  'supplement-general': { keyword: 'creatina monohidrato', filter: 'suplemento' },
};

function normalizeText(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasPhrase(normalizedText, phrase) {
  if (!normalizedText || !phrase) return false;
  const regex = new RegExp(`(?:^|[\\s-])${escapeRegex(phrase)}(?:$|[\\s-])`, 'i');
  return regex.test(normalizedText);
}

function matchesAny(normalizedText, phrases) {
  if (!normalizedText) return false;
  return phrases.some((p) => hasPhrase(normalizedText, p));
}

function parseNum(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.replace(',', '.'));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function getNutritionVal(product, field) {
  const info = product?.details?.nutritionalInfo;
  if (!info || typeof info !== 'object') return null;

  if (field === 'sodiumMg') {
    const mg = parseNum(info.sodiumMg ?? info.sodium_mg);
    if (mg !== null) return mg;
    const g = parseNum(info.sodium);
    if (g !== null) return g > 40 ? g : g * 1000;
    const salt = parseNum(info.salt);
    if (salt !== null) return salt * 393.4;
    return null;
  }

  if (field === 'sugar') {
    return parseNum(info.sugar ?? info.sugars);
  }

  return parseNum(info[field]);
}

function canonicalizeSubCategory(sub) {
  const norm = normalizeText(sub || '');
  if (!norm) return '';
  return SUBCATEGORY_ALIASES[norm] || norm;
}

function getBroadDomain(category, subCategory) {
  const cat = normalizeText(category);
  const sub = canonicalizeSubCategory(subCategory);

  if (cat === 'medicamento' || sub === 'medicamento') return 'medication';
  if (
    cat === 'higiene' ||
    cat === 'cosmetico' ||
    [
      'hair-care',
      'shampoo',
      'oral-care',
      'deodorant',
      'skincare-face',
      'body-lotion',
      'sun-care',
      'sunscreen',
      'body-wash',
      'makeup',
      'fragrance',
      'skincare-general',
    ].includes(sub)
  ) {
    return 'personal_care';
  }
  if (
    cat === 'suplemento' ||
    ['protein', 'creatine', 'vitamin', 'pre-workout', 'supplement-general'].includes(sub)
  ) {
    return 'supplement';
  }
  if (
    cat === 'alimento' ||
    cat === 'bebida' ||
    [
      'soda',
      'water',
      'tea-infusion',
      'beverage',
      'alcohol',
      'dairy',
      'dairy-milk',
      'dairy-yogurt',
      'plant-milk',
      'oats-cereal',
      'cereal',
      'pasta-grain',
      'grains',
      'tomato-sauce',
      'sauce',
      'oil-healthy',
      'chocolate-dark',
      'snack-healthy',
      'snack-sweet',
      'snack-salty',
      'processed-meat',
      'food-general',
    ].includes(sub)
  ) {
    return 'food_drink';
  }

  return 'general';
}

function getFoodSubDomain(subCategory) {
  const sub = canonicalizeSubCategory(subCategory);
  if (['soda', 'water', 'tea-infusion', 'beverage', 'alcohol'].includes(sub)) return 'drink';
  if (['dairy', 'dairy-milk', 'dairy-yogurt', 'plant-milk'].includes(sub)) return 'dairy';
  if (sub === 'tomato-sauce') return 'tomato-sauce';
  if (sub === 'sauce') return 'sauce';
  if (sub === 'oil-healthy') return 'oil';
  return 'solid';
}

/**
 * Infers a granular canonical subCategory for any product using its explicit subCategory,
 * name, tags, and resolved category.
 *
 * @param {Object} product
 * @returns {string}
 */
export function inferProductSubCategory(product) {
  if (!product || typeof product !== 'object') return 'general';

  const resolvedCat = AIService.resolveCategory(product);
  const rawSub = canonicalizeSubCategory(product.subCategory || '');

  if (rawSub && KNOWN_SUBCATEGORIES.has(rawSub) && !GENERIC_SUBCATEGORIES.has(rawSub)) {
    return rawSub;
  }

  const nameNorm = normalizeText(product.name || '');
  const brandNorm = normalizeText(product.brand || '');
  const tagsNorm = normalizeText(Array.isArray(product.tags) ? product.tags.join(' ') : '');
  const combined = `${nameNorm} ${brandNorm} ${tagsNorm}`.trim();

  if (resolvedCat === 'medicamento') return 'medicamento';

  // 1. Personal care & hygiene first (prevents "agua micelar" -> water, "pasta dental" -> pasta)
  if (
    resolvedCat === 'higiene' ||
    resolvedCat === 'cosmetico' ||
    matchesAny(nameNorm, SUBCATEGORY_RULES.personalCareTrigger)
  ) {
    for (const rule of SUBCATEGORY_RULES.personalCare) {
      if (matchesAny(combined, rule.phrases)) {
        return rule.subCategory;
      }
    }
    return 'skincare-general';
  }

  // 2. Supplements (note: protein bars classified as alimento stay snack-sweet!)
  const isBarOrCookie = matchesAny(nameNorm, ['barra', 'barrita', 'bar', 'galleta', 'galletas', 'cookie', 'cookies', 'brownie', 'alfajor', 'oblea', 'wafer']);
  if (resolvedCat === 'suplemento' && !isBarOrCookie) {
    for (const rule of SUBCATEGORY_RULES.supplement) {
      if (matchesAny(combined, rule.phrases)) {
        return rule.subCategory;
      }
    }
    return 'supplement-general';
  }

  // 3. Food & beverages
  if (matchesAny(nameNorm, ['vino', 'cerveza', 'licor', 'vodka', 'whisky', 'pisco', 'ron', 'gin', 'espumante'])) {
    return 'alcohol';
  }

  // Tomato sauces & pasta sauces (check BEFORE generic sauce and BEFORE pasta-grain!)
  if (matchesAny(combined, SUBCATEGORY_RULES.tomatoSauce)) {
    return 'tomato-sauce';
  }

  // Nut butters & hummus belong to sauce/spreads (check BEFORE dairy & pasta!)
  if (matchesAny(nameNorm, SUBCATEGORY_RULES.nutButterAndSpreads)) {
    return 'sauce';
  }

  // Culinary oils & spreads (check BEFORE dairy/food-general)
  if (matchesAny(nameNorm, SUBCATEGORY_RULES.oilHealthy)) {
    return 'oil-healthy';
  }

  // Plant-based milk alternatives (check BEFORE dairy, oats-cereal, and soda!)
  if (matchesAny(combined, SUBCATEGORY_RULES.plantMilk)) {
    return 'plant-milk';
  }

  // Dairy yogurt & fermented dairy (check BEFORE dairy-milk!)
  if (matchesAny(combined, SUBCATEGORY_RULES.dairyYogurt)) {
    return 'dairy-yogurt';
  }

  // "Chocolate con leche" / "chocolate blanco" are chocolates, NOT fluid milk ("Leche con chocolate" stays dairy-milk)
  if (matchesAny(nameNorm, ['chocolate con leche', 'chocolate blanco', 'milk chocolate', 'white chocolate'])) {
    return 'chocolate-dark';
  }

  // Dairy milk & cheeses
  if (matchesAny(combined, SUBCATEGORY_RULES.dairyMilk)) {
    return 'dairy-milk';
  }

  // Sparkling/still water (guard aguacate/avocado)
  if (
    matchesAny(combined, ['agua mineral', 'agua purificada', 'agua con gas', 'agua sin gas', 'sparkling water', 'mineral water', 'cachantun', 'vital sin sodio', 'vital de chanquihue', 'benedictino']) ||
    (matchesAny(nameNorm, ['agua', 'water']) && !matchesAny(nameNorm, ['aguacate', 'avocado']))
  ) {
    return 'water';
  }

  // Tea / coffee / herbal infusions
  if (matchesAny(combined, SUBCATEGORY_RULES.teaInfusion)) {
    return 'tea-infusion';
  }

  // Sodas, juices, energy drinks, kombucha
  if (matchesAny(combined, SUBCATEGORY_RULES.soda) || resolvedCat === 'bebida') {
    return 'soda';
  }

  // Other sauces & condiments
  if (matchesAny(combined, SUBCATEGORY_RULES.sauce)) {
    return 'sauce';
  }

  // Processed meats
  if (matchesAny(combined, SUBCATEGORY_RULES.processedMeat)) {
    return 'processed-meat';
  }

  // Salty snacks (check BEFORE sweet cookies & rice/grains so "galletas de arroz" map here!)
  if (matchesAny(combined, SUBCATEGORY_RULES.snackSalty)) {
    return 'snack-salty';
  }

  // Oats, granola & breakfast cereals
  if (matchesAny(combined, SUBCATEGORY_RULES.oatsCereal) && !isBarOrCookie) {
    return 'oats-cereal';
  }

  // Pastas, whole grains & legumes
  if (matchesAny(combined, SUBCATEGORY_RULES.pastaGrain) && !isBarOrCookie) {
    return 'pasta-grain';
  }

  // Pure cocoa & dark/milk chocolate bars (when not cookies/bars)
  if (matchesAny(combined, SUBCATEGORY_RULES.chocolateDark) && !isBarOrCookie) {
    return 'chocolate-dark';
  }

  // Nuts, seeds & whole-food snacks
  if (matchesAny(combined, SUBCATEGORY_RULES.snackHealthy) && !isBarOrCookie) {
    return 'snack-healthy';
  }

  // Sweet snacks, bars, cookies, desserts
  if (matchesAny(combined, SUBCATEGORY_RULES.snackSweet)) {
    return 'snack-sweet';
  }

  // Fallback to AIService detector (normalizing aliases cleanly)
  const detected = canonicalizeSubCategory(
    AIService.detectSubCategory(
      product.name || '',
      resolvedCat,
      product.details?.ingredients || product.ingredientsSample || []
    )
  );
  return detected || 'food-general';
}

function isSameProduct(productA, productB) {
  if (!productA || !productB) return false;

  const idA = String(productA.id || '').trim();
  const idB = String(productB.id || '').trim();
  const codeA = String(productA.barcode || '').trim();
  const codeB = String(productB.barcode || '').trim();

  if (idA && idB && idA === idB) return true;
  if (codeA && codeB && codeA === codeB) return true;
  if (idA && codeB && idA === codeB) return true;
  if (codeA && idB && codeA === idB) return true;

  const nameA = normalizeText(productA.name || '');
  const nameB = normalizeText(productB.name || '');
  if (nameA && nameB && nameA === nameB) {
    const brandA = normalizeText(productA.brand || '');
    const brandB = normalizeText(productB.brand || '');
    if (!brandA || !brandB || brandA === brandB || brandA === 'marca desconocida' || brandB === 'marca desconocida') {
      return true;
    }
  }

  return false;
}

function getCandidateKey(product) {
  const code = String(product?.barcode || '').trim();
  if (code) return `bc:${code}`;
  const id = String(product?.id || '').trim();
  if (id) return `id:${id}`;
  return `nm:${normalizeText(product?.name || '')}|${normalizeText(product?.brand || '')}`;
}

function getSubCategoryMatchTier(origDomain, origSub, candDomain, candSub, origZone, candZone) {
  // Strict broad-domain gate: never suggest personal care for food, supplements for hygiene, etc.
  if (origDomain === 'medication' || candDomain === 'medication') return 0;
  if (origDomain !== candDomain) return 0;

  const normOrigSub = canonicalizeSubCategory(origSub);
  const normCandSub = canonicalizeSubCategory(candSub);

  if (normOrigSub && normCandSub && normOrigSub === normCandSub) {
    return 3; // Exact subcategory match
  }

  const allowedSiblings = RELATED_SUBCATEGORIES[normOrigSub];
  if (Array.isArray(allowedSiblings) && allowedSiblings.includes(normCandSub)) {
    return 2; // Curated same-usage sibling match
  }

  // Prevent mixing incompatible food sub-domains (e.g. soda <-> mayonnaise, tomato-sauce <-> peanut butter, oil <-> pasta)
  if (origDomain === 'food_drink') {
    const origFoodSub = getFoodSubDomain(normOrigSub);
    const candFoodSub = getFoodSubDomain(normCandSub);
    if (origFoodSub !== candFoodSub) return 0;
    return 1;
  }

  // Prevent mixing incompatible personal care areas (e.g. oral-care <-> hair-care, deodorant <-> skincare-face)
  if (origDomain === 'personal_care') {
    if (GENERIC_SUBCATEGORIES.has(normOrigSub)) {
      return 1;
    }
    return 0;
  }

  // Supplements within same pantry zone
  if (origZone && candZone && origZone === candZone) {
    return 1;
  }

  return 0;
}

function containsAnyIngredientPattern(product, patterns) {
  const list =
    (Array.isArray(product?.details?.ingredients) && product.details.ingredients.length > 0
      ? product.details.ingredients
      : null) ||
    (Array.isArray(product?.ingredientsSample) && product.ingredientsSample.length > 0
      ? product.ingredientsSample
      : null) ||
    product?.ingredients ||
    [];
  if (!Array.isArray(list) || list.length === 0) return false;
  return list.some((ing) => matchesAny(normalizeText(ing), patterns));
}

function clampReason(parts, fallback) {
  const unique = [];
  for (const part of parts) {
    const clean = String(part || '').trim();
    if (!clean || unique.includes(clean)) continue;
    unique.push(clean);
  }

  if (unique.length === 0) {
    return fallback.length <= 48 ? fallback : `${fallback.slice(0, 47).trim()}…`;
  }

  if (unique.length >= 2) {
    const joined = `${unique[0]} · ${unique[1]}`;
    if (joined.length <= 48) return joined;
  }

  const single = unique[0];
  return single.length <= 48 ? single : `${single.slice(0, 47).trim()}…`;
}

function buildSwapReason(original, candidate, origScore, candScore, userProfile, domain) {
  const parts = [];
  const sealsAvoided = Math.max(0, origScore.sealsCount - candScore.sealsCount);
  const badAvoided = Math.max(0, origScore.badIngredientsCount - candScore.badIngredientsCount);
  const alertsAvoided = Math.max(0, origScore.profileAlertsCount - candScore.profileAlertsCount);

  // 1. Domain-specific headline improvement
  if (domain === 'food_drink') {
    const origSugar = getNutritionVal(original, 'sugar');
    const candSugar = getNutritionVal(candidate, 'sugar');
    const origSodium = getNutritionVal(original, 'sodiumMg');
    const candSodium = getNutritionVal(candidate, 'sodiumMg');

    if (origSugar !== null && candSugar !== null && origSugar - candSugar >= 4) {
      parts.push('Menos azúcar');
    }

    if (origScore.sealsCount > 0 && candScore.sealsCount === 0) {
      parts.push('Sin sellos');
    } else if (sealsAvoided > 0) {
      parts.push(`-${sealsAvoided} sello${sealsAvoided > 1 ? 's' : ''}`);
    }

    if (origSodium !== null && candSodium !== null && origSodium - candSodium >= 150) {
      parts.push('Menos sodio');
    }

    if (origScore.badIngredientsCount > 0 && candScore.badIngredientsCount === 0) {
      parts.push('0 aditivos');
    } else if (badAvoided > 0) {
      parts.push('Menos aditivos');
    }
  } else if (domain === 'personal_care') {
    const origHasFrag = containsAnyIngredientPattern(original, ['parfum', 'fragrance', 'fragancia']);
    const candHasFrag = containsAnyIngredientPattern(candidate, ['parfum', 'fragrance', 'fragancia']);
    const origHasSulfates = containsAnyIngredientPattern(original, ['sodium lauryl sulfate', 'sodium laureth sulfate', 'sls', 'sles', 'lauril sulfato']);
    const candHasSulfates = containsAnyIngredientPattern(candidate, ['sodium lauryl sulfate', 'sodium laureth sulfate', 'sls', 'sles', 'lauril sulfato']);
    const origHasAluminum = containsAnyIngredientPattern(original, ['aluminum chlorohydrate', 'aluminum zirconium', 'clorhidrato de aluminio']);
    const candHasAluminum = containsAnyIngredientPattern(candidate, ['aluminum chlorohydrate', 'aluminum zirconium', 'clorhidrato de aluminio']);

    if (origHasAluminum && !candHasAluminum) parts.push('Sin aluminio');
    if (origHasSulfates && !candHasSulfates) parts.push('Sin sulfatos');
    if (origHasFrag && !candHasFrag) parts.push('Sin fragancias');

    if (origScore.badIngredientsCount > 0 && candScore.badIngredientsCount === 0) {
      parts.push('Fórmula limpia');
    } else if (badAvoided > 0) {
      parts.push('Menos irritantes');
    }
  } else if (domain === 'supplement') {
    if (origScore.badIngredientsCount > 0 && candScore.badIngredientsCount === 0) {
      parts.push('Sin aditivos');
    } else if (badAvoided > 0) {
      parts.push('Más puro');
    }
    if (candScore.isVerified) {
      parts.push('Alta pureza');
    }
  }

  // 2. Profile-personalized win (avoid semantic duplicates like "Menos azúcar · Bajo en azúcar")
  if (alertsAvoided > 0 && candScore.profileAlertsCount === 0) {
    let profilePill = 'Sin alertas para tu perfil';
    if (userProfile?.sensitiveSkin && domain === 'personal_care') {
      profilePill = 'Piel sensible';
    } else if (userProfile?.lactoseIntolerant && domain !== 'personal_care') {
      profilePill = 'Sin lactosa';
    } else if (userProfile?.vegan) {
      profilePill = '100% vegano';
    } else if (userProfile?.celiac && domain !== 'personal_care') {
      profilePill = 'Sin gluten';
    } else if (userProfile?.diabetic && domain !== 'personal_care') {
      profilePill = 'Apto glucemia';
    } else if (userProfile?.hypertensive && domain !== 'personal_care') {
      profilePill = 'Bajo en sodio';
    }

    const overlapsExisting = parts.some((existing) => {
      const e = normalizeText(existing);
      const p = normalizeText(profilePill);
      return (
        (e.includes('azucar') && p.includes('azucar')) ||
        (e.includes('sodio') && p.includes('sodio'))
      );
    });

    if (!overlapsExisting) {
      if (parts.length === 0) {
        parts.push(profilePill === 'Piel sensible' ? 'Apto piel sensible' : profilePill);
      } else {
        parts.splice(1, 0, profilePill);
      }
    }
  }

  if (parts.length === 0 && candScore.isVerified) {
    parts.push('Verificado', 'Fórmula limpia');
  }

  const fallback =
    domain === 'personal_care'
      ? 'Fórmula más limpia'
      : domain === 'supplement'
        ? 'Mayor pureza'
        : 'Mejor perfil nutricional';

  return clampReason(parts, fallback);
}

function getVerifiedPoolSafe() {
  if (typeof VerifiedService?.getAllVerified !== 'function') return [];
  const raw = VerifiedService.getAllVerified();
  if (!Array.isArray(raw)) return [];
  return raw.filter((item) => item && typeof item === 'object' && item.name);
}

/**
 * Rejects stale/removed verified entries that may still live in AsyncStorage cache
 * from older app versions so fabricated or purged SKUs are never suggested as swaps.
 */
function isPurgedVerifiedArtifact(product) {
  if (!product || typeof product !== 'object') return false;
  const id = String(product.id || '').trim();
  const barcode = String(product.barcode || '').trim();
  const claimsVerified =
    id.startsWith('verified_') || product.source === 'SaludAppble Verified';
  if (!claimsVerified) return false;

  if (typeof VerifiedService?.getVerifiedById !== 'function') {
    return true;
  }

  return (
    !VerifiedService.getVerifiedById(id) &&
    !(barcode && VerifiedService.getVerifiedById(barcode))
  );
}

function evaluateCandidate(original, origScore, origDomain, origSub, candidate, source, userProfile) {
  if (!candidate || typeof candidate !== 'object' || !candidate.name) return null;
  if (isPurgedVerifiedArtifact(candidate)) return null;
  if (isSameProduct(original, candidate)) return null;

  const candSub = inferProductSubCategory(candidate);
  const candScore = computeProductHealthScore(candidate, userProfile);
  const candDomain = getBroadDomain(candScore.category, candSub);

  const matchTier = getSubCategoryMatchTier(
    origDomain,
    origSub,
    candDomain,
    candSub,
    origScore.pantryZone,
    candScore.pantryZone
  );
  if (matchTier <= 0) return null;

  // Never suggest a 'bad' verdict product as a clean swap
  if (candScore.verdict === 'bad') return null;

  // Never recommend a swap that triggers a high-severity personal health alert (e.g. gluten for celiac, dairy for vegan)
  const candHighAlerts = (candScore.profileAlerts || []).filter(
    (a) => a && (a.severity === 'high' || a.severity === 'bad')
  ).length;
  if (candHighAlerts > 0) return null;

  const scoreDelta = candScore.score100 - origScore.score100;
  const betterVerdict = VERDICT_RANK[candScore.verdict] > VERDICT_RANK[origScore.verdict];
  const fewerAlerts =
    origScore.profileAlertsCount > 0 &&
    candScore.profileAlertsCount < origScore.profileAlertsCount &&
    scoreDelta >= 0;

  const isStrictlyBetter =
    scoreDelta >= 5 ||
    (betterVerdict && scoreDelta >= 0) ||
    fewerAlerts;

  if (!isStrictlyBetter) return null;

  const avoidedRisksCount =
    Math.max(0, origScore.sealsCount - candScore.sealsCount) +
    Math.max(0, origScore.badIngredientsCount - candScore.badIngredientsCount) +
    Math.max(0, origScore.profileAlertsCount - candScore.profileAlertsCount);

  const reason = buildSwapReason(original, candidate, origScore, candScore, userProfile, origDomain);

  const isFragranceFreeMatch =
    Boolean(userProfile?.sensitiveSkin) &&
    origDomain === 'personal_care' &&
    Array.isArray(candidate.badges) &&
    candidate.badges.includes('fragrance_free')
      ? 1
      : 0;

  return {
    product: candidate,
    score100: candScore.score100,
    verdict: candScore.verdict,
    scoreDelta,
    reason,
    avoidedRisksCount,
    source,
    isVerified: Boolean(candScore.isVerified || source === 'verified'),
    _matchTier: matchTier,
    _profileAlertsCount: candScore.profileAlertsCount,
    _goodIngredientsCount: candScore.goodIngredientsCount || 0,
    _fragranceFreeBonus: isFragranceFreeMatch,
  };
}

function sortAndFormatCandidates(candidates, maxResults) {
  const sorted = [...candidates].sort((a, b) => {
    // 1. Zero profile alerts always beats having alerts
    const zeroAlertsA = a._profileAlertsCount === 0 ? 1 : 0;
    const zeroAlertsB = b._profileAlertsCount === 0 ? 1 : 0;
    if (zeroAlertsB !== zeroAlertsA) return zeroAlertsB - zeroAlertsA;

    // 2. Exact subcategory match beats sibling match
    if (b._matchTier !== a._matchTier) return b._matchTier - a._matchTier;

    // 3. Fragrance-free bonus for sensitiveSkin users in personal care
    if (b._fragranceFreeBonus !== a._fragranceFreeBonus) {
      return b._fragranceFreeBonus - a._fragranceFreeBonus;
    }

    // 4. Higher score100 (+ small reliability boost for verified items)
    const rankScoreA = a.score100 + (a.isVerified ? 3 : 0);
    const rankScoreB = b.score100 + (b.isVerified ? 3 : 0);
    if (rankScoreB !== rankScoreA) return rankScoreB - rankScoreA;

    // 5. More avoided risks, then more beneficial ingredients, then higher delta
    if (b.avoidedRisksCount !== a.avoidedRisksCount) return b.avoidedRisksCount - a.avoidedRisksCount;
    if (b._goodIngredientsCount !== a._goodIngredientsCount) {
      return b._goodIngredientsCount - a._goodIngredientsCount;
    }
    return b.scoreDelta - a.scoreDelta;
  });

  return sorted
    .slice(0, maxResults)
    .map(
      ({
        _matchTier,
        _profileAlertsCount,
        _goodIngredientsCount,
        _fragranceFreeBonus,
        ...publicItem
      }) => publicItem
    );
}

/**
 * Synchronous fast lookup over SaludAppble Verified catalog returning up to `maxResults`
 * strictly better, domain-compatible alternatives.
 *
 * @param {Object} product
 * @param {Object | null} [userProfile=null]
 * @param {number} [maxResults=3]
 * @returns {Array<{ product: Object, score100: number, verdict: string, scoreDelta: number, reason: string, avoidedRisksCount: number, source: 'verified', isVerified: boolean }>}
 */
export function getQuickVerifiedSwapsSync(product, userProfile = null, maxResults = 3) {
  if (!product || typeof product !== 'object') return [];
  const limit = Math.max(1, Number(maxResults) || 3);

  const origScore = computeProductHealthScore(product, userProfile);
  const origSub = inferProductSubCategory(product);
  const origDomain = getBroadDomain(origScore.category, origSub);
  if (origDomain === 'medication') return [];

  const allVerified = getVerifiedPoolSafe();

  const results = [];
  const seenKeys = new Set();

  for (const item of allVerified) {
    if (!item || typeof item !== 'object') continue;
    const key = getCandidateKey(item);
    if (seenKeys.has(key)) continue;

    const evaluated = evaluateCandidate(
      product,
      origScore,
      origDomain,
      origSub,
      item,
      'verified',
      userProfile
    );
    if (evaluated) {
      seenKeys.add(key);
      results.push(evaluated);
    }
  }

  return sortAndFormatCandidates(results, limit);
}

async function fetchRemoteWithTimeout(keyword, filter, timeoutMs) {
  if (!keyword || typeof ProductService?.searchByName !== 'function') return [];

  let timerId = null;
  const timeoutPromise = new Promise((resolve) => {
    timerId = setTimeout(() => resolve([]), Math.max(300, timeoutMs));
  });

  const searchPromise = Promise.resolve()
    .then(() => ProductService.searchByName(keyword, filter))
    .then((res) => (Array.isArray(res) ? res : []))
    .catch(() => []);

  try {
    return await Promise.race([searchPromise, timeoutPromise]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
  }
}

/**
 * Finds up to `maxResults` strictly better, domain-safe alternatives combining:
 * 1. SaludAppble Verified catalog
 * 2. Cached local products (`ProductService.readProductCache()`)
 * 3. Bounded remote search fallback ONLY when (1) + (2) yield fewer than `maxResults` candidates.
 *
 * @param {Object} product
 * @param {Object | null} [userProfile=null]
 * @param {Object} [options={}]
 * @returns {Promise<Array<{ product: Object, score100: number, verdict: string, scoreDelta: number, reason: string, avoidedRisksCount: number, source: 'verified'|'local'|'remote', isVerified: boolean }>>}
 */
export async function findBetterAlternatives(product, userProfile = null, options = {}) {
  if (!product || typeof product !== 'object') return [];

  const {
    maxResults = 3,
    allowRemoteFallback = true,
    remoteTimeoutMs = 3200,
  } = options || {};

  const limit = Math.max(1, Number(maxResults) || 3);

  const origScore = computeProductHealthScore(product, userProfile);
  const origSub = inferProductSubCategory(product);
  const origDomain = getBroadDomain(origScore.category, origSub);
  if (origDomain === 'medication') return [];

  const collected = [];
  const seenKeys = new Set();

  const tryAddPool = (pool, source) => {
    for (const item of pool) {
      if (!item || typeof item !== 'object') continue;
      const key = getCandidateKey(item);
      if (seenKeys.has(key)) continue;

      const evaluated = evaluateCandidate(
        product,
        origScore,
        origDomain,
        origSub,
        item,
        source,
        userProfile
      );
      if (evaluated) {
        seenKeys.add(key);
        collected.push(evaluated);
      }
    }
  };

  // 1. Verified catalog
  const allVerified = getVerifiedPoolSafe();
  tryAddPool(allVerified, 'verified');

  // 2. Local product cache
  try {
    if (typeof ProductService?.readProductCache === 'function') {
      const cacheMap = await ProductService.readProductCache();
      const cachedList = cacheMap && typeof cacheMap === 'object' ? Object.values(cacheMap) : [];
      tryAddPool(cachedList, 'local');
    }
  } catch (_err) {
    // Non-fatal cache read error
  }

  // 3. Lightweight remote fallback ONLY if fewer than maxResults from Verified + Local
  if (allowRemoteFallback && collected.length < limit) {
    const querySpec =
      REMOTE_SEARCH_KEYWORDS[origSub] ||
      (CATEGORY_FALLBACK_SUBCATEGORIES[origScore.category]?.[0]
        ? REMOTE_SEARCH_KEYWORDS[CATEGORY_FALLBACK_SUBCATEGORIES[origScore.category][0]]
        : null);
    if (querySpec) {
      const remoteList = await fetchRemoteWithTimeout(
        querySpec.keyword,
        querySpec.filter,
        remoteTimeoutMs
      );
      tryAddPool(remoteList, 'remote');
    }
  }

  return sortAndFormatCandidates(collected, limit);
}

/**
 * Alias for `findBetterAlternatives` for callers invoking `SwapService.getSmartSwaps(...)`.
 */
export async function getSmartSwaps(product, userProfile = null, options = {}) {
  return findBetterAlternatives(product, userProfile, options);
}

const SwapService = {
  inferProductSubCategory,
  getQuickVerifiedSwapsSync,
  findBetterAlternatives,
  getSmartSwaps,
  SUBCATEGORY_RULES,
  CATEGORY_FALLBACK_SUBCATEGORIES,
  REMOTE_SEARCH_KEYWORDS,
};

export default SwapService;
