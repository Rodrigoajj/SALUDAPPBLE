const ARTWORK_ASSETS = {
  beverage: require('../../assets/placeholders/beverage.png'),
  dairy: require('../../assets/placeholders/dairy.png'),
  snack: require('../../assets/placeholders/snack.png'),
  food: require('../../assets/placeholders/food.png'),
  supplement: require('../../assets/placeholders/supplement.png'),
  skincare: require('../../assets/placeholders/skincare.png'),
  haircare: require('../../assets/placeholders/haircare.png'),
  hygiene: require('../../assets/placeholders/hygiene.png'),
  cosmetic: require('../../assets/placeholders/cosmetic.png'),
  medication: require('../../assets/placeholders/medication.png'),
  general: require('../../assets/placeholders/general.png'),
};

const SUBCATEGORY_MAP = {
  'hair-care': 'haircare',
  haircare: 'haircare',
  'skincare-face': 'skincare',
  'sun-care': 'skincare',
  'skincare-general': 'skincare',
  skincare: 'skincare',
  deodorant: 'hygiene',
  'body-wash': 'hygiene',
  'oral-care': 'hygiene',
  hygiene: 'hygiene',
  fragrance: 'cosmetic',
  makeup: 'cosmetic',
  cosmetic: 'cosmetic',
  protein: 'supplement',
  creatine: 'supplement',
  vitamin: 'supplement',
  'pre-workout': 'supplement',
  'supplement-general': 'supplement',
  supplement: 'supplement',
  dairy: 'dairy',
  soda: 'beverage',
  water: 'beverage',
  alcohol: 'beverage',
  beverage: 'beverage',
  'snack-sweet': 'snack',
  'snack-salty': 'snack',
  snack: 'snack',
  medicamento: 'medication',
  medication: 'medication',
  sauce: 'food',
  'processed-meat': 'food',
};

const CATEGORY_FALLBACK_MAP = {
  bebida: 'beverage',
  beverage: 'beverage',
  drink: 'beverage',
  lacteo: 'dairy',
  dairy: 'dairy',
  snack: 'snack',
  suplemento: 'supplement',
  supplement: 'supplement',
  skincare: 'skincare',
  haircare: 'haircare',
  higiene: 'hygiene',
  hygiene: 'hygiene',
  cosmetico: 'cosmetic',
  cosmetic: 'cosmetic',
  medicamento: 'medication',
  medication: 'medication',
  alimento: 'food',
  food: 'food',
  general: 'general',
};

const MEDICATION_KEYWORDS = [
  'medicamento',
  'medication',
  'medicine',
  'ibuprofeno',
  'ibuprofen',
  'paracetamol',
  'acetaminophen',
  'aspirina',
  'aspirin',
  'jarabe medicinal',
  'jarabe para la tos',
  'farmacia',
  'pharmacy',
  'tabletas',
  'comprimidos',
  'capsulas',
  'analgesico',
  'antibiotico',
  'antihistaminico',
  'antialergico',
  'omeprazol',
  'diclofenaco',
  'naproxeno',
  'loratadina',
  'cetirizina',
  'pastillas',
];

const HAIRCARE_KEYWORDS = [
  'shampoo',
  'champu',
  'acondicionador',
  'conditioner',
  'cabello',
  'pelo',
  'capilar',
  'hair',
  'mascarilla capilar',
  'crema para peinar',
  'anticaspa',
  'serum capilar',
];

const SKINCARE_KEYWORDS = [
  'serum',
  'crema facial',
  'crema hidratante',
  'protector solar',
  'bloqueador',
  'bloqueador solar',
  'sunscreen',
  'sunblock',
  'spf',
  'fps',
  'anthelios',
  'hidratante',
  'moisturizer',
  'cleanser',
  'limpiador facial',
  'agua micelar',
  'agua termal',
  'tonico facial',
  'retinol',
  'niacinamida',
  'acido hialuronico',
  'skincare',
  'contorno de ojos',
  'mascarilla facial',
  'exfoliante facial',
  'locion facial',
];

const HYGIENE_KEYWORDS = [
  'jabon',
  'soap',
  'desodorante',
  'deodorant',
  'antitranspirante',
  'pasta dental',
  'pasta de dientes',
  'dentifrico',
  'toothpaste',
  'enjuague bucal',
  'enjuague',
  'mouthwash',
  'gel de ducha',
  'body wash',
  'shower gel',
  'higiene',
  'hygiene',
  'castile',
  'toallitas humedas',
  'hilo dental',
  'cepillo dental',
];

const COSMETIC_KEYWORDS = [
  'maquillaje',
  'makeup',
  'labial',
  'lipstick',
  'rimel',
  'mascara',
  'perfume',
  'colonia',
  'fragancia',
  'fragrance',
  'eau de',
  'parfum',
  'base',
  'esmalte',
  'cosmetico',
  'cosmetic',
  'rubor',
  'blush',
  'delineador',
  'eyeliner',
  'corrector',
  'brillo labial',
  'gloss',
  'polvo facial',
  'sombra de ojos',
];

