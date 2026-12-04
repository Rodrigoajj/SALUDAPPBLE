import React, { useState, useCallback, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  Alert,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import ProductService from '../services/ProductService';

const getCategoryMeta = (category) => {
  const key = String(category || '').toLowerCase();
  const map = {
    alimento: { icon: 'package', label: 'Alimento' },
    bebida: { icon: 'coffee', label: 'Bebida' },
    beverage: { icon: 'coffee', label: 'Bebida' },
    soda: { icon: 'droplet', label: 'Bebida' },
    juice: { icon: 'sun', label: 'Jugo' },
    alcohol: { icon: 'droplet', label: 'Bebida' },
    yogurt: { icon: 'package', label: 'Lácteo' },
    cheese: { icon: 'package', label: 'Lácteo' },
    snack: { icon: 'package', label: 'Snack' },
    sweet: { icon: 'package', label: 'Snack' },
    cosmetico: { icon: 'smile', label: 'Cosmético' },
    higiene: { icon: 'droplet', label: 'Higiene' },
    shampoo: { icon: 'droplet', label: 'Higiene' },
    cream: { icon: 'sun', label: 'Cuidado facial' },
    soap: { icon: 'shield', label: 'Higiene' },
    makeup: { icon: 'smile', label: 'Cosmético' },
    suplemento: { icon: 'zap', label: 'Suplemento' },
    protein: { icon: 'zap', label: 'Suplemento' },
    creatine: { icon: 'zap', label: 'Suplemento' },
    vitamin: { icon: 'activity', label: 'Vitamina' },
    supplement: { icon: 'activity', label: 'Suplemento' },
    medicamento: { icon: 'thermometer', label: 'Medicamento' },
    medicine: { icon: 'thermometer', label: 'Medicamento' },
  };
  return map[key] || { icon: 'box', label: 'Producto' };
};

const getTimeAgo = (dateString) => {
  if (!dateString) return 'Reciente';
  const past = new Date(dateString);
  if (Number.isNaN(past.getTime())) return 'Reciente';

  const now = new Date();
  const diffInSeconds = Math.max(0, Math.floor((now - past) / 1000));

  if (diffInSeconds < 60) return 'Hace instantes';
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `Hace ${diffInMinutes} min`;
  }
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `Hace ${diffInHours} h`;
  }
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `Hace ${diffInDays} día${diffInDays > 1 ? 's' : ''}`;
  }

  return past.toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'short',
  });
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'good':
      return {
        label: 'Recomendado',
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
        label: 'Precaución',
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

const HistoryThumb = ({ uri, category }) => {
  const [failed, setFailed] = useState(false);
  const catMeta = getCategoryMeta(category);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={styles.image}
        resizeMode="contain"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View style={styles.imagePlaceholder}>
      <Feather name={catMeta.icon} size={22} color={colors.primary} />
    </View>
  );
};

