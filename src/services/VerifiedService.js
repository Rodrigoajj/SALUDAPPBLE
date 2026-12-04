/**
 * VerifiedService - Manages "SaludAppble Verified" products and curated clean alternatives.
 * Every verified item includes complete offline-ready product details (barcode, ingredients,
 * nutritionalInfo / activeIngredients) so ProductDetailsScreen opens seamlessly.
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

class VerifiedService {
    constructor() {
        this.verifiedDatabase = [
            {
                id: 'verified_001',
                barcode: '0812154030037',
                name: 'Native Deodorant - Coconut & Vanilla',
                brand: 'Native',
                brandAliases: ['native deodorant', 'native cos'],
                nameMatchPatterns: ['native deodorant'],
                category: 'higiene',
                subCategory: 'deodorant',
                quantity: '75 g',
                image_url: 'https://m.media-amazon.com/images/I/61S2G+8D3+L._SL1500_.jpg',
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
                barcode: '0018787761655',
                name: "Dr. Bronner's Pure-Castile Soap - Peppermint",
                brand: "Dr. Bronner's",
                brandAliases: ['dr bronner', 'dr bronners', 'dr. bronner'],
                nameMatchPatterns: ['dr bronner', 'pure-castile soap'],
                category: 'higiene',
                subCategory: 'body-wash',
                quantity: '473 ml',
                image_url: 'https://images.openfoodfacts.org/images/products/001/878/776/1655/front_en.13.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['organic', 'fair_trade', 'vegan'],
                score: 5,
                tags: ['Biodegradable', 'Vegano', 'Multiuso'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Diluir con agua antes de aplicar (473 ml)',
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
                image_url: 'https://images.openfoodfacts.org/images/products/085/777/700/4232/front_en.3.400.jpg',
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
                id: 'verified_004',
                barcode: '5060469982813',
                name: 'Optimum Nutrition Gold Standard Whey',
                brand: 'Optimum Nutrition',
                brandAliases: ['optimum nutrition', 'on gold standard'],
                nameMatchPatterns: ['optimum nutrition', 'gold standard whey'],
                category: 'suplemento',
                subCategory: 'protein',
                quantity: '907 g',
                image_url: 'https://images.openfoodfacts.org/images/products/506/046/998/2813/front_en.3.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['bestseller', 'lab_tested'],
                score: 5,
                tags: ['Alta Pureza', 'Aislado de Suero'],
                allergens: ['Leche', 'Soja'],
                additives: [],
                details: {
                    servingSize: '1 scoop (30.4 g)',
                    nutritionalInfo: {
                        calories: 394,
                        proteins: 78.9,
                        carbs: 9.9,
                        fats: 4.9,
                        saturatedFat: 1.6,
                        sugar: 3.3,
                        fiber: 0,
                        sodium: 0.16,
                        sodiumMg: 164,
                        salt: 0.41,
                    },
                    ingredients: [
                        'Whey Protein Isolate',
                        'Whey Protein Concentrate',
                        'Hydrolyzed Whey Protein',
                        'Cacao procesado con álcali',
                        'Lecitina de girasol',
                        'Sabores naturales',
                    ],
                    activeIngredients: [
                        { name: 'Aislado de Proteína de Suero', concentration: '24 g por porción', purpose: 'Síntesis proteica y recuperación muscular' },
                        { name: 'BCAAs naturales', concentration: '5.5 g por porción', purpose: 'Soporte anabólico y reducción de fatiga' },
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
                image_url: 'https://images.openfoodfacts.org/images/products/333/787/559/7180/front_fr.4.400.jpg',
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
                barcode: '3337875546409',
                name: 'La Roche-Posay Anthelios 50+',
                brand: 'La Roche-Posay',
                brandAliases: ['la roche posay', 'la roche-posay'],
                nameMatchPatterns: ['la roche posay', 'la roche-posay', 'anthelios'],
                category: 'higiene',
                subCategory: 'sun-care',
                quantity: '50 ml',
                image_url: 'https://images.openfoodfacts.org/images/products/333/787/554/6409/front_fr.24.400.jpg',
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
            {
                id: 'verified_007',
                barcode: '0764302290039',
                name: 'Shea Moisture Shampoo - Coconut & Hibiscus',
                brand: 'Shea Moisture',
                brandAliases: ['shea moisture', 'sheamoisture'],
                nameMatchPatterns: ['shea moisture', 'sheamoisture'],
                category: 'higiene',
                subCategory: 'hair-care',
                quantity: '384 ml',
                image_url: 'https://images.openfoodfacts.org/images/products/076/430/229/0039/front_en.6.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['sulfate_free', 'paraben_free'],
                score: 5,
                tags: ['Sin Sulfatos', 'Sin Parabenos', 'Rizos Definidos'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Aplicar sobre cabello húmedo y enjuagar (384 ml)',
                    ingredients: [
                        'Water',
                        'Decyl Glucoside',
                        'Sodium Lauroyl Lactylate',
                        'Glycol Stearate',
                        'Butyrospermum Parkii (Shea) Butter',
                        'Cocos Nucifera (Coconut) Oil',
                        'Panthenol',
                        'Hibiscus Rosa-Sinensis Flower Extract',
                        'Aloe Barbadensis Leaf Juice',
                        'Tocopherol',
                    ],
                    activeIngredients: [
                        { name: 'Manteca de Karité', concentration: 'Certificada orgánica', purpose: 'Nutrición profunda sin apelmazar' },
                        { name: 'Pantenol (Provitamina B5)', concentration: 'Acondicionador', purpose: 'Elasticidad, brillo y protección capilar' },
                        { name: 'Decyl Glucoside', concentration: 'Surfactante suave', purpose: 'Limpieza sin sulfatos agresivos' },
                    ],
                },
            },
            {
                id: 'verified_008',
                barcode: '0817810014579',
                name: 'The Honest Company Shampoo + Body Wash',
                brand: 'The Honest Company',
                brandAliases: ['the honest company', 'honest company'],
                nameMatchPatterns: ['the honest company', 'honest company'],
                category: 'higiene',
                subCategory: 'hair-care',
                quantity: '295 ml',
                image_url: 'https://images.openfoodfacts.org/images/products/081/781/001/4579/front_en.4.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['tear_free', 'hypoallergenic', 'fragrance_free'],
                score: 5,
                tags: ['Hipoalergénico', 'Sin Sulfatos', 'Suave'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario en baño o ducha (295 ml)',
                    ingredients: [
                        'Water',
                        'Aloe Barbadensis Leaf Juice',
                        'Cocamidopropyl Hydroxysultaine',
                        'Sodium Laurylglucosides Hydroxypropylsulfonate',
                        'Glycerin',
                        'Sodium Chloride',
                        'Calendula Officinalis Flower Extract',
                        'Chamomilla Recutita (Matricaria) Flower Extract',
                        'Panthenol',
                        'Citric Acid',
                    ],
                    activeIngredients: [
                        { name: 'Aloe Vera y Caléndula', concentration: 'Extractos botánicos', purpose: 'Calma y protege pieles delicadas' },
                        { name: 'Glicerina y Pantenol', concentration: 'Complejo hidratante', purpose: 'Evita sequedad en piel y cuero cabelludo' },
                    ],
                },
            },
            {
                id: 'verified_009',
                barcode: '0850180006065',
                name: 'Hu Kitchen Dark Chocolate',
                brand: 'Hu',
                brandAliases: ['hu', 'hu kitchen', 'hu chocolate'],
                nameMatchPatterns: ['hu kitchen', 'hu dark chocolate', 'hu chocolate'],
                category: 'alimento',
                subCategory: 'snack-sweet',
                quantity: '60 g',
                nutriScore: 'c',
                novaGroup: 3,
                image_url: 'https://images.openfoodfacts.org/images/products/085/018/000/6065/front_en.10.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['vegan', 'paleo', 'organic', 'gluten_free'],
                score: 5,
                tags: ['Vegano', 'Sin Refinar', 'Orgánico'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1/2 barra (30 g)',
                    nutritionalInfo: {
                        calories: 567,
                        proteins: 6.7,
                        carbs: 40.0,
                        fats: 43.3,
                        saturatedFat: 26.7,
                        sugar: 23.3,
                        fiber: 10.0,
                        sodium: 0.0,
                        sodiumMg: 0,
                        salt: 0.0,
                    },
                    ingredients: [
                        'Cacao orgánico',
                        'Azúcar de coco orgánico sin refinar',
                        'Manteca de cacao orgánica',
                    ],
                },
            },
            {
                id: 'verified_010',
                barcode: '0855232005063',
                name: 'Primal Kitchen Mayo with Avocado Oil',
                brand: 'Primal Kitchen',
                brandAliases: ['primal kitchen'],
                nameMatchPatterns: ['primal kitchen'],
                category: 'alimento',
                subCategory: 'sauce',
                quantity: '355 ml',
                nutriScore: 'c',
                novaGroup: 3,
                image_url: 'https://images.openfoodfacts.org/images/products/085/523/200/5063/front_en.14.400.jpg',
                source: 'SaludAppble Verified',
                badges: ['whole30', 'keto', 'no_added_sugar', 'gluten_free'],
                score: 5,
                tags: ['Aceite de Aguacate', 'Sin Azúcar', 'Sin Aceites Refinados'],
                allergens: ['Huevo'],
                additives: [],
                details: {
                    servingSize: '1 cucharada (14 g)',
                    nutritionalInfo: {
                        calories: 714,
                        proteins: 0,
                        carbs: 0,
                        fats: 78.6,
                        saturatedFat: 10.7,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0.46,
                        sodiumMg: 464,
                        salt: 1.16,
                    },
                    ingredients: [
                        'Aceite de aguacate',
                        'Huevos orgánicos',
                        'Yemas de huevo orgánicas',
                        'Vinagre orgánico',
                        'Sal marina',
                        'Extracto de romero orgánico',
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
            const aliases = [itemBrandNorm, ...(item.brandAliases || []).map(normalizeText)].filter(Boolean);

            // 1. Exact brand token match (safe even for short brands like "Hu")
            if (!isUnknownBrand) {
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

            // 2. Explicit safe name patterns (e.g., "hu kitchen", "native deodorant", "cerave", "rxbar")
            if (normName) {
                const patterns = (item.nameMatchPatterns || []).map(normalizeText).filter(Boolean);
                const patternHit = patterns.some(
                    (pat) => pat.length >= 4 && hasWordBoundaryMatch(normName, pat)
                );
                if (patternHit) {
                    // If a distinct known brand was passed, ensure it doesn't contradict
                    if (
                        isUnknownBrand ||
                        aliases.some((alias) => hasWordBoundaryMatch(normBrand, alias)) ||
                        hasWordBoundaryMatch(normName, itemBrandNorm)
                    ) {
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
     * Gets recommended verified alternatives for a specific category/subcategory.
     * @param {string} category
     * @param {string} subCategory
     * @returns {Array}
     */
    getAlternatives(category, subCategory) {
        let matches = this.verifiedDatabase.filter((p) => p.subCategory === subCategory);

        if (matches.length === 0) {
            const normalizedCategory = category === 'bebida' ? 'alimento' : (category === 'cosmetico' ? 'higiene' : category);
            matches = this.verifiedDatabase.filter((p) => p.category === normalizedCategory);
        }

        return matches.slice(0, 3);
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
