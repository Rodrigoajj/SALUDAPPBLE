/**
 * AIService - Production Health, Nutrition & Cosmetic Intelligence Engine for SaludAppble.
 *
 * Features:
 * - Exception-aware, word-boundary ingredient evaluation (zero naive substring false positives)
 * - Chilean MINSAL Ley 20.606 Warning Seals calculation (solids & liquids)
 * - 8-dimension Health Profile personalized alerts & evaluation groups
 * - Optional external backend proxy via EXPO_PUBLIC_AI_API_URL (12s timeout + strict schema check)
 * - Deterministic local fallback engine (never requires client-side LLM keys)
 * - Clean Wikipedia term resolution for Spanish articles
 */
import VerifiedService from './VerifiedService';
import { getIngredientInfo } from './IngredientKnowledgeBase';

// =============================================================================
// TEXT NORMALIZATION & ACCURATE MATCHING HELPERS
// =============================================================================

const normalizeText = (value) => {
    if (!value || typeof value !== 'string') return '';
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\be-(\d+[a-z]?)\b/g, 'e$1')
        .replace(/\s+/g, ' ')
        .trim();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasWordMatch = (normalizedText, phrase) => {
    if (!normalizedText || !phrase) return false;
    const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(phrase)}(?:$|[^a-z0-9])`, 'i');
    return regex.test(normalizedText);
};

const matchesAnyWord = (normalizedText, phrases) =>
    phrases.some((phrase) => hasWordMatch(normalizedText, phrase));

// Concerning E-numbers matched strictly with word boundaries
const CONCERNING_ENUMBER_REGEX =
    /(?:^|[^a-z0-9])e[\s-]?(102|110|120|122|124|127|129|133|150d|171|211|249|250|251|252|320|321|621|950|951|955)(?:$|[^a-z0-9])/i;

// Fatty alcohols are SAFE emollients — never drying denatured alcohol
const FATTY_ALCOHOL_EXCEPTIONS = [
    'cetyl alcohol',
    'cetearyl alcohol',
    'stearyl alcohol',
    'behenyl alcohol',
    'arachidyl alcohol',
    'myristyl alcohol',
    'lauryl alcohol',
    'oleyl alcohol',
    'batyl alcohol',
    'cetostearyl alcohol',
    'alcohol cetilico',
    'alcohol cetoestearilico',
    'alcohol estearilico',
    'alcohol behenilico',
    'alcohol miristilico',
    'alcohol araquidilico',
];

// Benign cosmetic sodium salts — never flagged as toxic
const BENIGN_COSMETIC_SODIUM_EXCEPTIONS = [
    'sodium hyaluronate',
    'hialuronato de sodio',
    'sodium pca',
    'pca sodico',
    'sodium chloride',
    'cloruro de sodio',
    'sodium bicarbonate',
    'bicarbonato de sodio',
    'sodium citrate',
    'citrato de sodio',
    'sodium lactate',
    'lactato de sodio',
    'sodium ascorbyl phosphate',
    'sodium cocoyl isethionate',
    'sodium lauroyl lactylate',
    'sodium gluconate',
    'sodium phytate',
    'sodium hydroxide',
    'sodium stearoyl glutamate',
    'sodium laurylglucosides hydroxypropylsulfonate',
];

// Plant-based milk/butter exceptions so dairy/vegan rules don't false-trigger
const PLANT_DAIRY_EXCEPTIONS = [
    'leche de coco',
    'coconut milk',
    'leche de almendra',
    'leche de almendras',
    'almond milk',
    'leche de avena',
    'oat milk',
    'leche de soja',
    'leche de soya',
    'soy milk',
    'leche de arroz',
    'rice milk',
    'manteca de cacao',
    'cocoa butter',
    'manteca de karite',
    'shea butter',
    'crema de mani',
    'crema de cacahuete',
    'peanut butter',
    'almond butter',
    'crema de almendras',
    'sin lactosa',
    'lactose free',
    'deslactosada',
    'deslactosado',
    'cera de carnauba',
    'cera de candelilla',
];

const STATUS_LABELS_ES = {
    good: 'recomendado',
    regular: 'de uso moderado',
    bad: 'no recomendado',
};

const isFiniteNumber = (val) => typeof val === 'number' && Number.isFinite(val);

const parseNumeric = (val) => {
    if (isFiniteNumber(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
        const parsed = Number(val.replace(',', '.'));
        if (Number.isFinite(parsed)) return parsed;
    }
    return null;
};

/**
 * Extracts normalized nutrition metrics per 100g / 100ml.
 * Handles sodium in both grams (`sodium`) and milligrams (`sodiumMg`), plus `salt` fallback.
 * Never conflates total `fats` with `saturatedFat`.
 */
const extractNutritionMetrics = (product) => {
    const info = product?.details?.nutritionalInfo || product?.nutritionalInfo;
    if (!info || typeof info !== 'object') {
        return {
            hasData: false,
            calories: null,
            sugar: null,
            fats: null,
            saturatedFat: null,
            proteins: null,
            carbs: null,
            fiber: null,
            sodiumMg: null,
            salt: null,
        };
    }

    const calories = parseNumeric(info.calories ?? info.energyKcal ?? info.energy_kcal);
    const sugar = parseNumeric(info.sugar ?? info.sugars);
    const fats = parseNumeric(info.fats ?? info.fat);
    const saturatedFat = parseNumeric(info.saturatedFat ?? info.saturated_fat);
    const proteins = parseNumeric(info.proteins ?? info.protein);
    const carbs = parseNumeric(info.carbs ?? info.carbohydrates);
    const fiber = parseNumeric(info.fiber ?? info.fibre);
    const salt = parseNumeric(info.salt);

    let sodiumMg = parseNumeric(info.sodiumMg ?? info.sodium_mg);
    if (sodiumMg === null) {
        const sodiumRaw = parseNumeric(info.sodium);
        if (sodiumRaw !== null) {
            // Canonical schema stores `sodium` in grams (e.g. 0.45 g = 450 mg).
            // Guard against legacy objects that stored milligrams directly in `sodium`.
            sodiumMg = sodiumRaw > 40 ? sodiumRaw : sodiumRaw * 1000;
        } else if (salt !== null) {
            sodiumMg = salt * 393.4;
        }
    }

    const trackedValues = [calories, sugar, fats, saturatedFat, proteins, carbs, fiber, sodiumMg, salt];
    const hasAnyNumber = trackedValues.some((v) => v !== null);
    // Guard against placeholder all-zero nutrition objects on non-water products without ingredients
    const allZero = hasAnyNumber && trackedValues.every((v) => v === null || v === 0);
    const nameNorm = normalizeText(product?.name || '');
    const isWaterLike =
        hasWordMatch(nameNorm, 'agua') ||
        hasWordMatch(nameNorm, 'water') ||
        product?.subCategory === 'water';

    const hasData = hasAnyNumber && (!allZero || isWaterLike);

    return {
        hasData,
        calories,
        sugar,
        fats,
        saturatedFat,
        proteins,
        carbs,
        fiber,
        sodiumMg,
        salt,
    };
};

// =============================================================================
// EXCEPTION-AWARE INGREDIENT CLASSIFIERS
// =============================================================================

const isFattyAlcohol = (norm) => matchesAnyWord(norm, FATTY_ALCOHOL_EXCEPTIONS);

const isBenignCosmeticSodium = (norm) => matchesAnyWord(norm, BENIGN_COSMETIC_SODIUM_EXCEPTIONS);

const isDryingCosmeticAlcohol = (norm) => {
    if (isFattyAlcohol(norm)) return false;
    if (
        matchesAnyWord(norm, [
            'alcohol denat',
            'denatured alcohol',
            'sd alcohol',
            'isopropyl alcohol',
            'alcohol isopropilico',
            'ethyl alcohol',
            'alcohol etilico',
            'ethanol',
            'etanol',
            'methanol',
            'metanol',
        ])
    ) {
        return true;
    }
    // Plain standalone "alcohol" (not benzyl alcohol, not fatty alcohol)
    if (hasWordMatch(norm, 'benzyl alcohol') || hasWordMatch(norm, 'alcohol bencilico')) {
        return false;
    }
    return norm === 'alcohol';
};

const isConcerningFoodIngredient = (rawIngredient) => {
    const norm = normalizeText(rawIngredient);
    if (!norm) return false;

    if (CONCERNING_ENUMBER_REGEX.test(norm)) return true;

    // Exclude benign natural gums (xanthan, guar, arabic/acacia)
    if (
        matchesAnyWord(norm, [
            'goma xantana',
            'xanthan gum',
            'goma guar',
            'guar gum',
            'goma arabiga',
            'gum arabic',
            'acacia gum',
            'goma tara',
            'goma garrofin',
        ])
    ) {
        return false;
    }

    const foodRiskPatterns = [
        // Refined sugars & syrups
        'azucar',
        'azucares',
        'sugar',
        'sacarosa',
        'sucrose',
        'jarabe de maiz',
        'high fructose corn syrup',
        'corn syrup',
        'jmaf',
        'hfcs',
        'jarabe de glucosa',
        'glucose syrup',
        'jarabe de fructosa',
        'fructose syrup',
        'fructosa',
        'fructose',
        'dextrosa',
        'dextrose',
        'maltodextrina',
        'maltodextrin',
        // Artificial sweeteners
        'aspartamo',
        'aspartame',
        'sucralosa',
        'sucralose',
        'acesulfamo',
        'acesulfame',
        'sacarina',
        'saccharin',
        'ciclamato',
        'cyclamate',
        // Harmful fats & oils
        'aceite de palma',
        'palm oil',
        'grasa de palma',
        'manteca de palma',
        'grasas trans',
        'trans fat',
        'parcialmente hidrogenado',
        'partially hydrogenated',
        'aceite hidrogenado',
        // Artificial colors, preservatives & enhancers
        'colorante artificial',
        'colorantes artificiales',
        'artificial color',
        'artificial colors',
        'tartrazina',
        'tartrazine',
        'rojo allura',
        'allura red',
        'rojo 40',
        'red 40',
        'amarillo 5',
        'yellow 5',
        'amarillo 6',
        'yellow 6',
        'azul brillante',
        'blue 1',
        'caramelo iv',
        'caramel iv',
        'dioxido de titanio',
        'titanium dioxide',
        'nitrito de sodio',
        'sodium nitrite',
        'nitrato de sodio',
        'sodium nitrate',
        'nitrito',
        'nitrite',
        'benzoato de sodio',
        'sodium benzoate',
        'glutamato monosodico',
        'monosodium glutamate',
        'msg',
        'gms',
        'bha',
        'bht',
        'tbhq',
        'butilhidroxianisol',
        'butilhidroxitolueno',
        'acido fosforico',
        'phosphoric acid',
        'goma base',
        'gum base',
        'sulfitos',
        'metabisulfito',
    ];

    // Special case: "azucar de coco" / "sin azucar" — don't flag "sin azucar" statements
    if (hasWordMatch(norm, 'sin azucar') || hasWordMatch(norm, 'sugar free') || hasWordMatch(norm, 'no sugar')) {
        return false;
    }

    return matchesAnyWord(norm, foodRiskPatterns);
};

const isConcerningCosmeticIngredient = (rawIngredient) => {
    const norm = normalizeText(rawIngredient);
    if (!norm) return false;

    // Explicit benign exceptions ALWAYS win first
    if (isFattyAlcohol(norm) || isBenignCosmeticSodium(norm)) return false;

    // Magnesium sulfate (Epsom salt) is benign; only flag detergent sulfates
    if (hasWordMatch(norm, 'magnesium sulfate') || hasWordMatch(norm, 'sulfato de magnesio')) {
        return false;
    }

    if (isDryingCosmeticAlcohol(norm)) return true;

    const beautyRiskPatterns = [
        // Harsh detergent sulfates
        'sodium lauryl sulfate',
        'sodium laureth sulfate',
        'ammonium lauryl sulfate',
        'ammonium laureth sulfate',
        'lauril sulfato de sodio',
        'laureth sulfato de sodio',
        'sls',
        'sles',
        // Parabens
        'paraben',
        'parabeno',
        'parabenos',
        'methylparaben',
        'propylparaben',
        'butylparaben',
        'ethylparaben',
        'isobutylparaben',
        'metilparabeno',
        'propilparabeno',
        'butilparabeno',
        // Formaldehyde & releasers
        'formaldehyde',
        'formaldehido',
        'formol',
        'dmdm hydantoin',
        'imidazolidinyl urea',
        'diazolidinyl urea',
        'quaternium-15',
        'bronopol',
        // High-sensitization preservatives & endocrine disruptors
        'methylisothiazolinone',
        'methylchloroisothiazolinone',
        'triclosan',
        'triclocarban',
        'phthalate',
        'phthalates',
        'ftalato',
        'ftalatos',
        'oxybenzone',
        'oxibenzona',
        'benzophenone-3',
        'octinoxate',
        'bht',
        'bha',
        'hydroquinone',
        'hidroquinona',
        // Occlusive petrochemicals / cyclic silicones / synthetic fragrance
        'petrolatum',
        'paraffinum liquidum',
        'mineral oil',
        'aceite mineral',
        'cyclopentasiloxane',
        'cyclomethicone',
        'parfum',
        'fragrance',
        'fragancia',
        'talc',
        'talco',
        'aluminum chlorohydrate',
        'aluminum zirconium',
        'clorhidrato de aluminio',
    ];

    if (matchesAnyWord(norm, beautyRiskPatterns)) return true;

    // Catch PEG-n emulsifiers cleanly (e.g., "peg-100 stearate", "peg-40")
    if (/(?:^|[^a-z0-9])peg-\d+/i.test(norm)) return true;

    return false;
};

const isBeneficialFoodIngredient = (rawIngredient) => {
    const norm = normalizeText(rawIngredient);
    if (!norm) return false;
    return matchesAnyWord(norm, [
        'avena',
        'oats',
        'quinoa',
        'quinua',
        'chia',
        'almendra',
        'almendras',
        'almonds',
        'nuez',
        'nueces',
        'anacardos',
        'cashews',
        'aceite de oliva',
        'olive oil',
        'aceite de aguacate',
        'avocado oil',
        'proteina aislada',
        'whey protein isolate',
        'aislado de proteina',
        'creatina monohidrato',
        'creatine monohydrate',
        'citrato de magnesio',
        'magnesium citrate',
        'bisglicinato de magnesio',
        'fruta',
        'fibra',
        'inulina',
        'inulin',
        'stevia',
        'esteviol',
        'eritritol',
        'erythritol',
        'xilitol',
        'xylitol',
        'cacao',
        'cocoa',
        'claras de huevo',
        'egg whites',
        'datiles',
        'dates',
        'omega 3',
        'omega-3',
        'extracto de romero',
        'rosemary extract',
        'agua',
        'water',
    ]);
};

const isBeneficialCosmeticIngredient = (rawIngredient) => {
    const norm = normalizeText(rawIngredient);
    if (!norm) return false;
    return matchesAnyWord(norm, [
        'aloe vera',
        'aloe barbadensis',
        'acido hialuronico',
        'hyaluronic acid',
        'sodium hyaluronate',
        'hialuronato de sodio',
        'sodium pca',
        'glicerina',
        'glycerin',
        'pantenol',
        'panthenol',
        'niacinamida',
        'niacinamide',
        'ceramida',
        'ceramide',
        'ceramides',
        'phytosphingosine',
        'oxido de zinc',
        'zinc oxide',
        'manteca de karite',
        'shea butter',
        'butyrospermum parkii',
        'jojoba',
        'simmondsia chinensis',
        'squalane',
        'escualano',
        'tocoferol',
        'tocopherol',
        'alantoina',
        'allantoin',
        'bisabolol',
        'centella asiatica',
        'madecassoside',
        'bakuchiol',
        'urea',
        'decyl glucoside',
        'cocamidopropyl betaine',
        'calendula',
        'chamomilla',
        'aceite de oliva',
        'olive oil',
        'hidroxido de magnesio',
        'magnesium hydroxide',
    ]);
};

// =============================================================================
// PERSONALIZED HEALTH PROFILE ENGINE
// =============================================================================

const stripPlantDairyExceptions = (norm) => {
    let cleaned = norm;
    for (const phrase of PLANT_DAIRY_EXCEPTIONS) {
        cleaned = cleaned.replace(new RegExp(`(?:^|[^a-z0-9])${escapeRegex(phrase)}(?:$|[^a-z0-9])`, 'gi'), ' ');
    }
    return cleaned.replace(/\s+/g, ' ').trim();
};

const findMatchingItems = (items, patterns, transform = (s) => s) => {
    const matched = [];
    for (const raw of items) {
        const norm = transform(normalizeText(raw));
        if (!norm) continue;
        if (matchesAnyWord(norm, patterns)) {
            matched.push(String(raw).trim());
        }
    }
    return Array.from(new Set(matched));
};

// =============================================================================
// CHILEAN LEY 20.606 (MINSAL ART. 120 BIS RSA) ADDED-NUTRIENT EXEMPTION ENGINE
// =============================================================================
// Under Chilean Ley 20.606 (Reglamento Sanitario de los Alimentos, Art. 120 bis),
// front-of-pack warning octagons ("ALTO EN ...") ONLY apply to packaged foods
// and beverages to which sugars, sodium, or saturated fats have been ADDED.
// Unprocessed / minimally processed natural foods and single-ingredient foods
// without added sugars, sodium/salt, or fats/oils (e.g., pure nuts/almonds/walnuts,
// plain oats, plain seeds, plain olive oil, plain water, natural fruit/vegetables,
// plain milk) are exempt from MINSAL warning seals.

const ADDED_SUGAR_PATTERNS = [
    'azucar',
    'azucares',
    'sugar',
    'sugars',
    'sacarosa',
    'sucrose',
    'jarabe de maiz',
    'high fructose corn syrup',
    'corn syrup',
    'jmaf',
    'hfcs',
    'jarabe de glucosa',
    'glucose syrup',
    'glucosa',
    'glucose',
    'jarabe de fructosa',
    'fructose syrup',
    'fructosa',
    'fructose',
    'jarabe de azucar',
    'jarabe invertido',
    'azucar invertido',
    'invert sugar',
    'jarabe',
    'syrup',
    'dextrosa',
    'dextrose',
    'maltosa',
    'maltose',
    'maltodextrina',
    'maltodextrin',
    'miel',
    'honey',
    'panela',
    'chancaca',
    'melaza',
    'molasses',
    'agave',
    'jarabe de agave',
    'jarabe de arce',
    'maple syrup',
    'azucar de coco',
    'coconut sugar',
    'jugo concentrado',
    'concentrado de jugo',
    'fruit juice concentrate',
    'concentrado de fruta',
    'azucar caramelizada',
    'caramelized sugar',
    'jarabe de caramelo',
    'caramelo liquido',
    'lactosa',
    'lactose',
];

const ADDED_SODIUM_PATTERNS = [
    'sal',
    'salt',
    'sal marina',
    'sea salt',
    'sal yodada',
    'sal de mesa',
    'sal de mar',
    'sal rosada',
    'sal del himalaya',
    'cloruro de sodio',
    'sodium chloride',
    'sodio',
    'sodium',
    'bicarbonato de sodio',
    'sodium bicarbonate',
    'baking soda',
    'glutamato monosodico',
    'monosodium glutamate',
    'msg',
    'gms',
    'e621',
    'benzoato de sodio',
    'sodium benzoate',
    'e211',
    'nitrito de sodio',
    'sodium nitrite',
    'e250',
    'nitrato de sodio',
    'sodium nitrate',
    'e251',
    'citrato de sodio',
    'sodium citrate',
    'e331',
    'fosfato de sodio',
    'fosfato disodico',
    'fosfato trisodico',
    'tripolifosfato de sodio',
    'pirofosfato de sodio',
    'sodium phosphate',
    'e339',
    'e450',
    'e451',
    'e452',
    'caseinato de sodio',
    'sodium caseinate',
    'ascorbato de sodio',
    'sodium ascorbate',
    'eritorbato de sodio',
    'sodium erythorbate',
    'propionato de sodio',
    'sodium propionate',
    'sorbato de sodio',
    'metabisulfito de sodio',
    'sulfito de sodio',
    'hidroxido de sodio',
    'alginato de sodio',
    'salsa de soja',
    'salsa de soya',
    'soy sauce',
    'tamari',
    'salsa inglesa',
    'worcestershire',
    'caldo concentrado',
    'polvo de hornear',
    'baking powder',
    'levadura quimica',
];

const ADDED_FAT_PATTERNS = [
    'aceite',
    'aceites',
    'oil',
    'oils',
    'grasa',
    'grasas',
    'fat',
    'fats',
    'manteca',
    'manteca de cacao',
    'cocoa butter',
    'shortening',
    'lard',
    'sebo',
    'tallow',
    'mantequilla',
    'butter',
    'margarina',
    'margarine',
    'ghee',
    'crema de leche',
    'nata',
    'heavy cream',
    'crema vegetal',
    'grasa lactea',
    'grasa butirica',
    'leche entera en polvo',
    'leche en polvo entera',
    'whole milk powder',
    'crema de coco',
    'coconut cream',
    'parcialmente hidrogenado',
    'partially hydrogenated',
    'oleina de palma',
    'palm olein',
    'estearina',
];

const PROCESSED_SINGLE_ITEM_INDICATORS = [
    'salado',
    'salada',
    'salados',
    'saladas',
    'con sal',
    'salted',
    'azucarado',
    'azucarada',
    'azucarados',
    'azucaradas',
    'confitado',
    'confitada',
    'caramelizado',
    'caramelizada',
    'endulzado',
    'endulzada',
    'sweetened',
    'con azucar',
    'glaseado',
    'glaseada',
    'frito',
    'frita',
    'fritos',
    'fritas',
    'fried',
    'con aceite',
    'sazonado',
    'sazonada',
    'condimentado',
    'condimentada',
    'rebozado',
    'rebozada',
];

const COMPOUND_PROCESSED_INGREDIENT_PATTERNS = [
    'sazonador',
    'condimento',
    'seasoning',
    'salsa',
    'sauce',
    'cobertura',
    'relleno',
    'glaseado',
    'chocolate con leche',
    'chocolate blanco',
    'galleta',
    'embutido',
    'tocino',
    'jamon',
    'salchicha',
    'chorizo',
    'salame',
    'queso procesado',
    'queso cheddar',
    'queso en polvo',
];

const stripNegatedNutrientClaims = (norm) => {
    if (!norm) return '';
    return norm
        .replace(
            /\b(?:sin|libre de|cero|0%?|no|no added)\s+(?:azucares?|azucar|sal|sodio|aceites?|grasas?)(?:\s+(?:anadid[oa]s?|refinad[oa]s?|saturad[oa]s?|trans|vegetal(?:es)?|ni|y)\s*(?:azucares?|azucar|sal|sodio|aceites?|grasas?)?(?:\s+anadid[oa]s?)?)*\b/gi,
            ' '
        )
        .replace(/\b(?:sugar|salt|sodium|oil|fat)\s*free\b/gi, ' ')
        .replace(/\b(?:unsalted|unsweetened)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

const extractIngredientList = (product) => {
    const raw = product?.details?.ingredients ?? product?.ingredients ?? [];
    if (Array.isArray(raw)) {
        return raw.map((item) => String(item || '').trim()).filter(Boolean);
    }
    if (typeof raw === 'string' && raw.trim()) {
        return raw
            .split(/[,;\n\r]+/)
            .map((item) => item.trim())
            .filter(Boolean);
    }
    return [];
};

/**
 * Evaluates Chilean Ley 20.606 (Art. 120 bis RSA) added-nutrient applicability
 * and natural/unprocessed food exemptions for front-of-pack warning seals.
 */
const evaluateChileanLey20606Applicability = (product, subCategory, ingredients) => {
    const additives = Array.isArray(product?.additives)
        ? product.additives.map((a) => String(a || '').trim()).filter(Boolean)
        : [];
    const novaGroup = product?.novaGroup !== null && product?.novaGroup !== undefined
        ? Number(product.novaGroup)
        : null;

    // Expand any unsplit comma/semicolon ingredient entries before scanning
    const expandedIngredients = [];
    for (const rawItem of ingredients) {
        if (/[,;]/.test(rawItem)) {
            rawItem
                .split(/[,;]+/)
                .map((part) => part.trim())
                .filter(Boolean)
                .forEach((part) => expandedIngredients.push(part));
        } else {
            expandedIngredients.push(rawItem);
        }
    }

    let hasAddedSugar = false;
    let hasAddedSodium = false;
    let hasAddedSaturatedFat = false;
    let hasCompoundProcessed = false;

    for (const rawItem of expandedIngredients) {
        const cleaned = stripNegatedNutrientClaims(normalizeText(rawItem));
        if (!cleaned) continue;

        if (matchesAnyWord(cleaned, ADDED_SUGAR_PATTERNS)) {
            hasAddedSugar = true;
        }
        if (matchesAnyWord(cleaned, ADDED_SODIUM_PATTERNS)) {
            hasAddedSodium = true;
        }
        // Trace essential oils used for aroma are not added saturated fats
        const fatCheckText = cleaned
            .replace(/\b(?:aceite esencial|essential oil)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        if (fatCheckText && matchesAnyWord(fatCheckText, ADDED_FAT_PATTERNS)) {
            hasAddedSaturatedFat = true;
        }
        if (matchesAnyWord(cleaned, COMPOUND_PROCESSED_INGREDIENT_PATTERNS)) {
            hasCompoundProcessed = true;
        }
    }

    const hasConcerningAdditives = additives.some((a) => CONCERNING_ENUMBER_REGEX.test(normalizeText(a)));
    for (const additive of additives) {
        const normAdd = normalizeText(additive);
        if (matchesAnyWord(normAdd, ADDED_SODIUM_PATTERNS)) {
            hasAddedSodium = true;
        }
    }

    const cleanedName = stripNegatedNutrientClaims(normalizeText(product?.name || ''));
    const nameSuggestsProcessed = matchesAnyWord(cleanedName, PROCESSED_SINGLE_ITEM_INDICATORS);

    // 1. Plain water without added sugars, sodium, fats, or additives is exempt
    if (
        subCategory === 'water' &&
        !hasAddedSugar &&
        !hasAddedSodium &&
        !hasAddedSaturatedFat &&
        additives.length === 0
    ) {
        return {
            isExempt: true,
            hasAddedSugar: false,
            hasAddedSodium: false,
            hasAddedSaturatedFat: false,
            applyAllThresholds: false,
        };
    }

    // 2. Single-ingredient natural / culinary food without added nutrients
    // (e.g., pure almonds, walnuts, plain oats, plain seeds, 100% olive oil, plain fruit/veg, plain milk)
    if (
        expandedIngredients.length === 1 &&
        additives.length === 0 &&
        novaGroup !== 4
    ) {
        const cleanedSingle = stripNegatedNutrientClaims(normalizeText(expandedIngredients[0]));
        const singleSuggestsProcessed =
            matchesAnyWord(cleanedSingle, PROCESSED_SINGLE_ITEM_INDICATORS) ||
            matchesAnyWord(cleanedSingle, COMPOUND_PROCESSED_INGREDIENT_PATTERNS);

        if (!singleSuggestsProcessed && !nameSuggestsProcessed) {
            return {
                isExempt: true,
                hasAddedSugar: false,
                hasAddedSodium: false,
                hasAddedSaturatedFat: false,
                applyAllThresholds: false,
            };
        }
    }

    // 3. NOVA 1 unprocessed / minimally processed foods without added critical nutrients
    // (covers natural nut/seed/grain mixes and NOVA 1 records even if ingredients are omitted)
    if (
        novaGroup === 1 &&
        !hasAddedSugar &&
        !hasAddedSodium &&
        !hasAddedSaturatedFat &&
        !hasConcerningAdditives &&
        !hasCompoundProcessed &&
        !nameSuggestsProcessed
    ) {
        return {
            isExempt: true,
            hasAddedSugar: false,
            hasAddedSodium: false,
            hasAddedSaturatedFat: false,
            applyAllThresholds: false,
        };
    }

    // 4. Multi-ingredient natural foods with zero added sugars, sodium/salt, fats/oils,
    // zero additives, and no compound processed bases (even when novaGroup is absent)
    if (
        expandedIngredients.length > 0 &&
        novaGroup !== 4 &&
        additives.length === 0 &&
        !hasAddedSugar &&
        !hasAddedSodium &&
        !hasAddedSaturatedFat &&
        !hasCompoundProcessed &&
        !nameSuggestsProcessed
    ) {
        return {
            isExempt: true,
            hasAddedSugar: false,
            hasAddedSodium: false,
            hasAddedSaturatedFat: false,
            applyAllThresholds: false,
        };
    }

    // Not exempt: evaluate thresholds conservatively if ingredient list is missing or product is ultra-processed/compound
    const applyAllThresholds =
        expandedIngredients.length === 0 ||
        novaGroup === 4 ||
        additives.length > 0 ||
        hasCompoundProcessed;

    return {
        isExempt: false,
        hasAddedSugar,
        hasAddedSodium,
        hasAddedSaturatedFat,
        applyAllThresholds,
    };
};

// =============================================================================
// MAIN AI SERVICE CLASS
// =============================================================================

class AIService {
    /**
     * Computes Chilean MINSAL Ley 20.606 warning seals for packaged foods & beverages.
     * Per Art. 120 bis RSA, seals apply ONLY to foods/beverages with added sugars,
     * sodium, or saturated fats; unprocessed / single-ingredient natural foods without
     * added critical nutrients are exempt and return [].
     *
     * Solids (per 100g): calories >= 275, sugars >= 10g, saturatedFat >= 4g, sodium >= 400mg
     * Liquids (per 100ml): calories >= 70, sugars >= 5g, saturatedFat >= 3g, sodium >= 100mg
     * @param {Object} product
     * @param {string} [resolvedCategory]
     * @returns {Array<{ key: string, label: string }>}
     */
    computeChileanSeals(product, resolvedCategory = null) {
        const category = resolvedCategory || product?.category || 'general';
        if (category !== 'alimento' && category !== 'bebida') {
            return [];
        }

        const metrics = extractNutritionMetrics(product);
        if (!metrics.hasData) return [];

        const ingredients = extractIngredientList(product);
        const subCategory = this.detectSubCategory(product?.name || '', category, ingredients);
        const applicability = evaluateChileanLey20606Applicability(product, subCategory, ingredients);

        if (applicability.isExempt) {
            return [];
        }

        const isLiquid =
            category === 'bebida' ||
            subCategory === 'soda' ||
            subCategory === 'water' ||
            subCategory === 'alcohol';

        const thresholds = isLiquid
            ? { calories: 70, sugar: 5, saturatedFat: 3, sodiumMg: 100 }
            : { calories: 275, sugar: 10, saturatedFat: 4, sodiumMg: 400 };

        const seals = [];

        // Per Ley 20.606 (Art. 120 bis), CALORÍAS applies when sugars or saturated fats are added
        if (
            metrics.calories !== null &&
            metrics.calories >= thresholds.calories &&
            (applicability.applyAllThresholds ||
                applicability.hasAddedSugar ||
                applicability.hasAddedSaturatedFat)
        ) {
            seals.push({ key: 'calories', label: 'ALTO EN CALORÍAS' });
        }
        if (
            metrics.sugar !== null &&
            metrics.sugar >= thresholds.sugar &&
            (applicability.applyAllThresholds || applicability.hasAddedSugar)
        ) {
            seals.push({ key: 'sugars', label: 'ALTO EN AZÚCARES' });
        }
        if (
            metrics.saturatedFat !== null &&
            metrics.saturatedFat >= thresholds.saturatedFat &&
            (applicability.applyAllThresholds || applicability.hasAddedSaturatedFat)
        ) {
            seals.push({ key: 'saturated_fat', label: 'ALTO EN GRASAS SATURADAS' });
        }
        if (
            metrics.sodiumMg !== null &&
            metrics.sodiumMg >= thresholds.sodiumMg &&
            (applicability.applyAllThresholds || applicability.hasAddedSodium)
        ) {
            seals.push({ key: 'sodium', label: 'ALTO EN SODIO' });
        }

        return seals;
    }

    /**
     * Resolves canonical product category using metadata + accurate name keywords.
     */
    resolveCategory(product) {
        let category = product?.category || 'general';
        const nameNorm = normalizeText(product?.name || '');

        const supplementKeywords = [
            'creatina', 'creatine', 'proteina', 'protein', 'whey',
            'suplemento', 'aminoacidos', 'bcaa', 'glutamina', 'magnesio',
            'vitamina', 'vitamin', 'multivitaminico', 'pre-workout', 'pre entreno',
        ];
        const hygieneKeywords = [
            'shampoo', 'champu', 'jabon', 'soap', 'locion', 'desodorante',
            'deodorant', 'pasta dental', 'enjuague bucal', 'acondicionador',
            'body wash', 'cleanser', 'limpiador facial', 'protector solar', 'anthelios',
        ];
        const cosmeticKeywords = [
            'maquillaje', 'labial', 'rimel', 'base facial', 'polvo facial', 'delineador', 'serum facial',
        ];
        const beverageKeywords = [
            'bebida', 'gaseosa', 'refresco', 'soda', 'cola', 'jugo', 'nectar',
            'agua mineral', 'energética', 'energetica', 'cerveza', 'vino', 'te helado', 'isotonic',
        ];

        if (category === 'alimento') {
            if (matchesAnyWord(nameNorm, supplementKeywords)) {
                category = 'suplemento';
            } else if (matchesAnyWord(nameNorm, hygieneKeywords)) {
                category = 'higiene';
            } else if (matchesAnyWord(nameNorm, beverageKeywords)) {
                category = 'bebida';
            }
        } else if (category === 'general' || !category) {
            if (matchesAnyWord(nameNorm, hygieneKeywords)) category = 'higiene';
            else if (matchesAnyWord(nameNorm, cosmeticKeywords)) category = 'cosmetico';
            else if (matchesAnyWord(nameNorm, supplementKeywords)) category = 'suplemento';
            else if (matchesAnyWord(nameNorm, beverageKeywords)) category = 'bebida';
            else category = 'alimento';
        }

        return category;
    }

    /**
     * Evaluates a product based on its category, nutrition, ingredients, Chilean MINSAL seals,
     * and optional user Health Profile.
     * @param {Object} product
     * @param {Object | null} [userProfile=null]
     * @returns {Promise<Object | null>}
     */
    async evaluateProduct(product, userProfile = null) {
        if (!product) return null;

        const category = this.resolveCategory(product);
        const ingredients = product.details?.ingredients || product.ingredients || [];
        const seals = this.computeChileanSeals(product, category);
        const verifiedData = VerifiedService.checkVerification(
            product.brand,
            product.name,
            product.barcode || product.id
        );

        const evaluation = await this.performEvaluation(category, product, seals, verifiedData);
        evaluation.seals = seals;
        evaluation.ingredientAnalysis = this.analyzeIngredients(ingredients, category);

        // Apply Health Profile personalization
        const { personalAlerts, personalGroups } = this.evaluateUserProfile(
            product,
            category,
            seals,
            verifiedData,
            userProfile
        );
        evaluation.personalAlerts = personalAlerts;

        if (personalGroups.length > 0) {
            // Avoid duplicating a default group (e.g., replace generic "Diabéticos" with personalized one)
            const existingTypes = new Set(personalGroups.map((g) => g.type.toLowerCase()));
            const filteredBaseGroups = (evaluation.groups || []).filter((g) => {
                const lower = g.type.toLowerCase();
                if (existingTypes.has(lower)) return false;
                if (lower === 'diabéticos' && existingTypes.has('diabéticos / control glucémico')) return false;
                return true;
            });
            evaluation.groups = [...filteredBaseGroups, ...personalGroups];
        }

        // Ensure score bounds and status consistency
        evaluation.score = Math.max(1, Math.min(5, Math.round(evaluation.score)));
        evaluation.warnings = Array.from(new Set(evaluation.warnings || []));
        evaluation.contraindications = Array.from(new Set(evaluation.contraindications || []));

        return evaluation;
    }

    async performEvaluation(category, product, seals, verifiedData) {
        switch (category) {
            case 'alimento':
            case 'bebida':
                return this.evaluateFood(product, category, seals, verifiedData);
            case 'suplemento':
                return this.evaluateSupplement(product, verifiedData);
            case 'higiene':
            case 'cosmetico':
                return this.evaluateCosmetic(product, verifiedData);
            case 'medicamento':
                return this.evaluateMedication(product);
            default:
                return this.evaluateGeneral(product);
        }
    }

    analyzeIngredients(ingredients, category) {
        const list = Array.isArray(ingredients) ? ingredients : [];
        const isFoodLike = category === 'alimento' || category === 'bebida' || category === 'suplemento';
        const good = [];
        const bad = [];

        const foodGoodDict = [
            { patterns: ['avena', 'oats'], key: 'avena', name: 'Avena Integral', reason: 'Excelente fuente de fibra soluble (betaglucanos) y energía sostenida.' },
            { patterns: ['quinoa', 'quinua'], key: 'quinoa', name: 'Quinoa', reason: 'Proteína vegetal completa y rica en minerales.' },
            { patterns: ['chia'], key: 'chia', name: 'Semillas de Chía', reason: 'Ricas en Omega-3 vegetal, fibra y antioxidantes.' },
            { patterns: ['almendra', 'almendras', 'almonds'], key: 'almendras', name: 'Almendras', reason: 'Grasas saludables monoinsaturadas y vitamina E.' },
            { patterns: ['aceite de oliva', 'olive oil'], key: 'aceite_oliva', name: 'Aceite de Oliva', reason: 'Grasa cardioprotectora rica en polifenoles.' },
            { patterns: ['aceite de aguacate', 'avocado oil'], key: 'aceite_aguacate', name: 'Aceite de Aguacate', reason: 'Grasa saludable estable, sin aceites refinados.' },
            { patterns: ['whey protein isolate', 'proteina aislada', 'aislado de proteina'], key: 'proteina_aislada', name: 'Aislado de Proteína', reason: 'Alta pureza proteica para recuperación muscular.' },
            { patterns: ['creatina monohidrato', 'creatine monohydrate'], key: 'creatina', name: 'Creatina Monohidrato', reason: 'Forma más estudiada, segura y efectiva.' },
            { patterns: ['citrato de magnesio', 'magnesium citrate', 'bisglicinato de magnesio'], key: 'magnesio', name: 'Magnesio Biodisponible', reason: 'Alta absorción y excelente tolerancia.' },
            { patterns: ['cacao', 'cocoa'], key: 'cacao', name: 'Cacao Puro', reason: 'Fuente natural de polifenoles antioxidantes y magnesio.' },
            { patterns: ['stevia', 'esteviol'], key: 'stevia', name: 'Stevia', reason: 'Endulzante natural sin calorías ni impacto glucémico.' },
            { patterns: ['claras de huevo', 'egg whites'], key: 'clara_huevo', name: 'Claras de Huevo', reason: 'Proteína completa de alta biodisponibilidad.' },
        ];

        const foodBadDict = [
            { patterns: ['jarabe de maiz', 'high fructose corn syrup', 'jmaf', 'hfcs', 'corn syrup'], key: 'jmaf', name: 'Jarabe de Maíz (JMAF)', reason: 'Edulcorante ultraprocesado asociado a sobrecarga metabólica.' },
            { patterns: ['grasas trans', 'trans fat', 'parcialmente hidrogenado', 'partially hydrogenated'], key: 'grasas_trans', name: 'Grasas Trans', reason: 'Altamente perjudiciales para la salud cardiovascular.' },
            { patterns: ['aceite de palma', 'palm oil', 'grasa de palma'], key: 'aceite_palma', name: 'Aceite de Palma', reason: 'Alto en grasas saturadas y procesamiento industrial.' },
            { patterns: ['azucar', 'sugar', 'sacarosa', 'sucrose'], key: 'azucar', name: 'Azúcar Añadido', reason: 'Eleva la glucosa rápidamente y aporta calorías vacías.' },
            { patterns: ['maltodextrina', 'maltodextrin'], key: 'maltodextrina', name: 'Maltodextrina', reason: 'Carbohidrato refinado con índice glucémico muy alto.' },
            { patterns: ['aspartamo', 'aspartame', 'e951'], key: 'aspartamo', name: 'Aspartamo (E951)', reason: 'Edulcorante artificial bajo debate científico.' },
            { patterns: ['acesulfamo', 'acesulfame', 'e950'], key: 'acesulfamo', name: 'Acesulfamo K (E950)', reason: 'Edulcorante sintético frecuente en ultraprocesados.' },
            { patterns: ['glutamato monosodico', 'monosodium glutamate', 'msg', 'e621'], key: 'glutamato', name: 'Glutamato Monosódico', reason: 'Potenciador de sabor que aporta sodio y favorece sobreconsumo.' },
            { patterns: ['nitrito de sodio', 'sodium nitrite', 'nitrito', 'e250', 'e249', 'e251', 'e252'], key: 'nitritos', name: 'Nitritos / Nitratos', reason: 'Conservantes cárnicos asociados a formación de nitrosaminas.' },
            { patterns: ['benzoato de sodio', 'sodium benzoate', 'e211'], key: 'benzoato', name: 'Benzoato de Sodio (E211)', reason: 'Conservante sintético a moderar en bebidas ácidas.' },
            { patterns: ['dioxido de titanio', 'titanium dioxide', 'e171'], key: 'dioxido_titanio', name: 'Dióxido de Titanio (E171)', reason: 'Aditivo blanqueador prohibido en alimentos en la UE.' },
            { patterns: ['tartrazina', 'e102', 'rojo 40', 'red 40', 'e129', 'e110', 'e122', 'e124', 'e133', 'colorante artificial'], key: 'colorantes', name: 'Colorantes Artificiales', reason: 'Pigmentos sintéticos sin valor nutricional con potencial alergénico.' },
            { patterns: ['bha', 'bht', 'tbhq', 'e320', 'e321'], key: 'bha_bht', name: 'Antioxidantes BHA/BHT', reason: 'Conservantes derivados del petróleo cuestionados.' },
        ];

        const beautyGoodDict = [
            { patterns: ['aloe vera', 'aloe barbadensis'], key: 'aloe', name: 'Aloe Vera', reason: 'Hidratante y calmante botánico natural.' },
            { patterns: ['acido hialuronico', 'hyaluronic acid', 'sodium hyaluronate', 'hialuronato de sodio'], key: 'hialuronico', name: 'Ácido Hialurónico', reason: 'Humectante biocompatible de alta retención de agua.' },
            { patterns: ['glicerina', 'glycerin'], key: 'glicerina', name: 'Glicerina', reason: 'Humectante seguro que protege la barrera cutánea.' },
            { patterns: ['pantenol', 'panthenol'], key: 'pantenol', name: 'Pantenol (Vit B5)', reason: 'Repara, calma y suaviza piel y cabello.' },
            { patterns: ['niacinamida', 'niacinamide'], key: 'niacinamida', name: 'Niacinamida (Vit B3)', reason: 'Fortalece la barrera, calma rojeces y regula sebo.' },
            { patterns: ['ceramida', 'ceramide', 'ceramides'], key: 'ceramidas', name: 'Ceramidas', reason: 'Lípidos esenciales que restauran la barrera dérmica.' },
            { patterns: ['manteca de karite', 'shea butter', 'butyrospermum parkii'], key: 'karite', name: 'Manteca de Karité', reason: 'Emoliente natural altamente nutritivo.' },
            { patterns: ['tocoferol', 'tocopherol'], key: 'tocoferol', name: 'Tocoferol (Vit E)', reason: 'Antioxidante natural que protege la piel y la fórmula.' },
            { patterns: ['oxido de zinc', 'zinc oxide'], key: 'oxido_zinc', name: 'Óxido de Zinc', reason: 'Filtro UV mineral seguro y calmante.' },
            { patterns: ['cetyl alcohol', 'cetearyl alcohol', 'stearyl alcohol', 'alcohol cetilico', 'alcohol cetoestearilico'], key: 'alcoholes_grasos', name: 'Alcoholes Grasos', reason: 'Emolientes seguros que suavizan y estabilizan la crema sin resecar.' },
        ];

        const beautyBadDict = [
            { patterns: ['paraben', 'parabeno', 'methylparaben', 'propylparaben', 'butylparaben'], key: 'parabenos', name: 'Parabenos', reason: 'Conservantes sintéticos con sospecha de disrupción hormonal.' },
            { patterns: ['sodium lauryl sulfate', 'sodium laureth sulfate', 'ammonium lauryl sulfate', 'lauril sulfato de sodio', 'sls', 'sles'], key: 'sulfatos', name: 'Sulfatos (SLS/SLES)', reason: 'Detergentes agresivos que pueden resecar o irritar.' },
            { patterns: ['formaldehyde', 'formaldehido', 'dmdm hydantoin', 'imidazolidinyl urea', 'diazolidinyl urea'], key: 'formaldehido', name: 'Liberadores de Formaldehído', reason: 'Conservantes sensibilizantes de alto riesgo irritativo.' },
            { patterns: ['methylisothiazolinone', 'methylchloroisothiazolinone'], key: 'mit', name: 'Metilisotiazolinona (MIT)', reason: 'Alto potencial de dermatitis alérgica de contacto.' },
            { patterns: ['parfum', 'fragrance', 'fragancia'], key: 'fragancia', name: 'Fragancia / Parfum', reason: 'Causa frecuente de alergias en pieles sensibles.' },
            { patterns: ['triclosan'], key: 'triclosan', name: 'Triclosán', reason: 'Antimicrobiano restringido por preocupación endocrina.' },
            { patterns: ['phthalate', 'ftalato'], key: 'ftalatos', name: 'Ftalatos', reason: 'Asociados a disrupción endocrina.' },
            { patterns: ['oxybenzone', 'oxibenzona', 'benzophenone-3'], key: 'oxibenzona', name: 'Oxibenzona', reason: 'Filtro UV controversial por absorción e impacto ambiental.' },
            { patterns: ['petrolatum', 'paraffinum liquidum', 'mineral oil'], key: 'petrolato', name: 'Petrolato / Aceite Mineral', reason: 'Oclusivo petroquímico sin aporte de nutrientes activos.' },
            { patterns: ['aluminum chlorohydrate', 'aluminum zirconium', 'clorhidrato de aluminio'], key: 'aluminio', name: 'Sales de Aluminio', reason: 'Pueden irritar axilas sensibles y obstruir glándulas sudoríparas.' },
        ];

        const goodDict = isFoodLike ? foodGoodDict : beautyGoodDict;
        const badDict = isFoodLike ? foodBadDict : beautyBadDict;

        for (const rawIng of list) {
            const norm = normalizeText(rawIng);
            if (!norm) continue;

            for (const entry of goodDict) {
                if (matchesAnyWord(norm, entry.patterns)) {
                    good.push({ key: entry.key, name: entry.name, reason: entry.reason });
                }
            }

            if (!isFoodLike) {
                if (isDryingCosmeticAlcohol(norm)) {
                    bad.push({
                        key: 'alcohol_denat',
                        name: 'Alcohol Denat / Etanol',
                        reason: 'Puede deshidratar e irritar la barrera cutánea en pieles sensibles.',
                    });
                    continue;
                }
                if (isFattyAlcohol(norm) || isBenignCosmeticSodium(norm)) {
                    continue;
                }
            }

            for (const entry of badDict) {
                if (entry.key === 'azucar' && (hasWordMatch(norm, 'sin azucar') || hasWordMatch(norm, 'sugar free'))) {
                    continue;
                }
                if (matchesAnyWord(norm, entry.patterns)) {
                    bad.push({ key: entry.key, name: entry.name, reason: entry.reason });
                }
            }
        }

        const dedupeByKey = (arr) => {
            const seen = new Set();
            return arr.filter((item) => {
                if (seen.has(item.key)) return false;
                seen.add(item.key);
                return true;
            });
        };

        return {
            best: dedupeByKey(good),
            poor: dedupeByKey(bad),
        };
    }

    evaluateFood(product, category = 'alimento', seals = [], verifiedData = null) {
        const metrics = extractNutritionMetrics(product);
        const ingredients = product.details?.ingredients || [];
        const additives = product.additives || [];
        const subCategory = this.detectSubCategory(product.name || '', category, ingredients);
        const isLiquid = category === 'bebida' || ['soda', 'water', 'alcohol'].includes(subCategory);

        const flaggedIngredients = this.findCriticalIngredients(product, category);
        const reasons = [];
        const warnings = seals.map((s) => s.label);
        const contraindications = [];

        let rating;

        if (!metrics.hasData) {
            // Do NOT blindly award 5/5 when nutrition data is missing!
            if (subCategory === 'water') {
                rating = 5;
            } else if (verifiedData) {
                rating = 4;
            } else {
                rating = 3;
            }

            if (flaggedIngredients.length >= 3 || product.novaGroup === 4) {
                rating = Math.min(rating, 2);
                reasons.push('múltiples aditivos o grado de ultraprocesamiento elevado');
            } else if (flaggedIngredients.length > 0) {
                rating = Math.min(rating, 3);
                reasons.push('presencia de ingredientes procesados o aditivos');
            } else if (product.nutriScore === 'a' || product.nutriScore === 'b') {
                rating = Math.max(rating, 4);
            } else if (product.nutriScore === 'e') {
                rating = Math.min(rating, 2);
                reasons.push('Nutri-Score E');
            }
        } else {
            rating = 5;

            const sugarHigh = isLiquid ? 5 : 10;
            const sugarVeryHigh = isLiquid ? 10 : 20;
            const satFatHigh = isLiquid ? 3 : 4;
            const satFatVeryHigh = isLiquid ? 6 : 8;
            const sodiumHigh = isLiquid ? 100 : 400;
            const sodiumVeryHigh = isLiquid ? 250 : 800;

            if (metrics.sugar !== null) {
                if (metrics.sugar >= sugarVeryHigh) {
                    reasons.push('muy alto contenido de azúcares');
                    rating -= 2;
                } else if (metrics.sugar >= sugarHigh) {
                    reasons.push('alto contenido de azúcares');
                    rating -= 1;
                }
            }

            if (metrics.saturatedFat !== null) {
                if (metrics.saturatedFat >= satFatVeryHigh) {
                    reasons.push('muy alto contenido de grasas saturadas');
                    rating -= 1.5;
                } else if (metrics.saturatedFat >= satFatHigh) {
                    reasons.push('alto contenido de grasas saturadas');
                    rating -= 1;
                }
            }

            if (metrics.sodiumMg !== null) {
                if (metrics.sodiumMg >= sodiumVeryHigh) {
                    reasons.push('sodio muy elevado');
                    rating -= 1.5;
                } else if (metrics.sodiumMg >= sodiumHigh) {
                    reasons.push('alto contenido de sodio');
                    rating -= 1;
                }
            }

            if (flaggedIngredients.length >= 3 || product.novaGroup === 4) {
                reasons.push('ingredientes ultraprocesados o aditivos de atención');
                rating -= 1;
            }

            // Positive nutritional offsets (fiber, protein, clean formula)
            if (metrics.fiber !== null && metrics.fiber >= 5 && rating < 5) {
                rating += 0.5;
            }
            if (metrics.proteins !== null && metrics.proteins >= 12 && rating < 5) {
                rating += 0.5;
            }
            if (subCategory === 'alcohol') {
                rating = Math.min(rating, 2);
                reasons.push('contenido alcohólico');
                warnings.push('Bebida alcohólica: consumo exclusivo mayores de 18 años');
            }
        }

        // Check concerning E-numbers in explicit additives tag list too
        if (additives.some((a) => CONCERNING_ENUMBER_REGEX.test(normalizeText(a)))) {
            if (!warnings.includes('Contiene aditivos alimentarios de atención')) {
                warnings.push('Contiene aditivos alimentarios de atención');
            }
        }

        rating = Math.max(1, Math.min(5, Math.round(rating)));
        const status = rating >= 4 ? 'good' : rating === 3 ? 'regular' : 'bad';
        const statusEs = STATUS_LABELS_ES[status];

        let nutritionExplanation;
        if (!metrics.hasData) {
            nutritionExplanation =
                reasons.length > 0
                    ? `No se encontró tabla nutricional completa; este producto es ${statusEs} por ${reasons.join(' y ')}.`
                    : 'No se encontró tabla nutricional completa en la fuente. Evaluación preliminar basada en los ingredientes declarados.';
        } else if (reasons.length > 0) {
            nutritionExplanation = `Este producto es ${statusEs} debido a ${reasons.join(' y ')}.`;
        } else {
            nutritionExplanation = 'Este producto presenta un perfil nutricional equilibrado y sin excesos críticos.';
        }

        const groups = [
            {
                type: 'Nutrición',
                rating,
                explanation: nutritionExplanation,
                recommendations:
                    !metrics.hasData
                        ? 'Revisa la tabla nutricional impresa en el envase antes de consumir regularmente.'
                        : status === 'bad'
                            ? 'Reservar para consumo ocasional y priorizar opciones con menos sellos o aditivos.'
                            : status === 'regular'
                                ? 'Apto para consumo moderado vigilando el tamaño de la porción.'
                                : 'Buena alternativa para incluir dentro de una alimentación balanceada.',
            },
        ];

        // Include baseline glycemic summary only when nutrition data or sugar info is available
        if (metrics.hasData && metrics.sugar !== null) {
            const sugarHighThreshold = isLiquid ? 5 : 10;
            const diabeticRating = metrics.sugar >= sugarHighThreshold * 1.5 ? 1 : metrics.sugar >= sugarHighThreshold ? 2 : metrics.sugar >= 5 ? 3 : 5;
            groups.push({
                type: 'Diabéticos',
                rating: diabeticRating,
                explanation:
                    metrics.sugar >= sugarHighThreshold
                        ? `Aporta ${metrics.sugar.toFixed(1)} g de azúcares por 100 ${isLiquid ? 'ml' : 'g'}, lo que puede elevar la glucemia rápidamente.`
                        : `Aporte controlado de azúcares (${metrics.sugar.toFixed(1)} g por 100 ${isLiquid ? 'ml' : 'g'}).`,
                recommendations:
                    metrics.sugar >= sugarHighThreshold
                        ? 'Evitar o limitar estrictamente la porción; consultar con nutricionista o diabetólogo.'
                        : 'Compatible en porciones adecuadas según tu plan glucémico.',
            });
        }

        return {
            status,
            score: rating,
            groups,
            warnings,
            contraindications,
        };
    }

    evaluateSupplement(product, verifiedData = null) {
        const nameNorm = normalizeText(product.name || '');
        const flagged = this.findCriticalIngredients(product, 'suplemento');
        const hasIngredients = (product.details?.ingredients || []).length > 0;

        let rating = verifiedData ? 5 : hasIngredients ? 4 : 3;
        const reasons = [];
        const recommendations = [];
        const warnings = ['Los suplementos complementan y no reemplazan una alimentación equilibrada.'];
        const contraindications = ['Consultar con un profesional de la salud en menores de 18 años, embarazo o patologías crónicas.'];

        if (hasWordMatch(nameNorm, 'creatina') || hasWordMatch(nameNorm, 'creatine')) {
            reasons.push('La creatina monohidratada cuenta con sólido respaldo científico en seguridad y rendimiento físico.');
            recommendations.push('Mantener una hidratación adecuada (3-5 g diarios habitualmente).');
        } else if (hasWordMatch(nameNorm, 'proteina') || hasWordMatch(nameNorm, 'protein') || hasWordMatch(nameNorm, 'whey')) {
            reasons.push('Suplemento proteico práctico para cubrir requerimientos diarios de proteína y apoyar la recuperación muscular.');
            recommendations.push('Ajustar la porción a tu ingesta total diaria de proteínas.');
        } else if (hasWordMatch(nameNorm, 'pre-workout') || hasWordMatch(nameNorm, 'pre entreno')) {
            reasons.push('Fórmula estimulante diseñada para el rendimiento agudo; vigilar la dosis total de cafeína.');
            recommendations.push('Evitar su consumo dentro de las 6 horas previas al sueño.');
            rating = Math.min(rating, 3);
            warnings.push('Puede contener altas dosis de estimulantes (cafeína)');
        } else {
            reasons.push(
                hasIngredients
                    ? 'Suplemento nutricional orientado a necesidades específicas.'
                    : 'Suplemento con lista de ingredientes incompleta en la fuente.'
            );
            recommendations.push('Verificar dosis y compatibilidad con tu nutricionista o médico.');
        }

        if (flagged.length >= 2 && !verifiedData) {
            rating = Math.max(2, rating - 1);
            reasons.push(`Contiene ${flagged.length} aditivos o edulcorantes de atención.`);
            warnings.push('Contiene edulcorantes o aditivos artificiales');
        }

        const status = rating >= 4 ? 'good' : rating === 3 ? 'regular' : 'bad';

        return {
            status,
            score: rating,
            groups: [
                {
                    type: 'Uso Deportivo / Salud',
                    rating,
                    explanation: reasons.join(' '),
                    recommendations: recommendations.join(' '),
                },
            ],
            warnings,
            contraindications,
        };
    }

    evaluateCosmetic(product, verifiedData = null) {
        const ingredients = product.details?.ingredients || [];
        const found = ingredients.filter((i) => isConcerningCosmeticIngredient(i));
        const hasIngredients = ingredients.length > 0;

        let rating;
        let explanation;
        let recommendations;
        const warnings = [];

        if (!hasIngredients) {
            rating = verifiedData ? 5 : 3;
            explanation = verifiedData
                ? 'Producto verificado por SaludAppble con estándares de seguridad dermatológica.'
                : 'No se encontró la lista INCI completa para este producto.';
            recommendations = 'Revisa el listado INCI en el envase si tienes alergias conocidas.';
        } else if (verifiedData && found.length === 0) {
            rating = 5;
            explanation = 'Fórmula dermatológicamente limpia, sin sulfatos agresivos, parabenos ni alcohol secante.';
            recommendations = 'Excelente opción para el uso diario.';
        } else if (found.length >= 3) {
            rating = 2;
            explanation = `Se detectaron ${found.length} ingredientes potencialmente irritantes o cuestionados (${found.slice(0, 3).join(', ')}).`;
            recommendations = 'Realizar una prueba de parche en el antebrazo o evaluar alternativas más suaves.';
            warnings.push('Contiene varios ingredientes irritantes o controversiales');
        } else if (found.length > 0) {
            rating = 3;
            explanation = `Contiene ${found.length} componente${found.length > 1 ? 's' : ''} de atención (${found.join(', ')}) que pueden sensibilizar pieles reactivas.`;
            recommendations = 'Usar con precaución si tienes piel sensible, atópica o rosácea.';
            warnings.push('Contiene ingredientes de atención dermatológica');
        } else {
            rating = 5;
            explanation = 'Fórmula limpia y biocompatible sin los principales irritantes o conservantes controversiales.';
            recommendations = 'Adecuado para uso diario en la mayoría de los tipos de piel.';
        }

        const status = rating >= 4 ? 'good' : rating === 3 ? 'regular' : 'bad';

        return {
            status,
            score: rating,
            groups: [
                {
                    type: 'Seguridad Dermatológica',
                    rating,
                    explanation,
                    recommendations,
                },
            ],
            warnings,
            contraindications: [],
        };
    }

    evaluateMedication(product) {
        const labelWarnings = Array.isArray(product?.details?.warnings)
            ? product.details.warnings.filter(Boolean).slice(0, 2)
            : [];

        return {
            status: 'regular',
            score: 3,
            groups: [
                {
                    type: 'Uso Clínico',
                    rating: 4,
                    explanation: 'Medicamento con principios activos registrados. Su seguridad depende de la dosis e indicación clínica.',
                    recommendations: 'Seguir estrictamente la posología indicada por tu médico o químico farmacéutico.',
                },
                {
                    type: 'Seguridad Farmacológica',
                    rating: 3,
                    explanation: 'Todo medicamento puede producir efectos adversos o interacciones con otros fármacos.',
                    recommendations: 'No automedicarse. Leer el folleto informativo completo antes de usar.',
                },
            ],
            warnings: ['Uso responsable bajo orientación médica o farmacéutica', ...labelWarnings],
            contraindications: ['Verifica posibles interacciones medicamentosas y alergias con un profesional de la salud.'],
        };
    }

    evaluateGeneral(product) {
        return {
            status: 'regular',
            score: 3,
            groups: [
                {
                    type: 'Evaluación General',
                    rating: 3,
                    explanation: 'Información limitada para clasificar completamente este producto.',
                    recommendations: 'Revisa directamente la etiqueta del fabricante antes de su uso.',
                },
            ],
            warnings: [],
            contraindications: [],
        };
    }

    /**
     * Generates personalized alerts and tailored evaluation groups for active flags in `userProfile`.
     */
    evaluateUserProfile(product, category, seals, verifiedData, userProfile) {
        const personalAlerts = [];
        const personalGroups = [];

        if (!userProfile || typeof userProfile !== 'object') {
            return { personalAlerts, personalGroups };
        }

        const ingredients = product?.details?.ingredients || product?.ingredients || [];
        const allergens = product?.allergens || [];
        const activeIngredients = (product?.details?.activeIngredients || []).map((a) =>
            typeof a === 'string' ? a : a?.name || ''
        );
        const allTextItems = [...ingredients, ...allergens, ...activeIngredients];
        const allWithName = [...allTextItems, product?.name || ''];
        const metrics = extractNutritionMetrics(product);
        const subCategory = this.detectSubCategory(product?.name || '', category, ingredients);
        const isFoodOrDrink = category === 'alimento' || category === 'bebida';
        const isIngestible = isFoodOrDrink || category === 'suplemento';
        const isTopical = category === 'higiene' || category === 'cosmetico';
        const isLiquid = category === 'bebida' || ['soda', 'water', 'alcohol'].includes(subCategory);

        // 1. DIABETIC
        if (userProfile.diabetic && isIngestible) {
            const highGiIngredients = findMatchingItems(
                ingredients,
                [
                    'azucar', 'sugar', 'sacarosa', 'sucrose', 'jarabe de maiz', 'corn syrup',
                    'jmaf', 'hfcs', 'jarabe de glucosa', 'glucose syrup', 'fructosa', 'fructose',
                    'dextrosa', 'dextrose', 'maltodextrina', 'maltodextrin', 'miel', 'honey',
                    'jarabe de agave', 'panela', 'melaza',
                ],
                (norm) => (hasWordMatch(norm, 'sin azucar') || hasWordMatch(norm, 'sugar free') ? '' : norm)
            );
            const hasSugarSeal = seals.some((s) => s.key === 'sugars');
            const sugarVal = metrics.sugar;

            if (hasSugarSeal || (sugarVal !== null && sugarVal >= (isLiquid ? 5 : 10))) {
                personalAlerts.push({
                    profileKey: 'diabetic',
                    severity: 'high',
                    title: 'Alto impacto glucémico',
                    detail: `Contiene ${sugarVal !== null ? `${sugarVal.toFixed(1)} g de azúcares por 100 ${isLiquid ? 'ml' : 'g'}` : 'azúcares elevados'}${highGiIngredients.length ? ` (${highGiIngredients.slice(0, 2).join(', ')})` : ''}. Puede generar picos rápidos de glucosa.`,
                });
                personalGroups.push({
                    type: 'Diabéticos / Control Glucémico',
                    rating: 1,
                    explanation: 'Alto aporte de azúcares o carbohidratos de rápida absorción no recomendable para control glucémico.',
                    recommendations: 'Evitar o reemplazar por versiones sin azúcares añadidos y ricas en fibra.',
                });
            } else if (highGiIngredients.length > 0 || (sugarVal !== null && sugarVal >= 5)) {
                personalAlerts.push({
                    profileKey: 'diabetic',
                    severity: 'medium',
                    title: 'Presencia de azúcares o alto índice glucémico',
                    detail: highGiIngredients.length > 0
                        ? `Incluye ${highGiIngredients.slice(0, 3).join(', ')}. Controla el tamaño de la porción.`
                        : `Aporta ${sugarVal.toFixed(1)} g de azúcar por 100 g. Modera la porción.`,
                });
                personalGroups.push({
                    type: 'Diabéticos / Control Glucémico',
                    rating: 3,
                    explanation: 'Contiene ingredientes con potencial de elevar la glucemia si se excede la porción.',
                    recommendations: 'Acompañar con proteína o fibra y monitorear la porción.',
                });
            } else if (metrics.hasData || ingredients.length > 0) {
                personalGroups.push({
                    type: 'Diabéticos / Control Glucémico',
                    rating: 5,
                    explanation: 'Bajo contenido de azúcares y sin jarabes de alto índice glucémico detectados.',
                    recommendations: 'Opción favorable dentro de un plan de control glucémico.',
                });
            }
        }

        // 2. HYPERTENSIVE
        if (userProfile.hypertensive && isIngestible) {
            const hasSodiumSeal = seals.some((s) => s.key === 'sodium');
            const sodiumMg = metrics.sodiumMg;
            const sodiumAdditives = findMatchingItems(ingredients, [
                'glutamato monosodico', 'monosodium glutamate', 'msg', 'e621',
                'nitrito de sodio', 'sodium nitrite', 'e250', 'benzoato de sodio', 'e211',
                'salsa de soja', 'soy sauce',
            ]);
            const stimulantHits = findMatchingItems(allWithName, ['cafeina', 'caffeine', 'guarana', 'pre-workout', 'pre entreno', 'energetica']);

            if (hasSodiumSeal || (sodiumMg !== null && sodiumMg >= (isLiquid ? 100 : 400))) {
                personalAlerts.push({
                    profileKey: 'hypertensive',
                    severity: 'high',
                    title: 'Alto en sodio para hipertensión',
                    detail: `Aporta ${sodiumMg !== null ? `${Math.round(sodiumMg)} mg de sodio por 100 ${isLiquid ? 'ml' : 'g'}` : 'niveles elevados de sodio'}, superando el umbral recomendado para presión arterial controlada.`,
                });
                personalGroups.push({
                    type: 'Hipertensión / Control de Sodio',
                    rating: 1,
                    explanation: 'Contenido elevado de sodio que puede favorecer la elevación de la presión arterial y retención de líquidos.',
                    recommendations: 'Evitar consumo frecuente y buscar alternativas reducidas en sodio.',
                });
            } else if ((sodiumMg !== null && sodiumMg >= 250) || sodiumAdditives.length > 0 || stimulantHits.length > 0) {
                const detailParts = [];
                if (sodiumMg !== null && sodiumMg >= 250) detailParts.push(`sodio moderado (${Math.round(sodiumMg)} mg/100g)`);
                if (sodiumAdditives.length > 0) detailParts.push(`aditivos sódicos (${sodiumAdditives.slice(0, 2).join(', ')})`);
                if (stimulantHits.length > 0) detailParts.push('estimulantes que pueden elevar transitoriamente la presión');
                personalAlerts.push({
                    profileKey: 'hypertensive',
                    severity: 'medium',
                    title: 'Precaución por sodio o estimulantes',
                    detail: `Se detectó ${detailParts.join(' y ')}.`,
                });
                personalGroups.push({
                    type: 'Hipertensión / Control de Sodio',
                    rating: 3,
                    explanation: `Requiere moderación debido a ${detailParts.join(' y ')}.`,
                    recommendations: 'Controlar la porción y el total de sodio del resto del día (<2000 mg/día).',
                });
            } else if (metrics.hasData) {
                personalGroups.push({
                    type: 'Hipertensión / Control de Sodio',
                    rating: 5,
                    explanation: 'Bajo contenido de sodio y libre de potenciadores sódicos críticos.',
                    recommendations: 'Compatible con una alimentación orientada al cuidado de la presión arterial.',
                });
            }
        }

        // 3. CELIAC / GLUTEN-FREE
        if (userProfile.celiac && (isIngestible || subCategory === 'oral-care')) {
            const nameAndBadges = normalizeText(`${product?.name || ''} ${(verifiedData?.badges || []).join(' ')} ${(verifiedData?.tags || []).join(' ')}`);
            const declaredGlutenFree =
                hasWordMatch(nameAndBadges, 'sin gluten') ||
                hasWordMatch(nameAndBadges, 'gluten free') ||
                hasWordMatch(nameAndBadges, 'gluten_free') ||
                hasWordMatch(nameAndBadges, 'libre de gluten');

            const glutenHits = findMatchingItems(
                allTextItems,
                [
                    'gluten', 'trigo', 'wheat', 'harina de trigo', 'wheat flour',
                    'cebada', 'barley', 'centeno', 'rye', 'espelta', 'spelt',
                    'kamut', 'triticale', 'malta', 'malt', 'semola', 'semolina',
                    'cuscus', 'bulgur', 'seitan',
                ],
                (norm) => (hasWordMatch(norm, 'sin gluten') || hasWordMatch(norm, 'gluten free') ? '' : norm)
            );
            const oatHits = findMatchingItems(allTextItems, ['avena', 'oats', 'oat']);

            if (glutenHits.length > 0 && !declaredGlutenFree) {
                personalAlerts.push({
                    profileKey: 'celiac',
                    severity: 'high',
                    title: 'Contiene gluten o cereales con gluten',
                    detail: `Detectado: ${glutenHits.slice(0, 3).join(', ')}. No apto para enfermedad celíaca.`,
                });
                personalGroups.push({
                    type: 'Celíaco / Sin Gluten',
                    rating: 1,
                    explanation: `Contiene ingredientes con gluten (${glutenHits.slice(0, 3).join(', ')}).`,
                    recommendations: 'No consumir. Elegir productos con certificación oficial libre de gluten.',
                });
            } else if (oatHits.length > 0 && !declaredGlutenFree) {
                personalAlerts.push({
                    profileKey: 'celiac',
                    severity: 'medium',
                    title: 'Contiene avena (verificar certificación sin gluten)',
                    detail: 'La avena suele presentar contaminación cruzada con trigo si no está certificada libre de gluten.',
                });
                personalGroups.push({
                    type: 'Celíaco / Sin Gluten',
                    rating: 3,
                    explanation: 'Incluye avena sin declaración explícita de certificación libre de gluten.',
                    recommendations: 'Confirmar el sello de espiga barrada o certificación sin TACC en el envase.',
                });
            } else if (ingredients.length > 0 || declaredGlutenFree) {
                personalGroups.push({
                    type: 'Celíaco / Sin Gluten',
                    rating: declaredGlutenFree ? 5 : 4,
                    explanation: declaredGlutenFree
                        ? 'Producto declarado libre de gluten y sin cereales con gluten en la lista.'
                        : 'No se detectan cereales con gluten en los ingredientes declarados.',
                    recommendations: 'Confirmar siempre en el envase la ausencia de trazas o contaminación cruzada.',
                });
            }
        }

        // 4. LACTOSE INTOLERANT
        if (userProfile.lactoseIntolerant && isIngestible) {
            const nameNorm = normalizeText(product?.name || '');
            const declaredLactoseFree =
                hasWordMatch(nameNorm, 'sin lactosa') ||
                hasWordMatch(nameNorm, 'lactose free') ||
                hasWordMatch(nameNorm, 'deslactosada') ||
                hasWordMatch(nameNorm, 'deslactosado');

            const dairyHits = findMatchingItems(
                allTextItems,
                [
                    'lactosa', 'lactose', 'leche', 'milk', 'suero de leche', 'whey',
                    'whey protein', 'crema de leche', 'nata', 'mantequilla', 'butter',
                    'queso', 'cheese', 'yogur', 'yogurt', 'caseina', 'casein',
                    'caseinato', 'lactosuero', 'leche en polvo', 'milk powder', 'buttermilk',
                ],
                stripPlantDairyExceptions
            );

            if (dairyHits.length > 0 && !declaredLactoseFree) {
                const onlyIsolate =
                    dairyHits.every((d) => normalizeText(d).includes('isolate') || normalizeText(d).includes('aislado'));
                personalAlerts.push({
                    profileKey: 'lactoseIntolerant',
                    severity: onlyIsolate ? 'medium' : 'high',
                    title: onlyIsolate ? 'Derivado lácteo aislado (baja lactosa)' : 'Contiene lactosa o derivados lácteos',
                    detail: onlyIsolate
                        ? `Detectado: ${dairyHits.join(', ')}. El aislado contiene trazas mínimas de lactosa; evaluar según tu sensibilidad.`
                        : `Detectado: ${dairyHits.slice(0, 3).join(', ')}. Puede provocar malestar digestivo.`,
                });
                personalGroups.push({
                    type: 'Intolerancia a la Lactosa',
                    rating: onlyIsolate ? 3 : 1,
                    explanation: `Contiene derivados lácteos (${dairyHits.slice(0, 3).join(', ')}).`,
                    recommendations: onlyIsolate
                        ? 'Probar tolerancia en pequeña dosis o preferir proteínas vegetales.'
                        : 'Evitar o preferir versiones sin lactosa / de origen vegetal.',
                });
            } else if (ingredients.length > 0 || declaredLactoseFree) {
                personalGroups.push({
                    type: 'Intolerancia a la Lactosa',
                    rating: 5,
                    explanation: declaredLactoseFree
                        ? 'Producto declarado sin lactosa.'
                        : 'No se detectaron lácteos ni lactosa en los ingredientes listados.',
                    recommendations: 'Apto según los ingredientes disponibles; revisar trazas en envase.',
                });
            }
        }

        // 5. VEGAN
        if (userProfile.vegan && category !== 'medicamento') {
            const isVerifiedVegan = verifiedData?.badges?.includes('vegan');
            const animalPatterns = isTopical
                ? [
                    'cera alba', 'beeswax', 'cera de abeja', 'lanolina', 'lanolin',
                    'carmin', 'carmine', 'cochinilla', 'ci 75470', 'colageno', 'collagen',
                    'queratina', 'keratin', 'seda', 'silk', 'miel', 'honey',
                    'propoleo', 'propolis', 'sebo', 'tallow', 'sodium tallowate',
                    'leche', 'milk', 'snail secretion', 'baba de caracol',
                ]
                : [
                    'carne', 'pollo', 'res', 'cerdo', 'pescado', 'atun', 'salmon',
                    'mariscos', 'camaron', 'anchoa', 'huevo', 'huevos', 'egg', 'eggs',
                    'clara de huevo', 'claras de huevo', 'yema de huevo', 'albumina',
                    'leche', 'milk', 'queso', 'cheese', 'mantequilla', 'butter',
                    'yogur', 'yogurt', 'suero de leche', 'whey', 'caseina', 'casein',
                    'lactosa', 'lactose', 'miel', 'honey', 'gelatina', 'gelatin',
                    'colageno', 'collagen', 'carmin', 'carmine', 'cochinilla', 'e120',
                    'manteca de cerdo', 'lard', 'sebo', 'tallow', 'aceite de pescado',
                    'fish oil', 'shellac', 'e904',
                ];

            const animalHits = isVerifiedVegan
                ? []
                : findMatchingItems(allTextItems, animalPatterns, stripPlantDairyExceptions);

            if (animalHits.length > 0) {
                personalAlerts.push({
                    profileKey: 'vegan',
                    severity: 'high',
                    title: 'No apto para dieta o estilo vegano',
                    detail: `Contiene ingredientes de origen animal: ${animalHits.slice(0, 3).join(', ')}.`,
                });
                personalGroups.push({
                    type: 'Apto Vegano',
                    rating: 1,
                    explanation: `Se detectaron componentes de origen animal (${animalHits.slice(0, 3).join(', ')}).`,
                    recommendations: 'Buscar una alternativa 100% vegetal certificada.',
                });
            } else if (ingredients.length > 0 || isVerifiedVegan) {
                personalGroups.push({
                    type: 'Apto Vegano',
                    rating: 5,
                    explanation: isVerifiedVegan
                        ? 'Producto verificado como vegano.'
                        : 'No se detectaron ingredientes evidentes de origen animal en la lista.',
                    recommendations: 'En caso de aromas o aditivos genéricos, confirmar el sello vegano en el empaque.',
                });
            }
        }

        // 6. SENSITIVE SKIN
        if (userProfile.sensitiveSkin && isTopical) {
            const highSkinIrritants = ingredients.filter((ing) => {
                const norm = normalizeText(ing);
                if (isFattyAlcohol(norm) || isBenignCosmeticSodium(norm)) return false;
                return (
                    isDryingCosmeticAlcohol(norm) ||
                    matchesAnyWord(norm, [
                        'parfum', 'fragrance', 'fragancia',
                        'sodium lauryl sulfate', 'sodium laureth sulfate', 'sls', 'sles',
                        'lauril sulfato de sodio', 'methylisothiazolinone', 'methylchloroisothiazolinone',
                        'formaldehyde', 'formaldehido', 'dmdm hydantoin',
                    ])
                );
            });

            const moderateSkinIrritants = ingredients.filter((ing) => {
                const norm = normalizeText(ing);
                if (isFattyAlcohol(norm) || isBenignCosmeticSodium(norm)) return false;
                return matchesAnyWord(norm, [
                    'limonene', 'linalool', 'citronellol', 'geraniol', 'eugenol',
                    'cinnamal', 'coumarin', 'citral', 'benzyl alcohol', 'benzyl salicylate',
                    'menthol', 'mentol', 'peppermint', 'mentha piperita', 'mentha arvensis',
                    'essential oil', 'aceite esencial', 'retinol', 'glycolic acid',
                    'acido glicolico', 'salicylic acid', 'acido salicilico', 'sodium bicarbonate',
                ]);
            });

            if (highSkinIrritants.length > 0) {
                personalAlerts.push({
                    profileKey: 'sensitiveSkin',
                    severity: 'high',
                    title: 'Alto riesgo de irritación en piel sensible',
                    detail: `Contiene ${highSkinIrritants.slice(0, 3).join(', ')}, conocidos desencadenantes de sequedad o dermatitis de contacto.`,
                });
                personalGroups.push({
                    type: 'Piel Sensible',
                    rating: 1,
                    explanation: `Incluye irritantes frecuentes para piel reactiva (${highSkinIrritants.slice(0, 3).join(', ')}).`,
                    recommendations: 'Preferir fórmulas sin fragancia, sin sulfatos y sin alcohol secante.',
                });
            } else if (moderateSkinIrritants.length > 0) {
                personalAlerts.push({
                    profileKey: 'sensitiveSkin',
                    severity: 'medium',
                    title: 'Posible sensibilidad cutánea',
                    detail: `Contiene ${moderateSkinIrritants.slice(0, 3).join(', ')}. Introducir gradualmente o probar en una zona pequeña.`,
                });
                personalGroups.push({
                    type: 'Piel Sensible',
                    rating: 3,
                    explanation: `Contiene componentes activos o aromáticos naturales (${moderateSkinIrritants.slice(0, 3).join(', ')}) que pueden sensibilizar pieles muy reactivas.`,
                    recommendations: 'Realizar prueba de parche en el antebrazo durante 24 horas antes de uso frecuente.',
                });
            } else if (ingredients.length > 0) {
                personalGroups.push({
                    type: 'Piel Sensible',
                    rating: 5,
                    explanation: 'Fórmula libre de fragancias, sulfatos agresivos y alcohol secante.',
                    recommendations: 'Excelente compatibilidad esperada para piel sensible o reactiva.',
                });
            }
        }

        // 7. PREGNANCY / LACTATION
        if (userProfile.pregnancy) {
            if (category === 'medicamento') {
                personalAlerts.push({
                    profileKey: 'pregnancy',
                    severity: 'high',
                    title: 'Precaución farmacológica en embarazo/lactancia',
                    detail: 'Nunca tomes medicamentos durante el embarazo o lactancia sin validación directa de tu obstetra o matrona.',
                });
                personalGroups.push({
                    type: 'Embarazo y Lactancia',
                    rating: 2,
                    explanation: 'Producto farmacéutico que requiere confirmación de seguridad materno-fetal.',
                    recommendations: 'Consultar siempre con tu médico tratante antes de utilizar.',
                });
            } else if (isTopical) {
                const highPregTopical = findMatchingItems(allTextItems, [
                    'retinol', 'retinal', 'retinaldehyde', 'retinyl palmitate', 'tretinoin',
                    'tretinoina', 'isotretinoin', 'adapalene', 'adapaleno', 'retinoid',
                    'hydroquinone', 'hidroquinona', 'formaldehyde', 'formaldehido',
                    'phthalate', 'ftalato', 'oxybenzone', 'oxibenzona', 'triclosan',
                ]);
                const modPregTopical = findMatchingItems(allTextItems, [
                    'salicylic acid', 'acido salicilico', 'paraben', 'parabeno',
                    'methylparaben', 'propylparaben', 'butylparaben',
                ]);

                if (highPregTopical.length > 0) {
                    personalAlerts.push({
                        profileKey: 'pregnancy',
                        severity: 'high',
                        title: 'Ingrediente no recomendado en embarazo',
                        detail: `Detectado: ${highPregTopical.slice(0, 3).join(', ')}. Evitar durante embarazo y consultar alternativas seguras (como ácido azelaico o bakuchiol).`,
                    });
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 1,
                        explanation: `Contiene activos tópicos contraindicados o desaconsejados en gestación (${highPregTopical.slice(0, 3).join(', ')}).`,
                        recommendations: 'Suspender su uso durante el embarazo y consultar con dermatología/obstetricia.',
                    });
                } else if (modPregTopical.length > 0) {
                    personalAlerts.push({
                        profileKey: 'pregnancy',
                        severity: 'medium',
                        title: 'Revisar uso tópico en embarazo',
                        detail: `Contiene ${modPregTopical.slice(0, 3).join(', ')}. Consultar concentración y frecuencia segura con tu especialista.`,
                    });
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 3,
                        explanation: `Incluye ${modPregTopical.slice(0, 2).join(', ')}, que amerita precaución en zonas extensas o altas concentraciones.`,
                        recommendations: 'Confirmar con tu dermatólogo u obstetra antes de uso diario.',
                    });
                } else if (ingredients.length > 0) {
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 5,
                        explanation: 'No se detectan retinoides, hidroquinona ni otros activos tópicos restringidos en embarazo.',
                        recommendations: 'Fórmula generalmente compatible; ante dudas puntuales consulta con tu profesional.',
                    });
                }
            } else if (isIngestible) {
                const isAlcohol = subCategory === 'alcohol' || findMatchingItems(allWithName, ['vino', 'cerveza', 'licor', 'vodka', 'whisky', 'pisco', 'ron', 'gin']).length > 0;
                const caffeineHits = findMatchingItems(allWithName, ['cafeina', 'caffeine', 'guarana', 'taurina', 'energetica', 'pre-workout', 'pre entreno']);
                const cautionFoodHits = findMatchingItems(allTextItems, ['aspartamo', 'aspartame', 'sacarina', 'ciclamato', 'nitrito', 'e250', 'ashwagandha', 'melatonina']);

                if (isAlcohol) {
                    personalAlerts.push({
                        profileKey: 'pregnancy',
                        severity: 'high',
                        title: 'Evitar alcohol en embarazo y lactancia',
                        detail: 'No existe un nivel seguro de consumo de alcohol durante la gestación.',
                    });
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 1,
                        explanation: 'Producto con contenido alcohólico contraindicado en embarazo.',
                        recommendations: 'Evitar completamente y elegir bebidas 0,0% sin alcohol.',
                    });
                } else if (caffeineHits.length > 0 || subCategory === 'pre-workout') {
                    const isEnergyOrPre = subCategory === 'pre-workout' || hasWordMatch(normalizeText(product?.name || ''), 'energetica');
                    personalAlerts.push({
                        profileKey: 'pregnancy',
                        severity: isEnergyOrPre ? 'high' : 'medium',
                        title: isEnergyOrPre ? 'Estimulantes elevados no recomendados en embarazo' : 'Contiene cafeína (moderar ingesta)',
                        detail: isEnergyOrPre
                            ? 'Las bebidas energéticas y pre-entrenos concentran estimulantes no recomendados en embarazo o lactancia.'
                            : 'Durante el embarazo se recomienda no superar 200 mg totales de cafeína al día.',
                    });
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: isEnergyOrPre ? 1 : 3,
                        explanation: `Presencia de estimulantes (${caffeineHits.slice(0, 2).join(', ')}).`,
                        recommendations: isEnergyOrPre
                            ? 'Evitar durante gestación y lactancia.'
                            : 'Contabilizar dentro del límite diario máximo de 200 mg de cafeína.',
                    });
                } else if (cautionFoodHits.length > 0 || subCategory === 'processed-meat') {
                    personalAlerts.push({
                        profileKey: 'pregnancy',
                        severity: 'medium',
                        title: 'Precaución alimentaria en embarazo',
                        detail: subCategory === 'processed-meat'
                            ? 'Embutidos y carnes procesadas requieren precaución por nitritos y seguridad microbiológica (consumir siempre bien cocidos).'
                            : `Contiene ${cautionFoodHits.slice(0, 2).join(', ')}; conviene moderar o consultar con tu médico.`,
                    });
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 3,
                        explanation: 'Contiene componentes que ameritan moderación o consulta obstétrica.',
                        recommendations: 'Priorizar alimentos frescos, bien cocidos y mínimamente procesados.',
                    });
                } else if (metrics.hasData || ingredients.length > 0) {
                    personalGroups.push({
                        type: 'Embarazo y Lactancia',
                        rating: 5,
                        explanation: 'Sin alertas específicas detectadas de alcohol, exceso de cafeína o ingredientes restringidos.',
                        recommendations: 'Mantener higiene alimentaria y variedad nutricional.',
                    });
                }
            }
        }

        // 8. ATHLETE
        if (userProfile.athlete && isIngestible) {
            const nameNorm = normalizeText(product?.name || '');
            const isHighProtein = (metrics.proteins !== null && metrics.proteins >= 15) || subCategory === 'protein';
            const isCreatine = subCategory === 'creatine' || hasWordMatch(nameNorm, 'creatina');
            const isAlcohol = subCategory === 'alcohol';
            const hasTransFat = findMatchingItems(ingredients, ['grasas trans', 'trans fat', 'parcialmente hidrogenado']).length > 0;

            if (isAlcohol || hasTransFat || (seals.length >= 3 && !isHighProtein)) {
                personalAlerts.push({
                    profileKey: 'athlete',
                    severity: 'medium',
                    title: 'Perfil poco favorable para rendimiento deportivo',
                    detail: isAlcohol
                        ? 'El alcohol interfiere con la síntesis proteica, la hidratación y la calidad del sueño reparador.'
                        : 'Alta densidad de sellos críticos o grasas industriales con bajo aporte para recuperación muscular.',
                });
                personalGroups.push({
                    type: 'Perfil Deportista',
                    rating: 2,
                    explanation: 'Aporte limitado para recuperación muscular o composición corporal deportiva.',
                    recommendations: 'Priorizar fuentes ricas en proteína completa, carbohidratos complejos y electrolitos.',
                });
            } else if (isCreatine || isHighProtein) {
                personalGroups.push({
                    type: 'Perfil Deportista',
                    rating: 5,
                    explanation: isCreatine
                        ? 'Ergogénico de categoría A con evidencia robusta para fuerza, potencia y recuperación.'
                        : `Aporte proteico destacado${metrics.proteins ? ` (${metrics.proteins.toFixed(1)} g / 100 g)` : ''} ideal para síntesis y reparación muscular.`,
                    recommendations: isCreatine
                        ? 'Consumir diariamente (3-5 g) junto a buena hidratación.'
                        : 'Excelente opción post-entrenamiento o para alcanzar tu meta proteica diaria.',
                });
            } else if (metrics.hasData) {
                const athleteRating = seals.length <= 1 ? 4 : 3;
                personalGroups.push({
                    type: 'Perfil Deportista',
                    rating: athleteRating,
                    explanation:
                        metrics.carbs !== null && metrics.carbs >= 30 && seals.length <= 1
                            ? 'Buena fuente de carbohidratos para recarga de glucógeno alrededor del entrenamiento.'
                            : 'Perfil nutricional intermedio para uso deportivo general.',
                    recommendations: 'Ajustar el momento de consumo según intensidad de tu entrenamiento.',
                });
            }
        }

        return { personalAlerts, personalGroups };
    }

    /**
     * Collects critical ingredients cleanly using the single unified ingredient
     * classification source of truth (`getIngredientStatus === 'bad'`), plus any
     * concerning E-codes listed in `product.additives`.
     */
    findCriticalIngredients(product, category) {
        const ingredients = product?.details?.ingredients || product?.ingredients || [];
        const additives = product?.additives || [];

        const hits = [];
        for (const item of ingredients) {
            if (!item || typeof item !== 'string') continue;
            if (this.getIngredientStatus(item, category) === 'bad') {
                hits.push(item.trim());
            }
        }

        for (const code of additives) {
            if (!code || typeof code !== 'string') continue;
            if (this.getIngredientStatus(code, category) === 'bad') {
                const formatted = code.trim().toUpperCase();
                if (!hits.some((h) => normalizeText(h).includes(normalizeText(formatted)))) {
                    hits.push(formatted);
                }
            }
        }

        return Array.from(new Set(hits));
    }

    detectSubCategory(name, category, ingredients = []) {
        const n = normalizeText(name);

        if (category === 'higiene' || category === 'cosmetico') {
            if (this.matches(n, ['solar', 'bloqueador', 'sun', 'spf', 'fps', 'uv', 'anthelios', 'proteccion solar'])) return 'sun-care';
            if (this.matches(n, ['pasta dental', 'dentifrico', 'diente', 'oral', 'enjuague bucal', 'bucal'])) return 'oral-care';
            if (this.matches(n, ['shampoo', 'champu', 'acondicionador', 'pelo', 'cabello', 'capilar', 'mascarilla capilar'])) return 'hair-care';
            if (this.matches(n, ['desodorante', 'deodorant', 'antitranspirante', 'axila'])) return 'deodorant';
            if (this.matches(n, ['cara', 'facial', 'rostro', 'serum', 'tonico', 'contorno', 'cleanser', 'limpiador'])) return 'skincare-face';
            if (this.matches(n, ['perfume', 'colonia', 'fragancia', 'eau de', 'parfum'])) return 'fragrance';
            if (this.matches(n, ['maquillaje', 'base', 'labial', 'sombras', 'rimel', 'mascara', 'polvo facial'])) return 'makeup';
            if (this.matches(n, ['jabon', 'soap', 'gel de ducha', 'ducha', 'bano', 'corporal', 'body wash'])) return 'body-wash';
            return 'skincare-general';
        }

        if (category === 'alimento' || category === 'bebida') {
            if (this.matches(n, ['vino', 'cerveza', 'licor', 'vodka', 'whisky', 'pisco', 'ron', 'gin'])) return 'alcohol';
            if (this.matches(n, ['agua', 'water']) && !this.matches(n, ['aguacate', 'avocado'])) return 'water';
            if (this.matches(n, ['refresco', 'soda', 'gaseosa', 'cola', 'bebida', 'energetica', 'jugo', 'nectar'])) return 'soda';
            if (this.matches(n, ['leche', 'yogur', 'yogurt', 'queso', 'mantequilla', 'lacteo', 'nata'])) return 'dairy';
            if (this.matches(n, ['jamon', 'salchicha', 'vienesa', 'embutido', 'carne', 'tocino', 'chorizo', 'salame'])) return 'processed-meat';
            if (this.matches(n, ['cereal', 'avena', 'granola', 'trigo', 'maiz', 'arroz', 'pasta', 'harina', 'pan'])) return 'grains';
            if (this.matches(n, ['salsa', 'ketchup', 'mayonesa', 'mayo', 'mostaza', 'aderezo', 'vinagreta'])) return 'sauce';
            if (this.matches(n, ['chicle', 'gomita', 'goma de mascar', 'caramelo', 'mints', 'candy', 'dulce', 'galleta', 'chocolate', 'bombon', 'confite', 'postre', 'pastel', 'bar', 'barra'])) return 'snack-sweet';
            if (this.matches(n, ['papas fritas', 'chips', 'nachos', 'salado', 'snack', 'mani'])) return 'snack-salty';
            return 'food-general';
        }

        if (category === 'suplemento') {
            if (this.matches(n, ['whey', 'proteina', 'protein', 'aislado'])) return 'protein';
            if (this.matches(n, ['creatina', 'creatine'])) return 'creatine';
            if (this.matches(n, ['vitamina', 'vitamin', 'multivitaminico', 'mineral', 'zinc', 'magnesio', 'hierro', 'omega'])) return 'vitamin';
            if (this.matches(n, ['pre-workout', 'pre entreno', 'cafeina', 'caffeine'])) return 'pre-workout';
            return 'supplement-general';
        }

        if (category === 'medicamento') {
            return 'medicamento';
        }

        return 'general';
    }

    matches(text, keywords) {
        return keywords.some((k) => hasWordMatch(text, normalizeText(k)));
    }

    getCategoryRules(subCategory) {
        const rules = {
            // BEBIDAS & ALIMENTOS
            'soda': {
                strictness: 5,
                focus: 'Salud Metabólica',
                pro: 'Diabetólogo o Nutricionista',
                perspective: 'Bebida con potencial impacto glucémico y dental. Evaluar azúcares libres, edulcorantes artificiales y ácido fosfórico.',
            },
            'dairy': {
                strictness: 3,
                focus: 'Salud Ósea y Digestiva',
                pro: 'Nutricionista',
                perspective: 'Fuente de calcio y proteínas de alto valor biológico. Revisar grasas saturadas, azúcares añadidos y tolerancia a la lactosa.',
            },
            'processed-meat': {
                strictness: 5,
                focus: 'Salud Cardiovascular',
                pro: 'Cardiólogo o Nutricionista',
                perspective: 'Atención al sodio elevado, grasas saturadas y nitritos conservantes (E249-E252). Reservar para consumo ocasional.',
            },
            'grains': {
                strictness: 3,
                focus: 'Control Glucémico',
                pro: 'Nutricionista',
                perspective: 'Base energética diaria. Preferir granos integrales con buen aporte de fibra para estabilizar la glucosa y mejorar la saciedad.',
            },
            'sauce': {
                strictness: 4,
                focus: 'Control de Sodio y Grasas',
                pro: 'Nutricionista',
                perspective: 'Suele concentrar sodio, azúcares ocultos o aceites refinados. Preferir fórmulas cortas con aceite de oliva o aguacate.',
            },
            'snack-sweet': {
                strictness: 5,
                focus: 'Salud Metabólica',
                pro: 'Nutricionista o Diabetólogo',
                perspective: 'Vigilar densidad calórica, azúcares añadidos y aceites refinados. Priorizar opciones con proteína real, cacao puro y fibra.',
            },
            'snack-salty': {
                strictness: 5,
                focus: 'Salud Cardiovascular',
                pro: 'Nutricionista',
                perspective: 'Frecuente combinación de sodio alto y aceites refinados que impactan la presión arterial y retención de líquidos.',
            },
            'alcohol': {
                strictness: 5,
                focus: 'Salud Hepática',
                pro: 'Médico / Hepatólogo',
                perspective: 'Aporta calorías vacías y exige metabolismo hepático directo. Limitar su consumo y evitar por completo en embarazo.',
            },
            'water': {
                strictness: 1,
                focus: 'Hidratación',
                pro: 'Nutricionista',
                perspective: 'Hidratación pura esencial para todas las funciones biológicas sin calorías ni aditivos.',
            },
            'food-general': {
                strictness: 3,
                focus: 'Balance Nutricional',
                pro: 'Nutricionista',
                perspective: 'Evaluar dentro del patrón alimentario diario priorizando ingredientes reconocibles y mínimos sellos.',
            },

            // BELLEZA E HIGIENE
            'sun-care': {
                strictness: 5,
                focus: 'Protección UV',
                pro: 'Dermatólogo',
                perspective: 'Barrera fundamental contra fotoenvejecimiento y daño celular. Verificar amplio espectro UVA/UVB y fotoestabilidad.',
            },
            'oral-care': {
                strictness: 5,
                focus: 'Salud Bucal',
                pro: 'Odontólogo',
                perspective: 'Evaluar presencia de flúor o hidroxiapatita para remineralización del esmalte y evitar abrasivos o SLS si hay sensibilidad.',
            },
            'hair-care': {
                strictness: 4,
                focus: 'Salud Capilar',
                pro: 'Dermatólogo / Tricólogo',
                perspective: 'Equilibrio entre limpieza y lípidos naturales. Preferir surfactantes suaves si hay cuero cabelludo sensible o cabello teñido.',
            },
            'skincare-face': {
                strictness: 5,
                focus: 'Barrera Cutánea',
                pro: 'Dermatólogo',
                perspective: 'Contacto prolongado en piel facial. Priorizar fórmulas biocompatibles, sin fragancia añadida y con activos respaldados.',
            },
            'deodorant': {
                strictness: 4,
                focus: 'Equilibrio Dérmico',
                pro: 'Dermatólogo',
                perspective: 'Zona de piel delgada y aplicación diaria. Vigilar alcohol secante, fragancias intensas y tolerancia a sales de aluminio.',
            },
            'fragrance': {
                strictness: 3,
                focus: 'Sensibilidad Cutánea',
                pro: 'Alergólogo / Dermatólogo',
                perspective: 'Alto potencial alergénico por mezcla de compuestos aromáticos. Aplicar con precaución en piel atópica o reactiva.',
            },
            'makeup': {
                strictness: 4,
                focus: 'No Comedogénico',
                pro: 'Dermatólogo',
                perspective: 'Contacto prolongado sobre poros. Asegurar fórmula biocompatible y desmaquillado completo al final del día.',
            },
            'body-wash': {
                strictness: 3,
                focus: 'Manto Hidrolipídico',
                pro: 'Dermatólogo',
                perspective: 'Limpieza corporal diaria. Preferir limpiadores suaves con pH equilibrado que no resequen la barrera cutánea.',
            },
            'skincare-general': {
                strictness: 4,
                focus: 'Seguridad Dermatológica',
                pro: 'Dermatólogo',
                perspective: 'Evaluación general de biocompatibilidad, conservantes y potencial irritante.',
            },

            // SUPLEMENTOS
            'protein': {
                strictness: 3,
                focus: 'Recuperación Muscular',
                pro: 'Nutricionista Deportivo',
                perspective: 'Aporte concentrado de aminoácidos esenciales. Revisar pureza, contenido de lactosa y edulcorantes añadidos.',
            },
            'creatine': {
                strictness: 2,
                focus: 'Rendimiento Deportivo',
                pro: 'Médico / Nutricionista Deportivo',
                perspective: 'Ergogénico de referencia con amplio respaldo en fuerza, potencia y seguridad en personas sanas.',
            },
            'vitamin': {
                strictness: 3,
                focus: 'Micronutrientes',
                pro: 'Médico / Nutricionista',
                perspective: 'Apoyo metabólico específico. Evaluar biodisponibilidad de la forma química y evitar megadosis innecesarias.',
            },
            'pre-workout': {
                strictness: 4,
                focus: 'Estimulación del SNC',
                pro: 'Médico Deportivo / Cardiólogo',
                perspective: 'Estimulantes del sistema nervioso central. Vigilar dosis total de cafeína, presión arterial y calidad del sueño.',
            },
            'supplement-general': {
                strictness: 3,
                focus: 'Suplementación',
                pro: 'Nutricionista',
                perspective: 'Apoyo nutricional complementario; evaluar pureza y dosis efectiva.',
            },

            // OTROS
            'medicamento': {
                strictness: 5,
                focus: 'Seguridad Farmacológica',
                pro: 'Médico Tratante / Químico Farmacéutico',
                perspective: 'Fármaco activo. Seguir estrictamente la posología, duración e indicaciones médicas oficiales.',
            },
            'general': {
                strictness: 3,
                focus: 'Bienestar General',
                pro: 'Profesional de la Salud',
                perspective: 'Análisis estándar de seguridad, etiquetado y composición.',
            },
        };

        return rules[subCategory] || rules['general'];
    }

    /**
     * Validates a response payload returned by an optional remote AI proxy (`EXPO_PUBLIC_AI_API_URL`).
     */
    validateCloudAnalysisSchema(data) {
        if (!data || typeof data !== 'object') return false;
        if (typeof data.title !== 'string' || !data.title.trim()) return false;
        if (typeof data.focus !== 'string' || !data.focus.trim()) return false;
        if (typeof data.humanExplanation !== 'string' || !data.humanExplanation.trim()) return false;
        if (!Array.isArray(data.sections) || data.sections.length === 0) return false;
        if (!data.sections.every((s) => s && typeof s.title === 'string' && typeof s.content === 'string')) {
            return false;
        }
        if (!Array.isArray(data.facts)) return false;
        if (!data.verdict || typeof data.verdict.label !== 'string' || typeof data.verdict.status !== 'string') {
            return false;
        }
        if (
            !data.professionalAdvice ||
            typeof data.professionalAdvice.specialist !== 'string' ||
            typeof data.professionalAdvice.message !== 'string'
        ) {
            return false;
        }
        return true;
    }

    /**
     * Calls optional external backend proxy if `EXPO_PUBLIC_AI_API_URL` is configured (12s timeout).
     * Never uses client-side LLM API keys. Returns validated object or null on any failure.
     */
    async tryCloudAnalysis(product, userProfile, localSeals, localPersonalAlerts, verifiedData, alternatives, criticalIngredients) {
        const apiUrl =
            typeof process !== 'undefined' && process.env && typeof process.env.EXPO_PUBLIC_AI_API_URL === 'string'
                ? process.env.EXPO_PUBLIC_AI_API_URL.trim()
                : '';

        if (!apiUrl || !/^https?:\/\//i.test(apiUrl)) {
            return null;
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ product, userProfile: userProfile || null }),
                ...(controller ? { signal: controller.signal } : {}),
            });

            if (!response.ok) return null;

            const payload = await response.json();
            if (!this.validateCloudAnalysisSchema(payload)) return null;

            return {
                title: payload.title,
                category: typeof payload.category === 'string' ? payload.category : (product.category || 'general'),
                focus: payload.focus,
                strictness: isFiniteNumber(payload.strictness) ? payload.strictness : 3,
                sections: payload.sections.map((s) => ({
                    title: s.title,
                    icon: typeof s.icon === 'string' ? s.icon : 'info',
                    type: typeof s.type === 'string' ? s.type : 'info',
                    content: s.content,
                })),
                facts: payload.facts.filter((f) => f && typeof f.label === 'string' && typeof f.value === 'string'),
                humanExplanation: payload.humanExplanation,
                professionalAdvice: {
                    specialist: payload.professionalAdvice.specialist,
                    message: payload.professionalAdvice.message,
                },
                verdict: {
                    label: payload.verdict.label,
                    status: payload.verdict.status,
                },
                isVerified: typeof payload.isVerified === 'boolean' ? payload.isVerified : !!verifiedData,
                alternatives: Array.isArray(payload.alternatives) ? payload.alternatives : alternatives,
                criticalIngredients: Array.isArray(payload.criticalIngredients)
                    ? payload.criticalIngredients
                    : criticalIngredients,
                seals: Array.isArray(payload.seals) ? payload.seals : localSeals,
                personalAlerts: Array.isArray(payload.personalAlerts) ? payload.personalAlerts : localPersonalAlerts,
                isCloudAI: true,
                analysisEngine: 'cloud_ai',
                analysisSource: 'cloud_ai',
                timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : new Date().toISOString(),
            };
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[AIService] Cloud AI proxy unavailable, falling back to local engine:', err?.message || err);
            }
            return null;
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }

    /**
     * Calls Google Gemini Developer API directly when `EXPO_PUBLIC_GEMINI_API_KEY` is configured
     * (intended for local/internal preview builds when no `EXPO_PUBLIC_AI_API_URL` backend proxy is set).
     * Preserves deterministic local MINSAL Ley 20.606 seals, alerts, facts, and verified alternatives.
     */
    async tryGeminiDirectAnalysis(
        product,
        userProfile,
        localSeals,
        localPersonalAlerts,
        verifiedData,
        alternatives,
        criticalIngredients,
        meta
    ) {
        const apiKey =
            typeof process !== 'undefined' && process.env && typeof process.env.EXPO_PUBLIC_GEMINI_API_KEY === 'string'
                ? process.env.EXPO_PUBLIC_GEMINI_API_KEY.trim()
                : '';

        if (!apiKey) {
            return null;
        }

        const rawModel =
            typeof process !== 'undefined' && process.env && typeof process.env.EXPO_PUBLIC_GEMINI_MODEL === 'string'
                ? process.env.EXPO_PUBLIC_GEMINI_MODEL.trim()
                : '';
        const model = rawModel || 'gemini-3.5-flash-lite';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

        const { category, subCategory, strictness, focus, pro, baselineFacts } = meta;
        const ingredients = (product.details?.ingredients || product.ingredients || []).slice(0, 45);
        const nutrition = product.details?.nutritionalInfo || product.nutritionalInfo || null;
        const activeFlags = userProfile && typeof userProfile === 'object'
            ? Object.entries(userProfile)
                .filter(([, enabled]) => Boolean(enabled))
                .map(([key]) => key)
            : [];

        const contextPayload = {
            producto: {
                nombre: product.name || 'Producto',
                marca: product.brand || '',
                categoria: category,
                subcategoria: subCategory,
                cantidad: product.quantity || '',
                novaGroup: product.novaGroup || null,
                verificadoSaludAppble: Boolean(verifiedData),
                ingredientes: ingredients,
                nutricionPor100: nutrition,
            },
            evaluacionLocalConfirmada: {
                sellosMINSAL: localSeals.map((s) => s.label),
                ingredientesCriticos: criticalIngredients.slice(0, 12),
                perfilActivoAnonimo: activeFlags,
                alertasPerfil: localPersonalAlerts.slice(0, 5).map((a) => ({
                    titulo: a.title,
                    severidad: a.severity,
                    detalle: a.detail,
                })),
            },
        };

        const prompt = [
            'Eres el analista informativo de ingredientes de SaludAppble para consumidores en Chile.',
            'Analiza el producto entregado en JSON y responde SOLO con un objeto JSON válido (sin markdown ni texto extra).',
            'Reglas estrictas:',
            '- Escribe en español natural y claro para Chile. Sé directo, útil y práctico.',
            '- Es estrictamente informativo: NUNCA uses la palabra "diagnóstico" ni des prescripciones médicas.',
            '- Respeta exactamente los sellos MINSAL y alertas confirmadas del contexto; no inventes sellos ni marcas.',
            '- Si el producto es alimento/bebida, explica en lenguaje simple lo que el envase no muestra a simple vista (edulcorantes, aditivos, azúcares añadidos, grasas, procesamiento). Si es cosmético/higiene, explica irritantes o ingredientes beneficiosos del INCI.',
            '- Usa únicamente estos iconos Feather en sections: "shield", "alert-triangle", "alert-circle", "check-circle", "info", "activity".',
            '- Usa únicamente estos tipos en sections: "success", "warning", "bad", "info".',
            '- verdict.status debe ser "verified" (solo si verificadoSaludAppble es true), "bad" o "regular".',
            '- verdict.label debe ser uno de: "VERIFICADO", "RECOMENDADO", "ACEPTABLE", "REVISIÓN RECOMENDADA".',
            'Estructura JSON obligatoria:',
            '{',
            '  "title": "Evaluación informativa breve del producto",',
            '  "focus": "Enfoque principal (2-4 palabras)",',
            '  "humanExplanation": "Resumen claro y humano en 2 a 3 frases sobre si conviene o qué vigilar.",',
            '  "sections": [',
            '    { "title": "Título breve", "icon": "info", "type": "info", "content": "Explicación concreta en 1-3 frases." }',
            '  ],',
            '  "verdict": { "label": "ACEPTABLE", "status": "regular" },',
            '  "professionalAdvice": { "specialist": "' + pro + '", "message": "Nota orientativa breve recomendando verificar la etiqueta física y consultar a un ' + pro + ' si hay condiciones específicas." }',
            '}',
            'Datos del producto:',
            JSON.stringify(contextPayload),
        ].join('\n');

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'x-goog-api-key': apiKey,
                },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: {
                        responseMimeType: 'application/json',
                        temperature: 0.3,
                        maxOutputTokens: 1200,
                    },
                }),
                ...(controller ? { signal: controller.signal } : {}),
            });

            if (!response.ok) return null;

            const rawResponse = await response.json();
            const rawText = rawResponse?.candidates?.[0]?.content?.parts
                ?.map((part) => (typeof part?.text === 'string' ? part.text : ''))
                .join('')
                .trim();

            if (!rawText) return null;

            const cleanedJson = rawText
                .replace(/^```json\s*/i, '')
                .replace(/^```\s*/i, '')
                .replace(/\s*```$/i, '')
                .trim();

            const parsed = JSON.parse(cleanedJson);
            const allowedIcons = new Set(['shield', 'alert-triangle', 'alert-circle', 'check-circle', 'info', 'activity']);
            const allowedTypes = new Set(['success', 'warning', 'bad', 'info']);
            const allowedStatuses = new Set(['verified', 'bad', 'regular']);

            const sanitizedSections = Array.isArray(parsed?.sections)
                ? parsed.sections
                    .filter((s) => s && typeof s.title === 'string' && typeof s.content === 'string' && s.title.trim() && s.content.trim())
                    .slice(0, 4)
                    .map((s) => ({
                        title: s.title.trim(),
                        icon: allowedIcons.has(s.icon) ? s.icon : 'info',
                        type: allowedTypes.has(s.type) ? s.type : 'info',
                        content: s.content.trim().replace(/diagn[oó]stic[oa]s?/gi, 'evaluación informativa'),
                    }))
                : [];

            const rawStatus = allowedStatuses.has(parsed?.verdict?.status) ? parsed.verdict.status : 'regular';
            const finalStatus = verifiedData ? 'verified' : rawStatus === 'verified' ? 'regular' : rawStatus;
            const finalLabel = verifiedData
                ? 'VERIFICADO'
                : typeof parsed?.verdict?.label === 'string' && parsed.verdict.label.trim()
                    ? parsed.verdict.label.trim().toUpperCase()
                    : finalStatus === 'bad'
                        ? 'REVISIÓN RECOMENDADA'
                        : 'ACEPTABLE';

            const candidate = {
                title: typeof parsed?.title === 'string' && parsed.title.trim()
                    ? parsed.title.trim().replace(/diagn[oó]stic[oa]s?/gi, 'evaluación informativa')
                    : `Evaluación informativa: ${product.name}`,
                category: subCategory,
                focus: typeof parsed?.focus === 'string' && parsed.focus.trim() ? parsed.focus.trim() : focus,
                strictness,
                sections: sanitizedSections,
                facts: Array.isArray(baselineFacts) ? baselineFacts : [],
                humanExplanation: typeof parsed?.humanExplanation === 'string'
                    ? parsed.humanExplanation.trim().replace(/diagn[oó]stic[oa]s?/gi, 'evaluación informativa')
                    : '',
                professionalAdvice: {
                    specialist:
                        typeof parsed?.professionalAdvice?.specialist === 'string' &&
                        parsed.professionalAdvice.specialist.trim()
                            ? parsed.professionalAdvice.specialist.trim()
                            : pro,
                    message:
                        typeof parsed?.professionalAdvice?.message === 'string' &&
                        parsed.professionalAdvice.message.trim()
                            ? parsed.professionalAdvice.message
                                  .trim()
                                  .replace(/diagn[oó]stic[oa]s?/gi, 'evaluación informativa')
                            : `Análisis orientativo asistido por IA para '${subCategory}'. Verifica siempre la etiqueta física y consulta con un ${pro} ante condiciones específicas.`,
                },
                verdict: {
                    label: finalLabel,
                    status: finalStatus,
                },
                isVerified: !!verifiedData,
                alternatives,
                criticalIngredients,
                seals: localSeals,
                personalAlerts: localPersonalAlerts,
                isCloudAI: true,
                analysisEngine: 'cloud_ai',
                analysisSource: 'cloud_ai',
                aiProvider: 'gemini',
                aiModel: model,
                timestamp: new Date().toISOString(),
            };

            if (!this.validateCloudAnalysisSchema(candidate)) {
                return null;
            }

            return candidate;
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[AIService] Gemini API unavailable, falling back to local engine:', err?.message || err);
            }
            return null;
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }

    /**
     * Generates a comprehensive structured analysis (optional cloud backend proxy or Gemini API,
     * falling back cleanly to the deterministic SaludAppble local engine).
     * @param {Object} product
     * @param {Object | null} [userProfile=null]
     * @returns {Promise<Object | null>}
     */
    async generateLLMAnalysis(product, userProfile = null) {
        if (!product) return null;

        const ingredients = product.details?.ingredients || product.ingredients || [];
        const category = this.resolveCategory(product);
        const brand = product.brand || '';

        const verifiedData = VerifiedService.checkVerification(
            brand,
            product.name,
            product.barcode || product.id
        );
        const subCategory = this.detectSubCategory(product.name || '', category, ingredients);
        const rules = this.getCategoryRules(subCategory);
        const { strictness, focus, perspective, pro } = rules;

        const seals = this.computeChileanSeals(product, category);
        const { personalAlerts } = this.evaluateUserProfile(
            product,
            category,
            seals,
            verifiedData,
            userProfile
        );

        const processedItems = this.findCriticalIngredients(product, category);
        const hasIngredients = ingredients.length > 0;
        const isClean = hasIngredients && processedItems.length === 0;
        const isWorrying = processedItems.length > 1;
        const hasHighPersonalAlert = personalAlerts.some((a) => a.severity === 'high');

        const isBeautyToxic = (category === 'higiene' || category === 'cosmetico') && processedItems.length > 0;
        const isFoodHeavilyProcessed =
            (category === 'alimento' || category === 'bebida') &&
            ((strictness >= 4 && processedItems.length > 1) ||
                processedItems.length > 3 ||
                seals.length >= 3 ||
                product.novaGroup === 4);

        const isBad = !verifiedData && (isBeautyToxic || isFoodHeavilyProcessed);

        let alternatives = [];
        if (isBad || (!verifiedData && (processedItems.length > 0 || seals.length >= 2))) {
            alternatives = VerifiedService.getAlternatives(category, subCategory);
        }

        // Pre-build deterministic interactive facts table shared across cloud & local engines
        const baselineFacts = [];
        if (verifiedData) {
            baselineFacts.push({ label: 'SaludAppble Verified', value: 'SÍ' });
        }
        if (isClean) {
            baselineFacts.push({ label: 'Clean Label', value: 'Sí' });
        } else if (hasIngredients) {
            baselineFacts.push({ label: 'Aditivos Críticos', value: `${processedItems.length} Detectados` });
        } else {
            baselineFacts.push({ label: 'Ingredientes', value: 'No declarados' });
        }
        if (category === 'alimento' || category === 'bebida') {
            baselineFacts.push({
                label: 'Sellos MINSAL',
                value: seals.length > 0 ? `${seals.length} Sello${seals.length > 1 ? 's' : ''}` : 'Sin sellos',
            });
        }
        if (personalAlerts.length > 0) {
            baselineFacts.push({
                label: 'Alertas de Perfil',
                value: `${personalAlerts.length} Activa${personalAlerts.length > 1 ? 's' : ''}`,
            });
        }
        if (strictness >= 5) {
            baselineFacts.push({ label: 'Exigencia', value: 'Máxima' });
        }
        baselineFacts.push({ label: 'Categoría', value: subCategory.toUpperCase() });

        // Priority 1: Optional external AI backend proxy (EXPO_PUBLIC_AI_API_URL)
        const cloudResult = await this.tryCloudAnalysis(
            product,
            userProfile,
            seals,
            personalAlerts,
            verifiedData,
            alternatives,
            processedItems
        );
        if (cloudResult) {
            return cloudResult;
        }

        // Priority 2: Direct Google Gemini API (EXPO_PUBLIC_GEMINI_API_KEY, for local/internal preview builds)
        const geminiResult = await this.tryGeminiDirectAnalysis(
            product,
            userProfile,
            seals,
            personalAlerts,
            verifiedData,
            alternatives,
            processedItems,
            { category, subCategory, strictness, focus, pro, baselineFacts }
        );
        if (geminiResult) {
            return geminiResult;
        }

        // Priority 3: Deterministic Local Engine
        const sections = [];
        const facts = [...baselineFacts];

        if (verifiedData) {
            const verifiedMsg = VerifiedService.getVerifiedMessage(verifiedData);
            sections.push({
                title: verifiedMsg.title,
                icon: 'shield',
                type: 'success',
                content: verifiedMsg.message,
            });
        }

        if (personalAlerts.length > 0) {
            const alertSummary = personalAlerts
                .slice(0, 3)
                .map((a) => `${a.title}: ${a.detail}`)
                .join(' ');
            sections.push({
                title: 'Alertas para tu Perfil de Salud',
                icon: 'alert-triangle',
                type: hasHighPersonalAlert ? 'bad' : 'warning',
                content: alertSummary,
            });
        }

        if (seals.length > 0) {
            const isLiquid = category === 'bebida' || ['soda', 'water', 'alcohol'].includes(subCategory);
            sections.push({
                title: 'Sellos MINSAL (Ley 20.606)',
                icon: 'alert-circle',
                type: seals.length >= 2 ? 'bad' : 'warning',
                content: `Según los umbrales chilenos por 100 ${isLiquid ? 'ml' : 'g'}, este producto corresponde a: ${seals.map((s) => s.label).join(' · ')}.`,
            });
        }

        const purityTitle = category === 'alimento' || category === 'bebida' ? 'Nivel de Procesamiento' : 'Pureza de Fórmula';
        const previewCritical = processedItems
            .slice(0, 3)
            .map((item) => (item.length > 32 ? `${item.slice(0, 30)}…` : item))
            .join(', ');

        sections.push({
            title: purityTitle,
            icon: isClean ? 'check-circle' : hasIngredients ? 'alert-triangle' : 'info',
            type: !hasIngredients
                ? 'info'
                : strictness >= 4 && isWorrying && !verifiedData
                    ? 'bad'
                    : isClean
                        ? 'success'
                        : 'warning',
            content: !hasIngredients
                ? 'No se encontró la lista completa de ingredientes en la fuente pública. Revisa la etiqueta del envase para verificar aditivos.'
                : isClean
                    ? 'Fórmula limpia sin los aditivos, conservantes o irritantes críticos monitoreados por SaludAppble.'
                    : `Detectados ${processedItems.length} componente${processedItems.length > 1 ? 's' : ''} de atención: ${previewCritical}. ${
                        strictness >= 4
                            ? `No cumple el estándar estricto de ${focus}.`
                            : 'Aceptable solo bajo uso moderado.'
                    }`,
        });

        sections.push({
            title: `Análisis: ${focus}`,
            icon: 'activity',
            type: 'info',
            content: perspective,
        });

        // Facts Table already pre-built in baselineFacts above

        // Human Explanation
        let humanExplanation;
        if (verifiedData) {
            humanExplanation =
                'Este producto cuenta con el respaldo SaludAppble Verified por cumplir altos estándares de transparencia y composición limpia.';
            if (personalAlerts.length > 0) {
                humanExplanation += ` Sin embargo, revisa las ${personalAlerts.length} alerta${personalAlerts.length > 1 ? 's' : ''} activas para tu perfil de salud personal antes de elegirlo.`;
            }
        } else if (isBad) {
            humanExplanation = `Recomendamos precaución con este producto debido a ${
                processedItems.length > 0
                    ? `componentes de atención como ${previewCritical}`
                    : 'su alta concentración de nutrientes críticos'
            }${seals.length > 0 ? ` y ${seals.length} sello${seals.length > 1 ? 's' : ''} MINSAL` : ''}. Puedes explorar alternativas más limpias abajo.`;
        } else if (isClean && seals.length === 0) {
            humanExplanation =
                'Buena elección. Su composición es limpia y no presenta los aditivos ni irritantes críticos que solemos evitar. Es una opción confiable para uso habitual.';
        } else if (!hasIngredients) {
            humanExplanation =
                'La fuente pública no entrega la lista completa de ingredientes de este producto. Recomendamos verificar directamente la etiqueta física antes de consumirlo o aplicarlo.';
        } else {
            humanExplanation =
                'Este producto es aceptable para uso moderado. Presenta algunos componentes procesados o nutrientes a vigilar, pero sin indicadores extremos de riesgo para la población general.';
        }

        if (!verifiedData && personalAlerts.length > 0) {
            humanExplanation += ` Importante para tu perfil: ${personalAlerts[0].title}.`;
        }

        return {
            title: `Evaluación informativa: ${product.name}`,
            category: subCategory,
            focus,
            strictness,
            sections,
            facts,
            humanExplanation,
            professionalAdvice: {
                specialist: pro,
                message: `Análisis orientativo basado en reglas locales de SaludAppble para la categoría '${subCategory}'. Consulta con un ${pro} para una evaluación profesional personalizada.`,
            },
            verdict: {
                label: verifiedData
                    ? 'VERIFICADO'
                    : isBad
                        ? 'REVISIÓN RECOMENDADA'
                        : isClean && seals.length === 0 && !hasHighPersonalAlert
                            ? 'RECOMENDADO'
                            : 'ACEPTABLE',
                status: verifiedData ? 'verified' : isBad ? 'bad' : 'regular',
            },
            isVerified: !!verifiedData,
            alternatives,
            criticalIngredients: processedItems,
            seals,
            personalAlerts,
            isCloudAI: false,
            analysisEngine: 'local_rules',
            analysisSource: 'local_engine',
            timestamp: new Date().toISOString(),
        };
    }

    /**
     * Alias for `generateLLMAnalysis` returning truthful engine metadata (`isCloudAI`, `analysisEngine`).
     * @param {Object} product
     * @param {Object | null} [userProfile=null]
     * @returns {Promise<Object | null>}
     */
    async analyzeProductWithAI(product, userProfile = null) {
        return this.generateLLMAnalysis(product, userProfile);
    }

    /**
     * Evaluates an ingredient using rule-based classifiers only (used as fallback when
     * an ingredient is not directly present in IngredientKnowledgeBase).
     * @param {string} ingredientName
     * @param {string} category
     * @returns {'good' | 'bad' | 'neutral'}
     */
    evaluateIngredientByRules(ingredientName, category) {
        const norm = normalizeText(ingredientName);
        if (!norm) return 'neutral';

        const isFoodLike = category === 'alimento' || category === 'bebida' || category === 'suplemento';

        if (isFoodLike) {
            if (isConcerningFoodIngredient(ingredientName)) return 'bad';
            if (isBeneficialFoodIngredient(ingredientName)) return 'good';
            return 'neutral';
        }

        // Cosmetics / hygiene / general topical — benign exceptions always win first
        if (isFattyAlcohol(norm)) return 'good';
        if (isBenignCosmeticSodium(norm)) {
            if (
                hasWordMatch(norm, 'sodium hyaluronate') ||
                hasWordMatch(norm, 'hialuronato de sodio') ||
                hasWordMatch(norm, 'sodium pca')
            ) {
                return 'good';
            }
            return 'neutral';
        }

        if (isConcerningCosmeticIngredient(ingredientName)) return 'bad';
        if (isBeneficialCosmeticIngredient(ingredientName)) return 'good';

        return 'neutral';
    }

    /**
     * SINGLE SOURCE OF TRUTH for ingredient details AND safety classification.
     * Both `getIngredientStatus()` (chips in ProductDetailsTab + Aditivos Críticos)
     * and `IngredientDetailsScreen` MUST read from this method so chip color and
     * detail screen classification can NEVER disagree.
     *
     * @param {string} ingredientName
     * @param {string} [category='general']
     * @returns {Object | null}
     */
    getIngredientDetails(ingredientName, category = 'general') {
        if (!ingredientName || typeof ingredientName !== 'string') return null;
        const rawTrimmed = ingredientName.trim();
        if (!rawTrimmed) return null;

        const norm = normalizeText(rawTrimmed);
        const kbInfo = getIngredientInfo(rawTrimmed, category);
        const isFoodLike = category === 'alimento' || category === 'bebida' || category === 'suplemento';

        // 1. If the ingredient matched a curated entry in IngredientKnowledgeBase,
        // its context-aware safety rating ('good' | 'neutral' | 'bad') is authoritative.
        if (kbInfo && kbInfo.isKnown) {
            // Double-guard benign topical exceptions (never allow cosmetic fatty alcohols or benign sodium salts to become 'bad')
            if (!isFoodLike && kbInfo.safety === 'bad') {
                if (isFattyAlcohol(norm)) {
                    return { ...kbInfo, safety: 'good' };
                }
                if (isBenignCosmeticSodium(norm)) {
                    return { ...kbInfo, safety: 'neutral' };
                }
            }
            return kbInfo;
        }

        // 2. Not in KB: consult category-aware rule classifier and enrich the fallback card
        // so that a green/red chip ALWAYS shows a matching green/red explanation on tap.
        const ruleStatus = this.evaluateIngredientByRules(rawTrimmed, category);

        if (ruleStatus === 'bad') {
            return {
                ...kbInfo,
                safety: 'bad',
                description: isFoodLike
                    ? 'Componente identificado como aditivo, edulcorante sintético o ingrediente procesado de atención según las reglas de SaludAppble.'
                    : 'Componente identificado como potencial irritante, conservante controversial o ingrediente de atención en cosmética e higiene.',
                benefits: ['Función tecnológica, conservante o sensorial en la fórmula'],
                risks: isFoodLike
                    ? 'Conviene moderar o evitar su consumo frecuente, especialmente en productos ultraprocesados.'
                    : 'Puede causar sensibilidad, resequedad o irritación, sobre todo en pieles reactivas o uso diario continuo.',
            };
        }

        if (ruleStatus === 'good') {
            return {
                ...kbInfo,
                safety: 'good',
                description: isFoodLike
                    ? 'Ingrediente reconocido con perfil nutricional favorable o de origen natural según las reglas de SaludAppble.'
                    : 'Ingrediente cosmético reconocido como favorable, humectante o bien tolerado para el cuidado diario.',
                benefits: [
                    isFoodLike
                        ? 'Aporte favorable o base limpia dentro de la fórmula del producto'
                        : 'Perfil bien tolerado que apoya la hidratación o estabilidad de la fórmula',
                ],
                risks: 'Generalmente bien tolerado. Verifica siempre alergias o sensibilidades personales.',
            };
        }

        return kbInfo;
    }

    /**
     * Determines the chip safety status of a single ingredient strictly from
     * `getIngredientDetails()` (guaranteed 100% parity with IngredientDetailsScreen).
     * @param {string} ingredientName
     * @param {string} [category='general']
     * @returns {'good' | 'bad' | 'neutral'}
     */
    getIngredientStatus(ingredientName, category = 'general') {
        const details = this.getIngredientDetails(ingredientName, category);
        if (!details) return 'neutral';
        if (details.safety === 'good') return 'good';
        if (details.safety === 'bad') return 'bad';
        return 'neutral';
    }

    /**
     * Resolves cosmetic, food, and supplement ingredient names to accurate Spanish Wikipedia titles.
     * Deduplicated keys, typo-fixed, longest-match-first.
     */
    async predictWikiTerm(rawName) {
        if (!rawName || typeof rawName !== 'string') return null;
        const normalized = normalizeText(rawName);
        if (!normalized) return null;

        const knowledgeMap = {
            // Specific multi-word compounds first (longest-match sorting guarantees precedence)
            'sodium hyaluronate': 'Ácido_hialurónico',
            'hialuronato de sodio': 'Ácido_hialurónico',
            'hyaluronic acid': 'Ácido_hialurónico',
            'acido hialuronico': 'Ácido_hialurónico',
            'sodium lauryl sulfate': 'Lauril_sulfato_de_sodio',
            'lauril sulfato de sodio': 'Lauril_sulfato_de_sodio',
            'sodium laureth sulfate': 'Laureth_sulfato_de_sodio',
            'laureth sulfato de sodio': 'Laureth_sulfato_de_sodio',
            'cocamidopropyl betaine': 'Cocamidopropil_betaína',
            'cetearyl alcohol': 'Alcohol_cetoestearílico',
            'alcohol cetoestearilico': 'Alcohol_cetoestearílico',
            'cetyl alcohol': 'Alcohol_cetílico',
            'alcohol cetilico': 'Alcohol_cetílico',
            'stearyl alcohol': 'Alcohol_estearílico',
            'alcohol estearilico': 'Alcohol_estearílico',
            'benzyl alcohol': 'Alcohol_bencílico',
            'benzyl salicylate': 'Salicilato_de_bencilo',
            'alcohol denat': 'Etanol',
            'butyrospermum parkii': 'Manteca_de_karité',
            'shea butter': 'Manteca_de_karité',
            'manteca de karite': 'Manteca_de_karité',
            'simmondsia chinensis': 'Simmondsia_chinensis',
            'cocos nucifera': 'Aceite_de_coco',
            'aceite de coco': 'Aceite_de_coco',
            'aceite de oliva': 'Aceite_de_oliva',
            'olive oil': 'Aceite_de_oliva',
            'aceite de palma': 'Aceite_de_palma',
            'palm oil': 'Aceite_de_palma',
            'aceite de aguacate': 'Aceite_de_aguacate',
            'avocado oil': 'Aceite_de_aguacate',
            'sodium chloride': 'Cloruro_de_sodio',
            'cloruro de sodio': 'Cloruro_de_sodio',
            'sodium bicarbonate': 'Bicarbonato_de_sodio',
            'bicarbonato de sodio': 'Bicarbonato_de_sodio',
            'sodium fluoride': 'Fluoruro_de_sodio',
            'fluoruro de sodio': 'Fluoruro_de_sodio',
            'sodium benzoate': 'Benzoato_de_sodio',
            'benzoato de sodio': 'Benzoato_de_sodio',
            'potassium sorbate': 'Sorbato_de_potasio',
            'sorbato de potasio': 'Sorbato_de_potasio',
            'sodium nitrite': 'Nitrito_de_sodio',
            'nitrito de sodio': 'Nitrito_de_sodio',
            'monosodium glutamate': 'Glutamato_monosódico',
            'glutamato monosodico': 'Glutamato_monosódico',
            'zinc oxide': 'Óxido_de_zinc',
            'oxido de zinc': 'Óxido_de_zinc',
            'titanium dioxide': 'Dióxido_de_titanio',
            'dioxido de titanio': 'Dióxido_de_titanio',
            'magnesium sulfate': 'Sulfato_de_magnesio',
            'magnesium hydroxide': 'Hidróxido_de_magnesio',
            'aluminum chlorohydrate': 'Clorhidrato_de_aluminio',
            'citric acid': 'Ácido_cítrico',
            'acido citrico': 'Ácido_cítrico',
            'glycolic acid': 'Ácido_glicólico',
            'acido glicolico': 'Ácido_glicólico',
            'lactic acid': 'Ácido_láctico',
            'acido lactico': 'Ácido_láctico',
            'salicylic acid': 'Ácido_salicílico',
            'acido salicilico': 'Ácido_salicílico',
            'ascorbic acid': 'Ácido_ascórbico',
            'acido ascorbico': 'Ácido_ascórbico',
            'stearic acid': 'Ácido_esteárico',
            'palmitic acid': 'Ácido_palmítico',
            'azelaic acid': 'Ácido_azelaico',
            'acido azelaico': 'Ácido_azelaico',
            'phosphoric acid': 'Ácido_fosfórico',
            'acido fosforico': 'Ácido_fosfórico',
            'folic acid': 'Ácido_fólico',
            'acido folico': 'Ácido_fólico',
            'propylene glycol': 'Propilenglicol',
            'butylene glycol': 'Butilenglicol',
            'xanthan gum': 'Goma_xantana',
            'goma xantana': 'Goma_xantana',
            'centella asiatica': 'Centella_asiatica',
            'aloe barbadensis': 'Aloe_vera',
            'aloe vera': 'Aloe_vera',
            'tea tree': 'Melaleuca_alternifolia',
            'cera alba': 'Cera_de_abeja',
            'beeswax': 'Cera_de_abeja',
            'whey protein': 'Proteína_de_suero_de_leche',
            'proteina de suero': 'Proteína_de_suero_de_leche',
            'creatina monohidrato': 'Creatina',
            'creatine monohydrate': 'Creatina',
            'beta-alanina': 'Beta-alanina',
            'beta alanine': 'Beta-alanina',
            'coenzima q10': 'Coenzima_Q10',
            'vitamina b12': 'Vitamina_B12',
            'vitamin b12': 'Vitamina_B12',
            'vitamina d': 'Vitamina_D',
            'vitamin d': 'Vitamina_D',
            'vitamina c': 'Vitamina_C',
            'vitamin c': 'Vitamina_C',
            'omega 3': 'Ácido_graso_omega_3',
            'omega-3': 'Ácido_graso_omega_3',
            'jarabe de maiz': 'Jarabe_de_maíz_de_alta_fructosa',
            'high fructose corn syrup': 'Jarabe_de_maíz_de_alta_fructosa',

            // Single-word cosmetic, food & supplement terms (deduplicated)
            'cetearyl': 'Alcohol_cetoestearílico',
            'steareth': 'Polietilenglicol',
            'peg-': 'Polietilenglicol',
            'laureth': 'Laureth_sulfato_de_sodio',
            'sulfate': 'Sulfato',
            'glycerin': 'Glicerol',
            'glicerina': 'Glicerol',
            'aqua': 'Agua',
            'water': 'Agua',
            'parfum': 'Perfume',
            'fragrance': 'Perfume',
            'dimethicone': 'Dimeticona',
            'petrolatum': 'Vaselina',
            'niacinamide': 'Nicotinamida',
            'niacinamida': 'Nicotinamida',
            'panthenol': 'Pantenol',
            'pantenol': 'Pantenol',
            'retinol': 'Retinol',
            'bakuchiol': 'Bakuchiol',
            'tocopherol': 'Tocoferol',
            'tocoferol': 'Tocoferol',
            'phenoxyethanol': 'Fenoxietanol',
            'paraben': 'Parabeno',
            'parabeno': 'Parabeno',
            'triclosan': 'Triclosán',
            'oxybenzone': 'Oxibenzona',
            'oxibenzona': 'Oxibenzona',
            'avobenzone': 'Avobenzona',
            'avobenzona': 'Avobenzona',
            'kaolin': 'Caolinita',
            'mica': 'Mica',
            'caffeine': 'Cafeína',
            'cafeina': 'Cafeína',
            'urea': 'Urea',
            'hectorite': 'Hectorita',
            'disteardimonium': 'Hectorita',
            'biotin': 'Biotina',
            'ascorbyl': 'Vitamina_C',
            'jojoba': 'Simmondsia_chinensis',
            'argan': 'Argania_spinosa',
            'squalane': 'Escualano',
            'escualano': 'Escualano',
            'sorbitol': 'Sorbitol',
            'xylitol': 'Xilitol',
            'xilitol': 'Xilitol',
            'erythritol': 'Eritritol',
            'eritritol': 'Eritritol',
            'allantoin': 'Alantoína',
            'alantoina': 'Alantoína',
            'bisabolol': 'Bisabolol',
            'ceramide': 'Ceramida',
            'ceramida': 'Ceramida',
            'cholesterol': 'Colesterol',
            'collagen': 'Colágeno',
            'colageno': 'Colágeno',
            'elastin': 'Elastina',
            'keratin': 'Queratina',
            'lanolin': 'Lanolina',
            'coumarin': 'Cumarina',
            'limonene': 'Limoneno',
            'linalool': 'Linalool',
            'citronellol': 'Citronelol',
            'geraniol': 'Geraniol',
            'farnesol': 'Farnesol',
            'eugenol': 'Eugenol',
            'isoeugenol': 'Isoeugenol',
            'cinnamal': 'Cinamaldehído',
            'citral': 'Citral',
            'hexyl': 'Hexil_cinamal',
            'sacarosa': 'Sacarosa',
            'sucrose': 'Sacarosa',
            'azucar': 'Sacarosa',
            'fructosa': 'Fructosa',
            'fructose': 'Fructosa',
            'maltodextrina': 'Maltodextrina',
            'maltodextrin': 'Maltodextrina',
            'aspartamo': 'Aspartamo',
            'aspartame': 'Aspartamo',
            'sucralosa': 'Sucralosa',
            'sucralose': 'Sucralosa',
            'acesulfamo': 'Acesulfamo_de_potasio',
            'acesulfame': 'Acesulfamo_de_potasio',
            'stevia': 'Stevia_rebaudiana',
            'tartrazina': 'Tartrazina',
            'e102': 'Tartrazina',
            'e621': 'Glutamato_monosódico',
            'e250': 'Nitrito_de_sodio',
            'e211': 'Benzoato_de_sodio',
            'e120': 'Ácido_carmínico',
            'carmin': 'Ácido_carmínico',
            'carragenina': 'Carragenina',
            'carrageenan': 'Carragenina',
            'lecitina': 'Lecitina',
            'lecithin': 'Lecitina',
            'avena': 'Avena_sativa',
            'quinoa': 'Chenopodium_quinoa',
            'chia': 'Salvia_hispanica',
            'cacao': 'Theobroma_cacao',
            'lactosa': 'Lactosa',
            'lactose': 'Lactosa',
            'gluten': 'Gluten',
            'caseina': 'Caseína',
            'casein': 'Caseína',
            'creatina': 'Creatina',
            'creatine': 'Creatina',
            'taurina': 'Taurina',
            'taurine': 'Taurina',
            'glutamina': 'Glutamina',
            'glutamine': 'Glutamina',
            'carnitina': 'Carnitina',
            'carnitine': 'Carnitina',
            'magnesio': 'Magnesio',
            'magnesium': 'Magnesio',
            'ashwagandha': 'Withania_somnifera',
            'melatonina': 'Melatonina',
            'melatonin': 'Melatonina',
            'ubiquinone': 'Coenzima_Q10',
            'bht': 'Butilhidroxitolueno',
            'bha': 'Butilhidroxianisol',
            'zinc': 'Zinc',
            'aloe': 'Aloe_vera',
            'ethanol': 'Etanol',
            'etanol': 'Etanol',
        };

        // Check longest keys first so specific compounds override generic ones
        const sortedEntries = Object.entries(knowledgeMap).sort((a, b) => b[0].length - a[0].length);

        for (const [key, value] of sortedEntries) {
            if (key.endsWith('-')) {
                if (normalized.includes(key)) return value;
            } else if (key.length <= 4) {
                if (hasWordMatch(normalized, key)) return value;
            } else if (hasWordMatch(normalized, key) || normalized.includes(key)) {
                return value;
            }
        }

        const trimmed = rawName.trim();
        return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
    }
}

export default new AIService();
