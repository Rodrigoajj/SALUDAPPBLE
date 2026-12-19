import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import AIService from '../services/AIService';
import RevenueCatService from '../services/RevenueCatService';
import ProductArtwork from './ProductArtwork';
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

const SUBCATEGORY_LABELS = {
  soda: 'Bebida gaseosa',
  water: 'Agua',
  beverage: 'Bebida',
  alcohol: 'Bebida alcohólica',
  dairy: 'Lácteo',
  'snack-sweet': 'Snack dulce',
  'snack-salty': 'Snack salado',
  cereal: 'Cereales',
  grains: 'Granos y cereales',
  sauce: 'Salsa',
  'processed-meat': 'Embutido',
  'food-general': 'Alimento',
  'hair-care': 'Cuidado capilar',
  'oral-care': 'Higiene bucal',
  deodorant: 'Desodorante',
  'skincare-face': 'Cuidado facial',
  'sun-care': 'Protección solar',
  'body-wash': 'Higiene corporal',
  makeup: 'Maquillaje',
  fragrance: 'Fragancia',
  'skincare-general': 'Cuidado personal',
  protein: 'Proteína',
  creatine: 'Creatina',
  vitamin: 'Vitaminas',
  'pre-workout': 'Pre-entreno',
  'supplement-general': 'Suplemento',
  medicamento: 'Medicamento',
  general: 'Producto',
};

const FACT_LABEL_DISPLAY = {
  'SaludAppble Verified': 'Verificado',
  'Clean Label': 'Fórmula limpia',
  'Aditivos Críticos': 'Aditivos críticos',
  'Alertas de Perfil': 'Alertas de tu perfil',
};

const formatFactLabel = (rawLabel) => {
  const key = String(rawLabel || '').trim();
  return FACT_LABEL_DISPLAY[key] || key;
};

const formatFactValue = (rawLabel, rawValue) => {
  const label = String(rawLabel || '').trim();
  const value = String(rawValue || '').trim();
  if (label === 'SaludAppble Verified' || label === 'Verificado') {
    return value.toUpperCase() === 'SÍ' || value.toUpperCase() === 'SI' ? 'Sí' : value;
  }
  if (label === 'Categoría') {
    const normalized = value.toLowerCase();
    return SUBCATEGORY_LABELS[normalized] || CATEGORY_LABELS[normalized] || value;
  }
  return value;
};

const formatSourceLabel = (source) => {
  if (!source) return 'Bases públicas';
  if (source === 'SaludAppble Verified') return 'Catálogo verificado';
  return source;
};

const simplifyAnalysisCopy = (text) => {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/el respaldo SaludAppble Verified/gi, 'el sello Verificado de SaludAppble')
    .replace(/SaludAppble Verified/gi, 'Verificado')
    .replace(/Clean Label/gi, 'Fórmula limpia');
};

const IS_DEV = typeof __DEV__ !== 'undefined' && __DEV__;

const showNativeFeedback = (title, message) => {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message);
  }
};

const formatVerdictLabel = (label) => {
  const upper = String(label || '').trim().toUpperCase();
  if (upper === 'REVISIÓN RECOMENDADA' || upper === 'REVISION RECOMENDADA') {
    return 'REVISIÓN';
  }
  return upper || 'ACEPTABLE';
};

const getFactVisualMeta = (fact, isCriticalAdditives) => {
  const label = String(fact?.label || '');
  const value = String(fact?.value || '');
  const lowerVal = value.toLowerCase();
  const isVerifiedFact = label === 'SaludAppble Verified' || label === 'Verificado';
  const isCleanFact = label === 'Clean Label' || label === 'Fórmula limpia';
  const isProfileAlertFact = label === 'Alertas de Perfil' || label === 'Alertas de tu perfil';

  if (isCriticalAdditives) {
    return {
      tone: 'error',
      accent: colors.status.error,
      bg: colors.status.errorBg,
      border: '#FCA5A5',
      icon: 'alert-triangle',
    };
  }

  if (
    isVerifiedFact ||
    (isCleanFact && lowerVal.startsWith('s')) ||
    (label === 'Sellos MINSAL' && lowerVal.includes('sin'))
  ) {
    return {
      tone: 'success',
      accent: colors.status.success,
      bg: colors.status.successBg,
      border: '#86EFAC',
      icon: isCleanFact ? 'check-circle' : 'shield',
    };
  }

  if (isProfileAlertFact) {
    return {
      tone: 'error',
      accent: colors.status.error,
      bg: colors.status.errorBg,
      border: '#FCA5A5',
      icon: 'alert-octagon',
    };
  }

  if (label === 'Sellos MINSAL') {
    const count = parseInt(value, 10) || 0;
    if (count >= 2) {
      return {
        tone: 'error',
        accent: colors.status.error,
        bg: colors.status.errorBg,
        border: '#FCA5A5',
        icon: 'alert-circle',
      };
    }
    return {
      tone: 'warning',
      accent: colors.status.warning,
      bg: colors.status.warningBg,
      border: '#FCD34D',
      icon: 'alert-circle',
    };
  }

  if (label === 'Exigencia') {
    return {
      tone: 'info',
      accent: colors.status.info,
      bg: colors.status.infoBg,
      border: '#BAE6FD',
      icon: 'zap',
    };
  }

  return {
    tone: 'neutral',
    accent: colors.text.primary,
    bg: colors.surface,
    border: colors.borderLight,
    icon: 'layers',
  };
};

