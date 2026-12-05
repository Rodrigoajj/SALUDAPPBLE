import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import RevenueCatService from '../services/RevenueCatService';
import ProfileService, { DEFAULT_PROFILE } from '../services/ProfileService';
import HabitService, { getIsoWeekKey } from '../services/HabitService';

const FALLBACK_PROFILE = DEFAULT_PROFILE || {
  diabetic: false,
  hypertensive: false,
  celiac: false,
  lactoseIntolerant: false,
  vegan: false,
  sensitiveSkin: false,
  pregnancy: false,
  athlete: false,
};

function createInitialHabitState() {
  const weekKey = getIsoWeekKey(new Date());
  return {
    pantry: [],
    shoppingList: [],
    swapsLog: [],
    weeklyActivity: {},
    monthlyActivity: {},
    baselineHouseScore: null,
    stats: {
      houseScore: null,
      houseScoreDelta: 0,
      cartScore: null,
      currentStreakWeeks: 0,
      bestStreakWeeks: 0,
      recentWeeks: [],
      totalSwaps: 0,
      avoidedRisksTotal: 0,
      pantryCount: 0,
      shoppingPendingCount: 0,
      shoppingCheckedCount: 0,
      weeklyChallenge: {
        id: 'swap_1',
        weekKey,
        title: 'Haz 1 cambio inteligente',
        subtitle: 'Reemplaza 1 producto amarillo o rojo',
        icon: 'repeat',
        current: 0,
        target: 1,
        progress: 0,
        completed: false,
        actionTab: 'pantry',
      },
      monthlyRecap: HabitService.getMonthlyRecap(FALLBACK_PROFILE, []),
    },
  };
}

function extractLookupId(barcodeOrProduct) {
  if (!barcodeOrProduct) return '';
  if (typeof barcodeOrProduct === 'string' || typeof barcodeOrProduct === 'number') {
    return String(barcodeOrProduct).trim();
  }
  return String(barcodeOrProduct.barcode || barcodeOrProduct.id || '').trim();
}

const AppContext = createContext(null);

