import AsyncStorage from '@react-native-async-storage/async-storage';
import OpenFoodFactsAPI from './api/OpenFoodFactsAPI';
import OpenBeautyFactsAPI from './api/OpenBeautyFactsAPI';
import DailyMedAPI from './api/DailyMedAPI';
import RateLimitService from './RateLimitService';
import AIService from './AIService';
import VerifiedService from './VerifiedService';
import TelemetryService from './TelemetryService';
import { normalizeProduct } from '../models/Product';

const CACHE_VERSION = 2;
const MAX_CACHE_PRODUCTS = 80;
const MAX_HISTORY_ITEMS = 50;
const MAX_FAVORITE_ITEMS = 100;
const MAX_RECENT_SEARCHES = 10;
const SEARCH_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_SEARCH_CACHE_ENTRIES = 60;

const EXPLICIT_NDC_REGEX = /^(?:\d{4}-\d{4}-\d{2}|\d{5}-\d{3}-\d{2}|\d{5}-\d{4}-\d{1,2})$/;

function isExplicitNdcFormat(barcode) {
  const raw = String(barcode || '').trim();
  if (!raw) return false;
  return EXPLICIT_NDC_REGEX.test(raw);
}

/**
 * Returns true ONLY when a barcode looks like a US pharmacy UPC-A/EAN-13 (GS1 prefix 3 / 03)
 * or an explicit hyphenated FDA NDC code. Non-US barcodes (such as Chilean 780... EAN-13
 * or European 333... codes) return false so DailyMedAPI / OpenFDA is never queried uselessly.
 *
 * @param {string|number} barcode
 * @returns {boolean}
 */
export function isLikelyUsPharmaBarcode(barcode) {
  if (barcode === null || barcode === undefined) return false;
  const raw = String(barcode).trim();
  if (!raw) return false;

  if (isExplicitNdcFormat(raw)) {
    return true;
  }

  if (!/^\d+$/.test(raw)) {
    return false;
  }

  // Standard US GS1 healthcare/drug UPC-A: 12 digits starting with '3'
  if (raw.length === 12 && raw.startsWith('3')) {
    return true;
  }

  // EAN-13 representation of a US drug UPC-A: 13 digits starting with '03'
  if (raw.length === 13 && raw.startsWith('03')) {
    return true;
  }

  return false;
}

function createNetworkError(message = 'Sin conexión a internet. Revisa tu red e inténtalo nuevamente.') {
  const err = new Error(message);
  err.code = 'NETWORK_ERROR';
  err.isNetworkError = true;
  return err;
}

