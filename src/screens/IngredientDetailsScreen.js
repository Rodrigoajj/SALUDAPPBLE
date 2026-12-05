import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import AIService from '../services/AIService';
import WikiService from '../services/WikiService';

const getSafetyMeta = (safety) => {
  switch (safety) {
    case 'good':
      return {
        label: 'Seguro / Beneficioso',
        color: colors.status.success,
        bg: colors.status.successBg,
        icon: 'check-circle',
      };
    case 'bad':
      return {
        label: 'Precaución / Evitar',
        color: colors.status.error,
        bg: colors.status.errorBg,
        icon: 'alert-triangle',
      };
    case 'neutral':
      return {
        label: 'Uso moderado / Neutro',
        color: colors.status.warning,
        bg: colors.status.warningBg,
        icon: 'info',
      };
    default:
      return {
        label: 'En evaluación',
        color: colors.status.info,
        bg: colors.status.infoBg,
        icon: 'help-circle',
      };
  }
};

const InfoSection = ({ title, icon, iconColor = colors.primary, accentBg, children }) => (
  <View style={[styles.section, accentBg && { backgroundColor: accentBg }]}>
    <View style={styles.sectionHeader}>
      <Feather name={icon} size={18} color={iconColor} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    <View style={styles.sectionContent}>{children}</View>
  </View>
);

const WikiSection = ({ info }) => {
  const [imageError, setImageError] = useState(false);

  const handleOpenWiki = async () => {
    if (!info?.wikiUrl) return;
    try {
      const canOpen = await Linking.canOpenURL(info.wikiUrl);
      if (canOpen) {
        await Linking.openURL(info.wikiUrl);
      } else {
        Alert.alert(
          'Enlace no disponible',
          'No se pudo abrir el artículo en el navegador de este dispositivo.'
        );
      }
    } catch (_err) {
      Alert.alert(
        'No se pudo abrir el enlace',
        'Ocurrió un problema al abrir el artículo de Wikipedia.'
      );
    }
  };

  return (
    <InfoSection
      title={info.wikiTitle ? `Referencia: ${info.wikiTitle}` : 'Referencia Wikipedia'}
      icon="book-open"
      iconColor={colors.status.info}
    >
      {info.wikiImage && !imageError && (
        <View style={styles.wikiImageWrap}>
          <Image
            source={{ uri: info.wikiImage }}
            style={styles.wikiImage}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        </View>
      )}
      <Text style={styles.bodyText}>{info.wikiDescription}</Text>
      {!!info.wikiUrl && (
        <TouchableOpacity
          style={styles.wikiLinkBtn}
          onPress={handleOpenWiki}
          activeOpacity={0.75}
        >
          <Text style={styles.wikiLinkText}>Fuente: Wikipedia</Text>
          <Feather name="external-link" size={13} color={colors.primaryDark} />
        </TouchableOpacity>
      )}
    </InfoSection>
  );
};

