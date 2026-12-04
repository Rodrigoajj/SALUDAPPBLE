import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import { DEFAULT_PROFILE, PROFILE_OPTIONS } from '../services/ProfileService';

const FEATURE_HIGHLIGHTS = [
  {
    icon: 'coffee',
    title: 'Alimentos y Bebidas',
    description: 'Sellos nutricionales, azúcares, sodio, aditivos y alérgenos en segundos.',
    bg: colors.status.successBg,
    color: colors.status.success,
  },
  {
    icon: 'droplet',
    title: 'Cosméticos e Higiene',
    description: 'Entiende ingredientes INCI, fragancias, sulfatos y activos para tu piel.',
    bg: colors.status.infoBg,
    color: colors.status.info,
  },
  {
    icon: 'activity',
    title: 'Suplementos y Medicamentos OTC',
    description: 'Revisa principios activos, pureza y advertencias de etiqueta al instante.',
    bg: colors.status.warningBg,
    color: colors.status.warning,
  },
];

const TRANSPARENCY_POINTS = [
  {
    icon: 'book-open',
    title: 'Fuentes públicas abiertas',
    description:
      'Consultamos Open Food Facts, Open Beauty Facts, OpenFDA/DailyMed y Wikipedia para mostrarte información clara.',
  },
  {
    icon: 'lock',
    title: 'Privacidad local primero',
    description:
      'Tu perfil de salud, historial y favoritos permanecen en tu dispositivo. La cámara solo lee códigos de barras localmente.',
  },
  {
    icon: 'info',
    title: 'Verifica siempre el envase',
    description:
      'Las fórmulas pueden cambiar sin aviso. Ante alergias severas o condiciones médicas, revisa la etiqueta física y consulta a un especialista.',
  },
];

const TOTAL_STEPS = 3;

