/**
 * IngredientKnowledgeBase - Curated Spanish scientific & safety reference
 * covering food additives, sweeteners, oils, allergens, cosmetic actives,
 * preservatives, surfactants, UV filters, fragrance allergens, and supplements.
 */

export const IngredientKnowledgeBase = {
    // =========================================================================
    // SUPLEMENTOS Y MICRONUTRIENTES
    // =========================================================================
    'creatina': {
        name: 'Creatina Monohidratada',
        category: 'Suplemento Deportivo',
        safety: 'good',
        aliases: ['creatine', 'creatine monohydrate', 'creatina monohidrato', 'monohidrato de creatina'],
        description: 'Compuesto orgánico nitrogenado que facilita el reciclaje rápido de ATP, la principal fuente energética muscular. Es el suplemento deportivo con mayor respaldo científico en seguridad y eficacia.',
        dosage: 'Mantenimiento: 3 a 5 g diarios de forma continua (la fase de carga de 20 g/día por 5-7 días es opcional).',
        benefits: ['Aumenta la fuerza y potencia muscular', 'Mejora la recuperación entre series', 'Posible apoyo cognitivo en fatiga'],
        risks: 'Puede provocar ligera retención de agua intracelular o molestia digestiva si se consume sin suficiente agua. Segura en adultos sanos; consultar si existe enfermedad renal previa.',
        sources: 'Carne roja, pescado (en cantidades bajas) y suplementos en polvo o cápsulas.',
    },
    'proteina': {
        name: 'Proteína de Suero (Whey)',
        category: 'Suplemento Nutricional',
        safety: 'good',
        aliases: ['whey', 'whey protein', 'whey protein isolate', 'whey protein concentrate', 'proteina de suero', 'aislado de proteina', 'suero de leche'],
        description: 'Proteína láctea de alto valor biológico y rápida digestión, rica en aminoácidos esenciales y leucina para estimular la síntesis proteica muscular.',
        dosage: '20 a 30 g por toma según requerimiento diario total (aprox. 1,4-2,0 g/kg en personas activas).',
        benefits: ['Favorece la síntesis y preservación muscular', 'Aporta saciedad con bajo aporte calórico', 'Rápida absorción post-entrenamiento'],
        risks: 'Puede causar hinchazón o malestar en intolerantes a la lactosa (el aislado contiene mucha menos lactosa que el concentrado) y no es apta para alérgicos a la proteína de leche.',
        sources: 'Leche de vaca, concentrados y aislados proteicos.',
    },
    'cafeina': {
        name: 'Cafeína',
        category: 'Estimulante',
        safety: 'neutral',
        aliases: ['caffeine', 'cafeina anhidra', 'caffeine anhydrous', 'guarana'],
        description: 'Alcaloide del grupo de las xantinas que bloquea receptores de adenosina en el sistema nervioso central, disminuyendo la percepción de fatiga y aumentando el estado de alerta.',
        dosage: '3 a 6 mg/kg en deporte. Límite general en adultos sanos: 400 mg/día (máx. 200 mg/día en embarazo).',
        benefits: ['Mejora concentración y tiempo de reacción', 'Incrementa el rendimiento aeróbico y anaeróbico', 'Reduce la fatiga percibida'],
        risks: 'Insomnio, nerviosismo, palpitaciones, aumento transitorio de la presión arterial y malestar gástrico en personas sensibles.',
        sources: 'Café, té, yerba mate, guaraná, bebidas energéticas y pre-entrenos.',
    },
    'vitamina c': {
        name: 'Vitamina C (Ácido Ascórbico)',
        category: 'Vitamina / Antioxidante',
        safety: 'good',
        aliases: ['ascorbic acid', 'acido ascorbico', 'e300', 'sodium ascorbyl phosphate', 'ascorbyl glucoside', 'vitamin c'],
        description: 'Vitamina hidrosoluble esencial con potente acción antioxidante. Indispensable para la síntesis de colágeno, función inmune y absorción de hierro no hemo. En cosmética ilumina y protege frente al fotoenvejecimiento.',
        dosage: 'Oral: 75-90 mg/día (CDR), hasta 500-1000 mg en suplementación. Tópico: 5% a 20% en sérums.',
        benefits: ['Antioxidante celular y cutáneo', 'Estimula la síntesis de colágeno', 'Mejora la absorción de hierro'],
        risks: 'Dosis orales mayores a 2 g/día pueden causar diarrea o favorecer cálculos de oxalato en propensos. En piel sensible el ácido ascórbico puro puede picar levemente.',
        sources: 'Cítricos, kiwi, pimentón, frutillas, suplementos y sérums antioxidantes.',
    },
    'vitamina d': {
        name: 'Vitamina D (Colecalciferol / D3)',
        category: 'Vitamina Liposoluble',
        safety: 'good',
        aliases: ['vitamin d', 'vitamin d3', 'cholecalciferol', 'colecalciferol', 'ergocalciferol', 'vitamina d3'],
        description: 'Prohormona liposoluble fundamental para la absorción intestinal de calcio, mineralización ósea, función muscular y modulación del sistema inmune.',
        dosage: '600 a 2000 UI/día según niveles séricos de 25(OH)D y exposición solar.',
        benefits: ['Fortalece huesos y dientes', 'Apoya la función inmunológica', 'Contribuye a la función muscular'],
        risks: 'Su exceso sostenido (>4000 UI/día sin control médico) puede provocar hipercalcemia por ser liposoluble.',
        sources: 'Exposición solar, pescados grasos, yema de huevo, alimentos fortificados y suplementos.',
    },
    'magnesio': {
        name: 'Magnesio (Citrato / Bisglicinato / Óxido)',
        category: 'Mineral Esencial',
        safety: 'good',
        aliases: ['magnesium', 'magnesium citrate', 'citrato de magnesio', 'magnesium bisglycinate', 'bisglicinato de magnesio', 'magnesium oxide', 'magnesium sulfate', 'cloruro de magnesio'],
        description: 'Mineral cofactor en más de 300 reacciones enzimáticas relacionadas con la producción de energía, contracción muscular, salud neuromuscular y descanso.',
        dosage: '310 a 420 mg/día de magnesio elemental en adultos (preferir citrato o bisglicinato por mayor absorción).',
        benefits: ['Apoya la función muscular y nerviosa', 'Contribuye al metabolismo energético', 'Puede favorecer la calidad del descanso'],
        risks: 'El óxido o dosis altas de citrato pueden tener efecto laxante. Precaución en insuficiencia renal.',
        sources: 'Frutos secos, semillas, legumbres, cacao, verduras de hoja verde y suplementos.',
    },
    'omega 3': {
        name: 'Ácidos Grasos Omega-3 (EPA y DHA)',
        category: 'Ácido Graso Esencial',
        safety: 'good',
        aliases: ['omega-3', 'epa', 'dha', 'fish oil', 'aceite de pescado', 'aceite de krill', 'acido alfa linolenico'],
        description: 'Ácidos grasos poliinsaturados esenciales con acción antiinflamatoria y papel estructural clave en el cerebro, retina y sistema cardiovascular.',
        dosage: '250 a 1000 mg diarios combinados de EPA + DHA en población general.',
        benefits: ['Contribuye a reducir triglicéridos', 'Apoya la salud cardiovascular y cerebral', 'Efecto antiinflamatorio'],
        risks: 'Dosis elevadas (>3 g/día) pueden aumentar riesgo de sangrado si se combinan con anticoagulantes; verificar pureza libre de metales pesados.',
        sources: 'Salmón, sardinas, jurel, semillas de chía/linaza (ALA) y cápsulas de aceite de pescado o microalgas.',
    },
    'colageno': {
        name: 'Colágeno Hidrolizado (Péptidos)',
        category: 'Suplemento Proteico',
        safety: 'good',
        aliases: ['collagen', 'hydrolyzed collagen', 'colageno hidrolizado', 'peptidos de colageno', 'collagen peptides'],
        description: 'Proteína estructural de origen animal fragmentada en péptidos pequeños para facilitar su digestión. Aporta glicina, prolina e hidroxiprolina. No es apto para veganos.',
        dosage: '5 a 15 g diarios, idealmente acompañado de vitamina C.',
        benefits: ['Puede mejorar elasticidad e hidratación de la piel', 'Apoyo complementario en salud articular y tendinosa'],
        risks: 'No es una proteína completa para hipertrofia muscular (carece de triptófano). Origen bovino, porcino o marino (verificar alergia a pescado).',
        sources: 'Caldo de huesos, piel/cartílago animal y suplementos en polvo.',
    },
    'bcaa': {
        name: 'BCAAs (Leucina, Isoleucina y Valina)',
        category: 'Aminoácidos Deportivos',
        safety: 'good',
        aliases: ['branched chain amino acids', 'leucina', 'leucine', 'isoleucina', 'valina', 'aminoacidos ramificados'],
        description: 'Tres aminoácidos esenciales de cadena ramificada que participan directamente en la señalización de síntesis proteica muscular.',
        dosage: '5 a 10 g alrededor del entrenamiento (si ya consumes suficiente proteína completa diaria, su beneficio adicional es limitado).',
        benefits: ['Estimulan la vía mTOR de síntesis muscular', 'Útiles en entrenamientos prolongados en ayunas'],
        risks: 'Seguros en dosis habituales; suelen incluir saborizantes y edulcorantes artificiales en fórmulas comerciales.',
        sources: 'Proteína de suero, carne, huevos, lácteos, soja y polvos intra-entreno.',
    },
    'beta alanina': {
        name: 'Beta-Alanina',
        category: 'Suplemento Ergogénico',
        safety: 'good',
        aliases: ['beta-alanine', 'beta alanine'],
        description: 'Aminoácido no esencial precursor de la carnosina muscular, que actúa como amortiguador del pH retrasando la fatiga en esfuerzos intensos de 1 a 4 minutos.',
        dosage: '3,2 a 6,4 g diarios divididos en tomas durante al menos 4 semanas.',
        benefits: ['Aumenta la resistencia en esfuerzos de alta intensidad', 'Retrasa la acidosis muscular'],
        risks: 'Causa parestesia (hormigueo temporal e inofensivo en cara o manos) en dosis únicas altas.',
        sources: 'Pre-entrenos y suplementos individuales.',
    },
    'probioticos': {
        name: 'Probióticos (Lactobacillus / Bifidobacterium)',
        category: 'Microbiota / Salud Digestiva',
        safety: 'good',
        aliases: ['probiotics', 'lactobacillus', 'bifidobacterium', 'lactobacillus acidophilus', 'cultivos lacticos', 'fermentos lacticos'],
        description: 'Microorganismos vivos que, administrados en cantidades adecuadas, contribuyen al equilibrio de la microbiota intestinal y la barrera inmune.',
        dosage: '1 a 20 mil millones de UFC/día según cepa y objetivo clínico.',
        benefits: ['Apoyan el equilibrio intestinal', 'Reducen riesgo de diarrea asociada a antibióticos', 'Mejoran tolerancia digestiva'],
        risks: 'Pueden causar gases leves los primeros días. En personas inmunocomprometidas consultar previamente con un médico.',
        sources: 'Yogur, kéfir, chucrut, kombucha y cápsulas probióticas.',
    },
    'zinc': {
        name: 'Zinc (Gluconato / Picolinato / Citrato)',
        category: 'Mineral Esencial',
        safety: 'good',
        aliases: ['zinc gluconate', 'zinc picolinate', 'zinc citrate', 'sulfato de zinc', 'gluconato de zinc'],
        description: 'Oligoelemento clave para la respuesta inmune, cicatrización, síntesis hormonal y control de sebo cutáneo.',
        dosage: '8 a 11 mg/día (CDR). Suplementación habitual: 15-30 mg/día con comida.',
        benefits: ['Refuerza defensas inmunológicas', 'Favorece la cicatrización y salud dérmica', 'Cofactor metabólico esencial'],
        risks: 'Tomado en ayunas puede causar náuseas. Dosis crónicas >40 mg/día pueden interferir con la absorción de cobre.',
        sources: 'Ostras, carnes, semillas de zapallo, legumbres y suplementos.',
    },
    'hierro': {
        name: 'Hierro (Sulfato / Bisglicinato Ferroso)',
        category: 'Mineral Esencial',
        safety: 'good',
        aliases: ['iron', 'ferrous sulfate', 'sulfato ferroso', 'bisglicinato de hierro', 'fumarato ferroso'],
        description: 'Mineral indispensable para formar hemoglobina y transportar oxígeno en la sangre. Fundamental para prevenir la anemia ferropénica.',
        dosage: '8 mg/día en hombres adultos; 18 mg/día en mujeres en edad fértil; 27 mg/día en embarazo (según indicación).',
        benefits: ['Previene fatiga por anemia ferropénica', 'Esencial para oxigenación celular'],
        risks: 'No suplementar sin déficit confirmado; el exceso se acumula y puede causar estreñimiento o malestar gástrico.',
        sources: 'Carnes rojas, hígado, legumbres, espinaca y suplementos.',
    },
    'taurina': {
        name: 'Taurina',
        category: 'Aminoácido Sulfónico',
        safety: 'neutral',
        aliases: ['taurine', 'l-taurine'],
        description: 'Compuesto orgánico presente naturalmente en músculos, corazón y cerebro que participa en el equilibrio electrolítico y función celular. Muy común en bebidas energéticas.',
        dosage: '500 a 2000 mg/día en suplementación.',
        benefits: ['Apoya la hidratación celular y función cardiovascular', 'Puede atenuar el estrés oxidativo'],
        risks: 'La taurina aislada es generalmente bien tolerada; el principal riesgo en bebidas energéticas proviene de su combinación con altas dosis de cafeína y azúcar.',
        sources: 'Carnes, pescados, bebidas energéticas y pre-entrenos.',
    },

    // =========================================================================
    // ALIMENTOS: AZÚCARES, EDULCORANTES, GRASAS, ADITIVOS Y ALÉRGENOS
    // =========================================================================
    'azucar': {
        name: 'Azúcar Añadido (Sacarosa)',
        category: 'Endulzante Calórico',
        safety: 'bad',
        aliases: ['sugar', 'sacarosa', 'sucrose', 'azucar refinada', 'azucar de cana', 'cane sugar', 'dextrosa', 'glucosa', 'jarabe de glucosa', 'glucose syrup'],
        description: 'Disacárido compuesto por glucosa y fructosa que aporta energía rápida sin micronutrientes. Su consumo frecuente eleva rápidamente la glucemia y favorece el exceso calórico.',
        dosage: 'La OMS recomienda mantener azúcares libres por debajo del 10% de calorías diarias (idealmente <25 g/día).',
        benefits: ['Fuente de energía inmediata en deporte de muy larga duración'],
        risks: 'Aumenta riesgo de caries, resistencia a la insulina, diabetes tipo 2, hígado graso y sobrepeso.',
        sources: 'Bebidas azucaradas, galletas, cereales refinados, golosinas y salsas comerciales.',
    },
    'jarabe de maiz alta fructosa': {
        name: 'Jarabe de Maíz de Alta Fructosa (JMAF)',
        category: 'Edulcorante Ultraprocesado',
        safety: 'bad',
        aliases: ['jmaf', 'hfcs', 'high fructose corn syrup', 'jarabe de maiz', 'corn syrup', 'jarabe de glucosa y fructosa', 'fructose-glucose syrup'],
        description: 'Edulcorante líquido industrial obtenido al transformar almidón de maíz en una mezcla concentrada de fructosa y glucosa. Muy utilizado por su bajo costo y alto poder endulzante.',
        dosage: 'Minimizar o evitar en el consumo habitual.',
        benefits: ['Aporta dulzor económico y prolonga humedad en ultraprocesados'],
        risks: 'El exceso de fructosa libre sobrecarga el metabolismo hepático, favoreciendo triglicéridos elevados, hígado graso y resistencia a la insulina.',
        sources: 'Gaseosas, jugos industriales, bollería, ketchup y snacks dulces.',
    },
    'maltodextrina': {
        name: 'Maltodextrina',
        category: 'Carbohidrato Refinado / Aditivo',
        safety: 'bad',
        aliases: ['maltodextrin'],
        description: 'Polisacárido refinado derivado del almidón de maíz, arroz o trigo. Aunque no sabe muy dulce, posee un índice glucémico incluso superior al del azúcar de mesa.',
        dosage: 'Evitar en personas con resistencia a la insulina o diabetes; solo útil en geles deportivos de resistencia.',
        benefits: ['Texturizante económico y recarga rápida de glucógeno en maratones'],
        risks: 'Provoca picos bruscos de glucosa e insulina; en exceso puede alterar el equilibrio de la microbiota intestinal.',
        sources: 'Snacks salados, caldos en polvo, salsas, suplementos ganadores de peso y edulcorantes de mesa.',
    },
    'aspartamo': {
        name: 'Aspartamo (E951)',
        category: 'Edulcorante Artificial',
        safety: 'bad',
        aliases: ['aspartame', 'e951', 'e-951'],
        description: 'Edulcorante sintético ~200 veces más dulce que el azúcar, compuesto por fenilalanina y ácido aspártico. Clasificado por la IARC (OMS) como "posiblemente cancerígeno" (Grupo 2B) manteniendo su IDA vigente.',
        dosage: 'IDA establecida en 40 mg/kg/día; se aconseja moderación y no depender de bebidas dietéticas a diario.',
        benefits: ['Endulza sin aportar calorías ni elevar directamente la glucemia'],
        risks: 'Estrictamente contraindicado en fenilcetonuria (PKU). Debate científico sobre impacto en microbiota y apetito.',
        sources: 'Refrescos light/zero, chicles sin azúcar, gelatinas y postres dietéticos.',
    },
    'sucralosa': {
        name: 'Sucralosa (E955)',
        category: 'Edulcorante Artificial',
        safety: 'neutral',
        aliases: ['sucralose', 'e955', 'e-955'],
        description: 'Edulcorante no calórico obtenido por cloración selectiva de la sacarosa (~600 veces más dulce). Muy estable en frío y ampliamente utilizado en Chile tras la Ley de Etiquetado.',
        dosage: 'IDA: 5-15 mg/kg/día. Consumir con moderación y evitar someterla a temperaturas muy altas de horneado.',
        benefits: ['Sin calorías y sin impacto directo en la glucosa en sangre', 'No produce caries'],
        risks: 'Estudios recientes sugieren posibles cambios en la microbiota intestinal con consumo diario elevado; al hornearse a >120 °C puede degradarse.',
        sources: 'Bebidas zero, yogures sin azúcar, proteínas en polvo y endulzantes líquidos.',
    },
    'acesulfamo k': {
        name: 'Acesulfamo de Potasio (E950)',
        category: 'Edulcorante Artificial',
        safety: 'bad',
        aliases: ['acesulfame k', 'acesulfame potassium', 'acesulfamo', 'acesulfamo potasico', 'e950', 'e-950'],
        description: 'Edulcorante sintético no calórico (~200 veces más dulce que el azúcar) que suele combinarse con sucralosa o aspartamo para enmascarar su regusto amargo.',
        dosage: 'IDA: 9-15 mg/kg/día. Preferir alternativas menos procesadas cuando sea posible.',
        benefits: ['No aporta calorías y resiste calor'],
        risks: 'Controversia sobre alteraciones en la microbiota intestinal y respuesta metabólica ante consumo frecuente.',
        sources: 'Gaseosas sin azúcar, bebidas deportivas, chicles y lácteos light.',
    },
    'stevia': {
        name: 'Stevia (Glucósidos de Esteviol / E960)',
        category: 'Edulcorante Natural',
        safety: 'good',
        aliases: ['esteviol', 'glicosidos de esteviol', 'steviol glycosides', 'e960', 'e-960', 'rebaudiosido a', 'stevia rebaudiana'],
        description: 'Endulzante sin calorías extraído de las hojas de Stevia rebaudiana. Es una de las opciones mejor valoradas para reducir azúcar sin picos glucémicos.',
        dosage: 'IDA: 4 mg/kg/día (en equivalentes de esteviol). Revisar etiquetas para confirmar que no esté mezclada con sucralosa o maltodextrina.',
        benefits: ['Origen vegetal sin calorías', 'Apta para diabéticos', 'No favorece caries'],
        risks: 'Muy segura en dosis normales; algunas versiones comerciales se mezclan con otros edulcorantes o dextrosa.',
        sources: 'Gotas endulzantes, bebidas sin azúcar, yogures y chocolates sin azúcar.',
    },
    'eritritol': {
        name: 'Eritritol (E968)',
        category: 'Polialcohol Natural',
        safety: 'good',
        aliases: ['erythritol', 'e968', 'e-968'],
        description: 'Alcohol de azúcar presente naturalmente en pequeñas cantidades en frutas y fermentados. Aporta ~70% del dulzor del azúcar con casi cero calorías e índice glucémico nulo.',
        dosage: 'Consumo moderado (idealmente <20-30 g/día).',
        benefits: ['No eleva glucosa ni insulina', 'Mejor tolerado digestivamente que otros polioles', 'No produce caries'],
        risks: 'En dosis altas puede causar hinchazón. Estudios observacionales recientes analizan su relación con reactividad plaquetaria en personas de alto riesgo cardiovascular; evitar excesos.',
        sources: 'Repostería keto, chocolates sin azúcar, chicles y mezclas con stevia o monk fruit.',
    },
    'xilitol': {
        name: 'Xilitol (E967)',
        category: 'Polialcohol',
        safety: 'good',
        aliases: ['xylitol', 'e967', 'e-967'],
        description: 'Alcohol de azúcar con dulzor similar a la sacarosa y 40% menos calorías. Destaca por inhibir la proliferación de bacterias causantes de caries (Streptococcus mutans).',
        dosage: 'Moderado en alimentos; muy beneficioso en chicles dentales y pastas bucales.',
        benefits: ['Protege activamente contra caries dentales', 'Bajo impacto glucémico'],
        risks: 'Consumo excesivo provoca gases o efecto laxante. Extremadamente tóxico para perros.',
        sources: 'Chicles sin azúcar, pastas dentales, enjuagues bucales y golosinas.',
    },
    'sorbitol': {
        name: 'Sorbitol (E420)',
        category: 'Polialcohol / Humectante',
        safety: 'neutral',
        aliases: ['e420', 'e-420'],
        description: 'Polialcohol usado como endulzante bajo en calorías en alimentos y como humectante suave en pastas dentales y cosméticos.',
        dosage: 'Consumo moderado en alimentos; seguro en uso tópico/dental.',
        benefits: ['No produce caries', 'Retiene humedad en cremas y dentífricos'],
        risks: 'En alimentos puede causar hinchazón, cólicos o diarrea osmótica (especialmente en colon irritable / dieta FODMAP).',
        sources: 'Chicles, caramelos sin azúcar, pastas dentales y cremas hidratantes.',
    },
    'glutamato': {
        name: 'Glutamato Monosódico (GMS / E621)',
        category: 'Potenciador de Sabor',
        safety: 'neutral',
        aliases: ['glutamato monosodico', 'monosodium glutamate', 'msg', 'e621', 'e-621', 'gms'],
        description: 'Sal sódica del ácido glutámico que intensifica el sabor umami. Aprobado como seguro por FDA y EFSA, pero suele ser indicador de alimentos ultraprocesados y aporta sodio adicional.',
        dosage: 'Consumo ocasional dentro de una dieta basada en alimentos frescos.',
        benefits: ['Realza el sabor salado permitiendo en ocasiones usar menos sal'],
        risks: 'Suma sodio a la dieta y puede inducir sobreconsumo por alta palatabilidad; algunas personas sensibles reportan cefalea transitoria.',
        sources: 'Caldos concentrados, sopas instantáneas, snacks salados, embutidos y salsas.',
    },
    'colorante': {
        name: 'Colorantes Artificiales (Azoicos y Sintéticos)',
        category: 'Aditivo Colorante',
        safety: 'bad',
        aliases: ['colorantes artificiales', 'artificial color', 'artificial colors', 'red 40', 'yellow 5', 'yellow 6', 'blue 1', 'azul brillante', 'e110', 'e122', 'e124', 'e127', 'e133', 'amarillo crepusculo', 'amarillo 6'],
        description: 'Pigmentos sintéticos usados exclusivamente con fines estéticos para dar colores intensos. No aportan beneficio nutricional.',
        dosage: 'Preferir alimentos coloreados con extractos naturales (betarraga, cúrcuma, espirulina).',
        benefits: ['Estabilidad de color y atractivo visual'],
        risks: 'Algunos colorantes azoicos (E102, E110, E122, E124, E129) llevan advertencia en la Unión Europea por posible impacto en atención/hiperactividad infantil y sensibilidad alérgica.',
        sources: 'Golosinas, bebidas de fantasía, cereales infantiles y gelatinas.',
    },
    'tartrazina': {
        name: 'Tartrazina (E102 / Amarillo 5)',
        category: 'Colorante Artificial',
        safety: 'bad',
        aliases: ['e102', 'e-102', 'amarillo 5', 'yellow 5', 'fd&c yellow 5', 'ci 19140'],
        description: 'Colorante azoico amarillo sintético muy frecuente en ultraprocesados. No tiene función nutricional y requiere declaración destacada en varios países.',
        dosage: 'Evitar especialmente en niños y personas alérgicas a la aspirina o con asma.',
        benefits: ['Solo función estética (color amarillo brillante)'],
        risks: 'Puede desencadenar urticaria, broncoespasmo en personas sensibles a salicilatos y se ha vinculado con hiperactividad en niños susceptibles.',
        sources: 'Snacks de queso, jugos en polvo, caramelos, refrescos y mostazas industriales.',
    },
    'rojo allura': {
        name: 'Rojo Allura AC (E129 / Rojo 40)',
        category: 'Colorante Artificial',
        safety: 'bad',
        aliases: ['rojo 40', 'red 40', 'allura red', 'e129', 'e-129', 'fd&c red 40', 'ci 16035'],
        description: 'Uno de los colorantes rojos sintéticos más empleados en la industria alimentaria y confitería.',
        dosage: 'Minimizar su consumo habitual, especialmente en población infantil.',
        benefits: ['Aporta color rojo intenso y estable'],
        risks: 'Asociado en la normativa europea a advertencia sobre actividad y atención infantil; sin valor nutricional.',
        sources: 'Bebidas rojas, gomitas, yogures saborizados, cereales y postres.',
    },
    'dioxido de titanio': {
        name: 'Dióxido de Titanio (E171 / CI 77891)',
        category: 'Colorante Blanco / Filtro UV',
        safety: 'neutral',
        aliases: ['titanium dioxide', 'e171', 'e-171', 'ci 77891'],
        description: 'Mineral blanco con evaluación diferente según uso: en cosmética y protectores solares es un excelente filtro UV mineral seguro (no inhalado); en alimentos (E171) fue prohibido en la Unión Europea por precaución genotóxica.',
        dosage: 'Seguro en cremas y protectores solares tópicos (evitar sprays inhalables); evitar como aditivo alimentario E171.',
        benefits: ['Excelente protección UV mineral de amplio espectro en piel', 'Blanqueador opaco'],
        risks: 'Como aditivo alimentario (E171) la EFSA no pudo descartar riesgo genotóxico en nanopartículas ingeridas.',
        sources: 'Protectores solares, maquillaje, chicles, grageas y glaseados.',
    },
    'benzoato de sodio': {
        name: 'Benzoato de Sodio (E211)',
        category: 'Conservante',
        safety: 'bad',
        aliases: ['sodium benzoate', 'e211', 'e-211', 'benzoato sodico'],
        description: 'Conservante antimicrobiano muy usado en bebidas ácidas y salsas para impedir levaduras y hongos.',
        dosage: 'Consumo ocasional; revisar si coexiste con ácido ascórbico (vitamina C) en bebidas expuestas al calor.',
        benefits: ['Extiende la vida útil de bebidas y conservas ácidas'],
        risks: 'En presencia de vitamina C y calor/luz puede formar trazas de benceno; posible irritación en personas sensibles y aporte extra de sodio.',
        sources: 'Gaseosas, jugos envasados, salsas, encurtidos y algunos cosméticos.',
    },
    'sorbato de potasio': {
        name: 'Sorbato de Potasio (E202)',
        category: 'Conservante',
        safety: 'neutral',
        aliases: ['potassium sorbate', 'e202', 'e-202'],
        description: 'Sal potásica del ácido sórbico utilizada ampliamente para inhibir mohos y levaduras en alimentos y cosméticos. Presenta mejor perfil de seguridad que otros conservantes sintéticos.',
        dosage: 'Generalmente bien tolerado dentro de límites regulatorios.',
        benefits: ['Previene contaminación por hongos de forma eficaz y relativamente suave'],
        risks: 'Raras reacciones leves de sensibilidad cutánea o gástrica.',
        sources: 'Quesos, panes envasados, mermeladas, bebidas y cosmética natural.',
    },
    'nitrito de sodio': {
        name: 'Nitritos y Nitratos (E249 - E252)',
        category: 'Conservante Cárnico',
        safety: 'bad',
        aliases: ['sodium nitrite', 'sodium nitrate', 'nitrato de sodio', 'nitrito', 'nitritos', 'e249', 'e250', 'e251', 'e252'],
        description: 'Sales conservantes utilizadas en embutidos y cecinas para evitar la bacteria del botulismo y mantener el color rosado característico.',
        dosage: 'Limitar al mínimo el consumo de carnes procesadas.',
        benefits: ['Prevención microbiológica frente a Clostridium botulinum'],
        risks: 'Pueden formar nitrosaminas (compuestos potencialmente cancerígenos) al cocinarse a altas temperaturas o en el estómago; la OMS clasifica las carnes procesadas en Grupo 1.',
        sources: 'Jamón, salchichas, vienesas, tocino, chorizo y salame.',
    },
    'bha bht': {
        name: 'BHA / BHT / TBHQ (E320, E321, E319)',
        category: 'Antioxidante Sintético',
        safety: 'bad',
        aliases: ['bha', 'bht', 'tbhq', 'e320', 'e321', 'e319', 'butylated hydroxyanisole', 'butylated hydroxytoluene', 'butilhidroxianisol', 'butilhidroxitolueno'],
        description: 'Antioxidantes derivados del petróleo que evitan que las grasas se enrancien en alimentos ultraprocesados y cosméticos.',
        dosage: 'Preferir productos conservados con antioxidantes naturales como tocoferol (vitamina E) o extracto de romero.',
        benefits: ['Prolongan artificialmente la estabilidad de grasas'],
        risks: 'Sospecha de disrupción endocrina y toxicidad en estudios animales a dosis altas; posibles irritantes dérmicos.',
        sources: 'Papas fritas, aceites industriales, cereales, chicles y labiales.',
    },
    'carragenina': {
        name: 'Carragenina (E407)',
        category: 'Espesante / Estabilizante',
        safety: 'neutral',
        aliases: ['carrageenan', 'carragenanos', 'e407', 'e-407'],
        description: 'Polisacárido extraído de algas rojas empleado para espesar y estabilizar bebidas vegetales, lácteos y cecinas.',
        dosage: 'Consumo moderado; vigilar tolerancia si existe intestino irritable.',
        benefits: ['Mejora textura cremosa y evita separación de fases'],
        risks: 'Algunos estudios sugieren irritación intestinal o inflamación leve en personas con enfermedad inflamatoria intestinal o colon irritable.',
        sources: 'Leches vegetales, cremas, helados, postres lácteos y jamón de pavo.',
    },
    'goma xantana': {
        name: 'Goma Xantana (E415)',
        category: 'Espesante / Fibra Soluble',
        safety: 'good',
        aliases: ['xanthan gum', 'e415', 'e-415', 'goma guar', 'guar gum', 'e412'],
        description: 'Polisacárido producido por fermentación natural usado en mínimas cantidades para dar viscosidad y estructura, muy útil en panificación sin gluten y cosméticos.',
        dosage: 'Seguro en las pequeñas cantidades empleadas en alimentos y cremas.',
        benefits: ['Alternativa segura al gluten para dar elasticidad', 'Actúa como fibra soluble'],
        risks: 'En cantidades muy elevadas puede producir gases leves en personas sensibles.',
        sources: 'Salsas, aderezos, pan sin gluten, helados y geles cosméticos.',
    },
    'lecitina de soja': {
        name: 'Lecitina (Soja / Girasol / E322)',
        category: 'Emulsionante',
        safety: 'good',
        aliases: ['soy lecithin', 'sunflower lecithin', 'lecitina', 'lecitina de girasol', 'lecithin', 'e322', 'e-322'],
        description: 'Mezcla natural de fosfolípidos que permite unir agua y grasas de forma estable. Aporta colina y es ampliamente considerada segura.',
        dosage: 'Sin restricciones en población general.',
        benefits: ['Emulsionante natural seguro', 'Fuente menor de fosfolípidos y colina'],
        risks: 'En alergia severa a la soja conviene preferir lecitina de girasol (aunque la mayoría de proteínas alergénicas se eliminan en el refinado).',
        sources: 'Chocolates, proteínas en polvo, bebidas vegetales y panes.',
    },
    'aceite de palma': {
        name: 'Aceite de Palma',
        category: 'Grasa Vegetal Saturada',
        safety: 'bad',
        aliases: ['palm oil', 'aceite de palmiste', 'grasa de palma', 'manteca de palma'],
        description: 'Aceite vegetal rico en grasas saturadas (~50%, principalmente ácido palmítico) ampliamente usado en ultraprocesados por su textura semisólida y bajo costo.',
        dosage: 'Reducir su consumo habitual y priorizar aceite de oliva o palta/aguacate.',
        benefits: ['Alta estabilidad térmica industrial y textura cremosa sin grasas trans'],
        risks: 'Alto contenido de grasas saturadas que pueden elevar colesterol LDL; su refinado a altas temperaturas puede generar contaminantes de proceso (3-MCPD) y conlleva alto impacto ambiental.',
        sources: 'Galletas, cremas untables, bollería, snacks fritos y margarinas.',
    },
    'grasas trans': {
        name: 'Grasas Trans (Aceites Parcialmente Hidrogenados)',
        category: 'Grasa Industrial de Alto Riesgo',
        safety: 'bad',
        aliases: ['trans fat', 'aceite parcialmente hidrogenado', 'partially hydrogenated', 'manteca vegetal hidrogenada', 'grasa hidrogenada'],
        description: 'Grasas vegetales modificadas químicamente mediante hidrogenación parcial. Son el tipo de grasa con mayor evidencia de daño cardiovascular.',
        dosage: 'Evitar completamente (la OMS recomienda su eliminación total de la dieta).',
        benefits: ['Ningún beneficio para la salud'],
        risks: 'Aumentan el colesterol LDL, reducen el HDL protector, promueven inflamación sistémica y elevan significativamente el riesgo de infarto.',
        sources: 'Margarinas industriales antiguas, repostería industrial, frituras rápidas y snacks.',
    },
    'aceite de oliva': {
        name: 'Aceite de Oliva Virgen Extra',
        category: 'Grasa Saludable',
        safety: 'good',
        aliases: ['olive oil', 'olea europaea', 'aceite de oliva extra virgen', 'aceite de aguacate', 'avocado oil'],
        description: 'Grasa monoinsaturada rica en ácido oleico y polifenoles antioxidantes. Pilar de la dieta mediterránea con robusta evidencia cardioprotectora.',
        dosage: '2 a 4 cucharadas diarias en crudo o cocción moderada.',
        benefits: ['Protege la salud cardiovascular', 'Efecto antiinflamatorio por polifenoles', 'Estable frente a la oxidación'],
        risks: 'Alta densidad calórica (9 kcal/g), moderar porciones según objetivo energético.',
        sources: 'Aceitunas prensadas en frío, aderezos y cocina saludable.',
    },
    'acido citrico': {
        name: 'Ácido Cítrico (E330)',
        category: 'Regulador de Acidez / Antioxidante',
        safety: 'good',
        aliases: ['citric acid', 'e330', 'e-330'],
        description: 'Ácido orgánico natural presente en limones y naranjas, utilizado como acidulante, conservante suave y ajustador de pH en alimentos y cosméticos.',
        dosage: 'Completamente seguro en niveles habituales de consumo y uso tópico.',
        benefits: ['Mantiene el pH equilibrado y la frescura', 'Previene la oxidación'],
        risks: 'En bebidas muy ácidas consumidas con frecuencia puede contribuir al desgaste del esmalte dental.',
        sources: 'Frutas cítricas, bebidas, mermeladas, limpiadores faciales y champús.',
    },
    'acido fosforico': {
        name: 'Ácido Fosfórico (E338)',
        category: 'Acidulante Industrial',
        safety: 'bad',
        aliases: ['phosphoric acid', 'e338', 'e-338'],
        description: 'Acidulante inorgánico característico de las bebidas cola que aporta sabor ácido punzante y evita crecimiento microbiano.',
        dosage: 'Limitar el consumo frecuente de bebidas cola.',
        benefits: ['Conservación y perfil de sabor en bebidas gaseosas'],
        risks: 'Erosión del esmalte dental; su exceso crónico aporta fósforo inorgánico que puede desequilibrar el metabolismo del calcio y sobrecargar riñones en pacientes renales.',
        sources: 'Bebidas cola (regulares y sin azúcar) y algunos alimentos procesados.',
    },
    'carmin': {
        name: 'Carmín / Cochinilla (E120)',
        category: 'Colorante Natural de Origen Animal',
        safety: 'neutral',
        aliases: ['carmine', 'cochinilla', 'cochineal', 'acido carminico', 'e120', 'e-120', 'ci 75470'],
        description: 'Colorante rojo intenso obtenido del insecto Dactylopius coccus. No es apto para dietas veganas ni vegetarianas.',
        dosage: 'Seguro para la mayoría, pero evitar en veganos y personas alérgicas.',
        benefits: ['Alternativa natural a colorantes rojos derivados del petróleo'],
        risks: 'Origen animal (no vegano). En casos poco frecuentes puede provocar reacciones alérgicas.',
        sources: 'Yogures de frutilla, golosinas, embutidos, labiales y rubores.',
    },
    'gluten': {
        name: 'Gluten (Trigo, Cebada, Centeno)',
        category: 'Proteína / Alérgeno Mayor',
        safety: 'neutral',
        aliases: ['wheat', 'trigo', 'harina de trigo', 'wheat flour', 'cebada', 'barley', 'centeno', 'rye', 'espelta', 'seitan', 'malta'],
        description: 'Conjunto de proteínas presentes en trigo, cebada y centeno que otorga elasticidad a las masas. Seguro para la mayoría, pero estrictamente tóxico para personas con enfermedad celíaca.',
        dosage: 'Cero tolerancia en enfermedad celíaca; normal en población sana sin sensibilidad.',
        benefits: ['Estructura y textura en panificación'],
        risks: 'Causa daño autoinmune en la mucosa intestinal en celíacos y síntomas digestivos en sensibilidad al gluten no celíaca o alergia al trigo.',
        sources: 'Pan, pastas, galletas, cervezas, salsas espesadas y empanizados.',
    },
    'lactosa': {
        name: 'Lactosa y Derivados Lácteos',
        category: 'Azúcar Lácteo / Alérgeno',
        safety: 'neutral',
        aliases: ['lactose', 'leche', 'milk', 'leche en polvo', 'milk powder', 'nata', 'crema de leche', 'caseina', 'casein', 'mantequilla', 'queso'],
        description: 'Disacárido natural de la leche compuesto por glucosa y galactosa. Requiere la enzima lactasa para digerirse correctamente.',
        dosage: 'Según tolerancia individual; optar por versiones sin lactosa o vegetales si hay intolerancia.',
        benefits: ['Fuente de energía en lácteos que suelen aportar calcio y proteínas'],
        risks: 'Produce gases, distensión, cólicos y diarrea en personas con intolerancia a la lactosa. No apto para veganos ni alérgicos a la proteína de leche.',
        sources: 'Leche, yogur, quesos frescos, helados, chocolates con leche y productos horneados.',
    },
    'soja': {
        name: 'Soja / Soya y Derivados',
        category: 'Legumbre / Alérgeno Común',
        safety: 'good',
        aliases: ['soy', 'soya', 'proteina de soja', 'soy protein', 'salsa de soja', 'tofu'],
        description: 'Legumbre rica en proteína vegetal completa con todos los aminoácidos esenciales e isoflavonas. Es uno de los 8 alérgenos alimentarios principales.',
        dosage: '1 a 3 porciones diarias seguras dentro de una dieta variada.',
        benefits: ['Proteína vegetal completa', 'Rica en fibra y minerales', 'Alternativa excelente en dietas basadas en plantas'],
        risks: 'Alérgeno frecuente. La salsa de soja tradicional aporta cantidades muy elevadas de sodio.',
        sources: 'Bebidas de soja, tofu, tempeh, salsa de soja y proteínas vegetales.',
    },
    'avena': {
        name: 'Avena Integral',
        category: 'Cereal Integral',
        safety: 'good',
        aliases: ['oats', 'avena sativa', 'harina de avena', 'oat flour', 'betaglucanos'],
        description: 'Cereal integral rico en betaglucanos, un tipo de fibra soluble con sólida evidencia en reducción de colesterol LDL y control de la glucemia.',
        dosage: '30 a 80 g diarios según requerimientos energéticos.',
        benefits: ['Reduce el colesterol LDL', 'Alta saciedad y energía sostenida', 'Alimenta la microbiota beneficiosa'],
        risks: 'Naturalmente sin gluten, pero suele contaminarse con trigo en molinos: personas celíacas deben buscar avena certificada libre de gluten.',
        sources: 'Hojuelas de avena, granolas, bebidas vegetales y barras saludables.',
    },
    'cacao': {
        name: 'Cacao Puro',
        category: 'Alimento Funcional / Antioxidante',
        safety: 'good',
        aliases: ['cocoa', 'theobroma cacao', 'pasta de cacao', 'masa de cacao', 'cacao organico', 'manteca de cacao'],
        description: 'Semilla rica en flavanoles antioxidantes, magnesio, hierro y teobromina. Sus beneficios se maximizan en chocolates sobre 70% cacao con poco azúcar.',
        dosage: '10 a 30 g diarios de cacao puro o chocolate amargo (>=70%).',
        benefits: ['Potente acción antioxidante y vasodilatadora', 'Aporta magnesio y fibra', 'Apoya estado de ánimo y foco'],
        risks: 'Contiene teobromina y trazas de cafeína (moderar en la noche). Los chocolates comerciales con bajo cacao suelen ser altos en azúcar.',
        sources: 'Cacao en polvo sin azúcar, nibs de cacao y chocolate negro.',
    },
    'chia': {
        name: 'Semillas de Chía',
        category: 'Semilla / Superalimento',
        safety: 'good',
        aliases: ['chia seeds', 'salvia hispanica', 'semillas de chia'],
        description: 'Semillas ricas en fibra mucilaginosa, ácido alfa-linolénico (Omega-3 vegetal), calcio y antioxidantes.',
        dosage: '1 a 2 cucharadas diarias (15-30 g), preferiblemente hidratadas o molidas.',
        benefits: ['Favorece el tránsito intestinal y la saciedad', 'Aporte vegetal de Omega-3 y calcio', 'Ayuda a moderar picos glucémicos'],
        risks: 'Consumir siempre con suficiente líquido para evitar molestias digestivas.',
        sources: 'Puddings, yogures, panes integrales, batidos y barras.',
    },
    'sodio': {
        name: 'Sodio / Sal (Cloruro de Sodio)',
        category: 'Mineral / Electrolito',
        safety: 'neutral',
        aliases: ['salt', 'sal', 'sal marina', 'sea salt', 'cloruro de sodio', 'sodium chloride'],
        description: 'Electrolito esencial para la transmisión nerviosa y el equilibrio hídrico. En cosmética el cloruro de sodio se usa de forma segura como espesante; en alimentos su exceso eleva la presión arterial.',
        dosage: 'OMS recomienda <2000 mg de sodio al día (equivale a 5 g de sal). En Chile, sólidos >=400 mg/100 g llevan sello ALTO EN SODIO.',
        benefits: ['Indispensable para hidratación y función neuromuscular', 'Espesante benigno en champús'],
        risks: 'El exceso crónico en la dieta aumenta riesgo de hipertensión arterial, retención de líquidos y enfermedad cardiovascular.',
        sources: 'Sal de mesa, embutidos, quesos curados, panes, salsas y snacks.',
    },

    // =========================================================================
    // COSMÉTICA, DERMOCOSMÉTICA E HIGIENE
    // =========================================================================
    'parabeno': {
        name: 'Parabenos (Metilparabeno, Propilparabeno...)',
        category: 'Conservante Cosmético',
        safety: 'bad',
        aliases: ['paraben', 'parabenos', 'methylparaben', 'propylparaben', 'butylparaben', 'ethylparaben', 'metilparabeno', 'propilparabeno', 'butilparabeno'],
        description: 'Familia de conservantes sintéticos muy eficaces contra hongos y bacterias. Los de cadena larga (propil y butilparabeno) son los más cuestionados por su débil actividad estrogénica potencial.',
        dosage: 'Regulados en bajas concentraciones (<0,4% individual). Preferir fórmulas sin parabenos en productos sin enjuague, embarazo y piel sensible.',
        benefits: ['Alta eficacia antimicrobiana y estabilidad'],
        risks: 'Posible actividad como disruptores endocrinos leves en cadena larga y sensibilización en pieles reactivas.',
        sources: 'Cremas, lociones, maquillaje, champús y desodorantes convencionales.',
    },
    'sulfato': {
        name: 'Sulfatos Detergentes (SLS / SLES)',
        category: 'Surfactante Aniónico',
        safety: 'bad',
        aliases: ['sls', 'sles', 'sodium lauryl sulfate', 'sodium laureth sulfate', 'lauril sulfato de sodio', 'laureth sulfato de sodio', 'ammonium lauryl sulfate', 'sulfatos'],
        description: 'Tensioactivos de limpieza intensa que generan espuma abundante y remueven grasa eficazmente. El SLS es notablemente más irritante que el SLES.',
        dosage: 'Solo uso con enjuague rápido; evitar en piel atópica, rosácea, cuero cabelludo sensible o cabello teñido/rizado.',
        benefits: ['Limpieza profunda desengrasante', 'Espuma abundante y bajo costo'],
        risks: 'Pueden alterar la barrera lipídica cutánea, provocar tirantez, sequedad, irritación ocular y pérdida prematura del tinte capilar.',
        sources: 'Champús convencionales, geles de ducha, jabones líquidos y pastas dentales.',
    },
    'cocamidopropil betaina': {
        name: 'Cocamidopropil Betaína',
        category: 'Surfactante Suave',
        safety: 'good',
        aliases: ['cocamidopropyl betaine', 'decyl glucoside', 'coco-glucoside', 'coco glucoside', 'sodium cocoyl isethionate'],
        description: 'Surfactante anfótero derivado del aceite de coco empleado como alternativa mucho más suave que los sulfatos agresivos para limpiar sin resecar.',
        dosage: 'Seguro para limpieza facial, corporal y capilar diaria.',
        benefits: ['Limpieza eficaz respetando la barrera cutánea', 'Reduce el potencial irritante de otros detergentes'],
        risks: 'Muy bien tolerada; alergia de contacto poco frecuente (principalmente por impurezas en grados de baja pureza).',
        sources: 'Limpiadores faciales suaves, champús sin sulfatos y geles para bebés.',
    },
    'fenoxietanol': {
        name: 'Fenoxietanol',
        category: 'Conservante Cosmético',
        safety: 'neutral',
        aliases: ['phenoxyethanol'],
        description: 'Conservante sintético de amplio espectro muy utilizado como reemplazo moderno de los parabenos. Considerado seguro en cosmética hasta el 1% según comités europeos.',
        dosage: 'Permitido hasta 1% en productos cosméticos.',
        benefits: ['Protege cremas y sérums de bacterias sin ser disruptor endocrino'],
        risks: 'Puede causar leve escozor en piel muy reactiva o cerca de los ojos; evitar en productos para el área del pañal en bebés menores de 3 años si supera límites recomendados.',
        sources: 'Cremas hidratantes, protectores solares, sérums y toallitas húmedas.',
    },
    'formaldehido': {
        name: 'Liberadores de Formaldehído',
        category: 'Conservante de Alto Riesgo',
        safety: 'bad',
        aliases: ['formaldehyde', 'dmdm hydantoin', 'imidazolidinyl urea', 'diazolidinyl urea', 'quaternium-15', 'bronopol', 'formol'],
        description: 'Conservantes que liberan pequeñas cantidades continuas de formaldehído para eliminar microbios. El formaldehído es un conocido sensibilizante y carcinógeno por inhalación.',
        dosage: 'Evitar especialmente en tratamientos capilares con calor, piel sensible y embarazo.',
        benefits: ['Conservación económica en fórmulas antiguas'],
        risks: 'Alto potencial de dermatitis alérgica de contacto, irritación ocular/respiratoria y toxicidad por inhalación en alisados.',
        sources: 'Algunos esmaltes, alisados capilares, champús y cremas antiguas.',
    },
    'triclosan': {
        name: 'Triclosán',
        category: 'Antimicrobiano Sintético',
        safety: 'bad',
        aliases: ['triclosan', 'triclocarban'],
        description: 'Agente antibacteriano sintético cada vez más restringido internacionalmente por preocupación ambiental y endocrina.',
        dosage: 'Evitar; el lavado con agua y jabón común es igualmente efectivo.',
        benefits: ['Acción antibacteriana puntual'],
        risks: 'Posible alteración tiroidea/hormonal, contribución a resistencia bacteriana y toxicidad acuática.',
        sources: 'Jabones antibacteriales, desodorantes y pastas dentales antiguas.',
    },
    'ftalatos': {
        name: 'Ftalatos (DEP / DBP / DEHP)',
        category: 'Plastificante / Fijador',
        safety: 'bad',
        aliases: ['phthalate', 'phthalates', 'diethyl phthalate', 'dibutyl phthalate', 'ftalato'],
        description: 'Compuestos químicos utilizados para dar flexibilidad a plásticos y fijar aromas en perfumes y esmaltes. Varios ftalatos están prohibidos en cosmética en la UE.',
        dosage: 'Evitar, en particular durante embarazo y en productos infantiles.',
        benefits: ['Prolongan la duración de fragancias y flexibilidad de esmaltes'],
        risks: 'Evidencia de disrupción endocrina y potencial impacto en desarrollo reproductivo.',
        sources: 'Perfumes con fragancias sintéticas no declaradas, esmaltes de uñas y lacas.',
    },
    'alcohol denat': {
        name: 'Alcohol Desnaturalizado (Alcohol Denat / Etanol)',
        category: 'Solvente / Astringente',
        safety: 'bad',
        aliases: ['denatured alcohol', 'sd alcohol', 'ethanol', 'etanol', 'isopropyl alcohol', 'alcohol isopropilico'],
        description: 'Alcohol de bajo peso molecular que evapora rápidamente dejando sensación ligera y mate. A diferencia de los alcoholes grasos (como cetílico o cetoestearílico), puede resecar la piel si aparece en los primeros lugares del INCI.',
        dosage: 'Evitar en altas concentraciones en piel seca, sensible, atópica o con rosácea.',
        benefits: ['Sensación ligera sin residuo graso', 'Facilita la penetración de ciertos activos'],
        risks: 'Deshidrata el estrato córneo, debilita la barrera cutánea y puede provocar irritación o efecto rebote de grasa.',
        sources: 'Tónicos astringentes, geles antiacné, perfumes y algunos protectores solares fluidos.',
    },
    'alcoholes grasos': {
        name: 'Alcoholes Grasos (Cetílico, Cetoestearílico, Estearílico)',
        category: 'Emoliente / Estabilizante Seguro',
        safety: 'good',
        aliases: ['cetyl alcohol', 'cetearyl alcohol', 'stearyl alcohol', 'behenyl alcohol', 'myristyl alcohol', 'arachidyl alcohol', 'alcohol cetilico', 'alcohol cetoestearilico', 'alcohol estearilico'],
        description: 'Alcoholes de cadena larga derivados generalmente de aceites vegetales (coco o palma). A pesar de llevar la palabra "alcohol", NO resecan ni irritan: suavizan, espesan cremas y protegen la barrera cutánea.',
        dosage: 'Completamente seguros para uso diario, incluso en piel seca, sensible y atópica.',
        benefits: ['Aportan suavidad y emoliencia', 'Previenen la pérdida de agua transepidérmica', 'Estabilizan emulsiones dermatológicas'],
        risks: 'Perfil de seguridad excelente; solo personas con piel extremadamente propensa a poros obstruidos deben observar la fórmula completa.',
        sources: 'Cremas hidratantes dermatológicas (como CeraVe), acondicionadores y limpiadores suaves.',
    },
    'siliconas': {
        name: 'Siliconas (Dimeticona, Ciclopentasiloxano)',
        category: 'Emoliente / Oclusivo',
        safety: 'neutral',
        aliases: ['dimethicone', 'dimeticona', 'silicone', 'cyclopentasiloxane', 'cyclomethicone', 'amodimethicone'],
        description: 'Polímeros sintéticos derivados del sílice que crean una película sedosa y transpirable. La dimeticona es dermatológicamente segura e hipoalergénica; las siliconas cíclicas (D4/D5) están más restringidas por impacto ambiental.',
        dosage: 'Seguras en piel; en cabello fino o rizado conviene retirar periódicamente si generan acumulación.',
        benefits: ['Sellan hidratación sin irritar', 'Suavizan textura y reducen frizz capilar', 'Muy bien toleradas en piel sensible'],
        risks: 'Pueden acumularse en el cabello si no se limpian adecuadamente; las siliconas volátiles (D4/D5) son persistentes en ecosistemas acuáticos.',
        sources: 'Cremas barrera, primers de maquillaje, protectores térmicos y acondicionadores.',
    },
    'petrolato': {
        name: 'Petrolato / Aceite Mineral (Parafina Líquida)',
        category: 'Oclusivo Derivado del Petróleo',
        safety: 'neutral',
        aliases: ['petrolatum', 'paraffinum liquidum', 'mineral oil', 'aceite mineral', 'vaselina', 'parafina', 'paraffin'],
        description: 'Hidrocarburos purificados de grado cosmético que bloquean casi por completo la pérdida de humedad. Son biológicamente inertes e hipoalergénicos, aunque no aportan nutrientes activos y provienen de fuentes fósiles.',
        dosage: 'Útiles para sellar piel muy seca o agrietada; evitar en piel muy grasa/acneica si resulta pesado.',
        benefits: ['Oclusivo más eficaz contra pérdida de agua', 'Casi nulo potencial alergénico'],
        risks: 'Sensación pesada u oclusiva si atrapa suciedad/sebo debajo; origen petroquímico no renovable.',
        sources: 'Bálsamos labiales, ungüentos reparadores, pomadas y cremas corporales.',
    },
    'peg': {
        name: 'Polietilenglicoles (PEG-n)',
        category: 'Emulsionante / Solvente',
        safety: 'neutral',
        aliases: ['peg-', 'peg-100 stearate', 'peg-40', 'peg-7', 'polyethylene glycol', 'polietilenglicol', 'steareth'],
        description: 'Familia de compuestos etoxilados usados como emulsionantes y humectantes. En grado cosmético purificado son seguros, aunque su fabricación requiere control de impurezas (1,4-dioxano).',
        dosage: 'Evitar sobre piel lesionada o abierta; preferir alternativas vegetales si buscas cosmética limpia.',
        benefits: ['Mejoran textura, solubilidad y absorción de activos'],
        risks: 'Pueden incrementar la permeabilidad cutánea y presentar trazas de subproductos si el proceso industrial no es purificado.',
        sources: 'Geles, cremas, aguas micelares y desmaquillantes.',
    },
    'fragancia': {
        name: 'Fragancia / Perfume (Parfum)',
        category: 'Aromatizante Cosmético',
        safety: 'bad',
        aliases: ['fragrance', 'parfum', 'perfume', 'aroma'],
        description: 'Término genérico que puede agrupar decenas de compuestos aromáticos sintéticos o naturales no desglosados en la etiqueta. Es una de las causas más frecuentes de alergia dermatológica.',
        dosage: 'Evitar en piel sensible, atópica, rosácea, contorno de ojos y productos para bebés.',
        benefits: ['Experiencia sensorial agradable'],
        risks: 'Principal detonante de dermatitis alérgica de contacto, enrojecimiento y fotosensibilidad en pieles reactivas.',
        sources: 'Perfumes, lociones, champús, desodorantes y cremas perfumadas.',
    },
    'limoneno': {
        name: 'Limoneno',
        category: 'Alérgeno Aromático Natural',
        safety: 'neutral',
        aliases: ['limonene', 'd-limonene'],
        description: 'Terpeno con aroma cítrico presente en cáscaras de naranja y limón. De declaración obligatoria en cosmética europea cuando supera ciertos umbrales por su potencial sensibilizante al oxidarse.',
        dosage: 'Generalmente bien tolerado en piel normal; evitar en piel muy sensible o atópica.',
        benefits: ['Aroma cítrico fresco y solvente natural'],
        risks: 'Al oxidarse con el aire puede provocar irritación o dermatitis de contacto en pieles sensibles.',
        sources: 'Aceites esenciales cítricos, champús, jabones y perfumes.',
    },
    'linalool': {
        name: 'Linalool',
        category: 'Alérgeno Aromático Natural',
        safety: 'neutral',
        aliases: ['linalol', 'citronellol', 'geraniol', 'eugenol', 'coumarin', 'citral', 'hexyl cinnamal', 'benzyl salicylate', 'benzyl alcohol'],
        description: 'Alcohol terpénico de aroma floral presente en lavanda, bergamota y otros aceites esenciales. Aunque es de origen natural, debe declararse por ser alérgeno potencial en pieles reactivas.',
        dosage: 'Seguro en piel sana; precaución en alergia a fragancias o dermatitis atópica.',
        benefits: ['Aroma floral suave en cosmética natural'],
        risks: 'Sus productos de oxidación pueden generar sensibilización cutánea en personas susceptibles.',
        sources: 'Aceites esenciales, cremas aromáticas, desodorantes y productos capilares.',
    },
    'aluminio': {
        name: 'Sales de Aluminio (Clorhidrato de Aluminio)',
        category: 'Activo Antitranspirante',
        safety: 'neutral',
        aliases: ['aluminum', 'aluminum chlorohydrate', 'aluminum zirconium', 'clorhidrato de aluminio', 'sales de aluminio'],
        description: 'Compuestos empleados en antitranspirantes para formar tapones temporales en las glándulas sudoríparas y reducir la sudoración. La evidencia clínica actual no confirma relación causal con cáncer, aunque muchas personas prefieren opciones sin aluminio.',
        dosage: 'Uso tópico en axilas con piel intacta (no aplicar recién depilado).',
        benefits: ['Control muy eficaz de la transpiración y humedad'],
        risks: 'Puede causar irritación axilar, obstrucción leve y manchas amarillas en la ropa.',
        sources: 'Antitranspirantes en barra, roll-on y aerosol.',
    },
    'acido hialuronico': {
        name: 'Ácido Hialurónico (Hialuronato de Sodio)',
        category: 'Humectante Dermatológico',
        safety: 'good',
        aliases: ['hyaluronic acid', 'sodium hyaluronate', 'hialuronato de sodio', 'hydrolyzed hyaluronic acid'],
        description: 'Polisacárido biocompatible presente naturalmente en nuestra piel capaz de retener hasta 1000 veces su peso en agua. Rellena líneas finas de deshidratación y fortalece la barrera cutánea.',
        dosage: 'Uso diario mañana y noche (0,1% a 2%), idealmente sobre piel ligeramente húmeda y sellado con crema.',
        benefits: ['Hidratación intensa sin aportar grasa', 'Apto para todo tipo de piel, incluida sensible y embarazo', 'Mejora elasticidad y suavidad'],
        risks: 'Extremadamente seguro; rara vez genera reacciones adversas.',
        sources: 'Sérums hidratantes, limpiadores dermatológicos y cremas faciales.',
    },
    'retinol': {
        name: 'Retinol (Vitamina A / Retinoides)',
        category: 'Activo Anti-edad',
        safety: 'good',
        aliases: ['retinal', 'retinaldehyde', 'retinyl palmitate', 'tretinoin', 'tretinoina', 'adapalene', 'adapaleno', 'retinoides'],
        description: 'Derivado de la vitamina A considerado el estándar de oro dermatológico para estimular colágeno, acelerar la renovación celular y tratar acné y manchas.',
        dosage: 'Uso nocturno progresivo (0,1%-0,5%, 2 a 3 noches/semana al iniciar) acompañado siempre de protector solar diurno.',
        benefits: ['Reduce arrugas finas y manchas', 'Mejora firmeza, poros y acné', 'Estimula síntesis de colágeno'],
        risks: 'Irritación, descamación y fotosensibilidad inicial. CONTRAINDICADO durante el embarazo.',
        sources: 'Sérums nocturnos, cremas anti-edad y tratamientos dermatológicos.',
    },
    'niacinamida': {
        name: 'Niacinamida (Vitamina B3)',
        category: 'Activo Multifunción',
        safety: 'good',
        aliases: ['niacinamide', 'nicotinamida', 'vitamina b3', 'vitamin b3'],
        description: 'Forma activa de la vitamina B3 altamente versátil y estable. Fortalece la síntesis de ceramidas, regula el sebo, calma rojeces y unifica el tono.',
        dosage: 'Concentración óptima respaldada: 2% a 5% AM/PM. Concentraciones de 10% o más no son necesariamente mejores y pueden irritar.',
        benefits: ['Refuerza la barrera cutánea', 'Regula producción de sebo y poros', 'Calma inflamación y atenúa manchas'],
        risks: 'Muy bien tolerada incluso en embarazo; dosis tópicas >10% pueden producir enrojecimiento transitorio.',
        sources: 'Sérums, limpiadores, cremas faciales y protectores solares.',
    },
    'pantenol': {
        name: 'Pantenol (Provitamina B5)',
        category: 'Calmante / Reparador',
        safety: 'good',
        aliases: ['panthenol', 'd-panthenol', 'provitamina b5', 'vitamina b5'],
        description: 'Precursor del ácido pantoténico con gran capacidad humectante, calmante y reparadora de la barrera cutánea y la fibra capilar.',
        dosage: 'Uso diario sin restricciones en piel y cabello (1% a 5%).',
        benefits: ['Calma irritaciones y rojeces', 'Acelera la reparación de piel agrietada', 'Aporta brillo y suavidad al cabello'],
        risks: 'Excelente perfil de seguridad; apto para piel sensible, bebés y embarazo.',
        sources: 'Bálsamos reparadores, cremas post-solar, sérums y champús.',
    },
    'glicerina': {
        name: 'Glicerina (Glicerol)',
        category: 'Humectante Clásico',
        safety: 'good',
        aliases: ['glycerin', 'glycerol', 'glicerol', 'glicerina vegetal'],
        description: 'Uno de los humectantes más eficaces, seguros y estudiados en dermatología. Atrae agua hacia la capa superficial de la piel y mantiene su flexibilidad.',
        dosage: 'Uso diario en cualquier tipo de piel (típico 2% a 10% en fórmulas).',
        benefits: ['Hidratación duradera no comedogénica', 'Protege y suaviza la barrera cutánea', 'Hipoalergénica y biocompatible'],
        risks: 'Prácticamente nulos en fórmulas cosméticas balanceadas.',
        sources: 'Cremas faciales, jabones suaves, sérums y lociones corporales.',
    },
    'ceramidas': {
        name: 'Ceramidas (NP, AP, EOP)',
        category: 'Lípidos Biomiméticos',
        safety: 'good',
        aliases: ['ceramide', 'ceramide np', 'ceramide ap', 'ceramide eop', 'ceramides', 'phytosphingosine'],
        description: 'Lípidos que constituyen cerca del 50% del cemento intercelular de nuestra barrera cutánea. Su reposición tópica es clave en piel seca, sensible o atópica.',
        dosage: 'Uso diario AM/PM, especialmente tras limpieza o uso de exfoliantes.',
        benefits: ['Repara profundamente la barrera protectora', 'Evita deshidratación y tirantez', 'Reduce sensibilidad frente a irritantes'],
        risks: 'Completamente seguras para toda la familia, piel atópica y embarazo.',
        sources: 'Cremas dermocosméticas, limpiadores hidratantes y bálsamos barrera.',
    },
    'acido salicilico': {
        name: 'Ácido Salicílico (BHA)',
        category: 'Exfoliante Liposoluble',
        safety: 'good',
        aliases: ['salicylic acid', 'beta hidroxiacido', 'beta hydroxy acid'],
        description: 'Betahidroxiácido soluble en grasa capaz de penetrar en el interior de los poros para disolver sebo, puntos negros y células muertas con acción antiinflamatoria.',
        dosage: '0,5% a 2% en limpiadores, tónicos o tratamientos antiacné.',
        benefits: ['Desobstruye poros y puntos negros', 'Controla brotes de acné y exceso de sebo', 'Acción queratolítica y calmante'],
        risks: 'Puede resecar si se abusa. Consultar al médico durante el embarazo (especialmente en áreas extensas o altas concentraciones) y evitar en alergia a la aspirina.',
        sources: 'Geles limpiadores antiacné, tónicos exfoliantes y champús anticaspa.',
    },
    'acido glicolico': {
        name: 'Ácido Glicólico (AHA)',
        category: 'Exfoliante Químico',
        safety: 'good',
        aliases: ['glycolic acid', 'lactic acid', 'acido lactico', 'mandelic acid', 'acido mandelico', 'aha'],
        description: 'Alfahidroxiácido de pequeño tamaño molecular que exfolia suavemente la superficie cutánea, mejorando luminosidad, textura irregular y manchas superficiales.',
        dosage: '5% a 10% nocturno (1 a 3 veces/semana). Indispensable usar protector solar al día siguiente.',
        benefits: ['Renueva textura y luminosidad', 'Atenúa manchas y marcas superficiales', 'Estimula renovación epidérmica'],
        risks: 'Aumenta la sensibilidad solar; puede irritar pieles sensibles o con barrera dañada.',
        sources: 'Tónicos renovadores, sérums exfoliantes y peelings cosméticos.',
    },
    'aloe vera': {
        name: 'Aloe Vera (Aloe Barbadensis)',
        category: 'Extracto Botánico Calmante',
        safety: 'good',
        aliases: ['aloe barbadensis', 'aloe barbadensis leaf juice', 'sabila'],
        description: 'Extracto vegetal rico en polisacáridos, vitaminas y compuestos calmantes. Ideal para refrescar, hidratar y aliviar piel enrojecida o expuesta al sol.',
        dosage: 'Uso tópico diario según necesidad.',
        benefits: ['Calmante e hidratante ligero', 'Alivia ardor post-solar o post-afeitado', 'No graso'],
        risks: 'Muy seguro; en geles comerciales revisar que no contengan alcohol denat o fragancias añadidas en exceso.',
        sources: 'Geles calmantes, after-sun, limpiadores y champús suaves.',
    },
    'manteca de karite': {
        name: 'Manteca de Karité (Butyrospermum Parkii)',
        category: 'Emoliente Natural',
        safety: 'good',
        aliases: ['shea butter', 'butyrospermum parkii', 'karite'],
        description: 'Grasa vegetal extraída de la nuez del árbol de karité, rica en ácidos grasos nutritivos y tocoferoles que reparan piel y cabello seco.',
        dosage: 'Uso diario tópico en cuerpo, manos, labios, rostro seco y cabello.',
        benefits: ['Nutrición intensa y duradera', 'Propiedades suavizantes y antiinflamatorias', 'Protege contra frío y viento'],
        risks: 'Muy bien tolerada; puede resultar pesada en pieles faciales muy grasas.',
        sources: 'Cremas corporales, bálsamos labiales, mascarillas capilares y desodorantes naturales.',
    },
    'oxido de zinc': {
        name: 'Óxido de Zinc',
        category: 'Filtro UV Mineral / Calmante',
        safety: 'good',
        aliases: ['zinc oxide', 'ci 77947'],
        description: 'Mineral natural que brinda protección solar física de amplio espectro (UVA y UVB) con altísima tolerancia dermatológica, además de calmar irritaciones.',
        dosage: 'Uso diario en protectores solares (5% a 25%) y pomadas calmantes.',
        benefits: ['Protección solar UVA/UVB segura y fotoestable', 'Ideal para piel sensible, bebés y embarazo', 'Propiedades calmantes y antiirritantes'],
        risks: 'Puede dejar un ligero rastro blanquecino en fórmulas tradicionales no tintadas; evitar inhalar presentaciones en polvo/spray.',
        sources: 'Protectores solares minerales, cremas para coceduras y maquillaje mineral.',
    },
    'oxibenzona': {
        name: 'Oxibenzona (Benzophenone-3)',
        category: 'Filtro UV Químico Controversial',
        safety: 'bad',
        aliases: ['oxybenzone', 'benzophenone-3', 'benzofenona-3', 'octinoxate', 'ethylhexyl methoxycinnamate'],
        description: 'Filtro solar orgánico de generación antigua cuestionado por su absorción sistémica, potencial alergénico y daño demostrado a arrecifes de coral.',
        dosage: 'Preferir protectores con filtros modernos fotoestables (Tinosorb S/M, Uvinul) o filtros minerales.',
        benefits: ['Absorbe radiación UVB y UVA corta'],
        risks: 'Sospecha de actividad endocrina, mayor tasa de fotoalergia cutánea y prohibición en diversas zonas costeras por impacto ecológico.',
        sources: 'Protectores solares convencionales antiguos y bálsamos labiales con FPS.',
    },
    'avobenzona': {
        name: 'Avobenzona (Butyl Methoxydibenzoylmethane)',
        category: 'Filtro UVA Químico',
        safety: 'good',
        aliases: ['avobenzone', 'butyl methoxydibenzoylmethane', 'bis-ethylhexyloxyphenol methoxyphenyl triazine', 'ethylhexyl triazone'],
        description: 'Uno de los filtros orgánicos más eficaces contra la radiación UVA larga responsable del fotoenvejecimiento. Suele combinarse con fotoestabilizadores modernos.',
        dosage: 'Reaplicar protector solar cada 2-3 horas ante exposición directa.',
        benefits: ['Excelente cobertura contra rayos UVA profundos', 'Texturas ligeras sin residuo blanco'],
        risks: 'Puede generar ardor ocular en personas sensibles si entra en los ojos; requiere estabilización adecuada en la fórmula.',
        sources: 'Protectores solares faciales y corporales de amplio espectro.',
    },
    'tocoferol': {
        name: 'Tocoferol (Vitamina E)',
        category: 'Antioxidante Liposoluble',
        safety: 'good',
        aliases: ['tocopherol', 'tocopheryl acetate', 'vitamina e', 'vitamin e', 'e306', 'e307'],
        description: 'Antioxidante liposoluble esencial que protege las membranas celulares y evita el enranciamiento natural de aceites tanto en alimentos como en cosméticos.',
        dosage: 'Oral: ~15 mg/día. Tópico: 0,1% a 1% en fórmulas.',
        benefits: ['Protege frente a radicales libres', 'Conservante antioxidante natural (reemplaza BHT/BHA)', 'Sinergia potente con vitamina C'],
        risks: 'Muy seguro; en raras ocasiones el tocoferol puro muy concentrado puede resultar comedogénico en piel acneica.',
        sources: 'Aceites vegetales, frutos secos, semillas, cremas y protectores solares.',
    },
    'urea': {
        name: 'Urea Dermatológica',
        category: 'Humectante / Queratolítico',
        safety: 'good',
        aliases: ['carbamide'],
        description: 'Componente del Factor Natural de Hidratación (NMF) de la piel. A bajas concentraciones hidrata profundamente; a concentraciones altas suaviza asperezas y callosidades.',
        dosage: '2% a 10% para hidratación facial/corporal diaria; 20% a 40% solo en zonas engrosadas (talones, codos).',
        benefits: ['Restaura hidratación en piel muy seca o descamada', 'Suaviza queratosis pilaris y asperezas'],
        risks: 'Puede producir leve picor sobre piel agrietada o con heridas abiertas.',
        sources: 'Cremas corporales intensivas, bálsamos de pies y lociones para piel atópica.',
    },
    'alantoina': {
        name: 'Alantoína',
        category: 'Calmante / Regenerador',
        safety: 'good',
        aliases: ['allantoin', 'bisabolol'],
        description: 'Activo calmante y suavizante que favorece la regeneración epidérmica y disminuye la irritación causada por otros ingredientes.',
        dosage: '0,1% a 2% en productos cosméticos de uso diario.',
        benefits: ['Calma rojeces e irritación', 'Suaviza la textura cutánea', 'Excelente tolerancia en piel reactiva'],
        risks: 'No irritante y ampliamente segura.',
        sources: 'Cremas reparadoras, lociones after-shave, limpiadores suaves y productos infantiles.',
    },
    'fluoruro de sodio': {
        name: 'Fluoruro de Sodio (Flúor Dental)',
        category: 'Activo Anticaries',
        safety: 'good',
        aliases: ['sodium fluoride', 'monofluorofosfato de sodio', 'sodium monofluorophosphate', 'fluoruro estañoso', 'stannous fluoride', 'fluor'],
        description: 'Mineral clave en odontología preventiva que remineraliza el esmalte dental y lo hace más resistente a los ácidos producidos por bacterias.',
        dosage: 'Pastas dentales para adultos: 1000 a 1450 ppm de flúor, cepillando 2 veces/día sin tragar.',
        benefits: ['Eficacia comprobada en prevención de caries', 'Fortalece y remineraliza el esmalte'],
        risks: 'No ingerir en exceso (en niños usar porción tamaño grano de arroz o arveja para evitar fluorosis dental).',
        sources: 'Pastas dentales y enjuagues bucales anticaries.',
    },
    'aceite de coco': {
        name: 'Aceite de Coco (Cocos Nucifera)',
        category: 'Grasa Vegetal / Emoliente',
        safety: 'neutral',
        aliases: ['coconut oil', 'cocos nucifera', 'cocos nucifera oil'],
        description: 'Aceite rico en grasas saturadas (ácido láurico). En cabello y cuerpo es un gran emoliente; en alimentación su alto contenido de grasa saturada aconseja moderación y en rostro puede ser comedogénico.',
        dosage: 'Uso moderado en cocina; excelente en cuerpo y puntas del cabello.',
        benefits: ['Nutre el cabello seco y reduce pérdida proteica capilar', 'Buen emoliente corporal y base de jabones suaves'],
        risks: 'Alto en grasas saturadas (~85%) en dieta; potencial comedogénico en piel facial grasa o con acné.',
        sources: 'Aceites vegetales, barras saludables, desodorantes, champús y cremas corporales.',
    },
    'aceite de jojoba': {
        name: 'Aceite de Jojoba (Simmondsia Chinensis)',
        category: 'Éster Ceroso / Emoliente',
        safety: 'good',
        aliases: ['jojoba oil', 'jojoba', 'simmondsia chinensis'],
        description: 'Cera líquida vegetal cuya estructura se asemeja mucho al sebo humano natural. Hidrata y equilibra sin sensación pesada.',
        dosage: 'Uso diario en rostro, cuerpo, labios y cabello.',
        benefits: ['Equilibra hidratación con bajo riesgo comedogénico', 'Muy estable y rico en vitamina E', 'Apto para piel mixta y sensible'],
        risks: 'Excelente tolerancia dermatológica.',
        sources: 'Aceites faciales, limpiadores oleosos, bálsamos labiales y jabones naturales.',
    },
    'sodio pca': {
        name: 'Sodium PCA (Sal Sódica del Ácido Pirrolidón Carboxílico)',
        category: 'Humectante Biomimético',
        safety: 'good',
        aliases: ['sodium pca', 'pca sodico'],
        description: 'Componente natural de la piel que forma parte del Factor Natural de Hidratación. Atrae y retiene agua eficazmente sin sensación grasa ni relación con el sodio dietético.',
        dosage: 'Uso diario seguro en rostro, cuerpo y cabello.',
        benefits: ['Hidratación ligera biocompatible', 'Fortalece la función barrera', 'No irritante ni comedogénico'],
        risks: 'Perfil de seguridad muy alto.',
        sources: 'Sérums hidratantes, tónicos, limpiadores suaves y cremas dermatológicas.',
    },
    'bicarbonato de sodio': {
        name: 'Bicarbonato de Sodio',
        category: 'Regulador de pH / Neutralizador',
        safety: 'good',
        aliases: ['sodium bicarbonate', 'baking soda', 'e500', 'e-500'],
        description: 'Compuesto mineral alcalino usado como leudante en cocina, neutralizador de olores en desodorantes naturales y abrasivo muy suave en pastas dentales.',
        dosage: 'Seguro en alimentos y cosmética formulada; evitar en axilas sensibles si causa enrojecimiento por pH alcalino.',
        benefits: ['Neutraliza olores sin sales de aluminio', 'Leudante alimentario seguro'],
        risks: 'En desodorantes naturales puede irritar axilas sensibles por su pH elevado; en alta ingesta oral aporta sodio.',
        sources: 'Repostería, desodorantes naturales y pastas dentales.',
    },
    'acido azelaico': {
        name: 'Ácido Azelaico',
        category: 'Activo Dermatológico',
        safety: 'good',
        aliases: ['azelaic acid'],
        description: 'Ácido dicarboxílico multifunción con acción antiinflamatoria, antibacteriana suave y despigmentante. Muy valorado en rosácea, acné y melasma.',
        dosage: '10% en cosmética de venta libre; 15%-20% en fórmulas dermatológicas.',
        benefits: ['Calma rojeces y rosácea', 'Combate acné y manchas post-inflamatorias', 'Apto durante el embarazo'],
        risks: 'Puede producir picor suave los primeros minutos tras la aplicación.',
        sources: 'Cremas y geles dermatológicos para rosácea y acné.',
    },
    'metilisotiazolinona': {
        name: 'Metilisotiazolinona (MIT / CMIT)',
        category: 'Conservante Sensibilizante',
        safety: 'bad',
        aliases: ['methylisothiazolinone', 'methylchloroisothiazolinone', 'mit', 'cmit'],
        description: 'Conservantes sintéticos potentes responsables de una alta incidencia de alergias cutáneas. Prohibidos en la Unión Europea en productos sin enjuague.',
        dosage: 'Evitar por completo en productos que permanecen en la piel y en piel sensible.',
        benefits: ['Potente acción biocida industrial'],
        risks: 'Muy alto riesgo de dermatitis alérgica de contacto severa y persistente.',
        sources: 'Toallitas húmedas económicas, champús, jabones líquidos y detergentes.',
    },
    'extracto de romero': {
        name: 'Extracto de Romero (Rosmarinus Officinalis)',
        category: 'Antioxidante Natural',
        safety: 'good',
        aliases: ['rosemary extract', 'rosmarinus officinalis', 'e392', 'e-392'],
        description: 'Extracto botánico rico en ácido carnósico y rosmarínico usado como antioxidante natural limpio para preservar aceites y alimentos en lugar de BHT/BHA.',
        dosage: 'Seguro en cantidades alimentarias y cosméticas habituales.',
        benefits: ['Conservación antioxidante natural y limpia', 'Propiedades antiinflamatorias suaves'],
        risks: 'Generalmente muy seguro; el aceite esencial puro concentrado debe usarse diluido.',
        sources: 'Mayonesas limpias, aceites, snacks naturales y cosméticos.',
    },
    'quinoa': {
        name: 'Quinoa (Chenopodium Quinoa)',
        category: 'Pseudocereal Integral',
        safety: 'good',
        aliases: ['quinua', 'chenopodium quinoa'],
        description: 'Semilla andina naturalmente libre de gluten que destaca por ofrecer proteína vegetal completa, fibra, hierro y magnesio.',
        dosage: 'Consumo habitual como base de carbohidratos complejos.',
        benefits: ['Proteína vegetal completa con los 9 aminoácidos esenciales', 'Naturalmente sin gluten', 'Bajo índice glucémico'],
        risks: 'Lavar bien antes de cocinar en casa para retirar saponinas naturales de sabor amargo.',
        sources: 'Granos, barras nutritivas, pastas sin gluten y snacks saludables.',
    },
    'almendras': {
        name: 'Almendras (Fruto Seco)',
        category: 'Fruto Seco / Alérgeno',
        safety: 'good',
        aliases: ['almonds', 'almendra', 'prunus amygdalus', 'harina de almendra', 'aceite de almendras'],
        description: 'Fruto seco rico en grasas monoinsaturadas saludables, vitamina E, magnesio y fibra. Gran aliado de la saciedad y salud cardiovascular.',
        dosage: '1 puñado diario (25-30 g) en personas sin alergia a frutos secos.',
        benefits: ['Grasas cardioprotectoras y vitamina E', 'Control de apetito y glucemia', 'Excelente emoliente en cosmética'],
        risks: 'Alérgeno alimentario mayor (frutos secos de árbol).',
        sources: 'Snacks naturales, bebidas vegetales, barras proteicas y aceites corporales.',
    },
    'huevo': {
        name: 'Huevo / Claras de Huevo',
        category: 'Proteína Completa / Alérgeno',
        safety: 'good',
        aliases: ['egg', 'eggs', 'egg whites', 'clara de huevo', 'claras de huevo', 'yema de huevo', 'albumina', 'huevo entero'],
        description: 'Alimento de referencia por la altísima biodisponibilidad de su proteína, además de aportar colina, luteína y vitamina B12 en la yema.',
        dosage: 'Seguro para consumo diario en la mayoría de personas sanas.',
        benefits: ['Proteína de máximo valor biológico', 'Rico en colina para salud cerebral', 'Alta saciedad'],
        risks: 'Alérgeno alimentario común (especialmente en infancia) y no apto para dietas veganas.',
        sources: 'Huevos frescos, barras proteicas reales, mayonesas y panificación.',
    },
    'datiles': {
        name: 'Dátiles',
        category: 'Fruta Deshidratada / Endulzante Natural',
        safety: 'good',
        aliases: ['dates', 'datil', 'pasta de datiles'],
        description: 'Fruto naturalmente dulce rico en fibra, potasio y antioxidantes. Es mejor alternativa que el azúcar refinado, aunque sigue siendo denso en azúcares naturales.',
        dosage: 'Consumo moderado, especialmente si buscas control estricto de glucosa.',
        benefits: ['Aporta fibra y minerales junto con dulzor natural', 'Evita jarabes refinados en barras y snacks'],
        risks: 'Alto contenido de azúcares naturales: personas con diabetes deben cuidar la porción.',
        sources: 'Barras energéticas limpias, repostería saludable y snacks.',
    },
    'hidroxiapatita': {
        name: 'Hidroxiapatita',
        category: 'Mineral Remineralizante Dental',
        safety: 'good',
        aliases: ['hydroxyapatite', 'nano-hydroxyapatite', 'nano hidroxiapatita'],
        description: 'Mineral biomimético que constituye el principal componente del esmalte dental humano. Alternativa moderna al flúor para remineralizar y reducir sensibilidad dental.',
        dosage: 'Uso diario en pastas dentales (5% a 10%).',
        benefits: ['Repara microlesiones del esmalte', 'Reduce la sensibilidad dental', 'Biocompatible y segura incluso si se traga accidentalmente'],
        risks: 'Excelente perfil de seguridad.',
        sources: 'Pastas dentales remineralizantes sin flúor.',
    },
    'bakuchiol': {
        name: 'Bakuchiol',
        category: 'Activo Anti-edad Vegetal',
        safety: 'good',
        aliases: ['psoralea corylifolia'],
        description: 'Compuesto vegetal extraído de semillas de babchi que estimula vías similares al retinol para mejorar firmeza y líneas finas, con mucha mayor tolerancia en piel sensible.',
        dosage: '0,5% a 1% mañana o noche.',
        benefits: ['Suaviza arrugas y mejora textura sin irritación', 'Fotoestable y apto para piel sensible', 'Alternativa habitual durante el embarazo'],
        risks: 'Excelente tolerancia dermatológica.',
        sources: 'Sérums y cremas anti-edad suaves.',
    },
    'centella asiatica': {
        name: 'Centella Asiática (Cica / Madecassoside)',
        category: 'Extracto Botánico Reparador',
        safety: 'good',
        aliases: ['madecassoside', 'asiaticoside', 'asiatic acid', 'madecassic acid', 'cica'],
        description: 'Planta medicinal rica en triterpenos calmantes y cicatrizantes que reducen inflamación, fortalecen la barrera cutánea y estimulan colágeno.',
        dosage: 'Uso diario AM/PM en todo tipo de piel.',
        benefits: ['Calma rojeces y piel sensibilizada', 'Acelera recuperación post-procedimientos o brotes', 'Apto para rosácea y embarazo'],
        risks: 'Muy segura y bien tolerada.',
        sources: 'Bálsamos cica, sérums calmantes y protectores solares coreanos/dermocosméticos.',
    },
    'escualano': {
        name: 'Escualano (Squalane)',
        category: 'Emoliente Biomimético',
        safety: 'good',
        aliases: ['squalane', 'escualeno', 'squalene'],
        description: 'Hidrocarburo ligero e inodoro derivado generalmente de oliva o caña de azúcar que imita un lípido natural del sebo humano para hidratar sin obstruir poros.',
        dosage: 'Uso diario en rostro, labios y puntas del cabello.',
        benefits: ['Hidratación ultraligera no comedogénica', 'Suaviza piel seca o irritada', 'Estable frente a la oxidación'],
        risks: 'Extremadamente seguro para todo tipo de piel.',
        sources: 'Aceites faciales, cremas hidratantes y limpiadores.',
    },
    'proteina vegetal': {
        name: 'Proteína Vegetal (Arveja / Arroz / Cáñamo)',
        category: 'Suplemento Proteico Vegano',
        safety: 'good',
        aliases: ['pea protein', 'proteina de arveja', 'proteina de guisante', 'rice protein', 'proteina de arroz', 'hemp protein'],
        description: 'Fuente proteica 100% vegetal libre de lactosa y gluten. La combinación de proteína de arveja y arroz logra un perfil completo de aminoácidos esenciales.',
        dosage: '20 a 30 g por porción según requerimiento proteico diario.',
        benefits: ['Apta para veganos e intolerantes a la lactosa', 'Buena digestibilidad', 'Apoya recuperación y saciedad'],
        risks: 'Revisar contenido de sodio y edulcorantes añadidos en mezclas saborizadas.',
        sources: 'Suplementos proteicos veganos, barras y alimentos enriquecidos.',
    },
    'coenzima q10': {
        name: 'Coenzima Q10 (Ubiquinona / Ubiquinol)',
        category: 'Antioxidante Celular',
        safety: 'good',
        aliases: ['coq10', 'ubiquinone', 'ubiquinona', 'ubiquinol'],
        description: 'Compuesto antioxidante presente en las mitocondrias, esencial para la producción de energía celular y la protección de lípidos frente al estrés oxidativo.',
        dosage: 'Oral: 100 a 200 mg/día con una comida con grasa. Tópico: en cremas antioxidantes.',
        benefits: ['Apoya energía celular y salud cardiovascular', 'Útil como complemento en usuarios de estatinas bajo supervisión', 'Antioxidante cutáneo'],
        risks: 'Muy bien tolerada; puede interactuar levemente con anticoagulantes como warfarina.',
        sources: 'Pescados grasos, vísceras, cápsulas y cremas anti-edad.',
    },
    'glutamina': {
        name: 'L-Glutamina',
        category: 'Aminoácido Condicionalmente Esencial',
        safety: 'good',
        aliases: ['l-glutamine', 'glutamine'],
        description: 'El aminoácido más abundante en sangre y músculo esquelético. Cumple un papel clave como combustible de las células del intestino y del sistema inmune.',
        dosage: '5 a 10 g/día en protocolos de salud intestinal o estrés físico alto.',
        benefits: ['Apoya la integridad de la mucosa intestinal', 'Contribuye a la función inmune en deportistas de resistencia'],
        risks: 'Segura en adultos sanos; beneficios modestos para ganar músculo si la dieta ya tiene proteína suficiente.',
        sources: 'Carnes, lácteos, legumbres y suplementos en polvo.',
    },
    'l-carnitina': {
        name: 'L-Carnitina',
        category: 'Derivado de Aminoácido',
        safety: 'neutral',
        aliases: ['carnitine', 'carnitina', 'acetyl l-carnitine', 'acetil l-carnitina'],
        description: 'Compuesto encargado de transportar ácidos grasos hacia la mitocondria para su oxidación energética. Su efecto directo en pérdida de grasa sin déficit calórico es limitado.',
        dosage: '1 a 2 g/día (especialmente útil si existe déficit en dietas estrictamente veganas).',
        benefits: ['Puede apoyar recuperación muscular y fatiga en ciertos casos'],
        risks: 'Dosis altas (>3 g/día) pueden causar malestar digestivo u olor corporal particular.',
        sources: 'Carne roja, lácteos y suplementos deportivos.',
    },
    'agua': {
        name: 'Agua Purificada (Aqua)',
        category: 'Base Universal',
        safety: 'good',
        aliases: ['aqua', 'water', 'agua purificada', 'eau'],
        description: 'Solvente universal e ingrediente base de bebidas y emulsiones cosméticas. Fundamental para la hidratación del organismo y la vehiculización segura de activos.',
        dosage: 'Hidratación diaria recomendada según sed, clima y actividad física.',
        benefits: ['Hidratación pura sin calorías ni aditivos', 'Vehículo biocompatible y seguro'],
        risks: 'Ninguno en agua potable o purificada de grado cosmético/alimentario.',
        sources: 'Agua mineral, bebidas y fórmulas cosméticas.',
    },
    'vitamina b12': {
        name: 'Vitamina B12 (Cobalamina)',
        category: 'Vitamina Hidrosoluble',
        safety: 'good',
        aliases: ['vitamin b12', 'cobalamin', 'cianocobalamina', 'cyanocobalamin', 'metilcobalamina', 'methylcobalamin'],
        description: 'Vitamina esencial para la formación de glóbulos rojos, síntesis de ADN y mantenimiento del sistema nervioso. Su suplementación es indispensable en dietas veganas.',
        dosage: 'CDR: 2,4 mcg/día (en suplementación vegana habitual: 25-100 mcg/día o 2000 mcg/semana).',
        benefits: ['Previene anemia megaloblástica', 'Protege el sistema nervioso', 'Apoya niveles normales de energía'],
        risks: 'Muy segura incluso en dosis altas por ser hidrosoluble y eliminarse por orina.',
        sources: 'Alimentos de origen animal, levadura nutricional fortificada y suplementos.',
    },
    'acido folico': {
        name: 'Ácido Fólico / Folato (Vitamina B9)',
        category: 'Vitamina Esencial',
        safety: 'good',
        aliases: ['folic acid', 'folate', 'folato', 'metilfolato', 'vitamina b9'],
        description: 'Vitamina del complejo B crucial para la división celular y síntesis de material genético. Indispensable antes y durante el embarazo para prevenir defectos del tubo neural.',
        dosage: 'Adultos: 400 mcg/día; embarazo: 400 a 800 mcg/día según indicación médica.',
        benefits: ['Esencial en desarrollo fetal temprano', 'Participa en formación de glóbulos rojos'],
        risks: 'Dosis excesivas (>1000 mcg/día) sin control pueden enmascarar un déficit de vitamina B12.',
        sources: 'Verduras de hoja verde, legumbres, harinas fortificadas en Chile y suplementos prenatales.',
    },
    'melatonina': {
        name: 'Melatonina',
        category: 'Regulador del Sueño',
        safety: 'neutral',
        aliases: ['melatonin'],
        description: 'Hormona natural producida por la glándula pineal en respuesta a la oscuridad para sincronizar el ritmo circadiano y facilitar el inicio del sueño.',
        dosage: '0,5 a 3 mg entre 30 y 60 minutos antes de dormir (dosis bajas suelen ser igual de efectivas).',
        benefits: ['Ayuda en desfase horario (jet lag) y conciliación del sueño'],
        risks: 'Puede causar somnolencia matinal o sueños vívidos; evitar en embarazo o lactancia sin indicación médica.',
        sources: 'Suplementos para el descanso.',
    },
    'ashwagandha': {
        name: 'Ashwagandha (Withania Somnifera)',
        category: 'Adaptógeno Herbal',
        safety: 'neutral',
        aliases: ['withania somnifera', 'ksm-66'],
        description: 'Extracto de raíz ayurvédica estudiado por su capacidad para modular la respuesta al estrés y reducir niveles elevados de cortisol.',
        dosage: '300 a 600 mg/día de extracto estandarizado.',
        benefits: ['Puede disminuir el estrés percibido', 'Apoya calidad del descanso y recuperación'],
        risks: 'Evitar en embarazo, hipertiroidismo o patología hepática previa; consultar si tomas sedantes o medicación tiroidea.',
        sources: 'Cápsulas y polvos adaptógenos.',
    },
    'polidextrosa': {
        name: 'Inulina / Fibra de Achicoria (Prebiótico)',
        category: 'Fibra Prebiótica',
        safety: 'good',
        aliases: ['inulina', 'inulin', 'chicory root fiber', 'fibra de achicoria', 'fructooligosacaridos', 'fos', 'polidextrosa'],
        description: 'Fibra soluble prebiótica que alimenta bacterias beneficiosas del colon y ayuda a reducir el azúcar en barras y yogures.',
        dosage: 'Introducir gradualmente (5-10 g/día).',
        benefits: ['Estimula microbiota beneficiosa', 'Aporta fibra y suaviza picos de glucosa'],
        risks: 'En personas con colon irritable o consumo súbito elevado puede provocar gases e hinchazón.',
        sources: 'Barras proteicas, yogures, cereales ricos en fibra y suplementos prebióticos.',
    },
    'jarabe de agave': {
        name: 'Miel / Jarabe de Agave / Sirope',
        category: 'Endulzante Natural Calórico',
        safety: 'neutral',
        aliases: ['miel', 'honey', 'agave', 'jarabe de arce', 'maple syrup', 'panela', 'azucar de coco', 'coconut sugar'],
        description: 'Endulzantes menos refinados que aportan trazas de antioxidantes o minerales, pero metabólicamente siguen actuando como azúcares libres calóricos.',
        dosage: 'Usar con la misma moderación que el azúcar añadido (<25 g/día total de azúcares libres).',
        benefits: ['Menor procesamiento industrial y mejor perfil aromático'],
        risks: 'Elevan glucosa/fructosa y calorías. La miel no es apta para veganos ni para bebés menores de 1 año.',
        sources: 'Barras artesanales, granolas, bebidas y repostería.',
    },
    'sulfitos': {
        name: 'Sulfitos (Dióxido de Azufre / E220 - E228)',
        category: 'Conservante / Alérgeno',
        safety: 'bad',
        aliases: ['sulfites', 'sulphites', 'dioxido de azufre', 'sulfur dioxide', 'metabisulfito', 'e220', 'e221', 'e222', 'e223', 'e224', 'e228'],
        description: 'Conservantes antioxidantes usados en vinos, frutos deshidratados y jugos para evitar pardeamiento y deterioro microbiano.',
        dosage: 'Declaración obligatoria sobre 10 mg/kg; evitar si existe asma sensible a sulfitos.',
        benefits: ['Preserva color y evita oxidación'],
        risks: 'Pueden gatillar crisis asmáticas, congestión o dolores de cabeza en personas sensibles.',
        sources: 'Vinos, pasas, damascos secos, jugos de limón envasados y vinagres.',
    },
    'caramelo e150d': {
        name: 'Colorante Caramelo Sulfito Amónico (E150d)',
        category: 'Colorante Industrial',
        safety: 'bad',
        aliases: ['e150d', 'e-150d', 'caramelo iv', 'caramel iv', 'caramelo clase iv', 'color caramelo iv'],
        description: 'Colorante marrón oscuro producido mediante tratamiento térmico de azúcares con compuestos de amonio y sulfito, muy típico de bebidas cola.',
        dosage: 'Preferir productos sin colorantes caramelo clase III/IV.',
        benefits: ['Color marrón uniforme resistente a acidez'],
        risks: 'Su proceso industrial puede generar trazas de 4-MEI, compuesto bajo monitoreo toxicológico.',
        sources: 'Bebidas cola, salsas oscuras, cervezas oscuras y bollería industrial.',
    },
    'propilenglicol': {
        name: 'Propilenglicol / Butilenglicol',
        category: 'Humectante / Solvente Cosmético',
        safety: 'good',
        aliases: ['propylene glycol', 'butylene glycol', 'propanediol', 'butilenglicol', 'propanodiol'],
        description: 'Glicoles ligeros utilizados en dermocosmética para retener humedad, mejorar la textura y facilitar la absorción uniforme de ingredientes activos.',
        dosage: 'Seguros en concentraciones cosméticas habituales.',
        benefits: ['Sensación ligera sin grasa', 'Mejora hidratación y eficacia de activos'],
        risks: 'Muy seguros; un porcentaje bajo de pieles extremadamente sensibles puede presentar irritación leve al propilenglicol.',
        sources: 'Sérums, tónicos, protectores solares y cremas ligeras.',
    },
    'kaolin': {
        name: 'Arcilla Caolín (Kaolin)',
        category: 'Absorbente Mineral Natural',
        safety: 'good',
        aliases: ['caolin', 'caolinita', 'bentonite', 'bentonita', 'arcilla blanca'],
        description: 'Arcilla mineral blanca muy suave que absorbe exceso de sebo e impurezas sin agredir la piel.',
        dosage: '1 a 2 veces por semana en mascarillas o uso diario en limpiadores suaves.',
        benefits: ['Matifica y limpia poros suavemente', 'Menor sequedad que otras arcillas verdes'],
        risks: 'Puede resecar ligeramente si se deja secar completamente hasta cuartearse en piel seca.',
        sources: 'Mascarillas faciales, limpiadores purificantes y maquillaje mineral.',
    },
};

