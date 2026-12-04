# SaludAppble

SaludAppble is a cross-platform Expo / React Native mobile product-intelligence app for scanning food, beverage, cosmetic, supplement, and OTC medication barcodes and presenting public product data, ingredient safety context, personalized health alerts, and Chilean front-of-pack nutrition seals in a clear Spanish interface.

> **Disclaimer:** SaludAppble aggregates public datasets and deterministic / optional backend-assisted ingredient evaluation rules for informational purposes only. It does not provide medical advice, diagnosis, or treatment.

## Key Features

- **Barcode Scanning & Product Discovery:** Native camera scanner (`expo-camera`) with torch toggle, manual barcode entry modal, and web barcode lookup fallback; name and brand search across food, hygiene/cosmetics, and supplements with recent searches and curated `SaludAppble Verified` recommendations.
- **Personalized Health Profile:** User-configurable dietary, dermatological, and lifestyle filters (Diabetic, Hypertensive, Celiac, Lactose Intolerant, Vegan, Sensitive Skin, Pregnancy, Athlete) that dynamically surface tailored product alerts and recommendations.
- **Chilean MINSAL Warning Seals (Ley 20.606):** Automatic calculation of `ALTO EN CALORÍAS`, `ALTO EN AZÚCARES`, `ALTO EN GRASAS SATURADAS`, and `ALTO EN SODIO` thresholds for solid foods and beverages.
- **Multi-Source Public Data Pipeline:**
  - [Open Food Facts](https://world.openfoodfacts.org/) (v2 API) for foods, beverages, Nutri-Score, NOVA, allergens, and additives
  - [Open Beauty Facts](https://world.openbeautyfacts.org/) (v2 API) for cosmetics and personal-care products
  - [OpenFDA Drug Label API](https://open.fda.gov/) & [DailyMed](https://dailymed.nlm.nih.gov/) for OTC / pharmacy NDC & UPC lookups
  - [Wikipedia](https://es.wikipedia.org/) + curated local Spanish `IngredientKnowledgeBase` for ingredient explanations, risks, and benefits
- **History, Favorites & Offline Cache:** Bounded local LRU product cache, scan history, favorites management, and offline-ready `SaludAppble Verified` entries stored locally with AsyncStorage.
- **Monetization (`SaludAppble Pro`):** RevenueCat integration (`react-native-purchases` & `react-native-purchases-ui`) supporting native Paywalls, Customer Center, entitlement sync, and purchase restoration.
- **In-App Legal & Transparency:** Dedicated Spanish Privacy Policy, Terms of Use (EULA), and Medical Disclaimer / Data Sources screens.

## Architecture Overview

```text
App.tsx                         # Root ErrorBoundary, SafeAreaProvider, AppProvider, NavigationContainer
src/
├── context/AppContext.js       # Global subscription (RevenueCat) + Health Profile & onboarding state
├── navigation/MainNavigator.js # Native Stack (Onboarding, MainTabs, ProductDetails, IngredientDetails, Settings, Legal)
├── screens/
│   ├── OnboardingScreen.js     # 3-step onboarding & initial Health Profile setup
│   ├── SearchScreen.js         # Discovery home, multi-category search & Verified carousel
│   ├── ScanScreen.js           # Focus-aware CameraView scanner, torch, manual barcode modal & web fallback
│   ├── HistoryScreen.js        # Recent scans & Favorites with refresh/clear controls
│   ├── ProductDetailsScreen.js # Hero summary, MINSAL seals, Salud / Detalles / Análisis IA tabs, Favorite & Share
│   ├── IngredientDetailsScreen.js # Ingredient safety badge, local KB + Wikipedia enrichment
│   ├── SettingsScreen.js       # Pro status, Health Profile toggles, legal links & Errejota SpA info
│   └── LegalScreen.js          # Privacy Policy, Terms of Use & Medical Disclaimer
├── components/
│   ├── ProductDetailsTab.js    # Per-100g nutrition table, allergens, additives & interactive ingredient chips
│   ├── AIAnalysisTab.js        # Detailed analysis, Clean Label, critical additives & Pro upgrade paywall
│   └── ErrorBoundary.js        # Graceful runtime crash recovery screen
├── models/Product.js           # Canonical product schema and normalization helpers
├── services/
│   ├── ProductService.js       # Orchestrator: LRU cache, multi-API lookup, search, history & favorites
│   ├── AIService.js            # Rule-based + MINSAL + Health Profile engine & optional backend AI proxy
│   ├── ProfileService.js       # Persistent user Health Profile & onboarding state
│   ├── IngredientKnowledgeBase.js # Curated Spanish ingredient database
│   ├── VerifiedService.js      # Curated SaludAppble Verified catalog
│   ├── RevenueCatService.js    # Production-hardened RevenueCat SDK wrapper
│   ├── RateLimitService.js     # Per-provider API rate limiting
│   ├── WikiService.js          # Cached Wikipedia ingredient lookup
│   └── api/                    # OpenFoodFactsAPI, OpenBeautyFactsAPI, DailyMedAPI (OpenFDA + DailyMed)
└── styles/theme.js             # Design tokens (colors, spacing, radii, shadows, typography)
```

## Local Setup

### Prerequisites

- Node.js 20+ and npm
- Expo CLI (`npx expo`) and EAS CLI (`npm install -g eas-cli`) for store builds
- Xcode (macOS) for iOS Simulator / Android Studio for Android Emulator (optional when using EAS Build or Expo Go)

### Install Dependencies

```bash
npm ci --legacy-peer-deps
```

### Environment Variables

Copy `.env.example` to `.env` for local development:

```bash
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `EXPO_PUBLIC_RC_APPLE_KEY` | For iOS builds | RevenueCat public Apple SDK key (`appl_...`) |
| `EXPO_PUBLIC_RC_GOOGLE_KEY` | For Android builds | RevenueCat public Google SDK key (`goog_...`) |
| `EXPO_PUBLIC_AI_API_URL` | Optional | HTTPS backend proxy URL for cloud AI product analysis (falls back to on-device engine when unset) |

For EAS cloud builds, configure these in Expo/EAS environment variables rather than committing `.env`.

### Run Locally

```bash
# Start Metro bundler
npm start

# Type-check TypeScript entrypoints
npm run ts:check

# Run on web
npm run web
```

## Production Builds & Release

Store configuration lives in `app.json` (bundle ID `com.saludappble.app`, deep-link scheme `saludappble`, non-exempt encryption flag, camera-only permissions with `RECORD_AUDIO` blocked) and `eas.json` (`development`, `preview`, and `production` profiles with auto-incrementing build numbers).

```bash
# Build iOS production IPA for App Store Connect
eas build --platform ios --profile production

# Build Android production App Bundle (.aab) for Google Play
eas build --platform android --profile production

# Export static production web bundle
npx expo export --platform web
```

Preview builds (internal distribution `.apk` / internal iOS) can be triggered with `--profile preview`, and store uploads with `eas submit --platform ios --profile production` or `eas submit --platform android --profile production`.

## About Errejota

SaludAppble is one of the products being developed by **Errejota SpA**, a Chilean software company based in Valdivia.

- Company: https://errejota.tech
- Company verification: https://errejota.tech/company-verification
- Founder: Rodrigo Jimenez
- Founder contact: founder@errejota.tech
- Incorporated: February 2026, Chile

Errejota builds applied-AI software across video editing, product intelligence, messaging and Smart TV. Claude is used extensively in the engineering workflow for architecture, coding, debugging and iteration.
