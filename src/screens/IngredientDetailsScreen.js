import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Linking,
  Alert,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import AIService from '../services/AIService';
import WikiService from '../services/WikiService';
import { useResponsive, PressableScale, SkeletonBox } from '../utils/responsive';

const getSafetyMeta = (safety) => {
  switch (safety) {
    case 'good':
      return {
        label: 'Seguro',
        color: colors.status.success,
        bg: colors.status.successBg,
        icon: 'check-circle',
      };
    case 'bad':
      return {
        label: 'Atención',
        color: colors.status.error,
        bg: colors.status.errorBg,
        icon: 'alert-triangle',
      };
    case 'neutral':
      return {
        label: 'Moderado',
        color: colors.status.warning,
        bg: colors.status.warningBg,
        icon: 'info',
      };
    default:
      return {
        label: 'Sin clasificar',
        color: colors.text.secondary,
        bg: colors.surfaceAlt,
        icon: 'help-circle',
      };
  }
};

const GENERIC_FALLBACK_SNIPPETS = [
  'según las indicaciones de la etiqueta',
  'declarado en la etiqueta',
  'componente declarado en la fórmula',
  'sin alertas críticas registradas en nuestra base local',
];

const isGenericBoilerplate = (value) => {
  if (!value) return true;
  const lower = String(value).trim().toLowerCase();
  return GENERIC_FALLBACK_SNIPPETS.some((snippet) => lower.includes(snippet));
};

const InfoSection = ({ title, icon, iconColor = colors.primary, accentBg, children }) => (
  <View style={[styles.section, accentBg && { backgroundColor: accentBg }]}>
    <View style={styles.sectionHeader}>
      <Feather name={icon} size={16} color={iconColor} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    <View>{children}</View>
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
      } else if (Platform.OS !== 'web') {
        Alert.alert('Enlace no disponible', 'No se pudo abrir Wikipedia.');
      }
    } catch (_err) {
      if (Platform.OS !== 'web') {
        Alert.alert('Enlace no disponible', 'No se pudo abrir Wikipedia.');
      }
    }
  };

  return (
    <InfoSection
      title={info.wikiTitle || 'Wikipedia'}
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
        <PressableScale
          style={styles.wikiLinkBtn}
          scaleTo={0.96}
          onPress={handleOpenWiki}
          accessibilityRole="link"
          accessibilityLabel="Abrir artículo en Wikipedia"
        >
          <Text style={styles.wikiLinkText}>Wikipedia</Text>
          <Feather name="external-link" size={13} color={colors.primaryDark} />
        </PressableScale>
      )}
    </InfoSection>
  );
};

