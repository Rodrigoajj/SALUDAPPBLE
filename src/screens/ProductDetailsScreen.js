import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  ScrollView,
  Share,
} from 'react-native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import ProductService from '../services/ProductService';
import VerifiedService from '../services/VerifiedService';
import ProductDetailsTab from '../components/ProductDetailsTab';
import AIAnalysisTab from '../components/AIAnalysisTab';

const CATEGORY_LABELS = {
  alimento: 'Alimento',
  bebida: 'Bebida',
  suplemento: 'Suplemento',
  higiene: 'Higiene',
  cosmetico: 'Cosmético',
  medicamento: 'Medicamento',
  general: 'Producto',
};

const CATEGORY_ICONS = {
  alimento: 'coffee',
  bebida: 'coffee',
  suplemento: 'zap',
  higiene: 'droplet',
  cosmetico: 'sun',
  medicamento: 'thermometer',
  general: 'package',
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
  2: { label: 'Culinario', bg: '#FEF9C3', text: '#854D0E' },
  3: { label: 'Procesado', bg: '#FFEDD5', text: '#C2410C' },
  4: { label: 'Ultraprocesado', bg: '#FEE2E2', text: '#B91C1C' },
};

const TABS = [
  { key: 'health', title: 'Salud', icon: 'heart' },
  { key: 'details', title: 'Detalles', icon: 'list' },
  { key: 'analysis', title: 'Análisis IA', icon: 'cpu' },
];

