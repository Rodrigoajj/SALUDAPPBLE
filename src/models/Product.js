/**
 * Canonical Product schema & normalization helpers for SaludAppble.
 */

export const USER_AGENT = 'SaludAppble/1.0.0 (founder@errejota.tech)';

export const PRODUCT_CATEGORIES = [
  'alimento',
  'bebida',
  'suplemento',
  'higiene',
  'cosmetico',
  'medicamento',
  'general',
];

export const productSchema = {
  id: 'string', // código de barras o ID verificado
  barcode: 'string',
  name: 'string',
  brand: 'string',
  image_url: 'string | null',
  category: 'alimento | bebida | suplemento | higiene | cosmetico | medicamento | general',
  subCategory: 'string | null',
  quantity: 'string | null',
  nutriScore: 'a | b | c | d | e | null',
  novaGroup: '1 | 2 | 3 | 4 | null',
  ecoScore: 'a | b | c | d | e | null',
  allergens: ['string'],
  additives: ['string'],
  source: 'OpenFoodFacts | OpenBeautyFacts | OpenFDA | DailyMed | SaludAppble Verified | Local',
  lastUpdated: 'string (ISO)',
  cacheVersion: 'number',
  details: {
    servingSize: 'string | null',
    nutritionalInfo: {
      calories: 'number | null',
      proteins: 'number | null',
      carbs: 'number | null',
      fats: 'number | null',
      saturatedFat: 'number | null',
      sugar: 'number | null',
      fiber: 'number | null',
      sodium: 'number | null', // g per 100g/100ml
      sodiumMg: 'number | null', // mg per 100g/100ml
      salt: 'number | null', // g per 100g/100ml
    },
    ingredients: ['string'],
    activeIngredients: [
      {
        name: 'string',
        concentration: 'string',
        purpose: 'string',
      },
    ],
    warnings: ['string'],
    dosage: 'string | null',
  },
  healthAssessment: {
    status: 'good | regular | bad',
    score: 'number (1-5)',
    seals: [{ key: 'string', label: 'string' }],
    personalAlerts: [
      {
        profileKey: 'string',
        severity: 'high | medium',
        title: 'string',
        detail: 'string',
      },
    ],
    groups: [
      {
        type: 'string',
        rating: 'number (1-5)',
        explanation: 'string',
        recommendations: 'string',
      },
    ],
    warnings: ['string'],
    contraindications: ['string'],
    ingredientAnalysis: {
      best: ['object'],
      poor: ['object'],
    },
  },
  alternatives: ['string'],
};

const ALLERGEN_TRANSLATIONS = {
  milk: 'Leche',
  lait: 'Leche',
  leche: 'Leche',
  lactose: 'Lactosa',
  gluten: 'Gluten',
  wheat: 'Trigo',
  ble: 'Trigo',
  trigo: 'Trigo',
  oats: 'Avena',
  barley: 'Cebada',
  rye: 'Centeno',
  soybeans: 'Soya',
  soy: 'Soya',
  soja: 'Soya',
  soya: 'Soya',
  eggs: 'Huevo',
  egg: 'Huevo',
  oeufs: 'Huevo',
  huevo: 'Huevo',
  huevos: 'Huevo',
  peanuts: 'Maní',
  peanut: 'Maní',
  arachides: 'Maní',
  cacahuetes: 'Maní',
  mani: 'Maní',
  nuts: 'Frutos secos',
  'tree-nuts': 'Frutos secos',
  'fruits-a-coque': 'Frutos secos',
  almonds: 'Almendras',
  hazelnuts: 'Avellanas',
  walnuts: 'Nueces',
  cashews: 'Castañas de cajú',
  pistachios: 'Pistachos',
  fish: 'Pescado',
  poisson: 'Pescado',
  pescado: 'Pescado',
  crustaceans: 'Crustáceos',
  shellfish: 'Mariscos',
  molluscs: 'Moluscos',
  'sesame-seeds': 'Sésamo',
  sesame: 'Sésamo',
  mustard: 'Mostaza',
  moutarde: 'Mostaza',
  celery: 'Apio',
  'sulphur-dioxide-and-sulphites': 'Sulfitos',
  sulphites: 'Sulfitos',
  sulfites: 'Sulfitos',
  sulfitos: 'Sulfitos',
  lupin: 'Altramuces',
  fragrance: 'Fragancia',
  parfum: 'Fragancia',
  limonene: 'Limoneno',
  linalool: 'Linalool',
  citronellol: 'Citronelol',
  geraniol: 'Geraniol',
  coumarin: 'Cumarina',
  eugenol: 'Eugenol',
  citral: 'Citral',
  'benzyl-alcohol': 'Alcohol bencílico',
  'benzyl-salicylate': 'Salicilato de bencilo',
  'hexyl-cinnamal': 'Hexil cinamal',
};