const IngredientDetailsScreen = ({ route, navigation }) => {
  const { ingredientName = '', category = 'general' } = route?.params || {};
  const cleanName = String(ingredientName || '').trim();
  const { horizontalPadding, containerStyle } = useResponsive();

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

    // 1. Unified single-source-of-truth lookup (100% parity with chips)
    const localData = AIService.getIngredientDetails(cleanName, category);
    setInfo(localData);

    // 2. Non-blocking Wikipedia reference enrichment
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
          <Feather name="info" size={28} color={colors.text.light} />
        </View>
        <Text style={styles.emptyTitle}>Ingrediente no especificado</Text>
        <PressableScale
          style={styles.backBtn}
          onPress={() => navigation.canGoBack() && navigation.goBack()}
        >
          <Text style={styles.backBtnText}>Volver</Text>
        </PressableScale>
      </View>
    );
  }

  if (!info) {
    return (
      <View style={styles.container}>
        <View
          style={[
            styles.content,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
        >
          <SkeletonBox width="100%" height={148} borderRadius={radii.lg} />
          <SkeletonBox
            width="100%"
            height={110}
            borderRadius={radii.lg}
            style={{ marginTop: spacing.md }}
          />
        </View>
      </View>
    );
  }

  const safetyMeta = getSafetyMeta(info.safety);
  const isUnclassifiedUnknown = !info.isKnown && info.safety === 'unknown';

  const heroDescription = isUnclassifiedUnknown
    ? info.wikiDescription
      ? 'Sin clasificación local todavía.'
      : 'Sin ficha local todavía. Revisa la etiqueta del envase.'
    : info.description;

  const benefitsList = (
    Array.isArray(info.benefits)
      ? info.benefits.filter(Boolean)
      : info.benefits
        ? [String(info.benefits)]
        : []
  ).filter((b) => info.isKnown || !isGenericBoilerplate(b));

  const showDosage =
    !isUnclassifiedUnknown &&
    Boolean(info.dosage) &&
    (info.isKnown || !isGenericBoilerplate(info.dosage));

  const showBenefits = !isUnclassifiedUnknown && benefitsList.length > 0;

  const showRisks =
    !isUnclassifiedUnknown &&
    Boolean(info.risks) &&
    (info.isKnown || !isGenericBoilerplate(info.risks));

  const showSources =
    !isUnclassifiedUnknown &&
    Boolean(info.sources) &&
    (info.isKnown || !isGenericBoilerplate(info.sources));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        containerStyle,
        { paddingHorizontal: horizontalPadding },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Clean Hero Card */}
      <View style={[styles.headerCard, { borderTopColor: safetyMeta.color }]}>
        <View style={styles.pillRow}>
          <View style={[styles.safetyPill, { backgroundColor: safetyMeta.bg }]}>
            <Feather name={safetyMeta.icon} size={12} color={safetyMeta.color} />
            <Text style={[styles.safetyPillText, { color: safetyMeta.color }]}>
              {safetyMeta.label}
            </Text>
          </View>

          {!!info.category && (
            <View style={styles.categoryTag}>
              <Text style={styles.categoryTagText} numberOfLines={1}>
                {info.category}
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.ingredientName}>{info.name || cleanName}</Text>

        {!!heroDescription && (
          <Text style={styles.description}>{heroDescription}</Text>
        )}
      </View>

      {/* Subtle Shimmer Skeleton while Wikipedia loads */}
      {wikiLoading && !info.wikiDescription && (
        <View style={styles.wikiSkeletonCard}>
          <View style={styles.wikiSkeletonHeader}>
            <SkeletonBox width={18} height={18} borderRadius={radii.full} />
            <SkeletonBox width={110} height={14} borderRadius={radii.sm} />
          </View>
          <SkeletonBox width="100%" height={13} borderRadius={radii.sm} />
          <SkeletonBox
            width="92%"
            height={13}
            borderRadius={radii.sm}
            style={{ marginTop: 8 }}
          />
          <SkeletonBox
            width="68%"
            height={13}
            borderRadius={radii.sm}
            style={{ marginTop: 8 }}
          />
        </View>
      )}

      {/* Wikipedia Reference Card */}
      {!!info.wikiDescription && <WikiSection info={info} />}

      {/* Curated / Classified Details (hidden for unclassified unknown ingredients) */}
      {showDosage && (
        <InfoSection title="Dosis" icon="activity">
          <Text style={styles.bodyText}>{info.dosage}</Text>
        </InfoSection>
      )}

      {showBenefits && (
        <InfoSection
          title="Beneficios"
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
                size={14}
                color={colors.status.success}
                style={styles.bulletIcon}
              />
              <Text style={styles.bulletText}>{benefit}</Text>
            </View>
          ))}
        </InfoSection>
      )}

      {showRisks && (
        <InfoSection
          title="Riesgos"
          icon="alert-circle"
          iconColor={info.safety === 'bad' ? colors.status.error : colors.status.warning}
          accentBg={info.safety === 'bad' ? colors.status.errorBg : undefined}
        >
          <Text style={styles.bodyText}>{info.risks}</Text>
        </InfoSection>
      )}

      {showSources && (
        <InfoSection title="Fuentes" icon="layers">
          <Text style={styles.bodyText}>{info.sources}</Text>
        </InfoSection>
      )}

      {/* Minimal 1-Line Footer */}
      <Text style={styles.footerText}>SaludAppble · Info orientativa</Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.md,
    textAlign: 'center',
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
    padding: spacing.md + 2,
    marginBottom: spacing.sm + 4,
    borderTopWidth: 3.5,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.sm + 2,
  },
  safetyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.full,
    gap: 5,
  },
  safetyPillText: {
    ...typography.micro,
    fontWeight: '700',
  },
  categoryTag: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    maxWidth: '65%',
  },
  categoryTagText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  ingredientName: {
    ...typography.h2,
    color: colors.text.primary,
    lineHeight: 28,
  },
  description: {
    ...typography.body,
    fontSize: 14.5,
    color: colors.text.secondary,
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  wikiSkeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  wikiSkeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  wikiImageWrap: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    overflow: 'hidden',
    marginBottom: spacing.sm + 4,
  },
  wikiImage: {
    width: '100%',
    height: 156,
  },
  wikiLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 5,
    marginTop: spacing.sm + 2,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.full,
  },
  wikiLinkText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm + 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: 7,
  },
  sectionTitle: {
    ...typography.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
    flex: 1,
  },
  bodyText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 21,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 7,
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
    lineHeight: 20,
  },
  footerText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});

export default IngredientDetailsScreen;
