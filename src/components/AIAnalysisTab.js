import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Alert,
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import AIService from '../services/AIService';

const CATEGORY_LABELS = {
  alimento: 'Alimento',
  bebida: 'Bebida',
  suplemento: 'Suplemento',
  higiene: 'Higiene',
  cosmetico: 'Cosmético',
  medicamento: 'Medicamento',
  general: 'Producto',
};

const AlternativeCard = ({ alt, onPress }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <TouchableOpacity
      style={styles.productCard}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ver alternativa ${alt.name}`}
    >
      {alt.image_url && !imgFailed ? (
        <Image
          source={{ uri: alt.image_url }}
          style={styles.productImage}
          resizeMode="contain"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <View style={styles.altImagePlaceholder}>
          <Icon name="package" size={24} color={colors.primary} />
        </View>
      )}
      <View style={styles.productInfo}>
        <Text style={styles.productBrand} numberOfLines={1}>
          {alt.brand || 'SaludAppble'}
        </Text>
        <Text style={styles.productName} numberOfLines={2}>
          {alt.name}
        </Text>
        <View style={styles.altBottomRow}>
          <View style={styles.miniBadge}>
            <Icon name="check-circle" size={10} color={colors.primaryDark} />
            <Text style={styles.miniBadgeText}>Verificado</Text>
          </View>
          <Icon name="chevron-right" size={13} color={colors.primaryDark} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const LockedFeature = ({ icon, title, desc }) => (
  <View style={styles.lockedFeatureItem}>
    <View style={styles.lockedIconBg}>
      <Icon name={icon} size={18} color={colors.premium.dark} />
    </View>
    <View style={styles.lockedFeatureCopy}>
      <Text style={styles.lockedFeatureTitle}>{title}</Text>
      <Text style={styles.lockedFeatureDesc}>{desc}</Text>
    </View>
  </View>
);

const AIAnalysisTab = ({ product }) => {
  const navigation = useNavigation();
  const {
    isPremium,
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
  const [criticalModalVisible, setCriticalModalVisible] = useState(false);

  const profileKey = JSON.stringify(userProfile || {});
  const isFood = ['alimento', 'bebida', 'suplemento'].includes(product?.category);

  const premiumFeatures = isFood
    ? [
        {
          icon: 'activity',
          title: 'Impacto Metabólico',
          desc: 'Evalúa perfil glucémico, sodio y procesamiento.',
        },
        {
          icon: 'alert-triangle',
          title: 'Aditivos Ocultos',
          desc: 'Desglose completo de colorantes y conservantes críticos.',
        },
        {
          icon: 'user-check',
          title: 'Guía Personalizada',
          desc: 'Recomendación alineada con tu Perfil de Salud.',
        },
      ]
    : [
        {
          icon: 'shield',
          title: 'Seguridad de Fórmula',
          desc: 'Detecta parabenos, sulfatos agresivos e irritantes.',
        },
        {
          icon: 'droplet',
          title: 'Compatibilidad Dérmica',
          desc: 'Revisa alérgenos, fragancias y tolerancia cutánea.',
        },
        {
          icon: 'user-check',
          title: 'Guía Dermatológica',
          desc: 'Orientación adaptada a piel sensible o embarazo.',
        },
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
      Alert.alert(
        'Error al analizar',
        'No se pudo completar el diagnóstico en este momento. Inténtalo nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (purchasing || subscriptionLoading) return;
    setPurchasing(true);

    try {
      // 1. Try native RevenueCat Paywall first
      const paywallRes = await presentPaywall();
      if (paywallRes === true || paywallRes?.success) {
        Alert.alert(
          '¡Bienvenido a SaludAppble Pro!',
          'Tu suscripción está activa. Ya tienes acceso completo al análisis profundo.'
        );
        return;
      }
      if (paywallRes?.cancelled) {
        return;
      }

      // 2. Fallback to direct package purchase when offerings are available
      if (Array.isArray(offerings) && offerings.length > 0) {
        const purchaseRes = await purchasePackage(offerings[0]);
        if (purchaseRes === true || purchaseRes?.success) {
          Alert.alert(
            '¡Bienvenido a SaludAppble Pro!',
            'Tu suscripción se activó correctamente.'
          );
          return;
        }
        if (purchaseRes?.cancelled) {
          return;
        }
        Alert.alert(
          'No se pudo completar la compra',
          purchaseRes?.error ||
            'Hubo un inconveniente al procesar el pago en la tienda. Inténtalo nuevamente.'
        );
        return;
      }

      // 3. Honest feedback when store offerings are unavailable (never grant free access)
      Alert.alert(
        'Suscripción no disponible',
        paywallRes?.error ||
          'No pudimos conectar con la tienda de aplicaciones en este momento. Verifica tu conexión o inténtalo más tarde.'
      );
    } catch (_err) {
      Alert.alert(
        'Error de compra',
        'Ocurrió un problema inesperado al iniciar la suscripción. Inténtalo nuevamente.'
      );
    } finally {
      setPurchasing(false);
    }
  };

  const handleRestore = async () => {
    if (restoring || purchasing) return;
    setRestoring(true);

    try {
      const res = await restorePurchases();
      const restored = res === true || res?.isPremium === true;

      if (restored) {
        Alert.alert(
          'Compras restauradas',
          'Tu suscripción a SaludAppble Pro ha sido restaurada con éxito.'
        );
      } else if (res?.error) {
        Alert.alert('Error al restaurar', res.error);
      } else {
        Alert.alert(
          'Sin compras previas',
          'No encontramos una suscripción activa asociada a tu cuenta de la tienda.'
        );
      }
    } catch (_err) {
      Alert.alert(
        'Error al restaurar',
        'No pudimos verificar tus compras en este momento. Inténtalo más tarde.'
      );
    } finally {
      setRestoring(false);
    }
  };

  const handleManageSubscription = async () => {
    try {
      const res = await presentCustomerCenter();
      if (res?.unavailable || res?.error) {
        Alert.alert(
          'Gestionar suscripción',
          'Puedes administrar o cancelar tu suscripción directamente desde los ajustes de tu cuenta en App Store o Google Play.'
        );
      }
    } catch (_err) {
      Alert.alert(
        'Gestionar suscripción',
        'Puedes administrar tu suscripción desde los ajustes de tu cuenta en App Store o Google Play.'
      );
    }
  };

  const renderVerdict = (verdict) => {
    if (!verdict) return null;
    const isBad = verdict.status === 'bad';
    const isVerified = verdict.status === 'verified';

    let containerStyle = styles.verdictRegular;
    let iconName = 'check';
    let accentColor = colors.premium.textLight;

    if (isBad) {
      containerStyle = styles.verdictBad;
      iconName = 'alert-triangle';
      accentColor = '#FCA5A5';
    } else if (isVerified) {
      containerStyle = styles.verdictVerified;
      iconName = 'shield';
      accentColor = '#6EE7B7';
    }

    return (
      <View style={[styles.verdictBadge, containerStyle]}>
        <Icon name={iconName} size={13} color={accentColor} />
        <Text style={[styles.verdictText, { color: accentColor }]}>{verdict.label}</Text>
      </View>
    );
  };

  const primaryOffering = Array.isArray(offerings) && offerings.length > 0 ? offerings[0] : null;
  const priceLabel = primaryOffering?.product?.priceString
    ? `${primaryOffering.product.priceString} / suscripción`
    : 'Consulta planes en la tienda';

  const categoryLabel = CATEGORY_LABELS[product?.category] || 'Producto';
  const criticalList = Array.isArray(analysis?.criticalIngredients)
    ? analysis.criticalIngredients
    : [];
  const alternatives = Array.isArray(analysis?.alternatives) ? analysis.alternatives : [];
  const sections = Array.isArray(analysis?.sections) ? analysis.sections : [];
  const facts = Array.isArray(analysis?.facts) ? analysis.facts : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.iconCircle}>
            <Icon name="cpu" size={22} color={colors.premium.accent} />
          </View>
          <View style={styles.headerTextContainer}>
            <View style={styles.headerTitleRow}>
              <Text style={styles.headerTitle}>Diagnóstico Inteligente</Text>
              {isPremium && (
                <View style={styles.proTag}>
                  <Text style={styles.proTagText}>PRO</Text>
                </View>
              )}
            </View>
            <Text style={styles.headerSubtitle}>
              {analysis?.analysisSource === 'cloud_ai'
                ? `IA SaludAppble · ${categoryLabel}`
                : `Motor SaludAppble · ${categoryLabel}`}
            </Text>
          </View>
        </View>

        {analysis && (
          <View style={styles.headerBottom}>
            <Text style={styles.focusLabel}>
              ENFOQUE: {String(analysis.focus || 'GENERAL').toUpperCase()}
            </Text>
            {renderVerdict(analysis.verdict)}
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Procesando matriz de componentes...</Text>
          <Text style={styles.loadingSubtext}>
            Evaluando ingredientes, aditivos y tu Perfil de Salud
          </Text>
        </View>
      ) : analysis ? (
        <View style={styles.reportContent}>
          {/* Alternativas Saludables — visible to BOTH Free and Pro users */}
          {alternatives.length > 0 && (
            <View style={styles.alternativesCard}>
              <View style={styles.alternativesHeader}>
                <Icon name="thumbs-up" size={18} color={colors.primaryDark} />
                <Text style={styles.alternativesTitle}>Alternativas Saludables</Text>
              </View>
              <Text style={styles.alternativesSubtitle}>
                Opciones verificadas con fórmula más limpia. Toca cualquiera para analizarla:
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.productsScroll}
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

          {/* Conditional: Locked Paywall vs Unlocked Pro Report */}
          {!isPremium ? (
            <View style={styles.lockedContainer}>
              <View style={styles.premiumCard}>
                <View style={styles.crownIcon}>
                  <Icon name="award" size={30} color={colors.premium.accent} />
                </View>

                <Text style={styles.premiumTitle}>SaludAppble Pro</Text>
                <Text style={styles.premiumSubtitle}>
                  {isFood
                    ? 'Desbloquea el impacto real en tu salud y metabolismo'
                    : 'Descubre en profundidad qué aplicas realmente en tu piel'}
                </Text>

                <View style={styles.featuresList}>
                  {premiumFeatures.map((feat, idx) => (
                    <LockedFeature
                      key={idx}
                      icon={feat.icon}
                      title={feat.title}
                      desc={feat.desc}
                    />
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.upgradeBtn, (purchasing || subscriptionLoading) && styles.btnDisabled]}
                  onPress={handlePurchase}
                  disabled={purchasing || subscriptionLoading}
                  activeOpacity={0.85}
                >
                  {purchasing || subscriptionLoading ? (
                    <ActivityIndicator size="small" color={colors.premium.dark} />
                  ) : (
                    <>
                      <Text style={styles.upgradeBtnText}>DESBLOQUEAR PRO</Text>
                      <Text style={styles.upgradePrice}>{priceLabel}</Text>
                    </>
                  )}
                </TouchableOpacity>

                <View style={styles.secondaryPaywallActions}>
                  <TouchableOpacity
                    onPress={handleRestore}
                    disabled={restoring || purchasing}
                    style={styles.paywallLinkBtn}
                  >
                    {restoring ? (
                      <ActivityIndicator size="small" color={colors.premium.textLight} />
                    ) : (
                      <Text style={styles.restoreLinkText}>Restaurar Compras</Text>
                    )}
                  </TouchableOpacity>

                  <Text style={styles.paywallDot}>·</Text>

                  <TouchableOpacity
                    onPress={handleManageSubscription}
                    style={styles.paywallLinkBtn}
                  >
                    <Text style={styles.manageLinkText}>Gestionar Suscripción</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Transparent Sneak Peek */}
              <View style={styles.blurredPreview}>
                <Icon name="lock" size={14} color={colors.text.light} />
                <Text style={styles.sneakPeekText}>
                  Informe completo incluye {sections.length} secciones y {facts.length} indicadores científicos.
                </Text>
              </View>
            </View>
          ) : (
            <View>
              {/* Insights Sections */}
              {sections.map((section, index) => {
                const isAlert = section.type === 'warning' || section.type === 'bad';
                const isSuccess = section.type === 'success';
                const iconColor = isAlert
                  ? colors.status.error
                  : isSuccess
                    ? colors.status.success
                    : colors.primaryDark;

                return (
                  <View
                    key={index}
                    style={[
                      styles.sectionCard,
                      isAlert
                        ? styles.sectionWarning
                        : isSuccess
                          ? styles.sectionSuccess
                          : styles.sectionInfo,
                    ]}
                  >
                    <View style={styles.sectionHeader}>
                      <Icon name={section.icon || 'info'} size={18} color={iconColor} />
                      <Text
                        style={[
                          styles.sectionTitle,
                          isAlert && { color: colors.status.error },
                          isSuccess && { color: colors.primaryDark },
                        ]}
                      >
                        {section.title}
                      </Text>
                    </View>
                    <Text style={styles.sectionText}>{section.content}</Text>
                  </View>
                );
              })}

              {/* Scientific Facts Table */}
              <View style={styles.factsCard}>
                <Text style={styles.cardLabel}>EVIDENCIA Y RESUMEN</Text>

                {!!analysis.humanExplanation && (
                  <View style={styles.humanExplanationBox}>
                    <Text style={styles.humanExplanationText}>
                      {analysis.humanExplanation}
                    </Text>
                  </View>
                )}

                {facts.map((fact, idx) => {
                  const isCleanLabel = fact.label === 'Clean Label';
                  const isCriticalAdditives =
                    fact.label === 'Aditivos Críticos' &&
                    criticalList.length > 0 &&
                    !String(fact.value || '').startsWith('0');

                  return (
                    <View
                      key={`${fact.label}-${idx}`}
                      style={[styles.factRow, idx === facts.length - 1 && styles.factRowLast]}
                    >
                      <View style={styles.factLabelWrap}>
                        <Text style={styles.factLabel}>{fact.label}</Text>
                        {isCleanLabel && (
                          <TouchableOpacity
                            onPress={() =>
                              Alert.alert(
                                '¿Qué es Clean Label?',
                                'Indica que el producto tiene una lista de ingredientes corta, comprensible y libre de los aditivos artificiales complejos más cuestionados.'
                              )
                            }
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            style={styles.infoIconBtn}
                          >
                            <Icon name="info" size={14} color={colors.primaryDark} />
                          </TouchableOpacity>
                        )}
                      </View>

                      <TouchableOpacity
                        style={[
                          styles.factValueContainer,
                          isCriticalAdditives && styles.factValueAlertContainer,
                        ]}
                        disabled={!isCriticalAdditives}
                        onPress={() => setCriticalModalVisible(true)}
                      >
                        <Text
                          style={[
                            styles.factValue,
                            isCriticalAdditives && styles.factValueAlertText,
                          ]}
                        >
                          {fact.value}
                          {isCriticalAdditives ? ' ›' : ''}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>

              {/* Professional Advice */}
              {analysis.professionalAdvice && (
                <View style={styles.proCard}>
                  <View style={styles.proIconBox}>
                    <Icon name="user-check" size={22} color={colors.primaryDark} />
                  </View>
                  <View style={styles.proTextBox}>
                    <Text style={styles.proTitle}>Consulta Recomendada</Text>
                    <Text style={styles.proSpecialist}>
                      {analysis.professionalAdvice.specialist}
                    </Text>
                    <Text style={styles.proMessage}>
                      {analysis.professionalAdvice.message}
                    </Text>
                  </View>
                </View>
              )}

              {/* Manage Subscription quick link for Pro users */}
              <TouchableOpacity
                style={styles.proManageBtn}
                onPress={handleManageSubscription}
              >
                <Icon name="settings" size={14} color={colors.text.secondary} />
                <Text style={styles.proManageText}>Gestionar suscripción Pro</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <TouchableOpacity style={styles.refreshBtn} onPress={handleRetryAnalysis}>
          <Icon name="refresh-cw" size={16} color={colors.white} />
          <Text style={styles.refreshBtnText}>Analizar Producto</Text>
        </TouchableOpacity>
      )}

      {/* Transparent Sources & Non-Medical Disclaimer Footer */}
      <View style={styles.footerNote}>
        <Text style={styles.footerNoteText}>
          Análisis generado con datos públicos ({product?.source || 'Open Food Facts / Open Beauty Facts / OpenFDA'}) y el motor de evaluación SaludAppble. Uso informativo; no sustituye diagnóstico ni consejo médico.
        </Text>
      </View>

      {/* Critical Additives Breakdown Modal */}
      <Modal
        visible={criticalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCriticalModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleWrap}>
                <Icon name="alert-triangle" size={20} color={colors.status.error} />
                <Text style={styles.modalTitle}>Aditivos Críticos Detectados</Text>
              </View>
              <TouchableOpacity
                onPress={() => setCriticalModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Icon name="x" size={20} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalIntro}>
              Estos componentes fueron marcados para tu atención. Toca cualquiera para consultar su ficha detallada:
            </Text>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {criticalList.map((item, idx) => (
                <TouchableOpacity
                  key={`${item}-${idx}`}
                  style={styles.modalItemRow}
                  onPress={() => {
                    setCriticalModalVisible(false);
                    navigation.navigate('IngredientDetails', {
                      ingredientName: String(item).trim(),
                      category: product?.category,
                    });
                  }}
                >
                  <View style={styles.modalItemDot} />
                  <Text style={styles.modalItemText}>{String(item).trim()}</Text>
                  <Icon name="chevron-right" size={16} color={colors.text.light} />
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setCriticalModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Entendido</Text>
            </TouchableOpacity>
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
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  headerCard: {
    backgroundColor: colors.premium.dark,
    padding: spacing.md + 4,
    borderRadius: radii.xl,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.full,
    backgroundColor: colors.premium.mid,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 6,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.25)',
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.white,
    fontSize: 18,
  },
  proTag: {
    backgroundColor: colors.premium.accent,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  proTagText: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.premium.dark,
    letterSpacing: 0.6,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.premium.textLight,
    marginTop: 2,
  },
  headerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.sm + 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    flexWrap: 'wrap',
    gap: 8,
  },
  focusLabel: {
    ...typography.micro,
    color: colors.premium.textLight,
    fontWeight: '700',
    letterSpacing: 1,
  },
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  verdictRegular: {
    backgroundColor: 'rgba(167, 243, 208, 0.14)',
    borderColor: 'rgba(167, 243, 208, 0.45)',
  },
  verdictBad: {
    backgroundColor: 'rgba(220, 38, 38, 0.22)',
    borderColor: '#FCA5A5',
  },
  verdictVerified: {
    backgroundColor: 'rgba(22, 163, 74, 0.25)',
    borderColor: '#6EE7B7',
  },
  verdictText: {
    ...typography.micro,
    fontWeight: '800',
    marginLeft: 5,
  },
  alternativesCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  alternativesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  alternativesTitle: {
    ...typography.h3,
    color: colors.primaryDark,
  },
  alternativesSubtitle: {
    ...typography.caption,
    color: colors.premium.dark,
    marginBottom: spacing.sm + 2,
    lineHeight: 18,
  },
  productsScroll: {
    paddingVertical: 2,
  },
  productCard: {
    width: 136,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.sm + 2,
    marginRight: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  productImage: {
    width: '100%',
    height: 76,
    marginBottom: 8,
    borderRadius: radii.sm,
  },
  altImagePlaceholder: {
    width: '100%',
    height: 76,
    marginBottom: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: {
    flex: 1,
  },
  productBrand: {
    fontSize: 10,
    color: colors.text.light,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  productName: {
    fontSize: 12,
    color: colors.text.primary,
    fontWeight: '600',
    marginTop: 2,
    minHeight: 32,
  },
  altBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  miniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
    gap: 3,
  },
  miniBadgeText: {
    fontSize: 9,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  loadingContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  loadingText: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  loadingSubtext: {
    ...typography.caption,
    color: colors.text.light,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  reportContent: {
    width: '100%',
  },
  lockedContainer: {
    width: '100%',
  },
  premiumCard: {
    backgroundColor: colors.premium.dark,
    width: '100%',
    padding: spacing.lg,
    borderRadius: radii.xl,
    alignItems: 'center',
    ...shadows.lg,
  },
  crownIcon: {
    backgroundColor: colors.premium.mid,
    width: 60,
    height: 60,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
  },
  premiumTitle: {
    ...typography.h2,
    color: colors.white,
    marginBottom: 4,
    textAlign: 'center',
  },
  premiumSubtitle: {
    ...typography.caption,
    color: colors.premium.textLight,
    marginBottom: spacing.md + 4,
    textAlign: 'center',
    lineHeight: 19,
  },
  featuresList: {
    width: '100%',
    marginBottom: spacing.md + 4,
    gap: 10,
  },
  lockedFeatureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    borderRadius: radii.md,
  },
  lockedIconBg: {
    width: 34,
    height: 34,
    borderRadius: radii.full,
    backgroundColor: colors.premium.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  lockedFeatureCopy: {
    flex: 1,
  },
  lockedFeatureTitle: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  lockedFeatureDesc: {
    ...typography.micro,
    color: colors.premium.textLight,
    marginTop: 2,
    lineHeight: 16,
  },
  upgradeBtn: {
    backgroundColor: colors.premium.accent,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    ...shadows.md,
  },
  btnDisabled: {
    opacity: 0.75,
  },
  upgradeBtnText: {
    color: colors.premium.dark,
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 0.8,
  },
  upgradePrice: {
    color: colors.premium.dark,
    fontSize: 11,
    marginTop: 2,
    fontWeight: '700',
    opacity: 0.85,
  },
  secondaryPaywallActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: 10,
  },
  paywallLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  restoreLinkText: {
    ...typography.micro,
    color: colors.premium.textLight,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  paywallDot: {
    color: colors.premium.textLight,
    opacity: 0.5,
  },
  manageLinkText: {
    ...typography.micro,
    color: colors.premium.textLight,
    opacity: 0.85,
  },
  blurredPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  sneakPeekText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  sectionInfo: {
    borderLeftColor: colors.primary,
  },
  sectionSuccess: {
    borderLeftColor: colors.status.success,
    backgroundColor: '#F0FDF4',
  },
  sectionWarning: {
    borderLeftColor: colors.status.error,
    backgroundColor: colors.status.errorBg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs + 4,
    gap: 8,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
  },
  sectionText: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.secondary,
  },
  factsCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  cardLabel: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: spacing.sm + 4,
  },
  humanExplanationBox: {
    backgroundColor: colors.primarySoft,
    padding: spacing.sm + 4,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  humanExplanationText: {
    ...typography.body,
    color: colors.premium.dark,
    lineHeight: 20,
    fontSize: 14,
  },
  factRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  factRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  factLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: spacing.sm,
  },
  factLabel: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.primary,
  },
  infoIconBtn: {
    marginLeft: 6,
  },
  factValueContainer: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  factValueAlertContainer: {
    backgroundColor: colors.status.errorBg,
    borderColor: '#FCA5A5',
  },
  factValue: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  factValueAlertText: {
    color: colors.status.error,
  },
  proCard: {
    flexDirection: 'row',
    backgroundColor: colors.status.infoBg,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  proIconBox: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 4,
    ...shadows.sm,
  },
  proTextBox: {
    flex: 1,
  },
  proTitle: {
    ...typography.micro,
    color: colors.status.info,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  proSpecialist: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: 2,
  },
  proMessage: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 4,
    lineHeight: 19,
  },
  proManageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  proManageText: {
    ...typography.micro,
    color: colors.text.secondary,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  refreshBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: radii.md,
    marginVertical: spacing.md,
    gap: 8,
  },
  refreshBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  footerNote: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  footerNoteText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
    lineHeight: 16,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    maxHeight: '75%',
    ...shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  modalTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
  },
  modalIntro: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  modalList: {
    marginBottom: spacing.md,
  },
  modalItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  modalItemDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.status.error,
    marginRight: 10,
  },
  modalItemText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.primary,
    flex: 1,
  },
  modalCloseBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radii.md,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
});

export default AIAnalysisTab;
