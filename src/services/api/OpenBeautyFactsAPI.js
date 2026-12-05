import axios from 'axios';
import {
  USER_AGENT,
  normalizeProduct,
  parseIngredientsList,
  parseAllergens,
} from '../../models/Product';

const V2_BASE_URL = 'https://world.openbeautyfacts.org/api/v2';
const SEARCH_URL = 'https://world.openbeautyfacts.org/cgi/search.pl';
const V2_SEARCH_URL = 'https://world.openbeautyfacts.org/api/v2/search';
const REQUEST_TIMEOUT_MS = 8000;
const SEARCH_BUDGET_MS = 8000;
const PRIMARY_SEARCH_TIMEOUT_MS = 5500;

const PRODUCT_FIELDS = [
  'code',
  'product_name',
  'product_name_es',
  'brands',
  'image_url',
  'image_small_url',
  'categories_tags',
  'ingredients_text_es',
  'ingredients_text',
  'ingredients_text_en',
  'ingredients_text_with_allergens',
  'ingredients_analysis',
  'allergens_tags',
  'quantity',
  'serving_size',
].join(',');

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

function toTagSlug(query) {
  return String(query || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const COSMETIC_KEYWORDS = [
  'makeup',
  'make-up',
  'maquillaje',
  'lipstick',
  'labial',
  'mascara',
  'rimel',
  'rímel',
  'eyeliner',
  'delineador',
  'foundation',
  'base de maquillaje',
  'blush',
  'rubor',
  'eyeshadow',
  'sombra',
  'concealer',
  'corrector',
  'perfume',
  'parfum',
  'fragrance',
  'eau de toilette',
  'eau de parfum',
  'colonia',
  'nail polish',
  'nail-polish',
  'esmalte',
  'serum',
  'sérum',
  'cosmetic',
  'cosmetico',
  'cosmético',
  'lip gloss',
  'lip-gloss',
  'highlighter',
  'bronzer',
  'primer',
];

const KNOWN_COSMETIC_ACTIVES = [
  { pattern: /\bniacinamide\b|\bniacinamida\b/i, name: 'Niacinamida', purpose: 'Control de sebo y barrera cutánea' },
  { pattern: /\bhyaluronic\s+acid\b|\bsodium\s+hyaluronate\b|\bácido\s+hialurónico\b/i, name: 'Ácido Hialurónico', purpose: 'Hidratación profunda' },
  { pattern: /\bretinol\b|\bretinal\b|\bretinyl\b/i, name: 'Retinol / Retinoide', purpose: 'Renovación celular antiedad' },
  { pattern: /\bsalicylic\s+acid\b|\bácido\s+salicílico\b/i, name: 'Ácido Salicílico (BHA)', purpose: 'Exfoliante y control de poros' },
  { pattern: /\bglycolic\s+acid\b|\bácido\s+glicólico\b/i, name: 'Ácido Glicólico (AHA)', purpose: 'Exfoliación química superficial' },
  { pattern: /\blactic\s+acid\b|\bácido\s+láctico\b/i, name: 'Ácido Láctico (AHA)', purpose: 'Exfoliación suave e hidratación' },
  { pattern: /\bazelaic\s+acid\b|\bácido\s+azelaico\b/i, name: 'Ácido Azelaico', purpose: 'Calmante y unificador de tono' },
  { pattern: /\bascorbic\s+acid\b|\bascorbyl\b|\bvitamina?\s*c\b/i, name: 'Vitamina C', purpose: 'Antioxidante e iluminador' },
  { pattern: /\bceramide\b|\bceramida/i, name: 'Ceramidas', purpose: 'Reparación de barrera lipídica' },
  { pattern: /\bpanthenol\b|\bpantenol\b/i, name: 'Pantenol (Vitamina B5)', purpose: 'Calmante y reparador' },
  { pattern: /\bzinc\s+oxide\b|\bóxido\s+de\s+zinc\b/i, name: 'Óxido de Zinc', purpose: 'Filtro UV mineral y calmante' },
  { pattern: /\btitanium\s+dioxide\b|\bdióxido\s+de\s+titanio\b/i, name: 'Dióxido de Titanio', purpose: 'Filtro UV mineral / pigmento' },
  { pattern: /\bcentella\s+asiatica\b|\bmadecassoside\b/i, name: 'Centella Asiática', purpose: 'Calmante y regenerador' },
  { pattern: /\btocopherol\b|\btocoferol\b/i, name: 'Tocoferol (Vitamina E)', purpose: 'Antioxidante protector' },
  { pattern: /\burea\b/i, name: 'Urea', purpose: 'Humectante y queratolítico suave' },
  { pattern: /\bsodium\s+fluoride\b|\bfluoruro\s+de\s+sodio\b/i, name: 'Fluoruro de Sodio', purpose: 'Remineralización dental anticaries' },
  { pattern: /\bbenzoyl\s+peroxide\b|\bperóxido\s+de\s+benzoilo\b/i, name: 'Peróxido de Benzoilo', purpose: 'Tratamiento antiacné' },
];

const client = axios.create({
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
  },
});

function isNetworkFailure(error) {
  if (!error) return false;
  if (!error.response) return true;
  if (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.code === 'ETIMEDOUT') {
    return true;
  }
  const status = error.response.status;
  return status >= 500 || status === 429;
}

function toNetworkError(error, context) {
  const err = new Error(`Network error in OpenBeautyFacts (${context}): ${error.message || 'request failed'}`);
  err.isNetworkError = true;
  err.code = 'NETWORK_ERROR';
  err.cause = error;
  return err;
}

class OpenBeautyFactsAPI {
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

  async _requestWithDeadline(url, params, timeoutMs) {
    const safeTimeout = Math.max(500, Math.min(timeoutMs, SEARCH_BUDGET_MS));
    let controller = null;
    let timer = null;

    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), safeTimeout);
    }

    try {
      const response = await client.get(url, {
        params,
        timeout: safeTimeout,
        ...(controller ? { signal: controller.signal } : {}),
      });
      return response;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async searchProducts(query) {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    const deadline = Date.now() + SEARCH_BUDGET_MS;
    let anyEndpointSucceeded = false;
    let lastNetworkError = null;

    // 1. Primary: OBF CGI full-text search (bounded so total time never exceeds 8s)
    try {
      const primaryTimeout = Math.min(PRIMARY_SEARCH_TIMEOUT_MS, Math.max(1000, deadline - Date.now()));
      const response = await this._requestWithDeadline(
        SEARCH_URL,
        {
          search_terms: cleanQuery,
          search_simple: 1,
          action: 'process',
          json: 1,
          page_size: 15,
          fields: PRODUCT_FIELDS,
        },
        primaryTimeout
      );

      anyEndpointSucceeded = true;
      const products = response.data?.products;
      if (Array.isArray(products)) {
        const transformed = products
          .map((p) => this.transformProduct(p))
          .filter((p) => p !== null);
        if (transformed.length > 0) {
          return transformed;
        }
      }
    } catch (error) {
      if (error?.response?.status === 404) {
        anyEndpointSucceeded = true;
      } else if (isNetworkFailure(error) || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
        lastNetworkError = error;
      }
    }

    // 2. Fallback: OBF v2 search by normalized brand tag if budget remains (never > 8s total)
    const remainingMs = deadline - Date.now();
    const slug = toTagSlug(cleanQuery);
    if (slug && remainingMs >= 1000) {
      try {
        const response = await this._requestWithDeadline(
          V2_SEARCH_URL,
          {
            brands_tags: slug,
            page_size: 15,
            fields: PRODUCT_FIELDS,
          },
          remainingMs
        );

        anyEndpointSucceeded = true;
        const products = response.data?.products;
        if (Array.isArray(products)) {
          const transformed = products
            .map((p) => this.transformProduct(p))
            .filter((p) => p !== null);
          if (transformed.length > 0) {
            return transformed;
          }
        }
      } catch (error) {
        if (error?.response?.status === 404) {
          anyEndpointSucceeded = true;
        } else if (isNetworkFailure(error) || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
          lastNetworkError = error;
        }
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
    const normalizedTags = rawTags
      .map((tag) => String(tag || '').toLowerCase().replace(/^[a-z]{2,3}:/, ''))
      .join(' ');

    const combined = `${lowerName} ${normalizedTags}`;
    const isCosmetic = COSMETIC_KEYWORDS.some((kw) => combined.includes(kw));
    return isCosmetic ? 'cosmetico' : 'higiene';
  }

  parseActiveIngredients(product, ingredientsList = []) {
    const activeIngredients = [];
    const seen = new Set();

    // 1. Extract flagged entries from OBF ingredients_analysis if available
    if (product?.ingredients_analysis && typeof product.ingredients_analysis === 'object') {
      Object.entries(product.ingredients_analysis).forEach(([key, value]) => {
        if (value === 'en:yes' || value === true) {
          const cleanName = key.replace(/^[a-z]{2,3}:/i, '').replace(/[-_]+/g, ' ').trim();
          if (cleanName && !seen.has(cleanName.toLowerCase())) {
            seen.add(cleanName.toLowerCase());
            activeIngredients.push({
              name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
              concentration: 'No especificada',
              purpose: 'Componente destacado en fórmula',
            });
          }
        }
      });
    }

    // 2. Identify well-known dermatological/cosmetic actives inside the INCI list
    if (Array.isArray(ingredientsList) && ingredientsList.length > 0) {
      const joined = ingredientsList.join(', ');
      for (const active of KNOWN_COSMETIC_ACTIVES) {
        if (active.pattern.test(joined) && !seen.has(active.name.toLowerCase())) {
          seen.add(active.name.toLowerCase());
          activeIngredients.push({
            name: active.name,
            concentration: 'No especificada',
            purpose: active.purpose,
          });
        }
      }
    }

    return activeIngredients;
  }

  transformProduct(product, fallbackBarcode = '') {
    if (!product || typeof product !== 'object') return null;

    const productName = String(product.product_name_es || product.product_name || '').trim();
    if (!productName) return null;

    const id = String(product.code || product.id || fallbackBarcode || '').trim();
    if (!id) return null;

    const rawIngredientsText =
      product.ingredients_text_es ||
      product.ingredients_text ||
      product.ingredients_text_en ||
      product.ingredients_text_with_allergens ||
      product.ingredients_text_debug ||
      '';

    const ingredients = parseIngredientsList(rawIngredientsText);
    const activeIngredients = this.parseActiveIngredients(product, ingredients);

    const rawTags =
      Array.isArray(product.categories_tags) && product.categories_tags.length > 0
        ? product.categories_tags
        : Array.isArray(product.categories)
          ? product.categories
          : [];
    const searchTagsText = rawTags
      .map((tag) => String(tag || '').replace(/^[a-z]{2,3}:/i, '').replace(/[-_]+/g, ' ').trim())
      .filter(Boolean)
      .join(' ');

    const normalized = normalizeProduct({
      id,
      barcode: id,
      name: productName,
      brand: cleanBrands(product.brands),
      image_url: product.image_url || product.image_small_url || null,
      category: this.detectCategory(product, productName),
      quantity: product.quantity || null,
      allergens: parseAllergens(product.allergens_tags || product.allergens),
      source: 'OpenBeautyFacts',
      details: {
        servingSize: product.serving_size || null,
        ingredients,
        activeIngredients,
      },
    });

    if (!normalized) return null;

    normalized._searchScore =
      typeof product._score === 'number' && Number.isFinite(product._score)
        ? product._score
        : 0;
    if (searchTagsText) {
      normalized._searchTags = searchTagsText;
    }

    return normalized;
  }
}

export default new OpenBeautyFactsAPI();