const HistoryScreen = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState('recent');
  const [history, setHistory] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const [historyData, favoritesData] = await Promise.all([
        ProductService.getHistory(),
        ProductService.getFavorites(),
      ]);
      setHistory(Array.isArray(historyData) ? historyData : []);
      setFavorites(Array.isArray(favoritesData) ? favoritesData : []);
    } catch (error) {
      console.warn('[HistoryScreen] Error loading history/favorites:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData])
  );

  const executeClearHistory = useCallback(async () => {
    try {
      await ProductService.clearHistory();
      setHistory([]);
    } catch (error) {
      console.warn('[HistoryScreen] Error clearing history:', error);
    }
  }, []);

  const handleClearHistory = useCallback(() => {
    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm('¿Estás seguro de que quieres borrar todo tu historial de escaneos?')
      ) {
        executeClearHistory();
      }
      return;
    }

    Alert.alert(
      'Borrar historial',
      '¿Estás seguro de que quieres borrar todos los productos recientes?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar todo',
          style: 'destructive',
          onPress: executeClearHistory,
        },
      ]
    );
  }, [executeClearHistory]);

  useLayoutEffect(() => {
    const canClear = activeTab === 'recent' && history.length > 0;
    navigation.setOptions({
      headerRight: () =>
        canClear ? (
          <TouchableOpacity
            onPress={handleClearHistory}
            style={styles.headerClearBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Borrar todo el historial"
          >
            <Feather name="trash-2" size={19} color={colors.status.error} />
          </TouchableOpacity>
        ) : null,
    });
  }, [navigation, activeTab, history.length, handleClearHistory]);

  const handleRemoveItem = async (item) => {
    const barcode = item.barcode || item.id;
    try {
      if (activeTab === 'recent') {
        await ProductService.removeFromHistory(barcode);
        setHistory((prev) => prev.filter((p) => (p.barcode || p.id) !== barcode));
      } else {
        await ProductService.toggleFavorite(item);
        setFavorites((prev) => prev.filter((p) => (p.barcode || p.id) !== barcode));
      }
    } catch (error) {
      console.warn('[HistoryScreen] Error removing item:', error);
    }
  };

  const currentItems = activeTab === 'recent' ? history : favorites;

  const renderItem = ({ item }) => {
    const statusValue = item.status || item.healthAssessment?.status;
    const badge = getStatusBadge(statusValue);
    const catMeta = getCategoryMeta(item.category);
    const timeAgo = getTimeAgo(item.timestamp || item.savedAt);
    const barcode = item.barcode || item.id;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('ProductDetails', { barcode })}
        activeOpacity={0.82}
      >
        <HistoryThumb uri={item.image_url} category={item.category} />

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name || 'Producto sin nombre'}
          </Text>
          <Text style={styles.brand} numberOfLines={1}>
            {item.brand || 'Marca desconocida'}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.categoryChip}>
              <Feather name={catMeta.icon} size={10} color={colors.text.secondary} />
              <Text style={styles.categoryChipText}>{catMeta.label}</Text>
            </View>
            <Text style={styles.date}>{timeAgo}</Text>
          </View>

          <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
            <Feather name={badge.icon} size={12} color={badge.color} />
            <Text style={[styles.statusPillText, { color: badge.color }]}>
              {badge.label}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleRemoveItem(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={
            activeTab === 'recent' ? 'Eliminar del historial' : 'Quitar de favoritos'
          }
        >
          <Feather
            name={activeTab === 'recent' ? 'trash-2' : 'x'}
            size={17}
            color={colors.text.light}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => {
    const isRecents = activeTab === 'recent';
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Feather
            name={isRecents ? 'clock' : 'heart'}
            size={30}
            color={colors.primary}
          />
        </View>
        <Text style={styles.emptyTitle}>
          {isRecents ? 'Sin escaneos recientes' : 'Sin productos favoritos'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {isRecents
            ? 'Escanea un código de barras o busca un producto para consultar tu historial aquí.'
            : 'Toca el corazón en la ficha de cualquier producto para guardarlo en tus favoritos.'}
        </Text>

        <View style={styles.emptyActions}>
          <TouchableOpacity
            style={styles.primaryCta}
            onPress={() => navigation.navigate('Escanear')}
            activeOpacity={0.85}
          >
            <Feather name="camera" size={16} color={colors.white} />
            <Text style={styles.primaryCtaText}>Escanear producto</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryCta}
            onPress={() => navigation.navigate('Buscar')}
            activeOpacity={0.8}
          >
            <Feather name="search" size={16} color={colors.primaryDark} />
            <Text style={styles.secondaryCtaText}>Buscar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Segmented Toggle */}
      <View style={styles.segmentedWrapper}>
        <View style={styles.segmentedBar}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'recent' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('recent')}
            activeOpacity={0.8}
          >
            <Feather
              name="clock"
              size={15}
              color={activeTab === 'recent' ? colors.primaryDark : colors.text.secondary}
            />
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'recent' && styles.segmentLabelActive,
              ]}
            >
              Recientes{history.length > 0 ? ` (${history.length})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentBtn,
              activeTab === 'favorites' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveTab('favorites')}
            activeOpacity={0.8}
          >
            <Feather
              name="heart"
              size={15}
              color={activeTab === 'favorites' ? colors.primaryDark : colors.text.secondary}
            />
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'favorites' && styles.segmentLabelActive,
              ]}
            >
              Favoritos{favorites.length > 0 ? ` (${favorites.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Cargando productos...</Text>
        </View>
      ) : (
        <FlatList
          data={currentItems}
          keyExtractor={(item, index) => `${activeTab}-${item.barcode || item.id}-${index}`}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            currentItems.length === 0 && styles.listEmptyGrow,
          ]}
          ListEmptyComponent={renderEmptyState}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerClearBtn: {
    marginRight: spacing.md,
    padding: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.status.errorBg,
  },
  segmentedWrapper: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: radii.sm,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  segmentLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 14,
  },
  segmentLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.sm + 4,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  listEmptyGrow: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.sm + 4,
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  image: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
  },
  imagePlaceholder: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginLeft: spacing.sm + 4,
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
    marginBottom: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  categoryChipText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
    fontSize: 10,
  },
  date: {
    ...typography.micro,
    color: colors.text.light,
    fontSize: 11,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  statusPillText: {
    ...typography.micro,
    fontWeight: '700',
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
  emptyContainer: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  secondaryCtaText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 14,
  },
});

export default HistoryScreen;