const VALID_GRADES = new Set(['a', 'b', 'c', 'd', 'e']);

/**
 * Safely converts an unknown value to a non-negative finite number, or null.
 */
export function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = typeof value === 'number' ? value : Number(String(value).replace(',', '.').trim());
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

/**
 * Normalizes a URL string (upgrades http/protocol-relative to https) or returns null.
 */
export function sanitizeImageUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.startsWith('http://')) return trimmed.replace(/^http:\/\//i, 'https://');
  if (trimmed.startsWith('https://')) return trimmed;
  return null;
}

/**
 * Strips HTML, emphasis markers, and splits ingredients on top-level separators
 * without mangling parenthetical sub-lists when parentheses are balanced.
 */
export function parseIngredientsList(raw) {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    const cleaned = [];
    const seen = new Set();
    for (const entry of raw) {
      if (typeof entry !== 'string') continue;
      const item = cleanSingleIngredient(entry);
      if (!item) continue;
      const key = item.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push(item);
      }
    }
    return cleaned;
  }

  if (typeof raw !== 'string') return [];

  let text = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[_*]+/g, '')
    .replace(/^\s*(ingredientes?|ingredients?|ingr[eé]dients?|inactive\s+ingredients?|active\s+ingredients?)\s*[:\-]\s*/i, '')
    .trim();

  if (!text) return [];

  // Split on top-level commas, semicolons, and newlines while respecting balanced () and []
  const tokens = [];
  let current = '';
  let parenDepth = 0;
  let bracketDepth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '(') {
      parenDepth++;
      current += ch;
      continue;
    }
    if (ch === ')') {
      if (parenDepth > 0) parenDepth--;
      current += ch;
      continue;
    }
    if (ch === '[') {
      bracketDepth++;
      current += ch;
      continue;
    }
    if (ch === ']') {
      if (bracketDepth > 0) bracketDepth--;
      current += ch;
      continue;
    }

    if (parenDepth === 0 && bracketDepth === 0 && (ch === ',' || ch === ';' || ch === '\n' || ch === '\r')) {
      tokens.push(current);
      current = '';
      continue;
    }

    current += ch;
  }

  if (current) {
    // If unmatched opening paren caused a massive unsplit tail, fallback-split that tail cleanly
    if ((parenDepth > 0 || bracketDepth > 0) && current.length > 140) {
      tokens.push(...current.split(/[,;\n\r]+/));
    } else {
      tokens.push(current);
    }
  }

  const result = [];
  const seen = new Set();

  for (const token of tokens) {
    const item = cleanSingleIngredient(token);
    if (!item) continue;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }

  return result;
}

function cleanSingleIngredient(str) {
  if (typeof str !== 'string') return '';
  const cleaned = str
    .replace(/<[^>]*>/g, ' ')
    .replace(/[_*]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,:;\-•·]+|[\s.,:;\-•·]+$/g, '')
    .trim();

  if (!cleaned || cleaned.length < 2) return '';
  if (/^[\d\s.%]+$/.test(cleaned)) return '';
  return cleaned;
}

