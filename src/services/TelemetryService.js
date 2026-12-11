import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const ANON_ID_STORAGE_KEY = '@saludappble_anon_id';
export const SUMMARY_STORAGE_KEY = '@saludappble_telemetry_summary';
export const DEFAULT_POSTHOG_HOST = 'https://us.i.posthog.com';
export const MAX_RECENT_NOT_FOUND = 50;
const NETWORK_TIMEOUT_MS = 4000;
const TELEMETRY_CLIENT_NAME = 'saludappble-telemetry';
const TELEMETRY_CLIENT_VERSION = '1.0.0';

/**
 * Ley N.º 21.719 hard privacy guardrail:
 * Health-profile keys and direct/indirect personal identifiers that MUST NEVER
 * leave the device in any crash report or analytics payload.
 */
export const SENSITIVE_KEYS = Object.freeze([
  'diabetic',
  'hypertensive',
  'celiac',
  'lactoseIntolerant',
  'vegan',
  'sensitiveSkin',
  'pregnancy',
  'athlete',
  'userProfile',
  'healthProfile',
  'email',
  'phone',
  'name',
  'ip',
]);

const EXTRA_SENSITIVE_NORMALIZED = [
  'ipaddress',
  'personalalerts',
  'profilealerts',
  'rut',
  'dni',
  'phonenumber',
  'fullname',
  'firstname',
  'lastname',
  'username',
  'authorization',
  'cookie',
  'password',
  'token',
];

function normalizeKeyForMatch(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const SENSITIVE_KEY_SET = new Set([
  ...SENSITIVE_KEYS.map(normalizeKeyForMatch),
  ...EXTRA_SENSITIVE_NORMALIZED,
]);

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SOURCE_BUCKETS = Object.freeze([
  'Verified',
  'OpenFoodFacts',
  'OpenBeautyFacts',
  'DailyMed',
  'Cache',
  'Other',
]);

function isDevEnvironment() {
  if (typeof __DEV__ !== 'undefined') {
    return Boolean(__DEV__);
  }
  return typeof process !== 'undefined' && process.env && process.env.NODE_ENV !== 'production';
}

function getPlatformOS() {
  try {
    return Platform?.OS || 'unknown';
  } catch (_err) {
    return 'unknown';
  }
}

function getAppVersionInfo() {
  try {
    // Lazily read expo-constants if available without breaking non-Expo test runtimes
    const ConstantsModule = require('expo-constants');
    const Constants = ConstantsModule?.default || ConstantsModule;
    const version = Constants?.expoConfig?.version || '1.0.0';
    const os = getPlatformOS();
    const buildNumber =
      os === 'ios'
        ? String(Constants?.expoConfig?.ios?.buildNumber || '1')
        : os === 'android'
          ? String(Constants?.expoConfig?.android?.versionCode || '1')
          : '1';
    return { version, buildNumber };
  } catch (_err) {
    return { version: '1.0.0', buildNumber: '1' };
  }
}

function randomHex(length) {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex.slice(0, length);
}

function generateUuidV4() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const hex = randomHex(32);
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

function sanitizeString(value) {
  const str = String(value);
  return str.replace(EMAIL_PATTERN, '[redacted-email]');
}

/**
 * Checks whether a property key is forbidden by our Ley 21.719 privacy guardrail.
 * @param {string} key
 * @returns {boolean}
 */
export function isSensitiveKey(key) {
  const normalized = normalizeKeyForMatch(key);
  if (!normalized) return false;
  return SENSITIVE_KEY_SET.has(normalized);
}

/**
 * Recursively strips all sensitive health-profile and PII keys from any outgoing
 * Sentry or PostHog payload. Handles circular references and Error instances safely.
 *
 * @template T
 * @param {T} input
 * @param {number} [maxDepth=8]
 * @returns {any}
 */
export function sanitizePayload(input, maxDepth = 8) {
  const seen = new WeakSet();

  const walk = (value, depth) => {
    if (value === null || value === undefined) return value;

    const valueType = typeof value;
    if (valueType === 'boolean' || valueType === 'number') {
      return Number.isNaN(value) ? null : value;
    }
    if (valueType === 'string') {
      return sanitizeString(value);
    }
    if (valueType === 'function' || valueType === 'symbol' || valueType === 'bigint') {
      return undefined;
    }
    if (depth <= 0) {
      return '[truncated]';
    }
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    if (value instanceof Error) {
      return {
        type: sanitizeString(value.name || 'Error'),
        message: sanitizeString(value.message || ''),
      };
    }

    if (seen.has(value)) {
      return '[circular]';
    }
    seen.add(value);

    if (Array.isArray(value)) {
      const cleanedArray = [];
      for (let i = 0; i < value.length; i++) {
        const cleanedItem = walk(value[i], depth - 1);
        if (cleanedItem !== undefined) {
          cleanedArray.push(cleanedItem);
        }
      }
      return cleanedArray;
    }

    const cleanedObj = {};
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (isSensitiveKey(key)) {
        continue;
      }
      const cleanedVal = walk(value[key], depth - 1);
      if (cleanedVal !== undefined) {
        cleanedObj[key] = cleanedVal;
      }
    }
    return cleanedObj;
  };

  return walk(input, maxDepth);
}

