import axios from 'axios';
import {
  USER_AGENT,
  normalizeProduct,
  normalizeNutritionalInfo,
  parseIngredientsList,
  parseAllergens,
  parseAdditives,
  toNumberOrNull,
} from '../../models/Product';

const V2_BASE_URL = 'https://world.openfoodfacts.org/api/v2';
const SEARCHALICIOUS_URL = 'https://search.openfoodfacts.org/search';
const CL_SEARCH_URL = 'https://cl.openfoodfacts.org/cgi/search.pl';
const WORLD_SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const REQUEST_TIMEOUT_MS = 10000;
const SEARCHALICIOUS_TIMEOUT_MS = 9000;
const FALLBACK_SEARCH_TIMEOUT_MS = 8000;

const PRODUCT_FIELDS = [
  'code',
  'product_name',
  'product_name_es',
  'brands',
  'image_url',
  'image_small_url',
  'categories_tags',
  'nutriments',
  'ingredients_text_es',
  'ingredients_text',
  'ingredients_text_en',
  'ingredients_text_with_allergens',
  'allergens_tags',
  'additives_tags',
  'nutriscore_grade',
  'nova_group',
  'ecoscore_grade',
  'quantity',
  'serving_size',
].join(',');

// Search-a-licious uses `categories`, `allergens`, `additives`, `environmental_score_grade`
// alongside the standard OFF field names; requesting both guarantees full metadata.
const SEARCHALICIOUS_FIELDS = [
  'code',
  'product_name',
  'product_name_es',
  'brands',
  'image_url',
  'image_small_url',
  'categories',
  'categories_tags',
  'nutriscore_grade',
  'nova_group',
  'ecoscore_grade',
  'environmental_score_grade',
  'quantity',
  'serving_size',
  'nutriments',
  'ingredients_text_es',
  'ingredients_text',
  'ingredients_text_en',
  'allergens',
  'allergens_tags',
  'additives',
  'additives_tags',
].join(',');

const VALID_GRADES = new Set(['a', 'b', 'c', 'd', 'e']);

function cleanGrade(grade) {
  if (typeof grade !== 'string') return null;
  const normalized = grade.trim().toLowerCase();
  return VALID_GRADES.has(normalized) ? normalized : null;
}

function cleanBrands(rawBrands) {
  const rawItems = Array.isArray(rawBrands)
    ? rawBrands
    : typeof rawBrands === 'string'
      ? rawBrands.split(',')
      : [];

  const uniqueByKey = new Map();

  for (const entry of rawItems) {
    if (typeof entry !== 'string') continue;
    const parts = entry.split(',');
    for (const part of parts) {
      const cleaned = part
        .trim()
        .replace(/^[a-z]{2}:/i, '')
        .trim();
      if (!cleaned) continue;

      const key = cleaned.toLowerCase();
      const existing = uniqueByKey.get(key);
      if (!existing || (existing === existing.toLowerCase() && cleaned !== cleaned.toLowerCase())) {
        uniqueByKey.set(key, cleaned);
      }
    }
  }

  const values = Array.from(uniqueByKey.values());
  return values.length > 0 ? values.join(', ') : 'Marca desconocida';
}

const SUPPLEMENT_KEYWORDS = [
  'creatina',
  'creatine',
  'proteina',
  'proteína',
  'protein',
  'whey',
  'suplemento',
  'supplement',
  'aminoacidos',
  'aminoácidos',
  'bcaa',
  'glutamina',
  'glutamine',
  'colageno',
  'colágeno',
  'collagen',
  'multivitamin',
  'pre-workout',
  'omega-3',
  'omega 3',
  'magnesio',
  'magnesium',
];

const BEVERAGE_TAG_PATTERN =
  /(^|-)(beverages?|drinks?|sodas?|juices?|waters?|bebidas?|refrescos?|jugos?|zumos?|nectars?|soft-drinks?|energy-drinks?|iced-teas?|teas?|coffees?|milks?|plant-based-beverages?|carbonated-drinks?)$/;