/**
 * Converts OFF/OBF allergen tags or plain names into a deduplicated Spanish array.
 */
export function parseAllergens(tagsOrList) {
  if (!tagsOrList) return [];
  const list = Array.isArray(tagsOrList)
    ? tagsOrList
    : typeof tagsOrList === 'string'
      ? tagsOrList.split(/[,;\n]+/)
      : [];

  const result = [];
  const seen = new Set();

  for (const rawTag of list) {
    if (typeof rawTag !== 'string') continue;
    const stripped = rawTag
      .trim()
      .replace(/^[a-z]{2,3}:/i, '')
      .trim();

    if (!stripped || stripped === 'none' || stripped === 'unknown') continue;

    const slug = stripped.toLowerCase().replace(/\s+/g, '-');
    const translated =
      ALLERGEN_TRANSLATIONS[slug] ||
      ALLERGEN_TRANSLATIONS[slug.replace(/-/g, ' ')] ||
      capitalizeWords(stripped.replace(/[-_]+/g, ' '));

    const key = translated.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(translated);
    }
  }

  return result;
}

/**
 * Converts OFF additive tags (e.g. 'en:e150d') into clean E-codes (e.g. 'E150d').
 */
export function parseAdditives(tagsOrList) {
  if (!tagsOrList) return [];
  const list = Array.isArray(tagsOrList) ? tagsOrList : [];
  const result = [];
  const seen = new Set();

  for (const rawTag of list) {
    if (typeof rawTag !== 'string') continue;
    const stripped = rawTag.trim().replace(/^[a-z]{2,3}:/i, '').trim();
    if (!stripped) continue;

    const match = stripped.match(/^e(\d{3,4})([a-z]*)$/i);
    const formatted = match
      ? `E${match[1]}${match[2].toLowerCase()}`
      : stripped.toUpperCase();

    const key = formatted.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(formatted);
    }
  }

  return result;
}

function capitalizeWords(text) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes a nutritionalInfo object and derives sodium <-> sodiumMg <-> salt when possible.
 * Returns null if no valid numeric nutritional field exists.
 */
export function normalizeNutritionalInfo(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const calories = toNumberOrNull(raw.calories);
  const proteins = toNumberOrNull(raw.proteins);
  const carbs = toNumberOrNull(raw.carbs);
  const fats = toNumberOrNull(raw.fats);
  const saturatedFat = toNumberOrNull(raw.saturatedFat);
  const sugar = toNumberOrNull(raw.sugar);
  const fiber = toNumberOrNull(raw.fiber);

  let sodium = toNumberOrNull(raw.sodium);
  let sodiumMg = toNumberOrNull(raw.sodiumMg);
  let salt = toNumberOrNull(raw.salt);

  // Reconcile sodium (g), sodiumMg (mg), and salt (g)
  if (sodium === null && sodiumMg !== null) {
    sodium = Number((sodiumMg / 1000).toFixed(4));
  }
  if (sodium === null && salt !== null) {
    sodium = Number((salt / 2.5).toFixed(4));
  }
  if (sodiumMg === null && sodium !== null) {
    sodiumMg = Math.round(sodium * 1000);
  }
  if (salt === null && sodium !== null) {
    salt = Number((sodium * 2.5).toFixed(3));
  }

  const normalized = {
    calories,
    proteins,
    carbs,
    fats,
    saturatedFat,
    sugar,
    fiber,
    sodium,
    sodiumMg,
    salt,
  };

  const hasAnyValue = Object.values(normalized).some((v) => v !== null);
  return hasAnyValue ? normalized : null;
}

