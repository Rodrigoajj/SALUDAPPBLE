import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
  Alert,
  Switch,
  Platform,
  ActivityIndicator,
  Share,
} from 'react-native';
import Constants from 'expo-constants';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import { PROFILE_OPTIONS } from '../services/ProfileService';
import RevenueCatService from '../services/RevenueCatService';
import TelemetryService from '../services/TelemetryService';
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

const showFeedback = (title, message) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

const SettingsScreen = ({ navigation }) => {
  const {
    isPremium,
    isDevProMode,
    setDevProMode,
    subscriptionLoading,
    presentPaywall,
    restorePurchases,
    presentCustomerCenter,
    userProfile,
    updateProfile,
  } = useApp();

  const { horizontalPadding, containerStyle } = useResponsive();
  const [actionLoading, setActionLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [devToggleBusy, setDevToggleBusy] = useState(false);
  const [coverageSummary, setCoverageSummary] = useState(null);
  const [resettingCoverage, setResettingCoverage] = useState(false);
  const isStoreConfigured = Boolean(RevenueCatService.isStoreConfigured);
  const isSentryConfigured = Boolean(TelemetryService.isSentryConfigured);
  const isAnalyticsConfigured = Boolean(TelemetryService.isAnalyticsConfigured);

  const refreshCoverageSummary = useCallback(async () => {
    try {
      const next = await TelemetryService.getCoverageSummary();
      setCoverageSummary(next);
    } catch (_err) {
      // Keep previous summary
    }
  }, []);

  useEffect(() => {
    refreshCoverageSummary();
    const unsubscribeSummary = TelemetryService.addSummaryListener((next) => {
      setCoverageSummary(next);
    });
    const unsubscribeFocus =
      navigation && typeof navigation.addListener === 'function'
        ? navigation.addListener('focus', refreshCoverageSummary)
        : null;

    return () => {
      unsubscribeSummary();
      if (typeof unsubscribeFocus === 'function') {
        unsubscribeFocus();
      }
    };
  }, [navigation, refreshCoverageSummary]);

  const handleShareCoverageReport = async () => {
    try {
      const fresh = await TelemetryService.getCoverageSummary();
      setCoverageSummary(fresh);
      const report = TelemetryService.formatCoverageReport(fresh);

      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(report);
          showFeedback('Reporte copiado', 'El reporte de cobertura local se copió al portapapeles.');
        } else {
          showFeedback('Reporte de cobertura', report);
        }
        return;
      }

      await Share.share({
        title: 'Reporte de cobertura SaludAppble',
        message: report,
      });
    } catch (_err) {
      // Share dismissed or unavailable
    }
  };

  const performResetCoverage = async () => {
    if (resettingCoverage) return;
    setResettingCoverage(true);
    try {
      const cleared = await TelemetryService.resetCoverageSummary();
      setCoverageSummary(cleared);
    } catch (_err) {
      showFeedback('Error', 'No se pudieron reiniciar los contadores locales.');
    } finally {
      setResettingCoverage(false);
    }
  };

  const handleResetCoverage = () => {
    if (resettingCoverage) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.confirm) {
      if (
        window.confirm(
          '¿Reiniciar los contadores locales de cobertura y la lista de códigos no encontrados?'
        )
      ) {
        performResetCoverage();
      }
      return;
    }

    Alert.alert(
      'Reiniciar contadores',
      'Se borrarán los contadores locales de cobertura y los códigos no encontrados registrados en este dispositivo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reiniciar',
          style: 'destructive',
          onPress: performResetCoverage,
        },
      ]
    );
  };

  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const buildNumber =
    Platform.OS === 'ios'
      ? Constants.expoConfig?.ios?.buildNumber || '1'
      : String(Constants.expoConfig?.android?.versionCode || 1);

  const activeProfileCount = useMemo(() => {
    if (!userProfile) return 0;
    return PROFILE_OPTIONS.filter((opt) => Boolean(userProfile[opt.key])).length;
  }, [userProfile]);

  const openUrl = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showFeedback('No se pudo abrir el enlace', url);
      }
    } catch (error) {
      showFeedback('Error', `No se pudo abrir: ${url}`);
    }
  };

  const handleUpgrade = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const result = await presentPaywall();
      if (result?.success) {
        showFeedback(
          'SaludAppble Pro activo',
          'Tu suscripción SaludAppble Pro está activa en esta cuenta.'
        );
      } else if (result?.cancelled) {
        // User dismissed paywall cleanly
      } else if (result?.unavailable) {
        showFeedback(
          'No disponible aquí',
          'El escaneo, análisis local de ingredientes y alternativas ya están incluidos gratis. Las suscripciones Pro solo se gestionan desde la app instalada en App Store o Google Play.'
        );
      } else if (result?.error) {
        showFeedback('No se pudo abrir', result.error);
      }
    } catch (error) {
      showFeedback('Error', 'No se pudieron abrir las opciones de suscripción.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleManageSubscription = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const result = await presentCustomerCenter();
      if (result?.unavailable) {
        showFeedback(
          'Gestionar suscripción',
          'Administra tu plan desde los ajustes de App Store o Google Play.'
        );
      } else if (result && result.success === false && result.error) {
        showFeedback('No se pudo abrir', result.error);
      }
    } catch (error) {
      showFeedback(
        'Gestionar suscripción',
        'Administra tu plan desde App Store o Google Play.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestorePurchases = async () => {
    if (restoring) return;
    setRestoring(true);
    try {
      const result = await restorePurchases();
      const restoredActive =
        result === true || (Boolean(result?.success) && Boolean(result?.isPremium));

      if (restoredActive) {
        showFeedback('Compras restauradas', 'Tu plan SaludAppble Pro está activo.');
      } else if (result?.error) {
        showFeedback('No se pudo restaurar', result.error);
      } else {
        showFeedback('Sin compras activas', 'No encontramos una suscripción activa.');
      }
    } catch (error) {
      showFeedback('Error', 'No se pudieron restaurar tus compras.');
    } finally {
      setRestoring(false);
    }
  };

  const handleToggleDevPro = async (nextValue) => {
    if (!__DEV__ || devToggleBusy || typeof setDevProMode !== 'function') return;
    setDevToggleBusy(true);
    try {
      await setDevProMode(Boolean(nextValue));
    } catch (error) {
      if (__DEV__) {
        console.warn('[SettingsScreen] Error toggling dev Pro mode:', error);
      }
    } finally {
      setDevToggleBusy(false);
    }
  };

  const handleToggleProfile = (key, nextValue) => {
    updateProfile({ [key]: nextValue });
  };

  const renderLinkRow = ({
    icon,
    title,
    rightValue,
    onPress,
    isLast = false,
    showChevron = true,
  }) => {
    const content = (
      <>
        <View style={styles.rowIconWrap}>
          <Feather name={icon} size={17} color={colors.primaryDark} />
        </View>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {Boolean(rightValue) && (
          <Text style={styles.rowRightValue} numberOfLines={1}>
            {rightValue}
          </Text>
        )}
        {showChevron && <Feather name="chevron-right" size={17} color={colors.text.light} />}
      </>
    );

    if (!onPress) {
      return (
        <View style={[styles.rowItem, !isLast && styles.rowBorder]}>
          {content}
        </View>
      );
    }

    return (
      <PressableScale
        style={[styles.rowItem, !isLast && styles.rowBorder]}
        onPress={onPress}
        scaleTo={0.985}
      >
        {content}
      </PressableScale>
    );
  };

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
      {/* Suscripción */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Suscripción</Text>

        <View style={[styles.subCard, isPremium && styles.subCardPremium]}>
          <View style={styles.subCardHeader}>
            <View
              style={[
                styles.subIconCircle,
                isPremium && styles.subIconCirclePremium,
              ]}
            >
              <Feather
                name={isPremium ? 'award' : 'star'}
                size={21}
                color={isPremium ? colors.premium.accent : colors.primary}
              />
            </View>
            <View style={styles.subHeaderText}>
              <View style={styles.subStatusRow}>
                <Text style={[styles.subTitle, isPremium && styles.subTitlePremium]}>
                  {isPremium ? 'SaludAppble Pro' : 'Plan Gratuito'}
                </Text>
                {subscriptionLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={isPremium ? colors.premium.textLight : colors.primary}
                  />
                ) : (
                  isPremium && (
                    <View style={styles.activeProPill}>
                      <Text style={styles.activeProPillText}>
                        {__DEV__ && isDevProMode ? 'PRUEBA' : 'ACTIVO'}
                      </Text>
                    </View>
                  )
                )}
              </View>
              <Text style={[styles.subSubtitle, isPremium && styles.subSubtitlePremium]}>
                {isPremium
                  ? 'Plan Pro activo: acceso prioritario a funciones avanzadas en la nube cuando estén disponibles y apoyo continuo al proyecto.'
                  : isStoreConfigured
                    ? 'Escaneo, análisis local de ingredientes y alternativas son gratis. Pro suma funciones avanzadas en la nube y apoya el proyecto.'
                    : 'Escaneo, análisis local de ingredientes, perfil de salud y alternativas ya están disponibles sin costo en tu dispositivo.'}
              </Text>
            </View>
          </View>

          <PressableScale
            style={[
              styles.subPrimaryBtn,
              isPremium && styles.subPrimaryBtnPremium,
              actionLoading && styles.btnDisabled,
            ]}
            onPress={isPremium ? handleManageSubscription : handleUpgrade}
            disabled={actionLoading}
            scaleTo={0.97}
          >
            {actionLoading ? (
              <ActivityIndicator
                size="small"
                color={isPremium ? colors.premium.dark : colors.white}
              />
            ) : (
              <>
                <Feather
                  name={isPremium ? 'credit-card' : 'zap'}
                  size={16}
                  color={isPremium ? colors.premium.dark : colors.white}
                />
                <Text
                  style={[
                    styles.subPrimaryBtnText,
                    isPremium && styles.subPrimaryBtnTextPremium,
                  ]}
                >
                  {isPremium
                    ? 'Gestionar Suscripción'
                    : isStoreConfigured
                      ? 'Mejorar a Pro'
                      : 'Ver SaludAppble Pro'}
                </Text>
              </>
            )}
          </PressableScale>

          <PressableScale
            style={[
              styles.restoreBtn,
              isPremium && styles.restoreBtnPremium,
            ]}
            onPress={handleRestorePurchases}
            disabled={restoring}
            scaleTo={0.98}
          >
            {restoring ? (
              <ActivityIndicator
                size="small"
                color={isPremium ? colors.premium.textLight : colors.primaryDark}
              />
            ) : (
              <Feather
                name="refresh-cw"
                size={13}
                color={isPremium ? colors.premium.textLight : colors.primaryDark}
              />
            )}
            <Text
              style={[
                styles.restoreBtnText,
                isPremium && styles.restoreBtnTextPremium,
              ]}
            >
              {restoring ? 'Restaurando...' : 'Restaurar Compras'}
            </Text>
          </PressableScale>
        </View>

        {/* Dev Pro Testing Mode Card (strictly __DEV__ only) */}
        {__DEV__ && (
          <PressableScale
            style={[styles.devProCard, isDevProMode && styles.devProCardActive]}
            onPress={() => handleToggleDevPro(!isDevProMode)}
            disabled={devToggleBusy}
            scaleTo={0.985}
          >
            <View
              style={[
                styles.devProIconWrap,
                isDevProMode && styles.devProIconWrapActive,
              ]}
            >
              <Feather
                name="zap"
                size={17}
                color={isDevProMode ? colors.white : colors.primaryDark}
              />
            </View>
            <View style={styles.devProTextWrap}>
              <View style={styles.devProTitleRow}>
                <Text style={styles.devProTitle}>Modo Pro (Prueba)</Text>
                <View
                  style={[
                    styles.devStatusPill,
                    isDevProMode && styles.devStatusPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.devStatusPillText,
                      isDevProMode && styles.devStatusPillTextActive,
                    ]}
                  >
                    {isDevProMode ? 'ON' : 'OFF'}
                  </Text>
                </View>
              </View>
              <Text style={styles.devProSubtitle} numberOfLines={1}>
                Simular estado Pro en modo desarrollo
              </Text>
            </View>
            <Switch
              value={Boolean(isDevProMode)}
              onValueChange={handleToggleDevPro}
              disabled={devToggleBusy}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.white}
              ios_backgroundColor={colors.border}
            />
          </PressableScale>
        )}
      </View>

      {/* Perfil de Salud — Compact 2-column tappable chip grid */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, styles.sectionHeadingInline]}>Perfil de Salud</Text>
          {activeProfileCount > 0 && (
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>
                {activeProfileCount} {activeProfileCount === 1 ? 'activo' : 'activos'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.profileGrid}>
          {PROFILE_OPTIONS.map((option) => {
            const isEnabled = Boolean(userProfile?.[option.key]);
            const shortLabel = SHORT_PROFILE_LABELS[option.key] || option.label;
            return (
              <PressableScale
                key={option.key}
                style={[
                  styles.profileChip,
                  isEnabled && styles.profileChipActive,
                ]}
                onPress={() => handleToggleProfile(option.key, !isEnabled)}
                scaleTo={0.96}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isEnabled }}
              >
                <View style={styles.profileChipTop}>
                  <View
                    style={[
                      styles.profileChipIcon,
                      isEnabled && styles.profileChipIconActive,
                    ]}
                  >
                    <Feather
                      name={option.icon || 'check-circle'}
                      size={15}
                      color={isEnabled ? colors.white : colors.primaryDark}
                    />
                  </View>
                  <View
                    style={[
                      styles.profileCheckDot,
                      isEnabled && styles.profileCheckDotActive,
                    ]}
                  >
                    {isEnabled && <Feather name="check" size={10} color={colors.white} />}
                  </View>
                </View>
                <Text
                  style={[
                    styles.profileChipLabel,
                    isEnabled && styles.profileChipLabelActive,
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

      {/* Cobertura de escaneo (local) — Diagnóstico de pruebas de campo */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeading, styles.sectionHeadingInline]}>
            Cobertura de escaneo (local)
          </Text>
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>
              {coverageSummary?.totalScans || 0}{' '}
              {(coverageSummary?.totalScans || 0) === 1 ? 'escaneo' : 'escaneos'}
            </Text>
          </View>
        </View>

        <View style={styles.coverageCard}>
          <View style={styles.coverageGrid}>
            <View style={styles.coverageStatBox}>
              <Text style={styles.coverageStatLabel}>Aciertos</Text>
              <Text style={[styles.coverageStatValue, styles.coverageStatValueHit]}>
                {coverageSummary?.scanHit ?? 0}
              </Text>
            </View>
            <View style={styles.coverageStatBox}>
              <Text style={styles.coverageStatLabel}>No encontrados</Text>
              <Text style={styles.coverageStatValue}>
                {coverageSummary?.scanNotFound ?? 0}
              </Text>
            </View>
            <View style={styles.coverageStatBox}>
              <Text style={styles.coverageStatLabel}>Cobertura total</Text>
              <Text style={styles.coverageStatValue}>
                {(coverageSummary?.totalScans || 0) > 0
                  ? `${coverageSummary.hitRatePct}%`
                  : '—'}
              </Text>
            </View>
            <View style={styles.coverageStatBox}>
              <Text style={styles.coverageStatLabel}>Chile 780</Text>
              <Text style={styles.coverageStatValue}>
                {(coverageSummary?.chilean780Total || 0) > 0
                  ? `${coverageSummary.chilean780HitRatePct}%`
                  : '—'}
              </Text>
            </View>
          </View>

          <View style={styles.coverageMetaRow}>
            <View style={styles.coverageMissingRow}>
              <Feather name="bar-chart-2" size={14} color={colors.text.secondary} />
              <Text style={styles.coverageMetaText}>
                Códigos 780 faltantes:{' '}
                <Text style={styles.coverageMetaStrong}>
                  {coverageSummary?.missing780Count ?? 0}
                </Text>
              </Text>
            </View>

            <View style={styles.coverageBadgesRow}>
              <View
                style={[
                  styles.telemetryPill,
                  isSentryConfigured && styles.telemetryPillActive,
                ]}
              >
                <View
                  style={[
                    styles.telemetryDot,
                    isSentryConfigured && styles.telemetryDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.telemetryPillText,
                    isSentryConfigured && styles.telemetryPillTextActive,
                  ]}
                >
                  Sentry: {isSentryConfigured ? 'Activo' : 'Local'}
                </Text>
              </View>

              <View
                style={[
                  styles.telemetryPill,
                  isAnalyticsConfigured && styles.telemetryPillActive,
                ]}
              >
                <View
                  style={[
                    styles.telemetryDot,
                    isAnalyticsConfigured && styles.telemetryDotActive,
                  ]}
                />
                <Text
                  style={[
                    styles.telemetryPillText,
                    isAnalyticsConfigured && styles.telemetryPillTextActive,
                  ]}
                >
                  PostHog: {isAnalyticsConfigured ? 'Activo' : 'Local'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.coverageActionsRow}>
            <PressableScale
              style={styles.coveragePrimaryBtn}
              onPress={handleShareCoverageReport}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Copiar o compartir reporte de cobertura"
            >
              <Feather name="share-2" size={14} color={colors.white} />
              <Text style={styles.coveragePrimaryBtnText} numberOfLines={1}>
                Copiar/Compartir reporte
              </Text>
            </PressableScale>

            <PressableScale
              style={[
                styles.coverageResetBtn,
                resettingCoverage && styles.btnDisabled,
              ]}
              onPress={handleResetCoverage}
              disabled={resettingCoverage}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel="Reiniciar contadores de cobertura"
            >
              <Feather name="rotate-ccw" size={14} color={colors.text.secondary} />
              <Text style={styles.coverageResetBtnText} numberOfLines={1}>
                Reiniciar contadores
              </Text>
            </PressableScale>
          </View>
        </View>
      </View>

      {/* Legal */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Legal</Text>
        <View style={styles.cardGroup}>
          {renderLinkRow({
            icon: 'shield',
            title: 'Política de Privacidad',
            onPress: () => navigation.navigate('Legal', { doc: 'privacy' }),
          })}
          {renderLinkRow({
            icon: 'file-text',
            title: 'Términos (EULA)',
            onPress: () => navigation.navigate('Legal', { doc: 'terms' }),
          })}
          {renderLinkRow({
            icon: 'info',
            title: 'Aviso Médico',
            onPress: () => navigation.navigate('Legal', { doc: 'disclaimer' }),
            isLast: true,
          })}
        </View>
      </View>

      {/* Acerca de */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Acerca de</Text>
        <View style={styles.cardGroup}>
          {renderLinkRow({
            icon: 'layers',
            title: 'Versión',
            rightValue: `v${appVersion} (${buildNumber})`,
            showChevron: false,
          })}
          {renderLinkRow({
            icon: 'mail',
            title: 'Soporte',
            onPress: () =>
              openUrl('mailto:founder@errejota.tech?subject=Soporte%20SaludAppble'),
          })}
          {renderLinkRow({
            icon: 'globe',
            title: 'Errejota SpA',
            onPress: () => openUrl('https://errejota.tech'),
            isLast: true,
          })}
        </View>
      </View>

      {/* Developer Tools strictly gated to __DEV__ */}
      {__DEV__ && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeading}>Desarrollo</Text>
          <View style={styles.cardGroup}>
            {renderLinkRow({
              icon: 'cpu',
              title: 'Prueba de Estrés IA',
              isLast: true,
              onPress: () => {
                Alert.alert(
                  'Prueba de Estrés IA',
                  'Ejecutar simulación local en consola.',
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Iniciar',
                      onPress: async () => {
                        try {
                          const { runStressTest } = require('../utils/StressTest');
                          const results = await runStressTest();
                          Alert.alert(
                            'Prueba Finalizada',
                            `Éxitos: ${results.successCount}\nFallos: ${results.failureCount}\nVerificados: ${results.verifiedCount}\nTiempo: ${results.totalTime}ms`
                          );
                        } catch (error) {
                          Alert.alert('Error', error.message);
                        }
                      },
                    },
                  ]
                );
              },
            })}
          </View>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.footerText}>SaludAppble · Errejota SpA</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl + 8,
  },
  // Sections
  sectionBlock: {
    marginBottom: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionHeading: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  sectionHeadingInline: {
    marginBottom: 0,
  },
  activeBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  activeBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  // Subscription card
  subCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  subCardPremium: {
    backgroundColor: colors.premium.dark,
    borderColor: colors.premium.mid,
  },
  subCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  subIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md - 2,
  },
  subIconCirclePremium: {
    backgroundColor: colors.premium.mid,
  },
  subHeaderText: {
    flex: 1,
  },
  subStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: 2,
  },
  subTitlePremium: {
    color: colors.white,
  },
  activeProPill: {
    backgroundColor: colors.premium.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  activeProPillText: {
    ...typography.micro,
    color: '#92400E',
    fontWeight: '800',
    fontSize: 10,
  },
  subSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  subSubtitlePremium: {
    color: colors.premium.textLight,
  },
  subPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: radii.md,
    gap: 8,
    marginBottom: spacing.sm,
  },
  subPrimaryBtnPremium: {
    backgroundColor: colors.primarySoft,
  },
  subPrimaryBtnText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 15,
  },
  subPrimaryBtnTextPremium: {
    color: colors.premium.dark,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    gap: 7,
  },
  restoreBtnPremium: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  restoreBtnText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  restoreBtnTextPremium: {
    color: colors.premium.textLight,
  },
  // Dev Pro Testing Card
  devProCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: spacing.sm + 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 12,
    ...shadows.sm,
  },
  devProCardActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  devProIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devProIconWrapActive: {
    backgroundColor: colors.primary,
  },
  devProTextWrap: {
    flex: 1,
  },
  devProTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  devProTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
  },
  devStatusPill: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: radii.full,
  },
  devStatusPillActive: {
    backgroundColor: colors.primary,
  },
  devStatusPillText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontSize: 10,
    fontWeight: '800',
  },
  devStatusPillTextActive: {
    color: colors.white,
  },
  devProSubtitle: {
    ...typography.micro,
    color: colors.text.secondary,
    marginTop: 2,
  },
  // Compact 2-column Profile Grid
  profileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileChip: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 8,
    ...shadows.sm,
  },
  profileChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  profileChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileChipIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileChipIconActive: {
    backgroundColor: colors.primary,
  },
  profileChipLabel: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 13.5,
  },
  profileChipLabelActive: {
    color: colors.primaryDark,
  },
  profileCheckDot: {
    width: 17,
    height: 17,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCheckDotActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  // Coverage Diagnostic Card
  coverageCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  coverageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: spacing.sm + 4,
  },
  coverageStatBox: {
    width: '48.5%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  coverageStatLabel: {
    ...typography.micro,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  coverageStatValue: {
    ...typography.h3,
    color: colors.text.primary,
    fontSize: 19,
  },
  coverageStatValueHit: {
    color: colors.primaryDark,
  },
  coverageMetaRow: {
    gap: 8,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm + 4,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  coverageMissingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coverageMetaText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  coverageMetaStrong: {
    color: colors.text.primary,
    fontWeight: '700',
  },
  coverageBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  telemetryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  telemetryPillActive: {
    backgroundColor: colors.primarySoft,
  },
  telemetryDot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
    backgroundColor: colors.text.light,
  },
  telemetryDotActive: {
    backgroundColor: colors.primary,
  },
  telemetryPillText: {
    ...typography.micro,
    color: colors.text.secondary,
  },
  telemetryPillTextActive: {
    color: colors.primaryDark,
  },
  coverageActionsRow: {
    gap: 8,
  },
  coveragePrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    gap: 7,
  },
  coveragePrimaryBtnText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
  },
  coverageResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    gap: 7,
  },
  coverageResetBtnText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
  },
  // Link rows
  cardGroup: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.sm,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
    flex: 1,
  },
  rowRightValue: {
    ...typography.caption,
    color: colors.text.secondary,
    marginRight: 4,
  },
  footer: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    alignItems: 'center',
  },
  footerText: {
    ...typography.micro,
    color: colors.text.light,
    textAlign: 'center',
  },
});

export default SettingsScreen;
