/**
 * compareProducts - Pure deterministic 1-to-1 product comparison & WhatsApp share utilities.
 *
 * Uses `computeProductHealthScore` (HabitService) and `AIService.getIngredientStatus`
 * as the single source of truth so CompareScreen, ProductDetailsScreen, and IngredientDetailsScreen
 * never disagree.
 */
import AIService from '../services/AIService';
import { computeProductHealthScore } from '../services/HabitService';

const COSMETIC_IRRITANT_PATTERNS = [
  'parfum',
  'fragrance',
  'fragancia',
  'perfume',
  'limonene',
  'linalool',
  'citronellol',
  'geraniol',
  'eugenol',
  'cinnamal',
  'coumarin',
  'citral',
  'hexyl cinnamal',
  'benzyl salicylate',
  'sodium lauryl sulfate',
  'sodium laureth sulfate',
  'ammonium lauryl sulfate',
  'lauril sulfato de sodio',
  'sls',
  'sles',
  'alcohol denat',
  'denatured alcohol',
  'sd alcohol',
  'isopropyl alcohol',
  'ethanol',
  'etanol',
  'methylisothiazolinone',
  'methylchloroisothiazolinone',
  'formaldehyde',
  'formaldehido',
  'dmdm hydantoin',
  'paraben',
  'parabeno',
  'methylparaben',
  'propylparaben',
  'butylparaben',
  'aluminum chlorohydrate',
  'aluminum zirconium',
  'clorhidrato de aluminio',
  'menthol',
  'mentol',
  'peppermint',
  'mentha piperita',
];

const FATTY_ALCOHOL_SAFE = [
  'cetyl alcohol',
  'cetearyl alcohol',
  'stearyl alcohol',
  'behenyl alcohol',
  'alcohol cetilico',
  'alcohol cetoestearilico',
  'alcohol estearilico',
];

