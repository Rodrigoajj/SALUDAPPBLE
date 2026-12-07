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
    title: 'Alimentos y bebidas',
    tag: 'Sellos MINSAL · Aditivos e ingredientes',
    bg: colors.status.successBg,
    color: colors.status.success,
  },
  {
    icon: 'droplet',
    title: 'Cuidado personal y cosméticos',
    tag: 'Ingredientes · Posibles irritantes y alérgenos',
    bg: colors.status.infoBg,
    color: colors.status.info,
  },
  {
    icon: 'activity',
    title: 'Suplementos',
    tag: 'Fórmula limpia · Alertas según tus preferencias',
    bg: colors.status.warningBg,
    color: colors.status.warning,
  },
];

const TOTAL_STEPS = 2;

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

  const handleGoToPreferences = () => {
    setStep(1);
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
        Escanea alimentos y productos de cuidado personal para entender sus ingredientes en segundos.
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

      <View style={styles.privacyInlineNote}>
        <Feather name="lock" size={14} color={colors.primaryDark} />
        <Text style={styles.privacyInlineText}>
          Privacidad local: tu historial y preferencias viven solo en tu equipo.
        </Text>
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
        Tus preferencias
      </Text>
      <Text style={styles.subtitle}>
        Elige qué ingredientes quieres vigilar al escanear. Puedes ajustarlo cuando quieras en Ajustes.
      </Text>

      <View style={styles.orientativeInlineNote}>
        <Feather name="info" size={15} color={colors.primaryDark} style={styles.orientativeIcon} />
        <Text style={styles.orientativeInlineText}>
          Uso orientativo con información de bases públicas; ante alergias o condiciones médicas, revisa siempre la etiqueta del envase.
        </Text>
      </View>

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

      <View style={styles.privacyInlineNote}>
        <Feather name="lock" size={14} color={colors.primaryDark} />
        <Text style={styles.privacyInlineText}>
          Se guarda solo en tu equipo y nunca se comparte con terceros.
        </Text>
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
          {Array.from({ length: TOTAL_STEPS }).map((_, index) => (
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

        <PressableScale
          onPress={handleComplete}
          disabled={submitting}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          scaleTo={0.95}
          accessibilityRole="button"
          accessibilityLabel="Omitir y empezar"
        >
          <Text style={styles.skipText}>Omitir</Text>
        </PressableScale>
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
      </ScrollView>

      <View style={styles.footerOuter}>
        {step === 0 ? (
          <View
            style={[
              styles.footerStacked,
              onboardingContainer,
              { paddingHorizontal: horizontalPadding + 4 },
            ]}
          >
            <PressableScale
              style={[styles.primaryButtonFull, submitting && styles.buttonDisabled]}
              onPress={handleComplete}
              disabled={submitting}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel="Empezar a escanear"
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <>
                  <Feather name="camera" size={18} color={colors.white} />
                  <Text style={styles.primaryButtonText}>Empezar a escanear</Text>
                </>
              )}
            </PressableScale>

            <PressableScale
              style={styles.secondaryFooterBtn}
              onPress={handleGoToPreferences}
              disabled={submitting}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel="Personalizar alertas opcionales"
            >
              <Feather name="sliders" size={15} color={colors.primaryDark} />
              <Text style={styles.secondaryFooterBtnText}>
                Personalizar alertas (opcional)
              </Text>
            </PressableScale>
          </View>
        ) : (
          <View
            style={[
              styles.footerInner,
              onboardingContainer,
              { paddingHorizontal: horizontalPadding + 4 },
            ]}
          >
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

            <PressableScale
              style={[styles.primaryButton, submitting && styles.buttonDisabled]}
              onPress={handleComplete}
              disabled={submitting}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel="Empezar a escanear"
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <>
                  <Text style={styles.primaryButtonText}>
                    {activeCount > 0 ? 'Guardar y empezar' : 'Empezar a escanear'}
                  </Text>
                  <Feather name="arrow-right" size={18} color={colors.white} />
                </>
              )}
            </PressableScale>
          </View>
        )}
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
  privacyInlineNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: spacing.md + 2,
    paddingHorizontal: spacing.sm,
  },
  privacyInlineText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontSize: 12,
    flexShrink: 1,
    lineHeight: 17,
  },
  orientativeInlineNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  orientativeIcon: {
    marginTop: 1,
  },
  orientativeInlineText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  footerOuter: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  footerStacked: {
    paddingVertical: spacing.md,
    gap: 8,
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
  primaryButtonFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    height: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    gap: 8,
    ...shadows.sm,
  },
  secondaryFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    gap: 7,
  },
  secondaryFooterBtnText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 14,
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
