import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import { DEFAULT_PROFILE, PROFILE_OPTIONS } from '../services/ProfileService';
import { useResponsive, PressableScale } from '../utils/responsive';

const SHORT_PROFILE_LABELS = {
  diabetic: 'Diabético',
  hypertensive: 'Bajo en sodio',
  celiac: 'Sin gluten',
  lactoseIntolerant: 'Sin lactosa',
  vegan: 'Vegano',
  sensitiveSkin: 'Piel sensible',
  pregnancy: 'Embarazo',
  athlete: 'Deportista',
};

const FEATURE_HIGHLIGHTS = [
  {
    icon: 'coffee',
    title: 'Alimentos y Bebidas',
    tag: 'Sellos · Aditivos',
    bg: colors.status.successBg,
    color: colors.status.success,
  },
  {
    icon: 'droplet',
    title: 'Cosméticos e Higiene',
    tag: 'INCI · Alérgenos',
    bg: colors.status.infoBg,
    color: colors.status.info,
  },
  {
    icon: 'activity',
    title: 'Suplementos y OTC',
    tag: 'Activos · Pureza',
    bg: colors.status.warningBg,
    color: colors.status.warning,
  },
];

const TRUST_PILLS = [
  {
    icon: 'book-open',
    title: 'Fuentes abiertas',
    meta: 'Open Food Facts · Open Beauty Facts · OpenFDA',
  },
  {
    icon: 'lock',
    title: 'Privacidad local',
    meta: 'Tu perfil e historial viven en tu dispositivo',
  },
];

const TOTAL_STEPS = 3;

