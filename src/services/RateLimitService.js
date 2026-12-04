import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_LIMIT = { requests: 100, period: 3600000 }; // 100 req / hour fallback

class RateLimitService {
  constructor() {
    this.limits = {
      OpenFoodFacts: { requests: 120, period: 3600000 },
      OpenBeautyFacts: { requests: 120, period: 3600000 },
      DailyMed: { requests: 200, period: 3600000 },
      OpenFDA: { requests: 200, period: 3600000 },
      Wikipedia: { requests: 200, period: 3600000 },
    };

    // In-memory sliding window map: apiName -> number[] (timestamps in ms)
    this.buckets = new Map();
    this.hydrationPromises = new Map();
  }

  getLimitConfig(apiName) {
    if (apiName && Object.prototype.hasOwnProperty.call(this.limits, apiName)) {
      return this.limits[apiName];
    }
    return DEFAULT_LIMIT;
  }

  getStorageKey(apiName) {
    return `rateLimit_${String(apiName || 'unknown')}`;
  }

  async ensureHydrated(apiName) {
    const bucketName = String(apiName || 'unknown');
    if (this.buckets.has(bucketName)) {
      return this.buckets.get(bucketName);
    }

    if (this.hydrationPromises.has(bucketName)) {
      return this.hydrationPromises.get(bucketName);
    }

    const promise = (async () => {
      try {
        const stored = await AsyncStorage.getItem(this.getStorageKey(bucketName));
        const parsed = stored ? JSON.parse(stored) : [];
        const valid = Array.isArray(parsed)
          ? parsed.filter((ts) => typeof ts === 'number' && Number.isFinite(ts))
          : [];
        this.buckets.set(bucketName, valid);
        return valid;
      } catch (_err) {
        this.buckets.set(bucketName, []);
        return [];
      } finally {
        this.hydrationPromises.delete(bucketName);
      }
    })();

    this.hydrationPromises.set(bucketName, promise);
    return promise;
  }

  persistBucket(apiName, timestamps) {
    const key = this.getStorageKey(apiName);
    AsyncStorage.setItem(key, JSON.stringify(timestamps)).catch(() => {
      // Non-fatal: in-memory bucket still enforces rate limits for current session
    });
  }

  async checkRateLimit(apiName) {
    const bucketName = String(apiName || '').trim();
    if (!bucketName) {
      return true;
    }

    const config = this.getLimitConfig(bucketName);
    const now = Date.now();
    const existing = await this.ensureHydrated(bucketName);

    const active = existing.filter((ts) => now - ts < config.period);

    if (active.length >= config.requests) {
      this.buckets.set(bucketName, active);
      const err = new Error(`Rate limit exceeded for ${bucketName}`);
      err.code = 'RATE_LIMIT_EXCEEDED';
      throw err;
    }

    active.push(now);
    this.buckets.set(bucketName, active);
    this.persistBucket(bucketName, active);

    return true;
  }

  async getRemainingRequests(apiName) {
    const bucketName = String(apiName || '').trim();
    if (!bucketName) return DEFAULT_LIMIT.requests;

    const config = this.getLimitConfig(bucketName);
    const now = Date.now();
    const existing = await this.ensureHydrated(bucketName);
    const active = existing.filter((ts) => now - ts < config.period);

    this.buckets.set(bucketName, active);
    return Math.max(0, config.requests - active.length);
  }

  async resetBucket(apiName) {
    const bucketName = String(apiName || '').trim();
    if (!bucketName) return;
    this.buckets.set(bucketName, []);
    try {
      await AsyncStorage.removeItem(this.getStorageKey(bucketName));
    } catch (_err) {
      // ignore storage cleanup errors
    }
  }
}

export default new RateLimitService();
