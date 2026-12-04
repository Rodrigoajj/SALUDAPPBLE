import AsyncStorage from '@react-native-async-storage/async-storage';
import OpenFoodFactsAPI from './api/OpenFoodFactsAPI';
import OpenBeautyFactsAPI from './api/OpenBeautyFactsAPI';
import DailyMedAPI from './api/DailyMedAPI';
import RateLimitService from './RateLimitService';
import AIService from './AIService';
import VerifiedService from './VerifiedService';
import { normalizeProduct } from '../models/Product';

const CACHE_VERSION = 2;
const MAX_CACHE_PRODUCTS = 80;
const MAX_HISTORY_ITEMS = 50;
const MAX_FAVORITE_ITEMS = 100;
const MAX_RECENT_SEARCHES = 10;

function createNetworkError(message = 'Sin conexión a internet. Revisa tu red e inténtalo nuevamente.') {
  const err = new Error(message);
  err.code = 'NETWORK_ERROR';
  err.isNetworkError = true;
  return err;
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

  async getLocalProduct(barcode) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    const products = await this.readProductCache();
    const cached = products[cleanBarcode] || null;
    if (!cached) return null;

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

  async getProductByBarcode(barcode, userProfile = null) {
    const cleanBarcode = String(barcode || '').trim();
    if (!cleanBarcode) return null;

    // 1. Direct lookup for internal SaludAppble Verified IDs
    if (cleanBarcode.startsWith('verified_')) {
      const verifiedMatch = this.findVerifiedLocal(cleanBarcode);
      if (verifiedMatch) {
        return this.evaluateWithProfile(
          { ...verifiedMatch, source: verifiedMatch.source || 'SaludAppble Verified' },
          userProfile
        );
      }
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
      return evaluatedLocal;
    }

    // 3. Query external APIs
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
      return evaluatedLocal;
    }

    // 5. Fallback to curated SaludAppble Verified catalog by real barcode (works offline too)
    const verifiedByBarcode = this.findVerifiedLocal(cleanBarcode);
    if (verifiedByBarcode) {
      return this.evaluateWithProfile(
        { ...verifiedByBarcode, source: verifiedByBarcode.source || 'SaludAppble Verified' },
        userProfile
      );
    }

    // 6. Distinguish network failure vs legitimate product-not-found
    if (apiNetworkError) {
      throw apiNetworkError;
    }

    return null;
  }

  async searchExternalAPIs(barcode) {
    const apis = [
      { name: 'OpenFoodFacts', api: OpenFoodFactsAPI },
      { name: 'OpenBeautyFacts', api: OpenBeautyFactsAPI },
      { name: 'DailyMed', api: DailyMedAPI },
    ];

    let networkErrorCount = 0;
    let successfulResponses = 0;

    for (const { name, api } of apis) {
      try {
        await RateLimitService.checkRateLimit(name);
        const product = await api.getProductByBarcode(barcode);
        successfulResponses++;
        if (product) return product;
      } catch (error) {
        if (error?.code === 'RATE_LIMIT_EXCEEDED' || error?.message?.includes('Rate limit exceeded')) {
          continue;
        }
        if (error?.isNetworkError || error?.code === 'NETWORK_ERROR') {
          networkErrorCount++;
          continue;
        }
        // Unexpected non-network error on one source: continue trying the others
      }
    }

    if (networkErrorCount > 0 && successfulResponses === 0) {
      throw createNetworkError();
    }

    return null;
  }

  // --- NAME SEARCH (OFF + OBF + VERIFIED IN PARALLEL) ---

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
      const q = query.toLowerCase();
      matches = (VerifiedService.getAllVerified() || []).filter((item) => {
        const haystack = `${item.name || ''} ${item.brand || ''} ${(item.tags || []).join(' ')} ${item.subCategory || ''}`.toLowerCase();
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

  async searchByName(query, categoryFilter = 'all') {
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) return [];

    const filter = String(categoryFilter || 'all').trim().toLowerCase();
    const shouldQueryOFF =
      filter === 'all' || filter === 'alimento' || filter === 'bebida' || filter === 'suplemento';
    const shouldQueryOBF =
      filter === 'all' || filter === 'higiene' || filter === 'cosmetico';

    const verifiedMatches = this.getVerifiedSearchMatches(cleanQuery, filter);

    const tasks = [];

    if (shouldQueryOFF) {
      tasks.push(
        (async () => {
          await RateLimitService.checkRateLimit('OpenFoodFacts');
          return OpenFoodFactsAPI.searchProducts(cleanQuery);
        })()
      );
    }

    if (shouldQueryOBF) {
      tasks.push(
        (async () => {
          await RateLimitService.checkRateLimit('OpenBeautyFacts');
          return OpenBeautyFactsAPI.searchProducts(cleanQuery);
        })()
      );
    }

    const settled = await Promise.allSettled(tasks);
    let remoteNetworkErrors = 0;
    let remoteLists = [];

    for (const outcome of settled) {
      if (outcome.status === 'fulfilled' && Array.isArray(outcome.value)) {
        remoteLists.push(outcome.value);
      } else if (outcome.status === 'rejected') {
        const err = outcome.reason;
        if (err?.isNetworkError || err?.code === 'NETWORK_ERROR') {
          remoteNetworkErrors++;
        }
      }
    }

    // Interleave OFF & OBF results when searching 'all' so hygiene/cosmetic items surface cleanly
    const combinedRemote = [];
    if (remoteLists.length > 1) {
      const maxLen = Math.max(...remoteLists.map((list) => list.length));
      for (let i = 0; i < maxLen; i++) {
        for (const list of remoteLists) {
          if (i < list.length) combinedRemote.push(list[i]);
        }
      }
    } else if (remoteLists.length === 1) {
      combinedRemote.push(...remoteLists[0]);
    }

    // Apply category filter to remote hits (for 'suplemento', prefer strict matches if available)
    let filteredRemote = combinedRemote;
    if (filter === 'alimento' || filter === 'bebida' || filter === 'higiene' || filter === 'cosmetico') {
      filteredRemote = combinedRemote.filter((p) => this.matchesCategoryFilter(p, filter));
    } else if (filter === 'suplemento') {
      const strictSupplements = combinedRemote.filter((p) => p.category === 'suplemento');
      filteredRemote = strictSupplements.length > 0 ? strictSupplements : combinedRemote;
    }

    // Merge verified matches first, then deduplicate by id and barcode
    const merged = [];
    const seenKeys = new Set();

    const addUnique = (product) => {
      if (!product || !product.id) return;
      const idKey = String(product.id).trim();
      const barcodeKey = product.barcode ? String(product.barcode).trim() : idKey;
      if (seenKeys.has(idKey) || seenKeys.has(barcodeKey)) return;
      seenKeys.add(idKey);
      seenKeys.add(barcodeKey);
      merged.push(product);
    };

    verifiedMatches.forEach(addUnique);
    filteredRemote.forEach(addUnique);

    // If all remote calls failed with a network error and we have nothing local to show, surface NETWORK_ERROR
    if (merged.length === 0 && tasks.length > 0 && remoteNetworkErrors === tasks.length) {
      throw createNetworkError();
    }

    return merged;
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