const SUPPLEMENT_KEYWORDS = [
  'creatina',
  'creatine',
  'proteina',
  'protein',
  'whey',
  'vitamina',
  'vitamin',
  'multivitaminico',
  'magnesio',
  'magnesium',
  'omega',
  'colageno',
  'collagen',
  'bcaa',
  'aminoacidos',
  'glutamina',
  'suplemento',
  'supplement',
  'pre-workout',
  'pre workout',
  'pre entreno',
  'probiotico',
  'electrolitos',
  'melatonina',
  'ashwagandha',
  'biotina',
  'espirulina',
];

const SNACK_KEYWORDS = [
  'galleta',
  'galletas',
  'cookie',
  'cookies',
  'chocolate',
  'chips',
  'papas fritas',
  'papas',
  'dulce',
  'dulces',
  'caramelo',
  'caramelos',
  'candy',
  'gomita',
  'gomitas',
  'chicle',
  'barra',
  'barrita',
  'protein bar',
  'snack',
  'snacks',
  'cereal',
  'cereales',
  'granola',
  'helado',
  'ice cream',
  'alfajor',
  'brownie',
  'bizcocho',
  'queque',
  'nachos',
  'palomitas',
  'popcorn',
  'mani',
  'oblea',
  'wafer',
  'bombon',
  'confite',
  'postre',
];

const DAIRY_KEYWORDS = [
  'leche',
  'milk',
  'yogur',
  'yogurt',
  'yoghurt',
  'queso',
  'cheese',
  'mantequilla',
  'butter',
  'lacteo',
  'lacteos',
  'dairy',
  'kefir',
  'crema de leche',
  'nata',
  'requeson',
  'ricotta',
  'mozzarella',
  'parmesano',
  'cheddar',
];

const BEVERAGE_KEYWORDS = [
  'agua',
  'water',
  'refresco',
  'cola',
  'jugo',
  'zumo',
  'nectar',
  'soda',
  'gaseosa',
  'bebida',
  'bebidas',
  'te',
  'tea',
  'cafe',
  'coffee',
  'espresso',
  'matcha',
  'infusion',
  'mate',
  'juice',
  'drink',
  'beer',
  'cerveza',
  'vino',
  'wine',
  'energetica',
  'energy drink',
  'isotonica',
  'kombucha',
  'limonada',
  'smoothie',
  'batido',
  'licor',
  'pisco',
  'whisky',
  'vodka',
  'gin',
  'ron',
];

const FOOD_KEYWORDS = [
  'alimento',
  'alimentos',
  'food',
  'arroz',
  'pasta',
  'fideos',
  'pan',
  'avena',
  'harina',
  'aceite',
  'salsa',
  'mayonesa',
  'mayo',
  'ketchup',
  'mostaza',
  'atun',
  'salmon',
  'pollo',
  'carne',
  'jamon',
  'embutido',
  'lentejas',
  'porotos',
  'garbanzos',
  'quinoa',
  'fruta',
  'verdura',
  'ensalada',
  'sopa',
  'mermelada',
  'miel',
  'aceitunas',
  'tortilla',
  'pizza',
];