function normalizeSearchText(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeSearchQuery(normalizedQuery) {
  if (!normalizedQuery) return [];
  const parts = normalizedQuery.split(' ').filter(Boolean);
  const meaningful = parts.filter((token) => token.length >= 2);
  return meaningful.length > 0 ? meaningful : parts;
}

function tokenMatchesText(text, token) {
  if (!text || !token) return false;
  if (token.length <= 2) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\s)${escaped}`).test(text);
  }
  return text.includes(token);
}

class ProductService {
  constructor() {
    this.CACHE_VERSION = CACHE_VERSION;
    this.MAX_CACHE_PRODUCTS = MAX_CACHE_PRODUCTS;
    this.UPDATE_THRESHOLD = 7 * 24 * 60 * 60 * 1000; // 7 días en milisegundos
    this.STORAGE_KEY = 'healthscan_products_storage';
    this.HISTORY_KEY = 'healthscan_history_list';
    this.FAVORITES_KEY = 'healthscan_favorites_list';
    this.RECENT_SEARCHES_KEY = 'healthscan_recent_searches';
    this.searchCache = new Map();
    this.remoteSearchCache = new Map();
  }

  _getTimedCache(cacheMap, key) {
    const entry = cacheMap.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > SEARCH_CACHE_TTL_MS) {
      cacheMap.delete(key);
      return null;
    }
    return entry.data;
  }

  _setTimedCache(cacheMap, key, data) {
    if (cacheMap.size >= MAX_SEARCH_CACHE_ENTRIES) {
      const oldestKey = cacheMap.keys().next().value;
      if (oldestKey !== undefined) {
        cacheMap.delete(oldestKey);
      }
    }
    cacheMap.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  clearSearchCache() {
    this.searchCache.clear();
    this.remoteSearchCache.clear();
  }

  // --- LOCAL PRODUCT CACHE (VERSIONED & BOUNDED LRU) ---

  async readProductCache() {
    try {
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (!stored) return {};
      const parsed = JSON.parse(stored);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  async writeProductCache(productsMap) {
    try {
      const entries = Object.entries(productsMap);
      if (entries.length > this.MAX_CACHE_PRODUCTS) {
        // Evict least-recently-accessed entries first (LRU)
        entries.sort((a, b) => {
          const timeA = a[1]?.lastAccessed || Date.parse(a[1]?.lastUpdated || '') || 0;
          const timeB = b[1]?.lastAccessed || Date.parse(b[1]?.lastUpdated || '') || 0;
          return timeB - timeA;
        });

        const bounded = {};
        for (let i = 0; i < this.MAX_CACHE_PRODUCTS; i++) {
          bounded[entries[i][0]] = entries[i][1];
        }
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(bounded));
        return;
      }

      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(productsMap));
    } catch (_e) {
      // Ignore storage quota errors gracefully
    }
  }

  _isPurgedVerifiedEntry(product) {
    if (!product || typeof product !== 'object') return false;
    const id = String(product.id || '').trim();
    const barcode = String(product.barcode || '').trim();
    const claimsVerified =
      id.startsWith('verified_') || product.source === 'SaludAppble Verified';
    if (!claimsVerified) return false;
    return !this.findVerifiedLocal(id) && !(barcode && this.findVerifiedLocal(barcode));
  }

  async getLocalProduct(barcode) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    const products = await this.readProductCache();
    const cached = products[cleanBarcode] || null;
    if (!cached || this._isPurgedVerifiedEntry(cached)) return null;

    // Touch LRU timestamp lazily
    cached.lastAccessed = Date.now();
    products[cleanBarcode] = cached;
    this.writeProductCache(products).catch(() => {});

    return cached;
  }

  async saveProduct(product) {
    if (!product || !product.id) return;
    const key = String(product.id).trim();
    if (!key) return;

    const now = Date.now();
    const productToSave = {
      ...product,
      id: key,
      cacheVersion: this.CACHE_VERSION,
      lastUpdated: new Date(now).toISOString(),
      lastAccessed: now,
    };

    const products = await this.readProductCache();
    products[key] = productToSave;
    await this.writeProductCache(products);
    this.searchCache.clear();
  }

  needsUpdate(product) {
    if (!product) return true;
    if (product.cacheVersion !== this.CACHE_VERSION) return true;
    if (!product.lastUpdated) return true;

    const lastUpdateMs = Date.parse(product.lastUpdated);
    if (!Number.isFinite(lastUpdateMs)) return true;

    return Date.now() - lastUpdateMs > this.UPDATE_THRESHOLD;
  }

  hasUsefulDetails(product) {
    if (!product || !product.details) return false;
    const hasIngredients = Array.isArray(product.details.ingredients) && product.details.ingredients.length > 0;
    const hasNutrition = Boolean(product.details.nutritionalInfo);
    const hasActives = Array.isArray(product.details.activeIngredients) && product.details.activeIngredients.length > 0;
    return hasIngredients || hasNutrition || hasActives;
  }

  findVerifiedLocal(barcode) {
    if (!barcode || !VerifiedService) return null;
    const key = String(barcode).trim();

    if (typeof VerifiedService.getVerifiedById === 'function') {
      const byId = VerifiedService.getVerifiedById(key);
      if (byId) return byId;
    }

    if (typeof VerifiedService.getAllVerified === 'function') {
      const all = VerifiedService.getAllVerified() || [];
      return all.find((item) => String(item.id) === key || String(item.barcode || '') === key) || null;
    }

    return null;
  }

  // --- EVALUATION & LOOKUP ---

  /**
   * Re-evaluates an existing or preloaded product (e.g. Verified product or profile update)
   * with the user's current Health Profile without making external network calls.
   */
  async evaluateWithProfile(product, userProfile = null) {
    if (!product) return null;

    const normalized = normalizeProduct(product) || product;
    const evaluated = {
      ...normalized,
      healthAssessment: await AIService.evaluateProduct(normalized, userProfile),
    };

    if (evaluated.id && evaluated.name) {
      await this.addToHistory(evaluated);
    }

    return evaluated;
  }

  _safeTrack(fn) {
    try {
      const result = fn();
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch (_err) {
      // Telemetry is strictly non-blocking and must never break product lookup
    }
  }

  _extractTelemetryProductFlags(product) {
    const hasIngredients =
      Array.isArray(product?.details?.ingredients) && product.details.ingredients.length > 0;
    const nut = product?.details?.nutritionalInfo;
    const hasNutrition = Boolean(
      nut &&
        typeof nut === 'object' &&
        Object.values(nut).some((val) => val !== null && val !== undefined)
    );
    return { hasIngredients, hasNutrition };
  }

  _getExternalApisForBarcode(cleanBarcode) {
    const isUsPharma = isLikelyUsPharmaBarcode(cleanBarcode);
    const isHyphenatedNdc = isExplicitNdcFormat(cleanBarcode);

    // DailyMed / OpenFDA only index US NDC/UPC pharmacy codes — skip them on Chilean (780...)
    // and other non-US barcodes so we never waste sequential network round-trips.
    return isHyphenatedNdc
      ? [{ name: 'DailyMed', api: DailyMedAPI }]
      : [
          { name: 'OpenFoodFacts', api: OpenFoodFactsAPI },
          { name: 'OpenBeautyFacts', api: OpenBeautyFactsAPI },
          ...(isUsPharma ? [{ name: 'DailyMed', api: DailyMedAPI }] : []),
        ];
  }

  async getProductByBarcode(barcode, userProfile = null) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    const startedAt = Date.now();

    // 1. Direct lookup for internal SaludAppble Verified IDs
    if (cleanBarcode.startsWith('verified_')) {
      const verifiedMatch = this.findVerifiedLocal(cleanBarcode);
      if (verifiedMatch) {
        const evaluated = await this.evaluateWithProfile(
          { ...verifiedMatch, source: verifiedMatch.source || 'SaludAppble Verified' },
          userProfile
        );
        const flags = this._extractTelemetryProductFlags(evaluated);
        this._safeTrack(() =>
          TelemetryService.trackScanHit({
            source: 'Verified',
            category: evaluated?.category,
            barcode: cleanBarcode,
            latencyMs: Date.now() - startedAt,
            hasIngredients: flags.hasIngredients,
            hasNutrition: flags.hasNutrition,
          })
        );
        return evaluated;
      }
      this._safeTrack(() =>
        TelemetryService.trackScanNotFound({
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
          apisChecked: ['Verified'],
        })
      );
      return null;
    }

    // 2. Check versioned local cache
    const localProduct = await this.getLocalProduct(cleanBarcode);
    const cacheIsFresh =
      localProduct &&
      !this.needsUpdate(localProduct) &&
      this.hasUsefulDetails(localProduct);

    if (cacheIsFresh) {
      const normalizedLocal = normalizeProduct(localProduct) || localProduct;
      const evaluatedLocal = {
        ...normalizedLocal,
        healthAssessment: await AIService.evaluateProduct(normalizedLocal, userProfile),
      };
      await this.addToHistory(evaluatedLocal);
      const flags = this._extractTelemetryProductFlags(evaluatedLocal);
      this._safeTrack(() =>
        TelemetryService.trackScanHit({
          source: 'Cache',
          category: evaluatedLocal?.category,
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
          hasIngredients: flags.hasIngredients,
          hasNutrition: flags.hasNutrition,
        })
      );
      return evaluatedLocal;
    }

    // 3. Query external APIs
    const apisChecked = this._getExternalApisForBarcode(cleanBarcode).map((entry) => entry.name);
    let apiProduct = null;
    let apiNetworkError = null;

    try {
      apiProduct = await this.searchExternalAPIs(cleanBarcode);
    } catch (err) {
      if (err && (err.code === 'NETWORK_ERROR' || err.isNetworkError)) {
        apiNetworkError = err;
      }
    }

    if (apiProduct) {
      const normalized = normalizeProduct(apiProduct) || apiProduct;
      normalized.healthAssessment = await AIService.evaluateProduct(normalized, userProfile);
      await this.saveProduct(normalized);
      await this.addToHistory(normalized);
      const flags = this._extractTelemetryProductFlags(normalized);
      this._safeTrack(() =>
        TelemetryService.trackScanHit({
          source: apiProduct.source || normalized.source,
          category: normalized?.category,
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
          hasIngredients: flags.hasIngredients,
          hasNutrition: flags.hasNutrition,
        })
      );
      return normalized;
    }

    // 4. Fallback to cached local record (even if stale) when offline or upstream missing
    if (localProduct) {
      const normalizedLocal = normalizeProduct(localProduct) || localProduct;
      const evaluatedLocal = {
        ...normalizedLocal,
        healthAssessment: await AIService.evaluateProduct(normalizedLocal, userProfile),
      };
      await this.addToHistory(evaluatedLocal);
      const flags = this._extractTelemetryProductFlags(evaluatedLocal);
      this._safeTrack(() =>
        TelemetryService.trackScanHit({
          source: 'Cache',
          category: evaluatedLocal?.category,
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
          hasIngredients: flags.hasIngredients,
          hasNutrition: flags.hasNutrition,
        })
      );
      return evaluatedLocal;
    }

    // 5. Fallback to curated SaludAppble Verified catalog by real barcode (works offline too)
    const verifiedByBarcode = this.findVerifiedLocal(cleanBarcode);
    if (verifiedByBarcode) {
      const evaluated = await this.evaluateWithProfile(
        { ...verifiedByBarcode, source: verifiedByBarcode.source || 'SaludAppble Verified' },
        userProfile
      );
      const flags = this._extractTelemetryProductFlags(evaluated);
      this._safeTrack(() =>
        TelemetryService.trackScanHit({
          source: 'Verified',
          category: evaluated?.category,
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
          hasIngredients: flags.hasIngredients,
          hasNutrition: flags.hasNutrition,
        })
      );
      return evaluated;
    }

    // 6. Distinguish network failure vs legitimate product-not-found
    if (apiNetworkError) {
      this._safeTrack(() =>
        TelemetryService.trackScanNetworkError({
          barcode: cleanBarcode,
          latencyMs: Date.now() - startedAt,
        })
      );
      throw apiNetworkError;
    }

    this._safeTrack(() =>
      TelemetryService.trackScanNotFound({
        barcode: cleanBarcode,
        latencyMs: Date.now() - startedAt,
        apisChecked,
      })
    );
    return null;
  }

  isLikelyUsPharmaBarcode(barcode) {
    return isLikelyUsPharmaBarcode(barcode);
  }

  async searchExternalAPIs(barcode) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    const apis = this._getExternalApisForBarcode(cleanBarcode);

    let networkErrorCount = 0;
    let successfulResponses = 0;

    return new Promise((resolve, reject) => {
      let pending = apis.length;
      let settled = false;

      if (pending === 0) {
        resolve(null);
        return;
      }

      const finishIfDone = () => {
        if (settled || pending > 0) return;
        settled = true;
        if (networkErrorCount > 0 && successfulResponses === 0) {
          reject(createNetworkError());
        } else {
          resolve(null);
        }
      };

      for (const { name, api } of apis) {
        (async () => {
          try {
            await RateLimitService.checkRateLimit(name);
            const product = await api.getProductByBarcode(cleanBarcode);
            successfulResponses++;
            if (product && !settled) {
              settled = true;
              resolve(product.source ? product : { ...product, source: name });
              return;
            }
          } catch (error) {
            if (
              error?.code === 'RATE_LIMIT_EXCEEDED' ||
              error?.message?.includes('Rate limit exceeded')
            ) {
              // Rate-limited source: allow remaining sources to resolve
            } else if (error?.isNetworkError || error?.code === 'NETWORK_ERROR') {
              networkErrorCount++;
            }
            // Unexpected non-network error on one source: allow other sources to answer
          } finally {
            pending--;
            finishIfDone();
          }
        })();
      }
    });
  }

  // --- NAME SEARCH (OFF + OBF + LOCAL CACHE + VERIFIED IN PARALLEL) ---

  matchesCategoryFilter(product, filter) {
    if (!filter || filter === 'all') return true;
    const cat = String(product?.category || '').toLowerCase();
    if (filter === 'alimento') return cat === 'alimento' || cat === 'bebida';
    if (filter === 'higiene') return cat === 'higiene' || cat === 'cosmetico';
    return cat === filter;
  }

  getVerifiedSearchMatches(query, filter) {
    if (!VerifiedService) return [];

    let matches = [];
    if (typeof VerifiedService.searchVerified === 'function') {
      matches = VerifiedService.searchVerified(query) || [];
    } else if (typeof VerifiedService.getAllVerified === 'function') {
      const q = normalizeSearchText(query);
      matches = (VerifiedService.getAllVerified() || []).filter((item) => {
        const haystack = normalizeSearchText(
          `${item.name || ''} ${item.brand || ''} ${(item.tags || []).join(' ')} ${item.subCategory || ''}`
        );
        return haystack.includes(q);
      });
    }

    return matches
      .filter((item) => this.matchesCategoryFilter(item, filter))
      .map((item) =>
        normalizeProduct({
          ...item,
          source: item.source || 'SaludAppble Verified',
        })
      )
      .filter(Boolean);
  }

  async getLocalSearchMatches(query, filter = 'all') {
    const cleanQuery = String(query || '').trim();
    const normQuery = normalizeSearchText(cleanQuery);
    if (!normQuery) return [];

    const queryTokens = tokenizeSearchQuery(normQuery);
    const isBarcodeQuery = cleanQuery.length >= 4 && /^\d+$/.test(cleanQuery);

    const cachedMap = await this.readProductCache();
    const entries = Object.values(cachedMap);
    if (entries.length === 0) return [];

    const matches = [];
    for (const rawProduct of entries) {
      if (!rawProduct || typeof rawProduct !== 'object') continue;
      if (this._isPurgedVerifiedEntry(rawProduct)) continue;
      if (!this.matchesCategoryFilter(rawProduct, filter)) continue;

      const barcodeStr = String(rawProduct.barcode || rawProduct.id || '').trim();
      const haystack = normalizeSearchText(
        `${rawProduct.name || ''} ${rawProduct.brand && rawProduct.brand !== 'Marca desconocida' ? rawProduct.brand : ''} ${rawProduct.subCategory || ''} ${(rawProduct.tags || []).join(' ')}`
      );

      const barcodeHit = isBarcodeQuery && barcodeStr.includes(cleanQuery);
      const textHit =
        queryTokens.length === 0
          ? haystack.includes(normQuery)
          : queryTokens.every((token) => tokenMatchesText(haystack, token));

      if (!barcodeHit && !textHit) continue;

      const normalized = normalizeProduct(rawProduct);
      if (normalized) {
        matches.push(normalized);
      }
    }

    return matches;
  }

  _isZeroOverlapObfNoise(product, normQuery, queryTokens) {
    if (!product || product.source !== 'OpenBeautyFacts') return false;
    if (queryTokens.length === 0) return false;

    const barcodeStr = String(product.barcode || product.id || '').trim();
    if (normQuery && /^\d{4,}$/.test(normQuery) && barcodeStr.includes(normQuery)) {
      return false;
    }

    const nameAndBrand = normalizeSearchText(
      `${product.name || ''} ${product.brand && product.brand !== 'Marca desconocida' ? product.brand : ''}`
    );
    if (queryTokens.some((token) => tokenMatchesText(nameAndBrand, token))) {
      return false;
    }

    const tagText = normalizeSearchText(
      `${product.subCategory || ''} ${product._searchTags || ''} ${(product.tags || []).join(' ')}`
    );
    if (queryTokens.some((token) => tokenMatchesText(tagText, token))) {
      return false;
    }

    return true;
  }

  _scoreSearchResult(product, normQuery, queryTokens) {
    const normName = normalizeSearchText(product?.name || '');
    const normBrand = normalizeSearchText(
      product?.brand && product.brand !== 'Marca desconocida' ? product.brand : ''
    );
    const combined = `${normName} ${normBrand}`.trim();

    let score = 0;

    // 1. Exact name match (+100) or prefix match (+60)
    if (normQuery && normName === normQuery) {
      score += 100;
    } else if (normQuery && normName.startsWith(normQuery)) {
      score += 60;
    }

    // 2. Token matches in name + brand (+15 per token, +45 bonus when all tokens match)
    let matchedTokens = 0;
    for (const token of queryTokens) {
      if (tokenMatchesText(combined, token)) {
        matchedTokens++;
      }
    }

    if (queryTokens.length > 0) {
      score += matchedTokens * 15;
      if (matchedTokens === queryTokens.length) {
        score += 45;
      }
    }

    // 3. Verified boost (+20)
    const isVerified =
      String(product?.id || '').startsWith('verified_') ||
      product?.source === 'SaludAppble Verified';
    if (isVerified) {
      score += 20;
    }

    // 4. Photo present (+6)
    if (product?.image_url) {
      score += 6;
    }

    // 5. OFF _searchScore (capped +15)
    const rawSearchScore =
      typeof product?._searchScore === 'number' && Number.isFinite(product._searchScore)
        ? product._searchScore
        : 0;
    if (rawSearchScore > 0) {
      score += Math.min(15, rawSearchScore);
    }

    return { score, matchedTokens, isVerified };
  }

  async _fetchRemoteSource(sourceName, api, cleanQuery, normQuery) {
    const cacheKey = `${sourceName}::${normQuery || cleanQuery.toLowerCase()}`;
    const cached = this._getTimedCache(this.remoteSearchCache, cacheKey);
    if (cached !== null) {
      return cached;
    }

    await RateLimitService.checkRateLimit(sourceName);
    const results = await api.searchProducts(cleanQuery);
    const safeList = Array.isArray(results) ? results : [];
    this._setTimedCache(this.remoteSearchCache, cacheKey, safeList);
    return safeList;
  }

  async searchByName(query, categoryFilter = 'all') {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    const filter = String(categoryFilter || 'all').trim().toLowerCase();
    const normQuery = normalizeSearchText(cleanQuery);
    const queryTokens = tokenizeSearchQuery(normQuery);

    const searchCacheKey = `${filter}::${normQuery || cleanQuery.toLowerCase()}`;
    const cachedSearch = this._getTimedCache(this.searchCache, searchCacheKey);
    if (cachedSearch !== null) {
      this._safeTrack(() =>
        TelemetryService.trackSearch({
          category: filter,
          resultCount: cachedSearch.length,
        })
      );
      return cachedSearch.slice();
    }

    const shouldQueryOFF =
      filter === 'all' || filter === 'alimento' || filter === 'bebida' || filter === 'suplemento';
    const shouldQueryOBF =
      filter === 'all' || filter === 'higiene' || filter === 'cosmetico';

    const verifiedMatches = this.getVerifiedSearchMatches(cleanQuery, filter);
    const localPromise = this.getLocalSearchMatches(cleanQuery, filter);

    const remoteTasks = [];

    if (shouldQueryOFF) {
      remoteTasks.push({
        source: 'OpenFoodFacts',
        promise: this._fetchRemoteSource('OpenFoodFacts', OpenFoodFactsAPI, cleanQuery, normQuery),
      });
    }

    if (shouldQueryOBF) {
      remoteTasks.push({
        source: 'OpenBeautyFacts',
        promise: this._fetchRemoteSource('OpenBeautyFacts', OpenBeautyFactsAPI, cleanQuery, normQuery),
      });
    }

    const [localMatches, settledRemote] = await Promise.all([
      localPromise,
      Promise.allSettled(remoteTasks.map((t) => t.promise)),
    ]);

    let offResults = [];
    let obfResults = [];
    let offNetworkError = false;
    let obfNetworkError = false;
    let remoteNetworkErrors = 0;

    settledRemote.forEach((outcome, index) => {
      const source = remoteTasks[index].source;
      if (outcome.status === 'fulfilled' && Array.isArray(outcome.value)) {
        if (source === 'OpenFoodFacts') {
          offResults = outcome.value;
        } else if (source === 'OpenBeautyFacts') {
          obfResults = outcome.value;
        }
      } else if (outcome.status === 'rejected') {
        const err = outcome.reason;
        if (err?.isNetworkError || err?.code === 'NETWORK_ERROR') {
          remoteNetworkErrors++;
          if (source === 'OpenFoodFacts') offNetworkError = true;
          if (source === 'OpenBeautyFacts') obfNetworkError = true;
        }
      }
    });

    // Drop completely zero-overlap OBF noise consistently (preserving the 'all' superset invariant)
    const cleanedObf = obfResults.filter(
      (item) => !this._isZeroOverlapObfNoise(item, normQuery, queryTokens)
    );

    const combinedRemote = [...offResults, ...cleanedObf];

    // Apply category filter to remote hits (for 'suplemento', prefer strict matches if available)
    let filteredRemote = combinedRemote;
    if (filter === 'alimento' || filter === 'bebida' || filter === 'higiene' || filter === 'cosmetico') {
      filteredRemote = combinedRemote.filter((p) => this.matchesCategoryFilter(p, filter));
    } else if (filter === 'suplemento') {
      const strictSupplements = combinedRemote.filter((p) => p.category === 'suplemento');
      filteredRemote = strictSupplements.length > 0 ? strictSupplements : combinedRemote;
    }

    // Deduplicate across Verified, Local cache, and Remote by id and barcode
    const deduped = [];
    const indexByKey = new Map();

    const addUnique = (product) => {
      if (!product || !product.id) return;
      const idKey = String(product.id).trim();
      const barcodeKey = product.barcode ? String(product.barcode).trim() : idKey;

      const existingIdx = indexByKey.has(idKey)
        ? indexByKey.get(idKey)
        : indexByKey.has(barcodeKey)
          ? indexByKey.get(barcodeKey)
          : -1;

      if (existingIdx !== -1) {
        const existing = deduped[existingIdx];
        // Preserve highest _searchScore and fallback image if missing on cached/local entry
        const existingScore = typeof existing._searchScore === 'number' ? existing._searchScore : 0;
        const incomingScore = typeof product._searchScore === 'number' ? product._searchScore : 0;
        if (incomingScore > existingScore || (!existing.image_url && product.image_url)) {
          deduped[existingIdx] = {
            ...existing,
            image_url: existing.image_url || product.image_url || null,
            _searchScore: Math.max(existingScore, incomingScore),
          };
        }
        return;
      }

      const nextIdx = deduped.length;
      deduped.push(product);
      indexByKey.set(idKey, nextIdx);
      indexByKey.set(barcodeKey, nextIdx);
    };

    verifiedMatches.forEach(addUnique);
    localMatches.forEach(addUnique);
    filteredRemote.forEach(addUnique);

    // Surface NETWORK_ERROR cleanly when no results were found and at least one remote source failed
    // (including 'all' when OFF threw NETWORK_ERROR while OBF returned [])
    if (deduped.length === 0 && remoteTasks.length > 0 && (remoteNetworkErrors > 0 || offNetworkError || obfNetworkError)) {
      throw createNetworkError();
    }

    // Smart relevance sorting
    const scored = deduped.map((product) => {
      const meta = this._scoreSearchResult(product, normQuery, queryTokens);
      return { product, ...meta };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      const brandA = a.product.brand && a.product.brand !== 'Marca desconocida' ? 1 : 0;
      const brandB = b.product.brand && b.product.brand !== 'Marca desconocida' ? 1 : 0;
      if (brandB !== brandA) return brandB - brandA;
      const detailsA = this.hasUsefulDetails(a.product) ? 1 : 0;
      const detailsB = this.hasUsefulDetails(b.product) ? 1 : 0;
      if (detailsB !== detailsA) return detailsB - detailsA;
      const photoA = a.product.image_url ? 1 : 0;
      const photoB = b.product.image_url ? 1 : 0;
      if (photoB !== photoA) return photoB - photoA;
      return String(a.product.name || '').length - String(b.product.name || '').length;
    });

    const ranked = scored.map((entry) => entry.product);

    // Cache only clean (non-errored) search results so retries recover automatically after transient failures
    if (remoteNetworkErrors === 0) {
      this._setTimedCache(this.searchCache, searchCacheKey, ranked);
    }

    this._safeTrack(() =>
      TelemetryService.trackSearch({
        category: filter,
        resultCount: ranked.length,
      })
    );

    return ranked.slice();
  }

  // --- SUMMARY BUILDER FOR HISTORY & FAVORITES ---

  buildCollectionItem(product) {
    const id = String(product.id || product.barcode || '').trim();
    const barcode = product.barcode ? String(product.barcode).trim() : id;
    const score =
      typeof product.healthAssessment?.score === 'number'
        ? product.healthAssessment.score
        : typeof product.score === 'number'
          ? product.score
          : null;

    return {
      id,
      barcode,
      name: String(product.name || '').trim(),
      brand: String(product.brand || '').trim() || 'Marca desconocida',
      image_url: product.image_url || null,
      category: product.category || 'general',
      status: product.healthAssessment?.status || product.status || 'unknown',
      score,
      timestamp: new Date().toISOString(),
    };
  }

  // --- HISTORY MANAGEMENT ---

  async addToHistory(product) {
    if (!product || !product.id || !product.name || String(product.name).trim() === '') {
      return;
    }
    try {
      const historyItem = this.buildCollectionItem(product);
      const history = await this.getHistory();

      const filtered = history.filter(
        (item) => String(item.id) !== historyItem.id && String(item.barcode || '') !== historyItem.id
      );

      filtered.unshift(historyItem);
      const bounded = filtered.slice(0, MAX_HISTORY_ITEMS);

      await AsyncStorage.setItem(this.HISTORY_KEY, JSON.stringify(bounded));
    } catch (_e) {
      // Non-fatal history write failure
    }
  }

  async getHistory() {
    try {
      const stored = await AsyncStorage.getItem(this.HISTORY_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  async removeFromHistory(barcode) {
    const target = String(barcode || '').trim();
    if (!target) return this.getHistory();

    try {
      const history = await this.getHistory();
      const updated = history.filter(
        (item) => String(item.id) !== target && String(item.barcode || '') !== target
      );
      await AsyncStorage.setItem(this.HISTORY_KEY, JSON.stringify(updated));
      return updated;
    } catch (_e) {
      return [];
    }
  }

  async clearHistory() {
    try {
      await AsyncStorage.removeItem(this.HISTORY_KEY);
    } catch (_e) {
      // ignore
    }
  }

  // --- FAVORITES MANAGEMENT ---

  async getFavorites() {
    try {
      const stored = await AsyncStorage.getItem(this.FAVORITES_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  async isFavorite(barcode) {
    const target = String(barcode || '').trim();
    if (!target) return false;

    const favorites = await this.getFavorites();
    return favorites.some(
      (item) => String(item.id) === target || String(item.barcode || '') === target
    );
  }

  /**
   * Toggles a product in the user's Favorites list.
   * Returns `true` if now favorited, `false` if removed.
   */
  async toggleFavorite(product) {
    if (!product) return false;

    const targetId =
      typeof product === 'string'
        ? product.trim()
        : String(product.id || product.barcode || '').trim();

    if (!targetId) return false;

    try {
      const favorites = await this.getFavorites();
      const existingIndex = favorites.findIndex(
        (item) => String(item.id) === targetId || String(item.barcode || '') === targetId
      );

      if (existingIndex !== -1) {
        favorites.splice(existingIndex, 1);
        await AsyncStorage.setItem(this.FAVORITES_KEY, JSON.stringify(favorites));
        return false;
      }

      if (typeof product === 'string' || !product.name) {
        return false;
      }

      const favoriteItem = this.buildCollectionItem(product);
      favorites.unshift(favoriteItem);
      const bounded = favorites.slice(0, MAX_FAVORITE_ITEMS);

      await AsyncStorage.setItem(this.FAVORITES_KEY, JSON.stringify(bounded));
      return true;
    } catch (_e) {
      return false;
    }
  }

  // --- RECENT SEARCHES MANAGEMENT ---

  async getRecentSearches() {
    try {
      const stored = await AsyncStorage.getItem(this.RECENT_SEARCHES_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed.filter((q) => typeof q === 'string' && q.trim()) : [];
    } catch (_e) {
      return [];
    }
  }

  async addRecentSearch(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) return this.getRecentSearches();

    try {
      const existing = await this.getRecentSearches();
      const lower = clean.toLowerCase();
      const deduped = existing.filter((item) => item.toLowerCase() !== lower);
      deduped.unshift(clean);
      const bounded = deduped.slice(0, MAX_RECENT_SEARCHES);
      await AsyncStorage.setItem(this.RECENT_SEARCHES_KEY, JSON.stringify(bounded));
      return bounded;
    } catch (_e) {
      return [];
    }
  }

  async clearRecentSearches() {
    try {
      await AsyncStorage.removeItem(this.RECENT_SEARCHES_KEY);
    } catch (_e) {
      // ignore
    }
  }

  async updateOutdatedProducts() {
    // Cache entries refresh transparently on access via CACHE_VERSION and UPDATE_THRESHOLD
  }
}

export default new ProductService();
