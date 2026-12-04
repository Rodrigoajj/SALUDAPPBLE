/**
 * WikiService.js
 * Fetches verified Spanish Wikipedia summaries for ingredients with
 * 8s AbortController timeouts, semantic filtering, rate limiting,
 * and a bounded 30-day memory + AsyncStorage LRU cache (max 100 entries).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import AIService from './AIService';
import RateLimitService from './RateLimitService';
import { USER_AGENT } from '../models/Product';

const WIKI_SUMMARY_BASE = 'https://es.wikipedia.org/api/rest_v1/page/summary/';
const WIKI_OPENSEARCH_BASE = 'https://es.wikipedia.org/w/api.php';
const REQUEST_TIMEOUT_MS = 8000;

const CACHE_STORAGE_KEY = 'saludappble_wiki_cache_v1';
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_CACHE_ENTRIES = 100;

// Deduplicated semantic reject terms (geography, people, media, irrelevant taxonomy)
const RED_FLAGS = [
  // Geography & administrative units
  'comuna', 'localidad', 'municipio', 'distrito', 'provincia', 'departamento',
  'pueblo', 'ciudad', 'capital', 'barrio', 'aldea', 'parroquia',
  'río', 'lago', 'montaña', 'isla', 'archipiélago', 'cordillera', 'volcán',
  // People, surnames, religion & entertainment
  'futbolista', 'actriz', 'actor', 'cantante', 'músico', 'banda', 'álbum',
  'canción', 'película', 'serie', 'videojuego', 'novela', 'escritor',
  'político', 'pintor', 'director', 'personaje', 'cómic', 'manga', 'anime',
  'club deportivo', 'equipo de fútbol', 'apellido', 'nombre propio', 'santo', 'santa',
  // Irrelevant biological/astronomical false positives
  'tribu', 'subtribu', 'orquídea', 'orquidáceas', 'polilla', 'escarabajo',
  'mariposa', 'reptil', 'anfibio', 'pájaro', 'dinosaurio', 'araña',
  'galaxia', 'asteroide', 'constelación',
];

// Positive signals indicating chemical, food, cosmetic, botanical, or pharmaceutical domain
const GREEN_FLAGS = [
  'compuesto', 'químico', 'química', 'sustancia', 'ingrediente', 'molécula',
  'ácido', 'sal ', 'aditivo', 'edulcorante', 'conservante', 'colorante',
  'antioxidante', 'emulsionante', 'tensoactivo', 'surfactante', 'polímero',
  'vitamina', 'mineral', 'proteína', 'aminoácido', 'enzima', 'hormona',
  'aceite', 'grasa', 'lípido', 'azúcar', 'carbohidrato', 'glúcido', 'fibra',
  'extracto', 'planta', 'fruto', 'semilla', 'cereal', 'legumbre', 'alga', 'hongo',
  'cosmético', 'cosmética', 'dermatol', 'aliment', 'nutri', 'farmac', 'fármaco',
  'medicamento', 'analgésico', 'antiinflamatorio', 'alcohol', 'éster', 'glicol',
  'sílice', 'arcilla', 'cera', 'manteca', 'resina', 'fragancia', 'aroma',
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const RED_FLAG_REGEXES = RED_FLAGS.map(
  (flag) => new RegExp(`(^|[^a-záéíóúñü])${escapeRegex(flag)}($|[^a-záéíóúñü])`, 'i')
);

function isSemanticallyValid(extract, description) {
  const fullIntro = `${extract || ''} ${description || ''}`.trim().toLowerCase();
  if (!fullIntro) return false;

  const firstSentence = fullIntro.split(/(?<=[.!?])\s+/)[0].slice(0, 240);
  const hasRedFlag = RED_FLAG_REGEXES.some((rx) => rx.test(firstSentence));
  if (!hasRedFlag) return true;

  // Allow override only if the defining sentence clearly describes a substance/ingredient
  const hasStrongGreenFlag = GREEN_FLAGS.some((flag) => firstSentence.includes(flag));
  return hasStrongGreenFlag;
}

class WikiService {
  constructor() {
    // In-memory LRU map: normalizedKey -> { data, cachedAt, lastAccessed }
    this.memoryCache = new Map();
    this.cacheHydrated = false;
    this.hydrationPromise = null;
  }

  normalizeCacheKey(rawName) {
    return String(rawName || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  async ensureCacheHydrated() {
    if (this.cacheHydrated) return;
    if (this.hydrationPromise) {
      await this.hydrationPromise;
      return;
    }

    this.hydrationPromise = (async () => {
      try {
        const stored = await AsyncStorage.getItem(CACHE_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            const now = Date.now();
            Object.entries(parsed).forEach(([key, entry]) => {
              if (
                entry &&
                entry.data &&
                typeof entry.cachedAt === 'number' &&
                now - entry.cachedAt < CACHE_TTL_MS
              ) {
                this.memoryCache.set(key, entry);
              }
            });
          }
        }
      } catch (_err) {
        // Ignore corrupted cache gracefully
      } finally {
        this.cacheHydrated = true;
        this.hydrationPromise = null;
      }
    })();

    await this.hydrationPromise;
  }

  async getFromCache(cacheKey) {
    await this.ensureCacheHydrated();
    const entry = this.memoryCache.get(cacheKey);
    if (!entry) return null;

    const now = Date.now();
    if (now - entry.cachedAt >= CACHE_TTL_MS) {
      this.memoryCache.delete(cacheKey);
      this.persistCache();
      return null;
    }

    // Refresh LRU order
    entry.lastAccessed = now;
    this.memoryCache.delete(cacheKey);
    this.memoryCache.set(cacheKey, entry);
    return entry.data;
  }

  saveToCache(cacheKey, data) {
    if (!cacheKey || !data) return;

    const now = Date.now();
    if (this.memoryCache.has(cacheKey)) {
      this.memoryCache.delete(cacheKey);
    }

    this.memoryCache.set(cacheKey, {
      data,
      cachedAt: now,
      lastAccessed: now,
    });

    // Enforce max 100 entries (evict oldest accessed first)
    while (this.memoryCache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.memoryCache.keys().next().value;
      if (oldestKey === undefined) break;
      this.memoryCache.delete(oldestKey);
    }

    this.persistCache();
  }

  persistCache() {
    const serialized = {};
    for (const [key, value] of this.memoryCache.entries()) {
      serialized[key] = value;
    }
    AsyncStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(serialized)).catch(() => {
      // Non-fatal: memory cache remains intact
    });
  }

  async fetchWithTimeout(url) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Api-User-Agent': USER_AGENT,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async fetchSummary(term) {
    const response = await this.fetchWithTimeout(
      `${WIKI_SUMMARY_BASE}${encodeURIComponent(term)}`
    );
    if (!response.ok) return null;
    return response.json();
  }

  /**
   * Fetches a verified Wikipedia summary for an ingredient name.
   * Uses local memory/AsyncStorage cache (30-day TTL, max 100 entries) before hitting the network.
   */
  async getIngredientDescription(rawName) {
    const cacheKey = this.normalizeCacheKey(rawName);
    if (!cacheKey) return null;

    // 1. Fast path: check memory + AsyncStorage cache
    const cached = await this.getFromCache(cacheKey);
    if (cached) return cached;

    try {
      await RateLimitService.checkRateLimit('Wikipedia');
    } catch (_rateLimitErr) {
      return null;
    }

    try {
      // 2. Resolve normalized Wikipedia handle via AIService heuristics
      const wikiTerm = await AIService.predictWikiTerm(rawName);
      if (!wikiTerm) return null;

      // 3. Direct REST v1 summary lookup
      let data = await this.fetchSummary(wikiTerm);
      let isValid =
        Boolean(data) &&
        data.type !== 'disambiguation' &&
        Boolean(data.extract || data.description) &&
        isSemanticallyValid(data.extract, data.description);

      // 4. OpenSearch fallback if direct hit failed or was semantically rejected
      if (!isValid) {
        const searchUrl = `${WIKI_OPENSEARCH_BASE}?action=opensearch&search=${encodeURIComponent(
          rawName.trim()
        )}&limit=3&namespace=0&format=json&origin=*`;

        const searchResponse = await this.fetchWithTimeout(searchUrl);
        if (searchResponse.ok) {
          const searchData = await searchResponse.json();
          const titles = Array.isArray(searchData?.[1]) ? searchData[1] : [];

          data = null;
          for (const searchTitle of titles) {
            if (!searchTitle || searchTitle.toLowerCase() === wikiTerm.toLowerCase()) {
              continue;
            }
            const candidate = await this.fetchSummary(searchTitle);
            if (
              candidate &&
              candidate.type !== 'disambiguation' &&
              (candidate.extract || candidate.description) &&
              isSemanticallyValid(candidate.extract, candidate.description)
            ) {
              data = candidate;
              isValid = true;
              break;
            }
          }
        } else {
          data = null;
        }
      }

      if (!data || !isValid) return null;

      let description = data.extract;
      if (!description || description.length < 20) {
        description = data.description;
      }
      if (!description || description.length < 5 || data.type === 'disambiguation') {
        return null;
      }

      let imageUrl = data.thumbnail?.source || null;
      if (imageUrl) {
        if (imageUrl.startsWith('//')) {
          imageUrl = `https:${imageUrl}`;
        } else if (imageUrl.startsWith('http://')) {
          imageUrl = imageUrl.replace(/^http:\/\//i, 'https://');
        }
        // Filter out SVGs which React Native Image cannot render natively
        if (imageUrl.toLowerCase().includes('.svg')) {
          imageUrl = null;
        }
      }

      const result = {
        description,
        source: 'Wikipedia',
        pageUrl: data.content_urls?.mobile?.page || data.content_urls?.desktop?.page || null,
        image: imageUrl,
        title: data.title,
      };

      this.saveToCache(cacheKey, result);
      return result;
    } catch (_error) {
      return null;
    }
  }
}

export default new WikiService();
