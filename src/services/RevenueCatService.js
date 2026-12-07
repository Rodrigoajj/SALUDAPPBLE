import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEV_PRO_KEY = '@saludappble_dev_pro_override';

const isDevEnvironment = () => typeof __DEV__ !== 'undefined' && Boolean(__DEV__);

const API_KEYS = {
  apple: (process.env.EXPO_PUBLIC_RC_APPLE_KEY || '').trim(),
  google: (process.env.EXPO_PUBLIC_RC_GOOGLE_KEY || '').trim(),
};

export const ENTITLEMENT_ID = 'Saludappble Pro';
export { DEV_PRO_KEY };

class RevenueCatService {
  constructor() {
    this.isInitialized = false;
    this.isPremium = false;
    this.devProOverride = false;
    this._devProLoaded = false;
    this.customerInfo = null;
    this.Purchases = null;
    this.statusListeners = new Set();
    this._configurePromise = null;
    this._customerInfoListenerAttached = false;
  }

  _getApiKeyForPlatform() {
    if (Platform.OS === 'ios') {
      return (process.env.EXPO_PUBLIC_RC_APPLE_KEY || API_KEYS.apple || '').trim();
    }
    if (Platform.OS === 'android') {
      return (process.env.EXPO_PUBLIC_RC_GOOGLE_KEY || API_KEYS.google || '').trim();
    }
    return '';
  }

  _hasActiveProEntitlement(customerInfo) {
    const activeEntitlements = customerInfo?.entitlements?.active;
    if (!activeEntitlements || typeof activeEntitlements !== 'object') {
      return false;
    }

    // Exact canonical match first
    const exactMatch = activeEntitlements[ENTITLEMENT_ID];
    if (exactMatch && exactMatch.isActive !== false) {
      return true;
    }

    // Case-insensitive fallback (handles 'SaludAppble Pro' vs 'Saludappble Pro')
    const normalizedTarget = ENTITLEMENT_ID.trim().toLowerCase();
    return Object.entries(activeEntitlements).some(
      ([key, entitlement]) =>
        Boolean(entitlement) &&
        entitlement.isActive !== false &&
        String(key).trim().toLowerCase() === normalizedTarget
    );
  }

  _notifyListeners() {
    const effectivePremium = this.isUserPremium;
    this.statusListeners.forEach((listener) => {
      try {
        listener(effectivePremium, this.customerInfo);
      } catch (err) {
        if (isDevEnvironment()) {
          console.warn('[RevenueCat] Status listener error:', err?.message || err);
        }
      }
    });
  }

  addStatusListener(fn) {
    if (typeof fn !== 'function') {
      return () => {};
    }
    this.statusListeners.add(fn);
    return () => {
      this.statusListeners.delete(fn);
    };
  }

  async _loadDevProOverride() {
    if (!isDevEnvironment()) {
      this.devProOverride = false;
      this._devProLoaded = true;
      return false;
    }

    const previousEffective = this.isUserPremium;
    try {
      const stored = await AsyncStorage.getItem(DEV_PRO_KEY);
      if (stored === 'true') {
        this.devProOverride = true;
      } else if (stored === 'false') {
        this.devProOverride = false;
      } else {
        // Default to Pro enabled in __DEV__ when native RevenueCat is unavailable (e.g. Expo Go)
        this.devProOverride = !this.Purchases;
      }
    } catch (_err) {
      this.devProOverride = !this.Purchases;
    } finally {
      this._devProLoaded = true;
    }

    if (this.isUserPremium !== previousEffective) {
      this._notifyListeners();
    }

    return this.devProOverride;
  }

  async setDevProOverride(enabled) {
    if (!isDevEnvironment()) {
      this.devProOverride = false;
      return false;
    }

    const nextValue = Boolean(enabled);
    this.devProOverride = nextValue;
    this._devProLoaded = true;

    try {
      await AsyncStorage.setItem(DEV_PRO_KEY, nextValue ? 'true' : 'false');
    } catch (err) {
      console.warn('[RevenueCat] Failed to persist dev Pro override:', err?.message || err);
    }

    this._notifyListeners();
    return this.isUserPremium;
  }