function normalizeText(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWord(normText, phrase) {
  if (!normText || !phrase) return false;
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(phrase)}(?:$|[^a-z0-9])`, 'i').test(normText);
}

function matchesAny(normText, phrases) {
  if (!normText) return false;
  return phrases.some((p) => hasWord(normText, p));
}

function parseNumeric(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.replace(',', '.'));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function clamp01(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function formatDecimal(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}

function cleanBrand(brand) {
  if (!brand || typeof brand !== 'string') return '';
  const trimmed = brand.trim();
  const norm = normalizeText(trimmed);
  if (!trimmed || norm === 'marca desconocida' || norm === 'unknown' || norm === 'sin marca') {
    return '';
  }
  return trimmed;
}

function extractNutrition(product) {
  const info = product?.details?.nutritionalInfo;
  if (!info || typeof info !== 'object') {
    return {
      hasData: false,
      calories: null,
      sugar: null,
      saturatedFat: null,
      sodiumMg: null,
      proteins: null,
      fiber: null,
    };
  }

  const calories = parseNumeric(info.calories ?? info.energyKcal ?? info.energy_kcal);
  const sugar = parseNumeric(info.sugar ?? info.sugars);
  const saturatedFat = parseNumeric(info.saturatedFat ?? info.saturated_fat);
  const proteins = parseNumeric(info.proteins ?? info.protein);
  const fiber = parseNumeric(info.fiber ?? info.fibre);
  const salt = parseNumeric(info.salt);

  let sodiumMg = parseNumeric(info.sodiumMg ?? info.sodium_mg);
  if (sodiumMg === null) {
    const sodiumRaw = parseNumeric(info.sodium);
    if (sodiumRaw !== null) {
      sodiumMg = sodiumRaw > 40 ? sodiumRaw : sodiumRaw * 1000;
    } else if (salt !== null) {
      sodiumMg = salt * 393.4;
    }
  }

  const vals = [calories, sugar, saturatedFat, sodiumMg, proteins, fiber];
  const hasAny = vals.some((v) => v !== null);
  const allZero = hasAny && vals.every((v) => v === null || v === 0);
  const nameNorm = normalizeText(product?.name || '');
  const isWaterOrZero =
    hasWord(nameNorm, 'agua') ||
    hasWord(nameNorm, 'water') ||
    product?.subCategory === 'water' ||
    product?.category === 'suplemento';

  return {
    hasData: hasAny && (!allZero || isWaterOrZero),
    calories,
    sugar,
    saturatedFat,
    sodiumMg: sodiumMg !== null ? Math.round(sodiumMg) : null,
    proteins,
    fiber,
  };
}

function analyzeSide(product, userProfile) {
  const safeProduct = product && typeof product === 'object' ? product : { id: '', name: 'Producto', category: 'general' };
  const scoreData = computeProductHealthScore(safeProduct, userProfile);
  const category = scoreData.category || AIService.resolveCategory(safeProduct);

  const rawIngredients =
    (Array.isArray(safeProduct.details?.ingredients) && safeProduct.details.ingredients.length > 0
      ? safeProduct.details.ingredients
      : null) ||
    (Array.isArray(safeProduct.ingredientsSample) && safeProduct.ingredientsSample.length > 0
      ? safeProduct.ingredientsSample
      : null) ||
    safeProduct.ingredients ||
    [];

  const ingredients = [];
  const seenIng = new Set();
  if (Array.isArray(rawIngredients)) {
    for (const item of rawIngredients) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (seenIng.has(lower)) continue;
      seenIng.add(lower);
      ingredients.push(trimmed);
    }
  }

  let goodCount = 0;
  let badCount = 0;
  let neutralCount = 0;
  let fragranceOrIrritantsCount = 0;

  for (const ing of ingredients) {
    const status = AIService.getIngredientStatus(ing, category);
    if (status === 'good') goodCount += 1;
    else if (status === 'bad') badCount += 1;
    else neutralCount += 1;

    const norm = normalizeText(ing);
    if (!matchesAny(norm, FATTY_ALCOHOL_SAFE)) {
      if (matchesAny(norm, COSMETIC_IRRITANT_PATTERNS) || norm === 'alcohol') {
        fragranceOrIrritantsCount += 1;
      }
    }
  }

  // Also count concerning E-codes in explicit additives list not already present
  const additives = Array.isArray(safeProduct.additives) ? safeProduct.additives : [];
  for (const code of additives) {
    if (typeof code !== 'string' || !code.trim()) continue;
    if (AIService.getIngredientStatus(code, category) === 'bad') {
      const normCode = normalizeText(code);
      const alreadyCounted = ingredients.some((ing) => normalizeText(ing).includes(normCode));
      if (!alreadyCounted) {
        badCount += 1;
      }
    }
  }

  const declaredActives = Array.isArray(safeProduct.details?.activeIngredients)
    ? safeProduct.details.activeIngredients.filter(Boolean)
    : [];

  const activesCount = Math.max(declaredActives.length, goodCount);
  const nutrition = extractNutrition(safeProduct);

  return {
    product: safeProduct,
    id: String(safeProduct.id || safeProduct.barcode || ''),
    barcode: String(safeProduct.barcode || safeProduct.id || ''),
    name: String(safeProduct.name || 'Producto').trim(),
    brand: String(safeProduct.brand || 'Marca desconocida').trim(),
    category,
    pantryZone: scoreData.pantryZone,
    score100: scoreData.score100,
    verdict: scoreData.verdict,
    verdictLabel: scoreData.verdictLabel,
    baseScore5: scoreData.baseScore5,
    isVerified: Boolean(scoreData.isVerified),
    sealsCount: scoreData.sealsCount || 0,
    seals: Array.isArray(scoreData.seals) ? scoreData.seals : [],
    profileAlerts: Array.isArray(scoreData.profileAlerts) ? scoreData.profileAlerts : [],
    profileAlertsCount: scoreData.profileAlertsCount || 0,
    totalIngredientsCount: ingredients.length,
    goodIngredientsCount: goodCount,
    badIngredientsCount: badCount,
    neutralIngredientsCount: neutralCount,
    fragranceOrIrritantsCount,
    activesCount,
    declaredActivesCount: declaredActives.length,
    nutrition,
    scoreData,
  };
}

function resolveComparisonMode(catA, catB) {
  const isBeauty = (c) => c === 'higiene' || c === 'cosmetico';
  const isSupp = (c) => c === 'suplemento';
  const isFood = (c) => c === 'alimento' || c === 'bebida';

  if (isBeauty(catA) && isBeauty(catB)) return 'beauty';
  if (isSupp(catA) && isSupp(catB)) return 'supplement';
  if (isFood(catA) || isFood(catB)) return 'food';
  if (isBeauty(catA) || isBeauty(catB)) return 'beauty';
  if (isSupp(catA) || isSupp(catB)) return 'supplement';
  return 'food';
}

function compareLowerWins(valA, valB) {
  if (valA === null || valB === null) return 'tie';
  if (valA < valB) return 'left';
  if (valB < valA) return 'right';
  return 'tie';
}

function compareHigherWins(valA, valB) {
  if (valA === null || valB === null) return 'tie';
  if (valA > valB) return 'left';
  if (valB > valA) return 'right';
  return 'tie';
}

function proportionalBars(valA, valB, { zeroFloor = 0.08 } = {}) {
  const numA = typeof valA === 'number' && Number.isFinite(valA) ? Math.max(0, valA) : null;
  const numB = typeof valB === 'number' && Number.isFinite(valB) ? Math.max(0, valB) : null;

  const maxVal = Math.max(numA ?? 0, numB ?? 0);
  if (maxVal <= 0) {
    return {
      leftBar: numA === null ? 0 : zeroFloor,
      rightBar: numB === null ? 0 : zeroFloor,
    };
  }

  return {
    leftBar: numA === null ? 0 : numA === 0 ? zeroFloor : clamp01(Math.max(zeroFloor, numA / maxVal)),
    rightBar: numB === null ? 0 : numB === 0 ? zeroFloor : clamp01(Math.max(zeroFloor, numB / maxVal)),
  };
}

function buildProfileCompatibilityBar(alertsCount) {
  if (alertsCount <= 0) return 1;
  if (alertsCount === 1) return 0.52;
  if (alertsCount === 2) return 0.28;
  return 0.14;
}

function buildIngredientCleanBar(side) {
  if (side.totalIngredientsCount === 0) return 0;
  const badRatio = side.badIngredientsCount / side.totalIngredientsCount;
  const goodRatio = side.goodIngredientsCount / side.totalIngredientsCount;
  return clamp01(Math.max(0.14, 0.85 - badRatio * 0.72 + goodRatio * 0.15));
}

function buildIngredientDisplay(side) {
  if (side.totalIngredientsCount === 0) return 'Sin lista';
  if (side.badIngredientsCount === 0) {
    return `${side.totalIngredientsCount} · 0 riesgo`;
  }
  return `${side.totalIngredientsCount} · ${side.badIngredientsCount} riesgo`;
}

function determineIngredientsWinner(left, right) {
  if (left.totalIngredientsCount === 0 || right.totalIngredientsCount === 0) return 'tie';
  if (left.badIngredientsCount !== right.badIngredientsCount) {
    return left.badIngredientsCount < right.badIngredientsCount ? 'left' : 'right';
  }
  if (left.goodIngredientsCount !== right.goodIngredientsCount) {
    return left.goodIngredientsCount > right.goodIngredientsCount ? 'left' : 'right';
  }
  if (left.totalIngredientsCount !== right.totalIngredientsCount) {
    return left.totalIngredientsCount < right.totalIngredientsCount ? 'left' : 'right';
  }
  return 'tie';
}

function buildRows(left, right, mode) {
  const rows = [];

  // 1. Always include: Tu perfil
  rows.push({
    key: 'profile',
    label: 'Tu perfil',
    icon: 'shield',
    leftDisplay:
      left.profileAlertsCount === 0
        ? 'Sin alertas'
        : `${left.profileAlertsCount} alerta${left.profileAlertsCount > 1 ? 's' : ''}`,
    rightDisplay:
      right.profileAlertsCount === 0
        ? 'Sin alertas'
        : `${right.profileAlertsCount} alerta${right.profileAlertsCount > 1 ? 's' : ''}`,
    leftBar: buildProfileCompatibilityBar(left.profileAlertsCount),
    rightBar: buildProfileCompatibilityBar(right.profileAlertsCount),
    winner: compareLowerWins(left.profileAlertsCount, right.profileAlertsCount),
  });

  // 2. Always include: Ingredientes
  rows.push({
    key: 'ingredients',
    label: 'Ingredientes',
    icon: 'layers',
    leftDisplay: buildIngredientDisplay(left),
    rightDisplay: buildIngredientDisplay(right),
    leftBar: buildIngredientCleanBar(left),
    rightBar: buildIngredientCleanBar(right),
    winner: determineIngredientsWinner(left, right),
  });

  if (mode === 'food') {
    const leftSealsVal = left.nutrition.hasData ? left.sealsCount : null;
    const rightSealsVal = right.nutrition.hasData ? right.sealsCount : null;
    const sealBars = proportionalBars(leftSealsVal, rightSealsVal);
    rows.push({
      key: 'seals',
      label: 'Sellos MINSAL',
      icon: 'alert-octagon',
      leftDisplay:
        leftSealsVal === null
          ? '—'
          : leftSealsVal === 0
            ? '0 sellos'
            : `${leftSealsVal} sello${leftSealsVal > 1 ? 's' : ''}`,
      rightDisplay:
        rightSealsVal === null
          ? '—'
          : rightSealsVal === 0
            ? '0 sellos'
            : `${rightSealsVal} sello${rightSealsVal > 1 ? 's' : ''}`,
      leftBar: sealBars.leftBar,
      rightBar: sealBars.rightBar,
      winner: compareLowerWins(leftSealsVal, rightSealsVal),
    });

    if (left.nutrition.sugar !== null || right.nutrition.sugar !== null) {
      const bars = proportionalBars(left.nutrition.sugar, right.nutrition.sugar);
      rows.push({
        key: 'sugar',
        label: 'Azúcar',
        icon: 'droplet',
        leftDisplay: left.nutrition.sugar !== null ? `${formatDecimal(left.nutrition.sugar)} g` : '—',
        rightDisplay: right.nutrition.sugar !== null ? `${formatDecimal(right.nutrition.sugar)} g` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareLowerWins(left.nutrition.sugar, right.nutrition.sugar),
      });
    }

    if (left.nutrition.sodiumMg !== null || right.nutrition.sodiumMg !== null) {
      const bars = proportionalBars(left.nutrition.sodiumMg, right.nutrition.sodiumMg);
      rows.push({
        key: 'sodium',
        label: 'Sodio',
        icon: 'activity',
        leftDisplay: left.nutrition.sodiumMg !== null ? `${Math.round(left.nutrition.sodiumMg)} mg` : '—',
        rightDisplay: right.nutrition.sodiumMg !== null ? `${Math.round(right.nutrition.sodiumMg)} mg` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareLowerWins(left.nutrition.sodiumMg, right.nutrition.sodiumMg),
      });
    }

    if (left.nutrition.saturatedFat !== null || right.nutrition.saturatedFat !== null) {
      const bars = proportionalBars(left.nutrition.saturatedFat, right.nutrition.saturatedFat);
      rows.push({
        key: 'satFat',
        label: 'Grasa sat.',
        icon: 'pie-chart',
        leftDisplay: left.nutrition.saturatedFat !== null ? `${formatDecimal(left.nutrition.saturatedFat)} g` : '—',
        rightDisplay: right.nutrition.saturatedFat !== null ? `${formatDecimal(right.nutrition.saturatedFat)} g` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareLowerWins(left.nutrition.saturatedFat, right.nutrition.saturatedFat),
      });
    }

    if (left.nutrition.calories !== null || right.nutrition.calories !== null) {
      const bars = proportionalBars(left.nutrition.calories, right.nutrition.calories);
      rows.push({
        key: 'calories',
        label: 'Calorías',
        icon: 'zap',
        leftDisplay: left.nutrition.calories !== null ? `${Math.round(left.nutrition.calories)} kcal` : '—',
        rightDisplay: right.nutrition.calories !== null ? `${Math.round(right.nutrition.calories)} kcal` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareLowerWins(left.nutrition.calories, right.nutrition.calories),
      });
    }

    if (left.nutrition.proteins !== null || right.nutrition.proteins !== null) {
      const bars = proportionalBars(left.nutrition.proteins, right.nutrition.proteins, { zeroFloor: 0.06 });
      rows.push({
        key: 'protein',
        label: 'Proteína',
        icon: 'trending-up',
        leftDisplay: left.nutrition.proteins !== null ? `${formatDecimal(left.nutrition.proteins)} g` : '—',
        rightDisplay: right.nutrition.proteins !== null ? `${formatDecimal(right.nutrition.proteins)} g` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareHigherWins(left.nutrition.proteins, right.nutrition.proteins),
      });
    }
  } else if (mode === 'beauty') {
    const leftIrr = left.totalIngredientsCount > 0 ? left.fragranceOrIrritantsCount : null;
    const rightIrr = right.totalIngredientsCount > 0 ? right.fragranceOrIrritantsCount : null;
    const irrBars = proportionalBars(leftIrr, rightIrr);
    rows.push({
      key: 'fragrance',
      label: 'Fragancia / Irritantes',
      icon: 'wind',
      leftDisplay: leftIrr === null ? '—' : leftIrr === 0 ? 'Sin irritantes' : `${leftIrr} detect.`,
      rightDisplay: rightIrr === null ? '—' : rightIrr === 0 ? 'Sin irritantes' : `${rightIrr} detect.`,
      leftBar: irrBars.leftBar,
      rightBar: irrBars.rightBar,
      winner: compareLowerWins(leftIrr, rightIrr),
    });

    const leftAct = left.totalIngredientsCount > 0 || left.declaredActivesCount > 0 ? left.activesCount : null;
    const rightAct = right.totalIngredientsCount > 0 || right.declaredActivesCount > 0 ? right.activesCount : null;
    const actBars = proportionalBars(leftAct, rightAct, { zeroFloor: 0.06 });
    rows.push({
      key: 'actives',
      label: 'Activos beneficiosos',
      icon: 'check-circle',
      leftDisplay: leftAct === null ? '—' : `${leftAct} activos`,
      rightDisplay: rightAct === null ? '—' : `${rightAct} activos`,
      leftBar: actBars.leftBar,
      rightBar: actBars.rightBar,
      winner: compareHigherWins(leftAct, rightAct),
    });

    const leftRisk = left.totalIngredientsCount > 0 ? left.badIngredientsCount : null;
    const rightRisk = right.totalIngredientsCount > 0 ? right.badIngredientsCount : null;
    const riskBars = proportionalBars(leftRisk, rightRisk);
    rows.push({
      key: 'risky',
      label: 'Aditivos a evitar',
      icon: 'alert-triangle',
      leftDisplay: leftRisk === null ? '—' : leftRisk === 0 ? '0 aditivos' : `${leftRisk} a evitar`,
      rightDisplay: rightRisk === null ? '—' : rightRisk === 0 ? '0 aditivos' : `${rightRisk} a evitar`,
      leftBar: riskBars.leftBar,
      rightBar: riskBars.rightBar,
      winner: compareLowerWins(leftRisk, rightRisk),
    });
  } else if (mode === 'supplement') {
    const bothHaveProtein =
      (left.nutrition.proteins !== null && left.nutrition.proteins > 0) ||
      (right.nutrition.proteins !== null && right.nutrition.proteins > 0);

    if (bothHaveProtein) {
      const bars = proportionalBars(left.nutrition.proteins, right.nutrition.proteins, { zeroFloor: 0.06 });
      rows.push({
        key: 'protein',
        label: 'Activos clave',
        icon: 'award',
        leftDisplay: left.nutrition.proteins !== null ? `${formatDecimal(left.nutrition.proteins)} g prot.` : `${left.activesCount} activos`,
        rightDisplay: right.nutrition.proteins !== null ? `${formatDecimal(right.nutrition.proteins)} g prot.` : `${right.activesCount} activos`,
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareHigherWins(left.nutrition.proteins, right.nutrition.proteins),
      });
    } else {
      const leftAct = left.activesCount;
      const rightAct = right.activesCount;
      const actBars = proportionalBars(leftAct, rightAct, { zeroFloor: 0.08 });
      rows.push({
        key: 'actives',
        label: 'Activos clave',
        icon: 'award',
        leftDisplay: `${leftAct} activo${leftAct === 1 ? '' : 's'}`,
        rightDisplay: `${rightAct} activo${rightAct === 1 ? '' : 's'}`,
        leftBar: actBars.leftBar,
        rightBar: actBars.rightBar,
        winner: compareHigherWins(leftAct, rightAct),
      });
    }

    if (left.nutrition.sugar !== null || right.nutrition.sugar !== null) {
      const bars = proportionalBars(left.nutrition.sugar, right.nutrition.sugar);
      rows.push({
        key: 'sugar',
        label: 'Azúcar',
        icon: 'droplet',
        leftDisplay: left.nutrition.sugar !== null ? `${formatDecimal(left.nutrition.sugar)} g` : '—',
        rightDisplay: right.nutrition.sugar !== null ? `${formatDecimal(right.nutrition.sugar)} g` : '—',
        leftBar: bars.leftBar,
        rightBar: bars.rightBar,
        winner: compareLowerWins(left.nutrition.sugar, right.nutrition.sugar),
      });
    }

    const leftRisk = left.totalIngredientsCount > 0 ? left.badIngredientsCount : null;
    const rightRisk = right.totalIngredientsCount > 0 ? right.badIngredientsCount : null;
    const riskBars = proportionalBars(leftRisk, rightRisk);
    rows.push({
      key: 'risky',
      label: 'Aditivos',
      icon: 'alert-triangle',
      leftDisplay: leftRisk === null ? '—' : leftRisk === 0 ? '0 aditivos' : `${leftRisk} a evitar`,
      rightDisplay: rightRisk === null ? '—' : rightRisk === 0 ? '0 aditivos' : `${rightRisk} a evitar`,
      leftBar: riskBars.leftBar,
      rightBar: riskBars.rightBar,
      winner: compareLowerWins(leftRisk, rightRisk),
    });
  }

  return rows;
}

function determineOverallWinner(left, right) {
  if (left.score100 > right.score100) return 'left';
  if (right.score100 > left.score100) return 'right';

  // Tiebreakers on exact same score100: fewer profile alerts, then fewer bad ingredients
  if (left.profileAlertsCount !== right.profileAlertsCount) {
    return left.profileAlertsCount < right.profileAlertsCount ? 'left' : 'right';
  }
  if (left.badIngredientsCount !== right.badIngredientsCount) {
    return left.badIngredientsCount < right.badIngredientsCount ? 'left' : 'right';
  }
  return 'tie';
}

function buildSummaryLine(left, right, winner, scoreDiff, mode) {
  if (winner === 'tie') {
    return 'Empate técnico: ambos presentan un perfil de salud muy similar.';
  }

  const w = winner === 'left' ? left : right;
  const l = winner === 'left' ? right : left;
  const reasons = [];

  if (l.profileAlertsCount > w.profileAlertsCount) {
    reasons.push(w.profileAlertsCount === 0 ? '0 alertas para tu perfil' : 'menos alertas personales');
  }

  if (mode === 'food') {
    if (w.nutrition.hasData && l.nutrition.hasData && l.sealsCount > w.sealsCount) {
      reasons.push(w.sealsCount === 0 ? '0 sellos MINSAL' : 'menos sellos MINSAL');
    }
    if (w.nutrition.sugar !== null && l.nutrition.sugar !== null && l.nutrition.sugar - w.nutrition.sugar >= 4) {
      reasons.push('menos azúcar');
    }
  } else if (mode === 'beauty') {
    if (w.totalIngredientsCount > 0 && l.fragranceOrIrritantsCount > w.fragranceOrIrritantsCount) {
      reasons.push(w.fragranceOrIrritantsCount === 0 ? 'sin fragancias ni irritantes' : 'menos irritantes');
    }
    if (w.activesCount > l.activesCount) {
      reasons.push('más activos beneficiosos');
    }
  } else if (mode === 'supplement') {
    if (w.badIngredientsCount === 0 && l.badIngredientsCount > 0) {
      reasons.push('sin aditivos innecesarios');
    }
    if (w.isVerified && !l.isVerified) {
      reasons.push('fórmula pura verificada');
    }
  }

  if (l.badIngredientsCount > w.badIngredientsCount) {
    reasons.push(w.badIngredientsCount === 0 ? '0 ingredientes de riesgo' : 'menos ingredientes de riesgo');
  }

  if (reasons.length === 0) {
    if (w.isVerified && !l.isVerified) {
      reasons.push('fórmula verificada y más limpia');
    } else if (mode === 'beauty') {
      reasons.push('mejor tolerancia dermatológica');
    } else {
      reasons.push('mejor balance general');
    }
  }

  const uniqueReasons = Array.from(new Set(reasons));
  const prefix = scoreDiff > 0 ? `Gana por +${scoreDiff} pts: ` : 'Mejor opción para ti: ';

  if (uniqueReasons.length >= 2) {
    const twoReasonLine = `${prefix}${uniqueReasons[0]} y ${uniqueReasons[1]}.`;
    if (twoReasonLine.length <= 84) return twoReasonLine;
  }

  const oneReasonLine = `${prefix}${uniqueReasons[0]}.`;
  if (oneReasonLine.length <= 84) return oneReasonLine;

  return `${oneReasonLine.slice(0, 83).trim()}…`;
}

function buildComparisonShareText(left, right, winner, scoreDiff, summaryLine) {
  const formatItem = (side) => {
    const brand = cleanBrand(side.brand);
    const label = brand ? `${side.name} (${brand})` : side.name;
    return `• ${label}: ${side.score100}/100 (${side.verdictLabel})`;
  };

  const lines = [
    '⚔️ Comparativa SaludAppble',
    '',
    formatItem(left),
    formatItem(right),
    '',
  ];

  if (winner === 'tie') {
    lines.push(`🤝 Resultado: Empate (${left.score100}/100)`);
  } else {
    const winnerSide = winner === 'left' ? left : right;
    const diffSuffix = scoreDiff > 0 ? ` (+${scoreDiff} pts)` : '';
    lines.push(`🏆 Ganador: ${winnerSide.name}${diffSuffix}`);
  }

  lines.push(summaryLine);
  lines.push('');
  lines.push('Analizado con SaludAppble');

  return lines.join('\n');
}

/**
 * Pure deterministic 1-to-1 comparison between two products tailored to `userProfile`.
 *
 * @param {Object} productA
 * @param {Object} productB
 * @param {Object | null} [userProfile=null]
 * @returns {{ left: Object, right: Object, winner: 'left'|'right'|'tie', winnerLabel: string, scoreDiff: number, summaryLine: string, rows: Array, mode: 'food'|'beauty'|'supplement', shareText: string }}
 */
export function compareProducts(productA, productB, userProfile = null) {
  const left = analyzeSide(productA, userProfile);
  const right = analyzeSide(productB, userProfile);
  const mode = resolveComparisonMode(left.category, right.category);
  const winner = determineOverallWinner(left, right);
  const winnerLabel = winner !== 'tie' ? 'Ganador para tu perfil' : 'Empate';
  const scoreDiff = Math.abs(left.score100 - right.score100);
  const summaryLine = buildSummaryLine(left, right, winner, scoreDiff, mode);
  const rows = buildRows(left, right, mode);
  const shareText = buildComparisonShareText(left, right, winner, scoreDiff, summaryLine);

  return {
    left,
    right,
    winner,
    winnerLabel,
    scoreDiff,
    summaryLine,
    rows,
    mode,
    shareText,
  };
}

/**
 * Builds a crisp, persuasive WhatsApp-ready share message for a single evaluated product.
 *
 * @param {Object} product
 * @param {Object | null} [scoreData=null]
 * @param {Object | null} [evaluation=null]
 * @returns {string}
 */
export function buildProductShareMessage(product, scoreData = null, evaluation = null) {
  const safeProduct = product && typeof product === 'object' ? product : { name: 'Producto' };
  const resolvedScore =
    scoreData && typeof scoreData.score100 === 'number'
      ? scoreData
      : computeProductHealthScore(safeProduct);

  const name = String(safeProduct.name || 'Producto').trim();
  const brand = cleanBrand(safeProduct.brand);
  const title = brand ? `${name} — ${brand}` : name;

  const verdict = resolvedScore.verdict || 'regular';
  const verdictLabel =
    resolvedScore.verdictLabel ||
    (verdict === 'good' ? 'Bueno' : verdict === 'bad' ? 'Evitar' : 'Moderado');
  const verdictEmoji = verdict === 'good' ? '🟢' : verdict === 'bad' ? '🔴' : '🟡';

  const lines = [
    `🔍 ${title}`,
    `${verdictEmoji} Puntaje: ${resolvedScore.score100}/100 · ${verdictLabel}`,
  ];

  if (resolvedScore.isVerified) {
    lines.push('🛡️ SaludAppble Verified');
  }

  const seals = Array.isArray(resolvedScore.seals)
    ? resolvedScore.seals
    : Array.isArray(evaluation?.seals)
      ? evaluation.seals
      : [];
  const category = resolvedScore.category || safeProduct.category || 'general';

  if (category === 'alimento' || category === 'bebida') {
    if (seals.length > 0) {
      lines.push(`⚠️ Sellos MINSAL (${seals.length}): ${seals.map((s) => s.label).join(' · ')}`);
    } else {
      lines.push('✅ Sin sellos MINSAL');
    }
  } else if (typeof resolvedScore.badIngredientsCount === 'number') {
    if (resolvedScore.badIngredientsCount === 0) {
      lines.push('✅ Sin ingredientes críticos detectados');
    } else {
      lines.push(
        `⚠️ ${resolvedScore.badIngredientsCount} ingrediente${resolvedScore.badIngredientsCount > 1 ? 's' : ''} de atención`
      );
    }
  }

  const alerts = Array.isArray(resolvedScore.profileAlerts)
    ? resolvedScore.profileAlerts
    : Array.isArray(evaluation?.personalAlerts)
      ? evaluation.personalAlerts
      : [];

  if (alerts.length > 0) {
    lines.push(`👤 Alertas de perfil (${alerts.length}): ${alerts[0].title}`);
  }

  lines.push('');
  lines.push('Analizado con SaludAppble');

  return lines.join('\n');
}

export default {
  compareProducts,
  buildProductShareMessage,
};
