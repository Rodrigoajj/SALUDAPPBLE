import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Alert,
  Switch,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Constants from 'expo-constants';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import { useApp } from '../context/AppContext';
import { PROFILE_OPTIONS } from '../services/ProfileService';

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
    subscriptionLoading,
    presentPaywall,
    restorePurchases,
    presentCustomerCenter,
    userProfile,
    updateProfile,
  } = useApp();

  const [actionLoading, setActionLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);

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
        showFeedback('No se pudo abrir el enlace', `Puedes acceder directamente en: ${url}`);
      }
    } catch (error) {
      showFeedback('Error', `No se pudo abrir el enlace: ${url}`);
    }
  };

  const handleUpgrade = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const result = await presentPaywall();
      if (result?.success) {
        showFeedback(
          '¡Bienvenido a SaludAppble Pro!',
          'Tu suscripción está activa. Ya tienes acceso completo al análisis avanzado.'
        );
      } else if (result?.cancelled) {
        // User dismissed paywall cleanly
      } else if (result?.unavailable) {
        showFeedback(
          'Suscripción no disponible aquí',
          'Las compras de SaludAppble Pro están disponibles en la app instalada desde App Store o Google Play.'
        );
      } else if (result?.error) {
        showFeedback('No se pudo abrir la suscripción', result.error);
      }
    } catch (error) {
      showFeedback('Error', 'Ocurrió un problema al abrir las opciones de suscripción.');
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
          'Puedes administrar o cancelar tu suscripción directamente desde los ajustes de tu cuenta en App Store o Google Play.'
        );
      } else if (result && result.success === false && result.error) {
        showFeedback('No se pudo abrir', result.error);
      }
    } catch (error) {
      showFeedback(
        'Gestionar suscripción',
        'Administra tu suscripción desde los ajustes de App Store o Google Play.'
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
        showFeedback(
          'Compras restauradas',
          'Tu suscripción SaludAppble Pro ha sido restaurada correctamente.'
        );
      } else if (result?.error) {
        showFeedback('No se pudo restaurar', result.error);
      } else {
        showFeedback(
          'Sin compras activas',
          'No encontramos una suscripción activa asociada a esta cuenta.'
        );
      }
    } catch (error) {
      showFeedback('Error', 'Ocurrió un problema al restaurar tus compras.');
    } finally {
      setRestoring(false);
    }
  };

  const handleToggleProfile = (key, nextValue) => {
    updateProfile({ [key]: nextValue });
  };

  const renderLinkRow = ({ icon, title, subtitle, onPress, isLast = false, showChevron = true }) => {
    const Wrapper = onPress ? TouchableOpacity : View;
    return (
      <Wrapper
        style={[styles.rowItem, !isLast && styles.rowBorder]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        <View style={styles.rowIconWrap}>
          <Feather name={icon} size={18} color={colors.primaryDark} />
        </View>
        <View style={styles.rowTextWrap}>
          <Text style={styles.rowTitle}>{title}</Text>
          {Boolean(subtitle) && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
        </View>
        {showChevron && <Feather name="chevron-right" size={18} color={colors.text.light} />}
      </Wrapper>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Subscription Hero Card */}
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
              size={22}
              color={isPremium ? colors.premium.accent : colors.primary}
            />
          </View>
          <View style={styles.subHeaderText}>
            <View style={styles.subStatusRow}>
              <Text style={[styles.subTitle, isPremium && styles.subTitlePremium]}>
                {isPremium ? 'SaludAppble Pro Activo' : 'Plan Gratuito'}
              </Text>
              {subscriptionLoading && (
                <ActivityIndicator
                  size="small"
                  color={isPremium ? colors.premium.textLight : colors.primary}
                />
              )}
            </View>
            <Text style={[styles.subSubtitle, isPremium && styles.subSubtitlePremium]}>
              {isPremium
                ? 'Acceso completo al análisis detallado de ingredientes y alertas avanzadas.'
                : 'Desbloquea análisis avanzado, alertas críticas y recomendaciones personalizadas.'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.subPrimaryBtn,
            isPremium && styles.subPrimaryBtnPremium,
            actionLoading && styles.btnDisabled,
          ]}
          onPress={isPremium ? handleManageSubscription : handleUpgrade}
          disabled={actionLoading}
          activeOpacity={0.85}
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
                {isPremium ? 'Gestionar Suscripción' : 'Mejorar a SaludAppble Pro'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.restoreBtn,
            isPremium && styles.restoreBtnPremium,
          ]}
          onPress={handleRestorePurchases}
          disabled={restoring}
          activeOpacity={0.78}
        >
          {restoring ? (
            <ActivityIndicator
              size="small"
              color={isPremium ? colors.premium.textLight : colors.primaryDark}
            />
          ) : (
            <Feather
              name="refresh-cw"
              size={14}
              color={isPremium ? colors.premium.textLight : colors.primaryDark}
            />
          )}
          <Text
            style={[
              styles.restoreBtnText,
              isPremium && styles.restoreBtnTextPremium,
            ]}
          >
            {restoring ? 'Restaurando compras...' : 'Restaurar Compras'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Mi Perfil de Salud */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>Mi Perfil de Salud</Text>
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>
              {activeProfileCount === 0
                ? 'Sin filtros'
                : `${activeProfileCount} activo${activeProfileCount > 1 ? 's' : ''}`}
            </Text>
          </View>
        </View>
        <Text style={styles.sectionHint}>
          Activa tus objetivos o sensibilidades para resaltar alertas en cada producto escaneado.
        </Text>

        <View style={styles.cardGroup}>
          {PROFILE_OPTIONS.map((option, index) => {
            const isEnabled = Boolean(userProfile?.[option.key]);
            const isLast = index === PROFILE_OPTIONS.length - 1;
            return (
              <TouchableOpacity
                key={option.key}
                style={[styles.profileRow, !isLast && styles.rowBorder]}
                onPress={() => handleToggleProfile(option.key, !isEnabled)}
                activeOpacity={0.78}
              >
                <View
                  style={[
                    styles.profileIconWrap,
                    isEnabled && styles.profileIconWrapActive,
                  ]}
                >
                  <Feather
                    name={option.icon || 'check-circle'}
                    size={17}
                    color={isEnabled ? colors.white : colors.primaryDark}
                  />
                </View>

                <View style={styles.rowTextWrap}>
                  <Text style={styles.rowTitle}>{option.label}</Text>
                  {Boolean(option.description) && (
                    <Text style={styles.rowSubtitle}>{option.description}</Text>
                  )}
                </View>

                <Switch
                  value={isEnabled}
                  onValueChange={(val) => handleToggleProfile(option.key, val)}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={colors.white}
                  ios_backgroundColor={colors.border}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Legal y Transparencia */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Legal y Transparencia</Text>
        <View style={styles.cardGroup}>
          {renderLinkRow({
            icon: 'shield',
            title: 'Política de Privacidad',
            subtitle: 'Almacenamiento local, cámara y compras',
            onPress: () => navigation.navigate('Legal', { doc: 'privacy' }),
          })}
          {renderLinkRow({
            icon: 'file-text',
            title: 'Términos de Uso (EULA)',
            subtitle: 'Suscripciones auto-renovables y licencia',
            onPress: () => navigation.navigate('Legal', { doc: 'terms' }),
          })}
          {renderLinkRow({
            icon: 'info',
            title: 'Aviso Médico y Fuentes de Datos',
            subtitle: 'Open Food Facts, Open Beauty Facts y OpenFDA/DailyMed',
            onPress: () => navigation.navigate('Legal', { doc: 'disclaimer' }),
            isLast: true,
          })}
        </View>
      </View>

      {/* Acerca de Errejota SpA */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Acerca de Errejota SpA</Text>
        <View style={styles.cardGroup}>
          {renderLinkRow({
            icon: 'layers',
            title: 'Versión de la App',
            subtitle: `v${appVersion} (Build ${buildNumber})`,
            showChevron: false,
          })}
          {renderLinkRow({
            icon: 'mail',
            title: 'Soporte y Contacto',
            subtitle: 'founder@errejota.tech',
            onPress: () =>
              openUrl('mailto:founder@errejota.tech?subject=Soporte%20SaludAppble'),
          })}
          {renderLinkRow({
            icon: 'globe',
            title: 'Sitio web',
            subtitle: 'https://errejota.tech',
            onPress: () => openUrl('https://errejota.tech'),
            isLast: true,
          })}
        </View>
      </View>

      {/* Developer Tools strictly gated to __DEV__ */}
      {__DEV__ && (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeading}>Herramientas de Desarrollo</Text>
          <View style={styles.cardGroup}>
            {renderLinkRow({
              icon: 'cpu',
              title: 'Ejecutar Prueba de Estrés IA',
              subtitle: 'Solo modo desarrollo (__DEV__)',
              isLast: true,
              onPress: () => {
                Alert.alert(
                  'Iniciar Prueba de Estrés',
                  'Esto ejecutará una simulación local en consola.',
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
                            `Éxitos: ${results.successCount}\nFallos: ${results.failureCount}\nVerificados: ${results.verifiedCount}\nTiempo Total: ${results.totalTime}ms`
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
        <Text style={styles.footerText}>
          SaludAppble © 2026 Errejota SpA · Valdivia, Chile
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
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl + 8,
  },
  // Subscription card
  subCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.md + 4,
    marginBottom: spacing.lg,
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
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  subIconCircle: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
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
    marginBottom: 3,
  },
  subTitlePremium: {
    color: colors.white,
  },
  subSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  subSubtitlePremium: {
    color: colors.premium.textLight,
  },
  subPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 13,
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
    paddingVertical: 10,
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
  // Sections
  sectionBlock: {
    marginBottom: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionHeading: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
    marginLeft: 4,
  },
  sectionHint: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.sm + 2,
    marginLeft: 4,
    lineHeight: 19,
  },
  activeBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.full,
    marginBottom: spacing.sm,
  },
  activeBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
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
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  profileRow: {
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
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 4,
  },
  profileIconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 4,
  },
  profileIconWrapActive: {
    backgroundColor: colors.primary,
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  rowTitle: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 15,
  },
  rowSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    paddingTop: spacing.sm,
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