const removeAccents = (str) =>
    str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

const normalizeTerm = (str) => {
    if (!str || typeof str !== 'string') return '';
    return removeAccents(str.toLowerCase())
        .replace(/\([^)]*\)/g, ' ') // Strip parenthetical concentrations/notes like "(10%)"
        .replace(/\b\d+(\.\d+)?\s*%/g, ' ')
        .replace(/[^a-z0-9\s-]/g, ' ')
        .replace(/\be-(\d+[a-z]?)\b/g, 'e$1')
        .replace(/\s+/g, ' ')
        .trim();
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasWordBoundary = (text, phrase) => {
    if (!text || !phrase) return false;
    const regex = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(phrase)}(?:$|[^a-z0-9])`, 'i');
    return regex.test(text);
};

// Precompute normalized index once for fast, accurate lookups
const NORMALIZED_INDEX = Object.entries(IngredientKnowledgeBase).map(([key, entry]) => {
    const normKey = normalizeTerm(key);
    const normAliases = (entry.aliases || [])
        .map((a) => normalizeTerm(a))
        .filter(Boolean);
    const allTerms = Array.from(new Set([normKey, ...normAliases])).sort((a, b) => b.length - a.length);
    return { key, entry, normKey, normAliases, allTerms };
});

const GENERIC_REVERSE_STOPWORDS = new Set([
    'acid', 'acido', 'oil', 'aceite', 'extract', 'extracto', 'powder', 'polvo',
    'salt', 'sal', 'water', 'agua', 'gum', 'goma', 'syrup', 'jarabe', 'starch',
    'almidon', 'flour', 'harina', 'oxide', 'oxido', 'chloride', 'cloruro',
    'citrate', 'citrato', 'sodium', 'sodio', 'potassium', 'potasio', 'calcium',
    'calcio', 'seed', 'semilla', 'leaf', 'hoja', 'root', 'raiz', 'fruit', 'fruta',
    'butter', 'manteca', 'vitamin', 'vitamina', 'protein', 'proteina', 'natural',
    'vegetal', 'mineral', 'organic', 'organico', 'pure', 'puro', 'blend', 'base',
]);

const isFoodLikeCategory = (category) =>
    category === 'alimento' || category === 'bebida' || category === 'suplemento';

const isCosmeticLikeCategory = (category) =>
    category === 'higiene' || category === 'cosmetico';

const applyContextualOverrides = (entry, rawKey, category) => {
    if (!entry) return null;
    if (rawKey === 'dioxido de titanio') {
        if (isCosmeticLikeCategory(category)) {
            return { ...entry, safety: 'good', isKnown: true };
        }
        if (isFoodLikeCategory(category)) {
            return { ...entry, safety: 'bad', isKnown: true };
        }
    }
    return { ...entry, isKnown: true };
};

// Exact lookup map for O(1) direct matches (stores { key, entry })
const EXACT_LOOKUP = new Map();
for (const item of NORMALIZED_INDEX) {
    for (const alias of item.allTerms) {
        if (!EXACT_LOOKUP.has(alias)) {
            EXACT_LOOKUP.set(alias, item);
        }
    }
}

export const getIngredientInfo = (searchTerm, category = null) => {
    if (!searchTerm || typeof searchTerm !== 'string') return null;

    const rawTrimmed = searchTerm.trim();
    if (!rawTrimmed) return null;

    const term = normalizeTerm(rawTrimmed);
    // Also keep version keeping parenthetical content (e.g., "Vitamina C (Ácido Ascórbico)" or "Colorante (E102)")
    const termWithParens = removeAccents(rawTrimmed.toLowerCase())
        .replace(/[^a-z0-9\s-]/g, ' ')
        .replace(/\be-(\d+[a-z]?)\b/g, 'e$1')
        .replace(/\s+/g, ' ')
        .trim();

    const buildFallback = () => {
        const displayName = rawTrimmed.charAt(0).toUpperCase() + rawTrimmed.slice(1);
        const categoryLabel =
            category === 'higiene' || category === 'cosmetico'
                ? 'Componente Cosmético'
                : category === 'suplemento'
                    ? 'Componente de Suplemento'
                    : category === 'medicamento'
                        ? 'Componente Farmacéutico'
                        : 'Ingrediente Identificado';

        return {
            name: displayName,
            category: categoryLabel,
            safety: 'unknown',
            isKnown: false,
            description: 'No contamos aún con una ficha detallada local para este ingrediente en nuestra base de datos. Revisa la sección de Wikipedia si está disponible o consulta la etiqueta completa.',
            dosage: 'Según las indicaciones de la etiqueta del producto.',
            benefits: ['Componente declarado en la fórmula del producto'],
            risks: 'Sin alertas críticas registradas en nuestra base local. Verifica siempre alergias o sensibilidades personales.',
            sources: 'Declarado en la etiqueta del producto.',
        };
    };

    // 0. Context-sensitive disambiguation & safety exceptions before generic matching
    if (
        hasWordBoundary(term, 'sin azucar') ||
        hasWordBoundary(term, 'sugar free') ||
        hasWordBoundary(term, 'no sugar')
    ) {
        return buildFallback();
    }

    if (
        hasWordBoundary(term, 'sulfato de magnesio') ||
        hasWordBoundary(term, 'magnesium sulfate') ||
        hasWordBoundary(termWithParens, 'sulfato de magnesio') ||
        hasWordBoundary(termWithParens, 'magnesium sulfate')
    ) {
        return { ...IngredientKnowledgeBase['magnesio'], isKnown: true };
    }

    if (term === 'bha' && isCosmeticLikeCategory(category)) {
        return { ...IngredientKnowledgeBase['acido salicilico'], isKnown: true };
    }

    // 1. Direct exact key or alias match
    if (EXACT_LOOKUP.has(term)) {
        const matched = EXACT_LOOKUP.get(term);
        return applyContextualOverrides(matched.entry, matched.key, category);
    }
    if (termWithParens !== term && EXACT_LOOKUP.has(termWithParens)) {
        const matched = EXACT_LOOKUP.get(termWithParens);
        return applyContextualOverrides(matched.entry, matched.key, category);
    }

    // 2. Require normalized term length >= 3 before any fuzzy/word-boundary matching
    if (term.length >= 3 || termWithParens.length >= 3) {
        const candidates = termWithParens !== term ? [term, termWithParens] : [term];

        // 2a. Term contains a known key/alias at word boundaries — pick LONGEST match
        // (Ensures "sodium hyaluronate" -> "acido hialuronico" instead of "sodio",
        // and "cetearyl alcohol" -> "alcoholes grasos" instead of "alcohol denat")
        let bestContainItem = null;
        let bestContainLen = 0;

        for (const item of NORMALIZED_INDEX) {
            for (const alias of item.allTerms) {
                if (alias.length < 3) continue;
                for (const candidate of candidates) {
                    if (candidate.length >= alias.length && hasWordBoundary(candidate, alias)) {
                        if (alias.length > bestContainLen) {
                            bestContainLen = alias.length;
                            bestContainItem = item;
                        }
                    }
                }
            }
        }

        if (bestContainItem) {
            return applyContextualOverrides(bestContainItem.entry, bestContainItem.key, category);
        }

        // 2b. Known key/alias contains the search term at word boundary (only if term >= 4 chars & non-generic)
        if (term.length >= 4 && !GENERIC_REVERSE_STOPWORDS.has(term)) {
            let bestReverseItem = null;
            let bestReverseDiff = Infinity;

            for (const item of NORMALIZED_INDEX) {
                for (const alias of item.allTerms) {
                    if (alias.length >= term.length && hasWordBoundary(alias, term)) {
                        const diff = alias.length - term.length;
                        if (diff < bestReverseDiff) {
                            bestReverseDiff = diff;
                            bestReverseItem = item;
                        }
                    }
                }
            }

            if (bestReverseItem) {
                return applyContextualOverrides(bestReverseItem.entry, bestReverseItem.key, category);
            }
        }
    }

    // 3. Clean fallback for unknown ingredients
    return buildFallback();
};
