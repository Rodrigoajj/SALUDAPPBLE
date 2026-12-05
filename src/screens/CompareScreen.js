import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Share,
  Animated,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import ProductService from '../services/ProductService';
import VerifiedService from '../services/VerifiedService';
import { compareProducts } from '../utils/compareProducts';
import ProductArtwork from '../components/ProductArtwork';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const SEARCH_DEBOUNCE_MS = 380;

const SAFE_FEATHER_ICONS = new Set([
  'shield',
  'layers',
  'octagon',
  'alert-octagon',
  'droplet',
  'activity',
  'pie-chart',
  'zap',
  'trending-up',
  'wind',
  'check-circle',
  'alert-triangle',
  'award',
  'sliders',
  'info',
  'heart',
  'star',
  'bar-chart-2',
  'package',
  'repeat',
  'columns',
]);

const getSafeIcon = (name, fallback = 'sliders') =>
  name && SAFE_FEATHER_ICONS.has(name) ? name : fallback;

const getProductKey = (product) => {
  if (!product) return '';
  return String(product.barcode || product.id || '').trim();
};

const isSameProduct = (a, b) => {
  if (!a || !b) return false;
  const keyA = getProductKey(a);
  const keyB = getProductKey(b);
  if (keyA && keyB) return keyA === keyB;
  const nameA = String(a.name || '').trim().toLowerCase();
  const nameB = String(b.name || '').trim().toLowerCase();
  return Boolean(nameA && nameB && nameA === nameB);
};

const isRichProduct = (product) => {
  if (!product || typeof product !== 'object') return false;
  const details = product.details;
  const hasDetails = Boolean(
    details &&
      ((Array.isArray(details.ingredients) && details.ingredients.length > 0) ||
        (details.nutritionalInfo && Object.keys(details.nutritionalInfo).length > 0) ||
        (Array.isArray(details.activeIngredients) && details.activeIngredients.length > 0))
  );
  return hasDetails || Boolean(product.healthAssessment);
};

const getVerdictMeta = (verdict) => {
  switch (verdict) {
    case 'good':
      return {
        label: 'Bueno',
        color: colors.status.success,
        bg: colors.status.successBg,
        border: '#86EFAC',
      };
    case 'regular':
      return {
        label: 'Moderado',
        color: colors.status.warning,
        bg: colors.status.warningBg,
        border: '#FCD34D',
      };
    case 'bad':
      return {
        label: 'Evitar',
        color: colors.status.error,
        bg: colors.status.errorBg,
        border: '#FCA5A5',
      };
    default:
      return {
        label: 'Evaluado',
        color: colors.text.secondary,
        bg: colors.surfaceAlt,
        border: colors.border,
      };
  }
};

const clamp01 = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
};

