import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  Alert,
  Platform,
  RefreshControl,
  Share,
  Animated,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import HabitService, { PANTRY_ZONE_META, computeProductHealthScore } from '../services/HabitService';
import ProductService from '../services/ProductService';
import ProductArtwork from '../components/ProductArtwork';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const SKELETON_ITEMS = [0, 1, 2, 3];

const MAIN_SECTIONS = [
  { key: 'pantry', label: 'Despensa', icon: 'home' },
  { key: 'list', label: 'Lista', icon: 'shopping-cart' },
  { key: 'progress', label: 'Progreso', icon: 'award' },
  { key: 'history', label: 'Historial', icon: 'clock' },
];

const VALID_SECTIONS = MAIN_SECTIONS.map((s) => s.key);

const SAFE_FEATHER_CHALLENGE_ICONS = new Set([
  'repeat',
  'droplet',
  'columns',
  'shopping-cart',
  'target',
  'award',
  'check-circle',
  'zap',
  'shield',
  'activity',
  'coffee',
  'home',
]);

const getZoneFilters = () => [
  { key: 'all', label: 'Todo', icon: 'layers' },
  PANTRY_ZONE_META?.alimentos || { key: 'alimentos', label: 'Alimentos', icon: 'coffee' },
  PANTRY_ZONE_META?.bano_skincare || { key: 'bano_skincare', label: 'Baño', icon: 'droplet' },
  PANTRY_ZONE_META?.suplementos_salud || {
    key: 'suplementos_salud',
    label: 'Salud',
    icon: 'activity',
  },
];

const getTimeAgo = (dateString) => {
  if (!dateString) return 'Reciente';
  const past = new Date(dateString);
  if (Number.isNaN(past.getTime())) return 'Reciente';

  const now = new Date();
  const diffInSeconds = Math.max(0, Math.floor((now - past) / 1000));

  if (diffInSeconds < 60) return 'Ahora';
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} min`;
  }
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} h`;
  }
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `${diffInDays} d`;
  }

  return past.toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'short',
  });
};

const getScorePalette = (score) => {
  if (typeof score !== 'number' || Number.isNaN(score)) {
    return {
      color: colors.text.secondary,
      bg: colors.surfaceAlt,
      ringBorder: colors.border,
      trackBg: colors.surfaceAlt,
    };
  }
  if (score >= 72) {
    return {
      color: colors.status.success,
      bg: colors.status.successBg,
      ringBorder: colors.status.success,
      trackBg: colors.status.successBg,
    };
  }
  if (score >= 45) {
    return {
      color: colors.status.warning,
      bg: colors.status.warningBg,
      ringBorder: colors.status.warning,
      trackBg: colors.status.warningBg,
    };
  }
  return {
    color: colors.status.error,
    bg: colors.status.errorBg,
    ringBorder: colors.status.error,
    trackBg: colors.status.errorBg,
  };
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'good':
      return {
        label: 'Bueno',
        icon: 'check-circle',
        color: colors.status.success,
        bg: colors.status.successBg,
      };
    case 'regular':
      return {
        label: 'Moderado',
        icon: 'minus-circle',
        color: colors.status.warning,
        bg: colors.status.warningBg,
      };
    case 'bad':
      return {
        label: 'Evitar',
        icon: 'alert-triangle',
        color: colors.status.error,
        bg: colors.status.errorBg,
      };
    default:
      return {
        label: 'Evaluado',
        icon: 'help-circle',
        color: colors.text.secondary,
        bg: colors.surfaceAlt,
      };
  }
};

const getHouseScoreHeadline = (score, count) => {
  if (!count || typeof score !== 'number') return 'Empieza tu despensa';
  if (score >= 82) return 'Casa muy limpia';
  if (score >= 72) return 'Buen equilibrio';
  if (score >= 55) return 'Espacio para mejorar';
  return 'Prioridad de cambio';
};

const getCartStatusMeta = (cartScore, scoredCount) => {
  if (!scoredCount || typeof cartScore !== 'number') {
    return {
      label: 'Sin evaluar',
      color: colors.text.secondary,
      bg: colors.surfaceAlt,
    };
  }
  if (cartScore >= 75) {
    return {
      label: 'Carro limpio',
      color: colors.status.success,
      bg: colors.status.successBg,
    };
  }
  if (cartScore >= 55) {
    return {
      label: 'Equilibrado',
      color: colors.status.warning,
      bg: colors.status.warningBg,
    };
  }
  return {
    label: 'Mejorable',
    color: colors.status.error,
    bg: colors.status.errorBg,
  };
};

const getLocalIsoWeekKey = (date = new Date()) => {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc - yearStart) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

const buildRecentWeekSlots = (weeklyActivity, currentStreakWeeks, recentWeeksFromStats) => {
  const now = new Date();
  const hasMap =
    weeklyActivity && typeof weeklyActivity === 'object' && Object.keys(weeklyActivity).length > 0;

  if (!hasMap && Array.isArray(recentWeeksFromStats) && recentWeeksFromStats.length > 0) {
    return recentWeeksFromStats.map((entry) => {
      const weekNumber = String(entry.weekKey || '').split('-W')[1] || '';
      return {
        key: entry.weekKey,
        label: entry.isCurrent ? 'Esta' : `S${Number(weekNumber) || ''}`,
        isCurrent: Boolean(entry.isCurrent),
        active: Boolean(entry.active),
      };
    });
  }

  const slots = [];

  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 7 * 24 * 60 * 60 * 1000);
    const key = getLocalIsoWeekKey(d);
    const weekNumber = key.split('-W')[1] || '';
    const record = hasMap ? weeklyActivity[key] : null;
    const isActiveFromMap = Boolean(
      record &&
        (record.active ||
          (record.scans || 0) +
            (record.views || 0) +
            (record.swaps || 0) +
            (record.compares || 0) +
            (record.pantryAdds || 0) >
            0)
    );
    const isActiveFallback = !hasMap && offset < Math.max(0, currentStreakWeeks || 0);
    slots.push({
      key,
      label: offset === 0 ? 'Esta' : `S${Number(weekNumber) || ''}`,
      isCurrent: offset === 0,
      active: hasMap ? isActiveFromMap : isActiveFallback,
    });
  }

  return slots;
};

const safeComputeScore = (product, userProfile) => {
  if (!product || typeof computeProductHealthScore !== 'function') return null;
  try {
    return computeProductHealthScore(product, userProfile);
  } catch (_err) {
    return null;
  }
};

const normalizePantryEntry = (item, userProfile) => {
  const snapshot = item?.productSnapshot || item || {};
  const barcode = String(item?.barcode || item?.id || snapshot?.barcode || snapshot?.id || '').trim();
  const hasStoredScore = typeof item?.score100 === 'number' && !Number.isNaN(item.score100);
  const computed = !hasStoredScore ? safeComputeScore(snapshot, userProfile) : null;

  const score100 = hasStoredScore
    ? Math.round(item.score100)
    : typeof snapshot?.score100 === 'number'
      ? Math.round(snapshot.score100)
      : typeof computed?.score100 === 'number'
        ? Math.round(computed.score100)
        : null;

  const verdict = item?.verdict || snapshot?.verdict || computed?.verdict || 'unknown';
  const verdictLabel =
    item?.verdictLabel || snapshot?.verdictLabel || computed?.verdictLabel || getStatusBadge(verdict).label;
  const profileAlertsCount =
    typeof item?.profileAlertsCount === 'number'
      ? item.profileAlertsCount
      : typeof snapshot?.profileAlertsCount === 'number'
        ? snapshot.profileAlertsCount
        : typeof computed?.profileAlertsCount === 'number'
          ? computed.profileAlertsCount
          : 0;
  const pantryZone = item?.pantryZone || snapshot?.pantryZone || computed?.pantryZone || 'alimentos';

  return {
    raw: item,
    snapshot,
    barcode,
    name: item?.name || snapshot?.name || 'Producto sin nombre',
    brand: item?.brand || snapshot?.brand || 'Marca desconocida',
    image_url: item?.image_url || snapshot?.image_url || null,
    category: item?.category || snapshot?.category || 'general',
    pantryZone,
    score100,
    verdict,
    verdictLabel,
    profileAlertsCount,
    needsImprove:
      (typeof score100 === 'number' && score100 < 75) || profileAlertsCount > 0,
  };
};

const normalizeShoppingEntry = (item, userProfile) => {
  const snapshot = item?.productSnapshot || null;
  const id = String(item?.id || item?.barcode || snapshot?.barcode || snapshot?.id || '').trim();
  const barcode =
    String(item?.barcode || snapshot?.barcode || snapshot?.id || '').trim() || null;
  const isLinked =
    typeof item?.isLinkedProduct === 'boolean' ? item.isLinkedProduct : Boolean(barcode);
  const name = String(item?.name || item?.text || item?.label || snapshot?.name || 'Producto').trim();
  const brand = item?.brand || snapshot?.brand || null;
  const image_url = item?.image_url || snapshot?.image_url || null;
  const category = item?.category || snapshot?.category || null;
  const checked = Boolean(item?.checked);

  let score100 =
    typeof item?.score100 === 'number' && !Number.isNaN(item.score100)
      ? Math.round(item.score100)
      : typeof snapshot?.score100 === 'number' && !Number.isNaN(snapshot.score100)
        ? Math.round(snapshot.score100)
        : null;
  let verdict = item?.verdict || snapshot?.verdict || null;

  if (score100 === null && isLinked) {
    const computed = safeComputeScore(snapshot || item, userProfile);
    if (computed) {
      score100 = Math.round(computed.score100);
      verdict = verdict || computed.verdict;
    }
  }

  return {
    raw: item,
    id,
    barcode,
    isLinked,
    snapshot: snapshot || (isLinked ? item : null),
    name,
    brand,
    image_url,
    category,
    checked,
    score100,
    verdict,
  };
};

