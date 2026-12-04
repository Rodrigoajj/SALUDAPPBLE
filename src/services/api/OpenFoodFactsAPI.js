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
const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl';
const REQUEST_TIMEOUT_MS = 10000;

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

  async searchProducts(query) {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    try {
      const response = await client.get(SEARCH_URL, {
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
    } catch (error) {
      if (error.response?.status === 404) {
        return [];
      }
      if (isNetworkFailure(error)) {
        throw toNetworkError(error, 'search');
      }
      return [];
    }
  }

  detectCategory(product, productName) {
    const lowerName = (productName || '').toLowerCase();
    const rawTags = Array.isArray(product.categories_tags) ? product.categories_tags : [];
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

    return normalizeProduct({
      id,
      barcode: id,
      name: productName,
      brand: String(product.brands || '').trim() || 'Marca desconocida',
      image_url: product.image_url || product.image_small_url || null,
      category,
      quantity: product.quantity || null,
      nutriScore: product.nutriscore_grade || null,
      novaGroup: product.nova_group ?? null,
      ecoScore: product.ecoscore_grade || null,
      allergens: parseAllergens(product.allergens_tags),
      additives: parseAdditives(product.additives_tags),
      source: 'OpenFoodFacts',
      details: {
        servingSize: product.serving_size || null,
        nutritionalInfo: this.parseNutriments(product.nutriments),
        ingredients: parseIngredientsList(rawIngredientsText),
      },
    });
  }
}

export default new OpenFoodFactsAPI();
