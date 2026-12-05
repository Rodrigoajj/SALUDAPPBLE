import AsyncStorage from '@react-native-async-storage/async-storage';
import AIService from './AIService';
import VerifiedService from './VerifiedService';

const HABIT_STORAGE_KEY = '@saludappble_habit_state_v1';
const MAX_PANTRY_ITEMS = 150;
const MAX_SHOPPING_ITEMS = 150;
const MAX_SWAPS_LOG = 120;
const MAX_WEEKLY_HISTORY = 64;
const MAX_MONTHLY_HISTORY = 24;
const MAX_MONTHLY_BARCODES = 500;

export const PANTRY_ZONES = ['alimentos', 'bano_skincare', 'suplementos_salud'];

export const PANTRY_ZONE_META = {
  alimentos: { key: 'alimentos', label: 'Alimentos', icon: 'coffee' },
  bano_skincare: { key: 'bano_skincare', label: 'Baño', icon: 'droplet' },
  suplementos_salud: { key: 'suplementos_salud', label: 'Salud', icon: 'activity' },
};

const SCORE_BANDS = {
  good: { min: 72, max: 98 },
  regular: { min: 45, max: 69 },
  bad: { min: 12, max: 44 },
};

const BASE_SCORE5_MAP = {
  5: 88,
  4: 78,
  3: 58,
  2: 34,
  1: 20,
};

const NUTRI_SCORE_ADJUSTMENTS = {
  a: 5,
  b: 2,
  c: 0,
  d: -5,
  e: -9,
};

const NOVA_ADJUSTMENTS = {
  1: 4,
  2: 1,
  3: -2,
  4: -7,
};

const BATH_SUBCATEGORIES = new Set([
  'skincare',
  'skincare-face',
  'skincare-general',
  'hair-care',
  'haircare',
  'deodorant',
  'oral-care',
  'sun-care',
  'body-wash',
  'fragrance',
  'makeup',
  'higiene',
  'cosmetico',
]);

const HEALTH_SUBCATEGORIES = new Set([
  'protein',
  'creatine',
  'vitamin',
  'pre-workout',
  'supplement-general',
  'suplemento',
  'medicamento',
]);

