import React, { useState, useCallback, useLayoutEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import ProductService from '../services/ProductService';
import ProductArtwork from '../components/ProductArtwork';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const SKELETON_ITEMS = [0, 1, 2, 3, 4];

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

const HistoryScreen = ({ navigation }) => {
  const { width, contentMaxWidth, horizontalPadding, numColumns, containerStyle } = useResponsive();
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
      if (__DEV__) {
        console.warn('[HistoryScreen] Error loading history/favorites:', error);
      }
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
      if (__DEV__) {
        console.warn('[HistoryScreen] Error clearing history:', error);
      }
    }
  }, []);

  const handleClearHistory = useCallback(() => {
    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm('¿Borrar todo el historial?')
      ) {
        executeClearHistory();
      }
      return;
    }

    Alert.alert(
      'Borrar historial',
      '¿Eliminar todos los productos recientes?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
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
          <PressableScale
            onPress={handleClearHistory}
            style={styles.headerClearBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            scaleTo={0.92}
            accessibilityRole="button"
            accessibilityLabel="Borrar historial"
          >
            <Feather name="trash-2" size={18} color={colors.status.error} />
          </PressableScale>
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
      if (__DEV__) {
        console.warn('[HistoryScreen] Error removing item:', error);
      }
    }
  };

  const currentItems = activeTab === 'recent' ? history : favorites;
  const effectiveWidth = Math.min(width, contentMaxWidth);
  const gridCardMaxWidth =
    numColumns > 1
      ? Math.floor((effectiveWidth - horizontalPadding * 2 - 12 * (numColumns - 1)) / numColumns)
      : undefined;

  const renderItem = ({ item }) => {
    const statusValue = item.status || item.healthAssessment?.status;
    const badge = getStatusBadge(statusValue);
    const timeAgo = getTimeAgo(item.timestamp || item.savedAt);
    const barcode = item.barcode || item.id;

    return (
      <PressableScale
        style={[
          styles.card,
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
          size={56}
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
          onPress={() => handleRemoveItem(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          scaleTo={0.9}
          accessibilityRole="button"
          accessibilityLabel={
            activeTab === 'recent' ? 'Eliminar del historial' : 'Quitar de favoritos'
          }
        >
          <Feather
            name={activeTab === 'recent' ? 'trash-2' : 'x'}
            size={16}
            color={colors.text.light}
          />
        </PressableScale>
      </PressableScale>
    );
  };

  const renderSkeletonLoading = () => (
    <ScrollView
      contentContainerStyle={[
        styles.listContent,
        containerStyle,
        { paddingHorizontal: horizontalPadding },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={numColumns > 1 ? styles.skeletonGrid : styles.skeletonColumn}>
        {SKELETON_ITEMS.map((idx) => (
          <View
            key={idx}
            style={[
              styles.skeletonCard,
              numColumns > 1 && { width: gridCardMaxWidth },
            ]}
          >
            <SkeletonBox width={56} height={56} borderRadius={radii.md} />
            <View style={styles.skeletonBody}>
              <SkeletonBox width="74%" height={15} borderRadius={6} />
              <SkeletonBox width="44%" height={12} borderRadius={6} style={styles.skeletonGap} />
              <View style={styles.skeletonMetaRow}>
                <SkeletonBox width={68} height={19} borderRadius={radii.full} />
                <SkeletonBox width={40} height={12} borderRadius={6} />
              </View>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderEmptyState = () => {
    const isRecents = activeTab === 'recent';
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}>
          <Feather
            name={isRecents ? 'clock' : 'heart'}
            size={28}
            color={colors.primary}
          />
        </View>
        <Text style={styles.emptyTitle}>
          {isRecents ? 'Sin escaneos recientes' : 'Sin favoritos guardados'}
        </Text>

        <PressableScale
          style={styles.primaryCta}
          onPress={() => navigation.navigate('Escanear')}
          scaleTo={0.96}
        >
          <Feather name="camera" size={16} color={colors.white} />
          <Text style={styles.primaryCtaText}>Escanear</Text>
        </PressableScale>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Segmented Control */}
      <View style={styles.segmentedOuter}>
        <View
          style={[
            styles.segmentedInner,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <View style={styles.segmentedBar}>
            <PressableScale
              style={[
                styles.segmentBtn,
                activeTab === 'recent' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('recent')}
              scaleTo={0.98}
            >
              <Feather
                name="clock"
                size={14}
                color={activeTab === 'recent' ? colors.primaryDark : colors.text.secondary}
              />
              <Text
                style={[
                  styles.segmentLabel,
                  activeTab === 'recent' && styles.segmentLabelActive,
                ]}
              >
                Recientes{history.length > 0 ? ` · ${history.length}` : ''}
              </Text>
            </PressableScale>

            <PressableScale
              style={[
                styles.segmentBtn,
                activeTab === 'favorites' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('favorites')}
              scaleTo={0.98}
            >
              <Feather
                name="heart"
                size={14}
                color={activeTab === 'favorites' ? colors.primaryDark : colors.text.secondary}
              />
              <Text
                style={[
                  styles.segmentLabel,
                  activeTab === 'favorites' && styles.segmentLabelActive,
                ]}
              >
                Favoritos{favorites.length > 0 ? ` · ${favorites.length}` : ''}
              </Text>
            </PressableScale>
          </View>
        </View>
      </View>

      {loading && !refreshing ? (
        renderSkeletonLoading()
      ) : (
        <FlatList
          key={`history-${activeTab}-${numColumns}`}
          data={currentItems}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
          keyExtractor={(item, index) => `${activeTab}-${item.barcode || item.id}-${index}`}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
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
  segmentedOuter: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  segmentedInner: {
    paddingVertical: spacing.sm + 2,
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
    paddingVertical: 9,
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
    fontSize: 13,
  },
  segmentLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  listEmptyGrow: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  gridRow: {
    gap: 12,
  },
  card: {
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
    gap: 8,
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
    gap: 10,
    marginTop: 8,
  },
  // Empty state
  emptyContainer: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.lg,
    textAlign: 'center',
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  primaryCtaText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
});

export default HistoryScreen;