/**
 * Checks whether a barcode is a Chilean GS1 780 barcode.
 * @param {string|number} barcode
 * @returns {boolean}
 */
export function isChilean780Barcode(barcode) {
  const clean = String(barcode || '').trim();
  return /^780\d+$/.test(clean);
}

/**
 * Extracts a coarse 3-digit GS1 prefix (or category tag) for privacy-safe analytics.
 * @param {string|number} barcode
 * @returns {string}
 */
export function extractBarcodePrefix(barcode) {
  const clean = String(barcode || '').trim();
  if (!clean) return 'unknown';
  if (clean.startsWith('verified_')) return 'verified';
  const digitsOnly = clean.replace(/\D/g, '');
  if (digitsOnly.length >= 3) {
    return digitsOnly.slice(0, 3);
  }
  return clean.slice(0, 3) || 'unknown';
}

/**
 * Maps any internal or upstream product source label to one of the canonical coverage buckets.
 * @param {string} source
 * @returns {'Verified'|'OpenFoodFacts'|'OpenBeautyFacts'|'DailyMed'|'Cache'|'Other'}
 */
export function normalizeSourceBucket(source) {
  const raw = String(source || '').trim().toLowerCase();
  if (!raw) return 'Other';
  if (raw === 'cache' || raw === 'local' || raw === 'localcache') return 'Cache';
  if (raw.includes('verified')) return 'Verified';
  if (raw.includes('openfoodfacts') || raw === 'off') return 'OpenFoodFacts';
  if (raw.includes('openbeautyfacts') || raw === 'obf') return 'OpenBeautyFacts';
  if (raw.includes('dailymed') || raw.includes('openfda')) return 'DailyMed';
  return 'Other';
}

