import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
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

const ProductThumbnail = ({ uri, category, size = 56, borderRadius = radii.md }) => {
  const [failed, setFailed] = useState(false);
  const meta = getCategoryMeta(category);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={[
          styles.thumbImage,
          { width: size, height: size, borderRadius },
        ]}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.thumbPlaceholder,
        { width: size, height: size, borderRadius },
      ]}
    >
      <Feather name={meta.icon} size={Math.round(size * 0.42)} color={colors.primary} />
    </View>
  );
};

const SearchScreen = ({ navigation }) => {
  const { userProfile, isPremium } = useApp();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);
  const requestIdRef = useRef(0);

  const loadRecentSearches = useCallback(async () => {
    try {
      const list = await ProductService.getRecentSearches();
      setRecentSearches(Array.isArray(list) ? list : []);
    } catch (e) {
      setRecentSearches([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadRecentSearches();
    }, [loadRecentSearches])
  );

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

  const activeProfileLabels = useMemo(() => {
    if (!userProfile) return [];
    return PROFILE_OPTIONS.filter((opt) => Boolean(userProfile[opt.key])).map(
      (opt) => opt.label
    );
  }, [userProfile]);

  const profilePillText = useMemo(() => {
    if (activeProfileLabels.length === 0) {
      return 'Configurar Perfil de Salud';
    }
    if (activeProfileLabels.length <= 2) {
      return `Perfil: ${activeProfileLabels.join(' · ')}`;
    }
    return `Perfil: ${activeProfileLabels[0]}, ${activeProfileLabels[1]} +${activeProfileLabels.length - 2}`;
  }, [activeProfileLabels]);

  const executeSearch = useCallback(
    async (rawTerm, categoryOverride) => {
      const trimmed = (rawTerm ?? query).trim();
      const activeCategory = categoryOverride ?? selectedCategory;
      if (!trimmed) return;

      Keyboard.dismiss();
      const currentRequestId = ++requestIdRef.current;
      setLoading(true);
      setHasSearched(true);
      setError(null);
      setIsNetworkError(false);

      try {
        await ProductService.addRecentSearch(trimmed);
        loadRecentSearches();

        const isBarcode = /^\d{6,14}$/.test(trimmed);
        if (isBarcode) {
          const product = await ProductService.getProductByBarcode(trimmed, userProfile);
          if (currentRequestId !== requestIdRef.current) return;
          if (product) {
            setResults([product]);
          } else {
            setResults([]);
            setError(`No encontramos un producto con el código ${trimmed}.`);
          }
        } else {
          const products = await ProductService.searchByName(trimmed, activeCategory);
          if (currentRequestId !== requestIdRef.current) return;
          if (Array.isArray(products) && products.length > 0) {
            setResults(products);
          } else {
            setResults([]);
            setError(`No encontramos resultados para "${trimmed}".`);
          }
        }
      } catch (err) {
        if (currentRequestId !== requestIdRef.current) return;
        const networkFail = err?.code === 'NETWORK_ERROR' || err?.isNetworkError;
        setIsNetworkError(Boolean(networkFail));
        setResults([]);
        setError(
          networkFail
            ? 'Sin conexión o respuesta lenta de las fuentes públicas. Revisa tu internet e intenta nuevamente.'
            : 'No pudimos completar la búsqueda en este momento.'
        );
      } finally {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [query, selectedCategory, userProfile, loadRecentSearches]
  );

  const handleClearSearch = () => {
    requestIdRef.current += 1;
    setQuery('');
    setResults([]);
    setError(null);
    setIsNetworkError(false);
    setHasSearched(false);
    setLoading(false);
  };

  const handleCategoryPress = (catKey) => {
    setSelectedCategory(catKey);
    if (hasSearched && query.trim()) {
      executeSearch(query, catKey);
    }
  };

  const handleClearRecents = async () => {
    try {
      await ProductService.clearRecentSearches();
      setRecentSearches([]);
    } catch (e) {
      // Ignore storage error cleanly
    }
  };

  const openProduct = (item, passInitial = false) => {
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

  const renderVerifiedCard = ({ item }) => (
    <TouchableOpacity
      style={styles.verifiedCard}
      onPress={() => openProduct(item, true)}
      activeOpacity={0.82}
    >
      <View style={styles.verifiedCardTop}>
        <View style={styles.verifiedImageBox}>
          <ProductThumbnail
            uri={item.image_url}
            category={item.category}
            size={64}
            borderRadius={radii.md}
          />
        </View>
        <View style={styles.verifiedBadgesColumn}>
          <View style={styles.verifiedPill}>
            <Feather name="shield" size={11} color={colors.primaryDark} />
            <Text style={styles.verifiedPillText}>Verified</Text>
          </View>
          {item.score != null && (
            <View style={styles.scoreMiniBadge}>
              <Feather name="star" size={11} color={colors.premium.accent} />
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
    </TouchableOpacity>
  );

  const renderResultItem = ({ item }) => {
    const catMeta = getCategoryMeta(item.category);
    const grade = item.nutriScore ? String(item.nutriScore).toLowerCase() : null;
    const gradeStyle = grade && NUTRISCORE_COLORS[grade] ? NUTRISCORE_COLORS[grade] : null;
    const isVerified =
      item.source === 'SaludAppble Verified' ||
      String(item.id || '').startsWith('verified_');

    return (
      <TouchableOpacity
        style={styles.resultCard}
        onPress={() => openProduct(item, isVerified || /^\d{6,14}$/.test(query.trim()))}
        activeOpacity={0.8}
      >
        <ProductThumbnail
          uri={item.image_url}
          category={item.category}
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
              <View style={[styles.nutriPill, { backgroundColor: gradeStyle.bg }]}>
                <Text style={[styles.nutriPillText, { color: gradeStyle.text }]}>
                  Nutri-Score {grade.toUpperCase()}
                </Text>
              </View>
            )}

            {isVerified && (
              <View style={styles.verifiedInlineBadge}>
                <Feather name="shield" size={11} color={colors.primaryDark} />
                <Text style={styles.verifiedInlineText}>Verified</Text>
              </View>
            )}
          </View>
        </View>

        <Feather name="chevron-right" size={18} color={colors.text.light} />
      </TouchableOpacity>
    );
  };

  const renderIdleDiscovery = () => (
    <ScrollView
      contentContainerStyle={styles.discoveryContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Hero quick-action card */}
      <TouchableOpacity
        style={styles.heroCard}
        onPress={() => navigation.navigate('Escanear')}
        activeOpacity={0.88}
      >
        <View style={styles.heroCardText}>
          <View style={styles.heroBadgeRow}>
            <Feather name="camera" size={13} color={colors.premium.textLight} />
            <Text style={styles.heroBadgeLabel}>ESCÁNER INSTANTÁNEO</Text>
          </View>
          <Text style={styles.heroCardTitle}>Escanear Código de Barras</Text>
          <Text style={styles.heroCardSubtitle}>
            Apunta la cámara al envase para ver ingredientes, sellos MINSAL y alertas de tu perfil.
          </Text>
        </View>
        <View style={styles.heroCtaCircle}>
          <Feather name="arrow-right" size={22} color={colors.premium.dark} />
        </View>
      </TouchableOpacity>

      {/* Recent searches */}
      {recentSearches.length > 0 && (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Búsquedas recientes</Text>
            <TouchableOpacity onPress={handleClearRecents} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clearLink}>Limpiar</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.recentsWrap}>
            {recentSearches.slice(0, 8).map((term) => (
              <TouchableOpacity
                key={term}
                style={styles.recentChip}
                onPress={() => {
                  setQuery(term);
                  executeSearch(term, selectedCategory);
                }}
                activeOpacity={0.75}
              >
                <Feather name="clock" size={13} color={colors.text.light} />
                <Text style={styles.recentChipText} numberOfLines={1}>
                  {term}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* SaludAppble Verified carousel */}
      <View style={styles.sectionBlock}>
        <View style={styles.verifiedSectionHeader}>
          <View style={styles.verifiedTitleRow}>
            <View style={styles.verifiedHeaderIcon}>
              <Feather name="shield" size={15} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>Recomendados SaludAppble Verified</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Selección destacada por transparencia en ingredientes y formulación limpia.
          </Text>
        </View>

        <FlatList
          horizontal
          data={verifiedProducts}
          renderItem={renderVerifiedCard}
          keyExtractor={(item) => item.id || item.barcode}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselList}
        />
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Brand Header */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandBlock}>
            <View style={styles.brandRow}>
              <View style={styles.brandLogoBadge}>
                <Feather name="shield" size={17} color={colors.white} />
              </View>
              <Text style={styles.brandTitle}>SaludAppble</Text>
              {isPremium && (
                <View style={styles.proTag}>
                  <Text style={styles.proTagText}>PRO</Text>
                </View>
              )}
            </View>
            <Text style={styles.brandSubtitle}>
              Escanea y entiende lo que consumes
            </Text>
          </View>

          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => navigation.navigate('Settings')}
            activeOpacity={0.75}
            accessibilityLabel="Abrir Ajustes"
          >
            <Feather name="settings" size={20} color={colors.text.primary} />
          </TouchableOpacity>
        </View>

        {/* Active Health Profile Pill */}
        <TouchableOpacity
          style={[
            styles.profilePill,
            activeProfileLabels.length > 0 && styles.profilePillActive,
          ]}
          onPress={() => navigation.navigate('Settings')}
          activeOpacity={0.8}
        >
          <Feather
            name="sliders"
            size={14}
            color={activeProfileLabels.length > 0 ? colors.primaryDark : colors.text.secondary}
          />
          <Text
            style={[
              styles.profilePillText,
              activeProfileLabels.length > 0 && styles.profilePillTextActive,
            ]}
            numberOfLines={1}
          >
            {profilePillText}
          </Text>
          <Feather
            name="chevron-right"
            size={14}
            color={activeProfileLabels.length > 0 ? colors.primaryDark : colors.text.light}
          />
        </TouchableOpacity>

        {/* Search Input Bar */}
        <View style={styles.searchBarRow}>
          <View style={styles.searchInputContainer}>
            <Feather name="search" size={18} color={colors.text.light} style={styles.searchIcon} />
            <TextInput
              style={styles.input}
              placeholder="Buscar por nombre, marca o código de barras..."
              placeholderTextColor={colors.text.light}
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                if (!text.trim() && hasSearched) {
                  handleClearSearch();
                }
              }}
              onSubmitEditing={() => executeSearch(query, selectedCategory)}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={handleClearSearch}
                style={styles.clearBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Feather name="x" size={16} color={colors.text.secondary} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.searchTriggerBtn,
              !query.trim() && styles.searchTriggerBtnMuted,
            ]}
            onPress={() => executeSearch(query, selectedCategory)}
            disabled={!query.trim() || loading}
            activeOpacity={0.85}
            accessibilityLabel="Buscar"
          >
            <Feather name="arrow-right" size={19} color={colors.white} />
          </TouchableOpacity>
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
              <TouchableOpacity
                key={cat.key}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => handleCategoryPress(cat.key)}
                activeOpacity={0.78}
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
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Content */}
      {loading ? (
        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Buscando en bases públicas...</Text>
        </View>
      ) : !hasSearched ? (
        renderIdleDiscovery()
      ) : results.length > 0 ? (
        <FlatList
          data={results}
          renderItem={renderResultItem}
          keyExtractor={(item, index) => `${item.id || item.barcode || 'item'}-${index}`}
          contentContainerStyle={styles.resultsList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.resultsHeaderRow}>
              <Text style={styles.resultsCount}>
                {results.length} resultado{results.length === 1 ? '' : 's'}
              </Text>
              <TouchableOpacity onPress={handleClearSearch}>
                <Text style={styles.clearLink}>Volver al inicio</Text>
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <View style={styles.stateContainer}>
          <View style={styles.stateIconCircle}>
            <Feather
              name={isNetworkError ? 'wifi-off' : 'search'}
              size={28}
              color={isNetworkError ? colors.status.warning : colors.primary}
            />
          </View>
          <Text style={styles.stateTitle}>
            {isNetworkError ? 'Problema de conexión' : 'Sin coincidencias'}
          </Text>
          <Text style={styles.stateMessage}>
            {error || 'No encontramos productos para esa búsqueda.'}
          </Text>
          <Text style={styles.stateHint}>
            Consejo: escanear el código de barras suele entregar resultados más exactos.
          </Text>

          <View style={styles.stateActions}>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => executeSearch(query, selectedCategory)}
              activeOpacity={0.85}
            >
              <Feather name="refresh-cw" size={16} color={colors.white} />
              <Text style={styles.retryButtonText}>Reintentar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.scanHintButton}
              onPress={() => navigation.navigate('Escanear')}
              activeOpacity={0.8}
            >
              <Feather name="camera" size={16} color={colors.primaryDark} />
              <Text style={styles.scanHintButtonText}>Escanear código</Text>
            </TouchableOpacity>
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
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm + 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  brandBlock: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoBadge: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    ...typography.h2,
    color: colors.text.primary,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  proTag: {
    backgroundColor: colors.premium.accentSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  proTagText: {
    ...typography.micro,
    color: '#92400E',
    fontWeight: '800',
    fontSize: 10,
  },
  brandSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    marginBottom: spacing.sm + 2,
    maxWidth: '100%',
  },
  profilePillActive: {
    backgroundColor: colors.primarySoft,
  },
  profilePillText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 12,
    flexShrink: 1,
  },
  profilePillTextActive: {
    color: colors.primaryDark,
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
    paddingHorizontal: spacing.sm + 4,
    height: 48,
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
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchTriggerBtn: {
    width: 48,
    height: 48,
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
  heroCard: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.premium.dark,
    borderRadius: radii.xl,
    padding: spacing.lg - 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: 12,
    ...shadows.md,
  },
  heroCardText: {
    flex: 1,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  heroBadgeLabel: {
    ...typography.micro,
    color: colors.premium.textLight,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heroCardTitle: {
    ...typography.h3,
    color: colors.white,
    fontWeight: '800',
    marginBottom: 4,
  },
  heroCardSubtitle: {
    ...typography.caption,
    color: colors.premium.textLight,
    lineHeight: 19,
  },
  heroCtaCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBlock: {
    marginBottom: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  verifiedSectionHeader: {
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm + 4,
  },
  verifiedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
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
    fontSize: 17,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  clearLink: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  recentsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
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
    maxWidth: 190,
  },
  recentChipText: {
    ...typography.caption,
    color: colors.text.primary,
    fontSize: 13,
  },
  carouselList: {
    paddingHorizontal: spacing.md,
    gap: 12,
  },
  verifiedCard: {
    width: 204,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  verifiedCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm + 2,
  },
  verifiedImageBox: {
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  verifiedBadgesColumn: {
    alignItems: 'flex-end',
    gap: 6,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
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
    letterSpacing: 0.5,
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.sm,
  },
  tagChipText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontSize: 10,
    fontWeight: '600',
  },
  thumbImage: {
    backgroundColor: colors.surfaceAlt,
  },
  thumbPlaceholder: {
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsList: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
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
    padding: spacing.sm + 4,
    marginBottom: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  resultContent: {
    flex: 1,
    marginHorizontal: spacing.sm + 4,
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  nutriPillText: {
    ...typography.micro,
    fontWeight: '700',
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
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  stateIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  stateTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: 6,
    textAlign: 'center',
  },
  stateMessage: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xs + 2,
  },
  stateHint: {
    ...typography.caption,
    color: colors.text.light,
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
    paddingVertical: 12,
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
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  scanHintButtonText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 14,
  },
});

export default SearchScreen;
