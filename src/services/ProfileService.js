import AsyncStorage from '@react-native-async-storage/async-storage';

const PROFILE_STORAGE_KEY = '@saludappble_health_profile_v1';
const ONBOARDING_STORAGE_KEY = '@saludappble_onboarding_v1';

export const DEFAULT_PROFILE = Object.freeze({
    diabetic: false,
    hypertensive: false,
    celiac: false,
    lactoseIntolerant: false,
    vegan: false,
    sensitiveSkin: false,
    pregnancy: false,
    athlete: false,
});

export const PROFILE_OPTIONS = [
    {
        key: 'diabetic',
        label: 'Diabético / Control glucémico',
        icon: 'activity',
        description: 'Alerta por azúcares añadidos, jarabes y componentes de alto índice glucémico.',
    },
    {
        key: 'hypertensive',
        label: 'Hipertensión / Bajo en sodio',
        icon: 'heart',
        description: 'Vigila sodio elevado, sellos de sodio y aditivos ricos en sodio.',
    },
    {
        key: 'celiac',
        label: 'Celíaco / Sin gluten',
        icon: 'slash',
        description: 'Detecta trigo, cebada, centeno, derivados con gluten y avena no certificada.',
    },
    {
        key: 'lactoseIntolerant',
        label: 'Intolerante a la lactosa',
        icon: 'droplet',
        description: 'Identifica leche, suero lácteo, caseína, lactosa y derivados.',
    },
    {
        key: 'vegan',
        label: 'Vegano / Basado en plantas',
        icon: 'feather',
        description: 'Señala ingredientes de origen animal en alimentos, suplementos y cosméticos.',
    },
    {
        key: 'sensitiveSkin',
        label: 'Piel sensible / Reactiva',
        icon: 'shield',
        description: 'Advierte sobre fragancias, alcohol secante, sulfatos y alérgenos dérmicos.',
    },
    {
        key: 'pregnancy',
        label: 'Embarazo / Lactancia',
        icon: 'star',
        description: 'Alerta sobre retinoides, ácido salicílico, exceso de cafeína, alcohol y fármacos.',
    },
    {
        key: 'athlete',
        label: 'Deportista / Rendimiento',
        icon: 'zap',
        description: 'Evalúa perfil proteico, hidratación, creatina y calidad nutricional deportiva.',
    },
];

const PROFILE_KEYS = Object.keys(DEFAULT_PROFILE);

function mergeProfile(base, incoming) {
    const result = { ...DEFAULT_PROFILE };
    if (base && typeof base === 'object') {
        for (const key of PROFILE_KEYS) {
            if (key in base) {
                result[key] = Boolean(base[key]);
            }
        }
    }
    if (incoming && typeof incoming === 'object') {
        for (const key of PROFILE_KEYS) {
            if (key in incoming) {
                result[key] = Boolean(incoming[key]);
            }
        }
    }
    return result;
}

class ProfileService {
    constructor() {
        this._profileCache = null;
        this._onboardingDoneCache = null;
        this._listeners = new Set();
    }

    _notify(profile, onboardingDone) {
        const payload = {
            profile: { ...profile },
            onboardingDone: Boolean(onboardingDone),
        };
        for (const listener of Array.from(this._listeners)) {
            try {
                listener(payload);
            } catch (err) {
                if (typeof __DEV__ !== 'undefined' && __DEV__) {
                    console.warn('[ProfileService] Listener error:', err);
                }
            }
        }
    }

    /**
     * Loads the saved health profile merged with DEFAULT_PROFILE.
     * @returns {Promise<typeof DEFAULT_PROFILE>}
     */
    async getProfile() {
        if (this._profileCache) {
            return { ...this._profileCache };
        }
        try {
            const raw = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : null;
            this._profileCache = mergeProfile(DEFAULT_PROFILE, parsed);
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[ProfileService] Error loading profile:', err);
            }
            this._profileCache = { ...DEFAULT_PROFILE };
        }
        return { ...this._profileCache };
    }

    /**
     * Persists partial updates to the health profile and notifies listeners.
     * @param {Partial<typeof DEFAULT_PROFILE>} partial
     * @returns {Promise<typeof DEFAULT_PROFILE>}
     */
    async saveProfile(partial) {
        const current = await this.getProfile();
        const nextProfile = mergeProfile(current, partial);
        this._profileCache = nextProfile;

        try {
            await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[ProfileService] Error saving profile:', err);
            }
        }

        const onboardingDone = await this.hasCompletedOnboarding();
        this._notify(nextProfile, onboardingDone);
        return { ...nextProfile };
    }

    /**
     * Checks whether the user completed initial onboarding & disclaimer acceptance.
     * @returns {Promise<boolean>}
     */
    async hasCompletedOnboarding() {
        if (this._onboardingDoneCache !== null) {
            return this._onboardingDoneCache;
        }
        try {
            const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
            if (!raw) {
                this._onboardingDoneCache = false;
                return false;
            }
            if (raw === 'true') {
                this._onboardingDoneCache = true;
                return true;
            }
            const parsed = JSON.parse(raw);
            this._onboardingDoneCache = Boolean(parsed?.completed);
            return this._onboardingDoneCache;
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[ProfileService] Error reading onboarding state:', err);
            }
            this._onboardingDoneCache = false;
            return false;
        }
    }

    /**
     * Marks onboarding as completed with disclaimer timestamp and optionally saves an initial profile.
     * @param {Partial<typeof DEFAULT_PROFILE> | null} initialProfile
     * @returns {Promise<typeof DEFAULT_PROFILE>}
     */
    async completeOnboarding(initialProfile = null) {
        const current = await this.getProfile();
        const finalProfile = initialProfile && typeof initialProfile === 'object'
            ? mergeProfile(current, initialProfile)
            : current;

        this._profileCache = finalProfile;
        this._onboardingDoneCache = true;

        const onboardingRecord = {
            completed: true,
            disclaimerAcceptedAt: new Date().toISOString(),
        };

        try {
            await AsyncStorage.multiSet([
                [PROFILE_STORAGE_KEY, JSON.stringify(finalProfile)],
                [ONBOARDING_STORAGE_KEY, JSON.stringify(onboardingRecord)],
            ]);
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('[ProfileService] Error completing onboarding:', err);
            }
        }

        this._notify(finalProfile, true);
        return { ...finalProfile };
    }

    /**
     * Returns the ISO timestamp when the user accepted the informational disclaimer, if any.
     * @returns {Promise<string | null>}
     */
    async getDisclaimerAcceptedAt() {
        try {
            const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
            if (!raw || raw === 'true') return null;
            const parsed = JSON.parse(raw);
            return parsed?.disclaimerAcceptedAt || null;
        } catch {
            return null;
        }
    }

    /**
     * Subscribes to profile and onboarding updates.
     * Listener receives `{ profile, onboardingDone }`.
     * @param {(state: { profile: typeof DEFAULT_PROFILE, onboardingDone: boolean }) => void} listener
     * @returns {() => void} Unsubscribe function
     */
    subscribe(listener) {
        if (typeof listener !== 'function') {
            return () => {};
        }
        this._listeners.add(listener);
        return () => {
            this._listeners.delete(listener);
        };
    }
}

export default new ProfileService();