const IngredientDetailsScreen = ({ route, navigation }) => {
  const { ingredientName = '', category = 'general' } = route?.params || {};
  const cleanName = String(ingredientName || '').trim();

  const [info, setInfo] = useState(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    navigation.setOptions({
      title: cleanName || 'Ingrediente',
    });

    if (!cleanName) {
      setInfo(null);
      setWikiLoading(false);
      return () => {
        isMounted = false;
      };
    }

    // 1. Immediate unified ingredient classification lookup (guaranteed 100% parity with chips)
    const localData = AIService.getIngredientDetails(cleanName, category);
    setInfo(localData);

    // 2. Async Wikipedia enrichment with unmount guard
    setWikiLoading(true);
    WikiService.getIngredientDescription(cleanName)
      .then((wikiData) => {
        if (!isMounted || !wikiData) return;
        setInfo((prev) =>
          prev
            ? {
                ...prev,
                wikiDescription: wikiData.description,
                wikiImage: wikiData.image,
                wikiUrl: wikiData.pageUrl,
                wikiTitle: wikiData.title,
              }
            : prev
        );
      })
      .catch(() => {
        // Ignore Wikipedia lookup failures cleanly
      })
      .finally(() => {
        if (isMounted) {
          setWikiLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [cleanName, category, navigation]);

  if (!cleanName) {
    return (
      <View style={[styles.container, styles.center]}>
        <View style={styles.emptyIconCircle}>
          <Feather name="info" size={32} color={colors.text.light} />
        </View>
        <Text style={styles.emptyTitle}>Ingrediente no especificado</Text>
        <Text style={styles.emptySubtitle}>
          Selecciona un ingrediente desde la ficha de un producto para ver su análisis.
        </Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.canGoBack() && navigation.goBack()}
        >
          <Text style={styles.backBtnText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!info) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Analizando ingrediente...</Text>
      </View>
    );
  }

  const safetyMeta = getSafetyMeta(info.safety);
  const benefitsList = Array.isArray(info.benefits)
    ? info.benefits.filter(Boolean)
    : info.benefits
      ? [String(info.benefits)]
      : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Card */}
      <View style={[styles.headerCard, { borderTopColor: safetyMeta.color }]}>
        <View style={styles.headerTop}>
          <View style={[styles.iconBadge, { backgroundColor: safetyMeta.bg }]}>
            <Feather name={safetyMeta.icon} size={28} color={safetyMeta.color} />
          </View>

          <View style={styles.headerCopy}>
            <Text style={styles.ingredientName}>{info.name || cleanName}</Text>
            {!!info.category && (
              <Text style={styles.ingredientCategory}>{info.category}</Text>
            )}
            <View style={[styles.safetyPill, { backgroundColor: safetyMeta.bg }]}>
              <View style={[styles.safetyDot, { backgroundColor: safetyMeta.color }]} />
              <Text style={[styles.safetyPillText, { color: safetyMeta.color }]}>
                {safetyMeta.label}
              </Text>
            </View>
          </View>
        </View>

        {!!info.description && (
          <Text style={styles.description}>{info.description}</Text>
        )}
      </View>

      {/* Non-blocking Wikipedia Enrichment Indicator */}
      {wikiLoading && !info.wikiDescription && (
        <View style={styles.wikiLoadingBanner}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.wikiLoadingText}>
            Buscando referencia complementaria en Wikipedia...
          </Text>
        </View>
      )}

      {/* Wikipedia Card */}
      {!!info.wikiDescription && <WikiSection info={info} />}

      {/* Dosage */}
      {!!info.dosage && (
        <InfoSection title="Dosis y Uso Recomendado" icon="activity">
          <Text style={styles.bodyText}>{info.dosage}</Text>
        </InfoSection>
      )}

      {/* Benefits Bullets */}
      {benefitsList.length > 0 && (
        <InfoSection
          title="Beneficios Principales"
          icon="thumbs-up"
          iconColor={colors.status.success}
        >
          {benefitsList.map((benefit, idx) => (
            <View
              key={idx}
              style={[
                styles.bulletRow,
                idx === benefitsList.length - 1 && { marginBottom: 0 },
              ]}
            >
              <Feather
                name="check"
                size={15}
                color={colors.status.success}
                style={styles.bulletIcon}
              />
              <Text style={styles.bulletText}>{benefit}</Text>
            </View>
          ))}
        </InfoSection>
      )}

      {/* Risks & Precautions */}
      {!!info.risks && (
        <InfoSection
          title="Riesgos y Precauciones"
          icon="alert-circle"
          iconColor={info.safety === 'bad' ? colors.status.error : colors.status.warning}
          accentBg={info.safety === 'bad' ? colors.status.errorBg : undefined}
        >
          <Text style={styles.bodyText}>{info.risks}</Text>
        </InfoSection>
      )}

      {/* Common Sources */}
      {!!info.sources && (
        <InfoSection title="Fuentes Comunes" icon="layers">
          <Text style={styles.bodyText}>{info.sources}</Text>
        </InfoSection>
      )}

      {/* Medical Disclaimer */}
      <View style={styles.disclaimerBox}>
        <Feather name="shield" size={15} color={colors.text.light} style={styles.disclaimerIcon} />
        <Text style={styles.disclaimerText}>
          Información educativa compilada por SaludAppble. No sustituye el diagnóstico ni la recomendación de un profesional de la salud.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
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
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  backBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  backBtnText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  headerCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md + 4,
    marginBottom: spacing.md,
    borderTopWidth: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.md,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  headerCopy: {
    flex: 1,
  },
  ingredientName: {
    ...typography.h2,
    color: colors.text.primary,
    lineHeight: 26,
  },
  ingredientCategory: {
    ...typography.micro,
    color: colors.text.light,
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: 3,
  },
  safetyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    marginTop: spacing.sm,
    gap: 6,
  },
  safetyDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
  },
  safetyPillText: {
    ...typography.micro,
    fontWeight: '700',
  },
  description: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 23,
  },
  wikiLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  wikiLoadingText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  wikiImageWrap: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.sm + 4,
  },
  wikiImage: {
    width: '100%',
    height: 160,
  },
  wikiLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 5,
    marginTop: spacing.sm + 2,
    paddingVertical: 4,
  },
  wikiLinkText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm + 2,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: 8,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text.primary,
    flex: 1,
  },
  sectionContent: {
    paddingTop: 2,
  },
  bodyText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 22,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  bulletIcon: {
    marginTop: 3,
    marginRight: 8,
  },
  bulletText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    flex: 1,
    lineHeight: 21,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginTop: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
  },
  disclaimerIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  disclaimerText: {
    ...typography.micro,
    color: colors.text.light,
    flex: 1,
    lineHeight: 17,
  },
});

export default IngredientDetailsScreen;
