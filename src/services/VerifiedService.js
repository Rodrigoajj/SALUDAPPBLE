/**
 * VerifiedService - Manages "SaludAppble Verified" products and curated clean alternatives.
 * Every verified item is a real, GS1-validated product backed by Open Food Facts /
 * Open Beauty Facts with live imagery and complete offline-ready details so
 * ProductDetailsScreen opens seamlessly.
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
                allergens: ['Huevo', 'Almendras', 'Anacardos'],
                additives: [],
                details: {
                    servingSize: '1 barra (52 g)',
                    nutritionalInfo: {
                        calories: 404,
                        proteins: 23.1,
                        carbs: 44.2,
                        fats: 17.3,
                        saturatedFat: 3.8,
                        sugar: 25.0,
                        fiber: 9.6,
                        sodium: 0.48,
                        sodiumMg: 480,
                        salt: 1.2,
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
        ];
    }

    /**
     * Checks if a product is SaludAppble Verified using exact normalized brand match
     * or safe word-boundary patterns (preventing short brands like "Hu" from matching "huevo" or "hummus").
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

            // 2. Explicit safe name patterns (e.g., "native deodorant", "cerave", "rxbar")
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
     * Gets recommended verified alternatives for a specific category/subcategory
     * while enforcing strict domain isolation (never recommending food for beverages,
     * deodorant for toothpaste/shampoo, or alternatives for medications).
     * @param {string} category
     * @param {string} subCategory
     * @returns {Array}
     */
    getAlternatives(category, subCategory) {
        const catNorm = normalizeText(category);
        const subNorm = normalizeText(subCategory);

        if (catNorm === 'medicamento' || subNorm === 'medicamento') {
            return [];
        }

        const SIBLING_MAP = {
            soda: ['beverage', 'water'],
            beverage: ['water', 'soda'],
            water: ['beverage', 'soda'],
            alcohol: ['soda', 'beverage', 'water'],
            grains: ['cereal', 'snack-salty'],
            cereal: ['grains', 'snack-sweet'],
            'snack-sweet': ['cereal', 'snack-salty'],
            'snack-salty': ['snack-sweet'],
            'skincare-general': ['skincare-face', 'body-wash', 'sun-care'],
            'sun-care': ['skincare-face'],
            'pre-workout': ['creatine', 'vitamin'],
            'supplement-general': ['protein', 'creatine', 'vitamin'],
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
            if (collected.length === 0 && catNorm === 'cosmetico') {
                addItems(this.verifiedDatabase.filter((p) => normalizeText(p.category) === 'higiene'));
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