const FOOD_SUBCATEGORIES = new Set([
  'snack-sweet',
  'snack-salty',
  'dairy',
  'grains',
  'cereal',
  'sauce',
  'soda',
  'water',
  'beverage',
  'alcohol',
  'processed-meat',
  'food-general',
]);

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function normalizeKeyText(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractProductId(productOrId) {
  if (!productOrId) return '';
  if (typeof productOrId === 'string' || typeof productOrId === 'number') {
    return String(productOrId).trim();
  }
  return String(productOrId.barcode || productOrId.id || '').trim();
}

function getMonthKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const year = safe.getFullYear();
  const month = String(safe.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatMonthLabelEs(monthKey) {
  const parts = String(monthKey || '').split('-');
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    const now = new Date();
    return `${MONTHS_ES[now.getMonth()]} ${now.getFullYear()}`;
  }
  return `${MONTHS_ES[monthIdx]} ${year}`;
}

function formatIsoWeekFromUtcDate(utcDate) {
  const d = new Date(Date.UTC(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Computes standard ISO-8601 week key (`YYYY-Www`).
 * @param {Date | string | number} [date=new Date()]
 * @returns {string}
 */
export function getIsoWeekKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const utcDate = new Date(Date.UTC(safe.getFullYear(), safe.getMonth(), safe.getDate()));
  return formatIsoWeekFromUtcDate(utcDate);
}

function parseIsoWeekKey(weekKey) {
  const match = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) {
    return null;
  }
  return { year, week };
}

function getThursdayUtcForIsoWeek(weekKey) {
  const parsed = parseIsoWeekKey(weekKey);
  if (!parsed) return null;
  const jan4 = new Date(Date.UTC(parsed.year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1MondayMs = jan4.getTime() - (jan4Day - 1) * 86400000;
  const targetThursdayMs = week1MondayMs + ((parsed.week - 1) * 7 + 3) * 86400000;
  return new Date(targetThursdayMs);
}

function getAdjacentIsoWeekKey(weekKey, deltaWeeks) {
  const thursday = getThursdayUtcForIsoWeek(weekKey);
  if (!thursday) return getIsoWeekKey(new Date());
  thursday.setUTCDate(thursday.getUTCDate() + deltaWeeks * 7);
  return formatIsoWeekFromUtcDate(thursday);
}

/**
 * Classifies a product into one of the 3 pantry zones:
 * `'alimentos' | 'bano_skincare' | 'suplementos_salud'`.
 * @param {Object | string} product
 * @returns {'alimentos' | 'bano_skincare' | 'suplementos_salud'}
 */
export function classifyPantryZone(product) {
  if (!product) return 'alimentos';

  if (typeof product === 'string') {
    const normStr = normalizeKeyText(product);
    if (BATH_SUBCATEGORIES.has(normStr)) return 'bano_skincare';
    if (HEALTH_SUBCATEGORIES.has(normStr)) return 'suplementos_salud';
    return 'alimentos';
  }

  const rawCategory = normalizeKeyText(product.category || '');
  const subCategory = normalizeKeyText(product.subCategory || '');
  const nameNorm = normalizeKeyText(product.name || '');

  if (subCategory && (BATH_SUBCATEGORIES.has(subCategory) || subCategory.includes('skincare') || subCategory.includes('hair') || subCategory.includes('oral') || subCategory.includes('deodorant'))) {
    return 'bano_skincare';
  }

  if (rawCategory === 'higiene' || rawCategory === 'cosmetico') {
    return 'bano_skincare';
  }

  if (rawCategory === 'suplemento' || rawCategory === 'medicamento') {
    return 'suplementos_salud';
  }

  if (subCategory && HEALTH_SUBCATEGORIES.has(subCategory)) {
    return 'suplementos_salud';
  }

  // Respect explicit food subcategories (e.g. protein snack bars belong in alimentos)
  if ((rawCategory === 'alimento' || rawCategory === 'bebida') && subCategory && FOOD_SUBCATEGORIES.has(subCategory)) {
    return 'alimentos';
  }

  const resolvedCategory = AIService.resolveCategory(product);
  if (resolvedCategory === 'higiene' || resolvedCategory === 'cosmetico') {
    return 'bano_skincare';
  }
  if (resolvedCategory === 'suplemento' || resolvedCategory === 'medicamento') {
    return 'suplementos_salud';
  }

  // Fallback keyword hints for untagged/text products
  if (
    /\b(shampoo|champu|jabon|soap|desodorante|deodorant|pasta dental|enjuague bucal|acondicionador|crema facial|protector solar|serum|skincare|haircare|limpiador facial|locion|maquillaje)\b/i.test(
      nameNorm
    )
  ) {
    return 'bano_skincare';
  }
  if (
    /\b(creatina|creatine|whey|suplemento|magnesio|vitamina|omega 3|colageno|probiotico|ibuprofeno|paracetamol|medicamento|capsulas)\b/i.test(
      nameNorm
    )
  ) {
    return 'suplementos_salud';
  }

  return 'alimentos';
}

function getIngredientsArray(product) {
  if (Array.isArray(product?.details?.ingredients) && product.details.ingredients.length > 0) {
    return product.details.ingredients;
  }
  if (Array.isArray(product?.ingredientsSample) && product.ingredientsSample.length > 0) {
    return product.ingredientsSample;
  }
  if (Array.isArray(product?.ingredients) && product.ingredients.length > 0) {
    return product.ingredients;
  }
  return [];
}

/**
 * SYNCHRONOUS & DETERMINISTIC 0-100 health score derived from the exact same
 * single source of truth as `AIService.js` and `VerifiedService.js`.
 * Strictly clamps `score100` into the band of `verdict` (`good`: 72..98,
 * `regular`: 45..69, `bad`: 12..44) so there is NEVER any contradiction.
 *
 * @param {Object} product
 * @param {Object | null} [userProfile=null]
 */
export function computeProductHealthScore(product, userProfile = null) {
  if (!product || typeof product !== 'object') {
    return {
      score100: 50,
      verdict: 'regular',
      verdictLabel: 'Moderado',
      category: 'general',
      pantryZone: 'alimentos',
      sealsCount: 0,
      seals: [],
      profileAlerts: [],
      profileAlertsCount: 0,
      goodIngredientsCount: 0,
      badIngredientsCount: 0,
      isVerified: false,
      baseScore5: 3,
      evaluation: null,
    };
  }

  const ingredients = getIngredientsArray(product);
  const evalProduct =
    (!product.details || !Array.isArray(product.details.ingredients) || product.details.ingredients.length === 0) &&
    ingredients.length > 0
      ? {
          ...product,
          details: {
            ...(product.details || {}),
            ingredients,
          },
        }
      : product;

  const category = AIService.resolveCategory(evalProduct);
  const pantryZone = classifyPantryZone(evalProduct);
  const seals = AIService.computeChileanSeals(evalProduct, category) || [];
  const verifiedData = VerifiedService.checkVerification(
    evalProduct.brand,
    evalProduct.name,
    evalProduct.barcode || evalProduct.id
  );

  let evaluation;
  switch (category) {
    case 'alimento':
    case 'bebida':
      evaluation = AIService.evaluateFood(evalProduct, category, seals, verifiedData);
      break;
    case 'suplemento':
      evaluation = AIService.evaluateSupplement(evalProduct, verifiedData);
      break;
    case 'higiene':
    case 'cosmetico':
      evaluation = AIService.evaluateCosmetic(evalProduct, verifiedData);
      break;
    case 'medicamento':
      evaluation = AIService.evaluateMedication(evalProduct);
      break;
    default:
      evaluation = AIService.evaluateGeneral(evalProduct);
      break;
  }

  const profileResult = AIService.evaluateUserProfile(
    evalProduct,
    category,
    seals,
    verifiedData,
    userProfile
  );
  const personalAlerts = Array.isArray(profileResult?.personalAlerts)
    ? profileResult.personalAlerts
    : [];

  let goodIngredientsCount = 0;
  let badIngredientsCount = 0;
  const seenIng = new Set();
  for (const ing of ingredients) {
    if (typeof ing !== 'string') continue;
    const trimmed = ing.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seenIng.has(lower)) continue;
    seenIng.add(lower);

    const status = AIService.getIngredientStatus(trimmed, category);
    if (status === 'good') {
      goodIngredientsCount += 1;
    } else if (status === 'bad') {
      badIngredientsCount += 1;
    }
  }

  const severeAlertsCount = personalAlerts.filter(
    (a) => a && (a.severity === 'high' || a.severity === 'bad')
  ).length;
  const moderateAlertsCount = personalAlerts.filter(
    (a) => a && a.severity !== 'high' && a.severity !== 'bad'
  ).length;

  let verdict =
    evaluation?.status === 'good' || evaluation?.status === 'regular' || evaluation?.status === 'bad'
      ? evaluation.status
      : 'regular';

  if (severeAlertsCount >= 2) {
    verdict = 'bad';
  } else if (severeAlertsCount >= 1 && verdict === 'good') {
    verdict = 'regular';
  }

  const baseScore5 = Math.max(1, Math.min(5, Math.round(evaluation?.score || 3)));
  let rawScore = BASE_SCORE5_MAP[baseScore5] ?? 58;

  if (verifiedData) {
    rawScore += 6;
  }

  const nutriKey = typeof evalProduct.nutriScore === 'string' ? evalProduct.nutriScore.toLowerCase().trim() : '';
  if (nutriKey && nutriKey in NUTRI_SCORE_ADJUSTMENTS) {
    rawScore += NUTRI_SCORE_ADJUSTMENTS[nutriKey];
  }

  const novaNum = Number(evalProduct.novaGroup);
  if (Number.isFinite(novaNum) && novaNum in NOVA_ADJUSTMENTS) {
    rawScore += NOVA_ADJUSTMENTS[novaNum];
  }

  rawScore -= seals.length * 5;
  rawScore += Math.min(6, goodIngredientsCount * 1.5);
  rawScore -= Math.min(18, badIngredientsCount * 3.5);
  rawScore -= severeAlertsCount * 22 + moderateAlertsCount * 5;

  const band = SCORE_BANDS[verdict] || SCORE_BANDS.regular;
  const score100 = Math.max(band.min, Math.min(band.max, Math.round(rawScore)));
  const verdictLabel = verdict === 'good' ? 'Bueno' : verdict === 'regular' ? 'Moderado' : 'Evitar';

  const enrichedEvaluation = {
    ...(evaluation || {}),
    score: baseScore5,
    seals,
    personalAlerts,
  };

  return {
    score100,
    verdict,
    verdictLabel,
    category,
    pantryZone,
    sealsCount: seals.length,
    seals,
    profileAlerts: personalAlerts,
    profileAlertsCount: personalAlerts.length,
    goodIngredientsCount,
    badIngredientsCount,
    isVerified: Boolean(verifiedData),
    baseScore5,
    evaluation: enrichedEvaluation,
  };
}

function compactNutritionalInfo(rawInfo) {
  if (!rawInfo || typeof rawInfo !== 'object') return null;
  const keys = [
    'calories',
    'proteins',
    'carbs',
    'fats',
    'saturatedFat',
    'sugar',
    'fiber',
    'sodium',
    'sodiumMg',
    'salt',
  ];
  const out = {};
  let hasAny = false;
  for (const key of keys) {
    if (rawInfo[key] !== undefined && rawInfo[key] !== null && rawInfo[key] !== '') {
      out[key] = rawInfo[key];
      hasAny = true;
    }
  }
  return hasAny ? out : null;
}

function compactActiveIngredients(rawActives) {
  if (!Array.isArray(rawActives) || rawActives.length === 0) return [];
  return rawActives
    .slice(0, 10)
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object' && item.name) {
        return {
          name: String(item.name).trim(),
          concentration: item.concentration ? String(item.concentration).trim() : '',
          purpose: item.purpose ? String(item.purpose).trim() : '',
        };
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Builds a compact, serializable snapshot of a product with enough nutritional &
 * ingredient fidelity for offline profile recomputation and DailyInsightService.
 * @param {Object} product
 * @param {Object | null} [userProfile=null]
 */
export function buildProductSnapshot(product, userProfile = null) {
  const safeProduct = product && typeof product === 'object' ? product : {};
  const scoreData = computeProductHealthScore(safeProduct, userProfile);
  const rawIngredients = getIngredientsArray(safeProduct);
  const ingredientsSample = rawIngredients
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 120))
    .slice(0, 35);

  const id = String(safeProduct.id || safeProduct.barcode || `item_${Date.now()}`).trim();
  const barcode = String(safeProduct.barcode || id).trim();
  const name = String(safeProduct.name || 'Producto sin nombre').trim();
  const brand = String(safeProduct.brand || 'Marca desconocida').trim();
  const subCategory =
    safeProduct.subCategory ||
    AIService.detectSubCategory(name, scoreData.category, ingredientsSample) ||
    null;

  const nutritionalInfo = compactNutritionalInfo(safeProduct.details?.nutritionalInfo);
  const activeIngredients = compactActiveIngredients(safeProduct.details?.activeIngredients);
  const warnings = Array.isArray(safeProduct.details?.warnings)
    ? safeProduct.details.warnings
        .filter((w) => typeof w === 'string' && w.trim())
        .map((w) => w.trim().slice(0, 160))
        .slice(0, 4)
    : [];

  const details = {};
  if (safeProduct.details?.servingSize) {
    details.servingSize = String(safeProduct.details.servingSize).trim().slice(0, 120);
  }
  if (nutritionalInfo) {
    details.nutritionalInfo = nutritionalInfo;
  }
  if (ingredientsSample.length > 0) {
    details.ingredients = ingredientsSample;
  }
  if (activeIngredients.length > 0) {
    details.activeIngredients = activeIngredients;
  }
  if (warnings.length > 0) {
    details.warnings = warnings;
  }

  return {
    barcode,
    id,
    name,
    brand,
    category: scoreData.category,
    subCategory,
    pantryZone: scoreData.pantryZone,
    image_url: typeof safeProduct.image_url === 'string' ? safeProduct.image_url : null,
    quantity: safeProduct.quantity ? String(safeProduct.quantity).trim() : null,
    nutriScore: safeProduct.nutriScore || null,
    novaGroup: safeProduct.novaGroup || null,
    allergens: Array.isArray(safeProduct.allergens)
      ? safeProduct.allergens.filter((a) => typeof a === 'string' && a.trim()).slice(0, 15)
      : [],
    additives: Array.isArray(safeProduct.additives)
      ? safeProduct.additives.filter((a) => typeof a === 'string' && a.trim()).slice(0, 20)
      : [],
    source: safeProduct.source || (scoreData.isVerified ? 'SaludAppble Verified' : 'Local'),
    score100: scoreData.score100,
    verdict: scoreData.verdict,
    verdictLabel: scoreData.verdictLabel,
    profileAlertsCount: scoreData.profileAlertsCount,
    sealsCount: scoreData.sealsCount,
    isVerified: scoreData.isVerified,
    ingredientsSample,
    details: Object.keys(details).length > 0 ? details : undefined,
    updatedAt: new Date().toISOString(),
  };
}

function createEmptyWeekEntry(nowIso = new Date().toISOString()) {
  return {
    scans: 0,
    views: 0,
    swaps: 0,
    compares: 0,
    pantryAdds: 0,
    cartPeakScore: 0,
    cleanedZones: [],
    active: false,
    updatedAt: nowIso,
  };
}

function createEmptyMonthEntry(baselineHouseScore = null) {
  return {
    analyzedBarcodes: [],
    cleanBarcodes: [],
    swapsCount: 0,
    avoidedRisks: 0,
    baselineHouseScore,
  };
}

function createEmptyRawState() {
  return {
    pantry: [],
    shoppingList: [],
    swapsLog: [],
    weeklyActivity: {},
    monthlyActivity: {},
    baselineHouseScore: null,
    bestStreakWeeks: 0,
  };
}

function sanitizeRawState(raw) {
  const base = createEmptyRawState();
  if (!raw || typeof raw !== 'object') return base;

  if (Array.isArray(raw.pantry)) {
    base.pantry = raw.pantry
      .filter((item) => item && typeof item === 'object' && (item.barcode || item.id))
      .slice(0, MAX_PANTRY_ITEMS);
  }
  if (Array.isArray(raw.shoppingList)) {
    base.shoppingList = raw.shoppingList
      .filter((item) => item && typeof item === 'object' && item.id && item.name)
      .slice(0, MAX_SHOPPING_ITEMS);
  }
  if (Array.isArray(raw.swapsLog)) {
    base.swapsLog = raw.swapsLog
      .filter((item) => item && typeof item === 'object' && item.id)
      .slice(0, MAX_SWAPS_LOG);
  }
  if (raw.weeklyActivity && typeof raw.weeklyActivity === 'object' && !Array.isArray(raw.weeklyActivity)) {
    for (const [k, v] of Object.entries(raw.weeklyActivity)) {
      if (!parseIsoWeekKey(k) || !v || typeof v !== 'object') continue;
      base.weeklyActivity[k] = {
        scans: Number(v.scans) || 0,
        views: Number(v.views) || 0,
        swaps: Number(v.swaps) || 0,
        compares: Number(v.compares) || 0,
        pantryAdds: Number(v.pantryAdds) || 0,
        cartPeakScore: Number(v.cartPeakScore) || 0,
        cleanedZones: Array.isArray(v.cleanedZones) ? Array.from(new Set(v.cleanedZones)) : [],
        active: Boolean(v.active),
        updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : new Date().toISOString(),
      };
    }
  }
  if (raw.monthlyActivity && typeof raw.monthlyActivity === 'object' && !Array.isArray(raw.monthlyActivity)) {
    for (const [k, v] of Object.entries(raw.monthlyActivity)) {
      if (!/^\d{4}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
      base.monthlyActivity[k] = {
        analyzedBarcodes: Array.isArray(v.analyzedBarcodes)
          ? Array.from(new Set(v.analyzedBarcodes.filter(Boolean))).slice(0, MAX_MONTHLY_BARCODES)
          : [],
        cleanBarcodes: Array.isArray(v.cleanBarcodes)
          ? Array.from(new Set(v.cleanBarcodes.filter(Boolean))).slice(0, MAX_MONTHLY_BARCODES)
          : [],
        swapsCount: Number(v.swapsCount) || 0,
        avoidedRisks: Number(v.avoidedRisks) || 0,
        baselineHouseScore:
          typeof v.baselineHouseScore === 'number' && Number.isFinite(v.baselineHouseScore)
            ? v.baselineHouseScore
            : null,
      };
    }
  }
  if (typeof raw.baselineHouseScore === 'number' && Number.isFinite(raw.baselineHouseScore)) {
    base.baselineHouseScore = raw.baselineHouseScore;
  }
  if (typeof raw.bestStreakWeeks === 'number' && Number.isFinite(raw.bestStreakWeeks)) {
    base.bestStreakWeeks = Math.max(0, Math.round(raw.bestStreakWeeks));
  }

  return base;
}

function isWeekActive(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.active) return true;
  return (
    (entry.scans || 0) +
      (entry.views || 0) +
      (entry.swaps || 0) +
      (entry.compares || 0) +
      (entry.pantryAdds || 0) >
    0
  );
}

function computeWeeklyStreak(weeklyActivity, storedBest = 0, now = new Date()) {
  const currentWeekKey = getIsoWeekKey(now);
  const prevWeekKey = getAdjacentIsoWeekKey(currentWeekKey, -1);

  let anchor = null;
  if (isWeekActive(weeklyActivity[currentWeekKey])) {
    anchor = currentWeekKey;
  } else if (isWeekActive(weeklyActivity[prevWeekKey])) {
    anchor = prevWeekKey;
  }

  let currentStreakWeeks = 0;
  if (anchor) {
    let cursor = anchor;
    let safetyCounter = 0;
    while (safetyCounter < 520 && isWeekActive(weeklyActivity[cursor])) {
      currentStreakWeeks += 1;
      cursor = getAdjacentIsoWeekKey(cursor, -1);
      safetyCounter += 1;
    }
  }

  const activeWeekKeys = Object.keys(weeklyActivity)
    .filter((k) => parseIsoWeekKey(k) && isWeekActive(weeklyActivity[k]))
    .sort((a, b) => {
      const ta = getThursdayUtcForIsoWeek(a)?.getTime() || 0;
      const tb = getThursdayUtcForIsoWeek(b)?.getTime() || 0;
      return ta - tb;
    });

  let longestRun = 0;
  let running = 0;
  let prevKey = null;
  for (const key of activeWeekKeys) {
    if (prevKey && getAdjacentIsoWeekKey(prevKey, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestRun) longestRun = running;
    prevKey = key;
  }

  const bestStreakWeeks = Math.max(storedBest || 0, currentStreakWeeks, longestRun);

  const recentWeeks = [];
  for (let offset = -3; offset <= 0; offset += 1) {
    const wk = getAdjacentIsoWeekKey(currentWeekKey, offset);
    recentWeeks.push({
      weekKey: wk,
      active: isWeekActive(weeklyActivity[wk]),
      isCurrent: offset === 0,
    });
  }

  return { currentStreakWeeks, bestStreakWeeks, recentWeeks };
}

function buildWeeklyChallenge(weeklyActivity, cartScore, now = new Date()) {
  const weekKey = getIsoWeekKey(now);
  const parsed = parseIsoWeekKey(weekKey);
  const weekNum = parsed ? parsed.week : 1;
  const week = weeklyActivity[weekKey] || createEmptyWeekEntry();
  const cleanedZones = Array.isArray(week.cleanedZones) ? week.cleanedZones : [];

  const challenges = [
    {
      id: 'swap_1',
      title: 'Haz 1 cambio inteligente',
      subtitle: 'Reemplaza 1 producto amarillo o rojo',
      icon: 'repeat',
      target: 1,
      current: week.swaps || 0,
      actionTab: 'pantry',
    },
    {
      id: 'clean_bathroom',
      title: 'Limpia 1 producto de tu baño',
      subtitle: 'Suma o mejora un producto de higiene limpio',
      icon: 'droplet',
      target: 1,
      current: cleanedZones.includes('bano_skincare') ? 1 : 0,
      actionTab: 'pantry',
    },
    {
      id: 'compare_2',
      title: 'Compara 2 productos en el pasillo',
      subtitle: 'Usa el comparador Versus 1 vez',
      icon: 'columns',
      target: 1,
      current: week.compares || 0,
      actionTab: 'compare',
    },
    {
      id: 'cart_75',
      title: 'Lleva tu carro sobre 75 pts',
      subtitle: 'Arma tu lista con puntaje ≥ 75',
      icon: 'shopping-cart',
      target: 75,
      current: Math.min(75, Math.max(week.cartPeakScore || 0, cartScore || 0)),
      actionTab: 'list',
    },
  ];

  const selected = challenges[(Math.max(1, weekNum) - 1) % challenges.length];
  const progress = selected.target > 0 ? Math.min(1, selected.current / selected.target) : 0;

  return {
    id: selected.id,
    weekKey,
    title: selected.title,
    subtitle: selected.subtitle,
    icon: selected.icon,
    current: selected.current,
    target: selected.target,
    progress,
    completed: selected.current >= selected.target,
    actionTab: selected.actionTab,
  };
}

function computeAverageScore(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  let total = 0;
  let count = 0;
  for (const item of items) {
    if (typeof item?.score100 === 'number' && Number.isFinite(item.score100)) {
      total += item.score100;
      count += 1;
    }
  }
  return count > 0 ? Math.round(total / count) : null;
}

function pruneBoundedMap(mapObj, maxKeys) {
  const keys = Object.keys(mapObj || {});
  if (keys.length <= maxKeys) return mapObj;
  const sorted = keys.sort();
  const kept = sorted.slice(sorted.length - maxKeys);
  const next = {};
  for (const key of kept) {
    next[key] = mapObj[key];
  }
  return next;
}

class HabitService {
  constructor() {
    this._cache = null;
    this._loadPromise = null;
    this._lastUserProfile = null;
    this._listeners = new Set();
  }

  _buildMonthlyRecapInternal(raw, userProfile = null, historyItems = [], now = new Date()) {
    const monthKey = getMonthKey(now);
    const monthLabel = formatMonthLabelEs(monthKey);
    const monthEntry = raw.monthlyActivity[monthKey] || createEmptyMonthEntry(raw.baselineHouseScore);

    const analyzedSet = new Set(monthEntry.analyzedBarcodes || []);
    const cleanSet = new Set(monthEntry.cleanBarcodes || []);

    for (const item of raw.pantry || []) {
      const code = extractProductId(item);
      if (!code) continue;
      if (typeof item.updatedAt === 'string' && item.updatedAt.startsWith(monthKey)) {
        analyzedSet.add(code);
        if (item.verdict === 'good') {
          cleanSet.add(code);
        }
      }
    }

    if (Array.isArray(historyItems)) {
      for (const h of historyItems) {
        const code = extractProductId(h);
        if (!code) continue;
        const ts = typeof h.timestamp === 'string' ? h.timestamp : h.updatedAt || '';
        if (!ts || ts.startsWith(monthKey)) {
          analyzedSet.add(code);
          if (h.status === 'good' || h.verdict === 'good') {
            cleanSet.add(code);
          }
        }
      }
    }

    const monthSwaps = (raw.swapsLog || []).filter(
      (s) => s && (s.monthKey === monthKey || (typeof s.createdAt === 'string' && s.createdAt.startsWith(monthKey)))
    );

    const swapsCount = Math.max(monthEntry.swapsCount || 0, monthSwaps.length);
    const swapsAvoidedSum = monthSwaps.reduce((acc, s) => acc + (Number(s.avoidedRisks) || 0), 0);
    const avoidedRisksCount = Math.max(monthEntry.avoidedRisks || 0, swapsAvoidedSum);

    const analyzedCount = analyzedSet.size;
    const cleanPercent =
      analyzedCount > 0 ? Math.min(100, Math.round((cleanSet.size / analyzedCount) * 100)) : 0;

    const houseScore = computeAverageScore(raw.pantry);
    const baseline =
      typeof monthEntry.baselineHouseScore === 'number'
        ? monthEntry.baselineHouseScore
        : raw.baselineHouseScore;
    const scoreImprovement =
      houseScore !== null && typeof baseline === 'number' ? houseScore - baseline : 0;

    const { currentStreakWeeks } = computeWeeklyStreak(raw.weeklyActivity, raw.bestStreakWeeks, now);

    const lines = [
      `Resumen de ${monthLabel} · SaludAppble`,
      `• ${analyzedCount} ${analyzedCount === 1 ? 'producto analizado' : 'productos analizados'} (${cleanPercent}% limpios)`,
      `• ${swapsCount} ${swapsCount === 1 ? 'cambio inteligente' : 'cambios inteligentes'}`,
      `• ${avoidedRisksCount} ${avoidedRisksCount === 1 ? 'riesgo evitado' : 'riesgos evitados'}`,
    ];
    if (houseScore !== null) {
      const deltaStr =
        scoreImprovement > 0
          ? ` (+${scoreImprovement} pts)`
          : scoreImprovement < 0
            ? ` (${scoreImprovement} pts)`
            : '';
      lines.push(`• Score de Casa: ${houseScore}/100${deltaStr}`);
    }
    if (currentStreakWeeks > 0) {
      lines.push(
        `• Racha activa: ${currentStreakWeeks} ${currentStreakWeeks === 1 ? 'semana' : 'semanas'}`
      );
    }
    lines.push('Mejora tu despensa con SaludAppble');

    return {
      monthLabel,
      analyzedCount,
      cleanPercent,
      swapsCount,
      avoidedRisksCount,
      scoreImprovement,
      streakWeeks: currentStreakWeeks,
      shareText: lines.join('\n'),
    };
  }

  _buildStatePayload(raw, userProfile = null, now = new Date()) {
    const safeRaw = raw || createEmptyRawState();
    const pantry = (safeRaw.pantry || []).slice();
    const shoppingList = (safeRaw.shoppingList || []).slice();
    const swapsLog = (safeRaw.swapsLog || []).slice();

    const houseScore = computeAverageScore(pantry);
    const houseScoreDelta =
      houseScore !== null && typeof safeRaw.baselineHouseScore === 'number'
        ? houseScore - safeRaw.baselineHouseScore
        : 0;
    const cartScore = computeAverageScore(shoppingList);

    const { currentStreakWeeks, bestStreakWeeks, recentWeeks } = computeWeeklyStreak(
      safeRaw.weeklyActivity || {},
      safeRaw.bestStreakWeeks || 0,
      now
    );

    const shoppingCheckedCount = shoppingList.filter((item) => Boolean(item.checked)).length;
    const shoppingPendingCount = shoppingList.length - shoppingCheckedCount;
    const totalSwaps = swapsLog.length;
    const avoidedRisksTotal = swapsLog.reduce(
      (sum, entry) => sum + (Number(entry?.avoidedRisks) || 0),
      0
    );

    const weeklyChallenge = buildWeeklyChallenge(safeRaw.weeklyActivity || {}, cartScore, now);
    const monthlyRecap = this._buildMonthlyRecapInternal(
      safeRaw,
      userProfile || this._lastUserProfile,
      [],
      now
    );

    return {
      pantry,
      shoppingList,
      swapsLog,
      weeklyActivity: { ...(safeRaw.weeklyActivity || {}) },
      monthlyActivity: { ...(safeRaw.monthlyActivity || {}) },
      baselineHouseScore: safeRaw.baselineHouseScore,
      stats: {
        houseScore,
        houseScoreDelta,
        cartScore,
        currentStreakWeeks,
        bestStreakWeeks,
        recentWeeks,
        totalSwaps,
        avoidedRisksTotal,
        pantryCount: pantry.length,
        shoppingPendingCount,
        shoppingCheckedCount,
        weeklyChallenge,
        monthlyRecap,
      },
    };
  }

  _notify(payload) {
    for (const listener of Array.from(this._listeners)) {
      try {
        listener(payload);
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[HabitService] Listener error:', err);
        }
      }
    }
  }

  async _ensureLoaded() {
    if (this._cache) {
      return this._cache;
    }
    if (this._loadPromise) {
      return this._loadPromise;
    }

    this._loadPromise = (async () => {
      try {
        const stored = await AsyncStorage.getItem(HABIT_STORAGE_KEY);
        if (!stored) {
          this._cache = createEmptyRawState();
        } else {
          const parsed = JSON.parse(stored);
          this._cache = sanitizeRawState(parsed);
        }
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[HabitService] Failed loading habit state:', err);
        }
        this._cache = createEmptyRawState();
      } finally {
        this._loadPromise = null;
      }
      return this._cache;
    })();

    return this._loadPromise;
  }

  async _persistAndNotify(userProfile = null) {
    const raw = this._cache || createEmptyRawState();
    const { bestStreakWeeks } = computeWeeklyStreak(raw.weeklyActivity, raw.bestStreakWeeks);
    raw.bestStreakWeeks = bestStreakWeeks;
    raw.weeklyActivity = pruneBoundedMap(raw.weeklyActivity, MAX_WEEKLY_HISTORY);
    raw.monthlyActivity = pruneBoundedMap(raw.monthlyActivity, MAX_MONTHLY_HISTORY);

    try {
      await AsyncStorage.setItem(HABIT_STORAGE_KEY, JSON.stringify(raw));
    } catch (err) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[HabitService] Failed saving habit state:', err);
      }
    }

    const payload = this._buildStatePayload(raw, userProfile || this._lastUserProfile);
    this._notify(payload);
    return payload;
  }

  _ensureWeekEntry(raw, now = new Date()) {
    const weekKey = getIsoWeekKey(now);
    const nowIso = now.toISOString();
    if (!raw.weeklyActivity[weekKey]) {
      raw.weeklyActivity[weekKey] = createEmptyWeekEntry(nowIso);
    }
    return { weekKey, week: raw.weeklyActivity[weekKey] };
  }

  _ensureMonthEntry(raw, now = new Date()) {
    const monthKey = getMonthKey(now);
    if (!raw.monthlyActivity[monthKey]) {
      const currentHouse = computeAverageScore(raw.pantry);
      raw.monthlyActivity[monthKey] = createEmptyMonthEntry(
        currentHouse !== null ? currentHouse : raw.baselineHouseScore
      );
    }
    return { monthKey, month: raw.monthlyActivity[monthKey] };
  }

  _recordMonthBarcode(month, barcode, isClean) {
    const code = String(barcode || '').trim();
    if (!code) return;
    if (!month.analyzedBarcodes.includes(code)) {
      month.analyzedBarcodes.unshift(code);
      if (month.analyzedBarcodes.length > MAX_MONTHLY_BARCODES) {
        month.analyzedBarcodes = month.analyzedBarcodes.slice(0, MAX_MONTHLY_BARCODES);
      }
    }
    if (isClean && !month.cleanBarcodes.includes(code)) {
      month.cleanBarcodes.unshift(code);
      if (month.cleanBarcodes.length > MAX_MONTHLY_BARCODES) {
        month.cleanBarcodes = month.cleanBarcodes.slice(0, MAX_MONTHLY_BARCODES);
      }
    }
  }

  subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {};
    }
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  async getState(userProfile = null) {
    if (userProfile) {
      this._lastUserProfile = userProfile;
    }
    const raw = await this._ensureLoaded();
    return this._buildStatePayload(raw, userProfile || this._lastUserProfile);
  }

  async recomputeWithProfile(userProfile = null) {
    this._lastUserProfile = userProfile;
    const raw = await this._ensureLoaded();
    let changed = false;

    raw.pantry = raw.pantry.map((item) => {
      const nextSnap = buildProductSnapshot(item, userProfile);
      if (
        nextSnap.score100 !== item.score100 ||
        nextSnap.verdict !== item.verdict ||
        nextSnap.profileAlertsCount !== item.profileAlertsCount ||
        nextSnap.sealsCount !== item.sealsCount ||
        nextSnap.pantryZone !== item.pantryZone
      ) {
        changed = true;
      }
      return {
        ...nextSnap,
        addedAt: item.addedAt || nextSnap.updatedAt,
        updatedAt: item.updatedAt || nextSnap.updatedAt,
      };
    });

    raw.shoppingList = raw.shoppingList.map((item) => {
      if (!item.isLinkedProduct) return item;
      const sourceObj = item.productSnapshot || item;
      const nextSnap = buildProductSnapshot(sourceObj, userProfile);
      if (
        nextSnap.score100 !== item.score100 ||
        nextSnap.verdict !== item.verdict ||
        nextSnap.profileAlertsCount !== item.profileAlertsCount ||
        nextSnap.sealsCount !== item.sealsCount
      ) {
        changed = true;
      }
      return {
        ...item,
        category: nextSnap.category,
        subCategory: nextSnap.subCategory,
        pantryZone: nextSnap.pantryZone,
        score100: nextSnap.score100,
        verdict: nextSnap.verdict,
        verdictLabel: nextSnap.verdictLabel,
        profileAlertsCount: nextSnap.profileAlertsCount,
        sealsCount: nextSnap.sealsCount,
        isVerified: nextSnap.isVerified,
        productSnapshot: nextSnap,
      };
    });

    if (changed) {
      return this._persistAndNotify(userProfile);
    }

    const payload = this._buildStatePayload(raw, userProfile);
    this._notify(payload);
    return payload;
  }

  isInPantry(barcode) {
    const target = extractProductId(barcode);
    if (!target || !this._cache) return false;
    return this._cache.pantry.some(
      (item) => String(item.barcode || '') === target || String(item.id || '') === target
    );
  }

  isInShoppingList(barcode) {
    const target = extractProductId(barcode);
    if (!target || !this._cache) return false;
    return this._cache.shoppingList.some(
      (item) => String(item.barcode || '') === target || String(item.id || '') === target
    );
  }

  async addToPantry(product, userProfile = null, options = {}) {
    if (!product || typeof product !== 'object') {
      return this.getState(userProfile);
    }
    const effectiveProfile = userProfile ?? this._lastUserProfile;
    const raw = await this._ensureLoaded();
    const now = new Date();
    const nowIso = now.toISOString();
    const snapshot = buildProductSnapshot(product, effectiveProfile);
    const targetId = extractProductId(snapshot);
    if (!targetId) {
      return this._buildStatePayload(raw, effectiveProfile);
    }

    const existingIdx = raw.pantry.findIndex(
      (item) => String(item.barcode || '') === targetId || String(item.id || '') === targetId
    );
    const pantryRecord = {
      ...snapshot,
      pantryZone: options?.pantryZone && PANTRY_ZONES.includes(options.pantryZone)
        ? options.pantryZone
        : snapshot.pantryZone,
      addedAt: existingIdx >= 0 ? raw.pantry[existingIdx].addedAt || nowIso : nowIso,
      updatedAt: nowIso,
    };

    if (existingIdx >= 0) {
      raw.pantry.splice(existingIdx, 1);
    }
    raw.pantry.unshift(pantryRecord);
    raw.pantry = raw.pantry.slice(0, MAX_PANTRY_ITEMS);

    const newHouseScore = computeAverageScore(raw.pantry);
    if (raw.baselineHouseScore === null && newHouseScore !== null) {
      raw.baselineHouseScore = newHouseScore;
    }

    const { week } = this._ensureWeekEntry(raw, now);
    week.pantryAdds += 1;
    week.active = true;
    week.updatedAt = nowIso;
    if (pantryRecord.verdict === 'good' && !week.cleanedZones.includes(pantryRecord.pantryZone)) {
      week.cleanedZones.push(pantryRecord.pantryZone);
    }

    const { month } = this._ensureMonthEntry(raw, now);
    if (month.baselineHouseScore === null && newHouseScore !== null) {
      month.baselineHouseScore = newHouseScore;
    }
    this._recordMonthBarcode(month, targetId, pantryRecord.verdict === 'good');

    return this._persistAndNotify(effectiveProfile);
  }

  async removeFromPantry(barcode) {
    const target = extractProductId(barcode);
    const raw = await this._ensureLoaded();
    if (!target) {
      return this._buildStatePayload(raw, this._lastUserProfile);
    }
    raw.pantry = raw.pantry.filter(
      (item) => String(item.barcode || '') !== target && String(item.id || '') !== target
    );
    return this._persistAndNotify(this._lastUserProfile);
  }

  async togglePantry(product, userProfile = null) {
    const target = extractProductId(product);
    await this._ensureLoaded();
    if (!target) {
      const state = await this.getState(userProfile);
      return { added: false, state };
    }
    if (this.isInPantry(target)) {
      const state = await this.removeFromPantry(target);
      return { added: false, state };
    }
    const state = await this.addToPantry(product, userProfile);
    return { added: true, state };
  }

  async addToShoppingList(productOrText, userProfile = null) {
    const effectiveProfile = userProfile ?? this._lastUserProfile;
    const raw = await this._ensureLoaded();
    const now = new Date();
    const nowIso = now.toISOString();

    if (typeof productOrText === 'string') {
      const text = productOrText.trim();
      if (!text) {
        return this._buildStatePayload(raw, effectiveProfile);
      }
      const normName = normalizeKeyText(text);
      const existingIdx = raw.shoppingList.findIndex(
        (item) => !item.isLinkedProduct && normalizeKeyText(item.name) === normName
      );

      if (existingIdx >= 0) {
        const existing = raw.shoppingList[existingIdx];
        raw.shoppingList.splice(existingIdx, 1);
        raw.shoppingList.unshift({
          ...existing,
          name: text,
          checked: false,
          updatedAt: nowIso,
        });
      } else {
        const slug = normName.replace(/\s+/g, '_').slice(0, 32) || 'item';
        const textItem = {
          id: `text_${slug}_${Date.now()}`,
          barcode: null,
          name: text,
          brand: null,
          category: 'general',
          subCategory: null,
          pantryZone: classifyPantryZone({ name: text }),
          image_url: null,
          checked: false,
          isLinkedProduct: false,
          score100: null,
          verdict: null,
          verdictLabel: null,
          profileAlertsCount: 0,
          sealsCount: 0,
          isVerified: false,
          productSnapshot: null,
          addedAt: nowIso,
          updatedAt: nowIso,
        };
        raw.shoppingList.unshift(textItem);
      }
    } else if (productOrText && typeof productOrText === 'object') {
      const snapshot = buildProductSnapshot(productOrText, effectiveProfile);
      const targetId = extractProductId(snapshot);
      if (!targetId) {
        return this._buildStatePayload(raw, effectiveProfile);
      }

      const existingIdx = raw.shoppingList.findIndex(
        (item) => String(item.barcode || '') === targetId || String(item.id || '') === targetId
      );
      const listItem = {
        id: targetId,
        barcode: snapshot.barcode,
        name: snapshot.name,
        brand: snapshot.brand,
        category: snapshot.category,
        subCategory: snapshot.subCategory,
        pantryZone: snapshot.pantryZone,
        image_url: snapshot.image_url,
        checked: false,
        isLinkedProduct: true,
        score100: snapshot.score100,
        verdict: snapshot.verdict,
        verdictLabel: snapshot.verdictLabel,
        profileAlertsCount: snapshot.profileAlertsCount,
        sealsCount: snapshot.sealsCount,
        isVerified: snapshot.isVerified,
        productSnapshot: snapshot,
        addedAt: existingIdx >= 0 ? raw.shoppingList[existingIdx].addedAt || nowIso : nowIso,
        updatedAt: nowIso,
      };

      if (existingIdx >= 0) {
        raw.shoppingList.splice(existingIdx, 1);
      }
      raw.shoppingList.unshift(listItem);
    } else {
      return this._buildStatePayload(raw, effectiveProfile);
    }

    raw.shoppingList = raw.shoppingList.slice(0, MAX_SHOPPING_ITEMS);

    const cartScore = computeAverageScore(raw.shoppingList);
    const { week } = this._ensureWeekEntry(raw, now);
    week.active = true;
    week.updatedAt = nowIso;
    if (cartScore !== null) {
      week.cartPeakScore = Math.max(week.cartPeakScore || 0, cartScore);
    }

    return this._persistAndNotify(effectiveProfile);
  }

  async toggleShoppingItemChecked(itemId) {
    const target = extractProductId(itemId);
    const raw = await this._ensureLoaded();
    if (!target) {
      return this._buildStatePayload(raw, this._lastUserProfile);
    }
    const nowIso = new Date().toISOString();
    raw.shoppingList = raw.shoppingList.map((item) => {
      if (String(item.id || '') === target || String(item.barcode || '') === target) {
        return {
          ...item,
          checked: !item.checked,
          updatedAt: nowIso,
        };
      }
      return item;
    });
    return this._persistAndNotify(this._lastUserProfile);
  }

  async removeShoppingItem(itemId) {
    const target = extractProductId(itemId);
    const raw = await this._ensureLoaded();
    if (!target) {
      return this._buildStatePayload(raw, this._lastUserProfile);
    }
    raw.shoppingList = raw.shoppingList.filter(
      (item) => String(item.id || '') !== target && String(item.barcode || '') !== target
    );
    return this._persistAndNotify(this._lastUserProfile);
  }

  async clearCheckedShoppingItems() {
    const raw = await this._ensureLoaded();
    raw.shoppingList = raw.shoppingList.filter((item) => !item.checked);
    return this._persistAndNotify(this._lastUserProfile);
  }

  async moveCheckedToPantry(userProfile = null) {
    const effectiveProfile = userProfile ?? this._lastUserProfile;
    const raw = await this._ensureLoaded();
    const checkedItems = raw.shoppingList.filter((item) => Boolean(item.checked));

    if (checkedItems.length === 0) {
      const state = this._buildStatePayload(raw, effectiveProfile);
      return { movedCount: 0, scoreDelta: 0, state };
    }

    const prevHouseScore = computeAverageScore(raw.pantry);
    const now = new Date();
    const nowIso = now.toISOString();
    const { week } = this._ensureWeekEntry(raw, now);
    const { month } = this._ensureMonthEntry(raw, now);

    let movedCount = 0;

    for (const item of checkedItems) {
      const sourceObj = item.productSnapshot || {
        id: item.id,
        barcode: item.barcode || item.id,
        name: item.name,
        brand: item.brand || 'Lista personal',
        category: item.category || 'general',
        subCategory: item.subCategory || null,
        image_url: item.image_url || null,
      };
      const snapshot = buildProductSnapshot(sourceObj, effectiveProfile);
      const targetId = extractProductId(snapshot);
      if (!targetId) continue;

      const existingIdx = raw.pantry.findIndex(
        (p) => String(p.barcode || '') === targetId || String(p.id || '') === targetId
      );
      const pantryRecord = {
        ...snapshot,
        addedAt: existingIdx >= 0 ? raw.pantry[existingIdx].addedAt || nowIso : nowIso,
        updatedAt: nowIso,
      };

      if (existingIdx >= 0) {
        raw.pantry.splice(existingIdx, 1);
      }
      raw.pantry.unshift(pantryRecord);
      movedCount += 1;

      if (pantryRecord.verdict === 'good' && !week.cleanedZones.includes(pantryRecord.pantryZone)) {
        week.cleanedZones.push(pantryRecord.pantryZone);
      }
      this._recordMonthBarcode(month, targetId, pantryRecord.verdict === 'good');
    }

    raw.pantry = raw.pantry.slice(0, MAX_PANTRY_ITEMS);
    raw.shoppingList = raw.shoppingList.filter((item) => !item.checked);

    const newHouseScore = computeAverageScore(raw.pantry);
    if (raw.baselineHouseScore === null && newHouseScore !== null) {
      raw.baselineHouseScore = prevHouseScore !== null ? prevHouseScore : newHouseScore;
    }
    if (month.baselineHouseScore === null && newHouseScore !== null) {
      month.baselineHouseScore = prevHouseScore !== null ? prevHouseScore : newHouseScore;
    }

    week.pantryAdds += movedCount;
    week.active = true;
    week.updatedAt = nowIso;

    const scoreDelta =
      prevHouseScore !== null && newHouseScore !== null ? newHouseScore - prevHouseScore : 0;
    const state = await this._persistAndNotify(effectiveProfile);

    return { movedCount, scoreDelta, state };
  }

  async recordSwap(oldProduct, newProduct, userProfile = null) {
    const effectiveProfile = userProfile ?? this._lastUserProfile;
    const raw = await this._ensureLoaded();
    if (!oldProduct || !newProduct) {
      const state = this._buildStatePayload(raw, effectiveProfile);
      return { swap: null, state };
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const oldScore = computeProductHealthScore(oldProduct, effectiveProfile);
    const newScore = computeProductHealthScore(newProduct, effectiveProfile);
    const oldSnapshot = buildProductSnapshot(oldProduct, effectiveProfile);
    const newSnapshot = buildProductSnapshot(newProduct, effectiveProfile);

    const oldId = extractProductId(oldSnapshot);
    const newId = extractProductId(newSnapshot);

    const prevHouseScore = computeAverageScore(raw.pantry);
    if (raw.baselineHouseScore === null) {
      raw.baselineHouseScore = prevHouseScore !== null ? prevHouseScore : oldScore.score100;
    }

    // Replace in pantry if old product exists there
    let replacedAny = false;
    const pantryOldIdx = oldId
      ? raw.pantry.findIndex(
          (item) => String(item.barcode || '') === oldId || String(item.id || '') === oldId
        )
      : -1;
    const pantryNewIdx = newId
      ? raw.pantry.findIndex(
          (item) => String(item.barcode || '') === newId || String(item.id || '') === newId
        )
      : -1;

    const newPantryRecord = {
      ...newSnapshot,
      addedAt: pantryNewIdx >= 0 ? raw.pantry[pantryNewIdx].addedAt || nowIso : nowIso,
      updatedAt: nowIso,
    };

    if (pantryOldIdx >= 0) {
      replacedAny = true;
      raw.pantry = raw.pantry.filter(
        (item) =>
          String(item.barcode || '') !== oldId &&
          String(item.id || '') !== oldId &&
          String(item.barcode || '') !== newId &&
          String(item.id || '') !== newId
      );
      raw.pantry.unshift(newPantryRecord);
    }

    // Replace in shoppingList if old product exists there
    const listOldIdx = oldId
      ? raw.shoppingList.findIndex(
          (item) => String(item.barcode || '') === oldId || String(item.id || '') === oldId
        )
      : -1;
    if (listOldIdx >= 0) {
      replacedAny = true;
      const oldListItem = raw.shoppingList[listOldIdx];
      raw.shoppingList = raw.shoppingList.filter(
        (item) =>
          String(item.barcode || '') !== oldId &&
          String(item.id || '') !== oldId &&
          String(item.barcode || '') !== newId &&
          String(item.id || '') !== newId
      );
      raw.shoppingList.unshift({
        id: newId,
        barcode: newSnapshot.barcode,
        name: newSnapshot.name,
        brand: newSnapshot.brand,
        category: newSnapshot.category,
        subCategory: newSnapshot.subCategory,
        pantryZone: newSnapshot.pantryZone,
        image_url: newSnapshot.image_url,
        checked: Boolean(oldListItem?.checked),
        isLinkedProduct: true,
        score100: newSnapshot.score100,
        verdict: newSnapshot.verdict,
        verdictLabel: newSnapshot.verdictLabel,
        profileAlertsCount: newSnapshot.profileAlertsCount,
        sealsCount: newSnapshot.sealsCount,
        isVerified: newSnapshot.isVerified,
        productSnapshot: newSnapshot,
        addedAt: oldListItem?.addedAt || nowIso,
        updatedAt: nowIso,
      });
    }

    // If old product wasn't in pantry or shoppingList, add the healthier choice to pantry
    if (!replacedAny) {
      raw.pantry = raw.pantry.filter(
        (item) => String(item.barcode || '') !== newId && String(item.id || '') !== newId
      );
      raw.pantry.unshift(newPantryRecord);
    }

    raw.pantry = raw.pantry.slice(0, MAX_PANTRY_ITEMS);
    raw.shoppingList = raw.shoppingList.slice(0, MAX_SHOPPING_ITEMS);

    const oldRisks =
      (oldScore.sealsCount || 0) +
      (oldScore.profileAlertsCount || 0) +
      (oldScore.badIngredientsCount || 0);
    const newRisks =
      (newScore.sealsCount || 0) +
      (newScore.profileAlertsCount || 0) +
      (newScore.badIngredientsCount || 0);
    const riskDiff = Math.max(0, oldRisks - newRisks);
    const scoreDelta = newScore.score100 - oldScore.score100;
    const avoidedRisks = riskDiff > 0 ? riskDiff : scoreDelta > 0 ? 1 : 0;

    const { weekKey, week } = this._ensureWeekEntry(raw, now);
    const { monthKey, month } = this._ensureMonthEntry(raw, now);

    const swap = {
      id: `swap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: nowIso,
      weekKey,
      monthKey,
      pantryZone: newSnapshot.pantryZone,
      oldProduct: oldSnapshot,
      newProduct: newSnapshot,
      fromName: oldSnapshot.name,
      toName: newSnapshot.name,
      fromScore: oldScore.score100,
      toScore: newScore.score100,
      scoreDelta,
      avoidedRisks,
    };

    raw.swapsLog.unshift(swap);
    raw.swapsLog = raw.swapsLog.slice(0, MAX_SWAPS_LOG);

    week.swaps += 1;
    week.active = true;
    week.updatedAt = nowIso;
    if (newScore.verdict === 'good' && !week.cleanedZones.includes(newSnapshot.pantryZone)) {
      week.cleanedZones.push(newSnapshot.pantryZone);
    }
    const cartScore = computeAverageScore(raw.shoppingList);
    if (cartScore !== null) {
      week.cartPeakScore = Math.max(week.cartPeakScore || 0, cartScore);
    }

    month.swapsCount += 1;
    month.avoidedRisks += avoidedRisks;
    if (month.baselineHouseScore === null) {
      month.baselineHouseScore = prevHouseScore !== null ? prevHouseScore : oldScore.score100;
    }
    if (oldId) {
      this._recordMonthBarcode(month, oldId, oldScore.verdict === 'good');
    }
    if (newId) {
      this._recordMonthBarcode(month, newId, newScore.verdict === 'good');
    }

    const state = await this._persistAndNotify(effectiveProfile);
    return { swap, state };
  }

  async recordActivity(type, meta = {}) {
    const raw = await this._ensureLoaded();
    const now = meta?.date ? new Date(meta.date) : new Date();
    const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
    const nowIso = safeNow.toISOString();

    const { week } = this._ensureWeekEntry(raw, safeNow);
    const { month } = this._ensureMonthEntry(raw, safeNow);

    switch (type) {
      case 'scan':
        week.scans += 1;
        break;
      case 'compare':
        week.compares += 1;
        break;
      case 'view':
        week.views += 1;
        break;
      case 'swap':
        week.swaps += 1;
        break;
      case 'pantry_add':
        week.pantryAdds += 1;
        break;
      case 'cart_update': {
        const liveCart =
          typeof meta?.cartScore === 'number'
            ? meta.cartScore
            : computeAverageScore(raw.shoppingList);
        if (liveCart !== null) {
          week.cartPeakScore = Math.max(week.cartPeakScore || 0, liveCart);
        }
        break;
      }
      default:
        break;
    }

    week.active = true;
    week.updatedAt = nowIso;

    if (
      (type === 'pantry_add' || type === 'swap') &&
      meta?.verdict === 'good' &&
      meta?.pantryZone &&
      PANTRY_ZONES.includes(meta.pantryZone) &&
      !week.cleanedZones.includes(meta.pantryZone)
    ) {
      week.cleanedZones.push(meta.pantryZone);
    }

    if (meta?.barcode) {
      this._recordMonthBarcode(month, meta.barcode, meta.verdict === 'good');
    }
    if (meta?.barcodeA) {
      this._recordMonthBarcode(month, meta.barcodeA, meta.verdictA === 'good');
    }
    if (meta?.barcodeB) {
      this._recordMonthBarcode(month, meta.barcodeB, meta.verdictB === 'good');
    }

    return this._persistAndNotify(this._lastUserProfile);
  }

  getMonthlyRecap(userProfile = null, historyItems = []) {
    const raw = this._cache || createEmptyRawState();
    return this._buildMonthlyRecapInternal(
      raw,
      userProfile || this._lastUserProfile,
      historyItems,
      new Date()
    );
  }
}

export default new HabitService();
