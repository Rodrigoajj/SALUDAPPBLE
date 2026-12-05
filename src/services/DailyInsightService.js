import { IngredientKnowledgeBase } from './IngredientKnowledgeBase';
import AIService from './AIService';
import VerifiedService from './VerifiedService';

const MAX_SUMMARY_LENGTH = 92;

// Reverse lookup from canonical KB display name -> KB key
const NAME_TO_KB_KEY = new Map(
  Object.entries(IngredientKnowledgeBase).map(([key, entry]) => [entry.name, key])
);

// Trivial base ingredients excluded from personalized pantry/history highlights
const EXCLUDED_PERSONAL_KEYS = new Set(['agua']);

// Profile-specific ingredient relevance map for personalized prioritization
const PROFILE_RELEVANT_KEYS = {
  diabetic: new Set([
    'azucar',
    'jarabe de maiz alta fructosa',
    'maltodextrina',
    'jarabe de agave',
    'stevia',
    'eritritol',
    'datiles',
    'sucralosa',
    'aspartamo',
    'acesulfamo k',
    'polidextrosa',
  ]),
  hypertensive: new Set([
    'sodio',
    'glutamato',
    'benzoato de sodio',
    'nitrito de sodio',
    'cafeina',
    'bicarbonato de sodio',
  ]),
  celiac: new Set(['gluten', 'avena', 'goma xantana', 'quinoa']),
  lactoseIntolerant: new Set(['lactosa', 'proteina', 'proteina vegetal']),
  vegan: new Set(['carmin', 'colageno', 'lactosa', 'huevo', 'vitamina b12', 'proteina vegetal', 'soja']),
  sensitiveSkin: new Set([
    'fragancia',
    'sulfato',
    'alcohol denat',
    'metilisotiazolinona',
    'formaldehido',
    'limoneno',
    'linalool',
    'parabeno',
    'ceramidas',
    'niacinamida',
    'acido hialuronico',
    'pantenol',
    'centella asiatica',
    'alcoholes grasos',
    'alantoina',
    'glicerina',
    'cocamidopropil betaina',
  ]),
  pregnancy: new Set([
    'retinol',
    'acido salicilico',
    'cafeina',
    'parabeno',
    'oxibenzona',
    'ftalatos',
    'triclosan',
    'melatonina',
    'ashwagandha',
    'acido folico',
    'bakuchiol',
    'acido azelaico',
    'oxido de zinc',
  ]),
  athlete: new Set([
    'creatina',
    'proteina',
    'bcaa',
    'beta alanina',
    'cafeina',
    'magnesio',
    'taurina',
    'glutamina',
    'omega 3',
  ]),
};

/**
 * Curated 24 high-impact "Mito vs Ciencia" daily insights strictly backed by
 * IngredientKnowledgeBase entries. Every summary is <= 92 characters.
 */