const OnboardingScreen = () => {
  const { completeOnboarding } = useApp();
  const { isCompact, isTablet, horizontalPadding, containerStyle } = useResponsive();
  const [step, setStep] = useState(0);
  const [selectedProfile, setSelectedProfile] = useState({ ...DEFAULT_PROFILE });
  const [submitting, setSubmitting] = useState(false);

  const activeCount = Object.values(selectedProfile).filter(Boolean).length;

  const toggleProfileOption = (key) => {
    setSelectedProfile((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleComplete = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await completeOnboarding(selectedProfile);
    } catch (error) {
      if (__DEV__) {
        console.warn('[OnboardingScreen] Error completing onboarding:', error);
      }
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
      setStep((prev) => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep((prev) => prev - 1);
    }
  };

  const onboardingContainer = [
    containerStyle,
    isTablet && styles.tabletContentWrap,
  ];

  const renderStepWelcome = () => (
    <View style={styles.stepContent}>
      <View style={styles.heroBadge}>
        <View style={styles.heroIconCircle}>
          <Feather name="shield" size={34} color={colors.primary} />
        </View>
        <View style={styles.brandPill}>
          <Text style={styles.brandPillText}>SALUDAPPBLE</Text>
        </View>
      </View>

      <Text style={[styles.title, styles.titleCentered, isCompact && styles.titleCompact]}>
        Entiende lo que consumes
      </Text>
      <Text style={[styles.subtitle, styles.subtitleCentered]}>
        Escanea cualquier etiqueta y evalúa sus ingredientes al instante.
      </Text>

      <View style={styles.featureList}>
        {FEATURE_HIGHLIGHTS.map((item) => (
          <View key={item.title} style={styles.featureCard}>
            <View style={[styles.featureIconBox, { backgroundColor: item.bg }]}>
              <Feather name={item.icon} size={19} color={item.color} />
            </View>
            <View style={styles.featureTextWrap}>
              <Text style={styles.featureTitle}>{item.title}</Text>
              <Text style={styles.featureTag}>{item.tag}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const renderStepProfile = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeaderRow}>
        <View style={styles.stepIconSmall}>
          <Feather name="sliders" size={20} color={colors.primary} />
        </View>
        <View style={[styles.countBadge, activeCount > 0 && styles.countBadgeActive]}>
          <Text
            style={[
              styles.countBadgeText,
              activeCount > 0 && styles.countBadgeTextActive,
            ]}
          >
            {activeCount === 0
              ? 'Opcional'
              : `${activeCount} activo${activeCount > 1 ? 's' : ''}`}
          </Text>
        </View>
      </View>

      <Text style={[styles.title, isCompact && styles.titleCompact]}>
        Tu perfil de salud
      </Text>
      <Text style={styles.subtitle}>
        Activa tus filtros para recibir alertas al escanear.
      </Text>

      <View style={styles.profileGrid}>
        {PROFILE_OPTIONS.map((option) => {
          const isSelected = Boolean(selectedProfile[option.key]);
          const shortLabel = SHORT_PROFILE_LABELS[option.key] || option.label;

          return (
            <PressableScale
              key={option.key}
              style={[
                styles.profileChip,
                isSelected && styles.profileChipSelected,
              ]}
              onPress={() => toggleProfileOption(option.key)}
              scaleTo={0.96}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
            >
              <View style={styles.profileChipTop}>
                <View
                  style={[
                    styles.profileChipIcon,
                    isSelected && styles.profileChipIconSelected,
                  ]}
                >
                  <Feather
                    name={option.icon || 'check-circle'}
                    size={16}
                    color={isSelected ? colors.white : colors.primaryDark}
                  />
                </View>

                <View
                  style={[
                    styles.checkDot,
                    isSelected && styles.checkDotSelected,
                  ]}
                >
                  {isSelected && <Feather name="check" size={11} color={colors.white} />}
                </View>
              </View>

              <Text
                style={[
                  styles.profileChipLabel,
                  isSelected && styles.profileChipLabelSelected,
                ]}
                numberOfLines={1}
              >
                {shortLabel}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );

  const renderStepDisclaimer = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepIconLarge}>
        <Feather name="check-circle" size={30} color={colors.primary} />
      </View>

      <Text style={[styles.title, isCompact && styles.titleCompact]}>
        Aviso transparente
      </Text>
      <Text style={styles.subtitle}>
        Información clara de fuentes abiertas, sin reemplazar consejo médico.
      </Text>

      <View style={styles.disclaimerCallout}>
        <View style={styles.disclaimerCalloutHeader}>
          <Feather name="alert-circle" size={16} color={colors.status.warning} />
          <Text style={styles.disclaimerCalloutTitle}>Solo uso orientativo</Text>
        </View>
        <Text style={styles.disclaimerCalloutBody}>
          Verifica siempre la etiqueta física ante alergias o condiciones médicas.
        </Text>
      </View>

      <View style={styles.trustList}>
        {TRUST_PILLS.map((item) => (
          <View key={item.title} style={styles.trustRow}>
            <View style={styles.trustIcon}>
              <Feather name={item.icon} size={17} color={colors.primaryDark} />
            </View>
            <View style={styles.trustTextWrap}>
              <Text style={styles.trustTitle}>{item.title}</Text>
              <Text style={styles.trustMeta} numberOfLines={1}>
                {item.meta}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View
        style={[
          styles.topBar,
          onboardingContainer,
          { paddingHorizontal: horizontalPadding + 4 },
        ]}
      >
        <View style={styles.dotsRow}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.dot,
                index === step && styles.dotActive,
                index < step && styles.dotDone,
              ]}
            />
          ))}
        </View>

        {step < TOTAL_STEPS - 1 ? (
          <PressableScale
            onPress={handleComplete}
            disabled={submitting}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            scaleTo={0.95}
          >
            <Text style={styles.skipText}>Omitir</Text>
          </PressableScale>
        ) : (
          <Text style={styles.stepCounter}>3 / 3</Text>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          onboardingContainer,
          { paddingHorizontal: horizontalPadding + 4 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && renderStepWelcome()}
        {step === 1 && renderStepProfile()}
        {step === 2 && renderStepDisclaimer()}
      </ScrollView>

      <View style={styles.footerOuter}>
        <View
          style={[
            styles.footerInner,
            onboardingContainer,
            { paddingHorizontal: horizontalPadding + 4 },
          ]}
        >
          {step > 0 && (
            <PressableScale
              style={styles.backButton}
              onPress={handleBack}
              disabled={submitting}
              scaleTo={0.96}
              accessibilityRole="button"
              accessibilityLabel="Atrás"
            >
              <Feather name="chevron-left" size={20} color={colors.text.primary} />
            </PressableScale>
          )}

          <PressableScale
            style={[styles.primaryButton, submitting && styles.buttonDisabled]}
            onPress={handleNext}
            disabled={submitting}
            scaleTo={0.98}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {step === TOTAL_STEPS - 1 ? 'Comenzar' : 'Siguiente'}
                </Text>
                <Feather
                  name={step === TOTAL_STEPS - 1 ? 'check' : 'arrow-right'}
                  size={18}
                  color={colors.white}
                />
              </>
            )}
          </PressableScale>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabletContentWrap: {
    maxWidth: 560,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.border,
  },
  dotDone: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dotActive: {
    width: 26,
    backgroundColor: colors.primary,
  },
  skipText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 14,
  },
  stepCounter: {
    ...typography.caption,
    color: colors.text.light,
    fontWeight: '700',
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  stepContent: {
    flex: 1,
  },
  heroBadge: {
    alignItems: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  heroIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: colors.white,
    ...shadows.md,
  },
  brandPill: {
    backgroundColor: colors.premium.dark,
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  brandPillText: {
    ...typography.micro,
    color: colors.premium.textLight,
    fontWeight: '700',
    letterSpacing: 1.3,
  },
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.xs + 2,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  titleCentered: {
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
  },
  subtitleCentered: {
    textAlign: 'center',
  },
  featureList: {
    gap: 10,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  featureIconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md - 2,
  },
  featureTextWrap: {
    flex: 1,
  },
  featureTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
  },
  featureTag: {
    ...typography.micro,
    color: colors.text.secondary,
    marginTop: 2,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  stepIconSmall: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconLarge: {
    width: 60,
    height: 60,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  countBadge: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  countBadgeActive: {
    backgroundColor: colors.primarySoft,
  },
  countBadgeText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 12,
  },
  countBadgeTextActive: {
    color: colors.primaryDark,
  },
  profileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileChip: {
    width: '48.4%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 9,
    ...shadows.sm,
  },
  profileChipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  profileChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileChipIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileChipIconSelected: {
    backgroundColor: colors.primary,
  },
  profileChipLabel: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  profileChipLabelSelected: {
    color: colors.primaryDark,
  },
  checkDot: {
    width: 18,
    height: 18,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkDotSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  disclaimerCallout: {
    backgroundColor: colors.status.warningBg,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: spacing.md,
  },
  disclaimerCalloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 4,
  },
  disclaimerCalloutTitle: {
    ...typography.bodyBold,
    color: '#92400E',
    fontSize: 14,
  },
  disclaimerCalloutBody: {
    ...typography.caption,
    color: '#78350F',
    fontSize: 13,
    lineHeight: 19,
  },
  trustList: {
    gap: 10,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trustIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  trustTextWrap: {
    flex: 1,
  },
  trustTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
  },
  trustMeta: {
    ...typography.micro,
    color: colors.text.secondary,
    marginTop: 2,
  },
  footerOuter: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  footerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: 10,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    gap: 8,
    ...shadows.sm,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 16,
  },
});

export default OnboardingScreen;