function normalizeActiveIngredients(rawList) {
  if (!Array.isArray(rawList)) return [];
  const result = [];
  const seen = new Set();

  for (const item of rawList) {
    if (!item) continue;
    const name = typeof item === 'string' ? item.trim() : String(item.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      name,
      concentration:
        typeof item === 'object' && item.concentration
          ? String(item.concentration).trim()
          : 'No especificada',
      purpose:
        typeof item === 'object' && item.purpose
          ? String(item.purpose).trim()
          : 'No especificado',
    });
  }

  return result;
}

function normalizeGrade(grade) {
  if (typeof grade !== 'string') return null;
  const g = grade.trim().toLowerCase();
  return VALID_GRADES.has(g) ? g : null;
}

function normalizeNovaGroup(nova) {
  if (nova === null || nova === undefined || nova === '') return null;
  const num = parseInt(String(nova), 10);
  return num >= 1 && num <= 4 ? num : null;
}

/**
 * Normalizes any raw product payload (from API, cache, or VerifiedService) into
 * the canonical SaludAppble Product shape.
 */
export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = String(raw.id || raw.barcode || raw.code || '').trim();
  const name = String(raw.name || raw.product_name || raw.title || '').trim();

  if (!id || !name) return null;

  const rawBrand = typeof raw.brand === 'string' ? raw.brand.trim() : '';
  const brand = rawBrand || 'Marca desconocida';

  const rawCategory = typeof raw.category === 'string' ? raw.category.trim().toLowerCase() : 'general';
  const category = PRODUCT_CATEGORIES.includes(rawCategory) ? rawCategory : 'general';

  const rawDetails = raw.details && typeof raw.details === 'object' ? raw.details : {};
  const rawIngredients = rawDetails.ingredients ?? raw.ingredients ?? [];
  const ingredients = parseIngredientsList(rawIngredients);
  const activeIngredients = normalizeActiveIngredients(rawDetails.activeIngredients);
  const nutritionalInfo = normalizeNutritionalInfo(rawDetails.nutritionalInfo);

  const warnings = Array.isArray(rawDetails.warnings)
    ? rawDetails.warnings.map((w) => String(w || '').trim()).filter(Boolean)
    : [];

  const dosage =
    typeof rawDetails.dosage === 'string' && rawDetails.dosage.trim()
      ? rawDetails.dosage.trim()
      : null;

  const servingSize =
    typeof rawDetails.servingSize === 'string' && rawDetails.servingSize.trim()
      ? rawDetails.servingSize.trim()
      : null;

  const quantity =
    typeof raw.quantity === 'string' && raw.quantity.trim()
      ? raw.quantity.trim()
      : null;

  const normalized = {
    id,
    barcode: raw.barcode ? String(raw.barcode).trim() : id,
    name,
    brand,
    image_url: sanitizeImageUrl(raw.image_url),
    category,
    subCategory: raw.subCategory || null,
    quantity,
    nutriScore: normalizeGrade(raw.nutriScore),
    novaGroup: normalizeNovaGroup(raw.novaGroup),
    ecoScore: normalizeGrade(raw.ecoScore),
    allergens: parseAllergens(raw.allergens),
    additives: parseAdditives(raw.additives),
    source: raw.source || 'Local',
    details: {
      servingSize,
      nutritionalInfo,
      ingredients,
      activeIngredients,
      warnings,
      dosage,
    },
  };

  if (raw.healthAssessment) normalized.healthAssessment = raw.healthAssessment;
  if (raw.lastUpdated) normalized.lastUpdated = raw.lastUpdated;
  if (typeof raw.lastAccessed === 'number') normalized.lastAccessed = raw.lastAccessed;
  if (typeof raw.cacheVersion === 'number') normalized.cacheVersion = raw.cacheVersion;
  if (Array.isArray(raw.tags)) normalized.tags = raw.tags;
  if (Array.isArray(raw.badges)) normalized.badges = raw.badges;
  if (typeof raw.score === 'number') normalized.score = raw.score;
  if (Array.isArray(raw.alternatives)) normalized.alternatives = raw.alternatives;

  return normalized;
}

export default productSchema;