function normalizeText(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesAnyKeyword(normalizedText, keywords) {
  if (!normalizedText) return false;
  return keywords.some((keyword) => {
    const k = normalizeText(keyword);
    if (!k) return false;
    const pattern = new RegExp(`(^|[\\s-])${escapeRegex(k)}($|[\\s-])`, 'i');
    return pattern.test(normalizedText);
  });
}

/**
 * Resolves the canonical placeholder artwork key for a product or category.
 * Accepts either a product object `{ category, subCategory, name }` OR `(categoryString, nameString)`.
 *
 * @param {Object|string|null|undefined} productOrCategory
 * @param {string} [name='']
 * @returns {'beverage'|'dairy'|'snack'|'food'|'supplement'|'skincare'|'haircare'|'hygiene'|'cosmetic'|'medication'|'general'}
 */
export function getProductArtworkKey(productOrCategory, name = '') {
  let categoryRaw = '';
  let subCategoryRaw = '';
  let nameRaw = typeof name === 'string' ? name : '';

  if (productOrCategory && typeof productOrCategory === 'object') {
    categoryRaw = productOrCategory.category || '';
    subCategoryRaw = productOrCategory.subCategory || '';
    if (!nameRaw) {
      nameRaw = productOrCategory.name || '';
    }
  } else if (typeof productOrCategory === 'string') {
    categoryRaw = productOrCategory;
  }

  const categoryNorm = normalizeText(categoryRaw);
  const subCategoryNorm = normalizeText(subCategoryRaw);
  const nameNorm = normalizeText(nameRaw);
  const combinedText = [nameNorm, subCategoryNorm, categoryNorm].filter(Boolean).join(' ');

  // 1. Honor explicit canonical subCategory when unambiguous
  if (subCategoryNorm && SUBCATEGORY_MAP[subCategoryNorm]) {
    return SUBCATEGORY_MAP[subCategoryNorm];
  }

  const isExplicitFood = categoryNorm === 'alimento' || categoryNorm === 'food';
  const isExplicitSupplement = categoryNorm === 'suplemento' || categoryNorm === 'supplement';
  const isExplicitBeauty =
    categoryNorm === 'higiene' ||
    categoryNorm === 'hygiene' ||
    categoryNorm === 'cosmetico' ||
    categoryNorm === 'cosmetic';

  // 2. Topical / personal care & pharmacy first so phrases like "agua micelar",
  //    "pasta dental", or "jarabe medicinal" never misroute to food/beverage.
  if (matchesAnyKeyword(combinedText, HAIRCARE_KEYWORDS)) {
    return 'haircare';
  }
  if (matchesAnyKeyword(combinedText, SKINCARE_KEYWORDS)) {
    return 'skincare';
  }
  if (matchesAnyKeyword(combinedText, HYGIENE_KEYWORDS)) {
    return 'hygiene';
  }
  if (
    matchesAnyKeyword(combinedText, COSMETIC_KEYWORDS) &&
    (!isExplicitFood || isExplicitBeauty)
  ) {
    // Guard generic word "base" on food items (e.g. "base de pizza")
    const onlyGenericBase =
      !isExplicitBeauty &&
      matchesAnyKeyword(combinedText, ['base']) &&
      !matchesAnyKeyword(
        combinedText,
        COSMETIC_KEYWORDS.filter((k) => k !== 'base')
      );
    if (!onlyGenericBase) {
      return 'cosmetic';
    }
  }
  if (matchesAnyKeyword(combinedText, MEDICATION_KEYWORDS)) {
    // Guard "capsulas" when paired with coffee/tea (e.g. "capsulas de cafe")
    const isCoffeeCapsules =
      matchesAnyKeyword(nameNorm, ['capsulas']) &&
      matchesAnyKeyword(nameNorm, ['cafe', 'coffee', 'espresso', 'te', 'tea']);
    if (!isCoffeeCapsules) {
      return 'medication';
    }
  }

  // 3. Nutrition & consumables with clean disambiguation
  const hasSnackMatch = matchesAnyKeyword(combinedText, SNACK_KEYWORDS);
  const hasDairyMatch = matchesAnyKeyword(combinedText, DAIRY_KEYWORDS);
  const hasSupplementMatch = matchesAnyKeyword(combinedText, SUPPLEMENT_KEYWORDS);

  // Nut butters ("mantequilla de mani" / "peanut butter") are food, not dairy/snack
  if (
    matchesAnyKeyword(nameNorm, [
      'mantequilla de mani',
      'crema de mani',
      'peanut butter',
      'almond butter',
      'mantequilla de almendra',
    ])
  ) {
    return 'food';
  }

  // Protein bars, cookies, chocolate bars categorized as food -> snack
  if (hasSnackMatch && !isExplicitSupplement) {
    // Milk/yogurt flavored with chocolate stays dairy unless it's clearly a cookie/bar/ice cream
    const isChocolateDairy =
      hasDairyMatch &&
      !matchesAnyKeyword(nameNorm, [
        'galleta',
        'galletas',
        'cookie',
        'cookies',
        'chips',
        'papas',
        'helado',
        'ice cream',
        'barra',
        'barrita',
        'cereal',
        'granola',
        'alfajor',
        'nachos',
      ]);
    if (isChocolateDairy) {
      return 'dairy';
    }
    return 'snack';
  }

  // High-protein milk/yogurt stays dairy unless explicitly supplement category
  if (hasDairyMatch && !isExplicitSupplement) {
    return 'dairy';
  }

  if (hasSupplementMatch) {
    return 'supplement';
  }

  if (hasDairyMatch) {
    return 'dairy';
  }

  if (matchesAnyKeyword(combinedText, BEVERAGE_KEYWORDS)) {
    const isAvocadoFalsePositive =
      matchesAnyKeyword(nameNorm, ['aguacate', 'avocado']) &&
      !matchesAnyKeyword(
        nameNorm,
        BEVERAGE_KEYWORDS.filter((k) => k !== 'agua' && k !== 'water')
      );
    if (!isAvocadoFalsePositive) {
      return 'beverage';
    }
  }

  if (hasSnackMatch) {
    return 'snack';
  }

  if (matchesAnyKeyword(combinedText, FOOD_KEYWORDS)) {
    return 'food';
  }

  // 4. Category string fallback
  if (categoryNorm && CATEGORY_FALLBACK_MAP[categoryNorm]) {
    return CATEGORY_FALLBACK_MAP[categoryNorm];
  }

  return 'general';
}

/**
 * Returns the static require() image asset for the resolved product category.
 */
export function getProductFallbackImage(productOrCategory, name = '') {
  const key = getProductArtworkKey(productOrCategory, name);
  return ARTWORK_ASSETS[key] || ARTWORK_ASSETS.general;
}

export { ARTWORK_ASSETS };

export default {
  ARTWORK_ASSETS,
  getProductArtworkKey,
  getProductFallbackImage,
};
