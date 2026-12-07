/**
 * SwapService - Intelligent, domain-safe clean product alternative ("Smart Swap") engine.
 *
 * Combines:
 * 1. Instant synchronous lookup over SaludAppble Verified catalog (`getQuickVerifiedSwapsSync`)
 * 2. Cached local products (`ProductService.readProductCache()`)
 * 3. Bounded remote fallback (`ProductService.searchByName`) ONLY when local + verified < maxResults
 *
 * Uses `computeProductHealthScore` from `HabitService` (single source of truth with AIService)
 * and guarantees strict domain isolation (never suggests shampoo for soda or snacks for deodorant).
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
  'soda',
  'water',
  'beverage',
  'alcohol',
  'dairy',
  'snack-sweet',
  'snack-salty',
  'cereal',
  'grains',
  'sauce',
  'processed-meat',
  'food-general',
  'hair-care',
  'oral-care',
  'deodorant',
  'skincare-face',
  'sun-care',
  'body-wash',
  'makeup',
  'fragrance',
  'skincare-general',
  'protein',
  'creatine',
  'vitamin',
  'pre-workout',
  'supplement-general',
  'medicamento',
  'general',
]);

const GENERIC_SUBCATEGORIES = new Set([
  'general',
  'food-general',
  'skincare-general',
  'supplement-general',
]);

const RELATED_SUBCATEGORIES = {
  soda: ['soda', 'beverage', 'water'],
  beverage: ['beverage', 'soda', 'water'],
  water: ['water', 'beverage', 'soda'],
  alcohol: ['soda', 'beverage', 'water'],
  dairy: ['dairy'],
  'snack-sweet': ['snack-sweet', 'cereal', 'snack-salty'],
  'snack-salty': ['snack-salty', 'snack-sweet', 'cereal'],
  cereal: ['cereal', 'grains', 'snack-sweet'],
  grains: ['cereal', 'grains', 'snack-salty', 'snack-sweet'],
  sauce: ['sauce'],
  'processed-meat': ['snack-salty', 'food-general'],
  'food-general': ['snack-salty', 'snack-sweet', 'cereal', 'dairy', 'sauce', 'food-general'],
  'hair-care': ['hair-care'],
  'oral-care': ['oral-care'],
  deodorant: ['deodorant'],
  'skincare-face': ['skincare-face', 'sun-care'],
  'sun-care': ['sun-care', 'skincare-face'],
  'body-wash': ['body-wash', 'skincare-face'],
  makeup: ['skincare-face', 'sun-care'],
  fragrance: ['deodorant', 'body-wash'],
  'skincare-general': ['skincare-face', 'body-wash', 'sun-care', 'deodorant'],
  protein: ['protein', 'creatine'],
  creatine: ['creatine', 'protein'],
  vitamin: ['vitamin', 'protein', 'creatine'],
  'pre-workout': ['creatine', 'vitamin', 'protein'],
  'supplement-general': ['protein', 'creatine', 'vitamin'],
  medicamento: [],
  general: [],
};

const REMOTE_SEARCH_KEYWORDS = {
  soda: { keyword: 'agua mineral', filter: 'alimento' },
  beverage: { keyword: 'te verde sin azucar', filter: 'alimento' },
  water: { keyword: 'agua mineral', filter: 'alimento' },
  alcohol: { keyword: 'agua mineral', filter: 'alimento' },
  dairy: { keyword: 'yogurt griego natural', filter: 'alimento' },
  'snack-sweet': { keyword: 'chocolate 85 cacao', filter: 'alimento' },
  'snack-salty': { keyword: 'galletas arroz integral', filter: 'alimento' },
  cereal: { keyword: 'avena integral', filter: 'alimento' },
  grains: { keyword: 'avena integral', filter: 'alimento' },
  sauce: { keyword: 'salsa tomate natural', filter: 'alimento' },
  'processed-meat': { keyword: 'garbanzos tostados', filter: 'alimento' },
  'food-general': { keyword: 'avena integral', filter: 'alimento' },
  'hair-care': { keyword: 'shampoo', filter: 'higiene' },
  'oral-care': { keyword: 'pasta dental natural', filter: 'higiene' },
  deodorant: { keyword: 'desodorante natural', filter: 'higiene' },
  'skincare-face': { keyword: 'cerave', filter: 'higiene' },
  'sun-care': { keyword: 'anthelios', filter: 'higiene' },
  'body-wash': { keyword: 'shower gel', filter: 'higiene' },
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

function getBroadDomain(category, subCategory) {
  const cat = normalizeText(category);
  const sub = normalizeText(subCategory);

  if (cat === 'medicamento' || sub === 'medicamento') return 'medication';
  if (
    cat === 'higiene' ||
    cat === 'cosmetico' ||
    ['hair-care', 'oral-care', 'deodorant', 'skincare-face', 'sun-care', 'body-wash', 'makeup', 'fragrance', 'skincare-general'].includes(sub)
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
    ['soda', 'water', 'beverage', 'alcohol', 'dairy', 'snack-sweet', 'snack-salty', 'cereal', 'grains', 'sauce', 'processed-meat', 'food-general'].includes(sub)
  ) {
    return 'food_drink';
  }

  return 'general';
}

function getFoodSubDomain(subCategory) {
  if (['soda', 'water', 'beverage', 'alcohol'].includes(subCategory)) return 'drink';
  if (subCategory === 'dairy') return 'dairy';
  if (subCategory === 'sauce') return 'sauce';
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
  const rawSub = normalizeText(product.subCategory || '');
  const normalizedRawSub = rawSub === 'grains' ? 'cereal' : rawSub;

  if (normalizedRawSub && KNOWN_SUBCATEGORIES.has(normalizedRawSub) && !GENERIC_SUBCATEGORIES.has(normalizedRawSub)) {
    return normalizedRawSub;
  }

  const nameNorm = normalizeText(product.name || '');
  const tagsNorm = normalizeText(Array.isArray(product.tags) ? product.tags.join(' ') : '');
  const combined = `${nameNorm} ${tagsNorm}`.trim();

  if (resolvedCat === 'medicamento') return 'medicamento';

  // 1. Personal care & hygiene first (prevents "agua micelar" -> water, "pasta dental" -> food)
  if (
    resolvedCat === 'higiene' ||
    resolvedCat === 'cosmetico' ||
    matchesAny(nameNorm, [
      'shampoo', 'champu', 'acondicionador', 'conditioner', 'pasta dental', 'dentifrico',
      'enjuague bucal', 'desodorante', 'deodorant', 'antitranspirante', 'protector solar',
      'bloqueador solar', 'agua micelar', 'limpiador facial', 'cleanser', 'body wash',
      'gel de ducha', 'jabon', 'serum facial', 'crema facial', 'crema hidratante',
    ])
  ) {
    if (matchesAny(combined, ['solar', 'bloqueador', 'sunscreen', 'sunblock', 'spf', 'fps', 'anthelios', 'proteccion solar'])) {
      return 'sun-care';
    }
    if (matchesAny(combined, ['pasta dental', 'pasta de dientes', 'dentifrico', 'toothpaste', 'oral', 'enjuague bucal', 'colgate', 'pepsodent', 'oral-b'])) {
      return 'oral-care';
    }
    if (matchesAny(combined, ['shampoo', 'champu', 'acondicionador', 'conditioner', 'cabello', 'pelo', 'capilar', 'mascarilla capilar', 'balsamo capilar'])) {
      return 'hair-care';
    }
    if (matchesAny(combined, ['desodorante', 'deodorant', 'antitranspirante', 'axila', 'rexona'])) {
      return 'deodorant';
    }
    if (matchesAny(combined, ['serum', 'facial', 'rostro', 'cara', 'cleanser', 'limpiador', 'agua micelar', 'agua termal', 'tonico', 'contorno', 'crema hidratante', 'ceramidas', 'niacinamida', 'hialuronico', 'retinol', 'cerave'])) {
      return 'skincare-face';
    }
    if (matchesAny(combined, ['maquillaje', 'makeup', 'labial', 'rimel', 'mascara de pestanas', 'base facial', 'polvo facial', 'rubor', 'corrector'])) {
      return 'makeup';
    }
    if (matchesAny(combined, ['perfume', 'colonia', 'eau de', 'parfum'])) {
      return 'fragrance';
    }
    if (matchesAny(combined, ['jabon', 'soap', 'gel de ducha', 'shower gel', 'body wash', 'ducha', 'bano', 'castile'])) {
      return 'body-wash';
    }
    return 'skincare-general';
  }

  // 2. Supplements (note: protein bars classified as alimento stay snack-sweet!)
  const isBarOrCookie = matchesAny(nameNorm, ['barra', 'barrita', 'bar', 'galleta', 'cookie', 'brownie', 'alfajor']);
  if (resolvedCat === 'suplemento' && !isBarOrCookie) {
    if (matchesAny(combined, ['creatina', 'creatine'])) return 'creatine';
    if (matchesAny(combined, ['pre-workout', 'pre workout', 'pre entreno'])) return 'pre-workout';
    if (matchesAny(combined, ['proteina', 'protein', 'whey', 'caseina', 'aislado', 'isolate', 'pea protein'])) return 'protein';
    if (matchesAny(combined, ['magnesio', 'magnesium', 'vitamina', 'vitamin', 'multivitaminico', 'omega', 'zinc', 'hierro', 'colageno', 'probiotico', 'melatonina', 'ashwagandha', 'bcaa', 'glutamina', 'electrolitos'])) {
      return 'vitamin';
    }
    return 'supplement-general';
  }

  // 3. Food & beverages
  if (matchesAny(nameNorm, ['vino', 'cerveza', 'licor', 'vodka', 'whisky', 'pisco', 'ron', 'gin', 'espumante'])) {
    return 'alcohol';
  }

  // Nut butters belong to food/sauce, not dairy
  const isNutButter = matchesAny(nameNorm, [
    'mantequilla de mani', 'crema de mani', 'peanut butter', 'almond butter', 'mantequilla de almendra',
  ]);
  if (isNutButter) return 'sauce';

  // Dairy & plant-based milk alternatives
  if (
    matchesAny(combined, [
      'yogurt', 'yogur', 'yoghurt', 'leche', 'milk', 'bebida de avena', 'bebida de almendra',
      'bebida de almendras', 'bebida de soja', 'bebida de soya', 'bebida de coco', 'bebida vegetal',
      'queso', 'cheese', 'mantequilla', 'butter', 'kefir', 'lacteo', 'nata', 'crema de leche',
    ])
  ) {
    return 'dairy';
  }

  // Sparkling/still water (guard aguacate/avocado)
  if (
    matchesAny(nameNorm, ['agua mineral', 'agua purificada', 'agua con gas', 'agua sin gas', 'sparkling water', 'mineral water', 'cachantun', 'vital sin sodio', 'benedictino']) ||
    (matchesAny(nameNorm, ['agua', 'water']) && !matchesAny(nameNorm, ['aguacate', 'avocado']))
  ) {
    return 'water';
  }

  // Tea / coffee / herbal infusions
  if (matchesAny(combined, ['te verde', 'te negro', 'te frio', 'te helado', 'ice tea', 'iced tea', 'fuze tea', 'infusion', 'matcha', 'mate', 'cafe', 'coffee', 'cold brew'])) {
    return 'beverage';
  }

  // Sodas, juices, energy drinks, kombucha
  if (
    matchesAny(combined, [
      'kombucha', 'gaseosa', 'refresco', 'soda', 'cola', 'coca cola', 'coca-cola', 'pepsi',
      'sprite', 'fanta', 'bilz', 'pap', 'kem', 'bebida energetica', 'energetica', 'energy drink',
      'red bull', 'monster', 'jugo', 'nectar', 'zumo', 'juice', 'isotonica', 'gatorade', 'powerade', 'limonada',
    ]) ||
    resolvedCat === 'bebida'
  ) {
    return 'soda';
  }

  // Sauces & condiments
  if (matchesAny(combined, ['salsa', 'ketchup', 'mayonesa', 'mayo', 'mostaza', 'aderezo', 'vinagreta', 'pesto', 'hummus'])) {
    return 'sauce';
  }

  // Processed meats
  if (matchesAny(combined, ['jamon', 'salchicha', 'vienesa', 'embutido', 'tocino', 'chorizo', 'salame', 'mortadela', 'cecina'])) {
    return 'processed-meat';
  }

  // Salty snacks (check BEFORE sweet cookies so "galletas de arroz" / "galletas saladas" map here!)
  if (
    matchesAny(combined, [
      'galletas de arroz', 'galleta de arroz', 'galletas saladas', 'cracker', 'crackers',
      'papas fritas', 'chips', 'nachos', 'doritos', 'ramitas', 'suflitos', 'garbanzos tostados',
      'mani salado', 'palomitas', 'popcorn', 'pretzel', 'snack salado', 'tostadas',
    ])
  ) {
    return 'snack-salty';
  }

  // Cereals, oats, granola
  if (
    matchesAny(combined, [
      'avena', 'oats', 'granola', 'cereal', 'cereales', 'muesli', 'corn flakes', 'chocapic', 'zucaritas', 'quinoa inflada',
    ]) &&
    !isBarOrCookie
  ) {
    return 'cereal';
  }

  // Sweet snacks, bars, chocolates, cookies, nuts
  if (
    matchesAny(combined, [
      'chocolate', 'cacao', 'galleta', 'galletas', 'cookie', 'cookies', 'oreo', 'triton',
      'barra', 'barrita', 'protein bar', 'alfajor', 'brownie', 'queque', 'bizcocho',
      'dulce', 'caramelo', 'gomita', 'chicle', 'bombon', 'confite', 'postre', 'helado',
      'frutos secos', 'almendras', 'nueces', 'mix frutos', 'oblea', 'wafer', 'snack',
    ])
  ) {
    return 'snack-sweet';
  }

  // Fallback to AIService detector (normalizing 'grains' -> 'cereal')
  const detected = AIService.detectSubCategory(
    product.name || '',
    resolvedCat,
    product.details?.ingredients || product.ingredientsSample || []
  );
  if (detected === 'grains') return 'cereal';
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

  if (origSub && candSub && origSub === candSub) {
    return 3; // Exact subcategory match
  }

  const allowedSiblings = RELATED_SUBCATEGORIES[origSub];
  if (Array.isArray(allowedSiblings) && allowedSiblings.includes(candSub)) {
    return 2; // Curated same-usage sibling match
  }

  // Prevent mixing incompatible food sub-domains (e.g. soda <-> mayonnaise, dairy <-> sauce)
  if (origDomain === 'food_drink') {
    const origFoodSub = getFoodSubDomain(origSub);
    const candFoodSub = getFoodSubDomain(candSub);
    if (origFoodSub !== candFoodSub) return 0;
    return 1;
  }

  // Prevent mixing incompatible personal care areas (e.g. oral-care <-> hair-care)
  if (origDomain === 'personal_care') {
    if (GENERIC_SUBCATEGORIES.has(origSub)) {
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

  // Do not recommend a swap that introduces high-severity personal alerts the original didn't have
  const candHighAlerts = (candScore.profileAlerts || []).filter(
    (a) => a && (a.severity === 'high' || a.severity === 'bad')
  ).length;
  const origHighAlerts = (origScore.profileAlerts || []).filter(
    (a) => a && (a.severity === 'high' || a.severity === 'bad')
  ).length;
  if (candHighAlerts > origHighAlerts) return null;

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
    // 1. Exact subcategory match beats sibling match
    if (b._matchTier !== a._matchTier) return b._matchTier - a._matchTier;

    // 2. Zero profile alerts beats having alerts
    const zeroAlertsA = a._profileAlertsCount === 0 ? 1 : 0;
    const zeroAlertsB = b._profileAlertsCount === 0 ? 1 : 0;
    if (zeroAlertsB !== zeroAlertsA) return zeroAlertsB - zeroAlertsA;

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
    const querySpec = REMOTE_SEARCH_KEYWORDS[origSub];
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

const SwapService = {
  inferProductSubCategory,
  getQuickVerifiedSwapsSync,
  findBetterAlternatives,
};

export default SwapService;