const normalizeSwapEntry = (swap, index) => {
  const beforeObj = swap?.oldProduct || swap?.from || swap?.before || null;
  const afterObj = swap?.newProduct || swap?.to || swap?.after || null;
  const beforeName =
    beforeObj?.name || swap?.oldName || swap?.fromName || 'Producto anterior';
  const afterName =
    afterObj?.name || swap?.newName || swap?.toName || 'Alternativa más limpia';
  const beforeScore =
    typeof swap?.oldScore100 === 'number'
      ? swap.oldScore100
      : typeof swap?.fromScore === 'number'
        ? swap.fromScore
        : typeof beforeObj?.score100 === 'number'
          ? beforeObj.score100
          : null;
  const afterScore =
    typeof swap?.newScore100 === 'number'
      ? swap.newScore100
      : typeof swap?.toScore === 'number'
        ? swap.toScore
        : typeof afterObj?.score100 === 'number'
          ? afterObj.score100
          : null;
  const scoreDelta =
    typeof swap?.scoreDelta === 'number'
      ? Math.round(swap.scoreDelta)
      : typeof swap?.delta === 'number'
        ? Math.round(swap.delta)
        : beforeScore !== null && afterScore !== null
          ? Math.round(afterScore - beforeScore)
          : 0;
  const afterBarcode =
    afterObj?.barcode || afterObj?.id || swap?.newBarcode || swap?.toBarcode || null;

  return {
    id: String(swap?.id || `swap-${index}`),
    beforeProduct: beforeObj || {
      name: beforeName,
      image_url: swap?.oldImage || swap?.fromImage || null,
      category: swap?.oldCategory || swap?.category || 'general',
    },
    afterProduct: afterObj || {
      name: afterName,
      image_url: swap?.newImage || swap?.toImage || null,
      category: swap?.newCategory || swap?.category || 'general',
      barcode: afterBarcode,
    },
    beforeName,
    afterName,
    scoreDelta,
    afterBarcode,
    timestamp: swap?.createdAt || swap?.timestamp || swap?.date || null,
  };
};