  async configure() {
    if (this.isInitialized) return;
    if (this._configurePromise) return this._configurePromise;

    this._configurePromise = (async () => {
      try {
        if (Platform.OS === 'web') {
          if (isDevEnvironment()) {
            console.warn('[RevenueCat] Web platform detected; native IAP disabled.');
          }
          this.Purchases = null;
        } else {
          const apiKey = this._getApiKeyForPlatform();
          if (!apiKey) {
            if (isDevEnvironment()) {
              console.warn(
                `[RevenueCat] Missing API key for platform "${Platform.OS}". Set EXPO_PUBLIC_RC_APPLE_KEY / EXPO_PUBLIC_RC_GOOGLE_KEY.`
              );
            }
            this.Purchases = null;
          } else {
            try {
              const purchasesModule = require('react-native-purchases');
              const Purchases = purchasesModule?.default || purchasesModule;
              const LOG_LEVEL = purchasesModule?.LOG_LEVEL;

              if (!Purchases || typeof Purchases.configure !== 'function') {
                if (isDevEnvironment()) {
                  console.warn('[RevenueCat] Native module unavailable (e.g. Expo Go).');
                }
                this.Purchases = null;
              } else {
                if (LOG_LEVEL && typeof Purchases.setLogLevel === 'function') {
                  Purchases.setLogLevel(isDevEnvironment() ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
                }

                Purchases.configure({ apiKey });
                this.Purchases = Purchases;

                if (
                  !this._customerInfoListenerAttached &&
                  typeof this.Purchases.addCustomerInfoUpdateListener === 'function'
                ) {
                  this.Purchases.addCustomerInfoUpdateListener((info) => {
                    this.handleCustomerInfo(info);
                  });
                  this._customerInfoListenerAttached = true;
                }

                await this.checkSubscriptionStatus();
              }
            } catch (error) {
              if (isDevEnvironment()) {
                console.warn(
                  '[RevenueCat] Initialization failed (likely running without native binary):',
                  error?.message || error
                );
              }
              this.Purchases = null;
            }
          }
        }

        await this._loadDevProOverride();
        this.isInitialized = true;
      } finally {
        this._configurePromise = null;
      }
    })();

    return this._configurePromise;
  }

  async checkSubscriptionStatus() {
    if (!this.Purchases) {
      return this.isUserPremium;
    }

    try {
      const customerInfo = await this.Purchases.getCustomerInfo();
      return this.handleCustomerInfo(customerInfo);
    } catch (error) {
      if (isDevEnvironment()) {
        console.warn('[RevenueCat] Failed to fetch customer info:', error?.message || error);
      }
      return this.isUserPremium;
    }
  }

  handleCustomerInfo(customerInfo) {
    this.customerInfo = customerInfo || null;
    const previousEffective = this.isUserPremium;
    const nextPremium = this._hasActiveProEntitlement(customerInfo);
    this.isPremium = nextPremium;

    if (previousEffective !== this.isUserPremium) {
      this._notifyListeners();
    }

    return this.isUserPremium;
  }

  async getOfferings() {
    if (!this.Purchases) {
      return isDevEnvironment() ? this.getDevMockOfferings() : [];
    }

    try {
      const offerings = await this.Purchases.getOfferings();
      const packages = offerings?.current?.availablePackages;
      if (Array.isArray(packages) && packages.length > 0) {
        return packages;
      }
      return [];
    } catch (error) {
      if (isDevEnvironment()) {
        console.warn('[RevenueCat] Failed to fetch offerings:', error?.message || error);
      }
      return [];
    }
  }

  getDevMockOfferings() {
    return [
      {
        identifier: '$rc_monthly',
        packageType: 'MONTHLY',
        product: {
          priceString: '$4.99',
          title: 'SaludAppble Pro Mensual (Vista previa Dev)',
          description: 'Acceso completo a análisis profundo y perfil personalizado',
        },
      },
      {
        identifier: '$rc_annual',
        packageType: 'ANNUAL',
        product: {
          priceString: '$39.99',
          title: 'SaludAppble Pro Anual (Vista previa Dev)',
          description: 'Mejor valor anual para tu salud',
        },
      },
    ];
  }

  async presentPaywall() {
    if (!this.Purchases) {
      return {
        success: false,
        unavailable: true,
        error:
          'Las suscripciones solo están disponibles desde la app instalada en App Store o Google Play.',
      };
    }

    try {
      const purchasesUIModule = require('react-native-purchases-ui');
      const RevenueCatUI = purchasesUIModule?.default || purchasesUIModule;
      const PAYWALL_RESULT =
        purchasesUIModule?.PAYWALL_RESULT || RevenueCatUI?.PAYWALL_RESULT;

      if (!RevenueCatUI || typeof RevenueCatUI.presentPaywall !== 'function') {
        return {
          success: false,
          unavailable: true,
          error: 'La pantalla de suscripción no está disponible en este dispositivo.',
        };
      }

      const result = await RevenueCatUI.presentPaywall();

      if (
        result === PAYWALL_RESULT?.PURCHASED ||
        result === PAYWALL_RESULT?.RESTORED ||
        result === 'PURCHASED' ||
        result === 'RESTORED'
      ) {
        const isActive = await this.checkSubscriptionStatus();
        return {
          success: isActive,
          ...(isActive
            ? {}
            : {
                error:
                  'La transacción finalizó, pero la suscripción aún está sincronizándose. Intenta restaurar compras.',
              }),
        };
      }

      if (result === PAYWALL_RESULT?.CANCELLED || result === 'CANCELLED') {
        return { success: false, cancelled: true };
      }

      if (result === PAYWALL_RESULT?.NOT_PRESENTED || result === 'NOT_PRESENTED') {
        return {
          success: false,
          unavailable: true,
          error: 'No se pudo mostrar la oferta de suscripción en este momento.',
        };
      }

      return {
        success: false,
        error: 'No se pudo completar la suscripción. Intenta nuevamente.',
      };
    } catch (error) {
      if (isDevEnvironment()) {
        console.warn('[RevenueCat] presentPaywall error:', error?.message || error);
      }
      return {
        success: false,
        unavailable: !this.Purchases,
        error: error?.message || 'No se pudo abrir la pantalla de suscripción.',
      };
    }
  }

  async presentCustomerCenter() {
    if (!this.Purchases) {
      return {
        success: false,
        unavailable: true,
        error:
          'La gestión de suscripciones solo está disponible en la app instalada desde App Store o Google Play.',
      };
    }

    try {
      const purchasesUIModule = require('react-native-purchases-ui');
      const RevenueCatUI = purchasesUIModule?.default || purchasesUIModule;

      if (!RevenueCatUI || typeof RevenueCatUI.presentCustomerCenter !== 'function') {
        return {
          success: false,
          unavailable: true,
          error: 'El centro de suscripciones no está disponible en este dispositivo.',
        };
      }

      await RevenueCatUI.presentCustomerCenter({
        callbacks: {
          onRestoreCompleted: ({ customerInfo }) => {
            if (customerInfo) {
              this.handleCustomerInfo(customerInfo);
            }
          },
        },
      });

      await this.checkSubscriptionStatus();
      return { success: true };
    } catch (error) {
      if (isDevEnvironment()) {
        console.warn('[RevenueCat] presentCustomerCenter error:', error?.message || error);
      }
      return {
        success: false,
        error: error?.message || 'No se pudo abrir la gestión de suscripción.',
      };
    }
  }

  async purchasePackage(pkg) {
    if (!this.Purchases) {
      return {
        success: false,
        error:
          'Las compras integradas solo están disponibles en la app instalada desde App Store o Google Play.',
      };
    }

    if (!pkg) {
      return {
        success: false,
        error: 'No se seleccionó un plan de suscripción válido.',
      };
    }

    try {
      const { customerInfo } = await this.Purchases.purchasePackage(pkg);
      const isNowPremium = this.handleCustomerInfo(customerInfo);

      if (isNowPremium) {
        return { success: true };
      }

      return {
        success: false,
        error:
          'La compra se registró pero la suscripción aún no figura activa. Usa "Restaurar Compras" para sincronizar.',
      };
    } catch (error) {
      if (error?.userCancelled || error?.code === '1' || error?.code === 1) {
        return { success: false, cancelled: true };
      }

      if (isDevEnvironment()) {
        console.warn('[RevenueCat] purchasePackage error:', error?.message || error);
      }

      return {
        success: false,
        error: error?.message || 'No se pudo completar la compra. Intenta nuevamente.',
      };
    }
  }

  async restorePurchases() {
    if (!this.Purchases) {
      return {
        success: false,
        isPremium: this.isUserPremium,
        error:
          'La restauración de compras solo está disponible en la app instalada desde App Store o Google Play.',
      };
    }

    try {
      const customerInfo = await this.Purchases.restorePurchases();
      const isNowPremium = this.handleCustomerInfo(customerInfo);
      return {
        success: true,
        isPremium: isNowPremium,
      };
    } catch (error) {
      if (isDevEnvironment()) {
        console.warn('[RevenueCat] restorePurchases error:', error?.message || error);
      }
      return {
        success: false,
        isPremium: this.isUserPremium,
        error: error?.message || 'No se pudieron restaurar tus compras. Intenta nuevamente.',
      };
    }
  }

  get isUserPremium() {
    return Boolean(this.isPremium || (isDevEnvironment() && this.devProOverride));
  }

  get isDevProOverride() {
    return Boolean(isDevEnvironment() && this.devProOverride);
  }

  get currentEntitlement() {
    return ENTITLEMENT_ID;
  }

  get isStoreConfigured() {
    return Boolean(this._getApiKeyForPlatform());
  }

  get hasConfiguredApiKey() {
    return this.isStoreConfigured;
  }

  get isConfigured() {
    return Boolean(this.isInitialized && this.Purchases);
  }
}

export default new RevenueCatService();