const OnboardingScreen = () => {
  const { completeOnboarding } = useApp();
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
      console.warn('[OnboardingScreen] Error completing onboarding:', error);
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

  const renderStepWelcome = () => (
    <View style={styles.stepContent}>
      <View style={styles.heroBadge}>
        <View style={styles.heroIconCircle}>
          <Feather name="shield" size={38} color={colors.primary} />
        </View>
        <View style={styles.brandPill}>
          <Text style={styles.brandPillText}>SALUDAPPBLE</Text>
        </View>
      </View>

      <Text style={styles.title}>Escanea y entiende lo que consumes</Text>
      <Text style={styles.subtitle}>
        Transparencia instantánea en ingredientes y etiquetas para tomar decisiones más informadas todos los días.
      </Text>

      <View style={styles.featureList}>
        {FEATURE_HIGHLIGHTS.map((item) => (
          <View key={item.title} style={styles.featureCard}>
            <View style={[styles.featureIconBox, { backgroundColor: item.bg }]}>
              <Feather name={item.icon} size={20} color={item.color} />
            </View>
            <View style={styles.featureTextWrap}>
              <Text style={styles.featureTitle}>{item.title}</Text>
              <Text style={styles.featureDescription}>{item.description}</Text>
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
          <Feather name="sliders" size={22} color={colors.primary} />
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>
            {activeCount === 0
              ? 'Opcional'
              : `${activeCount} seleccionado${activeCount > 1 ? 's' : ''}`}
          </Text>
        </View>
      </View>

      <Text style={styles.title}>Personaliza tu Perfil de Salud</Text>
      <Text style={styles.subtitle}>
        Elige tus objetivos o sensibilidades para resaltar alertas relevantes al escanear. Puedes ajustarlo en cualquier momento.
      </Text>

      <View style={styles.profileGrid}>
        {PROFILE_OPTIONS.map((option) => {
          const isSelected = Boolean(selectedProfile[option.key]);
          return (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.profileChip,
                isSelected && styles.profileChipSelected,
              ]}
              onPress={() => toggleProfileOption(option.key)}
              activeOpacity={0.75}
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
                    size={18}
                    color={isSelected ? colors.white : colors.primary}
                  />
                </View>
                <View
                  style={[
                    styles.checkCircle,
                    isSelected && styles.checkCircleSelected,
                  ]}
                >
                  {isSelected && (
                    <Feather name="check" size={12} color={colors.white} />
                  )}
                </View>
              </View>
              <Text
                style={[
                  styles.profileChipLabel,
                  isSelected && styles.profileChipLabelSelected,
                ]}
              >
                {option.label}
              </Text>
              {Boolean(option.description) && (
                <Text style={styles.profileChipDesc} numberOfLines={2}>
                  {option.description}
                </Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderStepDisclaimer = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepIconLarge}>
        <Feather name="check-circle" size={34} color={colors.primary} />
      </View>

      <Text style={styles.title}>Transparencia y Aviso Importante</Text>
      <Text style={styles.subtitle}>
        Queremos que sepas exactamente cómo funciona SaludAppble y de dónde vienen los datos que consultas.
      </Text>

      <View style={styles.disclaimerCallout}>
        <View style={styles.disclaimerCalloutHeader}>
          <Feather name="alert-circle" size={18} color={colors.status.warning} />
          <Text style={styles.disclaimerCalloutTitle}>Uso informativo</Text>
        </View>
        <Text style={styles.disclaimerCalloutBody}>
          SaludAppble usa fuentes públicas como Open Food Facts, Open Beauty Facts y OpenFDA/DailyMed y no reemplaza consejo médico.
        </Text>
      </View>

      <View style={styles.transparencyList}>
        {TRANSPARENCY_POINTS.map((point) => (
          <View key={point.title} style={styles.transparencyRow}>
            <View style={styles.transparencyIcon}>
              <Feather name={point.icon} size={18} color={colors.primaryDark} />
            </View>
            <View style={styles.transparencyTextWrap}>
              <Text style={styles.transparencyTitle}>{point.title}</Text>
              <Text style={styles.transparencyDesc}>{point.description}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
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
          <TouchableOpacity
            onPress={handleComplete}
            disabled={submitting}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.skipText}>Omitir</Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.stepCounter}>Paso 3 de 3</Text>
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && renderStepWelcome()}
        {step === 1 && renderStepProfile()}
        {step === 2 && renderStepDisclaimer()}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            disabled={submitting}
            activeOpacity={0.75}
          >
            <Feather name="chevron-left" size={20} color={colors.text.primary} />
            <Text style={styles.backButtonText}>Atrás</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.backSpacer} />
        )}

        <TouchableOpacity
          style={[styles.primaryButton, submitting && styles.buttonDisabled]}
          onPress={handleNext}
          disabled={submitting}
          activeOpacity={0.85}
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
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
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
    ...typography.bodyBold,
    color: colors.text.secondary,
    fontSize: 15,
  },
  stepCounter: {
    ...typography.caption,
    color: colors.text.light,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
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
    width: 84,
    height: 84,
    borderRadius: 42,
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
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: radii.full,
  },
  brandPillText: {
    ...typography.micro,
    color: colors.premium.textLight,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 23,
    marginBottom: spacing.lg,
  },
  featureList: {
    gap: 12,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  featureIconBox: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  featureTextWrap: {
    flex: 1,
  },
  featureTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    marginBottom: 3,
  },
  featureDescription: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  stepIconSmall: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconLarge: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  countBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  countBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  profileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileChip: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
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
    marginBottom: spacing.sm,
  },
  profileChipIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileChipIconSelected: {
    backgroundColor: colors.primary,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkCircleSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  profileChipLabel: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    marginBottom: 3,
  },
  profileChipLabelSelected: {
    color: colors.primaryDark,
  },
  profileChipDesc: {
    ...typography.micro,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  disclaimerCallout: {
    backgroundColor: colors.status.warningBg,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: spacing.lg,
  },
  disclaimerCalloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  disclaimerCalloutTitle: {
    ...typography.bodyBold,
    color: '#92400E',
    fontSize: 15,
  },
  disclaimerCalloutBody: {
    ...typography.body,
    color: '#78350F',
    fontSize: 14,
    lineHeight: 21,
  },
  transparencyList: {
    gap: 12,
  },
  transparencyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  transparencyIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  transparencyTextWrap: {
    flex: 1,
  },
  transparencyTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    marginBottom: 2,
  },
  transparencyDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    gap: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    gap: 4,
  },
  backButtonText: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
  },
  backSpacer: {
    width: 1,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 15,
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