const CURATED_MYTH_VS_SCIENCE = [
  {
    key: 'alcoholes grasos',
    category: 'higiene',
    shortName: 'Alcoholes Grasos',
    headline: 'Alcohol cetílico: mito vs ciencia',
    summary: 'No reseca tu piel: es un alcohol graso emoliente que suaviza y protege la barrera.',
  },
  {
    key: 'alcohol denat',
    category: 'higiene',
    shortName: 'Alcohol Denat',
    headline: 'Alcohol denat en tu piel',
    summary: 'A diferencia de los alcoholes grasos, reseca la barrera si aparece al inicio del INCI.',
  },
  {
    key: 'carragenina',
    category: 'alimento',
    shortName: 'Carragenina (E407)',
    headline: '¿Qué hace la carragenina (E407)?',
    summary: 'Espesante de algas usado en lácteos y bebidas; vigílalo si tienes colon irritable.',
  },
  {
    key: 'niacinamida',
    category: 'higiene',
    shortName: 'Niacinamida',
    headline: 'Niacinamida: por qué 2–5% basta',
    summary: 'Fortalece ceramidas, calma rojeces y regula sebo sin irritar como dosis sobre 10%.',
  },
  {
    key: 'creatina',
    category: 'suplemento',
    shortName: 'Creatina Monohidratada',
    headline: 'Creatina: el suplemento más estudiado',
    summary: '3 a 5 g diarios mejoran fuerza y recuperación con el mayor respaldo científico.',
  },
  {
    key: 'stevia',
    category: 'alimento',
    shortName: 'Stevia',
    headline: 'Stevia: ojo con las mezclas',
    summary: 'Sin calorías ni picos de glucosa, pero revisa que no venga con sucralosa o dextrosa.',
  },
  {
    key: 'sulfato',
    category: 'higiene',
    shortName: 'Sulfatos (SLS / SLES)',
    headline: 'SLS y SLES en tu shampoo',
    summary: 'Detergentes de alta espuma que pueden resecar cuero cabelludo y pieles sensibles.',
  },
  {
    key: 'ceramidas',
    category: 'higiene',
    shortName: 'Ceramidas',
    headline: 'Ceramidas: el cemento de tu piel',
    summary: 'Lípidos esenciales que reparan la barrera cutánea y frenan la deshidratación.',
  },
  {
    key: 'glutamato',
    category: 'alimento',
    shortName: 'Glutamato (E621)',
    headline: 'Glutamato (E621): ¿mito o alerta?',
    summary: 'Aprobado como seguro, pero suele señalar ultraprocesados y suma sodio a tu dieta.',
  },
  {
    key: 'tartrazina',
    category: 'alimento',
    shortName: 'Tartrazina (E102)',
    headline: 'Tartrazina (E102): color sin nutrición',
    summary: 'Colorante amarillo sintético sin aporte nutricional; evítalo en niños y sensibles.',
  },
  {
    key: 'acido hialuronico',
    category: 'higiene',
    shortName: 'Ácido Hialurónico',
    headline: 'Ácido hialurónico: úsalo en piel húmeda',
    summary: 'Retiene hasta 1000x su peso en agua; sella con crema para evitar sensación tirante.',
  },
  {
    key: 'maltodextrina',
    category: 'alimento',
    shortName: 'Maltodextrina',
    headline: 'Maltodextrina: azúcar oculto',
    summary: 'No sabe muy dulce, pero su índice glucémico supera al del azúcar de mesa.',
  },
  {
    key: 'jarabe de maiz alta fructosa',
    category: 'alimento',
    shortName: 'Jarabe de Maíz (JMAF)',
    headline: 'Jarabe de maíz (JMAF) en etiquetas',
    summary: 'Fructosa concentrada que sobrecarga el hígado y favorece resistencia a la insulina.',
  },
  {
    key: 'dioxido de titanio',
    category: 'alimento',
    shortName: 'Dióxido de Titanio',
    headline: 'Dióxido de titanio: piel sí, comida no',
    summary: 'Seguro en protector solar tópico, pero prohibido en alimentos (E171) en Europa.',
  },
  {
    key: 'fragancia',
    category: 'higiene',
    shortName: 'Fragancia (Parfum)',
    headline: 'Parfum: decenas de químicos en 1 palabra',
    summary: 'Principal detonante de dermatitis alérgica de contacto en pieles sensibles.',
  },
  {
    key: 'nitrito de sodio',
    category: 'alimento',
    shortName: 'Nitritos (E250)',
    headline: 'Nitritos (E250) en embutidos',
    summary: 'Conservan el color rosado, pero al cocinarse pueden formar nitrosaminas.',
  },
  {
    key: 'goma xantana',
    category: 'alimento',
    shortName: 'Goma Xantana (E415)',
    headline: 'Goma xantana (E415): ¿es mala?',
    summary: 'Mito común: es fibra soluble fermentada y segura, clave en panes sin gluten.',
  },
  {
    key: 'oxibenzona',
    category: 'higiene',
    shortName: 'Oxibenzona',
    headline: 'Oxibenzona en protectores solares',
    summary: 'Filtro UV antiguo cuestionado por absorción cutánea e impacto en arrecifes.',
  },
  {
    key: 'benzoato de sodio',
    category: 'alimento',
    shortName: 'Benzoato de Sodio (E211)',
    headline: 'Benzoato de sodio (E211) en bebidas',
    summary: 'Conservante común en refrescos ácidos; conviene moderarlo en consumo diario.',
  },
  {
    key: 'bakuchiol',
    category: 'higiene',
    shortName: 'Bakuchiol',
    headline: 'Bakuchiol: alternativa al retinol',
    summary: 'Activo vegetal que mejora firmeza con alta tolerancia en piel sensible y embarazo.',
  },
  {
    key: 'magnesio',
    category: 'suplemento',
    shortName: 'Magnesio',
    headline: 'Magnesio: elige bien la forma',
    summary: 'Citrato y bisglicinato se absorben mucho mejor que el óxido y caen más livianos.',
  },
  {
    key: 'sucralosa',
    category: 'alimento',
    shortName: 'Sucralosa (E955)',
    headline: 'Sucralosa (E955) y el calor',
    summary: 'Estable en frío sin calorías, pero evita hornearla sobre 120 °C y modera su uso.',
  },
  {
    key: 'metilisotiazolinona',
    category: 'higiene',
    shortName: 'Metilisotiazolinona',
    headline: 'MIT: alerta en productos sin enjuague',
    summary: 'Conservante con altísimo riesgo de alergia cutánea, prohibido en cremas en la UE.',
  },
  {
    key: 'aceite de palma',
    category: 'alimento',
    shortName: 'Aceite de Palma',
    headline: 'Aceite de palma en ultraprocesados',
    summary: 'Rico en grasa saturada (~50%); prioriza oliva o palta en tu despensa diaria.',
  },
];

