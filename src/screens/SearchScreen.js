import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  ScrollView,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import { PROFILE_OPTIONS } from '../services/ProfileService';
import ProductService from '../services/ProductService';
import VerifiedService from '../services/VerifiedService';
import { getDailyInsight } from '../services/DailyInsightService';
import ProductArtwork from '../components/ProductArtwork';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const CATEGORY_FILTERS = [
  { key: 'all', label: 'Todos', icon: 'layers' },
  { key: 'alimento', label: 'Alimentos', icon: 'coffee' },
  { key: 'higiene', label: 'Cosméticos', icon: 'droplet' },
  { key: 'suplemento', label: 'Suplementos', icon: 'zap' },
];

const NUTRISCORE_COLORS = {
  a: { bg: '#15803D', text: '#FFFFFF' },
  b: { bg: '#65A30D', text: '#FFFFFF' },
  c: { bg: '#D97706', text: '#FFFFFF' },
  d: { bg: '#EA580C', text: '#FFFFFF' },
  e: { bg: '#DC2626', text: '#FFFFFF' },
};

const SKELETON_ROWS = [0, 1, 2, 3];

const getCategoryMeta = (category) => {
  const cat = String(category || '').toLowerCase();
  if (cat.includes('bebida')) return { label: 'Bebida', icon: 'coffee' };
  if (cat.includes('alimento')) return { label: 'Alimento', icon: 'package' };
  if (cat.includes('cosmetico')) return { label: 'Cosmético', icon: 'smile' };
  if (cat.includes('higiene')) return { label: 'Higiene', icon: 'droplet' };
  if (cat.includes('suplemento')) return { label: 'Suplemento', icon: 'zap' };
  if (cat.includes('medicamento')) return { label: 'Medicamento', icon: 'thermometer' };
  return { label: 'Producto', icon: 'box' };
};

const getInsightAccent = (safety) => {
  if (safety === 'good') {
    return {
      bar: colors.status.success,
      badgeBg: colors.status.successBg,
      badgeText: colors.primaryDark,
    };
  }
  if (safety === 'bad') {
    return {
      bar: colors.status.error,
      badgeBg: colors.status.errorBg,
      badgeText: colors.status.error,
    };
  }
  return {
    bar: colors.status.warning,
    badgeBg: colors.status.warningBg,
    badgeText: colors.status.warning,
  };
};

const getHouseScoreTone = (score) => {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return {
      iconColor: colors.primaryDark,
      iconBg: colors.primarySoft,
    };
  }
  if (score >= 72) {
    return {
      iconColor: colors.status.success,
      iconBg: colors.status.successBg,
    };
  }
  if (score >= 45) {
    return {
      iconColor: colors.status.warning,
      iconBg: colors.status.warningBg,
    };
  }
  return {
    iconColor: colors.status.error,
    iconBg: colors.status.errorBg,
  };
};