const client = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
  },
});

function isNetworkFailure(error) {
  if (!error) return false;
  if (!error.response) return true; // offline, DNS, timeout, aborted
  if (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.code === 'ETIMEDOUT') {
    return true;
  }
  const status = error.response.status;
  return status >= 500 || status === 429;
}

function toNetworkError(error, context) {
  const err = new Error(`Network error in OpenFoodFacts (${context}): ${error.message || 'request failed'}`);
  err.isNetworkError = true;
  err.code = 'NETWORK_ERROR';
  err.cause = error;
  return err;
}

class OpenFoodFactsAPI {
  async getProductByBarcode(barcode) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    try {
      const response = await client.get(
        `${V2_BASE_URL}/product/${encodeURIComponent(cleanBarcode)}.json`,
        {
          params: { fields: PRODUCT_FIELDS },
        }
      );

      if (response.data && response.data.status === 1 && response.data.product) {
        return this.transformProduct(response.data.product, cleanBarcode);
      }

      return null;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      if (isNetworkFailure(error)) {
        throw toNetworkError(error, 'barcode');
      }
      return null;
    }
  }

  async _searchSearchalicious(cleanQuery) {
    const response = await client.get(SEARCHALICIOUS_URL, {
      timeout: SEARCHALICIOUS_TIMEOUT_MS,
      params: {
        q: cleanQuery,
        page_size: 20,
        langs: 'es',
        fields: SEARCHALICIOUS_FIELDS,
      },
    });

    const hits = response.data?.hits;
    if (!Array.isArray(hits)) return [];

    return hits
      .map((p) => this.transformProduct(p))
      .filter((p) => p !== null);
  }

  async _searchLegacyEndpoint(url, cleanQuery) {
    const response = await client.get(url, {
      timeout: FALLBACK_SEARCH_TIMEOUT_MS,
      params: {
        search_terms: cleanQuery,
        search_simple: 1,
        action: 'process',
        json: 1,
        page_size: 20,
        fields: PRODUCT_FIELDS,
      },
    });

    const products = response.data?.products;
    if (!Array.isArray(products)) return [];

    return products
      .map((p) => this.transformProduct(p))
      .filter((p) => p !== null);
  }

  async searchProducts(query) {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    const strategies = [
      () => this._searchSearchalicious(cleanQuery),
      () => this._searchLegacyEndpoint(CL_SEARCH_URL, cleanQuery),
      () => this._searchLegacyEndpoint(WORLD_SEARCH_URL, cleanQuery),
    ];

    let anyEndpointSucceeded = false;
    let lastNetworkError = null;

    for (const runSearch of strategies) {
      try {
        const results = await runSearch();
        anyEndpointSucceeded = true;
        if (results.length > 0) {
          return results;
        }
      } catch (error) {
        if (error?.response?.status === 404) {
          anyEndpointSucceeded = true;
          continue;
        }
        if (isNetworkFailure(error)) {
          lastNetworkError = error;
          continue;
        }
        // Non-network failure (e.g., 400/422): still allow fallback mirrors to answer
      }
    }

    if (!anyEndpointSucceeded && lastNetworkError) {
      throw toNetworkError(lastNetworkError, 'search');
    }

    return [];
  }

  detectCategory(product, productName) {
    const lowerName = (productName || '').toLowerCase();
    const rawTags =
      Array.isArray(product.categories_tags) && product.categories_tags.length > 0
        ? product.categories_tags
        : Array.isArray(product.categories)
          ? product.categories
          : [];
    const normalizedTags = rawTags.map((tag) =>
      String(tag || '')
        .toLowerCase()
        .replace(/^[a-z]{2,3}:/, '')
        .trim()
    );

    // 1. Supplements
    const isSupplementTag = normalizedTags.some(
      (tag) =>
        tag.includes('supplement') ||
        tag.includes('suplemento') ||
        tag.includes('protein-powder') ||
        tag.includes('dietary-supplement')
    );
    const isSupplementName = SUPPLEMENT_KEYWORDS.some((kw) => lowerName.includes(kw));
    if (isSupplementTag || isSupplementName) {
      return 'suplemento';
    }

    // 2. Beverages
    const isBeverageTag = normalizedTags.some(
      (tag) =>
        BEVERAGE_TAG_PATTERN.test(tag) ||
        tag.includes('beverage') ||
        tag.includes('drink') ||
        tag.includes('soda') ||
        tag.includes('juice') ||
        tag.includes('bebida') ||
        tag.includes('refresco') ||
        tag.includes('gaseosa') ||
        tag === 'waters' ||
        tag.endsWith('-waters') ||
        tag.endsWith('-water')
    );
    if (isBeverageTag) {
      return 'bebida';
    }

    return 'alimento';
  }

  parseNutriments(nutriments) {
    if (!nutriments || typeof nutriments !== 'object') return null;

    let calories = toNumberOrNull(nutriments['energy-kcal_100g']);
    if (calories === null) {
      calories = toNumberOrNull(nutriments['energy-kcal']);
    }
    if (calories === null) {
      const energyKj = toNumberOrNull(nutriments['energy-kj_100g']);
      if (energyKj !== null) {
        calories = Math.round(energyKj / 4.184);
      }
    }

    const sodium = toNumberOrNull(nutriments.sodium_100g);
    const salt = toNumberOrNull(nutriments.salt_100g);
    const sodiumMg = sodium !== null ? Math.round(sodium * 1000) : null;

    return normalizeNutritionalInfo({
      calories,
      proteins: toNumberOrNull(nutriments.proteins_100g),
      carbs: toNumberOrNull(nutriments.carbohydrates_100g),
      fats: toNumberOrNull(nutriments.fat_100g),
      saturatedFat: toNumberOrNull(nutriments['saturated-fat_100g']),
      sugar: toNumberOrNull(nutriments.sugars_100g),
      fiber: toNumberOrNull(nutriments.fiber_100g),
      sodium,
      sodiumMg,
      salt,
    });
  }

  transformProduct(product, fallbackBarcode = '') {
    if (!product || typeof product !== 'object') return null;

    const productName = String(product.product_name_es || product.product_name || '').trim();
    if (!productName) return null;

    const id = String(product.code || product.id || fallbackBarcode || '').trim();
    if (!id) return null;

    const category = this.detectCategory(product, productName);
    const rawIngredientsText =
      product.ingredients_text_es ||
      product.ingredients_text ||
      product.ingredients_text_en ||
      product.ingredients_text_with_allergens ||
      '';

    const rawAllergens =
      Array.isArray(product.allergens_tags) && product.allergens_tags.length > 0
        ? product.allergens_tags
        : product.allergens;
    const rawAdditives =
      Array.isArray(product.additives_tags) && product.additives_tags.length > 0
        ? product.additives_tags
        : product.additives;

    const normalized = normalizeProduct({
      id,
      barcode: id,
      name: productName,
      brand: cleanBrands(product.brands),
      image_url: product.image_url || product.image_small_url || null,
      category,
      quantity: product.quantity || null,
      nutriScore: cleanGrade(product.nutriscore_grade),
      novaGroup: product.nova_group ?? null,
      ecoScore: cleanGrade(product.ecoscore_grade) || cleanGrade(product.environmental_score_grade),
      allergens: parseAllergens(rawAllergens),
      additives: parseAdditives(rawAdditives),
      source: 'OpenFoodFacts',
      details: {
        servingSize: product.serving_size || null,
        nutritionalInfo: this.parseNutriments(product.nutriments),
        ingredients: parseIngredientsList(rawIngredientsText),
      },
    });

    if (!normalized) return null;

    normalized._searchScore =
      typeof product._score === 'number' && Number.isFinite(product._score)
        ? product._score
        : 0;

    return normalized;
  }
}

export default new OpenFoodFactsAPI();