const CURATED_BY_KEY = new Map(CURATED_MYTH_VS_SCIENCE.map((item) => [item.key, item]));

function formatDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const year = safe.getFullYear();
  const month = String(safe.getMonth() + 1).padStart(2, '0');
  const day = String(safe.getDate()).padStart(2, '0');
  return {
    dateKey: `${year}-${month}-${day}`,
    daySeed: Math.floor(Date.UTC(year, safe.getMonth(), safe.getDate()) / 86400000),
  };
}

function clampSummary(text, maxLen = MAX_SUMMARY_LENGTH) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'Descubre cómo actúa este ingrediente en tu rutina diaria.';
  if (clean.length <= maxLen) return clean;

  // Try taking the first sentence if concise enough
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0];
  if (firstSentence && firstSentence.length <= maxLen && firstSentence.length >= 28) {
    return firstSentence;
  }

  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[,;:\-.\s]+$/, '')}…`;
}

function getShortIngredientLabel(kbKey, kbEntry) {
  const curated = CURATED_BY_KEY.get(kbKey);
  if (curated?.shortName) return curated.shortName;
  const rawName = String(kbEntry?.name || kbKey || '').trim();
  const beforeParen = rawName.split('(')[0].trim();
  if (beforeParen.length >= 3 && beforeParen.length <= 30) {
    return beforeParen;
  }
  return rawName.length <= 32 ? rawName : `${rawName.slice(0, 31).trim()}…`;
}

function inferCategoryFromKbEntry(kbEntry, fallbackCategory = 'general') {
  if (
    fallbackCategory &&
    ['alimento', 'bebida', 'suplemento', 'higiene', 'cosmetico', 'medicamento'].includes(
      fallbackCategory
    )
  ) {
    return fallbackCategory;
  }
  const catText = String(kbEntry?.category || '').toLowerCase();
  if (/suplement|vitamina|mineral|amino|ergog|adaptog|microbiota/.test(catText)) {
    return 'suplemento';
  }
  if (/cosm|dermat|surfact|humect|emolient|uv|oclusiv|aromat|exfoliant|antitranspirant|anti-edad|calmante|dental|arcilla|barrera/.test(catText)) {
    return 'higiene';
  }
  return 'alimento';
}

function resolveNavigableIngredientName(kbKey, kbEntry, category) {
  const curated = CURATED_BY_KEY.get(kbKey);
  const candidates = [curated?.shortName, kbEntry?.name, kbKey].filter(Boolean);
  for (const candidate of candidates) {
    const details = AIService.getIngredientDetails(candidate, category);
    if (details && details.isKnown && details.name === kbEntry?.name) {
      return candidate;
    }
  }
  return kbEntry?.name || kbKey;
}

function buildSummaryForMatch(kbKey, kbEntry, safety) {
  const curated = CURATED_BY_KEY.get(kbKey);
  if (curated?.summary) {
    return clampSummary(curated.summary);
  }
  if (safety === 'bad' && kbEntry?.risks) {
    return clampSummary(kbEntry.risks);
  }
  if (safety === 'good' && Array.isArray(kbEntry?.benefits) && kbEntry.benefits.length > 0) {
    return clampSummary(kbEntry.benefits.slice(0, 2).join('. '));
  }
  return clampSummary(kbEntry?.description || kbEntry?.risks || '');
}

function extractProductIngredients(product) {
  if (!product || typeof product !== 'object') return [];
  const direct =
    (Array.isArray(product.ingredientsSample) && product.ingredientsSample.length > 0
      ? product.ingredientsSample
      : null) ||
    (Array.isArray(product.details?.ingredients) && product.details.ingredients.length > 0
      ? product.details.ingredients
      : null) ||
    (Array.isArray(product.ingredients) && product.ingredients.length > 0
      ? product.ingredients
      : null);

  if (direct) return direct;

  // Lightweight offline fallback for history rows pointing to a SaludAppble Verified product
  const code = product.barcode || product.id;
  if (code && typeof VerifiedService?.getVerifiedById === 'function') {
    const verified = VerifiedService.getVerifiedById(code);
    if (Array.isArray(verified?.details?.ingredients) && verified.details.ingredients.length > 0) {
      return verified.details.ingredients;
    }
  }
  return [];
}

function isProfileRelevant(kbKey, userProfile) {
  if (!userProfile || typeof userProfile !== 'object') return false;
  for (const [flag, keySet] of Object.entries(PROFILE_RELEVANT_KEYS)) {
    if (userProfile[flag] && keySet.has(kbKey)) {
      return true;
    }
  }
  return false;
}

function collectMatchedIngredients(products, sourceName, userProfile, matchMap) {
  if (!Array.isArray(products) || products.length === 0) return;

  for (const product of products) {
    if (!product || typeof product !== 'object') continue;
    const ingredients = extractProductIngredients(product);
    if (ingredients.length === 0) continue;

    const productId = String(product.barcode || product.id || product.name || '').trim();
    const productName = String(product.name || '').trim();
    if (!productName) continue;

    const category = AIService.resolveCategory(product);
    const seenKeysInProduct = new Set();

    for (const rawIng of ingredients) {
      if (typeof rawIng !== 'string' || !rawIng.trim()) continue;
      const details = AIService.getIngredientDetails(rawIng, category);
      if (!details || !details.isKnown) continue;

      const kbKey = NAME_TO_KB_KEY.get(details.name);
      if (!kbKey || EXCLUDED_PERSONAL_KEYS.has(kbKey) || seenKeysInProduct.has(kbKey)) {
        continue;
      }
      seenKeysInProduct.add(kbKey);

      const kbEntry = IngredientKnowledgeBase[kbKey];
      const safety = AIService.getIngredientStatus(rawIng, category);

      let entry = matchMap.get(kbKey);
      if (!entry) {
        entry = {
          kbKey,
          kbEntry,
          category: inferCategoryFromKbEntry(kbEntry, category),
          safety,
          hasPantry: sourceName === 'pantry',
          hasHistory: sourceName === 'history',
          productIds: new Set(),
          productNames: [],
          pantryProductIds: new Set(),
          profileRelevant: isProfileRelevant(kbKey, userProfile),
        };
        matchMap.set(kbKey, entry);
      } else {
        if (sourceName === 'pantry') {
          entry.hasPantry = true;
          entry.category = inferCategoryFromKbEntry(kbEntry, category);
          entry.safety = safety;
        } else {
          entry.hasHistory = true;
        }
      }

      const uniqueProdKey = productId || productName.toLowerCase();
      if (!entry.productIds.has(uniqueProdKey)) {
        entry.productIds.add(uniqueProdKey);
        entry.productNames.push(productName);
      }
      if (sourceName === 'pantry') {
        entry.pantryProductIds.add(uniqueProdKey);
      }
    }
  }
}

function computeMatchPriority(entry) {
  let score = 0;
  if (entry.hasPantry) score += 100;
  if (entry.profileRelevant) score += 40;
  if (entry.safety === 'bad') score += 30;
  else if (entry.safety === 'good') score += 16;
  else score += 10;

  if (CURATED_BY_KEY.has(entry.kbKey)) score += 12;
  score += Math.min(20, entry.productIds.size * 8);
  return score;
}

/**
 * Computes a synchronous, deterministic 15-second daily ingredient insight.
 * Prioritizes real ingredients present in the user's pantry (then history),
 * falling back to a curated 24-entry "Mito vs Ciencia" scientific rotation.
 *
 * @param {{ pantry?: Array, history?: Array, userProfile?: Object | null, date?: Date | string | number }} [options]
 */
export function getDailyInsight({
  pantry = [],
  history = [],
  userProfile = null,
  date = new Date(),
} = {}) {
  const { dateKey, daySeed } = formatDateKey(date);
  const matchMap = new Map();

  // Pantry takes priority, followed by history
  collectMatchedIngredients(pantry, 'pantry', userProfile, matchMap);
  collectMatchedIngredients(history, 'history', userProfile, matchMap);

  const allMatches = Array.from(matchMap.values());
  const pantryMatches = allMatches.filter((m) => m.hasPantry);
  const activePool = pantryMatches.length > 0 ? pantryMatches : allMatches;

  if (activePool.length > 0) {
    const ranked = activePool.slice().sort((a, b) => {
      const diff = computeMatchPriority(b) - computeMatchPriority(a);
      if (diff !== 0) return diff;
      const countDiff = b.productIds.size - a.productIds.size;
      if (countDiff !== 0) return countDiff;
      return a.kbKey.localeCompare(b.kbKey);
    });

    // Tiered selection: prefer profile-relevant & high-impact matches while preserving daily rotation
    const highPriority = ranked.filter(
      (item) => item.profileRelevant || item.safety === 'bad'
    );
    const impactful = ranked.filter(
      (item) =>
        item.safety === 'bad' ||
        item.safety === 'good' ||
        item.profileRelevant ||
        CURATED_BY_KEY.has(item.kbKey) ||
        item.productIds.size >= 2
    );
    const basePool =
      highPriority.length > 0 ? highPriority : impactful.length > 0 ? impactful : ranked;
    const candidatePool = basePool.slice(0, 6);
    const chosen = candidatePool[Math.abs(daySeed) % candidatePool.length];

    const category = chosen.category;
    const ingredientName = resolveNavigableIngredientName(chosen.kbKey, chosen.kbEntry, category);
    const safety = AIService.getIngredientStatus(ingredientName, category);
    const shortLabel = getShortIngredientLabel(chosen.kbKey, chosen.kbEntry);
    const matchedCount = chosen.hasPantry
      ? Math.max(1, chosen.pantryProductIds.size)
      : Math.max(1, chosen.productIds.size);
    const matchedProductNames = chosen.productNames.slice(0, 5);
    const badgeLabel = chosen.hasPantry ? 'Tu despensa' : 'Tu historial';

    let headline;
    if (matchedCount >= 2) {
      headline = `En ${matchedCount} de tus productos: ${shortLabel}`;
    } else if (category === 'higiene' || category === 'cosmetico') {
      headline = `En tu rutina: ${shortLabel}`;
    } else if (chosen.hasPantry) {
      headline = `En tu despensa: ${shortLabel}`;
    } else {
      headline = `En tu historial: ${shortLabel}`;
    }

    const summary = buildSummaryForMatch(chosen.kbKey, chosen.kbEntry, safety);

    return {
      dateKey,
      ingredientKey: chosen.kbKey,
      ingredientName,
      category,
      safety,
      badgeLabel,
      headline,
      summary,
      matchedCount,
      matchedProductNames,
      isPersonalized: true,
    };
  }

  // Curated fallback rotation ("Mito vs Ciencia")
  const validCurated = CURATED_MYTH_VS_SCIENCE.filter((item) => Boolean(IngredientKnowledgeBase[item.key]));
  const picked = validCurated[Math.abs(daySeed) % validCurated.length];
  const kbEntry = IngredientKnowledgeBase[picked.key];
  const category = picked.category || inferCategoryFromKbEntry(kbEntry);
  const ingredientName = resolveNavigableIngredientName(picked.key, kbEntry, category);
  const safety = AIService.getIngredientStatus(ingredientName, category);

  return {
    dateKey,
    ingredientKey: picked.key,
    ingredientName,
    category,
    safety,
    badgeLabel: 'Mito vs Ciencia',
    headline: picked.headline,
    summary: clampSummary(picked.summary),
    matchedCount: 0,
    matchedProductNames: [],
    isPersonalized: false,
  };
}

const DailyInsightService = {
  getDailyInsight,
};

export default DailyInsightService;