const AlternativeCard = ({ alt, onPress }) => (
  <PressableScale
    style={styles.altCard}
    scaleTo={0.96}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`Ver alternativa ${alt.name}`}
  >
    <ProductArtwork
      product={alt}
      uri={alt?.image_url}
      category={alt?.category}
      name={alt?.name}
      size={64}
      borderRadius={radii.md}
    />
    <View style={styles.altInfo}>
      <Text style={styles.altBrand} numberOfLines={1}>
        {alt.brand || 'SaludAppble'}
      </Text>
      <Text style={styles.altName} numberOfLines={2}>
        {alt.name}
      </Text>
      <View style={styles.altBottomRow}>
        <View style={styles.altVerifiedPill}>
          <Icon name="check-circle" size={10} color={colors.primaryDark} />
          <Text style={styles.altVerifiedText}>Verificado</Text>
        </View>
        <Icon name="chevron-right" size={13} color={colors.text.light} />
      </View>
    </View>
  </PressableScale>
);

const AIAnalysisTab = ({ product }) => {
  const navigation = useNavigation();
  const { horizontalPadding, containerStyle, isTablet } = useResponsive();
  const {
    isPremium,
    isDevProMode = false,
    offerings,
    subscriptionLoading,
    presentPaywall,
    purchasePackage,
    restorePurchases,
    presentCustomerCenter,
    userProfile,
  } = useApp();

  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [paywallNotice, setPaywallNotice] = useState(null);
  const [criticalModalVisible, setCriticalModalVisible] = useState(false);
  const [cleanLabelModalVisible, setCleanLabelModalVisible] = useState(false);

  const profileKey = JSON.stringify(userProfile || {});
  const isFood = ['alimento', 'bebida', 'suplemento'].includes(product?.category);
  const showDevProTag = IS_DEV && Boolean(isDevProMode);

  const premiumFeatures = isFood
    ? [
        { icon: 'activity', title: 'Impacto metabólico y sodio' },
        { icon: 'alert-triangle', title: 'Aditivos críticos al detalle' },
        { icon: 'user-check', title: 'Guía según tu Perfil de Salud' },
      ]
    : [
        { icon: 'shield', title: 'Detección de irritantes y parabenos' },
        { icon: 'droplet', title: 'Compatibilidad dérmica' },
        { icon: 'user-check', title: 'Guía dermatológica personalizada' },
      ];

  const runAnalysis = useCallback(async () => {
    if (!product) return null;
    return AIService.generateLLMAnalysis(product, userProfile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, profileKey]);

  useEffect(() => {
    if (!product) return undefined;

    let isMounted = true;
    const execute = async () => {
      setLoading(true);
      try {
        const result = await runAnalysis();
        if (isMounted) {
          setAnalysis(result);
        }
      } catch (_err) {
        if (isMounted) {
          setAnalysis(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    execute();
    return () => {
      isMounted = false;
    };
  }, [product, runAnalysis]);

  const handleRetryAnalysis = async () => {
    if (!product) return;
    setLoading(true);
    try {
      const result = await AIService.generateLLMAnalysis(product, userProfile);
      setAnalysis(result);
    } catch (_err) {
      showNativeFeedback('Error', 'No pudimos completar el análisis. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (purchasing || subscriptionLoading) return;
    setPurchasing(true);
    setPaywallNotice(null);

    try {
      const paywallRes = await presentPaywall();
      if (paywallRes === true || paywallRes?.success) {
        showNativeFeedback('SaludAppble Pro', 'Tu suscripción está activa.');
        return;
      }
      if (paywallRes?.cancelled) {
        return;
      }

      if (Array.isArray(offerings) && offerings.length > 0) {
        const purchaseRes = await purchasePackage(offerings[0]);
        if (purchaseRes === true || purchaseRes?.success) {
          showNativeFeedback('SaludAppble Pro', 'Suscripción activada.');
          return;
        }
        if (purchaseRes?.cancelled) {
          return;
        }
        const errMsg = purchaseRes?.error || 'No pudimos procesar el pago en la tienda.';
        setPaywallNotice(errMsg);
        showNativeFeedback('Compra no completada', errMsg);
        return;
      }

      const unavailableMsg =
        paywallRes?.error || 'Tienda no disponible en este momento. Intenta más tarde.';
      setPaywallNotice(unavailableMsg);
      showNativeFeedback('Suscripción no disponible', unavailableMsg);
    } catch (_err) {
      const fallbackMsg = 'No pudimos iniciar la suscripción. Intenta nuevamente.';
      setPaywallNotice(fallbackMsg);
      showNativeFeedback('Error de compra', fallbackMsg);
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    if (restoring || purchasing) return;
    setRestoring(true);
    setPaywallNotice(null);

    try {
      const res = await restorePurchases();
      const restored = res === true || res?.isPremium === true;

      if (restored) {
        showNativeFeedback('Compras restauradas', 'Tu suscripción Pro está activa.');
      } else if (res?.error) {
        setPaywallNotice(res.error);
        showNativeFeedback('Error al restaurar', res.error);
      } else {
        const msg = 'No encontramos una suscripción activa en tu cuenta.';
        setPaywallNotice(msg);
        showNativeFeedback('Sin compras previas', msg);
      }
    } catch (_err) {
      const msg = 'No pudimos verificar tus compras ahora.';
      setPaywallNotice(msg);
      showNativeFeedback('Error al restaurar', msg);
    } finally {
      setRestoring(false);
    }
  };

  const handleManageSubscription = async () => {
    try {
      const res = await presentCustomerCenter();
      if (res?.unavailable || res?.error) {
        const msg = 'Gestiona tu suscripción desde los ajustes de App Store o Google Play.';
        setPaywallNotice(msg);
        showNativeFeedback('Suscripción', msg);
      }
    } catch (_err) {
      const msg = 'Gestiona tu suscripción desde App Store o Google Play.';
      setPaywallNotice(msg);
      showNativeFeedback('Suscripción', msg);
    }
  };

  const renderVerdictPill = (verdict) => {
    if (!verdict) return null;
    const isBad = verdict.status === 'bad';
    const isVerified = verdict.status === 'verified';

    let pillStyle = styles.verdictRegular;
    let iconName = 'check';
    let accentColor = colors.premium.textLight;

    if (isBad) {
      pillStyle = styles.verdictBad;
      iconName = 'alert-triangle';
      accentColor = '#FCA5A5';
    } else if (isVerified) {
      pillStyle = styles.verdictVerified;
      iconName = 'shield';
      accentColor = '#6EE7B7';
    }

    return (
      <View style={[styles.verdictBadge, pillStyle]}>
        <Icon name={iconName} size={12} color={accentColor} />
        <Text style={[styles.verdictText, { color: accentColor }]}>
          {formatVerdictLabel(verdict.label)}
        </Text>
      </View>
    );
  };

  const primaryOffering = Array.isArray(offerings) && offerings.length > 0 ? offerings[0] : null;
  const priceLabel = primaryOffering?.product?.priceString || 'Ver planes';

  const isCloudAI = Boolean(
    analysis?.isCloudAI ||
      analysis?.analysisEngine === 'cloud_ai' ||
      analysis?.analysisSource === 'cloud_ai'
  );
  const isBillingAvailable = Boolean(
    (typeof RevenueCatService?.isStoreConfigured === 'boolean'
      ? RevenueCatService.isStoreConfigured
      : Boolean(RevenueCatService?.Purchases)) &&
      Boolean(primaryOffering)
  );
  // Only gate cloud AI reports behind Pro when native store billing is actually configured
  const shouldGateCloudReport = isCloudAI && !isPremium && isBillingAvailable;

  const categoryLabel = CATEGORY_LABELS[product?.category] || 'Producto';
  const criticalList = Array.isArray(analysis?.criticalIngredients)
    ? analysis.criticalIngredients
    : [];
  const alternatives = Array.isArray(analysis?.alternatives) ? analysis.alternatives : [];
  const sections = Array.isArray(analysis?.sections) ? analysis.sections : [];
  const facts = Array.isArray(analysis?.facts) ? analysis.facts : [];

  const renderLoadingSkeleton = () => (
    <View style={styles.skeletonWrap}>
      <View style={styles.skeletonCard}>
        <SkeletonBox width="92%" height={14} borderRadius={radii.sm} />
        <SkeletonBox width="74%" height={14} borderRadius={radii.sm} style={{ marginTop: 8 }} />
      </View>
      <View style={styles.skeletonGrid}>
        {[0, 1, 2, 3].map((idx) => (
          <View key={idx} style={styles.skeletonTile}>
            <SkeletonBox width="62%" height={11} borderRadius={radii.sm} />
            <SkeletonBox width="48%" height={18} borderRadius={radii.sm} style={{ marginTop: 10 }} />
          </View>
        ))}
      </View>
      <View style={styles.skeletonCard}>
        <SkeletonBox width="46%" height={15} borderRadius={radii.sm} />
        <SkeletonBox width="96%" height={13} borderRadius={radii.sm} style={{ marginTop: 10 }} />
        <SkeletonBox width="80%" height={13} borderRadius={radii.sm} style={{ marginTop: 7 }} />
      </View>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollContent,
        containerStyle,
        { paddingHorizontal: horizontalPadding },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Honest Compact Header */}
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <View style={styles.iconCircle}>
              <Icon
                name={isCloudAI ? 'cpu' : 'file-text'}
                size={18}
                color={colors.premium.accent}
              />
            </View>
            <View style={styles.headerTitleGroup}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerTitle}>
                  {isCloudAI ? 'Análisis IA' : 'Análisis de ingredientes'}
                </Text>
                {analysis && (
                  <View style={isCloudAI ? styles.cloudTag : styles.localEngineTag}>
                    <Text style={isCloudAI ? styles.cloudTagText : styles.localEngineTagText}>
                      {isCloudAI ? 'IA en nube' : 'Motor local'}
                    </Text>
                  </View>
                )}
                {isPremium && isCloudAI && (
                  <View style={styles.proTag}>
                    <Text style={styles.proTagText}>PRO</Text>
                  </View>
                )}
                {showDevProTag && (
                  <View style={styles.devModeTag}>
                    <Text style={styles.devModeTagText}>Modo Prueba</Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerMeta} numberOfLines={1}>
                {analysis?.focus || categoryLabel}
                {analysis
                  ? isCloudAI
                    ? ' · Asistencia en la nube'
                    : ' · Reglas locales en tu equipo'
                  : ''}
              </Text>
            </View>
          </View>

          {analysis && renderVerdictPill(analysis.verdict)}
        </View>
      </View>

      {loading ? (
        renderLoadingSkeleton()
      ) : analysis ? (
        <View style={styles.reportContent}>
          {/* Gate ONLY real cloud-AI reports when user is not Pro; never lock local deterministic rules */}
          {shouldGateCloudReport ? (
            <View style={styles.paywallCard}>
              <View style={styles.paywallHeader}>
                <View style={styles.crownIcon}>
                  <Icon name="award" size={22} color={colors.premium.accent} />
                </View>
                <View style={styles.paywallHeaderCopy}>
                  <Text style={styles.paywallTitle}>SaludAppble Pro</Text>
                  <Text style={styles.paywallSubtitle}>
                    {isFood
                      ? 'Análisis avanzado en la nube para alimentos'
                      : 'Análisis avanzado en la nube para tu piel'}
                  </Text>
                </View>
              </View>

              <View style={styles.featuresList}>
                {premiumFeatures.map((feat, idx) => (
                  <View key={idx} style={styles.featureRow}>
                    <View style={styles.featureIconWrap}>
                      <Icon name={feat.icon} size={14} color={colors.premium.accent} />
                    </View>
                    <Text style={styles.featureTitle}>{feat.title}</Text>
                  </View>
                ))}
              </View>

              {!!paywallNotice && (
                <View style={styles.noticeBanner}>
                  <Text style={styles.noticeText}>{paywallNotice}</Text>
                </View>
              )}

              <PressableScale
                style={[
                  styles.upgradeBtn,
                  (purchasing || subscriptionLoading) && styles.btnDisabled,
                ]}
                onPress={handlePurchase}
                disabled={purchasing || subscriptionLoading}
                accessibilityRole="button"
                accessibilityLabel="Desbloquear SaludAppble Pro"
              >
                {purchasing || subscriptionLoading ? (
                  <ActivityIndicator size="small" color={colors.premium.dark} />
                ) : (
                  <View style={styles.upgradeBtnInner}>
                    <Text style={styles.upgradeBtnText}>Desbloquear Pro</Text>
                    <Text style={styles.upgradePrice}>{priceLabel}</Text>
                  </View>
                )}
              </PressableScale>

              <View style={styles.secondaryPaywallActions}>
                <PressableScale
                  onPress={handleRestore}
                  disabled={restoring || purchasing}
                  style={styles.paywallLinkBtn}
                  accessibilityRole="button"
                >
                  {restoring ? (
                    <ActivityIndicator size="small" color={colors.premium.textLight} />
                  ) : (
                    <Text style={styles.paywallLinkText}>Restaurar</Text>
                  )}
                </PressableScale>

                <Text style={styles.paywallDot}>·</Text>

                <PressableScale
                  onPress={handleManageSubscription}
                  style={styles.paywallLinkBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.paywallLinkText}>Gestionar</Text>
                </PressableScale>
              </View>
            </View>
          ) : (
            <View>
              {/* Concise Executive Summary */}
              {!!analysis.humanExplanation && (
                <View style={styles.summaryCard}>
                  <Text style={styles.summaryText}>
                    {simplifyAnalysisCopy(analysis.humanExplanation)}
                  </Text>
                </View>
              )}

              {/* 2-Column Visual Metric Tiles */}
              {facts.length > 0 && (
                <View style={styles.metricsGrid}>
                  {facts.map((fact, idx) => {
                    const isCleanLabel =
                      fact.label === 'Clean Label' || fact.label === 'Fórmula limpia';
                    const isCriticalAdditives =
                      (fact.label === 'Aditivos Críticos' || fact.label === 'Aditivos críticos') &&
                      criticalList.length > 0 &&
                      !String(fact.value || '').startsWith('0');
                    const isInteractive = isCriticalAdditives || isCleanLabel;
                    const meta = getFactVisualMeta(fact, isCriticalAdditives);
                    const displayLabel = formatFactLabel(fact.label);
                    const displayValue = formatFactValue(fact.label, fact.value);

                    const tileContent = (
                      <>
                        <View style={styles.metricTileTop}>
                          <Text style={styles.metricTileLabel} numberOfLines={1}>
                            {displayLabel}
                          </Text>
                          <Icon
                            name={
                              isCriticalAdditives
                                ? 'chevron-right'
                                : isCleanLabel
                                  ? 'info'
                                  : meta.icon
                            }
                            size={14}
                            color={meta.accent}
                          />
                        </View>
                        <Text
                          style={[
                            styles.metricTileValue,
                            meta.tone !== 'neutral' && { color: meta.accent },
                          ]}
                          numberOfLines={1}
                        >
                          {displayValue}
                        </Text>
                      </>
                    );

                    const tileStyle = [
                      styles.metricTile,
                      isTablet && styles.metricTileTablet,
                      {
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                      },
                    ];

                    if (isInteractive) {
                      return (
                        <PressableScale
                          key={`${fact.label}-${idx}`}
                          scaleTo={0.96}
                          style={tileStyle}
                          onPress={() => {
                            if (isCriticalAdditives) {
                              setCriticalModalVisible(true);
                            } else if (isCleanLabel) {
                              setCleanLabelModalVisible(true);
                            }
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`${displayLabel}: ${displayValue}`}
                        >
                          {tileContent}
                        </PressableScale>
                      );
                    }

                    return (
                      <View key={`${fact.label}-${idx}`} style={tileStyle}>
                        {tileContent}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Concise Insight Cards */}
              {sections.map((section, index) => {
                const isAlert = section.type === 'warning' || section.type === 'bad';
                const isSuccess = section.type === 'success';
                const accentColor = isAlert
                  ? colors.status.error
                  : isSuccess
                    ? colors.status.success
                    : colors.primaryDark;

                return (
                  <View
                    key={index}
                    style={[styles.insightCard, { borderLeftColor: accentColor }]}
                  >
                    <View style={styles.insightHeader}>
                      <Icon name={section.icon || 'info'} size={16} color={accentColor} />
                      <Text
                        style={[
                          styles.insightTitle,
                          isAlert && { color: colors.status.error },
                          isSuccess && { color: colors.primaryDark },
                        ]}
                        numberOfLines={1}
                      >
                        {simplifyAnalysisCopy(section.title)}
                      </Text>
                    </View>
                    <Text style={styles.insightText}>
                      {simplifyAnalysisCopy(section.content)}
                    </Text>
                  </View>
                );
              })}

              {/* Specialist Pill Card */}
              {analysis.professionalAdvice && (
                <View style={styles.specialistCard}>
                  <View style={styles.specialistIcon}>
                    <Icon name="user-check" size={18} color={colors.primaryDark} />
                  </View>
                  <View style={styles.specialistCopy}>
                    <Text style={styles.specialistName} numberOfLines={1}>
                      {analysis.professionalAdvice.specialist}
                    </Text>
                    <Text style={styles.specialistMsg}>
                      {simplifyAnalysisCopy(analysis.professionalAdvice.message)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Alternativas más limpias Carousel (visible to Free & Pro) */}
          {alternatives.length > 0 && (
            <View style={styles.alternativesSection}>
              <View style={styles.alternativesHeader}>
                <Icon name="thumbs-up" size={16} color={colors.primaryDark} />
                <Text style={styles.alternativesTitle}>Alternativas más limpias</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.alternativesScroll}
              >
                {alternatives.map((alt, idx) => (
                  <AlternativeCard
                    key={alt.id || alt.barcode || idx}
                    alt={alt}
                    onPress={() =>
                      navigation.navigate('ProductDetails', {
                        barcode: alt.barcode || alt.id,
                        initialProduct: alt,
                      })
                    }
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {/* Optional non-blocking Pro info card ONLY when real store billing is configured */}
          {!isCloudAI && !isPremium && isBillingAvailable && (
            <View style={styles.optionalProCard}>
              <View style={styles.optionalProTop}>
                <View style={styles.optionalProIcon}>
                  <Icon name="award" size={16} color={colors.premium.accent} />
                </View>
                <View style={styles.optionalProCopy}>
                  <Text style={styles.optionalProTitle}>SaludAppble Pro (opcional)</Text>
                  <Text style={styles.optionalProSubtitle}>
                    El análisis local ya está incluido gratis. Pro apoya el proyecto y desbloquea funciones en la nube cuando estén activas.
                  </Text>
                </View>
              </View>

              {!!paywallNotice && (
                <Text style={styles.optionalProNotice}>{paywallNotice}</Text>
              )}

              <View style={styles.optionalProActions}>
                <PressableScale
                  style={[
                    styles.optionalProBtn,
                    (purchasing || subscriptionLoading) && styles.btnDisabled,
                  ]}
                  onPress={handlePurchase}
                  disabled={purchasing || subscriptionLoading}
                  accessibilityRole="button"
                  accessibilityLabel="Ver planes SaludAppble Pro"
                >
                  {purchasing || subscriptionLoading ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.optionalProBtnText}>
                      Ver planes · {priceLabel}
                    </Text>
                  )}
                </PressableScale>

                <PressableScale
                  onPress={handleRestore}
                  disabled={restoring || purchasing}
                  style={styles.optionalRestoreBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.optionalRestoreText}>
                    {restoring ? 'Verificando...' : 'Restaurar'}
                  </Text>
                </PressableScale>
              </View>
            </View>
          )}

          {/* Subtle Pro Subscription Manage Link */}
          {isPremium && (
            <PressableScale
              style={styles.proManageBtn}
              scaleTo={0.97}
              onPress={handleManageSubscription}
              accessibilityRole="button"
            >
              <Icon name="settings" size={13} color={colors.text.light} />
              <Text style={styles.proManageText}>Gestionar suscripción</Text>
            </PressableScale>
          )}
        </View>
      ) : (
        <PressableScale style={styles.refreshBtn} onPress={handleRetryAnalysis}>
          <Icon name="refresh-cw" size={16} color={colors.white} />
          <Text style={styles.refreshBtnText}>Reintentar análisis</Text>
        </PressableScale>
      )}

      {/* Minimalist Single-Line Footer */}
      <Text style={styles.footerText}>
        Fuente: {formatSourceLabel(product?.source)} · Uso orientativo
      </Text>

      {/* Bottom Sheet Modal: Critical Additives Breakdown */}
      <Modal
        visible={criticalModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCriticalModalVisible(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismissZone}
            onPress={() => setCriticalModalVisible(false)}
          />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Icon name="alert-triangle" size={18} color={colors.status.error} />
                <Text style={styles.sheetTitle}>Aditivos críticos</Text>
              </View>
              <PressableScale
                onPress={() => setCriticalModalVisible(false)}
                scaleTo={0.9}
                style={styles.sheetCloseIcon}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="x" size={18} color={colors.text.secondary} />
              </PressableScale>
            </View>

            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {criticalList.map((item, idx) => {
                const cleanItem = String(item).trim();
                return (
                  <PressableScale
                    key={`${cleanItem}-${idx}`}
                    scaleTo={0.98}
                    style={styles.sheetItemRow}
                    onPress={() => {
                      setCriticalModalVisible(false);
                      navigation.navigate('IngredientDetails', {
                        ingredientName: cleanItem,
                        category: product?.category,
                      });
                    }}
                  >
                    <View style={styles.sheetItemDot} />
                    <Text style={styles.sheetItemText}>{cleanItem}</Text>
                    <Icon name="chevron-right" size={16} color={colors.text.light} />
                  </PressableScale>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Bottom Sheet Modal: Fórmula limpia Concise Info */}
      <Modal
        visible={cleanLabelModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCleanLabelModalVisible(false)}
      >
        <View style={styles.sheetBackdrop}>
          <Pressable
            style={styles.sheetDismissZone}
            onPress={() => setCleanLabelModalVisible(false)}
          />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Icon name="check-circle" size={18} color={colors.status.success} />
                <Text style={styles.sheetTitle}>Fórmula limpia</Text>
              </View>
              <PressableScale
                onPress={() => setCleanLabelModalVisible(false)}
                scaleTo={0.9}
                style={styles.sheetCloseIcon}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="x" size={18} color={colors.text.secondary} />
              </PressableScale>
            </View>
            <Text style={styles.cleanLabelCopy}>
              Lista corta de ingredientes reconocibles, sin los aditivos artificiales ni conservantes críticos que revisa SaludAppble.
            </Text>
            <PressableScale
              style={styles.sheetDoneBtn}
              onPress={() => setCleanLabelModalVisible(false)}
            >
              <Text style={styles.sheetDoneBtnText}>Entendido</Text>
            </PressableScale>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  headerCard: {
    backgroundColor: colors.premium.dark,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    borderRadius: radii.xl,
    marginBottom: spacing.sm + 4,
    ...shadows.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.full,
    backgroundColor: colors.premium.mid,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.22)',
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  headerTitle: {
    ...typography.bodyBold,
    fontSize: 16,
    color: colors.white,
  },
  localEngineTag: {
    backgroundColor: 'rgba(167, 243, 208, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.36)',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.full,
  },
  localEngineTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.premium.textLight,
    letterSpacing: 0.3,
  },
  cloudTag: {
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radii.full,
  },
  cloudTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.premium.accent,
    letterSpacing: 0.3,
  },
  proTag: {
    backgroundColor: colors.premium.accent,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.full,
  },
  proTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: colors.premium.dark,
    letterSpacing: 0.5,
  },
  devModeTag: {
    backgroundColor: 'rgba(167, 243, 208, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radii.full,
  },
  devModeTagText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.premium.textLight,
  },
  headerMeta: {
    ...typography.micro,
    color: colors.premium.textLight,
    marginTop: 2,
  },
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    gap: 4,
  },
  verdictRegular: {
    backgroundColor: 'rgba(167, 243, 208, 0.14)',
    borderColor: 'rgba(167, 243, 208, 0.4)',
  },
  verdictBad: {
    backgroundColor: 'rgba(220, 38, 38, 0.24)',
    borderColor: '#FCA5A5',
  },
  verdictVerified: {
    backgroundColor: 'rgba(22, 163, 74, 0.28)',
    borderColor: '#6EE7B7',
  },
  verdictText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  skeletonWrap: {
    gap: 12,
  },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skeletonTile: {
    flexGrow: 1,
    flexBasis: '46%',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  reportContent: {
    gap: spacing.sm + 4,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.sm + 4,
    ...shadows.sm,
  },
  summaryText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.primary,
    lineHeight: 21,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.sm + 4,
  },
  metricTile: {
    flexGrow: 1,
    flexBasis: '46%',
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    ...shadows.sm,
  },
  metricTileTablet: {
    flexBasis: '23%',
  },
  metricTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6,
  },
  metricTileLabel: {
    ...typography.micro,
    fontSize: 10,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flex: 1,
  },
  metricTileValue: {
    ...typography.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  insightCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderLeftWidth: 3.5,
    ...shadows.sm,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 5,
  },
  insightTitle: {
    ...typography.bodyBold,
    fontSize: 14.5,
    color: colors.text.primary,
    flex: 1,
  },
  insightText: {
    ...typography.body,
    fontSize: 13.5,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  specialistCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 12,
    marginTop: 2,
  },
  specialistIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialistCopy: {
    flex: 1,
  },
  specialistName: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.primaryDark,
  },
  specialistMsg: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 18,
  },
  alternativesSection: {
    marginTop: 2,
  },
  alternativesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: spacing.sm,
  },
  alternativesTitle: {
    ...typography.bodyBold,
    fontSize: 15.5,
    color: colors.text.primary,
  },
  alternativesScroll: {
    paddingRight: spacing.sm,
    gap: 10,
  },
  altCard: {
    width: 224,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  altInfo: {
    flex: 1,
  },
  altBrand: {
    ...typography.micro,
    fontSize: 10,
    color: colors.text.light,
    textTransform: 'uppercase',
  },
  altName: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 2,
    lineHeight: 17,
  },
  altBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  altVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  altVerifiedText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  paywallCard: {
    backgroundColor: colors.premium.dark,
    borderRadius: radii.xl,
    padding: spacing.md + 4,
    ...shadows.md,
  },
  paywallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  crownIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.premium.mid,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  paywallHeaderCopy: {
    flex: 1,
  },
  paywallTitle: {
    ...typography.h3,
    color: colors.white,
  },
  paywallSubtitle: {
    ...typography.caption,
    color: colors.premium.textLight,
    marginTop: 2,
  },
  featuresList: {
    gap: 10,
    marginBottom: spacing.md + 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureIconWrap: {
    width: 28,
    height: 28,
    borderRadius: radii.full,
    backgroundColor: colors.premium.mid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    ...typography.caption,
    fontSize: 14,
    color: colors.white,
    fontWeight: '600',
    flex: 1,
  },
  noticeBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: spacing.sm + 4,
  },
  noticeText: {
    ...typography.micro,
    color: colors.premium.textLight,
    textAlign: 'center',
  },
  upgradeBtn: {
    backgroundColor: colors.premium.accent,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  upgradeBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  upgradeBtnText: {
    ...typography.bodyBold,
    color: colors.premium.dark,
    fontWeight: '800',
  },
  upgradePrice: {
    ...typography.caption,
    color: colors.premium.dark,
    fontWeight: '700',
    opacity: 0.82,
  },
  secondaryPaywallActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: spacing.sm + 4,
  },
  paywallLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  paywallLinkText: {
    ...typography.micro,
    color: colors.premium.textLight,
    fontWeight: '600',
  },
  paywallDot: {
    color: colors.premium.textLight,
    opacity: 0.5,
  },
  optionalProCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...shadows.sm,
  },
  optionalProTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  optionalProIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.premium.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionalProCopy: {
    flex: 1,
  },
  optionalProTitle: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  optionalProSubtitle: {
    ...typography.caption,
    fontSize: 12.5,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 18,
  },
  optionalProNotice: {
    ...typography.micro,
    color: colors.text.secondary,
  },
  optionalProActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionalProBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionalProBtnText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
  },
  optionalRestoreBtn: {
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  optionalRestoreText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  proManageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  proManageText: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '600',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: radii.md,
    ...shadows.sm,
  },
  refreshBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  footerText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetDismissZone: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.md + 4,
    paddingTop: 10,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '72%',
    ...shadows.lg,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 4,
  },
  sheetTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sheetCloseIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetList: {
    maxHeight: 340,
  },
  sheetItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    gap: 10,
  },
  sheetItemDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.status.error,
  },
  sheetItemText: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
    flex: 1,
  },
  cleanLabelCopy: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 21,
    marginBottom: spacing.md + 2,
  },
  sheetDoneBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  sheetDoneBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
});

export default AIAnalysisTab;
