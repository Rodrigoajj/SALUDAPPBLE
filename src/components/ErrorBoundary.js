import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radii, shadows, spacing, typography } from '../styles/theme';
import TelemetryService from '../services/TelemetryService';

const IS_DEV =
  typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

/**
 * Top-level React error boundary preventing unhandled render exceptions
 * from crashing SaludAppble without a recovery path.
 *
 * @extends {React.Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }>}
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error: error || null,
    };
  }

  componentDidCatch(error, errorInfo) {
    if (IS_DEV) {
      console.error('[ErrorBoundary] Uncaught render error:', error, errorInfo);
    }
    try {
      TelemetryService.captureException(error, {
        boundary: 'RootErrorBoundary',
        componentStack: errorInfo?.componentStack,
      });
    } catch (_telemetryError) {
      // Never allow telemetry errors to disrupt crash recovery UI
    }
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
    });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <View style={styles.iconContainer}>
            <Feather name="alert-circle" size={36} color={colors.status.error} />
          </View>

          <Text style={styles.title}>Algo salió mal</Text>

          <Text style={styles.message}>
            Ocurrió un problema inesperado al mostrar esta pantalla. Tus datos y tu perfil siguen a
            salvo en tu dispositivo.
          </Text>

          {IS_DEV && this.state.error?.message ? (
            <View style={styles.devBox}>
              <Text style={styles.devText} numberOfLines={4}>
                {this.state.error.message}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.button}
            onPress={this.handleRetry}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Reintentar"
          >
            <Feather name="refresh-cw" size={18} color={colors.text.inverse} />
            <Text style={styles.buttonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>SaludAppble</Text>
          <Text style={styles.footerSub}>Errejota SpA · Transparencia en cada etiqueta</Text>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl * 1.5,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    marginTop: 'auto',
    marginBottom: 'auto',
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: radii.full,
    backgroundColor: colors.status.errorBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  message: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  devBox: {
    width: '100%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  devText: {
    ...typography.caption,
    color: colors.status.error,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    width: '100%',
    ...shadows.sm,
  },
  buttonText: {
    ...typography.bodyBold,
    color: colors.text.inverse,
  },
  footer: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  footerBrand: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  footerSub: {
    ...typography.micro,
    color: colors.text.light,
    marginTop: 2,
  },
});

export default ErrorBoundary;
