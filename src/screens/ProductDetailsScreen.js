import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Share,
  Animated,
  Platform,
} from 'react-native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import ProductService from '../services/ProductService';
import VerifiedService from '../services/VerifiedService';
import TelemetryService from '../services/TelemetryService';
import { computeProductHealthScore } from '../services/HabitService';
import SwapService from '../services/SwapService';
import { buildProductShareMessage } from '../utils/compareProducts';
import ProductArtwork from '../components/ProductArtwork';
import ProductDetailsTab from '../components/ProductDetailsTab';
import AIAnalysisTab from '../components/AIAnalysisTab';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const CATEGORY_LABELS = {
  alimento: 'Alimento',
  bebida: 'Bebida',
  suplemento: 'Suplemento',
  higiene: 'Higiene',
  cosmetico: 'Cosmético',
  medicamento: 'Medicamento',
  general: 'Producto',
};

const NUTRISCORE_COLORS = {
  a: { bg: '#038141', text: '#FFFFFF' },
  b: { bg: '#85BB2F', text: '#FFFFFF' },
  c: { bg: '#FECB02', text: '#0F172A' },
  d: { bg: '#EE8100', text: '#FFFFFF' },
  e: { bg: '#E63E11', text: '#FFFFFF' },
};

const NOVA_META = {
  1: { label: 'Sin procesar', bg: '#DCFCE7', text: '#15803D' },
  2: { label: 'Ingrediente culinario', bg: '#FEF9C3', text: '#854D0E' },
  3: { label: 'Procesado', bg: '#FFEDD5', text: '#C2410C' },
  4: { label: 'Ultraprocesado', bg: '#FEE2E2', text: '#B91C1C' },
};

const TABS = [
  { key: 'health', title: 'Salud', icon: 'heart' },
  { key: 'details', title: 'Detalles', icon: 'list' },
  { key: 'analysis', title: 'Análisis', icon: 'file-text' },
];

const formatSourceLabel = (source) => {
  if (!source) return 'Bases públicas';
  if (source === 'SaludAppble Verified') return 'Catálogo verificado';
  return source;
};

const getStatusMeta = (status) => {
  switch (status) {
    case 'good':
      return {
        label: 'Recomendado',
        color: colors.status.success,
        bg: colors.status.successBg,
        icon: 'check-circle',
      };
    case 'regular':
      return {
        label: 'Uso moderado',
        color: colors.status.warning,
        bg: colors.status.warningBg,
        icon: 'alert-circle',
      };
    case 'bad':
      return {
        label: 'No recomendado',
        color: colors.status.error,
        bg: colors.status.errorBg,
        icon: 'alert-triangle',
      };
    default:
      return {
        label: 'Sin evaluar',
        color: colors.text.secondary,
        bg: colors.surfaceAlt,
        icon: 'help-circle',
      };
  }
};

const parseSealLabel = (seal) => {
  const raw = (seal?.label || '').trim().toUpperCase();
  if (raw.startsWith('ALTO EN ')) {
    return { prefix: 'ALTO EN', nutrient: raw.replace(/^ALTO EN\s+/, '') };
  }
  return { prefix: 'ALTO EN', nutrient: raw || 'NUTRIENTES' };
};