/**
 * Global application state provider integrating RevenueCat subscriptions,
 * local user Health Profile / onboarding lifecycle, and the HabitService engine.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AppProvider({ children }) {
  const [isPremium, setIsPremium] = useState(Boolean(RevenueCatService.isUserPremium));
  const [isDevProMode, setIsDevProModeState] = useState(Boolean(RevenueCatService.isDevProOverride));
  const [offerings, setOfferings] = useState([]);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(FALLBACK_PROFILE);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [onboardingLoaded, setOnboardingLoaded] = useState(false);

  const [habitState, setHabitState] = useState(createInitialHabitState);
  const [habitLoaded, setHabitLoaded] = useState(false);
  const habitInitializedRef = useRef(false);
  const lastProfileSignatureRef = useRef(JSON.stringify(FALLBACK_PROFILE));

  useEffect(() => {
    let isMounted = true;

    const unsubscribeRC = RevenueCatService.addStatusListener((premiumStatus) => {
      if (isMounted) {
        setIsPremium(Boolean(premiumStatus ?? RevenueCatService.isUserPremium));
        setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
      }
    });

    const unsubscribeProfile =
      typeof ProfileService?.subscribe === 'function'
        ? ProfileService.subscribe((state) => {
            if (!isMounted || !state) return;
            if (state.profile) {
              setUserProfile(state.profile);
            }
            if (typeof state.onboardingDone === 'boolean') {
              setOnboardingDone(state.onboardingDone);
            }
          })
        : () => {};

    const unsubscribeHabit =
      typeof HabitService?.subscribe === 'function'
        ? HabitService.subscribe((nextHabitState) => {
            if (isMounted && nextHabitState) {
              setHabitState(nextHabitState);
            }
          })
        : () => {};

    const loadProfileOnboardingAndHabits = async () => {
      let loadedProfile = FALLBACK_PROFILE;
      try {
        const [profile, completed] = await Promise.all([
          ProfileService.getProfile(),
          ProfileService.hasCompletedOnboarding(),
        ]);
        loadedProfile = profile || FALLBACK_PROFILE;
        if (isMounted) {
          lastProfileSignatureRef.current = JSON.stringify(loadedProfile);
          setUserProfile(loadedProfile);
          setOnboardingDone(Boolean(completed));
        }
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[AppContext] Failed to load profile/onboarding:', err?.message || err);
        }
      } finally {
        if (isMounted) {
          setOnboardingLoaded(true);
        }
      }

      try {
        const initialHabits = await HabitService.getState(loadedProfile);
        if (isMounted && initialHabits) {
          setHabitState(initialHabits);
        }
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[AppContext] Failed to load habit state:', err?.message || err);
        }
      } finally {
        if (isMounted) {
          habitInitializedRef.current = true;
          setHabitLoaded(true);
        }
      }
    };

    const initMonetization = async () => {
      try {
        await RevenueCatService.configure();
        const [status, availablePackages] = await Promise.all([
          RevenueCatService.checkSubscriptionStatus(),
          RevenueCatService.getOfferings(),
        ]);
        if (isMounted) {
          setIsPremium(Boolean(status || RevenueCatService.isUserPremium));
          setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
          setOfferings(Array.isArray(availablePackages) ? availablePackages : []);
        }
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[AppContext] Failed to initialize RevenueCat:', err?.message || err);
        }
      } finally {
        if (isMounted) {
          setSubscriptionLoading(false);
        }
      }
    };

    loadProfileOnboardingAndHabits();
    initMonetization();

    return () => {
      isMounted = false;
      unsubscribeRC();
      unsubscribeProfile();
      unsubscribeHabit();
    };
  }, []);

  // Recompute pantry & shopping list scores automatically whenever userProfile changes after initial load
  useEffect(() => {
    if (!habitInitializedRef.current) return;
    const signature = JSON.stringify(userProfile || FALLBACK_PROFILE);
    if (signature === lastProfileSignatureRef.current) return;
    lastProfileSignatureRef.current = signature;

    let cancelled = false;
    HabitService.recomputeWithProfile(userProfile)
      .then((updated) => {
        if (!cancelled && updated) {
          setHabitState(updated);
        }
      })
      .catch((err) => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('[AppContext] Failed recomputing habits for profile:', err?.message || err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userProfile]);

  const refreshSubscription = useCallback(async () => {
    setSubscriptionLoading(true);
    try {
      await RevenueCatService.configure();
      const [status, availablePackages] = await Promise.all([
        RevenueCatService.checkSubscriptionStatus(),
        RevenueCatService.getOfferings(),
      ]);
      const premium = Boolean(status || RevenueCatService.isUserPremium);
      setIsPremium(premium);
      setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
      setOfferings(Array.isArray(availablePackages) ? availablePackages : []);
      return premium;
    } finally {
      setSubscriptionLoading(false);
    }
  }, []);

  const setDevProMode = useCallback(async (enabled) => {
    const premiumStatus = await RevenueCatService.setDevProOverride(enabled);
    setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
    setIsPremium(Boolean(RevenueCatService.isUserPremium));
    return Boolean(premiumStatus);
  }, []);

  const presentPaywall = useCallback(async () => {
    const result = await RevenueCatService.presentPaywall();
    setIsPremium(Boolean(RevenueCatService.isUserPremium));
    setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
    return result;
  }, []);

  const purchasePackage = useCallback(async (pkg) => {
    const result = await RevenueCatService.purchasePackage(pkg);
    setIsPremium(Boolean(RevenueCatService.isUserPremium));
    setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
    return result;
  }, []);

  const restorePurchases = useCallback(async () => {
    const result = await RevenueCatService.restorePurchases();
    setIsPremium(Boolean(RevenueCatService.isUserPremium));
    setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
    return result;
  }, []);

  const presentCustomerCenter = useCallback(async () => {
    const result = await RevenueCatService.presentCustomerCenter();
    setIsPremium(Boolean(RevenueCatService.isUserPremium));
    setIsDevProModeState(Boolean(RevenueCatService.isDevProOverride));
    return result;
  }, []);

  const updateProfile = useCallback(async (partial) => {
    const updated = await ProfileService.saveProfile(partial);
    setUserProfile(updated || FALLBACK_PROFILE);
    return updated;
  }, []);

  const completeOnboarding = useCallback(async (initialProfile) => {
    const savedProfile = await ProfileService.completeOnboarding(initialProfile);
    if (savedProfile) {
      setUserProfile(savedProfile);
    }
    setOnboardingDone(true);
    setOnboardingLoaded(true);
    return savedProfile;
  }, []);

  const pantry = habitState?.pantry || [];
  const shoppingList = habitState?.shoppingList || [];
  const swapsLog = habitState?.swapsLog || [];
  const habitStats = habitState?.stats || createInitialHabitState().stats;

  const isInPantry = useCallback(
    (barcodeOrProduct) => {
      const target = extractLookupId(barcodeOrProduct);
      if (!target) return false;
      return pantry.some(
        (item) => String(item.barcode || '') === target || String(item.id || '') === target
      );
    },
    [pantry]
  );

  const isInShoppingList = useCallback(
    (barcodeOrProduct) => {
      const target = extractLookupId(barcodeOrProduct);
      if (!target) return false;
      return shoppingList.some(
        (item) => String(item.barcode || '') === target || String(item.id || '') === target
      );
    },
    [shoppingList]
  );

  const togglePantry = useCallback(
    async (product) => HabitService.togglePantry(product, userProfile),
    [userProfile]
  );

  const addToPantry = useCallback(
    async (product, options) => HabitService.addToPantry(product, userProfile, options),
    [userProfile]
  );

  const removeFromPantry = useCallback(
    async (barcode) => HabitService.removeFromPantry(barcode),
    []
  );

  const addToShoppingList = useCallback(
    async (productOrText) => HabitService.addToShoppingList(productOrText, userProfile),
    [userProfile]
  );

  const toggleShoppingItemChecked = useCallback(
    async (itemId) => HabitService.toggleShoppingItemChecked(itemId),
    []
  );

  const removeShoppingItem = useCallback(
    async (itemId) => HabitService.removeShoppingItem(itemId),
    []
  );

  const clearCheckedShoppingItems = useCallback(
    async () => HabitService.clearCheckedShoppingItems(),
    []
  );

  const moveCheckedToPantry = useCallback(
    async () => HabitService.moveCheckedToPantry(userProfile),
    [userProfile]
  );

  const recordSwap = useCallback(
    async (oldProduct, newProduct) => HabitService.recordSwap(oldProduct, newProduct, userProfile),
    [userProfile]
  );

  const recordHabitActivity = useCallback(
    async (type, meta = {}) => HabitService.recordActivity(type, meta),
    []
  );

  const refreshHabitState = useCallback(async () => {
    const next = await HabitService.getState(userProfile);
    if (next) {
      setHabitState(next);
    }
    return next;
  }, [userProfile]);

  const value = useMemo(
    () => ({
      isPremium,
      isDevProMode,
      setDevProMode,
      offerings,
      subscriptionLoading,
      refreshSubscription,
      presentPaywall,
      purchasePackage,
      restorePurchases,
      presentCustomerCenter,
      userProfile,
      updateProfile,
      onboardingDone,
      onboardingLoaded,
      completeOnboarding,
      habitState,
      habitLoaded,
      pantry,
      shoppingList,
      swapsLog,
      habitStats,
      isInPantry,
      isInShoppingList,
      togglePantry,
      addToPantry,
      removeFromPantry,
      addToShoppingList,
      toggleShoppingItemChecked,
      removeShoppingItem,
      clearCheckedShoppingItems,
      moveCheckedToPantry,
      recordSwap,
      recordHabitActivity,
      refreshHabitState,
    }),
    [
      isPremium,
      isDevProMode,
      setDevProMode,
      offerings,
      subscriptionLoading,
      refreshSubscription,
      presentPaywall,
      purchasePackage,
      restorePurchases,
      presentCustomerCenter,
      userProfile,
      updateProfile,
      onboardingDone,
      onboardingLoaded,
      completeOnboarding,
      habitState,
      habitLoaded,
      pantry,
      shoppingList,
      swapsLog,
      habitStats,
      isInPantry,
      isInShoppingList,
      togglePantry,
      addToPantry,
      removeFromPantry,
      addToShoppingList,
      toggleShoppingItemChecked,
      removeShoppingItem,
      clearCheckedShoppingItems,
      moveCheckedToPantry,
      recordSwap,
      recordHabitActivity,
      refreshHabitState,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp debe utilizarse dentro de un <AppProvider>.');
  }
  return context;
}

export default AppContext;
