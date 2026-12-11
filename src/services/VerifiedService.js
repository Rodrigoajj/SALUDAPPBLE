/**
 * VerifiedService - Manages "SaludAppble Verified" products and curated clean alternatives.
 * Every verified item is a real, GS1-validated product live-verified against Open Food Facts /
 * Open Beauty Facts with HTTP-200 imagery, faithful ingredients/nutrition, 0 MINSAL warning seals
 * on foods/beverages, and complete offline-ready details so ProductDetailsScreen opens seamlessly.
 */

const normalizeText = (value) => {
    if (!value || typeof value !== 'string') return '';
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/['’`]/g, '')
        .replace(/[^a-z0-9\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasWordBoundaryMatch = (haystack, needle) => {
    if (!haystack || !needle) return false;
    const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(needle)}(?:$|[^a-z0-9])`, 'i');
    return regex.test(haystack);
};

const GENERIC_SUBCATEGORIES = new Set([
    '',
    'general',
    'food-general',
    'skincare-general',
    'supplement-general',
]);

const SUBCATEGORY_ALIASES = {
    sunscreen: 'sun-care',
    shampoo: 'hair-care',
};

/**
 * Validates standard GS1 check digits (EAN-8, UPC-A 12, EAN-13, GTIN-14).
 * @param {string|number} barcode
 * @returns {boolean}
 */
export function isValidGs1Barcode(barcode) {
    const clean = String(barcode || '').trim();
    if (!/^\d+$/.test(clean)) return false;
    if (![8, 12, 13, 14].includes(clean.length)) return false;

    const digits = clean.split('').map(Number);
    const checkDigit = digits[digits.length - 1];
    const body = digits.slice(0, -1);

    let sum = 0;
    for (let i = 0; i < body.length; i++) {
        const indexFromRight = body.length - 1 - i;
        const weight = indexFromRight % 2 === 0 ? 3 : 1;
        sum += body[i] * weight;
    }

    const expectedCheckDigit = (10 - (sum % 10)) % 10;
    return checkDigit === expectedCheckDigit;
}

class VerifiedService {
    constructor() {
        this.verifiedDatabase = [
            // =========================================================================
            // EXISTING INTERNATIONAL VERIFIED ITEMS (5)
            // =========================================================================
            {
                id: 'verified_001',
                barcode: '0812154030013',
                name: 'Native Deodorant - Coconut & Vanilla',
                brand: 'Native',
                brandAliases: ['native deodorant', 'native cos'],
                nameMatchPatterns: ['native deodorant'],
                category: 'higiene',
                subCategory: 'deodorant',
                quantity: '75 g',
                image_url: 'https://images.openbeautyfacts.org/images/products/081/215/403/0013/front_en.21.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'aluminum_free', 'paraben_free'],
                score: 5,
                tags: ['Sin Aluminio', 'Fórmula Limpia'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario tópico (75 g)',
                    ingredients: [
                        'Caprylic/Capric Triglyceride',
                        'Tapioca Starch',
                        'Ozokerite',
                        'Sodium Bicarbonate',
                        'Magnesium Hydroxide',
                        'Cocos Nucifera (Coconut) Oil',
                        'Cyclodextrin',
                        'Butyrospermum Parkii (Shea) Butter',
                        'Dextrose',
                        'Lactobacillus Acidophilus',
                    ],
                    activeIngredients: [
                        { name: 'Hidróxido de Magnesio', concentration: 'Grado cosmético', purpose: 'Control natural del olor sin sales de aluminio' },
                        { name: 'Manteca de Karité', concentration: 'Emoliente', purpose: 'Suaviza y protege la barrera cutánea' },
                        { name: 'Aceite de Coco', concentration: 'Base vegetal', purpose: 'Acción acondicionadora y antimicrobiana suave' },
                    ],
                },
            },
            {
                id: 'verified_002',
                barcode: '0018787775325',
                name: "Dr. Bronner's Pure-Castile Soap - Peppermint",
                brand: "Dr. Bronner's",
                brandAliases: ['dr bronner', 'dr bronners', 'dr. bronner'],
                nameMatchPatterns: ['dr bronner', 'pure-castile soap'],
                category: 'higiene',
                subCategory: 'body-wash',
                quantity: '947 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/001/878/777/5325/front_en.24.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['organic', 'fair_trade', 'vegan'],
                score: 5,
                tags: ['Biodegradable', 'Vegano', 'Multiuso'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Diluir con agua antes de aplicar (947 ml)',
                    ingredients: [
                        'Water',
                        'Organic Coconut Oil',
                        'Potassium Hydroxide',
                        'Organic Palm Kernel Oil',
                        'Organic Olive Oil',
                        'Mentha Arvensis',
                        'Organic Hemp Seed Oil',
                        'Organic Jojoba Oil',
                        'Mentha Piperita',
                        'Citric Acid',
                        'Tocopherol',
                    ],
                    activeIngredients: [
                        { name: 'Aceite de Oliva Orgánico', concentration: 'Base saponificada', purpose: 'Limpieza suave que respeta los lípidos naturales' },
                        { name: 'Aceite de Jojoba Orgánico', concentration: 'Emoliente', purpose: 'Hidratación y equilibrio cutáneo' },
                        { name: 'Tocoferol (Vitamina E)', concentration: 'Antioxidante', purpose: 'Conservación natural y cuidado dérmico' },
                    ],
                },
            },
            {
                id: 'verified_003',
                barcode: '0857777004232',
                name: 'RXBAR Protein Bar - Chocolate Sea Salt',
                brand: 'RXBAR',
                brandAliases: ['rx bar', 'rxbar'],
                nameMatchPatterns: ['rxbar'],
                category: 'alimento',
                subCategory: 'snack-sweet',
                quantity: '52 g',
                nutriScore: 'b',
                novaGroup: 3,
                image_url: 'https://images.openfoodfacts.org/images/products/085/777/700/4232/front_en.256.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'gluten_free'],
                score: 5,
                tags: ['Proteína Real', 'Sin Gluten', 'Sin Azúcar Añadido'],
                allergens: ['Huevo', 'Almendras', 'Castañas de cajú'],
                additives: [],
                details: {
                    servingSize: '1 barra (52 g)',
                    nutritionalInfo: {
                        calories: 385,
                        proteins: 23.1,
                        carbs: 44.2,
                        fats: 15.4,
                        saturatedFat: 3.8,
                        sugar: 26.9,
                        fiber: 9.6,
                        sodium: 0.365,
                        sodiumMg: 365,
                        salt: 0.91,
                    },
                    ingredients: [
                        'Dátiles',
                        'Claras de huevo',
                        'Anacardos',
                        'Almendras',
                        'Chocolate 100% cacao',
                        'Cacao',
                        'Sabores naturales',
                        'Sal marina',
                    ],
                },
            },
            {
                id: 'verified_005',
                barcode: '3337875597180',
                name: 'CeraVe Hydrating Facial Cleanser',
                brand: 'CeraVe',
                brandAliases: ['cerave'],
                nameMatchPatterns: ['cerave'],
                category: 'higiene',
                subCategory: 'skincare-face',
                quantity: '236 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/333/787/559/7180/front_en.35.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'non_comedogenic'],
                score: 5,
                tags: ['Sin Fragancia', 'Ceramidas', 'Piel Sensible'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Limpieza facial AM/PM (236 ml)',
                    ingredients: [
                        'Aqua',
                        'Glycerin',
                        'Cetearyl Alcohol',
                        'Stearyl Alcohol',
                        'Cetyl Alcohol',
                        'Ceramide NP',
                        'Ceramide AP',
                        'Ceramide EOP',
                        'Sodium Hyaluronate',
                        'Cholesterol',
                        'Phytosphingosine',
                        'Sodium Lauroyl Lactylate',
                        'Carbomer',
                        'Xanthan Gum',
                        'Tocopherol',
                    ],
                    activeIngredients: [
                        { name: 'Ceramidas Esenciales (NP, AP, EOP)', concentration: 'Complejo lipídico', purpose: 'Restauración de la barrera cutánea' },
                        { name: 'Hialuronato de Sodio', concentration: 'Humectante', purpose: 'Retención de hidratación sin resecar' },
                        { name: 'Glicerina', concentration: 'Base humectante', purpose: 'Mantiene la piel suave tras el lavado' },
                    ],
                },
            },
            {
                id: 'verified_006',
                barcode: '3337875917407',
                name: 'La Roche-Posay Anthelios UVMune 400 SPF 50+',
                brand: 'La Roche-Posay',
                brandAliases: ['la roche posay', 'la roche-posay'],
                nameMatchPatterns: ['la roche posay', 'la roche-posay', 'anthelios'],
                category: 'higiene',
                subCategory: 'sun-care',
                quantity: '50 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/333/787/591/7407/front_es.9.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'broad_spectrum', 'fragrance_free'],
                score: 5,
                tags: ['FPS 50+', 'Sin Fragancia', 'No Comedogénico'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Aplicar generosamente 15 min antes de exposición solar (50 ml)',
                    ingredients: [
                        'Aqua',
                        'Glycerin',
                        'Diisopropyl Sebacate',
                        'Silica',
                        'Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine',
                        'Ethylhexyl Triazone',
                        'Butyl Methoxydibenzoylmethane',
                        'Propanediol',
                        'Tocopherol',
                        'Caprylyl Glycol',
                    ],
                    activeIngredients: [
                        { name: 'Filtros UVA/UVB Fotoestables', concentration: 'FPS 50+', purpose: 'Protección solar de muy amplio espectro' },
                        { name: 'Agua Termal y Tocoferol', concentration: 'Antioxidante', purpose: 'Calma la piel sensible y combate radicales libres' },
                    ],
                },
            },

            // =========================================================================
            // CHILEAN 780 EAN-13 SUPERMARKET STAPLES (19 LIVE-VERIFIED PRODUCTS)
            // =========================================================================
            {
                id: 'verified_007',
                barcode: '7801620009694',
                name: 'Cachantún Agua Mineral Gasificada',
                brand: 'Cachantún',
                brandAliases: ['cachantun'],
                nameMatchPatterns: ['cachantun gasificada', 'cachantun agua mineral gasificada'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'water',
                quantity: '600 ml',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/162/000/9694/front_es.21.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Agua Mineral', '0% Azúcar'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 0,
                        proteins: 0,
                        carbs: 0,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Agua mineral'],
                },
            },
            {
                id: 'verified_008',
                barcode: '7802820021950',
                name: 'Vital de Chanquihue Agua Mineral Natural Sin Gas',
                brand: 'Vital',
                brandAliases: ['vital de chanquihue', 'agua vital'],
                nameMatchPatterns: ['vital de chanquihue', 'vital agua mineral natural sin gas'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'water',
                quantity: '1,6 L',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/282/002/1950/front_es.27.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Sin Gas', '0% Sodio'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 0,
                        proteins: 0,
                        carbs: 0,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Agua mineral'],
                },
            },
            {
                id: 'verified_009',
                barcode: '7802820441000',
                name: 'Benedictino Agua Purificada Sin Gas',
                brand: 'Benedictino',
                brandAliases: ['agua benedictino'],
                nameMatchPatterns: ['benedictino agua purificada sin gas', 'agua botella purificada sin gas'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'water',
                quantity: '500 ml',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/282/044/1000/front_es.35.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Sin Gas', 'Bajo en Sodio'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 0,
                        proteins: 0,
                        carbs: 0,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0.001,
                        sodiumMg: 1,
                        salt: 0.003,
                    },
                    ingredients: ['Agua mineral natural'],
                },
            },
            {
                id: 'verified_010',
                barcode: '7801875002037',
                name: 'Té Supremo Mystic Ceylán',
                brand: 'Supremo',
                brandAliases: ['te supremo', 'té supremo'],
                nameMatchPatterns: ['te mystic ceylan', 'te supremo mystic ceylan'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'tea-infusion',
                quantity: '1000 g',
                nutriScore: 'b',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/187/500/2037/front_es.19.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Té Negro', 'Sin Aditivos'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 bolsita / taza (200 ml preparados)',
                    nutritionalInfo: {
                        calories: 0.7,
                        proteins: 0,
                        carbs: 0.2,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0.2,
                        fiber: 0,
                        sodium: 0.0004,
                        sodiumMg: 0,
                        salt: 0.001,
                    },
                    ingredients: ['Té negro (Camellia sinensis)'],
                },
            },
            {
                id: 'verified_011',
                barcode: '7802920000084',
                name: 'Colun Leche Descremada Natural',
                brand: 'Colun',
                brandAliases: ['colun', 'colún'],
                nameMatchPatterns: ['colun leche descremada natural', 'leche descremada natural caja'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'dairy-milk',
                quantity: '1 L',
                nutriScore: 'b',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/292/000/0084/front_en.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Leche Natural', '0% Grasa'],
                allergens: ['Leche'],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 34,
                        proteins: 3.3,
                        carbs: 4.7,
                        fats: 0.1,
                        saturatedFat: 0.1,
                        sugar: 4.7,
                        fiber: 0,
                        sodium: 0.04,
                        sodiumMg: 40,
                        salt: 0.1,
                    },
                    ingredients: ['Leche natural descremada', 'Vitamina D3'],
                },
            },
            {
                id: 'verified_012',
                barcode: '7802910000223',
                name: 'Loncoleche Leche Semidescremada Sin Lactosa',
                brand: 'Loncoleche',
                brandAliases: ['lonco leche', 'loncoleche'],
                nameMatchPatterns: ['loncoleche leche semidescremada sin lactosa', 'leche semidescremada sin lactosa'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'dairy-milk',
                quantity: '1 L',
                nutriScore: 'b',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/291/000/0223/front_es.23.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'lactose_free', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Sin Lactosa', 'Leche Natural'],
                allergens: ['Leche'],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 45,
                        proteins: 3.2,
                        carbs: 4.8,
                        fats: 1.5,
                        saturatedFat: 1.0,
                        sugar: 4.8,
                        fiber: 0,
                        sodium: 0.04,
                        sodiumMg: 40,
                        salt: 0.1,
                    },
                    ingredients: ['Leche fluida natural semidescremada', 'Enzima lactasa'],
                },
            },
            {
                id: 'verified_013',
                barcode: '7802946000754',
                name: 'San Benito Skyr Natural',
                brand: 'San Benito',
                brandAliases: ['san benito'],
                nameMatchPatterns: ['san benito skyr natural', 'skyr natural'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'dairy-yogurt',
                quantity: '150 g',
                nutriScore: 'b',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/294/600/0754/front_en.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'high_protein', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Alto en Proteína', 'Sin Azúcar Añadido'],
                allergens: ['Leche'],
                additives: [],
                details: {
                    servingSize: '1 porción (50 g)',
                    nutritionalInfo: {
                        calories: 130,
                        proteins: 8.1,
                        carbs: 3.9,
                        fats: 6.2,
                        saturatedFat: 3.9,
                        sugar: 1.9,
                        fiber: 0,
                        sodium: 0.033,
                        sodiumMg: 33,
                        salt: 0.08,
                    },
                    ingredients: [
                        'Leche descremada pasteurizada',
                        'Cultivos lácticos (L. bulgaricus, Streptococcus thermophilus)',
                    ],
                },
            },
            {
                id: 'verified_014',
                barcode: '7802920009070',
                name: 'Colun Yogurt Natural',
                brand: 'Colun',
                brandAliases: ['colun', 'colún'],
                nameMatchPatterns: ['yogurt natural colun', 'colun yogurt natural'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'dairy-yogurt',
                quantity: '120 g',
                nutriScore: 'a',
                novaGroup: 4,
                image_url: 'https://images.openfoodfacts.org/images/products/780/292/000/9070/front_es.4.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['no_added_sugar', 'low_fat', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Nutri-Score A', 'Sin Azúcar Añadido'],
                allergens: ['Leche'],
                additives: ['E428'],
                details: {
                    servingSize: '1 pote (120 g)',
                    nutritionalInfo: {
                        calories: 49,
                        proteins: 6.5,
                        carbs: 4.9,
                        fats: 0.3,
                        saturatedFat: 0.2,
                        sugar: 3.7,
                        fiber: 0,
                        sodium: 0.059,
                        sodiumMg: 59,
                        salt: 0.15,
                    },
                    ingredients: [
                        'Leche fluida natural descremada',
                        'Sólidos lácteos',
                        'Gelatina',
                        'Cepas de yoghurt',
                        'Sorbato de potasio',
                    ],
                },
            },
            {
                id: 'verified_015',
                barcode: '7804671930498',
                name: 'Vilay Bebida de Avena',
                brand: 'Vilay',
                brandAliases: ['vilay'],
                nameMatchPatterns: ['vilay bebida de avena'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'plant-milk',
                quantity: '1 L',
                nutriScore: 'b',
                novaGroup: 4,
                image_url: 'https://images.openfoodfacts.org/images/products/780/467/193/0498/front_es.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['vegan', 'lactose_free', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Vegetal', 'Sin Lactosa'],
                allergens: ['Avena'],
                additives: ['E322', 'E340', 'E471'],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 28,
                        proteins: 0.6,
                        carbs: 1.3,
                        fats: 2.2,
                        saturatedFat: 0.5,
                        sugar: 0.4,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: [
                        'Agua filtrada',
                        'Harina de avena',
                        'Aceite de maravilla',
                        'Proteína de arveja',
                        'Fosfato tricálcico',
                        'Mono y diglicéridos de ácidos grasos',
                        'Lecitina de girasol',
                        'Fosfato dipotásico',
                        'Goma xantana',
                        'Sal de mar',
                        'Saborizante natural e idéntico al natural',
                        'Goma gelán',
                        'Vitamina A',
                        'Vitamina E',
                        'Sulfato de zinc',
                        'Vitamina D2',
                        'Vitamina B12',
                    ],
                },
            },
            {
                id: 'verified_016',
                barcode: '7802000014383',
                name: 'Quaker Avena Integral Tradicional',
                brand: 'Quaker',
                brandAliases: ['quaker'],
                nameMatchPatterns: ['quaker avena integral tradicional', 'avena integral tradicional'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'oats-cereal',
                quantity: '830 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/200/001/4383/front_es.4.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'whole_grain', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Grano Entero', 'Alta Fibra'],
                allergens: ['Gluten', 'Avena'],
                additives: [],
                details: {
                    servingSize: '1 porción (30 g)',
                    nutritionalInfo: {
                        calories: 400,
                        proteins: 13.0,
                        carbs: 66.7,
                        fats: 9.0,
                        saturatedFat: 2.0,
                        sugar: 0,
                        fiber: 8.7,
                        sodium: 0.004,
                        sodiumMg: 4,
                        salt: 0.01,
                    },
                    ingredients: ['Avena laminada'],
                },
            },
            {
                id: 'verified_017',
                barcode: '7800120170163',
                name: 'Vivo Avena Instantánea',
                brand: 'Vivo',
                brandAliases: ['vivo'],
                nameMatchPatterns: ['vivo avena instantanea'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'oats-cereal',
                quantity: '800 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/012/017/0163/front_en.5.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'whole_grain', 'no_added_sugar', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Avena', 'Sin Sodio'],
                allergens: ['Gluten', 'Avena'],
                additives: [],
                details: {
                    servingSize: '1 porción (30 g)',
                    nutritionalInfo: {
                        calories: 365,
                        proteins: 10.0,
                        carbs: 66.0,
                        fats: 8.8,
                        saturatedFat: 1.7,
                        sugar: 0.8,
                        fiber: 8.8,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Avena instantánea'],
                },
            },
            {
                id: 'verified_018',
                barcode: '7802575015600',
                name: 'Carozzi Spaghetti Integral N°5',
                brand: 'Carozzi',
                brandAliases: ['carozzi'],
                nameMatchPatterns: ['carozzi spaghetti integral', 'fideo pasta integral spaghetti n 5'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'pasta-grain',
                quantity: '400 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/257/501/5600/front_es.23.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'whole_grain', 'high_fiber', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Pasta Integral', '10 g Fibra'],
                allergens: ['Gluten', 'Trigo'],
                additives: [],
                details: {
                    servingSize: '1/5 paquete (80 g)',
                    nutritionalInfo: {
                        calories: 313,
                        proteins: 12.5,
                        carbs: 58.7,
                        fats: 3.1,
                        saturatedFat: 0.6,
                        sugar: 3.5,
                        fiber: 10.1,
                        sodium: 0.007,
                        sodiumMg: 7,
                        salt: 0.02,
                    },
                    ingredients: [
                        'Sémola de trigos duros seleccionados',
                        'Salvado de trigo (14%)',
                        'Niacina',
                        'Hierro (Sulfato ferroso)',
                        'Tiamina',
                        'Riboflavina',
                    ],
                },
            },
            {
                id: 'verified_019',
                barcode: '7800120749062',
                name: 'Vivo 3 Quinoas Blanca, Roja y Negra',
                brand: 'Vivo',
                brandAliases: ['vivo'],
                nameMatchPatterns: ['3 quinoas blanca roja y negra', 'vivo 3 quinoas'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'pasta-grain',
                quantity: '250 g',
                nutriScore: 'b',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/012/074/9062/front_en.4.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'gluten_free', 'vegan', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Quinoa', 'Sin Sodio'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 porción (50 g)',
                    nutritionalInfo: {
                        calories: 315,
                        proteins: 13.8,
                        carbs: 52.1,
                        fats: 5.7,
                        saturatedFat: 1.0,
                        sugar: 2.7,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Quinoa blanca', 'Quinoa roja', 'Quinoa negra'],
                },
            },
            {
                id: 'verified_020',
                barcode: '7804651860593',
                name: 'Manare Espirales de Lentejas Rojas',
                brand: 'Manare',
                brandAliases: ['manare'],
                nameMatchPatterns: ['espirales de lentejas rojas', 'manare espirales'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'pasta-grain',
                quantity: '250 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/465/186/0593/front_es.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['organic', 'gluten_free', 'high_protein', 'vegan', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Orgánico', '24 g Proteína'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 porción (60 g)',
                    nutritionalInfo: {
                        calories: 342,
                        proteins: 24.0,
                        carbs: 46.0,
                        fats: 1.8,
                        saturatedFat: 0,
                        sugar: 1.7,
                        fiber: 0,
                        sodium: 0.035,
                        sodiumMg: 35,
                        salt: 0.09,
                    },
                    ingredients: ['Lentejas rojas orgánicas'],
                },
            },
            {
                id: 'verified_021',
                barcode: '7802810002310',
                name: 'Chef Aceite de Oliva Extra Virgen',
                brand: 'Chef',
                brandAliases: ['aceite chef'],
                nameMatchPatterns: ['chef aceite oliva extra virgen', 'chef aceite de oliva extra virgen'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'oil-healthy',
                quantity: '500 ml',
                nutriScore: 'b',
                novaGroup: 2,
                image_url: 'https://images.openfoodfacts.org/images/products/780/281/000/2310/front_es.9.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Extra Virgen', '1 Ingrediente'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 cucharada (15 ml)',
                    nutritionalInfo: {
                        calories: 828,
                        proteins: 0,
                        carbs: 0,
                        fats: 92.0,
                        saturatedFat: 16.0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Aceite de oliva extra virgen'],
                },
            },
            {
                id: 'verified_022',
                barcode: '7807910039372',
                name: 'Cuisine & Co Mix Puro Nuts',
                brand: 'Cuisine & Co',
                brandAliases: ['cuisine and co', 'cuisine y co', 'cuisine & co.'],
                nameMatchPatterns: ['mix puro nuts', 'cuisine co mix puro nuts'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-healthy',
                quantity: '700 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/791/003/9372/front_es.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'vegan', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Sin Sal Añadida', 'Frutos Secos'],
                allergens: ['Maní', 'Almendras', 'Castañas de cajú'],
                additives: [],
                details: {
                    servingSize: '1 porción (30 g)',
                    nutritionalInfo: {
                        calories: 614,
                        proteins: 23.3,
                        carbs: 14.7,
                        fats: 51.3,
                        saturatedFat: 7.0,
                        sugar: 4.2,
                        fiber: null,
                        sodium: 0.005,
                        sodiumMg: 5,
                        salt: 0.013,
                    },
                    ingredients: [
                        'Maní',
                        'Almendras tostadas',
                        'Castañas de cajú tostadas',
                    ],
                },
            },
            {
                id: 'verified_023',
                barcode: '7807910043065',
                name: 'Cuisine & Co Pasta de Maní Natural',
                brand: 'Cuisine & Co',
                brandAliases: ['cuisine and co', 'cuisine y co', 'cuisine & co.'],
                nameMatchPatterns: ['pasta de mani natural', 'cuisine co pasta de mani'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'sauce',
                quantity: '500 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/791/004/3065/front_es.15.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'vegan', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Maní', 'Sin Azúcar Añadido'],
                allergens: ['Maní'],
                additives: [],
                details: {
                    servingSize: '1 cucharada (20 g)',
                    nutritionalInfo: {
                        calories: 586,
                        proteins: 26.1,
                        carbs: 10.2,
                        fats: 49.0,
                        saturatedFat: 6.4,
                        sugar: 7.5,
                        fiber: 9.2,
                        sodium: 0.0002,
                        sodiumMg: 0,
                        salt: 0.0005,
                    },
                    ingredients: ['Maní'],
                },
            },
            {
                id: 'verified_024',
                barcode: '7804635931332',
                name: 'Be Rice Galleta de Arroz con Quinoa',
                brand: 'Be Rice',
                brandAliases: ['be rice', 'berice'],
                nameMatchPatterns: ['galleta de arroz con quinoa', 'be rice galleta de arroz'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-salty',
                quantity: '110 g',
                nutriScore: 'b',
                novaGroup: 3,
                image_url: 'https://images.openfoodfacts.org/images/products/780/463/593/1332/front_en.6.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'gluten_free', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', 'Con Quinoa', 'Snack Liviano'],
                allergens: ['Soya'],
                additives: [],
                details: {
                    servingSize: '2 unidades (19 g)',
                    nutritionalInfo: {
                        calories: 362,
                        proteins: 7.4,
                        carbs: 81.1,
                        fats: 1.6,
                        saturatedFat: 0,
                        sugar: 3.7,
                        fiber: 3.7,
                        sodium: 0.115,
                        sodiumMg: 115,
                        salt: 0.29,
                    },
                    ingredients: [
                        'Arroz blanco (72,3%)',
                        'Arroz integral (24,1%)',
                        'Quinoa (3,3%)',
                        'Sal',
                        'Lecitina de soya',
                    ],
                },
            },
            {
                id: 'verified_025',
                barcode: '7802420007293',
                name: 'EDRA Cacao Amargo 100%',
                brand: 'EDRA',
                brandAliases: ['edra'],
                nameMatchPatterns: ['edra cacao amargo', 'cacao amargo edra'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'chocolate-dark',
                quantity: '150 g',
                nutriScore: null,
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/780/242/000/7293/front_es.24.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'vegan', 'chile_780'],
                score: 5,
                tags: ['Sin Sellos', '100% Cacao', 'Sin Azúcar Añadido'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 cucharada (10 g)',
                    nutritionalInfo: {
                        calories: 400,
                        proteins: 26.2,
                        carbs: 40.1,
                        fats: 15.0,
                        saturatedFat: null,
                        sugar: 2.8,
                        fiber: null,
                        sodium: 0.066,
                        sodiumMg: 66,
                        salt: 0.17,
                    },
                    ingredients: ['Cacao en polvo (100%)'],
                },
            },

            // =========================================================================
            // CLEAN IMPORTED SUPERMARKET & PHARMACY PRODUCTS SOLD IN CHILE (6)
            // =========================================================================
            {
                id: 'verified_026',
                barcode: '8005110630408',
                name: 'Mutti Passata Puré de Tomate Natural',
                brand: 'Mutti',
                brandAliases: ['mutti'],
                nameMatchPatterns: ['mutti passata', 'passata pure de tomate natural'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'tomato-sauce',
                quantity: '400 g',
                nutriScore: 'a',
                novaGroup: 3,
                image_url: 'https://images.openfoodfacts.org/images/products/800/511/063/0408/front_en.79.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'no_added_sugar', 'vegan'],
                score: 5,
                tags: ['Sin Sellos', '99,5% Tomate', 'Sin Conservantes'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 porción (100 g)',
                    nutritionalInfo: {
                        calories: 36,
                        proteins: 1.6,
                        carbs: 5.1,
                        fats: 0.5,
                        saturatedFat: 0.1,
                        sugar: 4.5,
                        fiber: 0,
                        sodium: 0.2,
                        sodiumMg: 200,
                        salt: 0.5,
                    },
                    ingredients: ['Tomate (99,5%)', 'Sal'],
                },
            },
            {
                id: 'verified_027',
                barcode: '3499320015431',
                name: 'Cetaphil Gentle Skin Cleanser',
                brand: 'Cetaphil',
                brandAliases: ['cetaphil', 'galderma'],
                nameMatchPatterns: ['cetaphil gentle skin cleanser', 'gentle skin cleanser'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'skincare-face',
                quantity: '236 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/349/932/001/5431/front_en.5.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'paraben_free'],
                score: 5,
                tags: ['Sin Fragancia', 'Sin Sulfatos', 'Niacinamida y B5'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Limpieza facial diaria AM/PM (236 ml)',
                    ingredients: [
                        'Aqua',
                        'Glycerin',
                        'Cetearyl Alcohol',
                        'Panthenol',
                        'Niacinamide',
                        'Pantolactone',
                        'Xanthan Gum',
                        'Sodium Cocoyl Isethionate',
                        'Sodium Benzoate',
                        'Citric Acid',
                    ],
                    activeIngredients: [
                        { name: 'Niacinamida (Vitamina B3)', concentration: 'Activa', purpose: 'Refuerza la barrera cutánea y calma la piel sensible' },
                        { name: 'Pantenol (Provitamina B5)', concentration: 'Calmante', purpose: 'Hidrata y reduce la tirantez tras la limpieza' },
                        { name: 'Glicerina', concentration: 'Humectante', purpose: 'Mantiene la hidratación sin resecar' },
                    ],
                },
            },
            {
                id: 'verified_028',
                barcode: '3606000560239',
                name: 'CeraVe Moisturizing Lotion',
                brand: 'CeraVe',
                brandAliases: ['cerave'],
                nameMatchPatterns: ['cerave moisturizing lotion', 'cerave locion hidratante'],
                strictMatch: true,
                category: 'cosmetico',
                subCategory: 'body-lotion',
                quantity: '355 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/360/600/056/0239/front_en.9.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'paraben_free', 'non_comedogenic'],
                score: 5,
                tags: ['Sin Fragancia', 'Ceramidas', 'Hidratación 24h'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario rostro y cuerpo (355 ml)',
                    ingredients: [
                        'Aqua/Water/Eau',
                        'Cetearyl Alcohol',
                        'Caprylic/Capric Triglyceride',
                        'Cetyl Alcohol',
                        'Phenoxyethanol',
                        'Niacinamide',
                        'Dimethicone',
                        'Allantoin',
                        'Potassium Phosphate',
                        'Ceramide NP',
                        'Ceramide AP',
                        'Ceramide EOP',
                        'Carbomer',
                        'Zinc Citrate',
                        'Behentrimonium Methosulfate',
                        'Sodium Lauroyl Lactylate',
                        'Sodium PCA',
                        'Arginine PCA',
                        'Sodium Hyaluronate',
                        'Cholesterol',
                        'Dipotassium Phosphate',
                        'Disodium EDTA',
                        'Tocopheryl Acetate',
                        'Tocopherol',
                        'Lauric Acid',
                        'Phytosphingosine',
                        'Xanthan Gum',
                        'Polyglyceryl-3 Diisostearate',
                        'Polysorbate 60',
                        'Ethylhexylglycerin',
                    ],
                    activeIngredients: [
                        { name: 'Ceramidas Esenciales (NP, AP, EOP)', concentration: 'Complejo lipídico', purpose: 'Repara y mantiene la barrera protectora de la piel' },
                        { name: 'Niacinamida y Alantoína', concentration: 'Calmante', purpose: 'Alivia piel seca y sensible sin fragancias' },
                        { name: 'Hialuronato de Sodio', concentration: 'Humectante', purpose: 'Retiene la humedad cutánea durante el día' },
                    ],
                },
            },
            {
                id: 'verified_029',
                barcode: '3337875816847',
                name: 'La Roche-Posay Cicaplast Baume B5+',
                brand: 'La Roche-Posay',
                brandAliases: ['la roche posay', 'la roche-posay'],
                nameMatchPatterns: ['cicaplast baume b5', 'la roche posay cicaplast'],
                strictMatch: true,
                category: 'cosmetico',
                subCategory: 'skincare-face',
                quantity: '100 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/333/787/581/6847/front_fr.12.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'paraben_free'],
                score: 5,
                tags: ['Sin Fragancia', 'Pantenol 5%', 'Reparador'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Aplicar 2 veces al día sobre piel limpia y seca (100 ml)',
                    ingredients: [
                        'Aqua',
                        'Hydrogenated Polyisobutene',
                        'Dimethicone',
                        'Glycerin',
                        'Butyrospermum Parkii (Shea) Butter',
                        'Panthenol',
                        'Zea Mays (Corn) Starch',
                        'Propanediol',
                        'Butylene Glycol',
                        'Cetyl PEG/PPG-10/1 Dimethicone',
                        'Trihydroxystearin',
                        'Centella Asiatica Leaf Extract',
                        'Polymnia Sonchifolia Root Juice',
                        'Zinc Gluconate',
                        'Madecassoside',
                        'Manganese Gluconate',
                        'Alpha-Glucan Oligosaccharide',
                        'Silica',
                        'Aluminum Hydroxide',
                        'Magnesium Sulfate',
                        'Mannose',
                        'Capryloyl Glycine',
                        'Caprylyl Glycol',
                        'Vitreoscilla Ferment',
                        'Citric Acid',
                        'Trisodium Ethylenediamine Disuccinate',
                        'Lactobacillus',
                        'Acetylated Glycol Stearate',
                        'Maltodextrin',
                        'Polyglyceryl-4 Isostearate',
                        'Tocopherol',
                        'Pentaerythrityl Tetra-Di-T-Butyl Hydroxyhydrocinnamate',
                        'CI 77891',
                    ],
                    activeIngredients: [
                        { name: 'Pantenol (Vitamina B5)', concentration: '5%', purpose: 'Calma y repara piel irritada o sensibilizada' },
                        { name: 'Madecassoside y Centella Asiática', concentration: 'Complejo reparador', purpose: 'Favorece la recuperación de la barrera epidérmica' },
                        { name: 'Manteca de Karité y Zinc', concentration: 'Emoliente protector', purpose: 'Nutre y protege zonas secas o reactivas' },
                    ],
                },
            },
            {
                id: 'verified_030',
                barcode: '0345334200123',
                name: 'Vanicream Shampoo',
                brand: 'Vanicream',
                brandAliases: ['vanicream', 'free and clear'],
                nameMatchPatterns: ['vanicream shampoo'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'hair-care',
                quantity: '355 ml',
                image_url: 'https://images.openbeautyfacts.org/images/products/034/533/420/0123/front_en.5.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'sulfate_free', 'paraben_free'],
                score: 5,
                tags: ['Sin Sulfatos', 'Sin Fragancia', 'Cuero Cabelludo Sensible'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso capilar diario (355 ml)',
                    ingredients: [
                        'Purified Water',
                        'Lauryl Glucoside',
                        'Coco-Glucoside',
                        'Acrylates Copolymer',
                        'Disodium Cocoyl Glutamate',
                        'Sodium Cocoyl Glycinate',
                        'Glycerin',
                        'Sucrose Cocoate',
                        'Panthenol',
                        'Pentylene Glycol',
                        '1,2-Hexanediol',
                        'Sodium Cocoyl Glutamate',
                        'Disodium EDTA',
                        'Caprylyl Glycol',
                        'Sodium Hydroxide',
                        'Sodium Chloride',
                    ],
                    activeIngredients: [
                        { name: 'Lauryl Glucoside y Coco-Glucoside', concentration: 'Surfactantes suaves', purpose: 'Limpieza capilar sin SLS/SLES ni irritantes comunes' },
                        { name: 'Pantenol y Glicerina', concentration: 'Acondicionadores', purpose: 'Mantienen el cuero cabelludo hidratado y equilibrado' },
                    ],
                },
            },
            {
                id: 'verified_031',
                barcode: '0748927023848',
                name: 'Optimum Nutrition Micronized Creatine Powder',
                brand: 'Optimum Nutrition',
                brandAliases: ['optimum nutrition', 'on nutrition'],
                nameMatchPatterns: ['optimum nutrition micronized creatine', 'micronized creatine powder'],
                strictMatch: true,
                category: 'suplemento',
                subCategory: 'creatine',
                quantity: '300 g',
                nutriScore: null,
                novaGroup: 1,
                image_url: 'https://images.openfoodfacts.org/images/products/074/892/702/3848/front_en.21.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['clean_ingredients', 'single_ingredient', 'no_added_sugar'],
                score: 5,
                tags: ['100% Pura', 'Sin Saborizantes', 'Monohidrato'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 cucharadita colmada (5 g)',
                    nutritionalInfo: {
                        calories: 0,
                        proteins: 0,
                        carbs: 0,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0,
                        sodiumMg: 0,
                        salt: 0,
                    },
                    ingredients: ['Creatine Monohydrate'],
                    activeIngredients: [
                        { name: 'Creatina Monohidrato Micronizada', concentration: '5 g por porción', purpose: 'Apoyo a fuerza, potencia y recuperación muscular' },
                    ],
                },
            },
        ];
    }

    /**
     * Checks if a product is SaludAppble Verified using exact barcode match,
     * exact normalized brand match, or safe word-boundary patterns.
     * @param {string} brand
     * @param {string} name
     * @param {string} [barcode]
     * @returns {Object|null}
     */
    checkVerification(brand, name, barcode = null) {
        if (barcode) {
            const cleanBarcode = String(barcode).trim();
            const byCode = this.verifiedDatabase.find(
                (p) => p.barcode === cleanBarcode || p.id === cleanBarcode
            );
            if (byCode) return byCode;
        }

        const rawBrand = typeof brand === 'string' ? brand : '';
        const rawName = typeof name === 'string' ? name : '';
        const normBrand = normalizeText(rawBrand);
        const normName = normalizeText(rawName);

        if (!normBrand && !normName) return null;

        // OFF often returns comma-separated brands like "CeraVe, L'Oreal"
        const brandTokens = rawBrand
            .split(/[,;/|]/)
            .map((token) => normalizeText(token))
            .filter(Boolean);

        const isUnknownBrand =
            !normBrand ||
            normBrand === 'marca desconocida' ||
            normBrand === 'unknown' ||
            normBrand === 'sin marca';

        for (const item of this.verifiedDatabase) {
            const itemBrandNorm = normalizeText(item.brand);
            const itemNameNorm = normalizeText(item.name);
            const aliases = [itemBrandNorm, ...(item.brandAliases || []).map(normalizeText)].filter(Boolean);

            // 1. Exact brand token match
            // Skipped for `strictMatch` items so parent brands never accidentally verify unrelated SKUs.
            if (!item.strictMatch && !isUnknownBrand) {
                const exactBrandMatch = aliases.some(
                    (alias) => normBrand === alias || brandTokens.includes(alias)
                );
                if (exactBrandMatch) return item;

                // Word-boundary brand match ONLY for aliases with length >= 4
                const boundaryBrandMatch = aliases.some(
                    (alias) => alias.length >= 4 && hasWordBoundaryMatch(normBrand, alias)
                );
                if (boundaryBrandMatch) return item;
            }

            // 2. Explicit safe name patterns (e.g., "native deodorant", "cerave", "rxbar", "colun leche descremada natural")
            if (normName) {
                const patterns = [
                    ...(item.strictMatch && itemNameNorm ? [itemNameNorm] : []),
                    ...(item.nameMatchPatterns || []).map(normalizeText),
                ].filter(Boolean);

                const patternHit = patterns.some(
                    (pat) => pat.length >= 4 && hasWordBoundaryMatch(normName, pat)
                );
                if (patternHit) {
                    const brandAligned =
                        isUnknownBrand ||
                        aliases.some(
                            (alias) =>
                                normBrand === alias ||
                                brandTokens.includes(alias) ||
                                (alias.length >= 4 && hasWordBoundaryMatch(normBrand, alias))
                        ) ||
                        hasWordBoundaryMatch(normName, itemBrandNorm);

                    if (item.strictMatch) {
                        if (brandAligned) return item;
                    } else if (brandAligned) {
                        // Extra guard: if brand is known & completely unrelated to a multi-brand word, skip unless pattern is unmistakable
                        if (isUnknownBrand || patterns.some((pat) => pat.includes(' ') || pat.length >= 5)) {
                            return item;
                        }
                    }
                }
            }
        }

        return null;
    }

    /**
     * Convenience wrapper for `checkVerification` supporting either a product object
     * or `(brand, name, barcode)` arguments.
     * @param {Object|string} productOrBrand
     * @param {string} [name]
     * @param {string} [barcode]
     * @returns {Object|null}
     */
    checkProduct(productOrBrand, name = '', barcode = null) {
        if (productOrBrand && typeof productOrBrand === 'object') {
            return this.checkVerification(
                productOrBrand.brand || '',
                productOrBrand.name || '',
                productOrBrand.barcode || productOrBrand.id || null
            );
        }
        return this.checkVerification(productOrBrand, name, barcode);
    }

    /**
     * Gets recommended verified alternatives for a specific category/subcategory
     * while enforcing strict domain isolation (never recommending food for skincare,
     * deodorant for shampoo, or alternatives for medications).
     * @param {string} category
     * @param {string} subCategory
     * @returns {Array}
     */
    getAlternatives(category, subCategory) {
        const catNorm = normalizeText(category);
        const rawSub = normalizeText(subCategory);
        const subNorm = SUBCATEGORY_ALIASES[rawSub] || rawSub;

        if (catNorm === 'medicamento' || subNorm === 'medicamento') {
            return [];
        }

        const SIBLING_MAP = {
            // Beverages
            soda: ['water', 'tea-infusion', 'beverage'],
            beverage: ['tea-infusion', 'water', 'soda'],
            'tea-infusion': ['water', 'beverage'],
            water: ['tea-infusion', 'beverage'],
            alcohol: ['water', 'tea-infusion', 'beverage'],

            // Dairy & Plant Milks
            dairy: ['dairy-yogurt', 'dairy-milk', 'plant-milk'],
            'dairy-yogurt': ['dairy-milk', 'plant-milk', 'dairy'],
            'dairy-milk': ['plant-milk', 'dairy-yogurt', 'dairy'],
            'plant-milk': ['dairy-milk', 'dairy-yogurt', 'dairy'],

            // Breakfast, Grains & Pasta
            'oats-cereal': ['pasta-grain', 'cereal', 'grains', 'snack-healthy'],
            cereal: ['oats-cereal', 'pasta-grain', 'grains', 'snack-healthy'],
            'pasta-grain': ['oats-cereal', 'grains', 'cereal'],
            grains: ['pasta-grain', 'oats-cereal', 'cereal'],

            // Sauces, Spreads & Oils
            'tomato-sauce': [],
            sauce: ['tomato-sauce'],
            'oil-healthy': [],

            // Snacks & Cocoa
            'chocolate-dark': ['snack-healthy', 'snack-sweet'],
            'snack-healthy': ['snack-salty', 'snack-sweet', 'chocolate-dark'],
            'snack-sweet': ['chocolate-dark', 'snack-healthy', 'oats-cereal', 'snack-salty'],
            'snack-salty': ['snack-healthy', 'snack-sweet'],
            'processed-meat': ['snack-healthy', 'pasta-grain', 'snack-salty'],

            // Personal Care & Dermocosmetics
            'skincare-face': ['body-lotion', 'sun-care'],
            'body-lotion': ['skincare-face'],
            'sun-care': ['skincare-face'],
            'body-wash': ['body-lotion', 'skincare-face'],
            'hair-care': [],
            deodorant: [],
            'oral-care': [],
            makeup: ['skincare-face', 'sun-care'],
            fragrance: ['deodorant', 'body-wash'],
            'skincare-general': ['skincare-face', 'body-lotion', 'body-wash', 'sun-care'],

            // Supplements
            protein: ['creatine'],
            creatine: ['protein'],
            vitamin: ['creatine', 'protein'],
            'pre-workout': ['creatine', 'vitamin'],
            'supplement-general': ['creatine', 'protein', 'vitamin'],
        };

        const seen = new Set();
        const collected = [];
        const addItems = (items) => {
            for (const item of items) {
                if (!item || seen.has(item.id)) continue;
                seen.add(item.id);
                collected.push(item);
            }
        };

        if (subNorm && !GENERIC_SUBCATEGORIES.has(subNorm)) {
            addItems(this.verifiedDatabase.filter((p) => normalizeText(p.subCategory) === subNorm));
            if (collected.length < 3 && SIBLING_MAP[subNorm]) {
                for (const sibling of SIBLING_MAP[subNorm]) {
                    addItems(this.verifiedDatabase.filter((p) => normalizeText(p.subCategory) === sibling));
                }
            }
            return collected.slice(0, 3);
        }

        // Generic subcategory fallback: stay strictly inside the same domain
        if (catNorm) {
            addItems(this.verifiedDatabase.filter((p) => normalizeText(p.category) === catNorm));
            if (collected.length < 3 && (catNorm === 'cosmetico' || catNorm === 'higiene')) {
                const peerCat = catNorm === 'cosmetico' ? 'higiene' : 'cosmetico';
                addItems(this.verifiedDatabase.filter((p) => normalizeText(p.category) === peerCat));
            }
        }

        return collected.slice(0, 3);
    }

    /**
     * Returns all verified products.
     * @returns {Array}
     */
    getAllVerified() {
        return this.verifiedDatabase;
    }

    /**
     * Alias for `getAllVerified()` returning the full verified catalog.
     * @returns {Array}
     */
    getVerifiedCatalog() {
        return this.getAllVerified();
    }

    /**
     * Finds a verified product by its internal ID (`verified_001`) or EAN/UPC barcode.
     * @param {string} id
     * @returns {Object|null}
     */
    getVerifiedById(id) {
        if (!id) return null;
        const key = String(id).trim();
        return this.verifiedDatabase.find((p) => p.id === key || p.barcode === key) || null;
    }

    /**
     * Searches verified products by name, brand, category, tags, or barcode.
     * @param {string} query
     * @returns {Array}
     */
    searchVerified(query) {
        const normQuery = normalizeText(query);
        if (!normQuery) return [];

        const rawTrimmed = String(query).trim();
        const tokens = normQuery.split(' ').filter((t) => t.length >= 2);
        if (tokens.length === 0 && rawTrimmed.length < 2) return [];

        return this.verifiedDatabase.filter((item) => {
            if (item.barcode && item.barcode.includes(rawTrimmed)) return true;

            const searchable = normalizeText(
                [
                    item.name,
                    item.brand,
                    ...(item.brandAliases || []),
                    item.category,
                    item.subCategory,
                    ...(item.tags || []),
                ].join(' ')
            );

            if (tokens.length === 0) {
                return hasWordBoundaryMatch(searchable, normQuery);
            }

            return tokens.every((token) =>
                token.length <= 2
                    ? hasWordBoundaryMatch(searchable, token)
                    : searchable.includes(token)
            );
        });
    }

    /**
     * Gets banner metadata for a verified product.
     * @param {Object} verifiedData
     */
    getVerifiedMessage(verifiedData) {
        if (!verifiedData) return null;
        return {
            title: 'SaludAppble Verified',
            message: `Este producto de ${verifiedData.brand} cumple con los estándares de seguridad, calidad y transparencia de SaludAppble.`,
            icon: 'shield',
        };
    }
}

export default new VerifiedService();