const ProductDetailsScreen = ({ route, navigation }) => {
  const { barcode, initialProduct } = route?.params || {};
  const {
    userProfile,
    isInPantry,
    isInShoppingList,
    togglePantry,
    addToShoppingList,
    recordSwap,
    recordHabitActivity,
  } = useApp();
  const { isCompact, horizontalPadding, containerStyle } = useResponsive();

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState(null);
  const [errorState, setErrorState] = useState(null);
  const [activeTab, setActiveTab] = useState('health');
  const [isVerified, setIsVerified] = useState(false);
  const [isFav, setIsFav] = useState(false);
  const [segmentTrackWidth, setSegmentTrackWidth] = useState(0);
  const [swaps, setSwaps] = useState([]);
  const [swapsLoading, setSwapsLoading] = useState(false);
  const [swapBanner, setSwapBanner] = useState(null);
  const [swappedIds, setSwappedIds] = useState({});
  const [savingSwapId, setSavingSwapId] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  const profileKey = JSON.stringify(userProfile || {});
  const productRef = useRef(null);
  const lastEvaluatedRef = useRef({ id: null, profileKey: null });
  const loadSeqRef = useRef(0);
  const recordedViewKeyRef = useRef(null);
  const toastTimerRef = useRef(null);
  const tabAnim = useRef(new Animated.Value(0)).current;

  const resolvedBarcode = barcode || initialProduct?.barcode || initialProduct?.id || null;
  const activeTabIndex = Math.max(0, TABS.findIndex((t) => t.key === activeTab));

  const productId = useMemo(() => {
    if (!product) return String(resolvedBarcode || '').trim();
    return String(product.barcode || product.id || resolvedBarcode || '').trim();
  }, [product, resolvedBarcode]);

  // Unified synchronous 0–100 score derived from AIService + VerifiedService (zero contradiction)
  const scoreData = useMemo(() => {
    if (!product) return null;
    try {
      return computeProductHealthScore(product, userProfile);
    } catch (_err) {
      return null;
    }
  }, [product, userProfile]);

  const shouldShowSwaps = Boolean(
    scoreData && (scoreData.score100 < 75 || scoreData.profileAlertsCount > 0)
  );

  const inPantry = useMemo(() => {
    if (!productId || typeof isInPantry !== 'function') return false;
    try {
      return Boolean(isInPantry(productId));
    } catch (_err) {
      return false;
    }
  }, [productId, isInPantry]);

  const inShoppingList = useMemo(() => {
    if (!productId || typeof isInShoppingList !== 'function') return false;
    try {
      return Boolean(isInShoppingList(productId));
    } catch (_err) {
      return false;
    }
  }, [productId, isInShoppingList]);

  const showToast = useCallback((message) => {
    if (!message) return;
    setActionToast(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setActionToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    Animated.spring(tabAnim, {
      toValue: activeTabIndex,
      useNativeDriver: Platform.OS !== 'web',
      tension: 280,
      friction: 26,
    }).start();
  }, [activeTabIndex, tabAnim]);

  const loadProduct = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setErrorState(null);
    setSwapBanner(null);
    setSwappedIds({});

    try {
      let data = null;

      if (initialProduct) {
        if (typeof ProductService.evaluateWithProfile === 'function') {
          data = await ProductService.evaluateWithProfile(initialProduct, userProfile);
        } else {
          data = initialProduct;
        }
      } else if (resolvedBarcode) {
        data = await ProductService.getProductByBarcode(resolvedBarcode, userProfile);
      } else {
        if (seq !== loadSeqRef.current) return;
        setErrorState({
          type: 'invalid',
          message: 'Código de barras inválido.',
        });
        setProduct(null);
        productRef.current = null;
        return;
      }

      if (seq !== loadSeqRef.current) return;

      if (!data) {
        setErrorState({
          type: 'not_found',
          message: resolvedBarcode
            ? `El código ${resolvedBarcode} todavía no aparece en las bases públicas abiertas. Puedes buscar este producto por su nombre o marca.`
            : 'Este producto todavía no aparece en las bases públicas abiertas. Puedes buscarlo por su nombre o marca.',
        });
        setProduct(null);
        productRef.current = null;
        return;
      }

      productRef.current = data;
      lastEvaluatedRef.current = { id: data.id || resolvedBarcode, profileKey };
      setProduct(data);

      const verifiedValues = VerifiedService.checkVerification(
        data.brand,
        data.name,
        data.barcode || data.id
      );
      setIsVerified(!!verifiedValues || data.source === 'SaludAppble Verified');

      try {
        const fav = await ProductService.isFavorite(data.id || resolvedBarcode);
        if (seq === loadSeqRef.current) {
          setIsFav(!!fav);
        }
      } catch (_favErr) {
        if (seq === loadSeqRef.current) {
          setIsFav(false);
        }
      }
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      const isNetwork = err?.code === 'NETWORK_ERROR' || err?.isNetworkError === true;
      setErrorState({
        type: isNetwork ? 'network' : 'generic',
        message: isNetwork
          ? 'Revisa tu conexión e inténtalo nuevamente.'
          : 'No pudimos analizar este producto.',
      });
      setProduct(null);
      productRef.current = null;
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedBarcode, initialProduct]);

  useEffect(() => {
    setActiveTab('health');
    recordedViewKeyRef.current = null;
    loadProduct();

    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadProduct]);

  // Smoothly re-evaluate without loading flash if Health Profile changes while viewing
  useEffect(() => {
    const current = productRef.current;
    if (!current || loading) return;

    const currentId = current.id || resolvedBarcode;
    if (
      lastEvaluatedRef.current.id === currentId &&
      lastEvaluatedRef.current.profileKey === profileKey
    ) {
      return;
    }

    let cancelled = false;
    const reevaluate = async () => {
      try {
        if (typeof ProductService.evaluateWithProfile === 'function') {
          const updated = await ProductService.evaluateWithProfile(current, userProfile);
          if (!cancelled && updated) {
            productRef.current = updated;
            lastEvaluatedRef.current = { id: currentId, profileKey };
            setProduct(updated);
          }
        }
      } catch (_err) {
        // Keep current evaluation visible
      }
    };

    reevaluate();
    return () => {
      cancelled = true;
    };
  }, [profileKey, userProfile, loading, resolvedBarcode]);

  // Record view activity once per product load
  useEffect(() => {
    if (!product || !scoreData || loading) return;
    const viewKey = String(product.barcode || product.id || resolvedBarcode || '').trim();
    if (!viewKey || recordedViewKeyRef.current === viewKey) return;

    recordedViewKeyRef.current = viewKey;
    if (typeof recordHabitActivity === 'function') {
      try {
        recordHabitActivity('view', {
          barcode: viewKey,
          verdict: scoreData.verdict,
          pantryZone: scoreData.pantryZone,
        });
      } catch (_err) {
        // Non-blocking habit telemetry
      }
    }
  }, [product, scoreData, loading, resolvedBarcode, recordHabitActivity]);

  // Instant verified swaps + async enrichment when product has room to improve
  useEffect(() => {
    if (!product || !shouldShowSwaps) {
      setSwaps([]);
      setSwapsLoading(false);
      return undefined;
    }

    let cancelled = false;

    try {
      const quick =
        typeof SwapService?.getQuickVerifiedSwapsSync === 'function'
          ? SwapService.getQuickVerifiedSwapsSync(product, userProfile, 3)
          : [];
      setSwaps(Array.isArray(quick) ? quick : []);
    } catch (_err) {
      setSwaps([]);
    }

    setSwapsLoading(true);

    const enrichSwaps = async () => {
      try {
        if (typeof SwapService?.findBetterAlternatives === 'function') {
          const better = await SwapService.findBetterAlternatives(product, userProfile, {
            maxResults: 3,
          });
          if (!cancelled && Array.isArray(better) && better.length > 0) {
            setSwaps(better);
          }
        }
      } catch (_err) {
        // Keep synchronous quick verified swaps
      } finally {
        if (!cancelled) {
          setSwapsLoading(false);
        }
      }
    };

    enrichSwaps();
    return () => {
      cancelled = true;
    };
  }, [product, userProfile, shouldShowSwaps]);

  const handleToggleFavorite = useCallback(async () => {
    if (!product) return;
    try {
      const nextFav = await ProductService.toggleFavorite(product);
      setIsFav(!!nextFav);
    } catch (_err) {
      // Ignore storage error gracefully
    }
  }, [product]);

  const handleTogglePantry = useCallback(async () => {
    if (!product || typeof togglePantry !== 'function') return;
    const wasInPantry = inPantry;
    try {
      await togglePantry(product);
      showToast(wasInPantry ? 'Quitado de Mi Despensa' : 'Añadido a Mi Despensa');
    } catch (_err) {
      showToast('No pudimos actualizar tu despensa');
    }
  }, [product, togglePantry, inPantry, showToast]);

  const handleAddToList = useCallback(async () => {
    if (!product || typeof addToShoppingList !== 'function') return;
    const alreadyInList = inShoppingList;
    try {
      await addToShoppingList(product);
      showToast(alreadyInList ? 'Ya está en tu lista' : 'Añadido a tu Lista de Súper');
    } catch (_err) {
      showToast('No pudimos añadir a tu lista');
    }
  }, [product, addToShoppingList, inShoppingList, showToast]);

  const handleCompare = useCallback(() => {
    if (!product) return;
    navigation.navigate('Compare', { productA: product });
  }, [navigation, product]);

  const handleReplaceWithSwap = useCallback(
    async (swap) => {
      if (!product || !swap?.product || typeof recordSwap !== 'function') return;
      const swapKey = String(
        swap.product.barcode || swap.product.id || swap.product.name || ''
      ).trim();
      if (!swapKey || savingSwapId === swapKey) return;

      setSavingSwapId(swapKey);
      try {
        await recordSwap(product, swap.product);
        setSwappedIds((prev) => ({ ...prev, [swapKey]: true }));
        setSwapBanner({
          scoreDelta: typeof swap.scoreDelta === 'number' ? swap.scoreDelta : 0,
          productName: swap.product.name || 'mejor opción',
        });
      } catch (_err) {
        showToast('No pudimos guardar el cambio');
      } finally {
        setSavingSwapId(null);
      }
    },
    [product, recordSwap, savingSwapId, showToast]
  );

  const handleGoToMiCasaProgress = useCallback(() => {
    try {
      navigation.navigate('MainTabs', {
        screen: 'Historial',
        params: { initialSection: 'progress' },
      });
    } catch (_err) {
      navigation.navigate('Historial', { initialSection: 'progress' });
    }
  }, [navigation]);

  const handleShare = useCallback(async () => {
    if (!product) return;
    let message = '';
    try {
      message = buildProductShareMessage(
        product,
        scoreData,
        product.aiEvaluation || product.healthAssessment
      );
    } catch (_err) {
      const assessment = product.healthAssessment;
      const statusMeta = getStatusMeta(scoreData?.verdict || assessment?.status);
      const scorePart =
        typeof scoreData?.score100 === 'number'
          ? ` (${scoreData.score100}/100)`
          : typeof assessment?.score === 'number'
            ? ` (${assessment.score}/5)`
            : '';
      const sealsPart =
        assessment?.seals?.length > 0
          ? `Sellos: ${assessment.seals.map((s) => s.label).join(', ')}`
          : null;

      message = [
        `${product.name}${product.brand ? ` — ${product.brand}` : ''}`,
        `${statusMeta.label}${scorePart}`,
        sealsPart,
        'Analizado con SaludAppble',
      ]
        .filter(Boolean)
        .join('\n');
    }

    try {
      await Share.share({
        title: product.name,
        message,
      });
    } catch (_err) {
      // Dismissed or unavailable
    }
  }, [product, scoreData]);

  useEffect(() => {
    if (!product) {
      navigation.setOptions({ headerRight: undefined });
      return;
    }

    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <PressableScale
            onPress={handleToggleFavorite}
            scaleTo={0.9}
            style={[styles.headerActionBtn, isFav && styles.headerActionBtnFav]}
            accessibilityRole="button"
            accessibilityLabel={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon
              name="heart"
              size={18}
              color={isFav ? colors.status.error : colors.text.secondary}
            />
          </PressableScale>
          <PressableScale
            onPress={handleShare}
            scaleTo={0.9}
            style={styles.headerActionBtn}
            accessibilityRole="button"
            accessibilityLabel="Compartir producto"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="share-2" size={18} color={colors.text.secondary} />
          </PressableScale>
        </View>
      ),
    });
  }, [navigation, product, isFav, handleToggleFavorite, handleShare]);

  const handleGoToSearch = useCallback(() => {
    try {
      navigation.navigate('MainTabs', { screen: 'Buscar' });
    } catch (_err) {
      navigation.navigate('Buscar');
    }
  }, [navigation]);

  const handleGoToScanner = () => {
    try {
      navigation.navigate('MainTabs', { screen: 'Escanear' });
    } catch (_err) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    }
  };

  const renderLoadingSkeleton = () => {
    const artSize = isCompact ? 76 : 88;
    return (
      <View style={styles.container}>
        <View style={styles.heroSurface}>
          <View style={[containerStyle, { paddingHorizontal: horizontalPadding }]}>
            <View style={styles.heroRow}>
              <SkeletonBox width={artSize} height={artSize} borderRadius={radii.lg} />
              <View style={styles.headerContent}>
                <SkeletonBox width="85%" height={20} borderRadius={radii.sm} />
                <SkeletonBox
                  width="55%"
                  height={14}
                  borderRadius={radii.sm}
                  style={{ marginTop: 8 }}
                />
                <View style={styles.skeletonPillsRow}>
                  <SkeletonBox width={72} height={22} borderRadius={radii.full} />
                  <SkeletonBox width={64} height={22} borderRadius={radii.full} />
                </View>
              </View>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.skeletonBody,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.skeletonSegmentShell}>
            <SkeletonBox width="31%" height={34} borderRadius={radii.full} />
            <SkeletonBox width="31%" height={34} borderRadius={radii.full} />
            <SkeletonBox width="31%" height={34} borderRadius={radii.full} />
          </View>

          <View style={styles.skeletonCard}>
            <View style={styles.skeletonRowBetween}>
              <SkeletonBox width="48%" height={20} borderRadius={radii.sm} />
              <SkeletonBox width={46} height={24} borderRadius={radii.sm} />
            </View>
            <SkeletonBox
              width="100%"
              height={8}
              borderRadius={radii.full}
              style={{ marginTop: spacing.md }}
            />
          </View>

          <View style={styles.skeletonCard}>
            <View style={styles.skeletonRowBetween}>
              <SkeletonBox width="42%" height={16} borderRadius={radii.sm} />
              <SkeletonBox width={76} height={14} borderRadius={radii.full} />
            </View>
            <SkeletonBox
              width="95%"
              height={13}
              borderRadius={radii.sm}
              style={{ marginTop: 12 }}
            />
            <SkeletonBox
              width="72%"
              height={13}
              borderRadius={radii.sm}
              style={{ marginTop: 8 }}
            />
          </View>

          <View style={styles.skeletonCard}>
            <View style={styles.skeletonRowBetween}>
              <SkeletonBox width="38%" height={16} borderRadius={radii.sm} />
              <SkeletonBox width={76} height={14} borderRadius={radii.full} />
            </View>
            <SkeletonBox
              width="88%"
              height={13}
              borderRadius={radii.sm}
              style={{ marginTop: 12 }}
            />
          </View>
        </View>
      </View>
    );
  };

  const renderHealthAssessment = () => {
    const assessment = product?.healthAssessment || {};
    const unifiedVerdict = scoreData?.verdict || assessment.status;
    const statusMeta = getStatusMeta(unifiedVerdict);
    const hasScore100 =
      typeof scoreData?.score100 === 'number' && !Number.isNaN(scoreData.score100);
    const hasScore5 =
      typeof assessment.score === 'number' && !Number.isNaN(assessment.score);
    const hasScore = hasScore100 || hasScore5;
    const clampedScore5 = hasScore5 ? Math.max(0, Math.min(5, assessment.score)) : 0;
    const scorePercent = hasScore100
      ? Math.max(6, Math.min(100, Math.round(scoreData.score100)))
      : hasScore5
        ? Math.max(6, Math.round((clampedScore5 / 5) * 100))
        : 0;

    const personalAlerts = Array.isArray(assessment.personalAlerts)
      ? assessment.personalAlerts
      : Array.isArray(scoreData?.profileAlerts)
        ? scoreData.profileAlerts
        : [];
    const hasHighAlert = personalAlerts.some(
      (a) => a.severity === 'high' || a.severity === 'bad'
    );
    const groups = Array.isArray(assessment.groups) ? assessment.groups : [];
    const warnings = Array.isArray(assessment.warnings) ? assessment.warnings : [];
    const contraindications = Array.isArray(assessment.contraindications)
      ? assessment.contraindications
      : [];

    const combinedAlerts = [
      ...warnings.map((text) => ({ text, tone: 'error' })),
      ...contraindications.map((text) => ({ text, tone: 'warning' })),
    ];

    const showSwapsBlock =
      shouldShowSwaps && (swaps.length > 0 || swapsLoading || Boolean(swapBanner));

    return (
      <ScrollView
        style={styles.contentContainer}
        contentContainerStyle={[
          styles.scrollContent,
          containerStyle,
          { paddingHorizontal: horizontalPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Visual Score Gauge / Progress Bar Card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreCardTop}>
            <View style={styles.scoreVerdictRow}>
              <View style={[styles.scoreIconCircle, { backgroundColor: statusMeta.bg }]}>
                <Icon name={statusMeta.icon} size={20} color={statusMeta.color} />
              </View>
              <Text style={styles.scoreVerdictLabel} numberOfLines={1}>
                {statusMeta.label}
              </Text>
            </View>

            {hasScore && (
              <View style={styles.scoreValueWrap}>
                <Text style={[styles.scoreValueNum, { color: statusMeta.color }]}>
                  {hasScore100 ? scoreData.score100 : assessment.score}
                </Text>
                <Text style={styles.scoreValueMax}>{hasScore100 ? '/100' : '/5'}</Text>
              </View>
            )}
          </View>

          {hasScore && (
            <View style={styles.scoreTrack}>
              <View
                style={[
                  styles.scoreFill,
                  { width: `${scorePercent}%`, backgroundColor: statusMeta.color },
                ]}
              />
            </View>
          )}
        </View>

        {/* Alertas de tu perfil (only when present) */}
        {personalAlerts.length > 0 && (
          <View
            style={[
              styles.personalAlertsCard,
              hasHighAlert ? styles.personalAlertsHigh : styles.personalAlertsMedium,
            ]}
          >
            <View style={styles.personalAlertsHeader}>
              <View style={styles.personalAlertsTitleWrap}>
                <Icon
                  name="alert-octagon"
                  size={17}
                  color={hasHighAlert ? colors.status.error : colors.status.warning}
                />
                <Text
                  style={[
                    styles.personalAlertsTitle,
                    { color: hasHighAlert ? colors.status.error : colors.status.warning },
                  ]}
                >
                  Alertas de tu perfil
                </Text>
              </View>
              <PressableScale
                onPress={() => navigation.navigate('Settings')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Ajustar perfil"
              >
                <Text style={styles.adjustProfileLink}>Ajustar</Text>
              </PressableScale>
            </View>

            {personalAlerts.map((alert, idx) => {
              const isHigh = alert.severity === 'high' || alert.severity === 'bad';
              return (
                <View
                  key={`${alert.profileKey || 'alert'}-${idx}`}
                  style={[
                    styles.personalAlertItem,
                    idx > 0 && styles.personalAlertItemDivider,
                  ]}
                >
                  <View style={styles.personalAlertItemTop}>
                    <Text style={styles.personalAlertItemTitle}>{alert.title}</Text>
                    <View
                      style={[
                        styles.severityPill,
                        {
                          backgroundColor: isHigh
                            ? colors.status.error
                            : colors.status.warning,
                        },
                      ]}
                    >
                      <Text style={styles.severityPillText}>
                        {isHigh ? 'ALTA' : 'ATENCIÓN'}
                      </Text>
                    </View>
                  </View>
                  {!!alert.detail && (
                    <Text style={styles.personalAlertDetail}>{alert.detail}</Text>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Cambios recomendados — only when score < 75 or profile alerts exist */}
        {showSwapsBlock && (
          <View style={styles.swapsSection}>
            <View style={styles.swapsSectionHeader}>
              <View style={styles.swapsTitleRow}>
                <View style={styles.swapsHeaderIcon}>
                  <Icon name="repeat" size={14} color={colors.primaryDark} />
                </View>
                <Text style={styles.swapsSectionTitle}>Cambios recomendados</Text>
              </View>
              <Text style={styles.swapsSectionHint}>Comparar</Text>
            </View>

            {swapBanner && (
              <View style={styles.swapSuccessBanner}>
                <View style={styles.swapSuccessLeft}>
                  <Icon name="check-circle" size={16} color={colors.primaryDark} />
                  <Text style={styles.swapSuccessText} numberOfLines={1}>
                    Cambio guardado
                    {swapBanner.scoreDelta > 0 ? ` · +${swapBanner.scoreDelta} pts` : ''}
                  </Text>
                </View>
                <PressableScale
                  onPress={handleGoToMiCasaProgress}
                  style={styles.swapSuccessLink}
                  accessibilityRole="button"
                  accessibilityLabel="Ver progreso en Mi Casa"
                >
                  <Text style={styles.swapSuccessLinkText}>Mi Casa</Text>
                  <Icon name="chevron-right" size={13} color={colors.primaryDark} />
                </PressableScale>
              </View>
            )}

            {swaps.length === 0 && swapsLoading ? (
              <View style={styles.swapsList}>
                {[0, 1].map((idx) => (
                  <View key={idx} style={styles.swapCardSkeleton}>
                    <SkeletonBox width={48} height={48} borderRadius={radii.md} />
                    <View style={styles.swapCardBody}>
                      <SkeletonBox width="70%" height={14} borderRadius={radii.sm} />
                      <SkeletonBox
                        width="45%"
                        height={11}
                        borderRadius={radii.sm}
                        style={{ marginTop: 6 }}
                      />
                      <SkeletonBox
                        width="85%"
                        height={11}
                        borderRadius={radii.sm}
                        style={{ marginTop: 6 }}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.swapsList}>
                {swaps.map((swap, idx) => {
                  const swapProd = swap?.product;
                  if (!swapProd) return null;
                  const swapKey = String(
                    swapProd.barcode || swapProd.id || swapProd.name || idx
                  ).trim();
                  const isReplaced = Boolean(swappedIds[swapKey]);
                  const isSaving = savingSwapId === swapKey;

                  return (
                    <PressableScale
                      key={`swap-${swapKey}-${idx}`}
                      scaleTo={0.985}
                      style={styles.swapCard}
                      onPress={() =>
                        navigation.navigate('Compare', {
                          productA: product,
                          productB: swapProd,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`Comparar con ${swapProd.name}`}
                    >
                      <View style={styles.swapCardTop}>
                        <ProductArtwork
                          product={swapProd}
                          size={48}
                          borderRadius={radii.md}
                        />

                        <View style={styles.swapCardBody}>
                          <View style={styles.swapCardNameRow}>
                            <Text style={styles.swapCardName} numberOfLines={1}>
                              {swapProd.name || 'Mejor opción'}
                            </Text>
                            <View style={styles.swapDeltaPill}>
                              <Text style={styles.swapDeltaText}>
                                {typeof swap.scoreDelta === 'number' && swap.scoreDelta > 0
                                  ? `+${swap.scoreDelta} pts`
                                  : `${swap.score100 ?? ''}/100`}
                              </Text>
                            </View>
                          </View>

                          <Text style={styles.swapCardBrand} numberOfLines={1}>
                            {swapProd.brand || 'Verificado'}
                          </Text>

                          {!!swap.reason && (
                            <Text style={styles.swapCardReason} numberOfLines={1}>
                              {swap.reason}
                            </Text>
                          )}
                        </View>
                      </View>

                      <View style={styles.swapCardFooter}>
                        <View style={styles.swapCompareHint}>
                          <Icon name="columns" size={12} color={colors.text.secondary} />
                          <Text style={styles.swapCompareHintText}>Comparar</Text>
                        </View>

                        <PressableScale
                          scaleTo={0.95}
                          disabled={isSaving || isReplaced}
                          onPress={(e) => {
                            if (e && typeof e.stopPropagation === 'function') {
                              e.stopPropagation();
                            }
                            handleReplaceWithSwap(swap);
                          }}
                          style={[
                            styles.swapReplaceBtn,
                            isReplaced && styles.swapReplaceBtnDone,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Marcar que elegí ${swapProd.name}`}
                        >
                          <Icon
                            name={isReplaced ? 'check' : 'repeat'}
                            size={12}
                            color={isReplaced ? colors.primaryDark : colors.white}
                          />
                          <Text
                            style={[
                              styles.swapReplaceBtnText,
                              isReplaced && styles.swapReplaceBtnTextDone,
                            ]}
                          >
                            {isReplaced ? 'Cambio elegido' : 'Elegí este cambio'}
                          </Text>
                        </PressableScale>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* Group Evaluation Cards */}
        {groups.map((group, idx) => {
          const rating =
            typeof group.rating === 'number'
              ? Math.max(0, Math.min(5, Math.round(group.rating)))
              : 0;
          const dotColor =
            rating >= 4
              ? colors.status.success
              : rating >= 3
                ? colors.status.warning
                : colors.status.error;

          return (
            <View key={`${group.type || 'group'}-${idx}`} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupTitle} numberOfLines={1}>
                  {group.type}
                </Text>
                {rating > 0 && (
                  <View style={styles.ratingContainer}>
                    <View style={styles.ratingDots}>
                      {[1, 2, 3, 4, 5].map((step) => (
                        <View
                          key={step}
                          style={[
                            styles.ratingDot,
                            step <= rating
                              ? { backgroundColor: dotColor }
                              : styles.ratingDotEmpty,
                          ]}
                        />
                      ))}
                    </View>
                    <Text style={[styles.ratingNumber, { color: dotColor }]}>
                      {rating}/5
                    </Text>
                  </View>
                )}
              </View>

              {!!group.explanation && (
                <Text style={styles.explanation}>{group.explanation}</Text>
              )}

              {!!group.recommendations && (
                <Text style={styles.recommendationLine}>{group.recommendations}</Text>
              )}
            </View>
          );
        })}

        {/* Compact Warnings & Contraindications Pills */}
        {combinedAlerts.length > 0 && (
          <View style={styles.warningPillsWrap}>
            {combinedAlerts.map((item, idx) => {
              const isError = item.tone === 'error';
              return (
                <View
                  key={idx}
                  style={[
                    styles.warningPill,
                    isError ? styles.warningPillError : styles.warningPillWarning,
                  ]}
                >
                  <Icon
                    name={isError ? 'alert-circle' : 'shield-off'}
                    size={14}
                    color={isError ? colors.status.error : colors.status.warning}
                    style={styles.warningPillIcon}
                  />
                  <Text style={styles.warningPillText}>{item.text}</Text>
                </View>
              );
            })}
          </View>
        )}

        {groups.length === 0 && (
          <View style={styles.emptyContainer}>
            <Icon name="info" size={22} color={colors.text.light} />
            <Text style={styles.emptyText}>Sin evaluación detallada</Text>
          </View>
        )}

        {/* Minimalist Single-Line Tappable Legal Footer */}
        <PressableScale
          style={styles.footerTouch}
          onPress={() => navigation.navigate('Legal', { doc: 'disclaimer' })}
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel="Ver fuentes y aviso legal"
        >
          <Text style={styles.footerText} numberOfLines={1}>
            Fuente: {formatSourceLabel(product.source)} · Info orientativa
          </Text>
          <Icon name="chevron-right" size={13} color={colors.text.light} />
        </PressableScale>
      </ScrollView>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'health':
        return renderHealthAssessment();
      case 'details':
        return <ProductDetailsTab product={product} />;
      case 'analysis':
        return <AIAnalysisTab product={product} />;
      default:
        return null;
    }
  };

  if (loading) {
    return renderLoadingSkeleton();
  }

  if (errorState || !product) {
    const isNetwork = errorState?.type === 'network';
    const isNotFound = errorState?.type === 'not_found';

    return (
      <View style={styles.errorOuter}>
        <View
          style={[
            styles.errorContainer,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View
            style={[
              styles.errorIconCircle,
              {
                backgroundColor: isNetwork
                  ? colors.status.warningBg
                  : isNotFound
                    ? colors.primarySoft
                    : colors.status.errorBg,
              },
            ]}
          >
            <Icon
              name={isNetwork ? 'wifi-off' : isNotFound ? 'search' : 'alert-circle'}
              size={32}
              color={
                isNetwork
                  ? colors.status.warning
                  : isNotFound
                    ? colors.primaryDark
                    : colors.status.error
              }
            />
          </View>

          <Text style={styles.errorTitle}>
            {isNetwork
              ? 'Sin conexión'
              : isNotFound
                ? 'Producto no encontrado'
                : 'Error al cargar'}
          </Text>

          <Text style={styles.errorText}>
            {errorState?.message || 'Sin datos disponibles.'}
          </Text>

          <View style={styles.errorActions}>
            {isNotFound ? (
              <>
                <PressableScale
                  style={styles.primaryActionBtn}
                  onPress={() => {
                    TelemetryService.trackNotFoundRecovery('search_by_name');
                    handleGoToSearch();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Buscar por nombre"
                >
                  <Icon name="search" size={16} color={colors.white} />
                  <Text style={styles.primaryActionBtnText}>Buscar por nombre</Text>
                </PressableScale>

                <PressableScale
                  style={styles.secondaryActionBtn}
                  onPress={() => {
                    TelemetryService.trackNotFoundRecovery('scan_another');
                    handleGoToScanner();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Escanear otro producto"
                >
                  <Icon name="camera" size={16} color={colors.primaryDark} />
                  <Text style={styles.secondaryActionBtnText}>Escanear otro</Text>
                </PressableScale>

                <PressableScale
                  style={styles.tertiaryActionBtn}
                  onPress={() => {
                    TelemetryService.trackNotFoundRecovery('retry');
                    loadProduct();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Reintentar búsqueda del código"
                >
                  <Icon name="refresh-cw" size={15} color={colors.text.secondary} />
                  <Text style={styles.tertiaryActionBtnText}>Reintentar</Text>
                </PressableScale>
              </>
            ) : (
              <>
                {errorState?.type !== 'invalid' && (
                  <PressableScale
                    style={styles.primaryActionBtn}
                    onPress={loadProduct}
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar"
                  >
                    <Icon name="refresh-cw" size={16} color={colors.white} />
                    <Text style={styles.primaryActionBtnText}>Reintentar</Text>
                  </PressableScale>
                )}

                <PressableScale
                  style={styles.secondaryActionBtn}
                  onPress={handleGoToSearch}
                  accessibilityRole="button"
                  accessibilityLabel="Buscar por nombre"
                >
                  <Icon name="search" size={16} color={colors.primaryDark} />
                  <Text style={styles.secondaryActionBtnText}>Buscar por nombre</Text>
                </PressableScale>

                <PressableScale
                  style={styles.tertiaryActionBtn}
                  onPress={handleGoToScanner}
                  accessibilityRole="button"
                  accessibilityLabel="Escanear otro producto"
                >
                  <Icon name="camera" size={15} color={colors.text.secondary} />
                  <Text style={styles.tertiaryActionBtnText}>Escanear otro</Text>
                </PressableScale>
              </>
            )}
          </View>
        </View>
      </View>
    );
  }

  const categoryLabel = CATEGORY_LABELS[product.category] || 'Producto';
  const nutriKey = product.nutriScore ? String(product.nutriScore).toLowerCase() : null;
  const nutriStyle = nutriKey ? NUTRISCORE_COLORS[nutriKey] : null;
  const novaNum = product.novaGroup ? Number(product.novaGroup) : null;
  const novaMeta = novaNum ? NOVA_META[novaNum] : null;
  const seals = Array.isArray(product.healthAssessment?.seals)
    ? product.healthAssessment.seals
    : [];

  const heroVerdictMeta = getStatusMeta(scoreData?.verdict || product.healthAssessment?.status);
  const heroVerdictLabel =
    scoreData?.verdictLabel ||
    (scoreData?.verdict === 'good'
      ? 'Bueno'
      : scoreData?.verdict === 'regular'
        ? 'Moderado'
        : scoreData?.verdict === 'bad'
          ? 'Evitar'
          : heroVerdictMeta.label);

  const brandQuantityLine = [
    product.brand || 'Marca desconocida',
    product.quantity ? String(product.quantity).trim() : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const hasHeroBadges = Boolean(scoreData || isVerified || !seals.length);
  const secondaryReferenceParts = [
    novaMeta ? novaMeta.label : null,
    nutriStyle ? `Ref. europea ${nutriKey.toUpperCase()}` : null,
  ].filter(Boolean);
  const segmentWidth =
    segmentTrackWidth > 8 ? (segmentTrackWidth - 8) / TABS.length : 0;
  const indicatorTranslateX = tabAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, segmentWidth, segmentWidth * 2],
  });

  return (
    <View style={styles.container}>
      {/* Compact De-cluttered Hero: Plain Spanish Verdict + Chilean MINSAL Octagons */}
      <View style={styles.heroSurface}>
        <View style={[containerStyle, { paddingHorizontal: horizontalPadding }]}>
          <View style={styles.heroRow}>
            <ProductArtwork
              product={product}
              uri={product.image_url}
              category={product.category}
              name={product.name}
              size={isCompact ? 76 : 88}
              borderRadius={radii.lg}
            />

            <View style={styles.headerContent}>
              <Text style={styles.productName} numberOfLines={2}>
                {product.name || 'Producto sin nombre'}
              </Text>

              <Text style={styles.brandQuantityLine} numberOfLines={1}>
                {brandQuantityLine}
              </Text>

              {hasHeroBadges && (
                <View style={styles.badgesStrip}>
                  {scoreData && typeof scoreData.score100 === 'number' && (
                    <>
                      <View
                        style={[
                          styles.heroScorePill,
                          {
                            backgroundColor: heroVerdictMeta.bg,
                            borderColor: heroVerdictMeta.color,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.heroScoreNum,
                            { color: heroVerdictMeta.color },
                          ]}
                        >
                          {scoreData.score100}
                        </Text>
                        <Text
                          style={[
                            styles.heroScoreMax,
                            { color: heroVerdictMeta.color },
                          ]}
                        >
                          /100
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.heroVerdictPill,
                          { backgroundColor: heroVerdictMeta.bg },
                        ]}
                      >
                        <Icon
                          name={heroVerdictMeta.icon}
                          size={11}
                          color={heroVerdictMeta.color}
                        />
                        <Text
                          style={[
                            styles.heroVerdictText,
                            { color: heroVerdictMeta.color },
                          ]}
                        >
                          {heroVerdictLabel}
                        </Text>
                      </View>
                    </>
                  )}

                  {isVerified && (
                    <View style={styles.verifiedPill}>
                      <Icon name="check-circle" size={11} color={colors.white} />
                      <Text style={styles.verifiedPillText}>Verificado</Text>
                    </View>
                  )}

                  {!scoreData && !isVerified && (
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText}>{categoryLabel}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>

          {/* Chilean MINSAL Ley 20.606 Crisp Black Octagons (Primary Visual Hero) */}
          {seals.length > 0 && (
            <View style={styles.sealsStrip}>
              {seals.map((seal, idx) => {
                const { prefix, nutrient } = parseSealLabel(seal);
                return (
                  <View key={seal.key || idx} style={styles.minsalSealOuter}>
                    <View style={styles.minsalSealInner}>
                      <Text style={styles.minsalSealPrefix}>{prefix}</Text>
                      <Text style={styles.minsalSealNutrient} numberOfLines={1}>
                        {nutrient}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Subtle secondary processing & European reference metadata (never competes with MINSAL seals) */}
          {secondaryReferenceParts.length > 0 && (
            <View style={styles.secondaryRefRow}>
              <Text style={styles.secondaryRefText} numberOfLines={1}>
                {secondaryReferenceParts.join(' · ')}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Compact 1-Tap Action Strip (Share lives cleanly in top-right header to avoid duplicates) */}
      <View style={styles.actionStripWrapper}>
        <View style={[containerStyle, { paddingHorizontal: horizontalPadding }]}>
          <View style={styles.actionStripRow}>
            <PressableScale
              scaleTo={0.95}
              onPress={handleTogglePantry}
              style={[
                styles.actionPill,
                inPantry && styles.actionPillEmerald,
              ]}
              accessibilityRole="button"
              accessibilityLabel={inPantry ? 'En despensa' : 'Añadir a despensa'}
            >
              <Icon
                name={inPantry ? 'check' : 'home'}
                size={14}
                color={inPantry ? colors.primaryDark : colors.text.secondary}
              />
              <Text
                style={[
                  styles.actionPillText,
                  isCompact && styles.actionPillTextCompact,
                  inPantry && styles.actionPillTextEmerald,
                ]}
                numberOfLines={1}
              >
                {inPantry ? 'En despensa' : 'Despensa'}
              </Text>
            </PressableScale>

            <PressableScale
              scaleTo={0.95}
              onPress={handleAddToList}
              style={[
                styles.actionPill,
                inShoppingList && styles.actionPillSky,
              ]}
              accessibilityRole="button"
              accessibilityLabel={inShoppingList ? 'En lista' : 'Añadir a lista'}
            >
              <Icon
                name={inShoppingList ? 'check' : 'shopping-cart'}
                size={14}
                color={inShoppingList ? colors.status.info : colors.text.secondary}
              />
              <Text
                style={[
                  styles.actionPillText,
                  isCompact && styles.actionPillTextCompact,
                  inShoppingList && styles.actionPillTextSky,
                ]}
                numberOfLines={1}
              >
                {inShoppingList ? 'En lista' : 'Lista'}
              </Text>
            </PressableScale>

            <PressableScale
              scaleTo={0.95}
              onPress={handleCompare}
              style={styles.actionPill}
              accessibilityRole="button"
              accessibilityLabel="Comparar producto"
            >
              <Icon name="columns" size={14} color={colors.primaryDark} />
              <Text
                style={[
                  styles.actionPillText,
                  isCompact && styles.actionPillTextCompact,
                  styles.actionPillTextVs,
                ]}
                numberOfLines={1}
              >
                Comparar
              </Text>
            </PressableScale>
          </View>

          {!!actionToast && (
            <View style={styles.actionToastPill}>
              <Icon name="check-circle" size={13} color={colors.primaryDark} />
              <Text style={styles.actionToastText} numberOfLines={1}>
                {actionToast}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* 2030 Floating Pill Segmented Tab Switcher */}
      <View style={styles.segmentedWrapper}>
        <View style={[containerStyle, { paddingHorizontal: horizontalPadding }]}>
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

            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <PressableScale
                  key={tab.key}
                  scaleTo={0.96}
                  style={[
                    styles.segmentedTab,
                    segmentWidth === 0 && isActive && styles.segmentedTabFallbackActive,
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={tab.title}
                >
                  <Icon
                    name={tab.icon}
                    size={15}
                    color={isActive ? colors.primaryDark : colors.text.secondary}
                  />
                  <Text
                    style={[
                      styles.segmentedLabel,
                      isActive ? styles.segmentedLabelActive : styles.segmentedLabelInactive,
                    ]}
                    numberOfLines={1}
                  >
                    {tab.title}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </View>

      {/* Active Tab Content */}
      <View style={styles.contentWrapper}>{renderContent()}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionBtnFav: {
    backgroundColor: colors.status.errorBg,
  },
  heroSurface: {
    backgroundColor: colors.surface,
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerContent: {
    flex: 1,
    marginLeft: spacing.sm + 6,
    justifyContent: 'center',
  },
  productName: {
    ...typography.h3,
    color: colors.text.primary,
    lineHeight: 22,
  },
  brandQuantityLine: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  badgesStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 7,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    gap: 4,
  },
  verifiedPillText: {
    ...typography.micro,
    color: colors.white,
    fontWeight: '700',
  },
  categoryPill: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  categoryPillText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  nutriPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.sm,
    gap: 4,
  },
  nutriPillLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  nutriPillGrade: {
    fontSize: 12,
    fontWeight: '900',
  },
  novaPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  novaPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sealsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.sm + 4,
  },
  minsalSealOuter: {
    backgroundColor: '#111827',
    padding: 2.5,
    borderRadius: 7,
    ...shadows.sm,
  },
  minsalSealInner: {
    borderWidth: 1.25,
    borderColor: '#FFFFFF',
    borderRadius: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minsalSealPrefix: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  minsalSealNutrient: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.35,
  },
  secondaryRefRow: {
    marginTop: spacing.sm,
  },
  secondaryRefText: {
    ...typography.micro,
    color: colors.text.light,
    fontSize: 11,
    fontWeight: '500',
  },
  segmentedWrapper: {
    backgroundColor: colors.background,
    paddingTop: spacing.xs + 2,
    paddingBottom: spacing.xs + 2,
  },
  heroScorePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
    borderWidth: 1.5,
  },
  heroScoreNum: {
    fontSize: 12.5,
    fontWeight: '900',
    lineHeight: 15,
  },
  heroScoreMax: {
    fontSize: 9,
    fontWeight: '700',
    opacity: 0.85,
  },
  heroVerdictPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    gap: 4,
  },
  heroVerdictText: {
    ...typography.micro,
    fontWeight: '700',
  },
  actionStripWrapper: {
    backgroundColor: colors.background,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.xs,
  },
  actionStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 5,
    ...shadows.sm,
  },
  actionPillEmerald: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  actionPillSky: {
    backgroundColor: colors.status.infoBg,
    borderColor: colors.status.info,
  },
  actionPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.text.primary,
  },
  actionPillTextCompact: {
    fontSize: 10.5,
  },
  actionPillTextEmerald: {
    color: colors.primaryDark,
  },
  actionPillTextSky: {
    color: colors.status.info,
  },
  actionPillTextVs: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  actionToastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    marginTop: 7,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  actionToastText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  swapsSection: {
    marginBottom: spacing.sm + 4,
  },
  swapsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs + 4,
    paddingHorizontal: 2,
  },
  swapsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swapsHeaderIcon: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapsSectionTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
  },
  swapsSectionHint: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '600',
  },
  swapSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: spacing.sm,
    gap: 8,
  },
  swapSuccessLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  swapSuccessText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.primaryDark,
    flex: 1,
  },
  swapSuccessLink: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.full,
    gap: 2,
  },
  swapSuccessLinkText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  swapsList: {
    gap: 9,
  },
  swapCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    ...shadows.sm,
  },
  swapCardSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 12,
  },
  swapCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  swapCardBody: {
    flex: 1,
  },
  swapCardNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  swapCardName: {
    ...typography.caption,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
    flex: 1,
  },
  swapDeltaPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  swapDeltaText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  swapCardBrand: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '500',
    marginTop: 1,
  },
  swapCardReason: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '600',
    marginTop: 4,
  },
  swapCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: 8,
  },
  swapCompareHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  swapCompareHintText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  swapReplaceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.full,
    gap: 5,
  },
  swapReplaceBtnDone: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  swapReplaceBtnText: {
    ...typography.micro,
    color: colors.white,
    fontWeight: '700',
  },
  swapReplaceBtnTextDone: {
    color: colors.primaryDark,
  },
  segmentedTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  segmentedIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  segmentedTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    gap: 6,
    borderRadius: radii.full,
    zIndex: 1,
  },
  segmentedTabFallbackActive: {
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  segmentedLabel: {
    ...typography.caption,
  },
  segmentedLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  segmentedLabelInactive: {
    color: colors.text.secondary,
    fontWeight: '600',
  },
  contentWrapper: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  scoreCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  scoreCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  scoreVerdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  scoreIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreVerdictLabel: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
  },
  scoreValueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  scoreValueNum: {
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 28,
  },
  scoreValueMax: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.light,
    marginLeft: 1,
  },
  scoreTrack: {
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
    marginTop: spacing.sm + 4,
  },
  scoreFill: {
    height: '100%',
    borderRadius: radii.full,
  },
  personalAlertsCard: {
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    borderWidth: 1.5,
  },
  personalAlertsHigh: {
    backgroundColor: colors.status.errorBg,
    borderColor: colors.status.error,
  },
  personalAlertsMedium: {
    backgroundColor: colors.status.warningBg,
    borderColor: colors.status.warning,
  },
  personalAlertsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs + 2,
  },
  personalAlertsTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  personalAlertsTitle: {
    ...typography.bodyBold,
  },
  adjustProfileLink: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  personalAlertItem: {
    paddingVertical: 5,
  },
  personalAlertItemDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.08)',
    marginTop: 4,
    paddingTop: 8,
  },
  personalAlertItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personalAlertItemTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
    flex: 1,
  },
  severityPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  severityPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.4,
  },
  personalAlertDetail: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 3,
    lineHeight: 18,
  },
  groupCard: {
    backgroundColor: colors.surface,
    marginBottom: spacing.sm + 4,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  groupTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  ratingDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  ratingDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
  },
  ratingDotEmpty: {
    backgroundColor: colors.border,
  },
  ratingNumber: {
    ...typography.micro,
    fontWeight: '700',
  },
  explanation: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  recommendationLine: {
    ...typography.caption,
    color: colors.primaryDark,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    lineHeight: 18,
    fontWeight: '600',
  },
  warningPillsWrap: {
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: 8,
  },
  warningPillError: {
    backgroundColor: colors.status.errorBg,
    borderColor: '#FCA5A5',
  },
  warningPillWarning: {
    backgroundColor: colors.status.warningBg,
    borderColor: '#FCD34D',
  },
  warningPillIcon: {
    marginTop: 2,
  },
  warningPillText: {
    ...typography.caption,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 18,
  },
  emptyContainer: {
    padding: spacing.lg,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.sm + 4,
    gap: 6,
  },
  emptyText: {
    ...typography.caption,
    color: colors.text.light,
  },
  footerTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.sm + 4,
    marginTop: spacing.xs,
  },
  footerText: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '600',
  },
  skeletonPillsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  skeletonBody: {
    paddingTop: spacing.sm + 4,
    gap: spacing.sm + 4,
  },
  skeletonSegmentShell: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    padding: 5,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  skeletonRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  errorOuter: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  errorIconCircle: {
    width: 68,
    height: 68,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  errorTitle: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  errorText: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  errorActions: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  primaryActionBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    paddingVertical: 13,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  secondaryActionBtnText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
  },
  tertiaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    paddingVertical: 11,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tertiaryActionBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.secondary,
    fontSize: 14,
  },
});

export default ProductDetailsScreen;