const CompareScreen = ({ route, navigation }) => {
  const { productA: paramA, productB: paramB, barcodeA, barcodeB } = route?.params || {};

  const appCtx = useApp();
  const userProfile = appCtx?.userProfile || null;
  const pantry = Array.isArray(appCtx?.pantry) ? appCtx.pantry : [];
  const isInPantry = appCtx?.isInPantry;
  const isInShoppingList = appCtx?.isInShoppingList;
  const togglePantry = appCtx?.togglePantry;
  const addToShoppingList = appCtx?.addToShoppingList;
  const recordSwap = appCtx?.recordSwap;
  const recordHabitActivity = appCtx?.recordHabitActivity;

  const { isCompact, horizontalPadding, containerStyle } = useResponsive();

  const [productA, setProductA] = useState(paramA || null);
  const [productB, setProductB] = useState(paramB || null);
  const [loadingA, setLoadingA] = useState(Boolean(!paramA && barcodeA));
  const [loadingB, setLoadingB] = useState(Boolean(!paramB && barcodeB));
  const [errorA, setErrorA] = useState(null);
  const [errorB, setErrorB] = useState(null);
  const [editingSlot, setEditingSlot] = useState(null); // null | 'A' | 'B'

  // Picker state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [recentHistory, setRecentHistory] = useState([]);
  const [pickerHint, setPickerHint] = useState(null);

  // Action feedback state
  const [swapSaved, setSwapSaved] = useState(null); // { pairKey, diff, replacedInHome }
  const [savingSwap, setSavingSwap] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const loadASeqRef = useRef(0);
  const loadBSeqRef = useRef(0);
  const searchSeqRef = useRef(0);
  const searchTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const recordedPairsRef = useRef(new Set());
  const paramsSigRef = useRef('');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const safeIsInPantry = useCallback(
    (code) => {
      if (!code || typeof isInPantry !== 'function') return false;
      try {
        return Boolean(isInPantry(code));
      } catch (_err) {
        return false;
      }
    },
    [isInPantry]
  );

  const safeIsInShoppingList = useCallback(
    (code) => {
      if (!code || typeof isInShoppingList !== 'function') return false;
      try {
        return Boolean(isInShoppingList(code));
      } catch (_err) {
        return false;
      }
    },
    [isInShoppingList]
  );

  const showToast = useCallback((message) => {
    if (!message) return;
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load recent history on focus for quick picks
  useFocusEffect(
    useCallback(() => {
      let active = true;
      ProductService.getHistory()
        .then((items) => {
          if (active) {
            setRecentHistory(Array.isArray(items) ? items : []);
          }
        })
        .catch(() => {
          if (active) setRecentHistory([]);
        });

      return () => {
        active = false;
      };
    }, [])
  );

  const hydrateSlot = useCallback(
    async (slot, initialObj, codeParam) => {
      const seqRef = slot === 'A' ? loadASeqRef : loadBSeqRef;
      const setProd = slot === 'A' ? setProductA : setProductB;
      const setLoad = slot === 'A' ? setLoadingA : setLoadingB;
      const setErr = slot === 'A' ? setErrorA : setErrorB;

      const seq = ++seqRef.current;
      const resolvedCode = String(codeParam || getProductKey(initialObj) || '').trim();

      if (initialObj && isRichProduct(initialObj)) {
        setProd(initialObj);
        setErr(null);
        setLoad(false);
        return;
      }

      if (!resolvedCode) {
        setProd(initialObj || null);
        setErr(null);
        setLoad(false);
        return;
      }

      setErr(null);
      setLoad(true);

      try {
        const fetched = await ProductService.getProductByBarcode(resolvedCode, userProfile);
        if (seq !== seqRef.current) return;

        if (fetched) {
          setProd(fetched);
          setErr(null);
        } else if (initialObj) {
          setProd(initialObj);
          setErr(null);
        } else {
          setProd(null);
          setErr({
            code: resolvedCode,
            message: `No encontramos el producto ${resolvedCode}.`,
            isNetwork: false,
          });
        }
      } catch (err) {
        if (seq !== seqRef.current) return;
        if (initialObj) {
          setProd(initialObj);
          setErr(null);
        } else {
          const isNetwork = err?.code === 'NETWORK_ERROR' || err?.isNetworkError === true;
          setProd(null);
          setErr({
            code: resolvedCode,
            message: isNetwork
              ? 'Sin conexión. Revisa tu internet e inténtalo nuevamente.'
              : `No pudimos cargar el producto ${resolvedCode}.`,
            isNetwork,
          });
        }
      } finally {
        if (seq === seqRef.current) {
          setLoad(false);
        }
      }
    },
    [userProfile]
  );

  // Sync incoming route params cleanly (including returns from ScanScreen Compare 2)
  useEffect(() => {
    const sig = [
      getProductKey(paramA) || paramA?.name || '',
      barcodeA || '',
      getProductKey(paramB) || paramB?.name || '',
      barcodeB || '',
    ].join('|');

    if (paramsSigRef.current === sig && sig !== '|||') {
      return;
    }
    paramsSigRef.current = sig;

    if (paramA || barcodeA) {
      hydrateSlot('A', paramA || null, barcodeA || null);
    }
    if (paramB || barcodeB) {
      hydrateSlot('B', paramB || null, barcodeB || null);
    }
    if ((paramA || barcodeA) && (paramB || barcodeB)) {
      setEditingSlot(null);
    }
  }, [paramA, paramB, barcodeA, barcodeB, hydrateSlot]);

  // Determine whether we are in Versus view or Picker view
  const activePickerSlot = useMemo(() => {
    if (editingSlot === 'A' || editingSlot === 'B') return editingSlot;
    if (!productA && !loadingA && !errorA) return 'A';
    if (!productB && !loadingB && !errorB) return 'B';
    return null;
  }, [editingSlot, productA, productB, loadingA, loadingB, errorA, errorB]);

  const isLoadingAny = loadingA || loadingB;
  const hasSlotError = Boolean(!activePickerSlot && (errorA || errorB));
  const isReadyToCompare = Boolean(
    !activePickerSlot && !isLoadingAny && !hasSlotError && productA && productB
  );

  // Compute deterministic Versus comparison
  const comparison = useMemo(() => {
    if (!isReadyToCompare || !productA || !productB) return null;
    try {
      return compareProducts(productA, productB, userProfile);
    } catch (_err) {
      return null;
    }
  }, [isReadyToCompare, productA, productB, userProfile]);

  const currentPairKey = useMemo(() => {
    if (!productA || !productB) return '';
    const idA = getProductKey(productA) || String(productA.name || '').trim();
    const idB = getProductKey(productB) || String(productB.name || '').trim();
    if (!idA || !idB) return '';
    return [idA, idB].sort().join('::');
  }, [productA, productB]);

  // Animate entrance when comparison becomes ready
  useEffect(() => {
    if (comparison) {
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    }
  }, [comparison, currentPairKey, fadeAnim]);

  // Record habit activity once per unique pair
  useEffect(() => {
    if (!isReadyToCompare || !productA || !productB || !currentPairKey) return;
    if (recordedPairsRef.current.has(currentPairKey)) return;

    recordedPairsRef.current.add(currentPairKey);
    const idA = getProductKey(productA) || String(productA.name || '').trim();
    const idB = getProductKey(productB) || String(productB.name || '').trim();

    if (typeof recordHabitActivity === 'function') {
      try {
        recordHabitActivity('compare', { barcodeA: idA, barcodeB: idB });
      } catch (_err) {
        // Non-blocking habit telemetry
      }
    }
  }, [isReadyToCompare, productA, productB, currentPairKey, recordHabitActivity]);

  const handleShareComparison = useCallback(async () => {
    if (!comparison?.shareText) return;
    try {
      await Share.share({
        title: 'Comparación SaludAppble',
        message: comparison.shareText,
      });
    } catch (_err) {
      // Dismissed or unavailable
    }
  }, [comparison]);

  // Header right Share button when comparing
  useEffect(() => {
    if (!comparison) {
      navigation.setOptions({ headerRight: undefined });
      return;
    }

    navigation.setOptions({
      headerRight: () => (
        <PressableScale
          onPress={handleShareComparison}
          scaleTo={0.9}
          style={styles.headerShareBtn}
          accessibilityRole="button"
          accessibilityLabel="Compartir comparación"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="share-2" size={18} color={colors.text.secondary} />
        </PressableScale>
      ),
    });
  }, [navigation, comparison, handleShareComparison]);

  // Debounced inline search (380ms)
  useEffect(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }

    const trimmed = searchQuery.trim();
    if (!trimmed) {
      searchSeqRef.current += 1;
      setSearchResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    if (trimmed.length < 2) {
      setSearchResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    setSearching(true);
    setSearchError(null);
    const seq = ++searchSeqRef.current;

    searchTimerRef.current = setTimeout(async () => {
      try {
        const hits = await ProductService.searchByName(trimmed, 'all');
        if (seq !== searchSeqRef.current) return;
        setSearchResults(Array.isArray(hits) ? hits.slice(0, 18) : []);
        setSearchError(null);
      } catch (err) {
        if (seq !== searchSeqRef.current) return;
        const isNetwork = err?.code === 'NETWORK_ERROR' || err?.isNetworkError === true;
        setSearchResults([]);
        setSearchError(
          isNetwork ? 'Sin conexión. Intenta nuevamente.' : 'No pudimos completar la búsqueda.'
        );
      } finally {
        if (seq === searchSeqRef.current) {
          setSearching(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);
  }, [searchQuery]);

  const handleOpenCamera = useCallback(() => {
    const lockedProduct =
      activePickerSlot === 'A'
        ? productB
        : activePickerSlot === 'B'
          ? productA
          : productA || productB || null;

    const params = {
      mode: 'compare',
      compareWithProduct: lockedProduct || null,
    };

    try {
      navigation.navigate('MainTabs', {
        screen: 'Escanear',
        params,
      });
    } catch (_err) {
      try {
        navigation.navigate('Escanear', params);
      } catch (_innerErr) {
        // Fallback no-op
      }
    }
  }, [activePickerSlot, productA, productB, navigation]);

  const handlePickProduct = useCallback(
    async (rawCandidate) => {
      if (!rawCandidate) return;
      const candidate = rawCandidate.productSnapshot || rawCandidate;
      const targetSlot = activePickerSlot || (!productA ? 'A' : 'B');
      const otherProduct = targetSlot === 'A' ? productB : productA;

      if (otherProduct && isSameProduct(candidate, otherProduct)) {
        setPickerHint('Elige un producto diferente al seleccionado.');
        return;
      }

      Keyboard.dismiss();
      setPickerHint(null);
      setSearchQuery('');
      setSearchResults([]);
      setEditingSlot(null);

      await hydrateSlot(targetSlot, candidate, getProductKey(candidate));
    },
    [activePickerSlot, productA, productB, hydrateSlot]
  );

  const handleStartEditSlot = useCallback((slot) => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchError(null);
    setPickerHint(null);
    setEditingSlot(slot);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setSearchQuery('');
    setSearchResults([]);
    setPickerHint(null);
    setEditingSlot(null);
  }, []);

  const handleOpenProductDetails = useCallback(
    (prod) => {
      if (!prod) return;
      navigation.navigate('ProductDetails', {
        barcode: getProductKey(prod),
        initialProduct: prod,
      });
    },
    [navigation]
  );

  const handleNavigateMiCasa = useCallback(() => {
    try {
      navigation.navigate('MainTabs', {
        screen: 'Historial',
        params: { initialSection: 'progress' },
      });
    } catch (_err) {
      navigation.navigate('Historial', { initialSection: 'progress' });
    }
  }, [navigation]);

  const handleTogglePantryProduct = useCallback(
    async (prod) => {
      if (!prod || typeof togglePantry !== 'function') return;
      const code = getProductKey(prod);
      const wasInPantry = safeIsInPantry(code);
      try {
        await togglePantry(prod);
        showToast(wasInPantry ? 'Quitado de Mi Despensa' : 'Guardado en Mi Despensa');
      } catch (_err) {
        showToast('No pudimos actualizar tu despensa');
      }
    },
    [togglePantry, safeIsInPantry, showToast]
  );

  const handleAddShoppingProduct = useCallback(
    async (prod) => {
      if (!prod || typeof addToShoppingList !== 'function') return;
      const code = getProductKey(prod);
      const alreadyInList = safeIsInShoppingList(code);
      try {
        await addToShoppingList(prod);
        showToast(alreadyInList ? 'Ya está en tu Lista' : 'Añadido a tu Lista de Súper');
      } catch (_err) {
        showToast('No pudimos añadir a tu lista');
      }
    },
    [addToShoppingList, safeIsInShoppingList, showToast]
  );

  const handleSmartSwap = useCallback(
    async (loserProd, winnerProd, scoreDiff, replacedInHome) => {
      if (!loserProd || !winnerProd || typeof recordSwap !== 'function' || savingSwap) return;
      setSavingSwap(true);
      try {
        await recordSwap(loserProd, winnerProd);
        setSwapSaved({
          pairKey: currentPairKey,
          diff: scoreDiff || 0,
          replacedInHome,
        });
      } catch (_err) {
        showToast('No pudimos guardar el cambio');
      } finally {
        setSavingSwap(false);
      }
    },
    [recordSwap, savingSwap, currentPairKey, showToast]
  );

  // Quick-pick lists (pantry + recent history + verified fallback if empty)
  const lockedOtherProduct =
    activePickerSlot === 'A' ? productB : activePickerSlot === 'B' ? productA : null;

  const quickPantryItems = useMemo(() => {
    return pantry
      .map((item) => item?.productSnapshot || item)
      .filter((item) => item && item.name && !isSameProduct(item, lockedOtherProduct))
      .slice(0, 10);
  }, [pantry, lockedOtherProduct]);

  const quickHistoryItems = useMemo(() => {
    const seen = new Set(quickPantryItems.map((p) => getProductKey(p)).filter(Boolean));
    return recentHistory
      .filter((item) => {
        if (!item || !item.name) return false;
        if (isSameProduct(item, lockedOtherProduct)) return false;
        const k = getProductKey(item);
        if (k && seen.has(k)) return false;
        if (k) seen.add(k);
        return true;
      })
      .slice(0, 10);
  }, [recentHistory, quickPantryItems, lockedOtherProduct]);

  const fallbackVerifiedItems = useMemo(() => {
    if (quickPantryItems.length > 0 || quickHistoryItems.length > 0) return [];
    const all =
      typeof VerifiedService?.getAllVerified === 'function'
        ? VerifiedService.getAllVerified()
        : [];
    return (Array.isArray(all) ? all : [])
      .filter((item) => item && item.name && !isSameProduct(item, lockedOtherProduct))
      .slice(0, 6);
  }, [quickPantryItems.length, quickHistoryItems.length, lockedOtherProduct]);

  // --- RENDER: LOADING SKELETON ---
  if (isLoadingAny) {
    return (
      <SafeAreaView edges={['bottom']} style={styles.safeArea}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.dualHeroRow}>
            {[0, 1].map((idx) => (
              <View key={idx} style={styles.heroCardSkeleton}>
                <SkeletonBox width={64} height={64} borderRadius={radii.md} />
                <SkeletonBox width="82%" height={15} borderRadius={radii.sm} style={{ marginTop: 10 }} />
                <SkeletonBox width="56%" height={12} borderRadius={radii.sm} style={{ marginTop: 6 }} />
                <SkeletonBox width={62} height={30} borderRadius={radii.full} style={{ marginTop: 12 }} />
              </View>
            ))}
          </View>

          <SkeletonBox width="100%" height={42} borderRadius={radii.md} style={{ marginTop: spacing.sm + 4 }} />

          <View style={[styles.rowsCard, { marginTop: spacing.sm + 4 }]}>
            {[0, 1, 2, 3, 4].map((idx) => (
              <View key={idx} style={[styles.metricRow, idx > 0 && styles.metricRowDivider]}>
                <View style={styles.skeletonBetween}>
                  <SkeletonBox width={54} height={14} borderRadius={radii.sm} />
                  <SkeletonBox width={92} height={14} borderRadius={radii.sm} />
                  <SkeletonBox width={54} height={14} borderRadius={radii.sm} />
                </View>
                <SkeletonBox width="100%" height={8} borderRadius={radii.full} style={{ marginTop: 10 }} />
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- RENDER: SLOT LOAD ERROR ---
  if (hasSlotError) {
    const failedSlot = errorA ? 'A' : 'B';
    const errObj = errorA || errorB;
    return (
      <SafeAreaView edges={['bottom']} style={styles.safeArea}>
        <View style={[styles.errorWrap, containerStyle, { paddingHorizontal: horizontalPadding }]}>
          <View
            style={[
              styles.errorCircle,
              {
                backgroundColor: errObj?.isNetwork
                  ? colors.status.warningBg
                  : colors.status.errorBg,
              },
            ]}
          >
            <Feather
              name={errObj?.isNetwork ? 'wifi-off' : 'search'}
              size={28}
              color={errObj?.isNetwork ? colors.status.warning : colors.status.error}
            />
          </View>
          <Text style={styles.errorTitle}>
            {errObj?.isNetwork ? 'Sin conexión' : 'Producto no encontrado'}
          </Text>
          <Text style={styles.errorMessage}>{errObj?.message}</Text>

          <View style={styles.errorButtons}>
            <PressableScale
              style={styles.primaryBtn}
              onPress={() => hydrateSlot(failedSlot, null, errObj?.code)}
            >
              <Feather name="refresh-cw" size={16} color={colors.white} />
              <Text style={styles.primaryBtnText}>Reintentar</Text>
            </PressableScale>

            <PressableScale
              style={styles.secondaryBtn}
              onPress={() => {
                if (failedSlot === 'A') setErrorA(null);
                else setErrorB(null);
                setEditingSlot(failedSlot);
              }}
            >
              <Feather name="search" size={16} color={colors.primaryDark} />
              <Text style={styles.secondaryBtnText}>Elegir otro producto</Text>
            </PressableScale>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // --- RENDER: MISSING PRODUCT PICKER (OR INLINE SWAP PICKER) ---
  if (activePickerSlot) {
    const hasLocked = Boolean(lockedOtherProduct);
    const canCancelEdit = Boolean(editingSlot && productA && productB);
    const slotTitle = activePickerSlot === 'A' ? 'Producto A' : 'Producto B';
    const trimmedQuery = searchQuery.trim();
    const isShowingSearch = trimmedQuery.length >= 2;

    return (
      <SafeAreaView edges={['bottom']} style={styles.safeArea}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Locked Slot Strip */}
          <View style={styles.pickerHeaderCard}>
            <View style={styles.pickerSlotsRow}>
              <View style={styles.pickerSlotBox}>
                {hasLocked ? (
                  <View style={styles.lockedMiniRow}>
                    <ProductArtwork
                      product={lockedOtherProduct}
                      size={44}
                      borderRadius={radii.sm}
                    />
                    <View style={styles.lockedMiniText}>
                      <Text style={styles.slotBadgeLabel}>LISTO</Text>
                      <Text style={styles.lockedMiniName} numberOfLines={1}>
                        {lockedOtherProduct.name}
                      </Text>
                      <Text style={styles.lockedMiniBrand} numberOfLines={1}>
                        {lockedOtherProduct.brand || 'Marca desconocida'}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.emptySlotMini}>
                    <Feather name="plus-circle" size={18} color={colors.primary} />
                    <Text style={styles.emptySlotText}>Elige el 1°</Text>
                  </View>
                )}
              </View>

              <View style={styles.vsMiniBadge}>
                <Text style={styles.vsMiniBadgeText}>VS</Text>
              </View>

              <View style={[styles.pickerSlotBox, styles.pickerSlotActive]}>
                <View style={styles.emptySlotMini}>
                  <Feather name="crosshair" size={16} color={colors.primaryDark} />
                  <Text style={styles.activeSlotText}>
                    {hasLocked ? `Elige ${slotTitle}` : 'Luego el 2°'}
                  </Text>
                </View>
              </View>
            </View>

            {canCancelEdit && (
              <PressableScale
                onPress={handleCancelEdit}
                style={styles.cancelEditPill}
                accessibilityRole="button"
                accessibilityLabel="Volver a la comparación"
              >
                <Feather name="arrow-left" size={13} color={colors.text.secondary} />
                <Text style={styles.cancelEditText}>Volver a la comparación</Text>
              </PressableScale>
            )}
          </View>

          {/* 1. Primary CTA: Scan with Camera */}
          <PressableScale
            style={styles.scanCtaBtn}
            onPress={handleOpenCamera}
            accessibilityRole="button"
            accessibilityLabel="Escanear con cámara"
          >
            <View style={styles.scanCtaIconWrap}>
              <Feather name="camera" size={20} color={colors.white} />
            </View>
            <View style={styles.scanCtaCopy}>
              <Text style={styles.scanCtaTitle}>Escanear con cámara</Text>
              <Text style={styles.scanCtaSub} numberOfLines={1}>
                {hasLocked
                  ? `Escanea el rival para ${lockedOtherProduct.name}`
                  : 'Escanea 2 códigos seguidos en el pasillo'}
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="rgba(255,255,255,0.85)" />
          </PressableScale>

          {/* 2. Inline Debounced Search (380ms) */}
          <View style={styles.searchBox}>
            <Feather name="search" size={17} color={colors.text.light} />
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={(txt) => {
                setSearchQuery(txt);
                if (pickerHint) setPickerHint(null);
              }}
              placeholder={`Buscar ${slotTitle.toLowerCase()} por nombre o marca...`}
              placeholderTextColor={colors.text.light}
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="never"
            />
            {searchQuery.length > 0 && (
              <PressableScale
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
              >
                <Feather name="x" size={16} color={colors.text.secondary} />
              </PressableScale>
            )}
          </View>

          {!!pickerHint && (
            <View style={styles.hintBanner}>
              <Feather name="info" size={14} color={colors.status.warning} />
              <Text style={styles.hintBannerText}>{pickerHint}</Text>
            </View>
          )}

          {/* Search Results */}
          {isShowingSearch ? (
            <View style={styles.pickerSection}>
              <Text style={styles.sectionLabel}>Resultados</Text>

              {searching ? (
                <View style={styles.pickerListCard}>
                  {[0, 1, 2].map((idx) => (
                    <View
                      key={idx}
                      style={[styles.pickerRow, idx > 0 && styles.pickerRowDivider]}
                    >
                      <SkeletonBox width={44} height={44} borderRadius={radii.sm} />
                      <View style={styles.pickerRowContent}>
                        <SkeletonBox width="72%" height={14} borderRadius={radii.sm} />
                        <SkeletonBox
                          width="44%"
                          height={11}
                          borderRadius={radii.sm}
                          style={{ marginTop: 6 }}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : searchError ? (
                <View style={styles.emptyCard}>
                  <Feather name="wifi-off" size={20} color={colors.status.warning} />
                  <Text style={styles.emptyCardText}>{searchError}</Text>
                </View>
              ) : searchResults.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Feather name="search" size={20} color={colors.text.light} />
                  <Text style={styles.emptyCardText}>
                    Sin resultados para "{trimmedQuery}"
                  </Text>
                </View>
              ) : (
                <View style={styles.pickerListCard}>
                  {searchResults.map((item, idx) => {
                    const isDuplicate = Boolean(
                      lockedOtherProduct && isSameProduct(item, lockedOtherProduct)
                    );
                    return (
                      <PressableScale
                        key={`${getProductKey(item) || item.name}-${idx}`}
                        onPress={() => handlePickProduct(item)}
                        disabled={isDuplicate}
                        style={[
                          styles.pickerRow,
                          idx > 0 && styles.pickerRowDivider,
                          isDuplicate && styles.pickerRowDisabled,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Elegir ${item.name}`}
                      >
                        <ProductArtwork product={item} size={44} borderRadius={radii.sm} />
                        <View style={styles.pickerRowContent}>
                          <Text style={styles.pickerRowName} numberOfLines={1}>
                            {item.name || 'Producto'}
                          </Text>
                          <Text style={styles.pickerRowBrand} numberOfLines={1}>
                            {item.brand || 'Marca desconocida'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.pickActionPill,
                            isDuplicate && styles.pickActionPillMuted,
                          ]}
                        >
                          <Text
                            style={[
                              styles.pickActionText,
                              isDuplicate && styles.pickActionTextMuted,
                            ]}
                          >
                            {isDuplicate ? 'En uso' : 'Elegir'}
                          </Text>
                        </View>
                      </PressableScale>
                    );
                  })}
                </View>
              )}
            </View>
          ) : (
            <>
              {/* 3A. Quick Pick from Pantry */}
              {quickPantryItems.length > 0 && (
                <View style={styles.pickerSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Feather name="home" size={14} color={colors.primaryDark} />
                    <Text style={styles.sectionLabel}>De Mi Despensa</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickChipsScroll}
                  >
                    {quickPantryItems.map((item, idx) => {
                      const vMeta = getVerdictMeta(item.verdict);
                      return (
                        <PressableScale
                          key={`pantry-${getProductKey(item) || idx}`}
                          style={styles.quickChipCard}
                          onPress={() => handlePickProduct(item)}
                          accessibilityRole="button"
                          accessibilityLabel={`Comparar con ${item.name}`}
                        >
                          <ProductArtwork product={item} size={44} borderRadius={radii.sm} />
                          <View style={styles.quickChipMeta}>
                            <Text style={styles.quickChipName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <Text style={styles.quickChipBrand} numberOfLines={1}>
                              {item.brand || 'Mi Despensa'}
                            </Text>
                            {typeof item.score100 === 'number' && (
                              <View
                                style={[
                                  styles.quickScoreTag,
                                  { backgroundColor: vMeta.bg },
                                ]}
                              >
                                <Text
                                  style={[styles.quickScoreText, { color: vMeta.color }]}
                                >
                                  {item.score100}/100
                                </Text>
                              </View>
                            )}
                          </View>
                        </PressableScale>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* 3B. Quick Pick from Recent History */}
              {quickHistoryItems.length > 0 && (
                <View style={styles.pickerSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Feather name="clock" size={14} color={colors.text.secondary} />
                    <Text style={styles.sectionLabel}>Recientes</Text>
                  </View>
                  <View style={styles.pickerListCard}>
                    {quickHistoryItems.map((item, idx) => (
                      <PressableScale
                        key={`hist-${getProductKey(item) || idx}`}
                        style={[styles.pickerRow, idx > 0 && styles.pickerRowDivider]}
                        onPress={() => handlePickProduct(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Elegir ${item.name}`}
                      >
                        <ProductArtwork product={item} size={44} borderRadius={radii.sm} />
                        <View style={styles.pickerRowContent}>
                          <Text style={styles.pickerRowName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.pickerRowBrand} numberOfLines={1}>
                            {item.brand || 'Marca desconocida'}
                          </Text>
                        </View>
                        <View style={styles.pickActionPill}>
                          <Text style={styles.pickActionText}>Elegir</Text>
                        </View>
                      </PressableScale>
                    ))}
                  </View>
                </View>
              )}

              {/* 3C. First-run quick picks from Verified catalog if pantry & history are empty */}
              {fallbackVerifiedItems.length > 0 && (
                <View style={styles.pickerSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Feather name="check-circle" size={14} color={colors.primary} />
                    <Text style={styles.sectionLabel}>Sugeridos para probar</Text>
                  </View>
                  <View style={styles.pickerListCard}>
                    {fallbackVerifiedItems.map((item, idx) => (
                      <PressableScale
                        key={`ver-${getProductKey(item) || idx}`}
                        style={[styles.pickerRow, idx > 0 && styles.pickerRowDivider]}
                        onPress={() => handlePickProduct(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Elegir ${item.name}`}
                      >
                        <ProductArtwork product={item} size={44} borderRadius={radii.sm} />
                        <View style={styles.pickerRowContent}>
                          <Text style={styles.pickerRowName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.pickerRowBrand} numberOfLines={1}>
                            {item.brand || 'Verificado'}
                          </Text>
                        </View>
                        <View style={styles.pickActionPill}>
                          <Text style={styles.pickActionText}>Elegir</Text>
                        </View>
                      </PressableScale>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- RENDER: FULL VERSUS COMPARISON VIEW ---
  if (!comparison) {
    return null;
  }

  const leftScore =
    comparison.left?.score100 ?? comparison.left?.scoreData?.score100 ?? 0;
  const rightScore =
    comparison.right?.score100 ?? comparison.right?.scoreData?.score100 ?? 0;
  const leftVerdict =
    comparison.left?.verdict ?? comparison.left?.scoreData?.verdict ?? null;
  const rightVerdict =
    comparison.right?.verdict ?? comparison.right?.scoreData?.verdict ?? null;

  const leftMeta = getVerdictMeta(leftVerdict);
  const rightMeta = getVerdictMeta(rightVerdict);

  const isTie = comparison.winner === 'tie';
  const leftWins = comparison.winner === 'left';
  const rightWins = comparison.winner === 'right';

  const winnerProduct = leftWins ? productA : rightWins ? productB : null;
  const loserProduct = leftWins ? productB : rightWins ? productA : null;
  const winnerId = getProductKey(winnerProduct);
  const loserId = getProductKey(loserProduct);

  const winnerInPantry = safeIsInPantry(winnerId);
  const winnerInList = safeIsInShoppingList(winnerId);
  const loserInHome = Boolean(
    loserId && (safeIsInPantry(loserId) || safeIsInShoppingList(loserId))
  );
  const showSmartSwap = Boolean(
    !isTie && winnerProduct && loserProduct && (loserInHome || (comparison.scoreDiff || 0) >= 5)
  );
  const isCurrentSwapSaved = Boolean(swapSaved && swapSaved.pairKey === currentPairKey);

  const leftId = getProductKey(productA);
  const rightId = getProductKey(productB);
  const leftInPantry = safeIsInPantry(leftId);
  const leftInList = safeIsInShoppingList(leftId);
  const rightInPantry = safeIsInPantry(rightId);
  const rightInList = safeIsInShoppingList(rightId);

  const rows = Array.isArray(comparison.rows) ? comparison.rows : [];
  const artSize = isCompact ? 56 : 68;

  const renderHeroCard = (slot, prod, score, vMeta, isWinner) => (
    <View
      style={[
        styles.heroCard,
        isWinner && styles.heroCardWinner,
      ]}
    >
      {/* Top row: Winner badge (or spacer) + Quick Swap/Change button */}
      <View style={styles.heroCardTopBar}>
        {isWinner ? (
          <View style={styles.winnerBadge}>
            <Feather name="award" size={11} color={colors.white} />
            <Text style={styles.winnerBadgeText}>Ganador</Text>
          </View>
        ) : (
          <View style={styles.slotTag}>
            <Text style={styles.slotTagText}>{slot}</Text>
          </View>
        )}

        <PressableScale
          onPress={() => handleStartEditSlot(slot)}
          scaleTo={0.9}
          style={styles.changeSlotBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar producto ${slot}`}
        >
          <Feather name="refresh-cw" size={12} color={colors.text.secondary} />
        </PressableScale>
      </View>

      <PressableScale
        onPress={() => handleOpenProductDetails(prod)}
        scaleTo={0.98}
        style={styles.heroCardBody}
        accessibilityRole="button"
        accessibilityLabel={`Ver detalles de ${prod?.name || 'producto'}`}
      >
        <ProductArtwork product={prod} size={artSize} borderRadius={radii.md} />

        <Text style={styles.heroName} numberOfLines={2}>
          {prod?.name || 'Producto'}
        </Text>
        <Text style={styles.heroBrand} numberOfLines={1}>
          {prod?.brand || 'Marca desconocida'}
        </Text>

        {/* Bold 0–100 Score Ring / Badge */}
        <View
          style={[
            styles.scoreRing,
            {
              borderColor: vMeta.color,
              backgroundColor: vMeta.bg,
            },
          ]}
        >
          <Text style={[styles.scoreRingNum, { color: vMeta.color }]}>{score}</Text>
          <Text style={[styles.scoreRingDenom, { color: vMeta.color }]}>/100</Text>
        </View>
        <Text style={[styles.scoreRingLabel, { color: vMeta.color }]}>
          {vMeta.label}
        </Text>
      </PressableScale>
    </View>
  );

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          containerStyle,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* Dual Side-by-Side Hero Header */}
          <View style={styles.dualHeroWrapper}>
            <View style={styles.dualHeroRow}>
              {renderHeroCard('A', productA, leftScore, leftMeta, leftWins)}
              {renderHeroCard('B', productB, rightScore, rightMeta, rightWins)}
            </View>

            {/* Centered floating VS or Empate pill */}
            <View
              pointerEvents="none"
              style={[styles.centerVsPill, isTie && styles.centerTiePill]}
            >
              <Text style={[styles.centerVsText, isTie && styles.centerTieText]}>
                {isTie ? 'Empate' : 'VS'}
              </Text>
            </View>
          </View>

          {/* Crisp 1-line Verdict Summary Strip */}
          <View style={[styles.summaryStrip, isTie && styles.summaryStripTie]}>
            <View
              style={[
                styles.summaryIconBadge,
                {
                  backgroundColor: isTie ? colors.status.warningBg : colors.primarySoft,
                },
              ]}
            >
              <Feather
                name={isTie ? 'sliders' : 'award'}
                size={15}
                color={isTie ? colors.status.warning : colors.primaryDark}
              />
            </View>
            <View style={styles.summaryTextWrap}>
              {!!comparison.winnerLabel && (
                <Text
                  style={[
                    styles.summaryEyebrow,
                    { color: isTie ? colors.status.warning : colors.primaryDark },
                  ]}
                  numberOfLines={1}
                >
                  {comparison.winnerLabel}
                  {!isTie && comparison.scoreDiff > 0 ? ` · +${comparison.scoreDiff} pts` : ''}
                </Text>
              )}
              <Text style={styles.summaryLine} numberOfLines={2}>
                {comparison.summaryLine}
              </Text>
            </View>
          </View>

          {/* Visual Comparison Rows */}
          {rows.length > 0 && (
            <View style={styles.rowsCard}>
              {rows.map((row, idx) => {
                const rowLeftWins = row.winner === 'left';
                const rowRightWins = row.winner === 'right';
                const leftVal = clamp01(row.leftBar);
                const rightVal = clamp01(row.rightBar);
                const leftPct = leftVal === 0 ? 0 : Math.max(8, Math.round(leftVal * 100));
                const rightPct = rightVal === 0 ? 0 : Math.max(8, Math.round(rightVal * 100));
                const iconName = getSafeIcon(row.icon, 'sliders');

                return (
                  <View
                    key={`${row.key || 'row'}-${idx}`}
                    style={[styles.metricRow, idx > 0 && styles.metricRowDivider]}
                  >
                    <View style={styles.metricTopLine}>
                      <Text
                        style={[
                          styles.metricValueLeft,
                          rowLeftWins && styles.metricValueWinner,
                        ]}
                        numberOfLines={1}
                      >
                        {row.leftDisplay ?? '—'}
                      </Text>

                      <View style={styles.metricLabelPill}>
                        <Feather name={iconName} size={12} color={colors.text.secondary} />
                        <Text style={styles.metricLabelText} numberOfLines={1}>
                          {row.label}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.metricValueRight,
                          rowRightWins && styles.metricValueWinner,
                        ]}
                        numberOfLines={1}
                      >
                        {row.rightDisplay ?? '—'}
                      </Text>
                    </View>

                    {/* Dual proportional bars (green on winning side) */}
                    <View style={styles.barsRow}>
                      <View style={styles.barTrackLeft}>
                        <View
                          style={[
                            styles.barFillLeft,
                            {
                              width: `${leftPct}%`,
                              backgroundColor: rowLeftWins
                                ? colors.primary
                                : '#CBD5E1',
                            },
                          ]}
                        />
                      </View>

                      <View style={styles.barCenterDivider} />

                      <View style={styles.barTrackRight}>
                        <View
                          style={[
                            styles.barFillRight,
                            {
                              width: `${rightPct}%`,
                              backgroundColor: rowRightWins
                                ? colors.primary
                                : '#CBD5E1',
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Bottom Action Card (Decision + Smart Swap) */}
          <View style={styles.decisionCard}>
            {/* Smart Swap CTA / Confirmation */}
            {showSmartSwap && (
              <View style={styles.smartSwapWrap}>
                {isCurrentSwapSaved ? (
                  <View style={styles.swapConfirmPill}>
                    <View style={styles.swapConfirmLeft}>
                      <Feather name="check-circle" size={16} color={colors.primaryDark} />
                      <Text style={styles.swapConfirmText} numberOfLines={1}>
                        Cambio guardado
                        {swapSaved.diff > 0 ? ` · +${swapSaved.diff} pts` : ''}
                      </Text>
                    </View>
                    <PressableScale
                      onPress={handleNavigateMiCasa}
                      style={styles.swapConfirmLink}
                      accessibilityRole="button"
                      accessibilityLabel="Ver progreso en Mi Casa"
                    >
                      <Text style={styles.swapConfirmLinkText}>Mi Casa</Text>
                      <Feather name="chevron-right" size={13} color={colors.primaryDark} />
                    </PressableScale>
                  </View>
                ) : (
                  <PressableScale
                    style={styles.smartSwapBtn}
                    disabled={savingSwap}
                    onPress={() =>
                      handleSmartSwap(
                        loserProduct,
                        winnerProduct,
                        comparison.scoreDiff || 0,
                        loserInHome
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Guardar cambio inteligente"
                  >
                    <Feather name="repeat" size={16} color={colors.white} />
                    <Text style={styles.smartSwapBtnText} numberOfLines={1}>
                      {loserInHome
                        ? `Reemplazar en Mi Casa${comparison.scoreDiff > 0 ? ` (+${comparison.scoreDiff} pts)` : ''}`
                        : `Guardar cambio${comparison.scoreDiff > 0 ? ` (+${comparison.scoreDiff} pts)` : ''}`}
                    </Text>
                  </PressableScale>
                )}
              </View>
            )}

            {/* Decision CTAs */}
            {!isTie && winnerProduct ? (
              <View>
                <View style={styles.decisionHeaderRow}>
                  <Text style={styles.decisionEyebrow}>Elegir ganador</Text>
                  <Text style={styles.decisionWinnerName} numberOfLines={1}>
                    {winnerProduct.name}
                  </Text>
                </View>

                <View style={styles.decisionActionsRow}>
                  <PressableScale
                    style={[
                      styles.decisionBtn,
                      winnerInPantry && styles.decisionBtnActiveEmerald,
                    ]}
                    onPress={() => handleTogglePantryProduct(winnerProduct)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      winnerInPantry ? 'En despensa' : 'Añadir ganador a despensa'
                    }
                  >
                    <Feather
                      name={winnerInPantry ? 'check' : 'plus'}
                      size={15}
                      color={winnerInPantry ? colors.primaryDark : colors.text.primary}
                    />
                    <Text
                      style={[
                        styles.decisionBtnText,
                        winnerInPantry && styles.decisionBtnTextEmerald,
                      ]}
                      numberOfLines={1}
                    >
                      {winnerInPantry ? 'En despensa' : '+ Despensa'}
                    </Text>
                  </PressableScale>

                  <PressableScale
                    style={[
                      styles.decisionBtn,
                      winnerInList && styles.decisionBtnActiveSky,
                    ]}
                    onPress={() => handleAddShoppingProduct(winnerProduct)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      winnerInList ? 'En lista' : 'Añadir ganador a lista de súper'
                    }
                  >
                    <Feather
                      name={winnerInList ? 'check' : 'shopping-cart'}
                      size={15}
                      color={winnerInList ? colors.status.info : colors.text.primary}
                    />
                    <Text
                      style={[
                        styles.decisionBtnText,
                        winnerInList && styles.decisionBtnTextSky,
                      ]}
                      numberOfLines={1}
                    >
                      {winnerInList ? 'En lista' : '+ Lista'}
                    </Text>
                  </PressableScale>
                </View>
              </View>
            ) : (
              <View>
                <Text style={styles.decisionEyebrow}>Empate · Elige tu favorito</Text>
                <View style={styles.tieColumns}>
                  {[
                    {
                      slot: 'A',
                      prod: productA,
                      inPantry: leftInPantry,
                      inList: leftInList,
                    },
                    {
                      slot: 'B',
                      prod: productB,
                      inPantry: rightInPantry,
                      inList: rightInList,
                    },
                  ].map((col) => (
                    <View key={col.slot} style={styles.tieColBox}>
                      <Text style={styles.tieColName} numberOfLines={1}>
                        {col.prod?.name || `Producto ${col.slot}`}
                      </Text>
                      <PressableScale
                        style={[
                          styles.tieMiniBtn,
                          col.inPantry && styles.decisionBtnActiveEmerald,
                        ]}
                        onPress={() => handleTogglePantryProduct(col.prod)}
                      >
                        <Feather
                          name={col.inPantry ? 'check' : 'plus'}
                          size={13}
                          color={col.inPantry ? colors.primaryDark : colors.text.primary}
                        />
                        <Text
                          style={[
                            styles.tieMiniBtnText,
                            col.inPantry && styles.decisionBtnTextEmerald,
                          ]}
                        >
                          {col.inPantry ? 'En despensa' : '+ Despensa'}
                        </Text>
                      </PressableScale>
                      <PressableScale
                        style={[
                          styles.tieMiniBtn,
                          col.inList && styles.decisionBtnActiveSky,
                        ]}
                        onPress={() => handleAddShoppingProduct(col.prod)}
                      >
                        <Feather
                          name={col.inList ? 'check' : 'shopping-cart'}
                          size={13}
                          color={col.inList ? colors.status.info : colors.text.primary}
                        />
                        <Text
                          style={[
                            styles.tieMiniBtnText,
                            col.inList && styles.decisionBtnTextSky,
                          ]}
                        >
                          {col.inList ? 'En lista' : '+ Lista'}
                        </Text>
                      </PressableScale>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {!!toastMessage && (
              <View style={styles.inlineToast}>
                <Feather name="check-circle" size={14} color={colors.primaryDark} />
                <Text style={styles.inlineToastText}>{toastMessage}</Text>
              </View>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.xl,
  },
  headerShareBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // --- Picker ---
  pickerHeaderCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.sm + 4,
    ...shadows.sm,
  },
  pickerSlotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerSlotBox: {
    flex: 1,
    minHeight: 62,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    padding: 8,
    justifyContent: 'center',
  },
  pickerSlotActive: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  lockedMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lockedMiniText: {
    flex: 1,
  },
  slotBadgeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.primaryDark,
    letterSpacing: 0.5,
  },
  lockedMiniName: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
  },
  lockedMiniBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  emptySlotMini: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptySlotText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  activeSlotText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  vsMiniBadge: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsMiniBadgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  cancelEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
  },
  cancelEditText: {
    ...typography.micro,
    color: colors.text.secondary,
  },
  scanCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: spacing.md - 2,
    marginBottom: spacing.sm + 4,
    gap: 12,
    ...shadows.md,
  },
  scanCtaIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanCtaCopy: {
    flex: 1,
  },
  scanCtaTitle: {
    ...typography.bodyBold,
    color: colors.white,
  },
  scanCtaSub: {
    ...typography.micro,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
    fontWeight: '500',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    fontSize: 14,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  hintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.warningBg,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: spacing.sm + 4,
  },
  hintBannerText: {
    ...typography.caption,
    color: colors.status.warning,
    fontWeight: '600',
    flex: 1,
  },
  pickerSection: {
    marginBottom: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.xs + 4,
  },
  sectionLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.secondary,
    marginBottom: 4,
  },
  quickChipsScroll: {
    gap: 10,
    paddingRight: spacing.sm,
  },
  quickChipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: 8,
    width: 204,
    gap: 10,
    ...shadows.sm,
  },
  quickChipMeta: {
    flex: 1,
  },
  quickChipName: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
  },
  quickChipBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
    marginTop: 1,
  },
  quickScoreTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
    marginTop: 4,
  },
  quickScoreText: {
    fontSize: 10,
    fontWeight: '800',
  },
  pickerListCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.sm,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  pickerRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pickerRowDisabled: {
    opacity: 0.55,
  },
  pickerRowContent: {
    flex: 1,
  },
  pickerRowName: {
    ...typography.caption,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  pickerRowBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
    marginTop: 2,
  },
  pickActionPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  pickActionPillMuted: {
    backgroundColor: colors.surfaceAlt,
  },
  pickActionText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  pickActionTextMuted: {
    color: colors.text.light,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 8,
  },
  emptyCardText: {
    ...typography.caption,
    color: colors.text.secondary,
    textAlign: 'center',
  },

  // --- Versus Hero ---
  dualHeroWrapper: {
    position: 'relative',
    marginBottom: spacing.sm + 4,
  },
  dualHeroRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  heroCardWinner: {
    backgroundColor: '#F7FEF9',
    borderWidth: 2,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  heroCardSkeleton: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  heroCardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  winnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.full,
    gap: 4,
  },
  winnerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.2,
  },
  slotTag: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  slotTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  changeSlotBtn: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCardBody: {
    alignItems: 'center',
  },
  heroName: {
    ...typography.caption,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text.primary,
    textAlign: 'center',
    marginTop: 8,
    minHeight: 34,
    lineHeight: 17,
  },
  heroBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 2,
  },
  scoreRing: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 2,
  },
  scoreRingNum: {
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 23,
  },
  scoreRingDenom: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 1,
    opacity: 0.85,
  },
  scoreRingLabel: {
    ...typography.micro,
    fontWeight: '700',
    marginTop: 4,
  },
  centerVsPill: {
    position: 'absolute',
    alignSelf: 'center',
    top: '44%',
    backgroundColor: colors.black,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.background,
    ...shadows.md,
  },
  centerTiePill: {
    backgroundColor: colors.status.warning,
  },
  centerVsText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  centerTieText: {
    letterSpacing: 0.2,
  },

  // --- Verdict Summary Strip ---
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: spacing.sm + 4,
    gap: 10,
    ...shadows.sm,
  },
  summaryStripTie: {
    borderColor: '#FDE68A',
  },
  summaryIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextWrap: {
    flex: 1,
  },
  summaryEyebrow: {
    ...typography.micro,
    fontWeight: '800',
    marginBottom: 1,
  },
  summaryLine: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '600',
    lineHeight: 18,
  },

  // --- Visual Comparison Rows ---
  rowsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm + 4,
    ...shadows.sm,
  },
  metricRow: {
    paddingVertical: 11,
  },
  metricRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  metricTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  metricValueLeft: {
    flex: 1,
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.secondary,
    textAlign: 'left',
  },
  metricValueRight: {
    flex: 1,
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.secondary,
    textAlign: 'right',
  },
  metricValueWinner: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  metricLabelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.full,
    gap: 5,
    maxWidth: '46%',
  },
  metricLabelText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '700',
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 8,
    gap: 6,
  },
  barTrackLeft: {
    flex: 1,
    height: 7,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    overflow: 'hidden',
    alignItems: 'flex-end',
  },
  barFillLeft: {
    height: '100%',
    borderRadius: radii.full,
  },
  barCenterDivider: {
    width: 1.5,
    height: 10,
    backgroundColor: colors.border,
    borderRadius: 1,
  },
  barTrackRight: {
    flex: 1,
    height: 7,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    overflow: 'hidden',
    alignItems: 'flex-start',
  },
  barFillRight: {
    height: '100%',
    borderRadius: radii.full,
  },
  skeletonBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // --- Bottom Decision + Smart Swap Card ---
  decisionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  smartSwapWrap: {
    marginBottom: spacing.sm + 6,
  },
  smartSwapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: radii.md,
    gap: 8,
    ...shadows.sm,
  },
  smartSwapBtnText: {
    ...typography.bodyBold,
    fontSize: 14.5,
    color: colors.white,
  },
  swapConfirmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  swapConfirmLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  swapConfirmText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.primaryDark,
    flex: 1,
  },
  swapConfirmLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.full,
    gap: 2,
  },
  swapConfirmLinkText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  decisionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    gap: 8,
  },
  decisionEyebrow: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  decisionWinnerName: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  decisionActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  decisionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 11,
    paddingHorizontal: 10,
    gap: 6,
  },
  decisionBtnActiveEmerald: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  decisionBtnActiveSky: {
    backgroundColor: colors.status.infoBg,
    borderColor: colors.status.info,
  },
  decisionBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
  },
  decisionBtnTextEmerald: {
    color: colors.primaryDark,
  },
  decisionBtnTextSky: {
    color: colors.status.info,
  },
  tieColumns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: spacing.sm,
  },
  tieColBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radii.md,
    padding: 10,
    gap: 7,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  tieColName: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  tieMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 5,
  },
  tieMiniBtnText: {
    ...typography.micro,
    fontWeight: '700',
    color: colors.text.primary,
  },
  inlineToast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm + 2,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignSelf: 'center',
  },
  inlineToastText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },

  // --- Error State ---
  errorWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  errorCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 6,
  },
  errorMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  errorButtons: {
    width: '100%',
    maxWidth: 300,
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: radii.md,
    gap: 8,
    ...shadows.sm,
  },
  primaryBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    paddingVertical: 13,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primary,
    gap: 8,
  },
  secondaryBtnText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
  },
});

export default CompareScreen;
