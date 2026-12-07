# Transcripción Completa del LLM Council — SaludAppble

## Metadata

- **Fecha:** 2026-12-07 (`15:08–15:18` hora local Chile / `18:08–18:18 UTC`)
- **Proyecto / App:** SaludAppble (`Errejota SpA`, Valdivia, Chile — Expo SDK 58 / React Native para iOS, Android y Web)
- **Repositorio:** `/home/rodrigo/Descargas/Saludappble`
- **Metodología:** LLM Council (Andrej Karpathy / [`aiwithremy/claude-skills-llm-council`](https://github.com/aiwithremy/claude-skills-llm-council))
- **Estructura de la sesión:**
  - **Fase 1:** 5 análisis independientes en paralelo (sin lectura cruzada entre asesores)
  - **Fase 2:** Revisión cruzada ciega sobre respuestas anonimizadas (`Response A` a `Response E`)
  - **Fase 3:** Síntesis desanonimizada y Veredicto Final del Chairman

---

## Pregunta Encuadrada (Framed Question + Contexto)

### Pregunta planteada al Consejo

> ¿Está SaludAppble realmente lista para lanzarse, crecer y monetizar en Chile/LATAM tal como está construida hoy, o tiene fallas estructurales de producto, propuesta de valor, experiencia de usuario, arquitectura o negocio que deberían redefinirse antes de invertir más tiempo y dinero en escalarla?

### Contexto entregado al Consejo

- **App:** SaludAppble (Expo SDK 58 / React Native para iOS, Android y Web) de Errejota SpA (Valdivia, Chile, fundada en febrero de 2026).
- **Propuesta actual:** Escáner de códigos de barras para alimentos, bebidas, cosméticos, suplementos y medicamentos OTC con sellos MINSAL (Ley 20.606), perfil de salud personalizado, análisis IA (reglas locales + proxy opcional `EXPO_PUBLIC_AI_API_URL`), catálogo curado `SaludAppble Verified`, comparador 1v1 `Versus`, `Smart Swaps`, `Mi Casa` (despensa/lista/rachas) y `Daily Insight`.
- **Datos:** APIs públicas (Open Food Facts, Open Beauty Facts, OpenFDA/DailyMed, Wikipedia) + base local curada + `AsyncStorage` (sin backend obligatorio).
- **Monetización:** `SaludAppble Pro` vía RevenueCat.
- **Qué está en juego:** Tiempo de un equipo pequeño, aprobación en tiendas (salud/IA/suscripciones), cobertura real en supermercados chilenos, retención real y conversión a pago.

---

## Fase 1: 5 Análisis Independientes

Cada asesor inspeccionó de forma independiente y de solo lectura el código/pantallas de SaludAppble y entregó su análisis sin ver las respuestas de los demás.

### 1. The Contrarian (`contrarian`, board `#10`, Response E)
*Timestamp: `2026-12-07 15:11:20`*

SaludAppble no está lista para lanzarse ni monetizar en Chile: bajo una interfaz pulida esconde fallas estructurales que la harán fracasar en góndola y ante las tiendas.

**1. Cobertura rota y catálogo "Verified" ficticio.** En supermercados chilenos, depender de Open Food/Beauty Facts sin OCR de etiquetas ni carga comunitaria condena demasiados escaneos al callejón sin salida de `ProductDetailsScreen.js` ("No encontrado"). Peor aún: `DailyMedAPI.js` solo traduce códigos NDC y UPC estadounidenses (`3`/`03`), dejando prácticamente inútil la promesa de medicamentos OTC en Chile. Además, `VerifiedService.js` —motor de *Smart Swaps*— tiene solo 34 ítems: 24 carecen de foto, usan códigos EAN-13 fabricados secuencialmente (`780…011` a `…034`, muchos con dígito verificador inválido) y mezclan marcas inventadas (*DermaBarrera*, *Oris Mineral*, *Botánica Pura*) con fichas no oficiales bajo marcas reales (Colun, Quillayes, Vilay), destruyendo la confianza en pasillo y abriendo riesgo ante SERNAC.

**2. Acantilado de monetización e "IA" determinista.** El único bloqueo `isPremium` real está en `AIAnalysisTab.js`. Todo el valor central —puntaje 0 a 100, sellos, alertas del perfil, *Smart Swaps*, *Versus* y *Mi Casa*— ya es gratuito. Sin backend desplegado (`EXPO_PUBLIC_AI_API_URL` vacío en `.env.example`), `generateLLMAnalysis()` en `AIService.js` solo ejecuta reglas deterministas que repiten el veredicto gratis. Cobrar suscripción recurrente por plantillas etiquetadas como "Análisis IA" (y prometer en `SettingsScreen.js` "alternativas más limpias" ya gratuitas) expone a rechazo en App Store y conversión mínima.

**3. Riesgo regulatorio y exceso de funciones sin infraestructura.** `computeChileanSeals()` en `AIService.js` aplica umbrales de la Ley 20.606 sin validar si hubo nutrientes añadidos (penalizando frutos secos naturales puros), mientras `app.json` y `AIService.js` hablan de "diagnósticos", contradiciendo `LegalScreen.js`. Por último, construir *Mi Casa* y rachas (`HabitService.js`) solo en `AsyncStorage`, sin respaldo en nube ni analítica ni telemetría de errores, hace perder todo al cambiar de celular y deja al equipo ciego ante la tasa real de escaneos fallidos.

---

### 2. The First Principles Thinker (`first-principles`, board `#11`, Response B)
*Timestamp: `2026-12-07 15:11:43`*

**No está lista: SaludAppble resuelve un problema importado, no el problema real del consumidor chileno.**

La app hereda cuatro supuestos de un clon de Yuka que fallan al cuestionarlos de raíz:

1. **Recalcular sellos ya visibles.** La Ley 20.606 imprime octágonos negros gigantes en el envase. Abrir la cámara para que `AIService.computeChileanSeals` calcule lo mismo añade fricción a un dato legible en un segundo.
2. **Escanear códigos sin catálogo real.** `OnboardingScreen.js` promete «escanea cualquier etiqueta», pero solo lee EAN contra APIs incompletas en Chile (OpenFoodFacts/OpenBeautyFacts) y `DailyMedAPI.js`, limitado a UPC/NDC farmacéuticos estadounidenses (`3`/`03`), inútil para OTC registrados en el ISP. Sin lectura visual de ingredientes, el usuario choca con «sin resultados». Para tapar ese vacío, `VerifiedService.js` mezcla 10 marcas extranjeras (Native, RXBAR, Hu) con 24 productos locales de códigos secuenciales ficticios (`...001011` a `...024034`) y marcas inventadas (*DermaBarrera*, *Botánica Pura*, *Oris Mineral*) que `SwapService.js` sugiere comprar en el pasillo.
3. **Unificar cuatro industrias sin hábito.** Meter snacks, sérums, creatina e ibuprofeno en un puntaje 0–100 (`HabitService.js`) y apostar la retención a rachas semanales y despensa manual («Mi Casa») confunde una consulta puntual con una rutina diaria.
4. **Cobrar por una pestaña redundante.** `isPremium` solo bloquea `AIAnalysisTab.js`, que sin backend ejecuta las mismas reglas locales (`generateLLMAnalysis`) para parafrasear alertas, sellos e ingredientes ya gratuitos en Salud y Detalles.

**Reconstrucción desde cero:** El dolor real en Chile es lo que los octágonos ocultan: edulcorantes, alérgenos/trazas y químicos INCI en piel sensible o embarazo, más reemplazos disponibles en el retail local. Hay que abandonar el «todo en uno» por EAN, entrar por **foto OCR/visión de etiqueta** (cobertura total desde el día uno), enfocarse en **un solo vertical de dolor agudo** (restricciones clínicas o dermocosmética reactiva) y monetizar soluciones verificables o afiliación real, no una suscripción vacía.

---

### 3. The Expansionist (`expansionist`, board `#7`, Response C)
*Timestamp: `2026-12-07 15:10:24`*

Sí, debe lanzarse ahora, pero dejando de pensarse como un escáner B2C de $4,99/mes. Lo que ya está construido en SaludAppble es la base de una plataforma líder en consumo saludable para toda Hispanoamérica, con tres palancas 10x dramáticamente infravaloradas.

Primera palanca: el negocio millonario está en `SwapService.js` y `VerifiedService.js`. La app ya ejecuta recomendaciones de sustitución con aislamiento estricto de subcategoría y argumentos cuantificados («menos azúcar», «sin sellos», «sin sulfatos») en el momento exacto de máxima intención de compra: frente a la góndola o armando `shoppingList`. Conectar los Smart Swaps y el catálogo verificado (donde ya hay marcas locales como Colun, Quillayes, Vilay, Kombuchacha y Winkler) con enlaces de afiliación a supermercados, farmacias y marketplaces, sumado a un programa pagado de certificación *Clean Label* para marcas emergentes, convierte cada escaneo en comercio y retail media saludable, monetizando al 100% del tráfico y no solo a una minoría de suscriptores.

Segunda palanca: el motor regulatorio y científico (`AIService.js` con Ley 20.606, `IngredientKnowledgeBase.js` con 112 fichas y `DailyInsightService.js`) es la cuña natural para dominar LATAM. Chile exportó el estándar de octógonos a México, Argentina, Perú, Colombia y Uruguay; parametrizar esos umbrales por país desbloquea un mercado de más de 400 millones de hispanohablantes sin referente unificado en alimentos, dermocosmética y suplementos.

Tercera palanca: `HabitService.js` (`Score de Casa`, `swapsLog`, `avoidedRisksTotal`, rachas semanales) cruzado con el perfil de 8 dimensiones (`ProfileService.js`) habilita dos activos gigantes: venta B2B2C a isapres, cajas de compensación y programas de bienestar corporativo con métricas objetivas de prevención, y un *data moat* único sobre sustitución de marcas en góndola. Si además se transforman los resúmenes de `compareProducts.js` («Versus») y `HabitService.js` en tarjetas visuales compartibles por WhatsApp y TikTok con nutricionistas y dermatólogos, SaludAppble puede escalar viralmente con adquisición casi gratuita.

---

### 4. The Outsider (`outsider`, board `#8`, Response A)
*Timestamp: `2026-12-07 15:10:31`*

No está lista para lanzarse ni cobrar. Un comprador común en un pasillo de supermercado chileno se pierde en diez segundos: la app habla en jerga técnica y exige demasiado trabajo antes de responder lo único que importa (“¿me llevo esto o no?”).

Desde el inicio, el onboarding impone tres pantallas antes de dejar escanear y mezcla alimentos, cosméticos y suplementos con siglas ajenas a la góndola (“INCI”, “OTC”, “OpenFDA”). Primero pide activar un perfil (“Diabético”, “Sin gluten”, “Embarazo”) prometiendo alertas, pero en la pantalla siguiente advierte “Solo uso orientativo” y manda a revisar el envase físico. Se quiebra la confianza antes del primer escaneo.

Al entrar, la portada parece cinco apps pegadas: buscador, botón de cámara, “Mi Casa · Armar despensa”, “VS” y “Comparar”, “Mito vs Ciencia”, tarjetas con “Verified” en inglés y “Nutri A”. En Chile la gente entiende los sellos negros del MINSAL, no el Nutri-Score europeo ni un críptico “NOVA 4”. En la ficha de un producto compiten cinco señales a la vez: puntaje /100 (“Bueno” arriba, “Recomendado” abajo), “NUTRI”, “NOVA”, octógonos y notas /5. Debajo se apilan “Despensa”, “Lista”, “VS” y un “Compartir” duplicado con el encabezado, más “Favoritos” y botones confusos como “Toca para VS” o “Lo reemplacé”.

La sección “Mi Casa” convierte ir al súper en tarea doméstica: cuatro subpestañas (“Despensa”, “Lista”, “Progreso”, “Historial”), “Score de Casa”, “Score del Carro”, “Racha semanal”, “Micro-reto semanal” y “Swaps”. Nadie quiere mantener un inventario virtual para elegir un yogur.

El cobro tampoco se sostiene: la pestaña “IA” corta con un muro ciego de jerga (“Impacto metabólico y sodio”, “Compatibilidad dérmica”, y detrás “Clean Label”) sin vista previa, y en Ajustes promete desbloquear “alternativas más limpias” que ya son gratis. Antes de escalar, toca recortar el ruido y resolver la compra en tres segundos.

---

### 5. The Executor (`executor`, board `#9`, Response D)
*Timestamp: `2026-12-07 15:11:03`*

**Veredicto: NO está lista para lanzarse ni escalar hoy.** El código compila, pero tiene tres bloqueos operativos inmediatos que frenan tienda, confianza y caja desde el día uno.

**Bloqueos concretos en el repo:**
1. **Monetización desconectada y sin gatillo de pago:** No existe `.env`, `EXPO_PUBLIC_RC_APPLE_KEY`/`GOOGLE_KEY` están vacías en `.env.example`, y `eas.json` deja `submit.production.ios: {}` vacío. Además, el único paywall vive en `AIAnalysisTab.js` bloqueando texto determinista local (`AIService.js`, pues `EXPO_PUBLIC_AI_API_URL` no tiene backend) que repite alertas y sellos ya gratuitos en `ProductDetailsScreen.js`. Peor: `RevenueCatService.js` activa `devProOverride` en `__DEV__` (ocultando el embudo real) y usa `ENTITLEMENT_ID = 'Saludappble Pro'` (riesgo de descalce por minúscula).
2. **Catálogo inventado y callejón sin salida en góndola:** En `VerifiedService.js`, 24 de 34 ítems fallan el dígito EAN-13 y los 24 locales (`verified_011`–`034`) usan códigos secuenciales inventados (`...001011`–`024034`) más marcas ficticias (*DermaBarrera*, *Puro Té Botánico*) sin foto. Cuando un `780` real falla en OpenFoodFacts/OpenBeautyFacts —y `DailyMedAPI.js` solo lee UPC/NDC de EE.UU.— `ProductDetailsScreen.js` (`not_found`) solo ofrece "Reintentar", sin captura de etiqueta, tras consultar tres APIs en serie (`ProductService.js`).
3. **Cero observabilidad ni QA real:** `npm run ts:check` es cosmético (35 archivos en `src/` son `.js` sin `checkJs`), `StressTest.js` no tiene runner, no hay CI ni Sentry/PostHog, y `package.json` arrastra `nativewind`/`react-native-paper` sin uso exigiendo `--legacy-peer-deps`.

**Plan lunes a viernes (congelar features nuevas):**
- **Lun–Mar:** Escanear 100 códigos `780` reales en Lider/Jumbo (Valdivia) con build preview para medir cobertura real. Purgar SKUs ficticios de `VerifiedService.js` y cargar 30 productos chilenos reales con EAN-13 válido.
- **Mié–Jue:** Montar endpoint mínimo (`EXPO_PUBLIC_AI_API_URL`) con foto-OCR de etiqueta para rescatar `not_found`, mover el paywall a ese análisis + comparador/swaps tras límite gratuito, y cablear Sentry, PostHog y llaves RevenueCat en EAS.
- **Vie:** Lanzar beta en TestFlight y Play `internal` con 50 usuarios chilenos; solo escalar si >80% de escaneos resuelven y >3% inicia trial.

---

## Fase 2: Revisión Cruzada Ciega (A–E)

Las cinco respuestas de la Fase 1 fueron anonimizadas en orden aleatorizado como `Response A`–`Response E` y evaluadas a ciegas por cinco revisores independientes bajo tres preguntas fijas: (1) respuesta más fuerte, (2) mayor punto ciego y (3) qué omitieron todas las cinco respuestas.

### Tabla de Correspondencia (Anonimización A–E)

| Letra Anónima | Asesor | Agente | Board Seq |
| :---: | :--- | :--- | :---: |
| **Response A** | The Outsider | `outsider` | `#8` |
| **Response B** | The First Principles Thinker | `first-principles` | `#11` |
| **Response C** | The Expansionist | `expansionist` | `#7` |
| **Response D** | The Executor | `executor` | `#9` |
| **Response E** | The Contrarian | `contrarian` | `#10` |

### Revisión #17 — `peer-expansionist` (Peer Reviewer #3 · Lente de Oportunidad Estratégica / Upside)
*Timestamp: `2026-12-07 15:14:23`*

1. **Más fuerte: B.** Conecta el diagnóstico técnico con la verdadera oportunidad en Chile: la Ley 20.606 comoditizó los sellos, pero dejó al consumidor ciego ante edulcorantes, alérgenos y químicos INCI. Pivotar a foto-OCR elimina el cuello de botella de catálogos y da cobertura inmediata en LATAM; enfocar un vertical de dolor agudo y monetizar reemplazos reales en retail ofrece mucho mayor potencial que una suscripción genérica.

2. **Mayor punto ciego: C.** Recomienda lanzar hoy y proyecta retail media, certificación *Clean Label* y B2B2C sobre activos rotos: pasa por alto los códigos ficticios, marcas inventadas, escaneos fallidos en góndola y falta de volumen para negociar con isapres o supermercados. Además, cobrar certificaciones a marcas destruye la independencia que sostiene la confianza del usuario.

3. **Omitido por las cinco:** La competencia sustituta de la IA multimodal gratuita (ChatGPT, Gemini, Meta AI en WhatsApp), que ya lee etiquetas sin instalar otra app, y el **precio/presupuesto en góndola**. Sin cruzar salud con precio y stock real local —y sin validar el costo por escaneo IA frente al bajo ARPU en LATAM—, ni el pivote a OCR garantiza un foso defendible.

---

### Revisión #18 — `peer-executor` (Peer Reviewer #5 · Lente de Ejecución y Despacho Real)
*Timestamp: `2026-12-07 15:14:29`*

1. **Más fuerte: D.** Única enfocada en despacho real: identifica bloqueos operativos concretos (sin `.env`, RevenueCat y `eas.json` vacíos, `devProOverride`, `ts:check` cosmético) y fija un plan de 5 días con validación en góndola real y umbrales claros (>80% resolución, >3% trial). B acierta en tesis, pero D obliga a probar en terreno antes de reconstruir.

2. **Mayor punto ciego: C.** Confunde maquetas locales con activos escalables. Propone lanzar ya y apilar retail media, certificaciones, expansión LATAM y B2B2C a isapres sobre EAN inválidos, marcas inventadas y sin backend ni cobro conectado. Un equipo pequeño fracasa al perseguir cuatro negocios antes de resolver un escaneo fiable.

3. **Omitido por todas:**
- **Economía y abuso de OCR:** B y D sugieren visión en nube sin medir costo por escaneo frente al ARPU chileno ni frenar abuso en un endpoint sin autenticación.
- **Conectividad en pasillo:** La mala señal en supermercados rompe flujos dependientes de APIs en vivo sin estrategia offline.
- **Churn natural y privacidad clínica:** Quien aprende sus productos habituales cancela la suscripción; además, enviar perfiles médicos a IA exige cumplir Ley 21.719 y reglas Health de tiendas.

---

### Revisión #19 — `peer-outsider` (Peer Reviewer #4 · Lente de Comprador Cotidiano / Ojos Frescos)
*Timestamp: `2026-12-07 15:14:42`*

1. **Más fuerte: B.** Ataca el núcleo desde la vida real en Chile: los octógonos negros ya vienen en el envase, así que escanear para recalcularlos no aporta valor. Además expone el fracaso en góndola (códigos sin resultado, API farmacéutica estadounidense y marcas inventadas) y apunta a lo que el envase sí oculta —edulcorantes, alérgenos y químicos cosméticos—, con foto OCR y foco en un solo dolor.

2. **Mayor punto ciego: C.** Propone lanzar ya y escalar a LATAM, retail media e isapres ignorando que falla en los primeros 30 segundos de pasillo. Trata como activo comercial un catálogo de 34 ítems mayormente ficticios o sin foto, ignora los escaneos fallidos y asume rachas y compras por afiliados sin confianza ni uso real.

3. **Omitido por todas:** El **precio** (un reemplazo "más sano" al doble de valor no sirve en Chile), el **contexto de compra** (mala señal móvil dentro del súper sin modo offline y compras online sin código físico) y el **sustituto gratuito**: hoy cualquiera consulta la foto de una etiqueta gratis en ChatGPT o Gemini, debilitando cobrar suscripción por IA.

---

### Revisión #20 — `peer-principles` (Peer Reviewer #2 · Lente de Primeros Principios / Causa Raíz)
*Timestamp: `2026-12-07 15:14:47`*

1. **Más fuerte: B.** Es la única que ataca la premisa raíz, no solo síntomas o bugs: en Chile los octógonos ya están en el envase, un escáner EAN sin catálogo local fracasa y forzar rachas o despensa en cuatro verticales confunde consulta puntual con hábito. De ahí deriva una redefinición coherente: OCR de ingredientes en un solo vertical de dolor agudo.

2. **Mayor punto ciego: C.** Recomienda lanzar hoy y proyecta retail media, certificación paga y un *data moat* B2B2C sobre activos inexistentes: `VerifiedService` mezcla códigos ficticios con marcas inventadas, `HabitService` vive solo en `AsyncStorage` sin backend ni telemetría, y cobrar certificación a marcas destruye la independencia editorial.

3. **Omitido por todas:**
- **Economía unitaria:** B y D proponen OCR/IA sin contrastar costo por escaneo y comisiones contra la baja disposición a pagar en LATAM.
- **Datos sensibles y falsos negativos:** enviar perfiles médicos (celiaquía, diabetes, embarazo) a IA activa la Ley 21.719 y conlleva riesgo clínico si una reformulación o error OCR omite un alérgeno.
- **Señal en pasillo:** sin inferencia local, la mala cobertura en supermercados rompe el flujo.

---

### Revisión #21 — `peer-contrarian` (Peer Reviewer #1 · Lente Escéptico / Foco en Riesgos)
*Timestamp: `2026-12-07 15:14:51`*

1. **E** es la más fuerte. Une evidencia concreta del código con riesgos existenciales que ninguna otra integra: exposición ante SERNAC por marcas ficticias y fichas no oficiales en `VerifiedService.js`, rechazo en tiendas por "IA" determinista y menciones a "diagnósticos", bug legal en `computeChileanSeals()` (ignora nutrientes añadidos bajo Ley 20.606) y pérdida de datos en `AsyncStorage` sin telemetría. A diferencia de D, no propone parches de cinco días ante fallas estructurales.

2. **C** tiene el mayor punto ciego: pide lanzar ya y proyecta un negocio 10x (afiliación, retail media, isapres, LATAM) sobre un prototipo sin backend, catálogo ficticio y cobertura rota. Además, omite un conflicto de interés letal: cobrar certificaciones *Clean Label* o comisiones destruye la neutralidad del veredicto.

3. **Omitido por las cinco:**
- **Ley 21.719 (datos sensibles):** perfilar diabetes, embarazo o alergias y enviarlo a IA externa, analítica o isapres crea grave riesgo legal.
- **Economía unitaria y sustitutos:** costos de OCR/LLM y CAC frente a baja disposición a pagar, comisiones de tiendas (15–30%) y foto gratis en ChatGPT/Gemini.
- **Falsos negativos y señal en pasillo:** reformulaciones en bases abiertas arriesgan daño a alérgicos/celíacos y la mala cobertura en supermercados rompe flujos online.

---

## Fase 3: Veredicto Final del Chairman (`chairman`, board `#23`)
*Timestamp: `2026-12-07 15:18:28`*

## Veredicto del Consejo: SaludAppble

### Donde el Consejo Coincide
Cuatro de los cinco asesores (**The First Principles Thinker**, **The Contrarian**, **The Executor** y **The Outsider**) concluyen sin rodeos que **SaludAppble NO está lista para lanzarse, crecer ni cobrar hoy**, y convergen de forma independiente en seis fallas estructurales verificadas en el código:

* **Catálogo "Verified" ficticio que destruye confianza y expone a SERNAC:** `VerifiedService.js` —motor de las recomendaciones de `SwapService.js`— tiene solo 34 ítems; 24 de ellos (`verified_011`–`034`) carecen de foto, usan EAN-13 fabricados secuencialmente (`...001011`–`...024034`, 24/34 con dígito verificador inválido) y mezclan **marcas inventadas** (*DermaBarrera*, *Oris Mineral*, *Botánica Pura*, *Puro Té Botánico*) con fichas no oficiales bajo marcas reales (Colun, Quillayes, Vilay).
* **Cobertura rota y callejón sin salida en góndola chilena:** `ProductService.js` encadena APIs abiertas (OpenFoodFacts/OpenBeautyFacts) incompletas para códigos `780` de Chile, y cuando fallan, `ProductDetailsScreen.js` (`not_found`) solo ofrece "Reintentar", sin OCR de etiqueta ni carga comunitaria. La vertical de medicamentos OTC es inviable: `DailyMedAPI.js` solo lee códigos NDC/UPC estadounidenses (`3`/`03`), no productos registrados en el ISP.
* **Paywall roto, redundante y con alto riesgo de rechazo en tiendas:** Operativamente está desconectado (sin `.env`, llaves de RevenueCat vacías en `.env.example`, `submit.production.ios: {}` vacío en `eas.json`, `devProOverride` ocultando el embudo y `ENTITLEMENT_ID = 'Saludappble Pro'` propenso a descalce). En valor, el único bloqueo `isPremium` está en `AIAnalysisTab.js`: sin backend (`EXPO_PUBLIC_AI_API_URL` vacío), `generateLLMAnalysis()` en `AIService.js` corre reglas deterministas locales que parafrasean alertas y sellos ya gratuitos. Además, `SettingsScreen.js` promete desbloquear "alternativas más limpias" que ya son gratis, y `app.json`/`AIService.js` mencionan **"diagnósticos"**, contradiciendo `LegalScreen.js`.
* **Premisa desalineada y sobrecarga cognitiva ("cinco apps pegadas"):** Mezclar alimentos, dermocosmética, suplementos y OTC bajo un puntaje `/100`, con jerga ajena al pasillo chileno (`INCI`, `OTC`, `OpenFDA`, `Nutri-Score`, `NOVA 4`, `Clean Label`), onboarding de 3 pantallas que pide perfil médico y enseguida se desdice ("Solo uso orientativo"), más la gamificación de "Mi Casa" (`HabitService.js`: despensa virtual, Score de Casa, rachas), convierte una decisión de 3 segundos en tarea doméstica.
* **Bug legal en el cálculo de sellos:** `computeChileanSeals()` en `AIService.js` aplica umbrales de la Ley 20.606 sin verificar si hubo nutrientes añadidos, penalizando alimentos naturales puros como frutos secos.
* **Ceguera operativa y pérdida de datos:** Todo vive en `AsyncStorage` (se borra al cambiar de equipo), sin backend, sin Sentry ni PostHog, sin CI ni chequeo real de tipos (`npm run ts:check` ignora 35 archivos `.js` sin `checkJs`), dejando al equipo sin saber cuántos escaneos fallan realmente.

### Donde el Consejo Choca
La deliberación dejó cuatro fracturas genuinas que reflejan decisiones estratégicas incompatibles:

* **Lanzar ya y girar el negocio vs. validar en 5 días vs. reconstruir de raíz:**
  * **The Expansionist** sostiene que debe lanzarse ahora dejando atrás el SaaS de $4,99/mes para monetizar 100% del tráfico vía afiliación/retail media, certificaciones *Clean Label* pagas, B2B2C a isapres y expansión LATAM sobre la Ley 20.606.
  * **The Executor** rechaza tanto lanzar así como reconstruir en abstracto: propone congelar features, auditar 100 códigos `780` en supermercado, purgar SKUs falsos, añadir OCR mínimo para `not_found`, cablear analítica/pagos y lanzar beta cerrada en 5 días con metas duras (`>80%` resolución, `>3%` trial).
  * **The First Principles Thinker** y **The Contrarian** descartan el parche de 5 días: si en Chile los octógonos negros ya están impresos en el envase, mejorar un clon de Yuka por código de barras solo optimiza un problema importado que no genera retención.
* **Plataforma multi-categoría vs. un único vertical de dolor agudo:**
  * **The Expansionist** ve la convergencia de alimentos, dermocosmética y suplementos con perfil de 8 dimensiones como el diferenciador para 400M de hispanohablantes.
  * **The First Principles Thinker** y **The Outsider** argumentan que cubrir 4 industrias dispares destruye foco, cobertura y claridad; solo un dolor agudo que el envase oculta (p. ej. piel reactiva/INCI o edulcorantes/alérgenos) justifica abrir una app dedicada.
* **Monetización comercial (B2B/afiliación/certificaciones) vs. independencia editorial y freemium:**
  * **The Expansionist** apuesta por cobrar certificaciones *Clean Label* a marcas, comisiones de afiliación y licencias a isapres usando métricas de `HabitService.js`.
  * **The Contrarian**, **The First Principles Thinker** y la revisión cruzada advierten que cobrar a marcas por sellos o sesgar reemplazos mata la neutralidad editorial (el único activo de confianza) y que comercializar perfiles de salud choca con la regulación de datos sensibles. Por otro lado, **The Executor** defiende mover el paywall freemium a OCR + comparador, mientras **The Outsider** cuestiona que exista disposición a pagar una mensualidad en Chile.
* **Retención por hábito ("Mi Casa" y rachas) vs. utilidad puntual:**
  * **The Expansionist** considera `HabitService.js` el motor de retención y *data moat* de sustitución en góndola.
  * **The Outsider** y **The First Principles Thinker** sostienen que comprar productos de consumo es una consulta puntual en pasillo, no un hábito diario gamificable.

### Puntos Ciegos que Detectó el Consejo
La revisión cruzada ciega expuso el mayor punto ciego individual y **siete riesgos críticos que los cinco asesores pasaron por alto en su análisis inicial**:

* **El mayor punto ciego individual (5/5 unánime contra The Expansionist):** Todos los revisores —incluido el par del propio perfil Expansionist— coincidieron en que proyectar retail media, B2B2C a isapres y expansión LATAM sobre 24 SKUs ficticios, `AsyncStorage` sin backend y cero volumen confunde una maqueta con un activo escalable, además de pasar por alto el **conflicto de interés letal** de cobrar certificaciones *Clean Label* a las mismas marcas que se evalúan. En contraste, **The First Principles Thinker** recibió el mayor respaldo ciego (3/5 votos) por atacar la premisa raíz.
* **Sustitutos gratuitos de IA multimodal:** Ningún asesor inicial midió la competencia real hoy en el bolsillo del usuario: cualquiera puede tomar una foto de ingredientes gratis en **ChatGPT, Gemini o Meta AI en WhatsApp** sin instalar otra app ni pagar suscripción. Un simple pivote a "foto OCR + LLM" no crea foso defensivo.
* **Precio en góndola y compra online:** Recomendar un reemplazo "más limpio" al doble de precio o sin stock local es inútil para el presupuesto chileno; además, el diseño actual ignora el canal de compra online, donde no existe código de barras físico que escanear.
* **Mala señal móvil dentro de supermercados:** La cobertura deficiente en pasillos rompe tanto las llamadas API encadenadas (`ProductService.js`) como el OCR en la nube si no existe inferencia local/offline.
* **Economía unitaria y abuso del endpoint OCR/IA:** **The First Principles Thinker** y **The Executor** propusieron visión/OCR en la nube sin modelar costo por escaneo + comisiones de Apple/Google (15–30%) + CAC frente a la baja disposición a pagar en LATAM, ni cómo frenar abuso en un endpoint sin autenticación.
* **Ley 21.719 (datos sensibles) y responsabilidad por falsos negativos:** Recolectar condiciones clínicas (diabetes, celiaquía, alergias, embarazo) y enviarlas a IA externa, analítica o isapres activa exigencias estrictas de la nueva Ley 21.719 y políticas *Health* de tiendas. Peor aún: una reformulación no actualizada en bases abiertas o un error de OCR que omita un alérgeno o traza de gluten crea riesgo real de daño físico y responsabilidad legal.
* **Churn estructural por "graduación":** Incluso si la app funciona perfecto, cuando el usuario aprende sus 20–30 productos recurrentes deja de escanear y cancela una suscripción mensual.

### La Recomendación
**Frena el lanzamiento, congela toda nueva funcionalidad y redefine SaludAppble antes de invertir un peso más en tiendas, backend o marketing.** No intentes parchear este clon multi-categoría de Yuka para salir a cobrar $4,99/mes, y descarta de plano vender certificaciones pagas a marcas o datos clínicos a isapres.

La única tesis defendible frente a los octógonos chilenos y frente a ChatGPT gratis es **recortar radicalmente a UN solo vertical de dolor agudo donde el envase sea ilegible, el error cueste caro y el valor diferencial sea la velocidad local con precio real: Dermocosmética y Cuidado Personal en Chile (INCI + compatibilidad de rutina + reemplazos reales con precio en farmacias/tiendas locales).**

Por qué dermocosmética vence a alimentos genéricos y a OTC como primer producto:
* **Cero competencia del envase:** En Chile no existen octógonos negros en cremas, sérums ni bloqueadores; el listado INCI es opaco para casi cualquier comprador.
* **Ticket alto y economía viable:** Un producto cuesta $12.000–$45.000 CLP; evitar una mala compra o encontrar una alternativa limpia más barata paga el valor de la app en un solo uso y soporta afiliación transparente con farmacias/retail chileno sin necesidad de cobrar a marcas.
* **Menor riesgo clínico-legal y mejor contexto de señal:** Evita el riesgo vital y regulatorio (Ley 21.719 / responsabilidad por falsos negativos) de prometer seguridad a celíacos, diabéticos o alérgicos en supermercados sin señal; además, el usuario investiga skincare tanto en casa/online como en tienda.

**Rediseño concreto (Antes → Después):**
* **Posicionamiento:**
  * *Antes:* "Escáner todo-en-uno de alimentos, cosméticos, suplementos y medicamentos OTC con IA, puntaje /100, Nutri-Score, NOVA, sellos, despensa y rachas por $4,99/mes."
  * *Después:* "Saca foto a los ingredientes de cualquier producto de skincare en 3 segundos: te decimos qué irritantes trae para tu piel y qué alternativa limpia cuesta igual o menos hoy en Chile."
* **Alcance y poda inmediata:**
  * **Eliminar:** Medicamentos OTC (`DailyMedAPI.js`), alimentos y cálculo de Ley 20.606 (mientras no sea el vertical principal), los 24 SKUs y marcas ficticias de `VerifiedService.js`, "Mi Casa" / despensa / rachas (`HabitService.js`), Nutri-Score, NOVA, jerga técnica y toda palabra de "diagnósticos" (`app.json`, `AIService.js`). Apagar el falso paywall de `AIAnalysisTab.js`.
* **Flujo y arquitectura defendible frente a ChatGPT gratis:**
  * **Entrada directa a cámara/texto (0 onboarding médico):** Foto de lista INCI (o búsqueda por nombre para compras online) procesada con **OCR + diccionario de ingredientes corriendo 100% en el dispositivo** (costo marginal $0 por escaneo, funciona sin señal y sin enviar datos sensibles a terceros).
  * **Foso real (lo que ChatGPT no entrega en 3 segundos):** Un catálogo pequeño pero 100% verificado (50–100 productos reales con precio referencial y enlace real a farmacias/tiendas chilenas) + chequeo de incompatibilidades contra los 3–5 productos que el usuario ya usa en su rutina.
  * **Monetización honesta y resistente al churn:** Enlaces de afiliación transparentes a retail/farmacias (jamás alteran el veredicto editorial) complementados con un **pase anual económico o compra única** por análisis de rutina completa —nunca una suscripción mensual por texto determinista.

### La Única Cosa que Hacer Primero
**Ejecuta en las próximas 48 horas una prueba "Mago de Oz" por WhatsApp con 20 compradores reales en Chile (sin escribir una sola línea de código ni tocar el repo):** recluta a 10 personas que compren dermocosmética/piel sensible y a 10 que hagan compras semanales de supermercado, pídeles que te envíen foto de la etiqueta de 3 productos que estén por comprar o tengan en casa, y respóndeles en menos de un minuto con el nuevo producto simulado: **veredicto en 3 líneas sobre lo que el envase oculta + 1 alternativa real disponible hoy en Chile con su precio exacto en CLP y enlace real de compra** (usando tu base de ingredientes y búsqueda manual de stock/precio). Al cierre, compáralo explícitamente con usar ChatGPT gratis o mirar los octógonos y mide acción real (clic al reemplazo y si pagarían un pase anual o lo compartirían).

* **Criterio de SEGUIR (y reconstruir SOLO ese vertical con OCR on-device):** En al menos uno de los dos grupos, **≥6 de 10** descubre un ingrediente problemático relevante que no percibió en el envase, **≥4 de 10** elige o hace clic efectivamente en la alternativa propuesta *viendo su precio real en pesos*, y declara un motivo concreto para volver a usarlo antes de su próxima compra en lugar de abrir ChatGPT.
* **Criterio de PIVOTAR / FRENAR:** Si en ambos grupos la reacción dominante es "esto ya lo veo en los sellos o se lo pregunto gratis a ChatGPT" o rechazan sistemáticamente el reemplazo por precio/disponibilidad, **no reconstruyas una app B2C de escaneo**: habrás evitado meses de ingeniería y capital en una categoría comoditizada.