const SearchScreen = ({ navigation }) => {
  const {
    isPremium,
    userProfile,
    pantry = [],
    habitStats = null,
    isInShoppingList,
    addToShoppingList,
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

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  const [recentHistory, setRecentHistory] = useState([]);

  const requestIdRef = useRef(0);
  const debounceTimerRef = useRef(null);
  const lastQueryKeyRef = useRef('');

  const loadRecentSearches = useCallback(async () => {
    try {
      const list = await ProductService.getRecentSearches();
      setRecentSearches(Array.isArray(list) ? list : []);
    } catch (e) {
      setRecentSearches([]);
    }
  }, []);

  const loadRecentHistory = useCallback(async () => {
    try {
      const list = await ProductService.getHistory();
      setRecentHistory(Array.isArray(list) ? list : []);
    } catch (e) {
      setRecentHistory([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecentSearches();
      loadRecentHistory();
    }, [loadRecentSearches, loadRecentHistory])
  );

  const safePantry = useMemo(() => (Array.isArray(pantry) ? pantry : []), [pantry]);

  const dailyInsight = useMemo(() => {
    try {
      return getDailyInsight({
        pantry: safePantry,
        history: recentHistory,
        userProfile,
      });
    } catch (e) {
      return null;
    }
  }, [safePantry, recentHistory, userProfile]);

  const verifiedProducts = useMemo(() => {
    const all = VerifiedService.getAllVerified() || [];
    if (selectedCategory === 'all') return all;
    const filtered = all.filter((item) => {
      const cat = String(item.category || '').toLowerCase();
      if (selectedCategory === 'alimento') {
        return cat === 'alimento' || cat === 'bebida';
      }
      if (selectedCategory === 'higiene') {
        return cat === 'higiene' || cat === 'cosmetico';
      }
      return cat === selectedCategory;
    });
    return filtered.length > 0 ? filtered : all;
  }, [selectedCategory]);

  const activeProfileCount = useMemo(() => {
    if (!userProfile) return 0;
    return PROFILE_OPTIONS.filter((opt) => Boolean(userProfile[opt.key])).length;
  }, [userProfile]);

  const profilePillText = activeProfileCount > 0 ? `Perfil · ${activeProfileCount}` : 'Perfil';

  const hasPantryItems = safePantry.length > 0;
  const houseScore =
    typeof habitStats?.houseScore === 'number' && Number.isFinite(habitStats.houseScore)
      ? Math.round(habitStats.houseScore)
      : null;
  const streakWeeks = Number(habitStats?.currentStreakWeeks || 0);
  const houseTone = getHouseScoreTone(hasPantryItems ? houseScore : null);

  const statusPillLabel = useMemo(() => {
    if (hasPantryItems && houseScore !== null) {
      if (streakWeeks > 0) {
        return `Hogar ${houseScore}/100 · 🔥 ${streakWeeks} sem`;
      }
      return `Hogar ${houseScore}/100 · ${safePantry.length} ${
        safePantry.length === 1 ? 'producto' : 'productos'
      }`;
    }
    if (streakWeeks > 0) {
      return `Mi Casa · 🔥 ${streakWeeks} sem`;
    }
    return 'Mi Casa · Armar despensa';
  }, [hasPantryItems, houseScore, streakWeeks, safePantry.length]);

  const resultsListExtraData = useMemo(
    () => ({
      isInShoppingList,
      pending: habitStats?.shoppingPendingCount ?? 0,
      checked: habitStats?.shoppingCheckedCount ?? 0,
    }),
    [isInShoppingList, habitStats?.shoppingPendingCount, habitStats?.shoppingCheckedCount]
  );

  const executeSearch = useCallback(
    async (rawTerm, categoryOverride, options = {}) => {
      const { dismissKeyboard = true, saveRecent = true } = options;
      const trimmed = (rawTerm ?? query).trim();
      const activeCategory = categoryOverride ?? selectedCategory;
      if (!trimmed) return;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (dismissKeyboard) {
        Keyboard.dismiss();
      }

      lastQueryKeyRef.current = `${activeCategory}::${trimmed.toLowerCase()}`;
      const currentRequestId = ++requestIdRef.current;
      setLoading(true);
      setHasSearched(true);
      setError(null);
      setIsNetworkError(false);

      try {
        if (saveRecent) {
          ProductService.addRecentSearch(trimmed)
            .then(() => loadRecentSearches())
            .catch(() => {});
        }

        const isBarcode = /^\d{6,14}$/.test(trimmed);
        if (isBarcode) {
          const product = await ProductService.getProductByBarcode(trimmed, userProfile);
          if (currentRequestId !== requestIdRef.current) return;
          if (product) {
            setResults([product]);
          } else {
            setResults([]);
            setError(`Sin resultados para el código ${trimmed}.`);
          }
        } else {
          const products = await ProductService.searchByName(trimmed, activeCategory);
          if (currentRequestId !== requestIdRef.current) return;
          if (Array.isArray(products) && products.length > 0) {
            setResults(products);
          } else {
            setResults([]);
            setError(`Sin resultados para "${trimmed}".`);
          }
        }
      } catch (err) {
        if (currentRequestId !== requestIdRef.current) return;
        const networkFail = err?.code === 'NETWORK_ERROR' || err?.isNetworkError;
        setIsNetworkError(Boolean(networkFail));
        setResults([]);
        setError(
          networkFail
            ? 'Sin conexión. Revisa tu internet e intenta de nuevo.'
            : 'No se pudo completar la búsqueda.'
        );
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [query, selectedCategory, userProfile, loadRecentSearches]
  );

  // 2030 Instant Search: 420ms debounced live search for >= 2 chars (non-barcode)
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const trimmed = query.trim();
    if (!trimmed) return undefined;

    const isPureDigits = /^\d+$/.test(trimmed);
    if (trimmed.length < 2 || isPureDigits) {
      return undefined;
    }

    const nextKey = `${selectedCategory}::${trimmed.toLowerCase()}`;
    if (lastQueryKeyRef.current === nextKey) {
      return undefined;
    }

    debounceTimerRef.current = setTimeout(() => {
      executeSearch(trimmed, selectedCategory, {
        dismissKeyboard: false,
        saveRecent: false,
      });
    }, 420);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [query, selectedCategory, executeSearch]);

  const handleClearSearch = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    requestIdRef.current += 1;
    lastQueryKeyRef.current = '';
    setQuery('');
    setResults([]);
    setError(null);
    setIsNetworkError(false);
    setHasSearched(false);
    setLoading(false);
  }, []);

  const handleCategoryPress = useCallback(
    (catKey) => {
      if (catKey === selectedCategory) return;
      setSelectedCategory(catKey);
      const trimmed = query.trim();
      if (trimmed) {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        executeSearch(trimmed, catKey, {
          dismissKeyboard: false,
          saveRecent: false,
        });
      }
    },
    [selectedCategory, query, executeSearch]
  );

  const handleClearRecents = async () => {
    try {
      await ProductService.clearRecentSearches();
      setRecentSearches([]);
    } catch (e) {
      // Ignore storage error cleanly
    }
  };

  const handleQuickAddToList = useCallback(
    (event, product) => {
      event?.stopPropagation?.();
      if (!product || typeof addToShoppingList !== 'function') return;
      const barcodeKey = String(product.barcode || product.id || '').trim();
      if (barcodeKey && typeof isInShoppingList === 'function' && isInShoppingList(barcodeKey)) {
        return;
      }
      Promise.resolve(addToShoppingList(product)).catch(() => {});
    },
    [addToShoppingList, isInShoppingList]
  );

  const openProduct = (item, passInitial = false) => {
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      ProductService.addRecentSearch(trimmed).catch(() => {});
    }

    const barcode = item.barcode || item.id;
    const isVerifiedItem =
      passInitial ||
      item.source === 'SaludAppble Verified' ||
      String(item.id || '').startsWith('verified_');

    navigation.navigate('ProductDetails', {
      barcode,
      initialProduct: isVerifiedItem ? item : undefined,
    });
  };

  const effectiveWidth = Math.min(width, contentMaxWidth);
  const gridCardMaxWidth =
    numColumns > 1
      ? Math.floor((effectiveWidth - horizontalPadding * 2 - 12 * (numColumns - 1)) / numColumns)
      : undefined;

  const renderVerifiedCard = ({ item }) => (
    <PressableScale
      style={[styles.verifiedCard, isCompact && styles.verifiedCardCompact]}
      onPress={() => openProduct(item, true)}
      scaleTo={0.97}
    >
      <View style={styles.verifiedCardTop}>
        <ProductArtwork
          product={item}
          uri={item?.image_url}
          category={item?.category}
          name={item?.name}
          size={64}
          borderRadius={radii.md}
        />
        <View style={styles.verifiedBadgesColumn}>
          <View style={styles.verifiedPill}>
            <Feather name="shield" size={11} color={colors.primaryDark} />
            <Text style={styles.verifiedPillText}>Verificado</Text>
          </View>
          {item.score != null && (
            <View style={styles.scoreMiniBadge}>
              <Feather name="star" size={10} color={colors.premium.accent} />
              <Text style={styles.scoreMiniText}>{item.score}/5</Text>
            </View>
          )}
        </View>
      </View>

      <Text style={styles.verifiedBrand} numberOfLines={1}>
        {item.brand || 'Marca verificada'}
      </Text>
      <Text style={styles.verifiedName} numberOfLines={2}>
        {item.name}
      </Text>

      {Array.isArray(item.tags) && item.tags.length > 0 && (
        <View style={styles.tagsRow}>
          {item.tags.slice(0, 2).map((tag) => (
            <View key={tag} style={styles.tagChip}>
              <Text style={styles.tagChipText} numberOfLines={1}>
                {tag}
              </Text>
            </View>
          ))}
        </View>
      )}
    </PressableScale>
  );

  const renderResultItem = ({ item }) => {
    const catMeta = getCategoryMeta(item.category);
    const grade = item.nutriScore ? String(item.nutriScore).toLowerCase() : null;
    const gradeStyle = grade && NUTRISCORE_COLORS[grade] ? NUTRISCORE_COLORS[grade] : null;
    const isVerified =
      item.source === 'SaludAppble Verified' ||
      String(item.id || '').startsWith('verified_');
    const itemBarcode = String(item.barcode || item.id || '').trim();
    const inList =
      typeof isInShoppingList === 'function' && itemBarcode
        ? Boolean(isInShoppingList(itemBarcode))
        : false;

    return (
      <PressableScale
        style={[
          styles.resultCard,
          numColumns > 1 && { flex: 1, maxWidth: gridCardMaxWidth },
        ]}
        onPress={() => openProduct(item, isVerified || /^\d{6,14}$/.test(query.trim()))}
        scaleTo={0.98}
      >
        <ProductArtwork
          product={item}
          uri={item?.image_url}
          category={item?.category}
          name={item?.name}
          size={58}
          borderRadius={radii.md}
        />

        <View style={styles.resultContent}>
          <Text style={styles.resultName} numberOfLines={2}>
            {item.name || 'Producto sin nombre'}
          </Text>
          <Text style={styles.resultBrand} numberOfLines={1}>
            {item.brand || 'Marca desconocida'}
            {item.quantity ? ` · ${item.quantity}` : ''}
          </Text>

          <View style={styles.resultMetaRow}>
            <View style={styles.categoryBadge}>
              <Feather name={catMeta.icon} size={11} color={colors.text.secondary} />
              <Text style={styles.categoryBadgeText}>{catMeta.label}</Text>
            </View>

            {gradeStyle && (
              <View style={styles.nutriPill}>
                <View style={[styles.nutriDot, { backgroundColor: gradeStyle.bg }]} />
                <Text style={styles.nutriPillText}>
                  Ref. europea {grade.toUpperCase()}
                </Text>
              </View>
            )}

            {isVerified && (
              <View style={styles.verifiedInlineBadge}>
                <Feather name="shield" size={10} color={colors.primaryDark} />
                <Text style={styles.verifiedInlineText}>Verificado</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.resultRightActions}>
          <PressableScale
            style={[styles.quickListPill, inList && styles.quickListPillAdded]}
            onPress={(e) => handleQuickAddToList(e, item)}
            scaleTo={0.92}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={
              inList ? 'En tu lista de súper' : 'Agregar a lista de súper'
            }
          >
            <Feather
              name="shopping-cart"
              size={12}
              color={inList ? colors.primaryDark : colors.text.secondary}
            />
            <Feather
              name={inList ? 'check' : 'plus'}
              size={12}
              color={inList ? colors.primaryDark : colors.primary}
            />
          </PressableScale>
          <Feather name="chevron-right" size={18} color={colors.text.light} />
        </View>
      </PressableScale>
    );
  };

  const renderSkeletonLoading = () => (
    <ScrollView
      contentContainerStyle={[
        styles.skeletonList,
        containerStyle,
        { paddingHorizontal: horizontalPadding },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={numColumns > 1 ? styles.skeletonGrid : styles.skeletonColumn}>
        {SKELETON_ROWS.map((idx) => (
          <View
            key={idx}
            style={[
              styles.skeletonCard,
              numColumns > 1 && { width: gridCardMaxWidth },
            ]}
          >
            <SkeletonBox width={58} height={58} borderRadius={radii.md} />
            <View style={styles.skeletonBody}>
              <SkeletonBox width="78%" height={15} borderRadius={6} />
              <SkeletonBox width="48%" height={12} borderRadius={6} style={styles.skeletonLineGap} />
              <View style={styles.skeletonPillsRow}>
                <SkeletonBox width={64} height={18} borderRadius={radii.full} />
                <SkeletonBox width={50} height={18} borderRadius={radii.full} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderIdleDiscovery = () => {
    const insightAccent = dailyInsight ? getInsightAccent(dailyInsight.safety) : null;

    return (
      <ScrollView
        contentContainerStyle={[
          styles.discoveryContent,
          containerStyle,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Compact single-row Scan CTA bar */}
        <PressableScale
          style={[styles.scanCtaBar, { marginHorizontal: horizontalPadding }]}
          onPress={() => navigation.navigate('Escanear')}
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel="Escanear código de barras"
        >
          <View style={styles.scanCtaLeft}>
            <View style={styles.scanCtaIconWrap}>
              <Feather name="camera" size={18} color={colors.premium.dark} />
            </View>
            <Text style={styles.scanCtaTitle}>Escanear código</Text>
          </View>
          <View style={styles.scanCtaChevron}>
            <Feather name="chevron-right" size={18} color={colors.premium.textLight} />
          </View>
        </PressableScale>

        {/* Compact Status (Puntaje del hogar + Racha) & Comparar Strip */}
        <View style={[styles.statusVersusRow, { marginHorizontal: horizontalPadding }]}>
          <PressableScale
            style={styles.houseStatusPill}
            onPress={() =>
              navigation.navigate('Historial', {
                initialSection: hasPantryItems ? 'pantry' : 'progress',
              })
            }
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`Puntaje del hogar: ${statusPillLabel}`}
          >
            <View style={[styles.houseStatusIconWrap, { backgroundColor: houseTone.iconBg }]}>
              <Feather name="home" size={13} color={houseTone.iconColor} />
            </View>
            <Text
              style={[styles.houseStatusText, isCompact && styles.houseStatusTextCompact]}
              numberOfLines={1}
            >
              {statusPillLabel}
            </Text>
            <Feather name="chevron-right" size={14} color={colors.text.light} />
          </PressableScale>

          <PressableScale
            style={[styles.versusPill, isCompact && styles.versusPillCompact]}
            onPress={() => navigation.navigate('Compare')}
            scaleTo={0.96}
            accessibilityRole="button"
            accessibilityLabel="Comparar productos"
          >
            <View style={styles.vsBadge}>
              <Feather name="columns" size={13} color={colors.primaryDark} />
            </View>
            <Text style={[styles.versusPillText, isCompact && styles.versusPillTextCompact]}>
              Comparar
            </Text>
          </PressableScale>
        </View>

        {/* Single 15-Second Daily Insight Card */}
        {dailyInsight && dailyInsight.ingredientName && insightAccent && (
          <PressableScale
            style={[styles.insightCard, { marginHorizontal: horizontalPadding }]}
            onPress={() =>
              navigation.navigate('IngredientDetails', {
                ingredientName: dailyInsight.ingredientName,
                category: dailyInsight.category || 'general',
              })
            }
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={`${dailyInsight.badgeLabel || 'Dato diario'}: ${dailyInsight.headline}`}
          >
            <View style={[styles.insightAccentBar, { backgroundColor: insightAccent.bar }]} />
            <View style={styles.insightBody}>
              <View style={styles.insightTextCol}>
                <View style={styles.insightMetaRow}>
                  <View
                    style={[
                      styles.insightBadge,
                      { backgroundColor: insightAccent.badgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.insightBadgeText,
                        { color: insightAccent.badgeText },
                      ]}
                      numberOfLines={1}
                    >
                      {dailyInsight.badgeLabel || 'Dato del día'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.insightHeadline} numberOfLines={1}>
                  {dailyInsight.headline}
                </Text>
                <Text style={styles.insightSummary} numberOfLines={1}>
                  {dailyInsight.summary}
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={colors.text.light} />
            </View>
          </PressableScale>
        )}

        {/* Recent searches */}
        {recentSearches.length > 0 && (
          <View style={styles.sectionBlock}>
            <View style={[styles.sectionHeaderRow, { paddingHorizontal: horizontalPadding }]}>
              <Text style={styles.sectionTitle}>Recientes</Text>
              <PressableScale
                onPress={handleClearRecents}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                scaleTo={0.94}
              >
                <Text style={styles.clearLink}>Limpiar</Text>
              </PressableScale>
            </View>
            <View style={[styles.recentsWrap, { paddingHorizontal: horizontalPadding }]}>
              {recentSearches.slice(0, 8).map((term) => (
                <PressableScale
                  key={term}
                  style={styles.recentChip}
                  onPress={() => {
                    setQuery(term);
                    executeSearch(term, selectedCategory, {
                      dismissKeyboard: true,
                      saveRecent: true,
                    });
                  }}
                  scaleTo={0.95}
                >
                  <Feather name="clock" size={12} color={colors.text.light} />
                  <Text style={styles.recentChipText} numberOfLines={1}>
                    {term}
                  </Text>
                </PressableScale>
              ))}
            </View>
          </View>
        )}

        {/* Verified Carousel */}
        {verifiedProducts.length > 0 && (
          <View style={styles.sectionBlock}>
            <View style={[styles.verifiedTitleRow, { paddingHorizontal: horizontalPadding }]}>
              <View style={styles.verifiedHeaderIcon}>
                <Feather name="shield" size={14} color={colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>Verificados</Text>
            </View>

            <FlatList
              horizontal
              data={verifiedProducts}
              renderItem={renderVerifiedCard}
              keyExtractor={(item) => item.id || item.barcode}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.carouselList,
                { paddingHorizontal: horizontalPadding },
              ]}
            />
          </View>
        )}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Clean Single-Row Brand Header + Search + Category Pills */}
      <View style={styles.headerOuter}>
        <View
          style={[
            styles.headerInner,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.brandRow}>
              <View style={styles.brandLogoBadge}>
                <Feather name="shield" size={16} color={colors.white} />
              </View>
              <Text
                style={[styles.brandTitle, isCompact && styles.brandTitleCompact]}
                numberOfLines={1}
              >
                SaludAppble
              </Text>
              {isPremium && (
                <View style={styles.proTag}>
                  <Text style={styles.proTagText}>PRO</Text>
                </View>
              )}
            </View>

            <View style={styles.headerActions}>
              <PressableScale
                style={[
                  styles.profilePill,
                  isCompact && styles.profilePillCompact,
                  activeProfileCount > 0 && styles.profilePillActive,
                ]}
                onPress={() => navigation.navigate('Settings')}
                scaleTo={0.95}
                accessibilityRole="button"
                accessibilityLabel="Perfil de Salud"
              >
                <Feather
                  name="sliders"
                  size={13}
                  color={activeProfileCount > 0 ? colors.primaryDark : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.profilePillText,
                    isCompact && styles.profilePillTextCompact,
                    activeProfileCount > 0 && styles.profilePillTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {profilePillText}
                </Text>
              </PressableScale>

              <PressableScale
                style={styles.settingsButton}
                onPress={() => navigation.navigate('Settings')}
                scaleTo={0.93}
                accessibilityRole="button"
                accessibilityLabel="Abrir Ajustes"
              >
                <Feather name="settings" size={18} color={colors.text.primary} />
              </PressableScale>
            </View>
          </View>

          {/* Search Input Bar */}
          <View style={styles.searchBarRow}>
            <View style={styles.searchInputContainer}>
              <Feather
                name="search"
                size={17}
                color={colors.text.light}
                style={styles.searchIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Producto, marca o código..."
                placeholderTextColor={colors.text.light}
                value={query}
                onChangeText={(text) => {
                  setQuery(text);
                  if (!text.trim()) {
                    handleClearSearch();
                  }
                }}
                onSubmitEditing={() =>
                  executeSearch(query, selectedCategory, {
                    dismissKeyboard: true,
                    saveRecent: true,
                  })
                }
                returnKeyType="search"
                autoCorrect={false}
              />
              {query.length > 0 && (
                <PressableScale
                  onPress={handleClearSearch}
                  style={styles.clearBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  scaleTo={0.9}
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <Feather name="x" size={14} color={colors.text.secondary} />
                </PressableScale>
              )}
            </View>

            <PressableScale
              style={[
                styles.searchTriggerBtn,
                !query.trim() && styles.searchTriggerBtnMuted,
              ]}
              onPress={() =>
                executeSearch(query, selectedCategory, {
                  dismissKeyboard: true,
                  saveRecent: true,
                })
              }
              disabled={!query.trim() || loading}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Buscar"
            >
              <Feather name="arrow-right" size={18} color={colors.white} />
            </PressableScale>
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {CATEGORY_FILTERS.map((cat) => {
              const isSelected = selectedCategory === cat.key;
              return (
                <PressableScale
                  key={cat.key}
                  style={[styles.filterChip, isSelected && styles.filterChipActive]}
                  onPress={() => handleCategoryPress(cat.key)}
                  scaleTo={0.95}
                >
                  <Feather
                    name={cat.icon}
                    size={13}
                    color={isSelected ? colors.white : colors.text.secondary}
                  />
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Main Content */}
      {loading ? (
        renderSkeletonLoading()
      ) : !hasSearched ? (
        renderIdleDiscovery()
      ) : results.length > 0 ? (
        <FlatList
          key={`results-grid-${numColumns}`}
          data={results}
          extraData={resultsListExtraData}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
          renderItem={renderResultItem}
          keyExtractor={(item, index) => `${item.id || item.barcode || 'item'}-${index}`}
          contentContainerStyle={[
            styles.resultsList,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.resultsHeaderRow}>
              <Text style={styles.resultsCount}>
                {results.length} resultado{results.length === 1 ? '' : 's'}
              </Text>
              <PressableScale onPress={handleClearSearch} scaleTo={0.95}>
                <Text style={styles.clearLink}>Limpiar</Text>
              </PressableScale>
            </View>
          }
        />
      ) : (
        <View style={[styles.stateContainer, containerStyle, isTablet && styles.stateContainerWide]}>
          <View style={styles.stateIconCircle}>
            <Feather
              name={isNetworkError ? 'wifi-off' : 'search'}
              size={26}
              color={isNetworkError ? colors.status.warning : colors.primary}
            />
          </View>
          <Text style={styles.stateMessage} numberOfLines={2}>
            {error || 'Sin coincidencias para esta búsqueda.'}
          </Text>

          <View style={styles.stateActions}>
            <PressableScale
              style={styles.retryButton}
              onPress={() =>
                executeSearch(query, selectedCategory, {
                  dismissKeyboard: true,
                  saveRecent: false,
                })
              }
              scaleTo={0.96}
            >
              <Feather name="refresh-cw" size={15} color={colors.white} />
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </PressableScale>

            <PressableScale
              style={styles.scanHintButton}
              onPress={() => navigation.navigate('Escanear')}
              scaleTo={0.96}
            >
              <Feather name="camera" size={15} color={colors.primaryDark} />
              <Text style={styles.scanHintButtonText}>Escanear</Text>
            </PressableScale>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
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
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  brandLogoBadge: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    ...typography.h2,
    color: colors.text.primary,
    fontWeight: '800',
    fontSize: 21,
    letterSpacing: -0.4,
  },
  brandTitleCompact: {
    fontSize: 18,
  },
  proTag: {
    backgroundColor: colors.premium.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  proTagText: {
    ...typography.micro,
    color: '#92400E',
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    paddingHorizontal: 11,
    height: 36,
    gap: 5,
  },
  profilePillCompact: {
    paddingHorizontal: 9,
    height: 34,
  },
  profilePillActive: {
    backgroundColor: colors.primarySoft,
  },
  profilePillText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 12,
  },
  profilePillTextCompact: {
    fontSize: 11,
  },
  profilePillTextActive: {
    color: colors.primaryDark,
  },
  settingsButton: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm + 2,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.text.primary,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTriggerBtn: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  searchTriggerBtnMuted: {
    backgroundColor: colors.text.light,
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 13,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  discoveryContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  scanCtaBar: {
    backgroundColor: colors.premium.dark,
    borderRadius: radii.lg,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
    ...shadows.sm,
  },
  scanCtaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scanCtaIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanCtaTitle: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  scanCtaChevron: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Compact Status & Versus Strip
  statusVersusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  houseStatusPill: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
    ...shadows.sm,
  },
  houseStatusIconWrap: {
    width: 24,
    height: 24,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  houseStatusText: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 13,
    flex: 1,
  },
  houseStatusTextCompact: {
    fontSize: 12,
  },
  versusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 6,
    ...shadows.sm,
  },
  versusPillCompact: {
    paddingHorizontal: 9,
    gap: 5,
  },
  vsBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  versusPillText: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  versusPillTextCompact: {
    fontSize: 12,
  },
  // 15-Second Daily Insight Card
  insightCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  insightAccentBar: {
    width: 4,
  },
  insightBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingLeft: 12,
    paddingRight: 10,
    gap: 8,
  },
  insightTextCol: {
    flex: 1,
    minWidth: 0,
  },
  insightMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  insightBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  insightBadgeText: {
    ...typography.micro,
    fontWeight: '700',
    fontSize: 10,
    letterSpacing: 0.2,
  },
  insightHeadline: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 1,
  },
  insightSummary: {
    ...typography.caption,
    color: colors.text.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  sectionBlock: {
    marginBottom: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
  },
  verifiedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  verifiedHeaderIcon: {
    width: 26,
    height: 26,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  clearLink: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  recentsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
    maxWidth: 184,
  },
  recentChipText: {
    ...typography.caption,
    color: colors.text.primary,
    fontSize: 13,
  },
  carouselList: {
    gap: 12,
  },
  verifiedCard: {
    width: 196,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md - 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  verifiedCardCompact: {
    width: 178,
  },
  verifiedCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm + 2,
  },
  verifiedBadgesColumn: {
    alignItems: 'flex-end',
    gap: 5,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  verifiedPillText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 10,
  },
  scoreMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.premium.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  scoreMiniText: {
    ...typography.micro,
    color: '#92400E',
    fontWeight: '700',
    fontSize: 10,
  },
  verifiedBrand: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  verifiedName: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 19,
    minHeight: 38,
    marginBottom: spacing.sm,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  tagChip: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  tagChipText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontSize: 10,
    fontWeight: '600',
  },
  // Skeleton loading state
  skeletonList: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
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
  skeletonLineGap: {
    marginTop: 7,
  },
  skeletonPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 9,
  },
  // Results list
  resultsList: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  gridRow: {
    gap: 12,
  },
  resultsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
  },
  resultsCount: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  resultCard: {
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
  resultContent: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  resultName: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 2,
  },
  resultBrand: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  resultMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  resultRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickListPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.full,
    paddingHorizontal: 9,
    height: 30,
  },
  quickListPillAdded: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  categoryBadgeText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 11,
  },
  nutriPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  nutriDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nutriPillText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 10,
  },
  verifiedInlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  verifiedInlineText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 10,
  },
  // Empty / Error State
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  stateContainerWide: {
    paddingHorizontal: spacing.xl * 2,
  },
  stateIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  stateMessage: {
    ...typography.bodyBold,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  stateActions: {
    flexDirection: 'row',
    gap: 10,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  retryButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  scanHintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: radii.md,
  },
  scanHintButtonText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 14,
  },
});

export default SearchScreen;