function AnimatedGaugeBar({ progress = 0, color = colors.primary, trackColor = colors.surfaceAlt, height = 8 }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const anim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: 420,
      useNativeDriver: false,
    }).start();
  }, [clamped, anim]);

  const widthInterpolate = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.gaugeTrack, { height, backgroundColor: trackColor, borderRadius: height / 2 }]}>
      <Animated.View
        style={[
          styles.gaugeFill,
          {
            width: widthInterpolate,
            height,
            backgroundColor: color,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

const HistoryScreen = ({ route, navigation }) => {
  const {
    userProfile,
    pantry = [],
    shoppingList = [],
    swapsLog = [],
    habitStats = {},
    habitState = null,
    habitLoaded = true,
    addToShoppingList,
    toggleShoppingItemChecked,
    removeShoppingItem,
    clearCheckedShoppingItems,
    moveCheckedToPantry,
    removeFromPantry,
    refreshHabitState,
  } = useApp();

  const {
    width,
    isCompact,
    isTablet,
    contentMaxWidth,
    horizontalPadding,
    numColumns,
    containerStyle,
  } = useResponsive();

  const initialRequested = VALID_SECTIONS.includes(route?.params?.initialSection)
    ? route.params.initialSection
    : 'pantry';

  const [activeSection, setActiveSection] = useState(initialRequested);
  const [selectedZone, setSelectedZone] = useState('all');
  const [quickAddText, setQuickAddText] = useState('');
  const [submittingQuickAdd, setSubmittingQuickAdd] = useState(false);
  const [movingChecked, setMovingChecked] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  // Tab 4: Historial (Recientes & Favoritos)
  const [historySubTab, setHistorySubTab] = useState('recent');
  const [history, setHistory] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Floating spring segmented control animation
  const [segmentTrackWidth, setSegmentTrackWidth] = useState(0);
  const sectionAnim = useRef(
    new Animated.Value(Math.max(0, MAIN_SECTIONS.findIndex((s) => s.key === initialRequested)))
  ).current;
  const feedbackTimerRef = useRef(null);
  const hasLoadedHistoryRef = useRef(false);

  const activeSectionIndex = Math.max(
    0,
    MAIN_SECTIONS.findIndex((s) => s.key === activeSection)
  );

  useEffect(() => {
    Animated.spring(sectionAnim, {
      toValue: activeSectionIndex,
      useNativeDriver: USE_NATIVE_DRIVER,
      tension: 280,
      friction: 26,
    }).start();
  }, [activeSectionIndex, sectionAnim]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showFeedback = useCallback((message, tone = 'success') => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setFeedbackBanner({ message, tone });
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackBanner(null);
    }, 4200);
  }, []);

  const loadHistoryData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasLoadedHistoryRef.current) {
      setLoadingHistory(true);
    }
    try {
      const [historyData, favoritesData] = await Promise.all([
        ProductService.getHistory(),
        ProductService.getFavorites(),
      ]);
      setHistory(Array.isArray(historyData) ? historyData : []);
      setFavorites(Array.isArray(favoritesData) ? favoritesData : []);
      hasLoadedHistoryRef.current = true;
    } catch (error) {
      if (__DEV__) {
        console.warn('[HistoryScreen] Error loading history/favorites:', error);
      }
    } finally {
      setLoadingHistory(false);
      setRefreshing(false);
    }
  }, []);

  const handleRefreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadHistoryData(true),
        typeof refreshHabitState === 'function' ? refreshHabitState() : Promise.resolve(),
      ]);
    } catch (_err) {
      // ignore refresh failures
    } finally {
      setRefreshing(false);
    }
  }, [loadHistoryData, refreshHabitState]);

  useFocusEffect(
    useCallback(() => {
      const requested = route?.params?.initialSection;
      if (requested && VALID_SECTIONS.includes(requested)) {
        setActiveSection(requested);
        if (typeof navigation.setParams === 'function') {
          navigation.setParams({ initialSection: undefined });
        }
      }
      loadHistoryData(false);
      if (typeof refreshHabitState === 'function') {
        Promise.resolve(refreshHabitState()).catch(() => {});
      }
    }, [route?.params?.initialSection, navigation, loadHistoryData, refreshHabitState])
  );

  // Normalized collections
  const normalizedPantry = useMemo(
    () => (Array.isArray(pantry) ? pantry : []).map((item) => normalizePantryEntry(item, userProfile)),
    [pantry, userProfile]
  );

  const zoneCounts = useMemo(() => {
    const counts = { all: normalizedPantry.length, alimentos: 0, bano_skincare: 0, suplementos_salud: 0 };
    normalizedPantry.forEach((item) => {
      const z = item.pantryZone || 'alimentos';
      counts[z] = (counts[z] || 0) + 1;
    });
    return counts;
  }, [normalizedPantry]);

  const filteredPantry = useMemo(() => {
    if (selectedZone === 'all') return normalizedPantry;
    return normalizedPantry.filter((item) => item.pantryZone === selectedZone);
  }, [normalizedPantry, selectedZone]);

  const normalizedShopping = useMemo(() => {
    const list = (Array.isArray(shoppingList) ? shoppingList : []).map((item) =>
      normalizeShoppingEntry(item, userProfile)
    );
    const pending = list.filter((i) => !i.checked);
    const checked = list.filter((i) => i.checked);
    return [...pending, ...checked];
  }, [shoppingList, userProfile]);

  const shoppingPendingCount = useMemo(() => {
    if (typeof habitStats?.shoppingPendingCount === 'number') {
      return habitStats.shoppingPendingCount;
    }
    return normalizedShopping.filter((i) => !i.checked).length;
  }, [habitStats?.shoppingPendingCount, normalizedShopping]);

  const shoppingCheckedCount = useMemo(() => {
    if (typeof habitStats?.shoppingCheckedCount === 'number') {
      return habitStats.shoppingCheckedCount;
    }
    return normalizedShopping.filter((i) => i.checked).length;
  }, [habitStats?.shoppingCheckedCount, normalizedShopping]);

  const scoredShoppingItems = useMemo(
    () => normalizedShopping.filter((i) => typeof i.score100 === 'number'),
    [normalizedShopping]
  );

  const effectiveCartScore = useMemo(() => {
    if (typeof habitStats?.cartScore === 'number' && !Number.isNaN(habitStats.cartScore)) {
      return Math.round(habitStats.cartScore);
    }
    if (scoredShoppingItems.length === 0) return null;
    const sum = scoredShoppingItems.reduce((acc, item) => acc + item.score100, 0);
    return Math.round(sum / scoredShoppingItems.length);
  }, [habitStats?.cartScore, scoredShoppingItems]);

  const effectiveHouseScore = useMemo(() => {
    if (typeof habitStats?.houseScore === 'number' && !Number.isNaN(habitStats.houseScore)) {
      return Math.round(habitStats.houseScore);
    }
    const scored = normalizedPantry.filter((i) => typeof i.score100 === 'number');
    if (scored.length === 0) return null;
    return Math.round(scored.reduce((acc, i) => acc + i.score100, 0) / scored.length);
  }, [habitStats?.houseScore, normalizedPantry]);

  const houseScoreDelta =
    typeof habitStats?.houseScoreDelta === 'number' && !Number.isNaN(habitStats.houseScoreDelta)
      ? Math.round(habitStats.houseScoreDelta)
      : 0;

  const normalizedSwaps = useMemo(
    () => (Array.isArray(swapsLog) ? swapsLog : []).map(normalizeSwapEntry),
    [swapsLog]
  );

  const currentStreakWeeks =
    typeof habitStats?.currentStreakWeeks === 'number' ? habitStats.currentStreakWeeks : 0;
  const bestStreakWeeks =
    typeof habitStats?.bestStreakWeeks === 'number'
      ? Math.max(habitStats.bestStreakWeeks, currentStreakWeeks)
      : currentStreakWeeks;
  const avoidedRisksTotal =
    typeof habitStats?.avoidedRisksTotal === 'number' ? habitStats.avoidedRisksTotal : 0;
  const totalSwaps =
    typeof habitStats?.totalSwaps === 'number' ? habitStats.totalSwaps : normalizedSwaps.length;

  const weeklyChallenge = habitStats?.weeklyChallenge || null;
  const monthlyRecap = useMemo(() => {
    if (
      habitLoaded &&
      history.length > 0 &&
      typeof HabitService?.getMonthlyRecap === 'function'
    ) {
      try {
        return HabitService.getMonthlyRecap(userProfile, history);
      } catch (_err) {
        return habitStats?.monthlyRecap || null;
      }
    }
    return habitStats?.monthlyRecap || null;
  }, [habitLoaded, history, userProfile, habitStats?.monthlyRecap]);

  const recentWeekSlots = useMemo(
    () =>
      buildRecentWeekSlots(
        habitState?.weeklyActivity,
        currentStreakWeeks,
        habitStats?.recentWeeks
      ),
    [habitState?.weeklyActivity, currentStreakWeeks, habitStats?.recentWeeks]
  );

  const zoneFilters = useMemo(() => getZoneFilters(), []);

  // Responsive grid metrics
  const effectiveWidth = Math.min(width, contentMaxWidth);
  const gridCardMaxWidth =
    numColumns > 1
      ? Math.floor((effectiveWidth - horizontalPadding * 2 - 12 * (numColumns - 1)) / numColumns)
      : undefined;

  // Actions
  const handleAddPantryItemToList = useCallback(
    async (entry) => {
      if (typeof addToShoppingList !== 'function') return;
      try {
        await addToShoppingList(entry.raw?.productSnapshot || entry.raw);
        showFeedback(`Sumado a Lista · ${entry.name}`);
      } catch (_err) {
        showFeedback('No se pudo sumar a la lista', 'warning');
      }
    },
    [addToShoppingList, showFeedback]
  );

  const handleRemovePantryItem = useCallback(
    async (entry) => {
      if (typeof removeFromPantry !== 'function' || !entry.barcode) return;
      try {
        await removeFromPantry(entry.barcode);
      } catch (_err) {
        // ignore gracefully
      }
    },
    [removeFromPantry]
  );

  const handleQuickAddShopping = useCallback(async () => {
    const trimmed = quickAddText.trim();
    if (!trimmed || submittingQuickAdd || typeof addToShoppingList !== 'function') return;
    setSubmittingQuickAdd(true);
    try {
      await addToShoppingList(trimmed);
      setQuickAddText('');
      Keyboard.dismiss();
    } catch (_err) {
      showFeedback('No se pudo añadir el producto', 'warning');
    } finally {
      setSubmittingQuickAdd(false);
    }
  }, [quickAddText, submittingQuickAdd, addToShoppingList, showFeedback]);

  const handleToggleShoppingItem = useCallback(
    async (itemId) => {
      if (!itemId || typeof toggleShoppingItemChecked !== 'function') return;
      try {
        await toggleShoppingItemChecked(itemId);
      } catch (_err) {
        // ignore gracefully
      }
    },
    [toggleShoppingItemChecked]
  );

  const handleRemoveShoppingItem = useCallback(
    async (itemId) => {
      if (!itemId || typeof removeShoppingItem !== 'function') return;
      try {
        await removeShoppingItem(itemId);
      } catch (_err) {
        // ignore gracefully
      }
    },
    [removeShoppingItem]
  );

  const handleClearCheckedShopping = useCallback(async () => {
    if (typeof clearCheckedShoppingItems !== 'function') return;
    try {
      await clearCheckedShoppingItems();
      showFeedback('Comprados limpiados de la lista');
    } catch (_err) {
      // ignore gracefully
    }
  }, [clearCheckedShoppingItems, showFeedback]);

  const handleMoveCheckedToPantry = useCallback(async () => {
    if (movingChecked || typeof moveCheckedToPantry !== 'function') return;
    setMovingChecked(true);
    try {
      const result = await moveCheckedToPantry();
      const movedCount = typeof result?.movedCount === 'number' ? result.movedCount : shoppingCheckedCount;
      const delta = typeof result?.scoreDelta === 'number' ? Math.round(result.scoreDelta) : 0;
      const nextScore = result?.state?.stats?.houseScore;

      if (movedCount > 0) {
        const countLabel = `${movedCount} ${movedCount === 1 ? 'producto sumado' : 'productos sumados'}`;
        if (delta !== 0) {
          showFeedback(`${countLabel} · Puntaje del hogar ${delta > 0 ? '+' : ''}${delta} pts`);
        } else if (typeof nextScore === 'number') {
          showFeedback(`${countLabel} · Puntaje del hogar ${Math.round(nextScore)}/100`);
        } else {
          showFeedback(`${countLabel} a Mi Despensa`);
        }
      } else {
        showFeedback('Lista actualizada');
      }
    } catch (_err) {
      showFeedback('No se pudieron mover los comprados', 'warning');
    } finally {
      setMovingChecked(false);
    }
  }, [movingChecked, moveCheckedToPantry, shoppingCheckedCount, showFeedback]);

  const handleChallengeAction = useCallback(
    (actionTab) => {
      switch (actionTab) {
        case 'pantry':
          setActiveSection('pantry');
          break;
        case 'list':
          setActiveSection('list');
          break;
        case 'compare':
          navigation.navigate('Compare');
          break;
        case 'scan':
        case 'Escanear':
          navigation.navigate('Escanear');
          break;
        default:
          navigation.navigate('Escanear');
          break;
      }
    },
    [navigation]
  );

  const handleShareMonthlyRecap = useCallback(async () => {
    const fallbackMonth = new Date().toLocaleDateString('es-CL', { month: 'long' });
    const monthName = monthlyRecap?.monthLabel || fallbackMonth;
    const message =
      monthlyRecap?.shareText ||
      [
        `Mi resumen de ${monthName} en SaludAppble`,
        `Puntaje del hogar: ${effectiveHouseScore !== null ? `${effectiveHouseScore}/100` : 'En progreso'}`,
        `Analizados: ${monthlyRecap?.analyzedCount ?? history.length} · Limpios: ${monthlyRecap?.cleanPercent ?? 0}%`,
        `Cambios elegidos: ${monthlyRecap?.swapsCount ?? totalSwaps} · Alertas evitadas: ${monthlyRecap?.avoidedRisksCount ?? avoidedRisksTotal}`,
      ].join('\n');

    try {
      await Share.share({
        title: `Resumen ${monthName} · SaludAppble`,
        message,
      });
    } catch (_err) {
      // Dismissed or unavailable
    }
  }, [monthlyRecap, effectiveHouseScore, history.length, totalSwaps, avoidedRisksTotal]);

  // History actions (Tab 4)
  const executeClearHistory = useCallback(async () => {
    try {
      await ProductService.clearHistory();
      setHistory([]);
    } catch (error) {
      if (__DEV__) {
        console.warn('[HistoryScreen] Error clearing history:', error);
      }
    }
  }, []);

  const handleClearHistory = useCallback(() => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('¿Borrar todo el historial?')) {
        executeClearHistory();
      }
      return;
    }

    Alert.alert('Borrar historial', '¿Eliminar todos los productos recientes?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: executeClearHistory,
      },
    ]);
  }, [executeClearHistory]);

  const handleRemoveHistoryItem = useCallback(
    async (item) => {
      const barcode = item.barcode || item.id;
      try {
        if (historySubTab === 'recent') {
          await ProductService.removeFromHistory(barcode);
          setHistory((prev) => prev.filter((p) => (p.barcode || p.id) !== barcode));
        } else {
          await ProductService.toggleFavorite(item);
          setFavorites((prev) => prev.filter((p) => (p.barcode || p.id) !== barcode));
        }
      } catch (error) {
        if (__DEV__) {
          console.warn('[HistoryScreen] Error removing item:', error);
        }
      }
    },
    [historySubTab]
  );

  // Segmented indicator geometry
  const segmentPadding = 4;
  const segmentWidth =
    segmentTrackWidth > segmentPadding * 2
      ? (segmentTrackWidth - segmentPadding * 2) / MAIN_SECTIONS.length
      : 0;

  const indicatorTranslateX = sectionAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [0, segmentWidth, segmentWidth * 2, segmentWidth * 3],
  });

  // --- RENDER HELPERS ---

  const renderSkeletonCards = () => (
    <ScrollView
      contentContainerStyle={[
        styles.sectionContent,
        containerStyle,
        { paddingHorizontal: horizontalPadding },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroSkeletonCard}>
        <SkeletonBox width={74} height={74} borderRadius={37} />
        <View style={styles.skeletonBody}>
          <SkeletonBox width="45%" height={12} borderRadius={6} />
          <SkeletonBox width="72%" height={18} borderRadius={6} style={styles.skeletonGap} />
          <SkeletonBox width="100%" height={8} borderRadius={4} style={styles.skeletonGap} />
        </View>
      </View>

      <View style={numColumns > 1 ? styles.skeletonGrid : styles.skeletonColumn}>
        {SKELETON_ITEMS.map((idx) => (
          <View
            key={idx}
            style={[
              styles.skeletonCard,
              numColumns > 1 && { width: gridCardMaxWidth },
            ]}
          >
            <SkeletonBox width={54} height={54} borderRadius={radii.md} />
            <View style={styles.skeletonBody}>
              <SkeletonBox width="74%" height={15} borderRadius={6} />
              <SkeletonBox width="44%" height={12} borderRadius={6} style={styles.skeletonGap} />
              <View style={styles.skeletonMetaRow}>
                <SkeletonBox width={68} height={20} borderRadius={radii.full} />
                <SkeletonBox width={46} height={20} borderRadius={radii.full} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  // --- TAB 1: DESPENSA ---
  const renderPantryHeader = () => {
    const palette = getScorePalette(effectiveHouseScore);
    const totalCount = normalizedPantry.length;
    const progressRatio =
      typeof effectiveHouseScore === 'number' ? effectiveHouseScore / 100 : 0;

    return (
      <View style={styles.pantryHeaderBlock}>
        {/* Hero Puntaje del Hogar Card */}
        <View style={styles.houseHeroCard}>
          <View style={styles.houseHeroTop}>
            <View
              style={[
                styles.scoreRingOuter,
                {
                  backgroundColor: palette.bg,
                  borderColor: palette.ringBorder,
                },
              ]}
            >
              <View style={styles.scoreRingInner}>
                <Text style={[styles.scoreRingValue, { color: palette.color }]}>
                  {effectiveHouseScore !== null ? effectiveHouseScore : '—'}
                </Text>
                <Text style={styles.scoreRingUnit}>/100</Text>
              </View>
            </View>

            <View style={styles.houseHeroInfo}>
              <Text style={styles.heroEyebrow}>PUNTAJE DEL HOGAR</Text>
              <Text style={styles.heroHeadline} numberOfLines={1}>
                {getHouseScoreHeadline(effectiveHouseScore, totalCount)}
              </Text>

              <View style={styles.heroPillsRow}>
                {houseScoreDelta !== 0 && (
                  <View
                    style={[
                      styles.deltaPill,
                      {
                        backgroundColor:
                          houseScoreDelta > 0 ? colors.status.successBg : colors.status.warningBg,
                      },
                    ]}
                  >
                    <Feather
                      name={houseScoreDelta > 0 ? 'trending-up' : 'trending-down'}
                      size={11}
                      color={houseScoreDelta > 0 ? colors.status.success : colors.status.warning}
                    />
                    <Text
                      style={[
                        styles.deltaPillText,
                        {
                          color:
                            houseScoreDelta > 0 ? colors.status.success : colors.status.warning,
                        },
                      ]}
                    >
                      {houseScoreDelta > 0 ? `+${houseScoreDelta}` : houseScoreDelta} pts
                    </Text>
                  </View>
                )}

                <View style={styles.countMetaPill}>
                  <Feather name="package" size={11} color={colors.text.secondary} />
                  <Text style={styles.countMetaText}>
                    {totalCount} {totalCount === 1 ? 'producto' : 'productos'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.houseGaugeWrap}>
            <AnimatedGaugeBar
              progress={progressRatio}
              color={effectiveHouseScore !== null ? palette.color : colors.border}
              trackColor={colors.surfaceAlt}
              height={9}
            />
          </View>
        </View>

        {/* Compact Zone Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.zoneFilterRow}
        >
          {zoneFilters.map((zone) => {
            const isSelected = selectedZone === zone.key;
            const count = zoneCounts[zone.key] || 0;
            const iconName = SAFE_FEATHER_CHALLENGE_ICONS.has(zone.icon) || zone.icon === 'layers'
              ? zone.icon
              : 'layers';

            return (
              <PressableScale
                key={zone.key}
                scaleTo={0.95}
                style={[styles.zonePill, isSelected && styles.zonePillActive]}
                onPress={() => setSelectedZone(zone.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filtrar por ${zone.label}`}
              >
                <Feather
                  name={iconName}
                  size={13}
                  color={isSelected ? colors.white : colors.text.secondary}
                />
                <Text style={[styles.zonePillText, isSelected && styles.zonePillTextActive]}>
                  {zone.label}
                </Text>
                {count > 0 && (
                  <View
                    style={[
                      styles.zoneCountBadge,
                      isSelected && styles.zoneCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.zoneCountText,
                        isSelected && styles.zoneCountTextActive,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderPantryItem = ({ item }) => {
    const badge = getStatusBadge(item.verdict);
    const palette = getScorePalette(item.score100);
    const openDetails = () =>
      navigation.navigate('ProductDetails', {
        barcode: item.barcode,
        initialProduct: item.snapshot,
      });

    return (
      <PressableScale
        style={[
          styles.pantryCard,
          numColumns > 1 && { flex: 1, maxWidth: gridCardMaxWidth },
        ]}
        onPress={openDetails}
        scaleTo={0.98}
      >
        <View style={styles.pantryCardTop}>
          <ProductArtwork
            product={item.snapshot}
            uri={item.image_url}
            category={item.category}
            name={item.name}
            size={54}
            borderRadius={radii.md}
          />

          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.brand} numberOfLines={1}>
              {item.brand}
            </Text>

            <View style={styles.bottomRow}>
              {typeof item.score100 === 'number' && (
                <View style={[styles.scoreMiniBadge, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.scoreMiniValue, { color: palette.color }]}>
                    {item.score100}
                  </Text>
                </View>
              )}

              <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                <Feather name={badge.icon} size={11} color={badge.color} />
                <Text style={[styles.statusPillText, { color: badge.color }]}>
                  {item.verdictLabel || badge.label}
                </Text>
              </View>

              {item.profileAlertsCount > 0 && (
                <View style={styles.alertTinyPill}>
                  <Feather name="alert-circle" size={11} color={colors.status.error} />
                  <Text style={styles.alertTinyText}>{item.profileAlertsCount}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Quick 1-Tap Actions */}
        <View style={styles.pantryActionsRow}>
          <PressableScale
            style={styles.quickActionPill}
            onPress={(e) => {
              e?.stopPropagation?.();
              handleAddPantryItemToList(item);
            }}
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={`Añadir ${item.name} a la lista`}
          >
            <Feather name="shopping-cart" size={12} color={colors.text.secondary} />
            <Text style={styles.quickActionPillText}>+ Lista</Text>
          </PressableScale>

          {item.needsImprove && (
            <PressableScale
              style={styles.improvePill}
              onPress={(e) => {
                e?.stopPropagation?.();
                openDetails();
              }}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel={`Mejorar ${item.name}`}
            >
              <Feather name="trending-up" size={12} color={colors.primaryDark} />
              <Text style={styles.improvePillText}>Mejorar</Text>
            </PressableScale>
          )}

          <View style={styles.actionSpacer} />

          <PressableScale
            style={styles.subtleDeleteBtn}
            onPress={(e) => {
              e?.stopPropagation?.();
              handleRemovePantryItem(item);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${item.name} de mi despensa`}
          >
            <Feather name="trash-2" size={15} color={colors.text.light} />
          </PressableScale>
        </View>
      </PressableScale>
    );
  };

  const renderPantryEmpty = () => {
    if (normalizedPantry.length > 0 && selectedZone !== 'all') {
      const zoneLabel =
        zoneFilters.find((z) => z.key === selectedZone)?.label || 'esta zona';
      return (
        <View style={styles.inlineEmptyCard}>
          <Text style={styles.inlineEmptyTitle}>Sin productos en {zoneLabel}</Text>
          <View style={styles.emptyCtaRow}>
            <PressableScale
              style={styles.secondaryCta}
              onPress={() => setSelectedZone('all')}
              scaleTo={0.96}
            >
              <Text style={styles.secondaryCtaText}>Ver todo</Text>
            </PressableScale>
            <PressableScale
              style={styles.primaryCta}
              onPress={() => navigation.navigate('Escanear')}
              scaleTo={0.96}
            >
              <Feather name="camera" size={15} color={colors.white} />
              <Text style={styles.primaryCtaText}>Escanear</Text>
            </PressableScale>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Feather name="home" size={26} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Tu despensa está vacía</Text>
        <Text style={styles.emptySubtitle}>
          Suma lo que usas en casa para ver tu puntaje real y mejoras.
        </Text>
        <View style={styles.emptyCtaRow}>
          <PressableScale
            style={styles.primaryCta}
            onPress={() => navigation.navigate('Escanear')}
            scaleTo={0.96}
          >
            <Feather name="camera" size={15} color={colors.white} />
            <Text style={styles.primaryCtaText}>Escanear</Text>
          </PressableScale>
          <PressableScale
            style={styles.secondaryCta}
            onPress={() => navigation.navigate('Buscar')}
            scaleTo={0.96}
          >
            <Feather name="search" size={15} color={colors.primaryDark} />
            <Text style={styles.secondaryCtaText}>Buscar</Text>
          </PressableScale>
        </View>
      </View>
    );
  };

  const renderPantryTab = () => {
    if (!habitLoaded && !refreshing) {
      return renderSkeletonCards();
    }

    return (
      <FlatList
        key={`pantry-${selectedZone}-${numColumns}`}
        data={filteredPantry}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        keyExtractor={(item, index) => `pantry-${item.barcode || item.name}-${index}`}
        ListHeaderComponent={renderPantryHeader}
        renderItem={renderPantryItem}
        ListEmptyComponent={renderPantryEmpty}
        contentContainerStyle={[
          styles.sectionContent,
          containerStyle,
          { paddingHorizontal: horizontalPadding },
          filteredPantry.length === 0 && styles.listEmptyGrow,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefreshAll}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />
    );
  };

  // --- TAB 2: LISTA DE SÚPER ---
  const renderShoppingHeader = () => {
    const cartMeta = getCartStatusMeta(effectiveCartScore, scoredShoppingItems.length);
    const progressRatio =
      typeof effectiveCartScore === 'number' ? effectiveCartScore / 100 : 0;

    return (
      <View style={styles.shoppingHeaderBlock}>
        {/* Puntaje del Carro en Vivo */}
        <View style={styles.cartHeroCard}>
          <View style={styles.cartHeroTop}>
            <View style={styles.cartHeroLeft}>
              <Text style={styles.heroEyebrow}>PUNTAJE DEL CARRO</Text>
              <View style={styles.cartScoreRow}>
                <Text style={[styles.cartScoreNumber, { color: cartMeta.color }]}>
                  {effectiveCartScore !== null ? effectiveCartScore : '—'}
                </Text>
                <Text style={styles.cartScoreDenom}>/100</Text>
                <View style={[styles.cartStatusPill, { backgroundColor: cartMeta.bg }]}>
                  <Text style={[styles.cartStatusText, { color: cartMeta.color }]}>
                    {cartMeta.label}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.cartCountsCol}>
              <Text style={styles.cartCountStrong}>{shoppingPendingCount}</Text>
              <Text style={styles.cartCountLabel}>
                {shoppingPendingCount === 1 ? 'pendiente' : 'pendientes'}
              </Text>
              {shoppingCheckedCount > 0 && (
                <Text style={styles.cartCheckedSub}>
                  {shoppingCheckedCount} {shoppingCheckedCount === 1 ? 'comprado' : 'comprados'}
                </Text>
              )}
            </View>
          </View>

          <AnimatedGaugeBar
            progress={progressRatio}
            color={effectiveCartScore !== null ? cartMeta.color : colors.border}
            trackColor={colors.surfaceAlt}
            height={8}
          />
        </View>

        {/* Inline Quick-Add Bar */}
        <View style={styles.quickAddRow}>
          <View style={styles.quickAddInputWrap}>
            <Feather name="plus-circle" size={17} color={colors.text.light} />
            <TextInput
              style={styles.quickAddInput}
              value={quickAddText}
              onChangeText={setQuickAddText}
              placeholder="Añadir producto..."
              placeholderTextColor={colors.text.light}
              returnKeyType="done"
              onSubmitEditing={handleQuickAddShopping}
              blurOnSubmit={false}
              accessibilityLabel="Añadir producto a la lista"
            />
            {quickAddText.length > 0 && (
              <PressableScale
                onPress={() => setQuickAddText('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                scaleTo={0.9}
              >
                <Feather name="x" size={15} color={colors.text.light} />
              </PressableScale>
            )}
          </View>

          <PressableScale
            style={[
              styles.quickAddBtn,
              quickAddText.trim().length > 0 && styles.quickAddBtnActive,
            ]}
            onPress={handleQuickAddShopping}
            disabled={quickAddText.trim().length === 0 || submittingQuickAdd}
            scaleTo={0.92}
            accessibilityRole="button"
            accessibilityLabel="Añadir a la lista"
          >
            <Feather
              name="plus"
              size={20}
              color={quickAddText.trim().length > 0 ? colors.white : colors.text.light}
            />
          </PressableScale>
        </View>
      </View>
    );
  };

  const renderShoppingItem = ({ item }) => {
    const palette = getScorePalette(item.score100);
    const openDetails = () => {
      if (!item.isLinked) return;
      navigation.navigate('ProductDetails', {
        barcode: item.barcode,
        initialProduct: item.snapshot,
      });
    };

    return (
      <PressableScale
        style={[styles.shoppingRow, item.checked && styles.shoppingRowChecked]}
        onPress={() => handleToggleShoppingItem(item.id)}
        scaleTo={0.985}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.checked }}
        accessibilityLabel={item.name}
      >
        <View
          style={[
            styles.checkbox,
            item.checked && styles.checkboxChecked,
          ]}
        >
          {item.checked && <Feather name="check" size={14} color={colors.white} />}
        </View>

        {item.isLinked && (
          <ProductArtwork
            product={item.snapshot}
            uri={item.image_url}
            category={item.category}
            name={item.name}
            size={42}
            borderRadius={radii.sm}
            style={item.checked ? styles.artworkMuted : null}
          />
        )}

        <View style={styles.shoppingInfo}>
          <Text
            style={[styles.shoppingName, item.checked && styles.shoppingNameChecked]}
            numberOfLines={1}
          >
            {item.name}
          </Text>

          {(item.brand || typeof item.score100 === 'number') && (
            <View style={styles.shoppingMetaRow}>
              {typeof item.score100 === 'number' && (
                <View style={[styles.scoreTinyPill, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.scoreTinyText, { color: palette.color }]}>
                    {item.score100}
                  </Text>
                </View>
              )}
              {!!item.brand && item.brand !== 'Marca desconocida' && (
                <Text style={styles.shoppingBrand} numberOfLines={1}>
                  {item.brand}
                </Text>
              )}
            </View>
          )}
        </View>

        <View style={styles.shoppingRightActions}>
          {item.isLinked && (
            <PressableScale
              style={styles.rowIconBtn}
              onPress={(e) => {
                e?.stopPropagation?.();
                openDetails();
              }}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              scaleTo={0.9}
              accessibilityRole="button"
              accessibilityLabel={`Ver análisis de ${item.name}`}
            >
              <Feather name="chevron-right" size={17} color={colors.text.secondary} />
            </PressableScale>
          )}

          <PressableScale
            style={styles.rowIconBtn}
            onPress={(e) => {
              e?.stopPropagation?.();
              handleRemoveShoppingItem(item.id);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityLabel={`Quitar ${item.name} de la lista`}
          >
            <Feather name="x" size={16} color={colors.text.light} />
          </PressableScale>
        </View>
      </PressableScale>
    );
  };

  const renderShoppingEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Feather name="shopping-cart" size={26} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>Lista de súper vacía</Text>
      <Text style={styles.emptySubtitle}>
        Escribe arriba o agrega productos desde tu despensa y búsquedas.
      </Text>
      <PressableScale
        style={styles.secondaryCta}
        onPress={() => navigation.navigate('Buscar')}
        scaleTo={0.96}
      >
        <Feather name="search" size={15} color={colors.primaryDark} />
        <Text style={styles.secondaryCtaText}>Buscar productos</Text>
      </PressableScale>
    </View>
  );

  const renderShoppingTab = () => {
    if (!habitLoaded && !refreshing) {
      return renderSkeletonCards();
    }

    return (
      <View style={styles.flexOne}>
        <FlatList
          data={normalizedShopping}
          keyExtractor={(item, index) => `shop-${item.id || item.name}-${index}`}
          ListHeaderComponent={renderShoppingHeader}
          renderItem={renderShoppingItem}
          ListEmptyComponent={renderShoppingEmpty}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.sectionContent,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
            shoppingCheckedCount > 0 && styles.shoppingListBottomPad,
            normalizedShopping.length === 0 && styles.listEmptyGrow,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefreshAll}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />

        {shoppingCheckedCount > 0 && (
          <View style={styles.stickyActionOuter}>
            <View
              style={[
                styles.stickyActionInner,
                containerStyle,
                { paddingHorizontal: horizontalPadding },
              ]}
            >
              <PressableScale
                style={styles.movePantryCta}
                onPress={handleMoveCheckedToPantry}
                disabled={movingChecked}
                scaleTo={0.97}
                accessibilityRole="button"
                accessibilityLabel={`Pasar ${shoppingCheckedCount} comprados a Mi Despensa`}
              >
                <Feather name="home" size={16} color={colors.white} />
                <Text style={styles.movePantryCtaText} numberOfLines={1}>
                  {movingChecked
                    ? 'Actualizando...'
                    : `Pasar comprados a Mi Despensa (${shoppingCheckedCount})`}
                </Text>
              </PressableScale>

              <PressableScale
                style={styles.clearCheckedBtn}
                onPress={handleClearCheckedShopping}
                scaleTo={0.94}
                accessibilityRole="button"
                accessibilityLabel="Limpiar comprados"
              >
                <Feather name="trash-2" size={15} color={colors.text.secondary} />
                {!isCompact && <Text style={styles.clearCheckedText}>Limpiar</Text>}
              </PressableScale>
            </View>
          </View>
        )}
      </View>
    );
  };

  // --- TAB 3: PROGRESO ---
  const renderProgressTab = () => {
    if (!habitLoaded && !refreshing) {
      return renderSkeletonCards();
    }

    const challengeIcon =
      weeklyChallenge?.icon && SAFE_FEATHER_CHALLENGE_ICONS.has(weeklyChallenge.icon)
        ? weeklyChallenge.icon
        : 'target';
    const challengeCurrent = weeklyChallenge?.current ?? 0;
    const challengeTarget = weeklyChallenge?.target ?? 1;
    const challengeProgress =
      typeof weeklyChallenge?.progress === 'number'
        ? weeklyChallenge.progress
        : challengeTarget > 0
          ? Math.min(1, challengeCurrent / challengeTarget)
          : 0;
    const challengeDone = Boolean(weeklyChallenge?.completed || challengeCurrent >= challengeTarget);

    const challengeCtaLabel =
      weeklyChallenge?.actionTab === 'compare'
        ? 'Comparar ahora'
        : weeklyChallenge?.actionTab === 'list'
          ? 'Ir a Lista'
          : weeklyChallenge?.actionTab === 'pantry'
            ? 'Ver Despensa'
            : 'Escanear';

    const recapMonthLabel =
      monthlyRecap?.monthLabel ||
      new Date().toLocaleDateString('es-CL', { month: 'long' });

    const recapMetrics = [
      {
        key: 'analyzed',
        label: 'Analizados',
        value: String(monthlyRecap?.analyzedCount ?? 0),
        icon: 'search',
        color: colors.secondary,
        bg: colors.status.infoBg,
      },
      {
        key: 'clean',
        label: '% Limpios',
        value: `${monthlyRecap?.cleanPercent ?? 0}%`,
        icon: 'check-circle',
        color: colors.status.success,
        bg: colors.status.successBg,
      },
      {
        key: 'swaps',
        label: 'Cambios',
        value: String(monthlyRecap?.swapsCount ?? totalSwaps),
        icon: 'repeat',
        color: colors.primaryDark,
        bg: colors.primarySoft,
      },
      {
        key: 'avoided',
        label: 'Evitados',
        value: String(monthlyRecap?.avoidedRisksCount ?? avoidedRisksTotal),
        icon: 'shield',
        color: colors.status.warning,
        bg: colors.status.warningBg,
      },
    ];

    return (
      <ScrollView
        contentContainerStyle={[
          styles.sectionContent,
          containerStyle,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefreshAll}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* 1. Racha Semanal Card */}
        <View style={styles.streakCard}>
          <View style={styles.streakTopRow}>
            <View style={styles.streakBadgeWrap}>
              <Feather name="zap" size={22} color={colors.premium.accent} />
            </View>
            <View style={styles.streakCopy}>
              <Text style={styles.heroEyebrow}>RACHA SEMANAL</Text>
              <View style={styles.streakValueRow}>
                <Text style={styles.streakValue}>{currentStreakWeeks} sem</Text>
                <View style={styles.bestStreakPill}>
                  <Feather name="award" size={11} color={colors.status.warning} />
                  <Text style={styles.bestStreakText}>Mejor: {bestStreakWeeks} sem</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.weekDotsRow}>
            {recentWeekSlots.map((slot) => (
              <View key={slot.key} style={styles.weekSlot}>
                <View
                  style={[
                    styles.weekDot,
                    slot.active && styles.weekDotActive,
                    slot.isCurrent && !slot.active && styles.weekDotCurrentIdle,
                  ]}
                >
                  {slot.active ? (
                    <Feather name="check" size={12} color={colors.white} />
                  ) : (
                    <View
                      style={[
                        styles.weekDotInner,
                        slot.isCurrent && styles.weekDotInnerCurrent,
                      ]}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.weekSlotLabel,
                    slot.isCurrent && styles.weekSlotLabelCurrent,
                  ]}
                >
                  {slot.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* 2. Micro-Reto Semanal Card */}
        {weeklyChallenge && (
          <View style={styles.challengeCard}>
            <View style={styles.challengeTopRow}>
              <View style={styles.challengeIconWrap}>
                <Feather name={challengeIcon} size={18} color={colors.primaryDark} />
              </View>

              <View style={styles.challengeHeaderText}>
                <View style={styles.challengeEyebrowRow}>
                  <Text style={styles.heroEyebrow}>RETO SEMANAL</Text>
                  {challengeDone && (
                    <View style={styles.completedBadge}>
                      <Feather name="check-circle" size={11} color={colors.status.success} />
                      <Text style={styles.completedBadgeText}>Completado</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.challengeTitle} numberOfLines={2}>
                  {weeklyChallenge.title}
                </Text>
                {!!weeklyChallenge.subtitle && (
                  <Text style={styles.challengeSubtitle} numberOfLines={1}>
                    {weeklyChallenge.subtitle}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.challengeProgressRow}>
              <View style={styles.flexOne}>
                <AnimatedGaugeBar
                  progress={challengeProgress}
                  color={challengeDone ? colors.status.success : colors.primary}
                  trackColor={colors.primarySoft}
                  height={8}
                />
              </View>
              <Text style={styles.challengeProgressText}>
                {challengeCurrent}/{challengeTarget}
              </Text>
            </View>

            {!challengeDone && (
              <PressableScale
                style={styles.challengeCta}
                onPress={() => handleChallengeAction(weeklyChallenge.actionTab)}
                scaleTo={0.97}
              >
                <Text style={styles.challengeCtaText}>{challengeCtaLabel}</Text>
                <Feather name="arrow-right" size={14} color={colors.primaryDark} />
              </PressableScale>
            )}
          </View>
        )}

        {/* 3. Compact 2-Column Impact Stat Tiles */}
        <View style={styles.impactGrid}>
          <View style={styles.impactTile}>
            <View style={[styles.impactIconBox, { backgroundColor: colors.primarySoft }]}>
              <Feather name="shield" size={18} color={colors.primaryDark} />
            </View>
            <Text style={styles.impactValue}>{avoidedRisksTotal}</Text>
            <Text style={styles.impactLabel} numberOfLines={1}>
              Alertas evitadas
            </Text>
          </View>

          <View style={styles.impactTile}>
            <View style={[styles.impactIconBox, { backgroundColor: colors.status.infoBg }]}>
              <Feather name="repeat" size={18} color={colors.status.info} />
            </View>
            <Text style={styles.impactValue}>{totalSwaps}</Text>
            <Text style={styles.impactLabel} numberOfLines={1}>
              Cambios elegidos
            </Text>
          </View>
        </View>

        {/* 4. Cambios Elegidos */}
        <View style={styles.progressSectionHeader}>
          <Text style={styles.progressSectionTitle}>Cambios elegidos</Text>
          {normalizedSwaps.length > 0 && (
            <View style={styles.sectionCountPill}>
              <Text style={styles.sectionCountText}>{normalizedSwaps.length}</Text>
            </View>
          )}
        </View>

        {normalizedSwaps.length > 0 ? (
          <View style={styles.swapsListCard}>
            {normalizedSwaps.slice(0, 12).map((swap, idx) => (
              <PressableScale
                key={swap.id}
                style={[styles.swapRow, idx > 0 && styles.swapRowDivider]}
                onPress={() => {
                  if (swap.afterBarcode) {
                    navigation.navigate('ProductDetails', {
                      barcode: swap.afterBarcode,
                      initialProduct: swap.afterProduct,
                    });
                  }
                }}
                disabled={!swap.afterBarcode}
                scaleTo={0.985}
              >
                <View style={styles.swapArtworkPair}>
                  <ProductArtwork
                    product={swap.beforeProduct}
                    uri={swap.beforeProduct?.image_url}
                    category={swap.beforeProduct?.category}
                    name={swap.beforeName}
                    size={36}
                    borderRadius={radii.sm}
                  />
                  <Feather name="arrow-right" size={13} color={colors.primary} />
                  <ProductArtwork
                    product={swap.afterProduct}
                    uri={swap.afterProduct?.image_url}
                    category={swap.afterProduct?.category}
                    name={swap.afterName}
                    size={36}
                    borderRadius={radii.sm}
                  />
                </View>

                <View style={styles.swapTextCol}>
                  <Text style={styles.swapBeforeName} numberOfLines={1}>
                    {swap.beforeName}
                  </Text>
                  <Text style={styles.swapAfterName} numberOfLines={1}>
                    {swap.afterName}
                  </Text>
                </View>

                <View style={styles.swapDeltaCol}>
                  <View style={styles.swapDeltaPill}>
                    <Text style={styles.swapDeltaText}>
                      {swap.scoreDelta >= 0 ? `+${swap.scoreDelta}` : swap.scoreDelta} pts
                    </Text>
                  </View>
                  {!!swap.timestamp && (
                    <Text style={styles.swapTimeText}>{getTimeAgo(swap.timestamp)}</Text>
                  )}
                </View>
              </PressableScale>
            ))}
          </View>
        ) : (
          <View style={styles.emptySwapsCard}>
            <View style={styles.emptySwapsBody}>
              <Text style={styles.emptySwapsTitle}>Sin cambios aún</Text>
              <Text style={styles.emptySwapsSub}>
                Compara 2 productos o mejora uno de tu despensa.
              </Text>
            </View>
            <PressableScale
              style={styles.miniVsCta}
              onPress={() => navigation.navigate('Compare')}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel="Comparar productos"
            >
              <Feather name="columns" size={13} color={colors.primaryDark} />
              <Text style={styles.miniVsCtaText}>Comparar</Text>
            </PressableScale>
          </View>
        )}

        {/* 5. Resumen del Mes Card */}
        <View style={styles.recapCard}>
          <View style={styles.recapHeader}>
            <View>
              <Text style={styles.heroEyebrow}>RESUMEN DEL MES</Text>
              <Text style={styles.recapMonthTitle}>
                {recapMonthLabel.charAt(0).toUpperCase() + recapMonthLabel.slice(1)}
              </Text>
            </View>

            <PressableScale
              style={styles.shareBtn}
              onPress={handleShareMonthlyRecap}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Compartir resumen del mes"
            >
              <Feather name="share-2" size={14} color={colors.white} />
              <Text style={styles.shareBtnText}>Compartir</Text>
            </PressableScale>
          </View>

          <View style={[styles.recapMetricsGrid, isTablet && styles.recapMetricsGridWide]}>
            {recapMetrics.map((metric) => (
              <View
                key={metric.key}
                style={[styles.recapMetricPill, isTablet && styles.recapMetricPillWide]}
              >
                <View style={[styles.recapMetricIcon, { backgroundColor: metric.bg }]}>
                  <Feather name={metric.icon} size={13} color={metric.color} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.recapMetricValue}>{metric.value}</Text>
                  <Text style={styles.recapMetricLabel} numberOfLines={1}>
                    {metric.label}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  };

  // --- TAB 4: HISTORIAL (RECIENTES & FAVORITOS) ---
  const currentHistoryItems = historySubTab === 'recent' ? history : favorites;

  const renderHistoryHeader = () => (
    <View style={styles.historyToolbar}>
      <View style={styles.innerToggleWrap}>
        <PressableScale
          style={[
            styles.innerToggleBtn,
            historySubTab === 'recent' && styles.innerToggleBtnActive,
          ]}
          onPress={() => setHistorySubTab('recent')}
          scaleTo={0.97}
        >
          <Feather
            name="clock"
            size={13}
            color={historySubTab === 'recent' ? colors.primaryDark : colors.text.secondary}
          />
          <Text
            style={[
              styles.innerToggleLabel,
              historySubTab === 'recent' && styles.innerToggleLabelActive,
            ]}
          >
            Recientes{history.length > 0 ? ` · ${history.length}` : ''}
          </Text>
        </PressableScale>

        <PressableScale
          style={[
            styles.innerToggleBtn,
            historySubTab === 'favorites' && styles.innerToggleBtnActive,
          ]}
          onPress={() => setHistorySubTab('favorites')}
          scaleTo={0.97}
        >
          <Feather
            name="heart"
            size={13}
            color={historySubTab === 'favorites' ? colors.primaryDark : colors.text.secondary}
          />
          <Text
            style={[
              styles.innerToggleLabel,
              historySubTab === 'favorites' && styles.innerToggleLabelActive,
            ]}
          >
            Favoritos{favorites.length > 0 ? ` · ${favorites.length}` : ''}
          </Text>
        </PressableScale>
      </View>

      {historySubTab === 'recent' && history.length > 0 && (
        <PressableScale
          onPress={handleClearHistory}
          style={styles.clearHistoryBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          scaleTo={0.92}
          accessibilityRole="button"
          accessibilityLabel="Borrar historial"
        >
          <Feather name="trash-2" size={16} color={colors.status.error} />
        </PressableScale>
      )}
    </View>
  );

  const renderHistoryItem = ({ item }) => {
    const statusValue = item.status || item.healthAssessment?.status;
    const badge = getStatusBadge(statusValue);
    const timeAgo = getTimeAgo(item.timestamp || item.savedAt);
    const barcode = item.barcode || item.id;
    const rawScore100 =
      typeof item.score100 === 'number'
        ? Math.round(item.score100)
        : typeof item.score === 'number' && item.score > 5
          ? Math.round(item.score)
          : null;
    const score5 =
      rawScore100 === null && typeof item.score === 'number' && item.score > 0 && item.score <= 5
        ? item.score
        : null;
    const scorePalette = getScorePalette(rawScore100);

    return (
      <PressableScale
        style={[
          styles.historyCard,
          numColumns > 1 && { flex: 1, maxWidth: gridCardMaxWidth },
        ]}
        onPress={() => navigation.navigate('ProductDetails', { barcode })}
        scaleTo={0.98}
      >
        <ProductArtwork
          product={item}
          uri={item?.image_url}
          category={item?.category}
          name={item?.name}
          size={54}
          borderRadius={radii.md}
        />

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name || 'Producto sin nombre'}
          </Text>
          <Text style={styles.brand} numberOfLines={1}>
            {item.brand || 'Marca desconocida'}
          </Text>

          <View style={styles.bottomRow}>
            {rawScore100 !== null && (
              <View style={[styles.scoreMiniBadge, { backgroundColor: scorePalette.bg }]}>
                <Text style={[styles.scoreMiniValue, { color: scorePalette.color }]}>
                  {rawScore100}
                </Text>
              </View>
            )}
            {score5 !== null && (
              <View style={[styles.scoreMiniBadge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.scoreMiniValue, { color: badge.color }]}>
                  {score5}/5
                </Text>
              </View>
            )}
            <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
              <Feather name={badge.icon} size={11} color={badge.color} />
              <Text style={[styles.statusPillText, { color: badge.color }]}>
                {badge.label}
              </Text>
            </View>
            <Text style={styles.date}>{timeAgo}</Text>
          </View>
        </View>

        <PressableScale
          style={styles.deleteBtn}
          onPress={(e) => {
            e?.stopPropagation?.();
            handleRemoveHistoryItem(item);
          }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          scaleTo={0.9}
          accessibilityRole="button"
          accessibilityLabel={
            historySubTab === 'recent' ? 'Eliminar del historial' : 'Quitar de favoritos'
          }
        >
          <Feather
            name={historySubTab === 'recent' ? 'trash-2' : 'x'}
            size={16}
            color={colors.text.light}
          />
        </PressableScale>
      </PressableScale>
    );
  };

  const renderHistoryEmpty = () => {
    const isRecents = historySubTab === 'recent';
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Feather name={isRecents ? 'clock' : 'heart'} size={26} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>
          {isRecents ? 'Sin escaneos recientes' : 'Sin favoritos guardados'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {isRecents
            ? 'Cada producto que analices aparecerá aquí.'
            : 'Toca el corazón en cualquier análisis para guardarlo.'}
        </Text>

        <PressableScale
          style={styles.primaryCta}
          onPress={() => navigation.navigate('Escanear')}
          scaleTo={0.96}
        >
          <Feather name="camera" size={15} color={colors.white} />
          <Text style={styles.primaryCtaText}>Escanear</Text>
        </PressableScale>
      </View>
    );
  };

  const renderHistoryTab = () => {
    if (loadingHistory && !refreshing) {
      return renderSkeletonCards();
    }

    return (
      <FlatList
        key={`history-${historySubTab}-${numColumns}`}
        data={currentHistoryItems}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        keyExtractor={(item, index) => `${historySubTab}-${item.barcode || item.id}-${index}`}
        ListHeaderComponent={renderHistoryHeader}
        renderItem={renderHistoryItem}
        ListEmptyComponent={renderHistoryEmpty}
        contentContainerStyle={[
          styles.sectionContent,
          containerStyle,
          { paddingHorizontal: horizontalPadding },
          currentHistoryItems.length === 0 && styles.listEmptyGrow,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefreshAll}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Clean Header + Floating Segmented Control */}
      <View style={styles.headerOuter}>
        <View
          style={[
            styles.headerInner,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerBadge}>
                <Feather name="home" size={16} color={colors.white} />
              </View>
              <Text
                style={[styles.headerTitle, isCompact && styles.headerTitleCompact]}
                numberOfLines={1}
              >
                Mi Casa
              </Text>
            </View>

            <PressableScale
              style={styles.vsPillBtn}
              onPress={() => navigation.navigate('Compare')}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Comparar productos"
            >
              <Feather name="columns" size={13} color={colors.primaryDark} />
              <Text style={styles.vsPillText}>Comparar</Text>
            </PressableScale>
          </View>

          {/* 4-Tab Floating Segmented Control with Spring Indicator */}
          <View
            style={styles.segmentedTrack}
            onLayout={(e) => {
              const nextWidth = e.nativeEvent.layout.width;
              if (nextWidth > 0 && Math.abs(nextWidth - segmentTrackWidth) > 0.5) {
                setSegmentTrackWidth(nextWidth);
              }
            }}
          >
            {segmentWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.segmentedIndicator,
                  {
                    width: segmentWidth,
                    transform: [{ translateX: indicatorTranslateX }],
                  },
                ]}
              />
            )}

            {MAIN_SECTIONS.map((tab) => {
              const isActive = activeSection === tab.key;
              const showListCount = tab.key === 'list' && shoppingPendingCount > 0;

              return (
                <PressableScale
                  key={tab.key}
                  scaleTo={0.96}
                  style={[
                    styles.segmentedTab,
                    segmentWidth === 0 && isActive && styles.segmentedTabFallbackActive,
                  ]}
                  onPress={() => setActiveSection(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={tab.label}
                >
                  {isTablet && (
                    <Feather
                      name={tab.icon}
                      size={13}
                      color={isActive ? colors.primaryDark : colors.text.secondary}
                    />
                  )}
                  <Text
                    style={[
                      styles.segmentedLabel,
                      isCompact && styles.segmentedLabelCompact,
                      isActive ? styles.segmentedLabelActive : styles.segmentedLabelInactive,
                    ]}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                  {showListCount && (
                    <View
                      style={[
                        styles.tabCountBadge,
                        isActive && styles.tabCountBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabCountText,
                          isActive && styles.tabCountTextActive,
                        ]}
                      >
                        {shoppingPendingCount > 99 ? '99+' : shoppingPendingCount}
                      </Text>
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </View>
        </View>
      </View>

      {/* Inline Feedback Banner */}
      {feedbackBanner && (
        <View style={[containerStyle, { paddingHorizontal: horizontalPadding, paddingTop: spacing.sm }]}>
          <PressableScale
            style={[
              styles.feedbackBanner,
              feedbackBanner.tone === 'warning' && styles.feedbackBannerWarning,
            ]}
            onPress={() => setFeedbackBanner(null)}
            scaleTo={0.99}
          >
            <Feather
              name={feedbackBanner.tone === 'warning' ? 'alert-circle' : 'check-circle'}
              size={15}
              color={
                feedbackBanner.tone === 'warning'
                  ? colors.status.warning
                  : colors.status.success
              }
            />
            <Text
              style={[
                styles.feedbackBannerText,
                feedbackBanner.tone === 'warning' && styles.feedbackBannerTextWarning,
              ]}
              numberOfLines={2}
            >
              {feedbackBanner.message}
            </Text>
            <Feather name="x" size={14} color={colors.text.light} />
          </PressableScale>
        </View>
      )}

      {/* Active Hub Section */}
      <View style={styles.flexOne}>
        {activeSection === 'pantry' && renderPantryTab()}
        {activeSection === 'list' && renderShoppingTab()}
        {activeSection === 'progress' && renderProgressTab()}
        {activeSection === 'history' && renderHistoryTab()}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flexOne: {
    flex: 1,
  },
  // Header & Segmented Control
  headerOuter: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerInner: {
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm + 4,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 4,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBadge: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h2,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  headerTitleCompact: {
    fontSize: 19,
  },
  vsPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  vsTagBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radii.sm,
  },
  vsTagText: {
    ...typography.micro,
    color: colors.white,
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.3,
  },
  vsPillText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  segmentedTrack: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: 4,
  },
  segmentedIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: colors.surface,
    borderRadius: radii.sm + 1,
    ...shadows.sm,
  },
  segmentedTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 3,
    gap: 4,
    borderRadius: radii.sm + 1,
  },
  segmentedTabFallbackActive: {
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  segmentedLabel: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
  },
  segmentedLabelCompact: {
    fontSize: 11,
  },
  segmentedLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  segmentedLabelInactive: {
    color: colors.text.secondary,
  },
  tabCountBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.border,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountBadgeActive: {
    backgroundColor: colors.primary,
  },
  tabCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.text.secondary,
  },
  tabCountTextActive: {
    color: colors.white,
  },
  // Feedback Banner
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.successBg,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.primaryLight,
  },
  feedbackBannerWarning: {
    backgroundColor: colors.status.warningBg,
    borderColor: colors.status.warning,
  },
  feedbackBannerText: {
    ...typography.caption,
    flex: 1,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  feedbackBannerTextWarning: {
    color: colors.status.warning,
  },
  // Shared layout
  sectionContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  listEmptyGrow: {
    flexGrow: 1,
  },
  gridRow: {
    gap: 12,
  },
  gaugeTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  gaugeFill: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  heroEyebrow: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  // Tab 1: Despensa
  pantryHeaderBlock: {
    marginBottom: spacing.md,
  },
  houseHeroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm + 4,
    ...shadows.sm,
  },
  houseHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  scoreRingOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  scoreRingInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreRingValue: {
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 27,
    letterSpacing: -0.6,
  },
  scoreRingUnit: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.light,
    marginTop: -1,
  },
  houseHeroInfo: {
    flex: 1,
  },
  heroHeadline: {
    ...typography.h3,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 18,
    marginTop: 2,
    marginBottom: 8,
  },
  heroPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  deltaPillText: {
    ...typography.micro,
    fontWeight: '700',
    fontSize: 11,
  },
  countMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
  },
  countMetaText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 11,
  },
  houseGaugeWrap: {
    marginTop: spacing.md - 2,
  },
  zoneFilterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  zonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  zonePillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  zonePillText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 12,
  },
  zonePillTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  zoneCountBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneCountBadgeActive: {
    backgroundColor: colors.primaryDark,
  },
  zoneCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  zoneCountTextActive: {
    color: colors.white,
  },
  // Pantry Product Cards
  pantryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  pantryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: spacing.xs,
  },
  name: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    marginBottom: 2,
  },
  brand: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  scoreMiniBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.sm,
  },
  scoreMiniValue: {
    ...typography.micro,
    fontWeight: '800',
    fontSize: 11,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  statusPillText: {
    ...typography.micro,
    fontWeight: '700',
    fontSize: 11,
  },
  alertTinyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.status.errorBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  alertTinyText: {
    ...typography.micro,
    color: colors.status.error,
    fontWeight: '800',
    fontSize: 10,
  },
  pantryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  quickActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  quickActionPillText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 11,
  },
  improvePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  improvePillText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 11,
  },
  actionSpacer: {
    flex: 1,
  },
  subtleDeleteBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  inlineEmptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  inlineEmptyTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  // Tab 2: Lista de Súper
  shoppingHeaderBlock: {
    marginBottom: spacing.md,
  },
  cartHeroCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm + 4,
    ...shadows.sm,
  },
  cartHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 4,
  },
  cartHeroLeft: {
    flex: 1,
  },
  cartScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  cartScoreNumber: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  cartScoreDenom: {
    ...typography.caption,
    color: colors.text.light,
    fontWeight: '700',
    marginRight: 6,
  },
  cartStatusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  cartStatusText: {
    ...typography.micro,
    fontWeight: '700',
    fontSize: 11,
  },
  cartCountsCol: {
    alignItems: 'flex-end',
  },
  cartCountStrong: {
    ...typography.h3,
    color: colors.text.primary,
    fontWeight: '800',
    lineHeight: 22,
  },
  cartCountLabel: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  cartCheckedSub: {
    ...typography.micro,
    color: colors.status.success,
    fontWeight: '700',
    marginTop: 2,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickAddInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    height: 46,
    ...shadows.sm,
  },
  quickAddInput: {
    flex: 1,
    ...typography.body,
    color: colors.text.primary,
    fontSize: 14,
    paddingVertical: 0,
  },
  quickAddBtn: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.sm,
  },
  shoppingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  shoppingRowChecked: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderLight,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  artworkMuted: {
    opacity: 0.55,
  },
  shoppingInfo: {
    flex: 1,
  },
  shoppingName: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 19,
  },
  shoppingNameChecked: {
    color: colors.text.light,
    textDecorationLine: 'line-through',
  },
  shoppingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  scoreTinyPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  scoreTinyText: {
    fontSize: 10,
    fontWeight: '800',
  },
  shoppingBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
    flex: 1,
  },
  shoppingRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rowIconBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shoppingListBottomPad: {
    paddingBottom: 92,
  },
  stickyActionOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 10,
    ...shadows.md,
  },
  stickyActionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  movePantryCta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  movePantryCtaText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  clearCheckedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radii.md,
  },
  clearCheckedText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 12,
  },
  // Tab 3: Progreso
  streakCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  streakTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  streakBadgeWrap: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.premium.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakCopy: {
    flex: 1,
  },
  streakValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  streakValue: {
    ...typography.h2,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 23,
  },
  bestStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.status.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  bestStreakText: {
    ...typography.micro,
    color: colors.status.warning,
    fontWeight: '700',
    fontSize: 11,
  },
  weekDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  weekSlot: {
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  weekDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDotActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  weekDotCurrentIdle: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  weekDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  weekDotInnerCurrent: {
    backgroundColor: colors.primary,
  },
  weekSlotLabel: {
    ...typography.micro,
    color: colors.text.light,
    fontSize: 10,
    fontWeight: '600',
  },
  weekSlotLabelCurrent: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  // Micro-Reto Card
  challengeCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  challengeTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: spacing.sm + 4,
  },
  challengeIconWrap: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeHeaderText: {
    flex: 1,
  },
  challengeEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.status.successBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  completedBadgeText: {
    ...typography.micro,
    color: colors.status.success,
    fontWeight: '700',
    fontSize: 10,
  },
  challengeTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    marginTop: 2,
  },
  challengeSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 2,
  },
  challengeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  challengeProgressText: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 12,
    minWidth: 34,
    textAlign: 'right',
  },
  challengeCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm + 4,
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  challengeCtaText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  // Impact Tiles
  impactGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.lg,
  },
  impactTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  impactIconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  impactValue: {
    ...typography.h2,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 24,
    lineHeight: 28,
  },
  impactLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 2,
  },
  // Swaps (Wins)
  progressSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm + 2,
  },
  progressSectionTitle: {
    ...typography.h3,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 16,
  },
  sectionCountPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  sectionCountText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '800',
  },
  swapsListCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadows.sm,
  },
  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
  },
  swapRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  swapArtworkPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swapTextCol: {
    flex: 1,
  },
  swapBeforeName: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '500',
    fontSize: 11,
  },
  swapAfterName: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 17,
    marginTop: 1,
  },
  swapDeltaCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  swapDeltaPill: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  swapDeltaText: {
    ...typography.micro,
    color: colors.status.success,
    fontWeight: '800',
    fontSize: 11,
  },
  swapTimeText: {
    fontSize: 10,
    color: colors.text.light,
    fontWeight: '500',
  },
  emptySwapsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  emptySwapsBody: {
    flex: 1,
  },
  emptySwapsTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
  },
  emptySwapsSub: {
    ...typography.caption,
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 2,
  },
  miniVsCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.full,
  },
  miniVsCtaText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 12,
  },
  // Monthly Recap Card
  recapCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  recapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  recapMonthTitle: {
    ...typography.h3,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 18,
    marginTop: 2,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.full,
    ...shadows.sm,
  },
  shareBtnText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
    fontSize: 12,
  },
  recapMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recapMetricsGridWide: {
    flexWrap: 'nowrap',
  },
  recapMetricPill: {
    width: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: 10,
  },
  recapMetricPillWide: {
    width: undefined,
    flex: 1,
  },
  recapMetricIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recapMetricValue: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 16,
    lineHeight: 20,
  },
  recapMetricLabel: {
    ...typography.micro,
    color: colors.text.secondary,
    fontSize: 11,
  },
  // Tab 4: Historial
  historyToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.md,
  },
  innerToggleWrap: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: 3,
    gap: 4,
  },
  innerToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: radii.sm,
  },
  innerToggleBtnActive: {
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  innerToggleLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 12,
  },
  innerToggleLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  clearHistoryBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.status.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  date: {
    ...typography.micro,
    color: colors.text.light,
    fontSize: 11,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Skeleton states
  heroSkeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.md,
  },
  skeletonColumn: {
    gap: 10,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  skeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 12,
  },
  skeletonBody: {
    flex: 1,
  },
  skeletonGap: {
    marginTop: 7,
  },
  skeletonMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  // Empty States
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    maxWidth: 280,
  },
  emptyCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  primaryCtaText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.md,
  },
  secondaryCtaText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 14,
  },
});

export default HistoryScreen;