function normalizeLatencyMs(latencyMs) {
  const num = Number(latencyMs);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

function roundPct(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

/**
 * Parses a Sentry DSN (`https://<publicKey>@<host>/<projectId>`) into envelope endpoint metadata.
 * Returns `null` when empty, invalid, or non-HTTP(S).
 *
 * @param {string} dsn
 * @returns {{ dsn: string, protocol: string, publicKey: string, host: string, pathPrefix: string, projectId: string, envelopeUrl: string } | null}
 */
export function parseSentryDsn(dsn) {
  const clean = String(dsn || '').trim();
  if (!clean) return null;

  const match = clean.match(/^(https?):\/\/([^:@/\s]+)(?::[^@/\s]*)?@([^/\s]+)(\/[^\s?#]*)?$/i);
  if (!match) return null;

  const protocol = `${match[1].toLowerCase()}:`;
  const publicKey = match[2].trim();
  const host = match[3].trim();
  const rawPath = (match[4] || '').replace(/\/+$/, '');
  if (!publicKey || !host || !rawPath) return null;

  const segments = rawPath.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const projectId = segments[segments.length - 1];
  if (!/^[a-zA-Z0-9_-]+$/.test(projectId)) return null;

  const prefixSegments = segments.slice(0, -1);
  const pathPrefix = prefixSegments.length > 0 ? `/${prefixSegments.join('/')}` : '';
  const envelopeUrl = `${protocol}//${host}${pathPrefix}/api/${encodeURIComponent(projectId)}/envelope/?sentry_key=${encodeURIComponent(publicKey)}&sentry_version=7&sentry_client=${encodeURIComponent(`${TELEMETRY_CLIENT_NAME}/${TELEMETRY_CLIENT_VERSION}`)}`;

  return {
    dsn: clean,
    protocol,
    publicKey,
    host,
    pathPrefix,
    projectId,
    envelopeUrl,
  };
}

/**
 * Parses a JavaScript / Hermes / JSC stack trace string into Sentry-ordered frames
 * (outermost first, innermost last).
 *
 * @param {string} stack
 * @returns {Array<{ filename: string, function: string, lineno?: number, colno?: number, in_app: boolean }>}
 */
export function parseStacktrace(stack) {
  if (!stack || typeof stack !== 'string') return [];

  const lines = stack
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const frames = [];
  for (let i = 0; i < lines.length && frames.length < 50; i++) {
    const line = lines[i];

    // V8 / Hermes / Chrome format: "at fnName (filename:line:col)" or "at filename:line:col"
    const v8Match = line.match(/^at\s+(?:(.+?)\s+\()?(.+?):(\d+)(?::(\d+))?\)?$/);
    if (v8Match) {
      const fnName = sanitizeString((v8Match[1] || '<anonymous>').trim());
      const filename = sanitizeString(v8Match[2].trim());
      const lineno = parseInt(v8Match[3], 10);
      const colno = v8Match[4] ? parseInt(v8Match[4], 10) : undefined;
      frames.push({
        filename,
        function: fnName,
        ...(Number.isFinite(lineno) ? { lineno } : {}),
        ...(Number.isFinite(colno) ? { colno } : {}),
        in_app: !filename.includes('node_modules'),
      });
      continue;
    }

    // JSC / Safari / RN format: "fnName@filename:line:col"
    const jscMatch = line.match(/^(.*)@(.+?):(\d+)(?::(\d+))?$/);
    if (jscMatch) {
      const fnName = sanitizeString((jscMatch[1] || '<anonymous>').trim() || '<anonymous>');
      const filename = sanitizeString(jscMatch[2].trim());
      const lineno = parseInt(jscMatch[3], 10);
      const colno = jscMatch[4] ? parseInt(jscMatch[4], 10) : undefined;
      frames.push({
        filename,
        function: fnName,
        ...(Number.isFinite(lineno) ? { lineno } : {}),
        ...(Number.isFinite(colno) ? { colno } : {}),
        in_app: !filename.includes('node_modules'),
      });
    }
  }

  // Sentry expects frames ordered from oldest (outermost) to newest (innermost)
  return frames.reverse();
}

/**
 * Builds a Sentry v7 Envelope string (`<envelopeHeader>\n<itemHeader>\n<eventPayload>`)
 * with all context/extra fields scrubbed through `sanitizePayload`.
 *
 * @param {{
 *   dsn: string,
 *   error?: any,
 *   message?: string,
 *   level?: 'fatal'|'error'|'warning'|'info'|'debug',
 *   context?: Record<string, any>,
 *   anonId?: string,
 *   platform?: string,
 *   appVersion?: string,
 *   buildNumber?: string,
 *   environment?: string,
 *   eventId?: string,
 *   sentAt?: string,
 * }} options
 * @returns {{ eventId: string, envelope: string, envelopeHeader: object, itemHeader: object, payload: object } | null}
 */
export function buildSentryEnvelope(options = {}) {
  const parsed = parseSentryDsn(options.dsn);
  if (!parsed) return null;

  const eventId = options.eventId || randomHex(32);
  const nowDate = options.sentAt ? new Date(options.sentAt) : new Date();
  const sentAt = Number.isNaN(nowDate.getTime()) ? new Date().toISOString() : nowDate.toISOString();
  const timestamp = Number.isNaN(nowDate.getTime()) ? Date.now() / 1000 : nowDate.getTime() / 1000;

  const appInfo = getAppVersionInfo();
  const appVersion = String(options.appVersion || appInfo.version || '1.0.0');
  const buildNumber = String(options.buildNumber || appInfo.buildNumber || '1');
  const platform = String(options.platform || getPlatformOS());
  const environment = String(
    options.environment || (isDevEnvironment() ? 'development' : 'production')
  );
  const level = String(options.level || (options.error ? 'error' : 'info')).toLowerCase();

  const sanitizedContext =
    options.context && typeof options.context === 'object'
      ? sanitizePayload(options.context)
      : {};

  const eventPayload = {
    event_id: eventId,
    timestamp,
    platform: 'javascript',
    level,
    release: `saludappble@${appVersion}`,
    dist: buildNumber,
    environment,
    tags: {
      app_platform: platform,
      app_version: appVersion,
      client: TELEMETRY_CLIENT_NAME,
    },
    extra: sanitizedContext,
  };

  if (options.anonId) {
    eventPayload.user = { id: String(options.anonId) };
  }

  if (options.error !== undefined && options.error !== null) {
    const errObj =
      options.error instanceof Error
        ? options.error
        : typeof options.error === 'string'
          ? new Error(options.error)
          : new Error(
              typeof options.error?.message === 'string'
                ? options.error.message
                : String(options.error)
            );

    const errType = sanitizeString(
      (options.error instanceof Error ? options.error.name : options.error?.name) || 'Error'
    );
    const errValue = sanitizeString(errObj.message || 'Unknown error');
    const rawStack =
      typeof options.error?.stack === 'string' ? options.error.stack : errObj.stack || '';
    const frames = parseStacktrace(rawStack);

    eventPayload.exception = {
      values: [
        {
          type: errType,
          value: errValue,
          ...(frames.length > 0 ? { stacktrace: { frames } } : {}),
        },
      ],
    };
  } else {
    eventPayload.message = sanitizeString(options.message || '');
  }

  const envelopeHeader = {
    event_id: eventId,
    sent_at: sentAt,
    dsn: parsed.dsn,
  };

  const itemHeader = {
    type: 'event',
    content_type: 'application/json',
  };

  const envelope = `${JSON.stringify(envelopeHeader)}\n${JSON.stringify(itemHeader)}\n${JSON.stringify(eventPayload)}`;

  return {
    eventId,
    envelope,
    envelopeHeader,
    itemHeader,
    payload: eventPayload,
  };
}

function createRawEmptySummary() {
  return {
    scanHit: 0,
    scanNotFound: 0,
    scanNetworkError: 0,
    chilean780Hit: 0,
    chilean780NotFound: 0,
    bySource: {
      Verified: 0,
      OpenFoodFacts: 0,
      OpenBeautyFacts: 0,
      DailyMed: 0,
      Cache: 0,
      Other: 0,
    },
    recentNotFoundBarcodes: [],
    updatedAt: null,
  };
}

function hydrateSummary(raw) {
  const base = createRawEmptySummary();
  const src = raw && typeof raw === 'object' ? raw : {};

  const scanHit = Math.max(0, Number(src.scanHit) || 0);
  const scanNotFound = Math.max(0, Number(src.scanNotFound) || 0);
  const scanNetworkError = Math.max(0, Number(src.scanNetworkError) || 0);
  const chilean780Hit = Math.max(0, Number(src.chilean780Hit) || 0);
  const chilean780NotFound = Math.max(0, Number(src.chilean780NotFound) || 0);

  const bySource = { ...base.bySource };
  if (src.bySource && typeof src.bySource === 'object') {
    for (const bucket of SOURCE_BUCKETS) {
      bySource[bucket] = Math.max(0, Number(src.bySource[bucket]) || 0);
    }
  }

  const recentNotFoundBarcodes = Array.isArray(src.recentNotFoundBarcodes)
    ? src.recentNotFoundBarcodes
        .filter((entry) => entry && typeof entry.barcode === 'string' && entry.barcode.trim())
        .slice(0, MAX_RECENT_NOT_FOUND)
        .map((entry) => {
          const cleanCode = entry.barcode.trim();
          return {
            barcode: cleanCode,
            is780: typeof entry.is780 === 'boolean' ? entry.is780 : isChilean780Barcode(cleanCode),
            lastSeenAt: typeof entry.lastSeenAt === 'string' ? entry.lastSeenAt : new Date().toISOString(),
            count: Math.max(1, Number(entry.count) || 1),
          };
        })
    : [];

  const totalScans = scanHit + scanNotFound;
  const chilean780Total = chilean780Hit + chilean780NotFound;
  const missing780Count = recentNotFoundBarcodes.filter((entry) => entry.is780).length;

  return {
    scanHit,
    scanNotFound,
    scanNetworkError,
    chilean780Hit,
    chilean780NotFound,
    bySource,
    recentNotFoundBarcodes,
    totalScans,
    hitRatePct: roundPct(scanHit, totalScans),
    chilean780Total,
    chilean780HitRatePct: roundPct(chilean780Hit, chilean780Total),
    missing780Count,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : null,
  };
}

function serializeSummaryForStorage(summary) {
  return {
    scanHit: summary.scanHit,
    scanNotFound: summary.scanNotFound,
    scanNetworkError: summary.scanNetworkError,
    chilean780Hit: summary.chilean780Hit,
    chilean780NotFound: summary.chilean780NotFound,
    bySource: summary.bySource,
    recentNotFoundBarcodes: summary.recentNotFoundBarcodes,
    updatedAt: summary.updatedAt,
  };
}

export class TelemetryService {
  constructor() {
    this._initialized = false;
    this._initPromise = null;
    this._anonId = null;
    this._anonIdPromise = null;
    this._cachedSummary = null;
    this._summaryWriteQueue = Promise.resolve();
    this._summaryListeners = new Set();
    this._sentryDelegate = null;
    this._globalHandlerInstalled = false;
  }

  _getSentryDsn() {
    const raw =
      typeof process !== 'undefined' && process.env ? process.env.EXPO_PUBLIC_SENTRY_DSN : '';
    return String(raw || '').trim();
  }

  _getPostHogKey() {
    const raw =
      typeof process !== 'undefined' && process.env ? process.env.EXPO_PUBLIC_POSTHOG_KEY : '';
    return String(raw || '').trim();
  }

  _getPostHogHost() {
    const raw =
      typeof process !== 'undefined' && process.env ? process.env.EXPO_PUBLIC_POSTHOG_HOST : '';
    const cleaned = String(raw || '').trim().replace(/\/+$/, '');
    if (!cleaned || !/^https?:\/\//i.test(cleaned)) {
      return DEFAULT_POSTHOG_HOST;
    }
    return cleaned;
  }

  get isSentryConfigured() {
    return Boolean(this._resolveSentryDelegate() || parseSentryDsn(this._getSentryDsn()));
  }

  get isAnalyticsConfigured() {
    return Boolean(this._getPostHogKey());
  }

  /**
   * Optional hook if a native Sentry client is registered at runtime.
   * @param {any} client
   */
  setSentryDelegate(client) {
    this._sentryDelegate =
      client && typeof client.captureException === 'function' ? client : null;
  }

  _resolveSentryDelegate() {
    if (this._sentryDelegate) return this._sentryDelegate;
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.Sentry &&
      typeof globalThis.Sentry.captureException === 'function'
    ) {
      return globalThis.Sentry;
    }
    return null;
  }

  /**
   * Safe, idempotent startup. Pre-loads the anonymous local ID and coverage summary
   * and attaches a non-intrusive global error listener when available.
   */
  init() {
    if (this._initialized) {
      return this._initPromise || Promise.resolve();
    }
    this._initialized = true;

    this._installGlobalErrorHandler();

    this._initPromise = (async () => {
      try {
        await Promise.all([this.getAnonId(), this.getCoverageSummary()]);
      } catch (_err) {
        // Telemetry startup must never disrupt app boot
      }
    })();

    return this._initPromise;
  }

  _installGlobalErrorHandler() {
    if (this._globalHandlerInstalled) return;
    try {
      const errorUtils = typeof globalThis !== 'undefined' ? globalThis.ErrorUtils : null;
      if (
        errorUtils &&
        typeof errorUtils.getGlobalHandler === 'function' &&
        typeof errorUtils.setGlobalHandler === 'function'
      ) {
        const previousHandler = errorUtils.getGlobalHandler();
        errorUtils.setGlobalHandler((error, isFatal) => {
          try {
            this.captureException(error, {
              boundary: 'GlobalErrorUtils',
              isFatal: Boolean(isFatal),
            });
          } catch (_err) {
            // Never interfere with host crash handler
          }
          if (typeof previousHandler === 'function') {
            previousHandler(error, isFatal);
          }
        });
        this._globalHandlerInstalled = true;
      }
    } catch (_err) {
      // Ignore environments without ErrorUtils (e.g., Node / Web)
    }
  }

  async getAnonId() {
    if (this._anonId) return this._anonId;
    if (this._anonIdPromise) return this._anonIdPromise;

    this._anonIdPromise = (async () => {
      try {
        const stored = await AsyncStorage.getItem(ANON_ID_STORAGE_KEY);
        if (stored && typeof stored === 'string' && stored.trim()) {
          this._anonId = stored.trim();
          return this._anonId;
        }
      } catch (_err) {
        // Fall back to in-memory random ID
      }

      const generated = generateUuidV4();
      this._anonId = generated;
      try {
        await AsyncStorage.setItem(ANON_ID_STORAGE_KEY, generated);
      } catch (_err) {
        // Ignore storage errors gracefully
      }
      return generated;
    })();

    try {
      return await this._anonIdPromise;
    } finally {
      this._anonIdPromise = null;
    }
  }

  async resetAnonId() {
    const fresh = generateUuidV4();
    this._anonId = fresh;
    try {
      await AsyncStorage.setItem(ANON_ID_STORAGE_KEY, fresh);
    } catch (_err) {
      // Ignore storage errors gracefully
    }
    return fresh;
  }

  async _postJsonOrText(url, body, headers = {}) {
    if (typeof fetch !== 'function') return false;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => {
          try {
            controller.abort();
          } catch (_err) {
            // ignore
          }
        }, NETWORK_TIMEOUT_MS)
      : null;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body,
        ...(controller ? { signal: controller.signal } : {}),
      });
      return Boolean(response && response.ok);
    } catch (_err) {
      return false;
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }
  }

  /**
   * Captures an exception to Sentry when `EXPO_PUBLIC_SENTRY_DSN` (or a runtime delegate)
   * is configured. 100% no-op remotely when unconfigured. Never throws.
   *
   * @param {any} error
   * @param {Record<string, any>} [context]
   * @returns {Promise<boolean>}
   */
  async captureException(error, context = {}) {
    try {
      const sanitizedContext = sanitizePayload(context && typeof context === 'object' ? context : {});
      const delegate = this._resolveSentryDelegate();
      if (delegate) {
        try {
          delegate.captureException(error, { extra: sanitizedContext });
          return true;
        } catch (_err) {
          // Fall through to HTTPS envelope transport if DSN is configured
        }
      }

      const dsn = this._getSentryDsn();
      const parsedDsn = parseSentryDsn(dsn);
      if (!parsedDsn) return false;

      const anonId = await this.getAnonId();
      const built = buildSentryEnvelope({
        dsn: parsedDsn.dsn,
        error,
        level: 'error',
        context: sanitizedContext,
        anonId,
      });
      if (!built) return false;

      return await this._postJsonOrText(parsedDsn.envelopeUrl, built.envelope, {
        'Content-Type': 'application/x-sentry-envelope',
      });
    } catch (_err) {
      return false;
    }
  }

  /**
   * Captures a message to Sentry when `EXPO_PUBLIC_SENTRY_DSN` is configured.
   * 100% no-op remotely when unconfigured. Never throws.
   *
   * @param {string} message
   * @param {'fatal'|'error'|'warning'|'info'|'debug'} [level='info']
   * @param {Record<string, any>} [context]
   * @returns {Promise<boolean>}
   */
  async captureMessage(message, level = 'info', context = {}) {
    try {
      const sanitizedContext = sanitizePayload(context && typeof context === 'object' ? context : {});
      const sanitizedMessage = sanitizeString(message || '');
      const delegate = this._resolveSentryDelegate();
      if (delegate && typeof delegate.captureMessage === 'function') {
        try {
          delegate.captureMessage(sanitizedMessage, { level, extra: sanitizedContext });
          return true;
        } catch (_err) {
          // Fall through to HTTPS envelope transport if DSN is configured
        }
      }

      const dsn = this._getSentryDsn();
      const parsedDsn = parseSentryDsn(dsn);
      if (!parsedDsn) return false;

      const anonId = await this.getAnonId();
      const built = buildSentryEnvelope({
        dsn: parsedDsn.dsn,
        message: sanitizedMessage,
        level,
        context: sanitizedContext,
        anonId,
      });
      if (!built) return false;

      return await this._postJsonOrText(parsedDsn.envelopeUrl, built.envelope, {
        'Content-Type': 'application/x-sentry-envelope',
      });
    } catch (_err) {
      return false;
    }
  }

  /**
   * Sends a privacy-scrubbed analytics event to PostHog `/capture/` when
   * `EXPO_PUBLIC_POSTHOG_KEY` is configured. 100% silent no-op remotely when unset.
   *
   * @param {string} eventName
   * @param {Record<string, any>} [properties]
   * @returns {Promise<boolean>}
   */
  async trackEvent(eventName, properties = {}) {
    try {
      const cleanEvent = String(eventName || '').trim();
      if (!cleanEvent) return false;

      const apiKey = this._getPostHogKey();
      if (!apiKey) return false;

      const anonId = await this.getAnonId();
      const appInfo = getAppVersionInfo();
      const sanitizedProps = sanitizePayload(
        properties && typeof properties === 'object' ? properties : {}
      );

      const body = JSON.stringify({
        api_key: apiKey,
        event: cleanEvent,
        distinct_id: anonId,
        timestamp: new Date().toISOString(),
        properties: {
          ...sanitizedProps,
          $lib: TELEMETRY_CLIENT_NAME,
          $lib_version: TELEMETRY_CLIENT_VERSION,
          $geoip_disable: true,
          app_version: appInfo.version,
          platform: getPlatformOS(),
          environment: isDevEnvironment() ? 'development' : 'production',
        },
      });

      const endpoint = `${this._getPostHogHost()}/capture/`;
      return await this._postJsonOrText(endpoint, body, {
        'Content-Type': 'application/json',
      });
    } catch (_err) {
      return false;
    }
  }

  // --- ON-DEVICE COVERAGE METRICS ---

  addSummaryListener(listener) {
    if (typeof listener !== 'function') return () => {};
    this._summaryListeners.add(listener);
    return () => {
      this._summaryListeners.delete(listener);
    };
  }

  _notifySummaryListeners(summary) {
    this._summaryListeners.forEach((listener) => {
      try {
        listener(summary);
      } catch (_err) {
        // Never allow UI listeners to break telemetry updates
      }
    });
  }

  async _readSummaryFromStorage() {
    try {
      const raw = await AsyncStorage.getItem(SUMMARY_STORAGE_KEY);
      if (!raw) return hydrateSummary(null);
      const parsed = JSON.parse(raw);
      return hydrateSummary(parsed);
    } catch (_err) {
      return hydrateSummary(null);
    }
  }

  async getCoverageSummary() {
    await this._summaryWriteQueue;
    const summary = await this._readSummaryFromStorage();
    this._cachedSummary = summary;
    return summary;
  }

  _mutateSummary(mutator) {
    const task = this._summaryWriteQueue.then(async () => {
      const current = await this._readSummaryFromStorage();
      const nextRaw = serializeSummaryForStorage(current);
      mutator(nextRaw);
      nextRaw.updatedAt = new Date().toISOString();
      const hydrated = hydrateSummary(nextRaw);
      this._cachedSummary = hydrated;
      try {
        await AsyncStorage.setItem(
          SUMMARY_STORAGE_KEY,
          JSON.stringify(serializeSummaryForStorage(hydrated))
        );
      } catch (_err) {
        // Ignore storage write errors gracefully
      }
      this._notifySummaryListeners(hydrated);
      return hydrated;
    });

    this._summaryWriteQueue = task.catch(() => {});
    return task;
  }

  async resetCoverageSummary() {
    const task = this._summaryWriteQueue.then(async () => {
      const empty = hydrateSummary(null);
      this._cachedSummary = empty;
      try {
        await AsyncStorage.removeItem(SUMMARY_STORAGE_KEY);
      } catch (_err) {
        // Ignore storage removal errors gracefully
      }
      this._notifySummaryListeners(empty);
      return empty;
    });

    this._summaryWriteQueue = task.catch(() => {});
    return task;
  }

  // --- TYPED CONVENIENCE HELPERS ---

  async trackScanHit({
    source,
    category,
    barcode,
    latencyMs,
    hasIngredients,
    hasNutrition,
  } = {}) {
    try {
      const cleanBarcode = String(barcode || '').trim();
      const sourceBucket = normalizeSourceBucket(source);
      const isChilean780 = isChilean780Barcode(cleanBarcode);
      const barcodePrefix = extractBarcodePrefix(cleanBarcode);
      const safeLatency = normalizeLatencyMs(latencyMs);

      const summaryPromise = this._mutateSummary((draft) => {
        draft.scanHit += 1;
        if (isChilean780) {
          draft.chilean780Hit += 1;
        }
        draft.bySource[sourceBucket] = (draft.bySource[sourceBucket] || 0) + 1;
      });

      const eventPromise = this.trackEvent('scan_hit', {
        source: sourceBucket,
        category: String(category || 'general').trim().toLowerCase() || 'general',
        barcode_prefix: barcodePrefix,
        is_chilean_780: isChilean780,
        latency_ms: safeLatency,
        has_ingredients: Boolean(hasIngredients),
        has_nutrition: Boolean(hasNutrition),
      });

      await Promise.all([summaryPromise, eventPromise]);
      return true;
    } catch (_err) {
      return false;
    }
  }

  async trackScanNotFound({ barcode, latencyMs, apisChecked } = {}) {
    try {
      const cleanBarcode = String(barcode || '').trim();
      const isChilean780 = isChilean780Barcode(cleanBarcode);
      const barcodePrefix = extractBarcodePrefix(cleanBarcode);
      const safeLatency = normalizeLatencyMs(latencyMs);
      const safeApis = Array.isArray(apisChecked)
        ? apisChecked.map((a) => String(a || '').trim()).filter(Boolean)
        : [];

      const summaryPromise = this._mutateSummary((draft) => {
        draft.scanNotFound += 1;
        if (isChilean780) {
          draft.chilean780NotFound += 1;
        }
        if (cleanBarcode) {
          const nowIso = new Date().toISOString();
          const existingIndex = draft.recentNotFoundBarcodes.findIndex(
            (entry) => entry.barcode === cleanBarcode
          );
          if (existingIndex !== -1) {
            const existing = draft.recentNotFoundBarcodes[existingIndex];
            draft.recentNotFoundBarcodes.splice(existingIndex, 1);
            draft.recentNotFoundBarcodes.unshift({
              barcode: cleanBarcode,
              is780: isChilean780,
              lastSeenAt: nowIso,
              count: (Number(existing.count) || 1) + 1,
            });
          } else {
            draft.recentNotFoundBarcodes.unshift({
              barcode: cleanBarcode,
              is780: isChilean780,
              lastSeenAt: nowIso,
              count: 1,
            });
          }
          if (draft.recentNotFoundBarcodes.length > MAX_RECENT_NOT_FOUND) {
            draft.recentNotFoundBarcodes = draft.recentNotFoundBarcodes.slice(
              0,
              MAX_RECENT_NOT_FOUND
            );
          }
        }
      });

      const eventPromise = this.trackEvent('scan_not_found', {
        barcode: cleanBarcode || null,
        barcode_prefix: barcodePrefix,
        is_chilean_780: isChilean780,
        latency_ms: safeLatency,
        apis_checked: safeApis,
      });

      await Promise.all([summaryPromise, eventPromise]);
      return true;
    } catch (_err) {
      return false;
    }
  }

  async trackScanNetworkError({ barcode, latencyMs } = {}) {
    try {
      const cleanBarcode = String(barcode || '').trim();
      const isChilean780 = isChilean780Barcode(cleanBarcode);
      const barcodePrefix = extractBarcodePrefix(cleanBarcode);
      const safeLatency = normalizeLatencyMs(latencyMs);

      const summaryPromise = this._mutateSummary((draft) => {
        draft.scanNetworkError += 1;
      });

      const eventPromise = this.trackEvent('scan_network_error', {
        barcode_prefix: barcodePrefix,
        is_chilean_780: isChilean780,
        latency_ms: safeLatency,
      });

      await Promise.all([summaryPromise, eventPromise]);
      return true;
    } catch (_err) {
      return false;
    }
  }

  async trackSearch({ category, resultCount } = {}) {
    try {
      const parsedCount = Number(resultCount);
      const safeCount = Number.isFinite(parsedCount) && parsedCount > 0 ? Math.round(parsedCount) : 0;
      const cleanCategory = String(category || 'all').trim().toLowerCase() || 'all';

      return await this.trackEvent('search_performed', {
        category: cleanCategory,
        result_count: safeCount,
        zero_results: safeCount === 0,
      });
    } catch (_err) {
      return false;
    }
  }

  async trackNotFoundRecovery(action) {
    try {
      const cleanAction = String(action || 'unknown').trim() || 'unknown';
      return await this.trackEvent('not_found_recovery_click', {
        action: cleanAction,
      });
    } catch (_err) {
      return false;
    }
  }

  /**
   * Formats a clean, privacy-safe plain-text field-testing report ready for Share.share.
   * Accepts an explicit summary object or falls back to the latest cached local summary.
   *
   * @param {ReturnType<typeof hydrateSummary>} [summary]
   * @returns {string}
   */
  formatCoverageReport(summary) {
    const data = hydrateSummary(summary || this._cachedSummary || null);
    const appInfo = getAppVersionInfo();
    const os = getPlatformOS();
    const generatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');

    const missing780 = data.recentNotFoundBarcodes.filter((item) => item.is780);
    const missingOther = data.recentNotFoundBarcodes.filter((item) => !item.is780);

    const lines = [
      `SaludAppble — Reporte de Cobertura Local`,
      `Versión: v${appInfo.version} (${appInfo.buildNumber}) · Plataforma: ${os} · ${generatedAt} UTC`,
      ``,
      `Resumen general`,
      `- Escaneos resueltos: ${data.totalScans}`,
      `- Aciertos: ${data.scanHit}`,
      `- No encontrados: ${data.scanNotFound}`,
      `- Errores de red: ${data.scanNetworkError}`,
      `- Cobertura total: ${data.totalScans > 0 ? `${data.hitRatePct}%` : 'Sin datos'}`,
      ``,
      `Cobertura Chile (prefijo 780)`,
      `- Total 780: ${data.chilean780Total}`,
      `- Aciertos 780: ${data.chilean780Hit}`,
      `- No encontrados 780: ${data.chilean780NotFound}`,
      `- Cobertura Chile 780: ${data.chilean780Total > 0 ? `${data.chilean780HitRatePct}%` : 'Sin datos'}`,
      ``,
      `Por fuente`,
      `- Catálogo verificado: ${data.bySource.Verified}`,
      `- OpenFoodFacts: ${data.bySource.OpenFoodFacts}`,
      `- OpenBeautyFacts: ${data.bySource.OpenBeautyFacts}`,
      `- DailyMed/OpenFDA: ${data.bySource.DailyMed}`,
      `- Caché local: ${data.bySource.Cache}`,
      `- Otras: ${data.bySource.Other}`,
      ``,
      `Telemetría remota`,
      `- Sentry: ${this.isSentryConfigured ? 'Activo' : 'Solo local'}`,
      `- PostHog: ${this.isAnalyticsConfigured ? 'Activo' : 'Solo local'}`,
    ];

    if (missing780.length > 0) {
      lines.push(``);
      lines.push(`Códigos chilenos 780 no encontrados (${missing780.length})`);
      missing780.forEach((item) => {
        lines.push(`- ${item.barcode} (x${item.count})`);
      });
    }

    if (missingOther.length > 0) {
      lines.push(``);
      lines.push(`Otros códigos no encontrados (${missingOther.length})`);
      missingOther.slice(0, 15).forEach((item) => {
        lines.push(`- ${item.barcode} (x${item.count})`);
      });
    }

    lines.push(``);
    lines.push(`Privacidad: Sin datos personales ni Perfil de Salud (Ley 21.719).`);

    return lines.join('\n');
  }
}

const telemetryService = new TelemetryService();

export default telemetryService;
