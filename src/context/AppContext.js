import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import RevenueCatService from '../services/RevenueCatService';
import ProfileService, { DEFAULT_PROFILE } from '../services/ProfileService';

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

const AppContext = createContext(null);

/**
 * Global application state provider integrating RevenueCat subscriptions
 * and the local user Health Profile / onboarding lifecycle.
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

    const loadProfileAndOnboarding = async () => {
      try {
        const [profile, completed] = await Promise.all([
          ProfileService.getProfile(),
          ProfileService.hasCompletedOnboarding(),
        ]);
        if (isMounted) {
          setUserProfile(profile || FALLBACK_PROFILE);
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

    loadProfileAndOnboarding();
    initMonetization();

    return () => {
      isMounted = false;
      unsubscribeRC();
      unsubscribeProfile();
    };
  }, []);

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
