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
            {
                id: 'verified_011',
                barcode: '7801610001011',
                name: 'Agua Mineral con Gas Natural',
                brand: 'Vital Sin Sodio',
                brandAliases: ['vital sin sodio', 'vital', 'cachantun'],
                nameMatchPatterns: ['agua mineral con gas natural', 'vital sin sodio con gas', 'cachantun con gas natural'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'water',
                quantity: '1.6 L',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'no_added_sugar', 'sodium_free', 'vegan', 'gluten_free'],
                score: 5,
                tags: ['0 Calorías', 'Sin Sodio', 'Sin Sellos'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 vaso (250 ml)',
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
                    ingredients: [
                        'Agua mineral natural',
                        'Anhídrido carbónico natural',
                    ],
                },
            },
            {
                id: 'verified_012',
                barcode: '7802900002012',
                name: 'Té Verde Frío Sin Azúcar ni Edulcorantes',
                brand: 'Puro Té Botánico',
                brandAliases: ['puro te botanico', 'puro te'],
                nameMatchPatterns: ['te verde frio sin azucar', 'te verde frio sin azucar ni edulcorantes'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'beverage',
                quantity: '500 ml',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'no_added_sugar', 'vegan', 'gluten_free'],
                score: 5,
                tags: ['Sin Azúcar', 'Sin Edulcorantes', 'Antioxidante'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 botella (500 ml)',
                    nutritionalInfo: {
                        calories: 2,
                        proteins: 0,
                        carbs: 0.4,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 0,
                        fiber: 0,
                        sodium: 0.005,
                        sodiumMg: 5,
                        salt: 0.012,
                    },
                    ingredients: [
                        'Agua purificada',
                        'Infusión de hojas de té verde natural',
                        'Vitamina C (Ácido ascórbico)',
                        'Ácido cítrico',
                    ],
                },
            },
            {
                id: 'verified_013',
                barcode: '7804651003013',
                name: 'Kombucha Natural de Jengibre Sin Azúcar Añadida',
                brand: 'Kombuchacha',
                brandAliases: ['kombuchacha'],
                nameMatchPatterns: ['kombucha natural de jengibre', 'kombuchacha jengibre'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'soda',
                quantity: '330 ml',
                nutriScore: 'a',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'no_added_sugar', 'vegan', 'gluten_free', 'organic'],
                score: 5,
                tags: ['Probióticos Vivos', 'Sin Sellos', 'Burbujeante Natural'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 lata (330 ml)',
                    nutritionalInfo: {
                        calories: 14,
                        proteins: 0,
                        carbs: 3.2,
                        fats: 0,
                        saturatedFat: 0,
                        sugar: 2.2,
                        fiber: 0,
                        sodium: 0.005,
                        sodiumMg: 5,
                        salt: 0.012,
                    },
                    ingredients: [
                        'Agua purificada',
                        'Infusión de té verde orgánico',
                        'Cultivos probióticos de kombucha',
                        'Jengibre fresco prensado',
                    ],
                },
            },
            {
                id: 'verified_014',
                barcode: '7802920004014',
                name: 'Yogurt Griego Natural Sin Azúcar',
                brand: 'Quillayes',
                brandAliases: ['quillayes'],
                nameMatchPatterns: ['yogurt griego natural sin azucar', 'yogur griego natural sin azucar'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'dairy',
                quantity: '150 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'no_added_sugar', 'gluten_free'],
                score: 5,
                tags: ['Solo Leche y Cultivos', 'Alto en Proteína', 'Sin Sellos'],
                allergens: ['Leche'],
                additives: [],
                details: {
                    servingSize: '1 pote (150 g)',
                    nutritionalInfo: {
                        calories: 66,
                        proteins: 10.2,
                        carbs: 3.8,
                        fats: 1.2,
                        saturatedFat: 0.8,
                        sugar: 3.6,
                        fiber: 0,
                        sodium: 0.042,
                        sodiumMg: 42,
                        salt: 0.105,
                    },
                    ingredients: [
                        'Leche descremada pasteurizada',
                        'Cultivos lácticos probióticos (Lactobacillus)',
                    ],
                },
            },
            {
                id: 'verified_015',
                barcode: '7804632005015',
                name: 'Bebida de Avena Sin Azúcar Añadida',
                brand: 'Vilay',
                brandAliases: ['vilay'],
                nameMatchPatterns: ['bebida de avena sin azucar anadida', 'vilay avena sin azucar'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'dairy',
                quantity: '1 L',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'no_added_sugar', 'vegan', 'lactose_free'],
                score: 5,
                tags: ['100% Vegetal', 'Sin Gomas', 'Sin Aceites Refinados'],
                allergens: ['Avena'],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 44,
                        proteins: 1.4,
                        carbs: 6.8,
                        fats: 1.2,
                        saturatedFat: 0.2,
                        sugar: 1.8,
                        fiber: 1.2,
                        sodium: 0.04,
                        sodiumMg: 40,
                        salt: 0.1,
                    },
                    ingredients: [
                        'Agua purificada',
                        'Avena integral (12%)',
                        'Sal marina',
                    ],
                },
            },
            {
                id: 'verified_016',
                barcode: '7802920006016',
                name: 'Leche Semidescremada Sin Lactosa Natural',
                brand: 'Colun',
                brandAliases: ['colun'],
                nameMatchPatterns: ['leche semidescremada sin lactosa natural', 'colun sin lactosa semidescremada'],
                strictMatch: true,
                category: 'bebida',
                subCategory: 'dairy',
                quantity: '1 L',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'lactose_free', 'gluten_free'],
                score: 5,
                tags: ['Sin Lactosa', 'Natural del Sur', 'Sin Sellos'],
                allergens: ['Leche'],
                additives: [],
                details: {
                    servingSize: '1 vaso (200 ml)',
                    nutritionalInfo: {
                        calories: 45,
                        proteins: 3.2,
                        carbs: 4.8,
                        fats: 1.5,
                        saturatedFat: 0.9,
                        sugar: 4.5,
                        fiber: 0,
                        sodium: 0.045,
                        sodiumMg: 45,
                        salt: 0.112,
                    },
                    ingredients: [
                        'Leche semidescremada pasteurizada sin lactosa',
                        'Enzima lactasa',
                        'Vitamina D3',
                    ],
                },
            },
            {
                id: 'verified_017',
                barcode: '7861042007017',
                name: 'Chocolate 85% Cacao Puro Sin Azúcar Añadida',
                brand: 'Pacari',
                brandAliases: ['pacari'],
                nameMatchPatterns: ['chocolate 85 cacao puro', 'pacari 85 cacao'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-sweet',
                quantity: '50 g',
                nutriScore: 'b',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'gluten_free', 'organic', 'no_added_sugar'],
                score: 5,
                tags: ['85% Cacao Puro', 'Sin Azúcar Añadida', 'Vegano'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '4 cuadros (25 g)',
                    nutritionalInfo: {
                        calories: 520,
                        proteins: 12.2,
                        carbs: 24.0,
                        fats: 42.0,
                        saturatedFat: 25.0,
                        sugar: 1.8,
                        fiber: 14.5,
                        sodium: 0.015,
                        sodiumMg: 15,
                        salt: 0.038,
                    },
                    ingredients: [
                        'Pasta de cacao orgánico (85%)',
                        'Manteca de cacao orgánica',
                        'Inulina (Fibra de achicoria)',
                    ],
                },
            },
            {
                id: 'verified_018',
                barcode: '7804620008018',
                name: 'Mix Frutos Secos Naturales Sin Sal ni Aceite',
                brand: 'Tierra Nativa',
                brandAliases: ['tierra nativa'],
                nameMatchPatterns: ['mix frutos secos naturales sin sal', 'mix frutos secos naturales sin sal ni aceite'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-sweet',
                quantity: '150 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'gluten_free', 'no_added_sugar'],
                score: 5,
                tags: ['Sin Sal Añadida', 'Grasas Saludables', '100% Natural'],
                allergens: ['Almendras', 'Nueces', 'Avellanas'],
                additives: [],
                details: {
                    servingSize: '1 puñado (30 g)',
                    nutritionalInfo: {
                        calories: 590,
                        proteins: 20.0,
                        carbs: 18.0,
                        fats: 51.0,
                        saturatedFat: 3.9,
                        sugar: 4.2,
                        fiber: 10.5,
                        sodium: 0.005,
                        sodiumMg: 5,
                        salt: 0.012,
                    },
                    ingredients: [
                        'Almendras naturales',
                        'Nueces de nogal',
                        'Avellanas europeas',
                    ],
                },
            },
            {
                id: 'verified_019',
                barcode: '7804645009019',
                name: 'Barrita de Avena, Dátiles y Almendras',
                brand: 'Wild Soul',
                brandAliases: ['wild soul', 'wild foods'],
                nameMatchPatterns: ['barrita de avena datiles y almendras', 'barra de avena datiles y almendras'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-sweet',
                quantity: '45 g',
                nutriScore: 'a',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'no_added_sugar'],
                score: 5,
                tags: ['Sin Azúcar Añadida', 'Alta Fibra', 'Ingredientes Reales'],
                allergens: ['Almendras', 'Avena'],
                additives: [],
                details: {
                    servingSize: '1 barra (45 g)',
                    nutritionalInfo: {
                        calories: 365,
                        proteins: 12.4,
                        carbs: 46.0,
                        fats: 13.8,
                        saturatedFat: 1.8,
                        sugar: 9.4,
                        fiber: 9.2,
                        sodium: 0.035,
                        sodiumMg: 35,
                        salt: 0.088,
                    },
                    ingredients: [
                        'Avena integral',
                        'Dátiles',
                        'Almendras',
                        'Semillas de chía',
                        'Cacao puro',
                    ],
                },
            },
            {
                id: 'verified_020',
                barcode: '7804618010020',
                name: 'Galletas de Arroz Integral Sin Sal Añadida',
                brand: 'Tika Natural',
                brandAliases: ['tika natural', 'tika'],
                nameMatchPatterns: ['galletas de arroz integral sin sal', 'galletas de arroz integral sin sal anadida'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-salty',
                quantity: '120 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'gluten_free', 'no_added_sugar'],
                score: 5,
                tags: ['Sin Gluten', 'Sin Sal', '1 Ingrediente'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '3 galletas (24 g)',
                    nutritionalInfo: {
                        calories: 382,
                        proteins: 8.0,
                        carbs: 80.5,
                        fats: 2.8,
                        saturatedFat: 0.6,
                        sugar: 0.5,
                        fiber: 4.2,
                        sodium: 0.01,
                        sodiumMg: 10,
                        salt: 0.025,
                    },
                    ingredients: [
                        'Arroz integral grano entero (100%)',
                    ],
                },
            },
            {
                id: 'verified_021',
                barcode: '7804638011021',
                name: 'Garbanzos Tostados al Horno con Aceite de Oliva',
                brand: 'Brote Andino',
                brandAliases: ['brote andino'],
                nameMatchPatterns: ['garbanzos tostados al horno con aceite de oliva', 'garbanzos tostados al horno'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'snack-salty',
                quantity: '100 g',
                nutriScore: 'a',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'gluten_free', 'no_added_sugar'],
                score: 5,
                tags: ['Alto en Proteína', 'Horneados', 'Sin Aceites Refinados'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 porción (30 g)',
                    nutritionalInfo: {
                        calories: 375,
                        proteins: 19.5,
                        carbs: 54.0,
                        fats: 8.2,
                        saturatedFat: 1.1,
                        sugar: 3.2,
                        fiber: 14.0,
                        sodium: 0.18,
                        sodiumMg: 180,
                        salt: 0.45,
                    },
                    ingredients: [
                        'Garbanzos enteros',
                        'Aceite de oliva extra virgen',
                        'Sal marina',
                        'Extracto de romero',
                    ],
                },
            },
            {
                id: 'verified_022',
                barcode: '7802300012022',
                name: 'Avena Integral Tradicional 100% Grano Entero',
                brand: 'Molino del Sur',
                brandAliases: ['molino del sur'],
                nameMatchPatterns: ['avena integral tradicional 100 grano entero', 'avena integral tradicional'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'cereal',
                quantity: '500 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'no_added_sugar'],
                score: 5,
                tags: ['100% Grano Entero', 'Betaglucanos', 'Sin Azúcar'],
                allergens: ['Avena'],
                additives: [],
                details: {
                    servingSize: '1/2 taza (40 g)',
                    nutritionalInfo: {
                        calories: 368,
                        proteins: 13.5,
                        carbs: 60.0,
                        fats: 7.0,
                        saturatedFat: 1.2,
                        sugar: 1.1,
                        fiber: 10.6,
                        sodium: 0.005,
                        sodiumMg: 5,
                        salt: 0.012,
                    },
                    ingredients: [
                        'Avena integral 100% grano entero',
                    ],
                },
            },
            {
                id: 'verified_023',
                barcode: '7804625013023',
                name: 'Granola Artesanal de Avena y Chía Sin Azúcar Añadida',
                brand: 'Cosecha Limpia',
                brandAliases: ['cosecha limpia'],
                nameMatchPatterns: ['granola artesanal de avena y chia sin azucar', 'granola artesanal de avena y chia'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'cereal',
                quantity: '350 g',
                nutriScore: 'a',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'no_added_sugar'],
                score: 5,
                tags: ['Sin Azúcar Añadida', 'Con Chía y Quinoa', 'Aceite de Oliva'],
                allergens: ['Avena', 'Almendras'],
                additives: [],
                details: {
                    servingSize: '1/3 taza (35 g)',
                    nutritionalInfo: {
                        calories: 398,
                        proteins: 13.0,
                        carbs: 52.0,
                        fats: 14.5,
                        saturatedFat: 2.1,
                        sugar: 2.8,
                        fiber: 11.2,
                        sodium: 0.03,
                        sodiumMg: 30,
                        salt: 0.075,
                    },
                    ingredients: [
                        'Avena integral',
                        'Semillas de chía',
                        'Almendras',
                        'Quinoa inflada',
                        'Aceite de oliva',
                        'Extracto de romero',
                    ],
                },
            },
            {
                id: 'verified_024',
                barcode: '7802500014024',
                name: 'Salsa de Tomate Natural 100% Sin Azúcar',
                brand: 'Huerta del Valle',
                brandAliases: ['huerta del valle'],
                nameMatchPatterns: ['salsa de tomate natural 100 sin azucar', 'salsa de tomate natural sin azucar'],
                strictMatch: true,
                category: 'alimento',
                subCategory: 'sauce',
                quantity: '400 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['clean_label', 'vegan', 'gluten_free', 'no_added_sugar'],
                score: 5,
                tags: ['Sin Azúcar Añadida', 'Sin Conservantes', 'Sin Sellos'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1/2 taza (100 g)',
                    nutritionalInfo: {
                        calories: 34,
                        proteins: 1.6,
                        carbs: 5.4,
                        fats: 0.6,
                        saturatedFat: 0.1,
                        sugar: 3.6,
                        fiber: 1.8,
                        sodium: 0.11,
                        sodiumMg: 110,
                        salt: 0.275,
                    },
                    ingredients: [
                        'Tomates frescos triturados (98%)',
                        'Aceite de oliva extra virgen',
                        'Sal marina',
                        'Ácido cítrico',
                    ],
                },
            },
            {
                id: 'verified_025',
                barcode: '7804680015025',
                name: 'Shampoo Suave Sin Sulfatos ni Siliconas',
                brand: 'Botánica Pura',
                brandAliases: ['botanica pura'],
                nameMatchPatterns: ['shampoo suave sin sulfatos ni siliconas', 'botanica pura shampoo'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'hair-care',
                quantity: '400 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['sulfate_free', 'paraben_free', 'fragrance_free', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Sin Sulfatos', 'Sin Siliconas', 'Piel Sensible'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario en cuero cabelludo húmedo (400 ml)',
                    ingredients: [
                        'Aqua',
                        'Coco-Glucoside',
                        'Cocamidopropyl Betaine',
                        'Aloe Barbadensis Leaf Juice',
                        'Glycerin',
                        'Panthenol',
                        'Sodium PCA',
                        'Allantoin',
                        'Tocopherol',
                        'Citric Acid',
                    ],
                    activeIngredients: [
                        { name: 'Coco-Glucósido', concentration: 'Surfactante vegetal', purpose: 'Limpieza suave que respeta el cuero cabelludo sin sulfatos' },
                        { name: 'Pantenol (Provitamina B5)', concentration: 'Acondicionador', purpose: 'Fortalece, hidrata y aporta brillo a la fibra capilar' },
                        { name: 'Aloe Vera', concentration: 'Extracto botánico', purpose: 'Calma el cuero cabelludo sensible' },
                    ],
                },
            },
            {
                id: 'verified_026',
                barcode: '7804680016026',
                name: 'Acondicionador Botánico Sin Fragancias Sintéticas',
                brand: 'Botánica Pura',
                brandAliases: ['botanica pura'],
                nameMatchPatterns: ['acondicionador botanico sin fragancias sinteticas', 'botanica pura acondicionador'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'hair-care',
                quantity: '400 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['sulfate_free', 'paraben_free', 'fragrance_free', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Sin Fragancias', 'Sin Siliconas', 'Nutrición Natural'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Aplicar de medios a puntas y enjuagar (400 ml)',
                    ingredients: [
                        'Aqua',
                        'Cetearyl Alcohol',
                        'Cetyl Alcohol',
                        'Glycerin',
                        'Butyrospermum Parkii (Shea) Butter',
                        'Simmondsia Chinensis (Jojoba) Seed Oil',
                        'Panthenol',
                        'Aloe Barbadensis Leaf Juice',
                        'Tocopherol',
                        'Citric Acid',
                    ],
                    activeIngredients: [
                        { name: 'Manteca de Karité y Jojoba', concentration: 'Emolientes botánicos', purpose: 'Desenredan y nutren sin siliconas acumulativas' },
                        { name: 'Pantenol y Aloe Vera', concentration: 'Complejo reparador', purpose: 'Suavidad y protección capilar apta para cuero cabelludo sensible' },
                    ],
                },
            },
            {
                id: 'verified_027',
                barcode: '7804682017027',
                name: 'Pasta Dental Mineral Sin SLS ni Dióxido de Titanio',
                brand: 'Oris Mineral',
                brandAliases: ['oris mineral'],
                nameMatchPatterns: ['pasta dental mineral sin sls', 'oris mineral pasta dental'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'oral-care',
                quantity: '100 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['sulfate_free', 'fragrance_free', 'vegan', 'gluten_free', 'clean_label'],
                score: 5,
                tags: ['Sin SLS', 'Sin Dióxido de Titanio', 'Con Flúor y Xilitol'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Cepillado 2 veces al día (100 ml)',
                    ingredients: [
                        'Aqua',
                        'Hydrated Silica',
                        'Glycerin',
                        'Xylitol',
                        'Hydroxyapatite',
                        'Sodium Fluoride',
                        'Aloe Barbadensis Leaf Juice',
                        'Xanthan Gum',
                        'Coco-Glucoside',
                    ],
                    activeIngredients: [
                        { name: 'Fluoruro de Sodio', concentration: '1450 ppm Flúor', purpose: 'Prevención comprobada de caries y remineralización del esmalte' },
                        { name: 'Xilitol e Hidroxiapatita', concentration: 'Soporte mineral', purpose: 'Protección anticaries y menor sensibilidad dental sin SLS' },
                    ],
                },
            },
            {
                id: 'verified_028',
                barcode: '7804684018028',
                name: 'Desodorante Mineral Sin Aluminio ni Fragancia',
                brand: 'Piel Libre',
                brandAliases: ['piel libre'],
                nameMatchPatterns: ['desodorante mineral sin aluminio ni fragancia', 'piel libre desodorante'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'deodorant',
                quantity: '75 g',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['aluminum_free', 'fragrance_free', 'paraben_free', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Sin Aluminio', 'Sin Fragancia', 'Piel Sensible'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario tópico (75 g)',
                    ingredients: [
                        'Caprylic/Capric Triglyceride',
                        'Tapioca Starch',
                        'Magnesium Hydroxide',
                        'Butyrospermum Parkii (Shea) Butter',
                        'Simmondsia Chinensis (Jojoba) Seed Oil',
                        'Squalane',
                        'Allantoin',
                        'Tocopherol',
                    ],
                    activeIngredients: [
                        { name: 'Hidróxido de Magnesio', concentration: 'Mineral suave', purpose: 'Neutraliza el mal olor sin sales de aluminio ni bicarbonato irritante' },
                        { name: 'Manteca de Karité y Tapioca', concentration: 'Emoliente absorbente', purpose: 'Mantiene axilas suaves, secas y libres de fragancias sintéticas' },
                    ],
                },
            },
            {
                id: 'verified_029',
                barcode: '7804686019029',
                name: 'Gel de Ducha Suave Sin Sulfatos ni Fragancia',
                brand: 'DermaBarrera',
                brandAliases: ['dermabarrera'],
                nameMatchPatterns: ['gel de ducha suave sin sulfatos ni fragancia', 'dermabarrera gel de ducha'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'body-wash',
                quantity: '400 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'sulfate_free', 'fragrance_free', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Sin Sulfatos', 'Sin Fragancia', 'Piel Atópica'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Uso diario corporal en ducha (400 ml)',
                    ingredients: [
                        'Aqua',
                        'Coco-Glucoside',
                        'Glycerin',
                        'Cocamidopropyl Betaine',
                        'Panthenol',
                        'Niacinamide',
                        'Allantoin',
                        'Aloe Barbadensis Leaf Juice',
                        'Citric Acid',
                    ],
                    activeIngredients: [
                        { name: 'Coco-Glucósido y Glicerina', concentration: 'Base syndet pH 5.5', purpose: 'Limpia suavemente preservando el manto hidrolipídico' },
                        { name: 'Niacinamida y Pantenol', concentration: 'Complejo calmante', purpose: 'Reduce tirantez y protege pieles secas o reactivas' },
                    ],
                },
            },
            {
                id: 'verified_030',
                barcode: '7804686020030',
                name: 'Crema Hidratante Reparadora con Ceramidas y Niacinamida',
                brand: 'DermaBarrera',
                brandAliases: ['dermabarrera'],
                nameMatchPatterns: ['crema hidratante reparadora con ceramidas y niacinamida', 'dermabarrera crema ceramidas'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'skincare-face',
                quantity: '200 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'non_comedogenic', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Ceramidas + B3', 'Sin Fragancia', 'Barrera Cutánea'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: 'Aplicar rostro y cuello AM/PM (200 ml)',
                    ingredients: [
                        'Aqua',
                        'Glycerin',
                        'Cetearyl Alcohol',
                        'Squalane',
                        'Niacinamide',
                        'Ceramide NP',
                        'Ceramide AP',
                        'Ceramide EOP',
                        'Panthenol',
                        'Sodium Hyaluronate',
                        'Centella Asiatica Extract',
                        'Tocopherol',
                    ],
                    activeIngredients: [
                        { name: 'Ceramidas (NP, AP, EOP)', concentration: 'Complejo barrera', purpose: 'Reparan y fortalecen la barrera lipídica de piel sensible' },
                        { name: 'Niacinamida (Vitamina B3)', concentration: '4%', purpose: 'Calma rojeces, equilibra sebo y mejora la tolerancia cutánea' },
                        { name: 'Escualano y Centella Asiática', concentration: 'Soporte calmante', purpose: 'Hidratación profunda no comedogénica sin fragancia' },
                    ],
                },
            },
            {
                id: 'verified_031',
                barcode: '7804686021031',
                name: 'Sérum de Ácido Hialurónico y Pantenol',
                brand: 'DermaBarrera',
                brandAliases: ['dermabarrera'],
                nameMatchPatterns: ['serum de acido hialuronico y pantenol', 'dermabarrera serum hialuronico'],
                strictMatch: true,
                category: 'higiene',
                subCategory: 'skincare-face',
                quantity: '30 ml',
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['dermatologist_tested', 'fragrance_free', 'non_comedogenic', 'vegan', 'clean_label'],
                score: 5,
                tags: ['Ácido Hialurónico', 'Pantenol B5', 'Sin Fragancia'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '3 a 4 gotas sobre piel húmeda AM/PM (30 ml)',
                    ingredients: [
                        'Aqua',
                        'Glycerin',
                        'Propanediol',
                        'Sodium Hyaluronate',
                        'Hyaluronic Acid',
                        'Panthenol',
                        'Niacinamide',
                        'Madecassoside',
                        'Allantoin',
                        'Sodium PCA',
                    ],
                    activeIngredients: [
                        { name: 'Ácido Hialurónico Multi-peso', concentration: '2%', purpose: 'Hidratación multicapa que rellena líneas de deshidratación' },
                        { name: 'Pantenol (Vitamina B5)', concentration: '5%', purpose: 'Repara, calma y refuerza la barrera dérmica' },
                    ],
                },
            },
            {
                id: 'verified_032',
                barcode: '7804690022032',
                name: 'Creatina Monohidrato 100% Pura Micronizada',
                brand: 'Winkler Nutrition',
                brandAliases: ['winkler nutrition', 'winkler'],
                nameMatchPatterns: ['creatina monohidrato 100 pura micronizada', 'winkler creatina monohidrato'],
                strictMatch: true,
                category: 'suplemento',
                subCategory: 'creatine',
                quantity: '300 g',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['lab_tested', 'vegan', 'gluten_free', 'clean_label'],
                score: 5,
                tags: ['100% Pura', 'Sin Aditivos', 'Micronizada'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 scoop (5 g)',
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
                    ingredients: [
                        'Creatina monohidrato 100% pura micronizada',
                    ],
                    activeIngredients: [
                        { name: 'Creatina Monohidrato Micronizada', concentration: '5 g por porción', purpose: 'Aumenta fuerza, potencia muscular y recuperación ATP con máximo respaldo científico' },
                    ],
                },
            },
            {
                id: 'verified_033',
                barcode: '7804692023033',
                name: 'Proteína Vegetal Aislada de Arveja Sin Edulcorantes Artificiales',
                brand: 'Nativa Plant',
                brandAliases: ['nativa plant'],
                nameMatchPatterns: ['proteina vegetal aislada de arveja', 'nativa plant proteina'],
                strictMatch: true,
                category: 'suplemento',
                subCategory: 'protein',
                quantity: '900 g',
                nutriScore: 'a',
                novaGroup: 2,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['vegan', 'gluten_free', 'no_added_sugar', 'lab_tested', 'clean_label'],
                score: 5,
                tags: ['Vegana', 'Sin Lactosa', 'Sin Edulcorantes Artificiales'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '1 scoop (30 g)',
                    nutritionalInfo: {
                        calories: 373,
                        proteins: 80.0,
                        carbs: 5.5,
                        fats: 3.3,
                        saturatedFat: 0.7,
                        sugar: 0.8,
                        fiber: 4.0,
                        sodium: 0.18,
                        sodiumMg: 180,
                        salt: 0.45,
                    },
                    ingredients: [
                        'Aislado de proteína de arveja (Pea Protein)',
                        'Proteína de arroz integral',
                        'Cacao puro orgánico',
                        'Stevia (Glucósidos de esteviol)',
                        'Goma xantana',
                    ],
                    activeIngredients: [
                        { name: 'Aislado de Proteína de Arveja y Arroz', concentration: '24 g proteína por porción', purpose: 'Perfil completo de aminoácidos vegetales, libre de lactosa y sucralosa' },
                    ],
                },
            },
            {
                id: 'verified_034',
                barcode: '7804694024034',
                name: 'Magnesio Bisglicinato Puro',
                brand: 'Pura Salud Lab',
                brandAliases: ['pura salud lab'],
                nameMatchPatterns: ['magnesio bisglicinato puro', 'pura salud magnesio bisglicinato'],
                strictMatch: true,
                category: 'suplemento',
                subCategory: 'vitamin',
                quantity: '90 cápsulas',
                nutriScore: 'a',
                novaGroup: 1,
                image_url: null,
                source: 'SaludAppble Verified',
                badges: ['lab_tested', 'vegan', 'gluten_free', 'clean_label'],
                score: 5,
                tags: ['Alta Absorción', 'Quelado Puro', 'Sin Rellenos'],
                allergens: [],
                additives: [],
                details: {
                    servingSize: '2 cápsulas (300 mg magnesio elemental)',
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
                    ingredients: [
                        'Bisglicinato de magnesio',
                        'Cápsula vegetal (celulosa)',
                    ],
                    activeIngredients: [
                        { name: 'Bisglicinato de Magnesio', concentration: '300 mg magnesio elemental', purpose: 'Alta biodisponibilidad y tolerancia digestiva para función muscular, nerviosa y descanso' },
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

            // 1. Exact brand token match (safe even for short brands like "Hu")
            // Skipped for `strictMatch` everyday items so parent brands (e.g. Colun, Quillayes)
            // never accidentally verify unrelated sugary or additive-heavy SKUs.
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

            // 2. Explicit safe name patterns (e.g., "hu kitchen", "native deodorant", "cerave", "rxbar")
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
     * Gets recommended verified alternatives for a specific category/subcategory.
     * @param {string} category
     * @param {string} subCategory
     * @returns {Array}
     */
    getAlternatives(category, subCategory) {
        const subNorm = normalizeText(subCategory);
        const SIBLING_MAP = {
            soda: ['beverage', 'water'],
            beverage: ['water', 'soda'],
            water: ['beverage', 'soda'],
            alcohol: ['soda', 'beverage', 'water'],
            grains: ['cereal', 'snack-salty'],
            cereal: ['grains', 'snack-sweet'],
            'snack-sweet': ['cereal', 'snack-salty'],
            'snack-salty': ['snack-sweet'],
            'skincare-general': ['skincare-face', 'body-wash'],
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

        if (subNorm) {
            addItems(this.verifiedDatabase.filter((p) => normalizeText(p.subCategory) === subNorm));
            if (collected.length < 3 && SIBLING_MAP[subNorm]) {
                for (const sibling of SIBLING_MAP[subNorm]) {
                    addItems(this.verifiedDatabase.filter((p) => normalizeText(p.subCategory) === sibling));
                }
            }
        }

        if (collected.length === 0 && category) {
            const catNorm = normalizeText(category);
            addItems(this.verifiedDatabase.filter((p) => normalizeText(p.category) === catNorm));
            if (collected.length === 0) {
                const fallbackCategory =
                    catNorm === 'bebida' ? 'alimento' : catNorm === 'cosmetico' ? 'higiene' : catNorm;
                addItems(this.verifiedDatabase.filter((p) => normalizeText(p.category) === fallbackCategory));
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