const getStatusMeta = (status) => {
  switch (status) {
    case 'good':
      return {
        label: 'Recomendado',
        subtitle: 'Buen perfil para consumo habitual',
        color: colors.status.success,
        bg: colors.status.successBg,
        icon: 'check-circle',
      };
    case 'regular':
      return {
        label: 'Uso moderado',
        subtitle: 'Apto con moderación según tu perfil',
        color: colors.status.warning,
        bg: colors.status.warningBg,
        icon: 'alert-circle',
      };
    case 'bad':
      return {
        label: 'No recomendado',
        subtitle: 'Presenta componentes o niveles de atención',
        color: colors.status.error,
        bg: colors.status.errorBg,
        icon: 'alert-triangle',
      };
    default:
      return {
        label: 'Evaluación pendiente',
        subtitle: 'Información nutricional o de fórmula limitada',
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
  const { userProfile } = useApp();

  const [loading, setLoading] = useState(true);
  const [product, setProduct] = useState(null);
  const [errorState, setErrorState] = useState(null); // { type: 'network'|'not_found'|'invalid'|'generic', message: string }
  const [activeTab, setActiveTab] = useState('health');
  const [isVerified, setIsVerified] = useState(false);
  const [isFav, setIsFav] = useState(false);
  const [imageError, setImageError] = useState(false);

  const profileKey = JSON.stringify(userProfile || {});
  const productRef = useRef(null);
  const lastEvaluatedRef = useRef({ id: null, profileKey: null });
  const loadSeqRef = useRef(0);

  const resolvedBarcode = barcode || initialProduct?.barcode || initialProduct?.id || null;

  const loadProduct = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setErrorState(null);
    setImageError(false);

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
          message: 'El código de barras recibido no es válido.',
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
            ? `No encontramos el código ${resolvedBarcode} en nuestras bases públicas de productos.`
            : 'No encontramos información para este producto.',
        });
        setProduct(null);
        productRef.current = null;
        return;
      }

      productRef.current = data;
      lastEvaluatedRef.current = { id: data.id || resolvedBarcode, profileKey };
      setProduct(data);

      const verifiedValues = VerifiedService.checkVerification(data.brand, data.name);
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
          ? 'No pudimos conectarnos a las bases de datos. Verifica tu conexión a internet e inténtalo nuevamente.'
          : 'Ocurrió un problema inesperado al analizar este producto.',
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

  // Reset tab and load product when barcode/initialProduct changes
  useEffect(() => {
    setActiveTab('health');
    loadProduct();

    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadProduct]);

  // Smoothly re-evaluate without full loading flash if userProfile changes while viewing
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
        // Keep current evaluation visible if re-evaluation fails
      }
    };

    reevaluate();
    return () => {
      cancelled = true;
    };
  }, [profileKey, userProfile, loading, resolvedBarcode]);

  const handleToggleFavorite = useCallback(async () => {
    if (!product) return;
    try {
      const nextFav = await ProductService.toggleFavorite(product);
      setIsFav(!!nextFav);
    } catch (_err) {
      // Ignore storage error gracefully
    }
  }, [product]);

  const handleShare = useCallback(async () => {
    if (!product) return;
    const assessment = product.healthAssessment;
    const statusMeta = getStatusMeta(assessment?.status);
    const scorePart =
      typeof assessment?.score === 'number' ? ` (${assessment.score}/5)` : '';
    const sealsPart =
      assessment?.seals?.length > 0
        ? `\nSellos: ${assessment.seals.map((s) => s.label).join(', ')}`
        : '';

    const message = [
      `${product.name}${product.brand ? ` — ${product.brand}` : ''}`,
      `Evaluación: ${statusMeta.label}${scorePart}`,
      sealsPart ? sealsPart.trim() : null,
      'Analizado con SaludAppble',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await Share.share({
        title: product.name,
        message,
      });
    } catch (_err) {
      // User dismissed or share unavailable
    }
  }, [product]);

  // Configure native header right action buttons
  useEffect(() => {
    if (!product) {
      navigation.setOptions({ headerRight: undefined });
      return;
    }

    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={handleToggleFavorite}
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
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleShare}
            style={styles.headerActionBtn}
            accessibilityRole="button"
            accessibilityLabel="Compartir producto"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="share-2" size={18} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, product, isFav, handleToggleFavorite, handleShare]);

  const handleGoToScanner = () => {
    try {
      navigation.navigate('MainTabs', { screen: 'Escanear' });
    } catch (_err) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    }
  };

  const renderHealthAssessment = () => {
    const assessment = product?.healthAssessment || {};
    const statusMeta = getStatusMeta(assessment.status);
    const hasScore = typeof assessment.score === 'number' && !Number.isNaN(assessment.score);
    const personalAlerts = Array.isArray(assessment.personalAlerts) ? assessment.personalAlerts : [];
    const hasHighAlert = personalAlerts.some((a) => a.severity === 'high');
    const groups = Array.isArray(assessment.groups) ? assessment.groups : [];
    const warnings = Array.isArray(assessment.warnings) ? assessment.warnings : [];
    const contraindications = Array.isArray(assessment.contraindications)
      ? assessment.contraindications
      : [];

    return (
      <ScrollView
        style={styles.contentContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Prominent Traffic-Light Score Banner */}
        <View style={[styles.scoreBanner, { backgroundColor: statusMeta.color }]}>
          <View style={styles.scoreBannerLeft}>
            <View style={styles.trafficDots}>
              <View
                style={[
                  styles.trafficDot,
                  assessment.status === 'good' && styles.trafficDotActive,
                ]}
              />
              <View
                style={[
                  styles.trafficDot,
                  assessment.status === 'regular' && styles.trafficDotActive,
                ]}
              />
              <View
                style={[
                  styles.trafficDot,
                  assessment.status === 'bad' && styles.trafficDotActive,
                ]}
              />
            </View>
            <View style={styles.statusTitleRow}>
              <Icon name={statusMeta.icon} size={20} color={colors.white} />
              <Text style={styles.statusHeaderText}>{statusMeta.label}</Text>
            </View>
            <Text style={styles.statusSubtitleText}>{statusMeta.subtitle}</Text>
          </View>

          {hasScore && (
            <View style={styles.scoreBadge}>
              <Text style={[styles.scoreBadgeValue, { color: statusMeta.color }]}>
                {assessment.score}
                <Text style={styles.scoreBadgeMax}>/5</Text>
              </Text>
              <Text style={styles.scoreBadgeCaption}>PUNTAJE</Text>
            </View>
          )}
        </View>

        {/* Alertas para tu Perfil */}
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
                  size={20}
                  color={hasHighAlert ? colors.status.error : colors.status.warning}
                />
                <Text
                  style={[
                    styles.personalAlertsTitle,
                    { color: hasHighAlert ? colors.status.error : colors.status.warning },
                  ]}
                >
                  Alertas para tu Perfil
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Text style={styles.adjustProfileLink}>Ajustar</Text>
              </TouchableOpacity>
            </View>

            {personalAlerts.map((alert, idx) => {
              const isHigh = alert.severity === 'high';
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

        {/* Group Evaluation Cards */}
        {groups.map((group, idx) => {
          const rating = typeof group.rating === 'number' ? Math.max(0, Math.min(5, Math.round(group.rating))) : 0;
          const starColor =
            rating >= 4
              ? colors.status.success
              : rating >= 3
                ? colors.status.warning
                : colors.status.error;

          return (
            <View key={`${group.type || 'group'}-${idx}`} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupTitle}>{group.type}</Text>
                <View style={styles.ratingContainer}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Text
                      key={star}
                      style={[
                        styles.star,
                        star <= rating ? { color: starColor } : styles.starEmpty,
                      ]}
                    >
                      ★
                    </Text>
                  ))}
                  {rating > 0 && <Text style={styles.ratingNumber}>{rating}/5</Text>}
                </View>
              </View>

              {!!group.explanation && (
                <Text style={styles.explanation}>{group.explanation}</Text>
              )}

              {!!group.recommendations && (
                <View style={styles.recommendationBox}>
                  <Icon
                    name="info"
                    size={16}
                    color={colors.primaryDark}
                    style={styles.recommendationIcon}
                  />
                  <Text style={styles.recommendations}>{group.recommendations}</Text>
                </View>
              )}
            </View>
          );
        })}

        {/* Warnings Card */}
        {warnings.length > 0 && (
          <View style={styles.warningCard}>
            <View style={styles.alertCardHeader}>
              <Icon name="alert-circle" size={18} color={colors.status.error} />
              <Text style={styles.warningHeader}>Advertencias</Text>
            </View>
            {warnings.map((warning, idx) => (
              <View key={idx} style={styles.warningItem}>
                <View style={styles.warningBullet} />
                <Text style={styles.warningText}>{warning}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Contraindications Card */}
        {contraindications.length > 0 && (
          <View style={styles.contraCard}>
            <View style={styles.alertCardHeader}>
              <Icon name="shield-off" size={18} color={colors.status.warning} />
              <Text style={styles.contraHeader}>Contraindicaciones</Text>
            </View>
            {contraindications.map((item, idx) => (
              <View key={idx} style={styles.warningItem}>
                <View style={[styles.warningBullet, { backgroundColor: colors.status.warning }]} />
                <Text style={styles.warningText}>{item}</Text>
              </View>
            ))}
          </View>
        )}

        {groups.length === 0 && (
          <View style={styles.emptyContainer}>
            <Icon name="info" size={28} color={colors.text.light} />
            <Text style={styles.emptyText}>
              No hay evaluación detallada disponible para este producto todavía.
            </Text>
          </View>
        )}

        {/* Attribution & Informational Disclaimer Footer */}
        <View style={styles.disclaimerFooter}>
          <Text style={styles.sourceAttribution}>
            Fuente: {product.source || 'Bases públicas de productos'}
            {product.id ? ` · Código ${product.id}` : ''}
          </Text>
          <Text style={styles.disclaimerText}>
            Evaluación orientativa basada en datos de etiqueta. No sustituye el consejo médico ni nutricional profesional.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Legal', { doc: 'disclaimer' })}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Text style={styles.disclaimerLink}>Ver fuentes y aviso legal</Text>
          </TouchableOpacity>
        </View>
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
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingLabel}>Analizando producto...</Text>
      </View>
    );
  }

  if (errorState || !product) {
    const isNetwork = errorState?.type === 'network';
    const isNotFound = errorState?.type === 'not_found';

    return (
      <View style={styles.errorContainer}>
        <View
          style={[
            styles.errorIconCircle,
            { backgroundColor: isNetwork ? colors.status.warningBg : colors.status.errorBg },
          ]}
        >
          <Icon
            name={isNetwork ? 'wifi-off' : isNotFound ? 'search' : 'alert-circle'}
            size={36}
            color={isNetwork ? colors.status.warning : colors.status.error}
          />
        </View>

        <Text style={styles.errorTitle}>
          {isNetwork
            ? 'Sin conexión a internet'
            : isNotFound
              ? 'Producto no encontrado'
              : 'No pudimos cargar el producto'}
        </Text>

        <Text style={styles.errorText}>
          {errorState?.message || 'No se encontró información disponible para este código.'}
        </Text>

        <View style={styles.errorActions}>
          {errorState?.type !== 'invalid' && (
            <TouchableOpacity style={styles.primaryActionBtn} onPress={loadProduct}>
              <Icon name="refresh-cw" size={16} color={colors.white} />
              <Text style={styles.primaryActionBtnText}>Reintentar</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.secondaryActionBtn} onPress={handleGoToScanner}>
            <Icon name="camera" size={16} color={colors.primaryDark} />
            <Text style={styles.secondaryActionBtnText}>Volver a Escanear</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const categoryLabel = CATEGORY_LABELS[product.category] || 'Producto';
  const categoryIcon = CATEGORY_ICONS[product.category] || 'package';
  const nutriKey = product.nutriScore ? String(product.nutriScore).toLowerCase() : null;
  const nutriStyle = nutriKey ? NUTRISCORE_COLORS[nutriKey] : null;
  const novaNum = product.novaGroup ? Number(product.novaGroup) : null;
  const novaMeta = novaNum ? NOVA_META[novaNum] : null;
  const seals = Array.isArray(product.healthAssessment?.seals)
    ? product.healthAssessment.seals
    : [];

  return (
    <View style={styles.container}>
      {/* Horizontal Product Hero Header */}
      <View style={styles.header}>
        <View style={styles.heroRow}>
          {product.image_url && !imageError ? (
            <View style={styles.imageFrame}>
              <Image
                source={{ uri: product.image_url }}
                style={styles.productImage}
                resizeMode="contain"
                onError={() => setImageError(true)}
              />
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <Icon name={categoryIcon} size={32} color={colors.primary} />
            </View>
          )}

          <View style={styles.headerContent}>
            {isVerified && (
              <View style={styles.verifiedBadgeContainer}>
                <Icon name="check-circle" size={13} color={colors.white} />
                <Text style={styles.verifiedText}>SaludAppble Verified</Text>
              </View>
            )}

            <Text style={styles.productName} numberOfLines={2}>
              {product.name || 'Producto sin nombre'}
            </Text>

            <Text style={styles.productBrand} numberOfLines={1}>
              {product.brand || 'Marca desconocida'}
            </Text>

            <View style={styles.metaRow}>
              <View style={styles.categoryPill}>
                <Text style={styles.categoryPillText}>{categoryLabel}</Text>
              </View>
              {!!product.quantity && (
                <View style={styles.quantityPill}>
                  <Text style={styles.quantityPillText} numberOfLines={1}>
                    {product.quantity}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Nutri-Score / NOVA Pills */}
        {(nutriStyle || novaMeta) && (
          <View style={styles.badgesStrip}>
            {nutriStyle && (
              <View style={[styles.nutriPill, { backgroundColor: nutriStyle.bg }]}>
                <Text style={[styles.nutriPillLabel, { color: nutriStyle.text }]}>
                  NUTRI-SCORE
                </Text>
                <Text style={[styles.nutriPillGrade, { color: nutriStyle.text }]}>
                  {nutriKey.toUpperCase()}
                </Text>
              </View>
            )}

            {novaMeta && (
              <View style={[styles.novaPill, { backgroundColor: novaMeta.bg }]}>
                <Text style={[styles.novaPillText, { color: novaMeta.text }]}>
                  NOVA {novaNum} · {novaMeta.label}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Chilean MINSAL Ley 20.606 Black Octagon-Style Seals */}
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
      </View>

      {/* Custom Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
              onPress={() => setActiveTab(tab.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <Icon
                name={tab.icon}
                size={18}
                color={isActive ? colors.primary : colors.text.light}
              />
              <Text
                style={[
                  styles.tabLabel,
                  isActive ? styles.tabLabelActive : styles.tabLabelInactive,
                ]}
              >
                {tab.title}
              </Text>
            </TouchableOpacity>
          );
        })}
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
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm + 4,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageFrame: {
    width: 88,
    height: 88,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: 88,
    height: 88,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    flex: 1,
    marginLeft: spacing.md,
    justifyContent: 'center',
  },
  verifiedBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.full,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  verifiedText: {
    ...typography.micro,
    color: colors.white,
    fontWeight: '700',
    marginLeft: 4,
  },
  productName: {
    ...typography.h3,
    color: colors.text.primary,
    lineHeight: 22,
  },
  productBrand: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  categoryPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  categoryPillText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  quantityPill: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
    maxWidth: 130,
  },
  quantityPillText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  badgesStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.sm + 2,
  },
  nutriPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.sm,
    gap: 5,
  },
  nutriPillLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  nutriPillGrade: {
    fontSize: 13,
    fontWeight: '900',
  },
  novaPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  novaPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sealsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.sm + 2,
  },
  minsalSealOuter: {
    backgroundColor: '#111827',
    padding: 2,
    borderRadius: 6,
  },
  minsalSealInner: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minsalSealPrefix: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  minsalSealNutrient: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomColor: colors.primary,
  },
  tabLabel: {
    ...typography.caption,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  tabLabelInactive: {
    color: colors.text.light,
    fontWeight: '600',
  },
  contentWrapper: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  scoreBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radii.lg,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  scoreBannerLeft: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  trafficDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  trafficDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  trafficDotActive: {
    width: 18,
    backgroundColor: colors.white,
  },
  statusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusHeaderText: {
    ...typography.h2,
    color: colors.white,
  },
  statusSubtitleText: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 3,
  },
  scoreBadge: {
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.md,
    alignItems: 'center',
    minWidth: 66,
  },
  scoreBadgeValue: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 24,
  },
  scoreBadgeMax: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.light,
  },
  scoreBadgeCaption: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.text.light,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  personalAlertsCard: {
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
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
    marginBottom: spacing.sm,
  },
  personalAlertsTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  personalAlertsTitle: {
    ...typography.h3,
  },
  adjustProfileLink: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  personalAlertItem: {
    paddingVertical: spacing.xs + 2,
  },
  personalAlertItemDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15, 23, 42, 0.08)',
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
  },
  personalAlertItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personalAlertItemTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    flex: 1,
  },
  severityPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  severityPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.white,
    letterSpacing: 0.4,
  },
  personalAlertDetail: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 4,
    lineHeight: 19,
  },
  groupCard: {
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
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
    marginBottom: spacing.sm,
    gap: 8,
  },
  groupTitle: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  star: {
    fontSize: 16,
    marginLeft: 1,
  },
  starEmpty: {
    color: colors.border,
  },
  ratingNumber: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '700',
    marginLeft: 6,
  },
  explanation: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: spacing.sm + 4,
  },
  recommendationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.primarySoft,
    padding: spacing.sm + 4,
    borderRadius: radii.md,
  },
  recommendationIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  recommendations: {
    ...typography.caption,
    color: colors.primaryDark,
    flex: 1,
    lineHeight: 19,
    fontWeight: '500',
  },
  warningCard: {
    backgroundColor: colors.status.errorBg,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginBottom: spacing.md,
  },
  contraCard: {
    backgroundColor: colors.status.warningBg,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#FCD34D',
    marginBottom: spacing.md,
  },
  alertCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm,
  },
  warningHeader: {
    ...typography.h3,
    color: colors.status.error,
  },
  contraHeader: {
    ...typography.h3,
    color: colors.status.warning,
  },
  warningItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: spacing.xs + 2,
  },
  warningBullet: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.status.error,
    marginTop: 7,
    marginRight: 10,
  },
  warningText: {
    ...typography.caption,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 19,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.md,
    gap: 8,
  },
  emptyText: {
    ...typography.body,
    color: colors.text.light,
    textAlign: 'center',
  },
  disclaimerFooter: {
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
    gap: 4,
  },
  sourceAttribution: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  disclaimerText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
    lineHeight: 16,
  },
  disclaimerLink: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
    textDecorationLine: 'underline',
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: 12,
  },
  loadingLabel: {
    ...typography.body,
    color: colors.text.secondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  errorIconCircle: {
    width: 76,
    height: 76,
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
    lineHeight: 22,
    marginBottom: spacing.lg,
  },
  errorActions: {
    width: '100%',
    gap: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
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
    paddingVertical: 14,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  secondaryActionBtnText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
  },
});

export default ProductDetailsScreen;
