import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Animated,
  Easing,
  Platform,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Linking,
  KeyboardAvoidingView,
  ScrollView,
  AppState,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';

const VIEWFINDER_WIDTH = 272;
const VIEWFINDER_HEIGHT = 184;
const CORNER_SIZE = 30;
const CORNER_THICKNESS = 4;
const CORNER_RADIUS = 16;

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'];
const BARCODE_SCANNER_SETTINGS = { barcodeTypes: BARCODE_TYPES };

const WEB_SAMPLE_BARCODES = [
  { label: 'Nutella 400g', code: '3017620422003', category: 'Alimento' },
  { label: 'Coca-Cola 600ml', code: '7501055310866', category: 'Bebida' },
  { label: 'CeraVe Limpiador', code: '3337875597180', category: 'Cosmético' },
  { label: 'RXBAR Chocolate', code: '0857777004232', category: 'Snack' },
];

const ScanScreen = ({ navigation }) => {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission, getPermission] = useCameraPermissions();

  const [appState, setAppState] = useState(AppState.currentState || 'active');
  const [cameraMountReady, setCameraMountReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [cameraKey, setCameraKey] = useState(0);

  const [scanned, setScanned] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');

  const laserAnim = useRef(new Animated.Value(0)).current;
  const isAppActive = appState === 'active';
  const hasPermission = Boolean(permission?.granted);

  // Track AppState so iOS permission dialog dismissal & Settings return refresh cleanly
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const subscription = AppState.addEventListener('change', (nextState) => {
      setAppState(nextState);
      if (nextState === 'active') {
        getPermission?.();
      }
    });
    return () => subscription.remove();
  }, [getPermission]);

  // Reset scanner state on focus and refresh permission status
  useFocusEffect(
    useCallback(() => {
      setScanned(false);
      setCameraError(null);
      if (Platform.OS !== 'web') {
        getPermission?.();
      }
      return () => {
        setTorchOn(false);
        setCameraReady(false);
        setCameraMountReady(false);
      };
    }, [getPermission])
  );

  // Delay CameraView mount briefly after focus/permission/app-active so iOS finishes
  // dismissing the system permission sheet & tab transition before starting AVCaptureSession.
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    if (!isFocused || !hasPermission || !isAppActive) {
      setCameraMountReady(false);
      setCameraReady(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      setCameraMountReady(true);
    }, 180);

    return () => clearTimeout(timer);
  }, [isFocused, hasPermission, isAppActive, cameraKey]);

  // Smooth animated laser loop
  useEffect(() => {
    if (
      Platform.OS === 'web' ||
      !isFocused ||
      !hasPermission ||
      !cameraMountReady ||
      scanned ||
      manualModalVisible ||
      cameraError
    ) {
      laserAnim.stopAnimation();
      return undefined;
    }

    laserAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [isFocused, hasPermission, cameraMountReady, scanned, manualModalVisible, cameraError, laserAnim]);

  const handleRequestPermission = useCallback(async () => {
    try {
      const result = await requestPermission();
      if (!result?.granted) {
        await getPermission?.();
      }
    } catch (err) {
      if (__DEV__) {
        console.warn('[ScanScreen] requestPermission error:', err);
      }
    }
  }, [requestPermission, getPermission]);

  const handleRetryCamera = useCallback(() => {
    setCameraError(null);
    setCameraReady(false);
    setCameraMountReady(false);
    setCameraKey((prev) => prev + 1);
  }, []);

  const navigateWithBarcode = useCallback(
    (rawBarcode) => {
      const clean = String(rawBarcode || '').trim();
      if (!clean) return;
      setScanned(true);
      setTorchOn(false);
      navigation.navigate('ProductDetails', { barcode: clean });
    },
    [navigation]
  );

  const handleBarCodeScanned = useCallback(
    ({ data }) => {
      if (scanned || manualModalVisible) return;
      const clean = String(data || '').trim();
      if (!clean) return;
      navigateWithBarcode(clean);
    },
    [scanned, manualModalVisible, navigateWithBarcode]
  );

  const handleCameraReady = useCallback(() => {
    setCameraReady(true);
    setCameraError(null);
  }, []);

  const handleCameraMountError = useCallback((event) => {
    const message = event?.message || 'No se pudo iniciar la cámara en este dispositivo.';
    if (__DEV__) {
      console.warn('[ScanScreen] Camera mount error:', message);
    }
    setCameraReady(false);
    setCameraError(message);
  }, []);

  const handleManualSubmit = () => {
    const clean = manualCode.replace(/\s+/g, '');
    if (clean.length < 4) {
      setManualError('Ingresa un código de barras válido (mínimo 4 caracteres).');
      return;
    }
    setManualError('');
    setManualModalVisible(false);
    setManualCode('');
    navigateWithBarcode(clean);
  };

  const openManualModal = () => {
    setManualError('');
    setTorchOn(false);
    setManualModalVisible(true);
  };

  const closeManualModal = () => {
    setManualModalVisible(false);
    setManualError('');
  };

  const renderManualModal = () => (
    <Modal
      visible={manualModalVisible}
      transparent
      animationType="slide"
      onRequestClose={closeManualModal}
    >
      <KeyboardAvoidingView
        style={styles.modalBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={closeManualModal}
        />
        <View style={styles.modalSheet}>
          <View style={styles.modalHandle} />
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Ingresar código de barras</Text>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={closeManualModal}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="x" size={18} color={colors.text.secondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalSubtitle}>
            Útil cuando la etiqueta está dañada, arrugada o hay poca iluminación.
          </Text>

          <View style={styles.modalInputWrap}>
            <Feather name="hash" size={18} color={colors.text.light} />
            <TextInput
              style={styles.modalInput}
              placeholder="Ej: 7501055310866"
              placeholderTextColor={colors.text.light}
              value={manualCode}
              onChangeText={(val) => {
                setManualCode(val);
                if (manualError) setManualError('');
              }}
              keyboardType="number-pad"
              autoFocus
              returnKeyType="search"
              onSubmitEditing={handleManualSubmit}
            />
            {manualCode.length > 0 && (
              <TouchableOpacity onPress={() => setManualCode('')}>
                <Feather name="x-circle" size={16} color={colors.text.light} />
              </TouchableOpacity>
            )}
          </View>

          {Boolean(manualError) && (
            <Text style={styles.modalError}>{manualError}</Text>
          )}

          <TouchableOpacity
            style={styles.modalSubmitBtn}
            onPress={handleManualSubmit}
            activeOpacity={0.85}
          >
            <Feather name="search" size={17} color={colors.white} />
            <Text style={styles.modalSubmitText}>Analizar Producto</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Web Fallback
  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.webSafeContainer}>
        <ScrollView
          contentContainerStyle={styles.webScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.webCard}>
            <View style={styles.webIconCircle}>
              <Feather name="camera-off" size={30} color={colors.primary} />
            </View>
            <Text style={styles.webTitle}>Escáner de cámara en móvil</Text>
            <Text style={styles.webSubtitle}>
              El escáner en vivo funciona en iOS y Android. En web puedes analizar cualquier producto ingresando su código de barras:
            </Text>

            <View style={styles.webInputWrap}>
              <Feather name="hash" size={18} color={colors.text.light} />
              <TextInput
                style={styles.webInput}
                placeholder="Ej: 3017620422003"
                placeholderTextColor={colors.text.light}
                value={manualCode}
                onChangeText={(val) => {
                  setManualCode(val);
                  if (manualError) setManualError('');
                }}
                keyboardType="numeric"
                onSubmitEditing={handleManualSubmit}
              />
            </View>

            {Boolean(manualError) && (
              <Text style={styles.modalError}>{manualError}</Text>
            )}

            <TouchableOpacity
              style={styles.webSubmitButton}
              onPress={handleManualSubmit}
              activeOpacity={0.85}
            >
              <Feather name="search" size={17} color={colors.white} />
              <Text style={styles.webSubmitButtonText}>Buscar Producto</Text>
            </TouchableOpacity>

            <View style={styles.samplesSection}>
              <Text style={styles.samplesHeading}>Códigos reales de prueba</Text>
              <View style={styles.samplesGrid}>
                {WEB_SAMPLE_BARCODES.map((sample) => (
                  <TouchableOpacity
                    key={sample.code}
                    style={styles.sampleChip}
                    onPress={() => navigateWithBarcode(sample.code)}
                    activeOpacity={0.78}
                  >
                    <View>
                      <Text style={styles.sampleLabel}>{sample.label}</Text>
                      <Text style={styles.sampleMeta}>
                        {sample.category} · {sample.code}
                      </Text>
                    </View>
                    <Feather name="arrow-right" size={15} color={colors.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Permission loading
  if (!permission) {
    return (
      <SafeAreaView style={styles.permissionSafeContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingLabel}>Verificando acceso a la cámara...</Text>
      </SafeAreaView>
    );
  }

  // Permission denied / not yet granted
  if (!hasPermission) {
    const permanentlyDenied = permission.canAskAgain === false;
    return (
      <SafeAreaView style={styles.permissionSafeContainer}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconCircle}>
            <Feather name="camera-off" size={32} color={colors.primary} />
          </View>
          <Text style={styles.permissionTitle}>Necesitamos tu cámara</Text>
          <Text style={styles.permissionBody}>
            SaludAppble utiliza la cámara únicamente en tu dispositivo para decodificar códigos de barras. No almacenamos ni subimos fotos.
          </Text>

          {permanentlyDenied ? (
            <TouchableOpacity
              style={styles.permissionPrimaryBtn}
              onPress={() => Linking.openSettings()}
              activeOpacity={0.85}
            >
              <Feather name="settings" size={17} color={colors.white} />
              <Text style={styles.permissionPrimaryText}>Abrir Configuración</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.permissionPrimaryBtn}
              onPress={handleRequestPermission}
              activeOpacity={0.85}
            >
              <Feather name="camera" size={17} color={colors.white} />
              <Text style={styles.permissionPrimaryText}>Permitir Cámara</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.permissionSecondaryBtn}
            onPress={openManualModal}
            activeOpacity={0.8}
          >
            <Feather name="edit-3" size={16} color={colors.primaryDark} />
            <Text style={styles.permissionSecondaryText}>Ingresar código manual</Text>
          </TouchableOpacity>
        </View>
        {renderManualModal()}
      </SafeAreaView>
    );
  }

  const laserTranslateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, VIEWFINDER_HEIGHT - 16],
  });

  const shouldRenderCamera = isFocused && hasPermission && isAppActive && cameraMountReady;

  return (
    <View style={styles.cameraContainer}>
      {isFocused && <StatusBar style="light" />}

      {/* Full-bleed in-flow CameraView so Yoga always provides exact non-zero bounds on iOS Fabric */}
      {shouldRenderCamera ? (
        <CameraView
          key={`camera-${cameraKey}`}
          style={styles.camera}
          facing="back"
          mode="picture"
          active={isFocused && isAppActive && !manualModalVisible}
          enableTorch={torchOn}
          barcodeScannerSettings={BARCODE_SCANNER_SETTINGS}
          onBarcodeScanned={scanned || manualModalVisible ? undefined : handleBarCodeScanned}
          onCameraReady={handleCameraReady}
          onMountError={handleCameraMountError}
        />
      ) : (
        <View style={styles.cameraPlaceholder} />
      )}

      {/* Clean full-screen HUD overlay (no abutting semi-transparent boxes / no Retina seams) */}
      <View style={styles.hudOverlay} pointerEvents="box-none">
        {/* Top Controls */}
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 12, 20) }]}>
          <TouchableOpacity
            style={[styles.controlPill, torchOn && styles.controlPillActive]}
            onPress={() => setTorchOn((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Feather
              name={torchOn ? 'zap' : 'zap-off'}
              size={16}
              color={torchOn ? colors.premium.dark : colors.white}
            />
            <Text style={[styles.controlPillText, torchOn && styles.controlPillTextActive]}>
              {torchOn ? 'Linterna ON' : 'Linterna'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlPill}
            onPress={openManualModal}
            activeOpacity={0.8}
          >
            <Feather name="edit-3" size={16} color={colors.white} />
            <Text style={styles.controlPillText}>Código manual</Text>
          </TouchableOpacity>
        </View>

        {/* Center Reticle or Error / Loading state */}
        <View style={styles.centerStage} pointerEvents="box-none">
          {cameraError ? (
            <View style={styles.cameraErrorCard}>
              <Feather name="alert-circle" size={28} color={colors.status.warning} />
              <Text style={styles.cameraErrorTitle}>No pudimos activar la cámara</Text>
              <Text style={styles.cameraErrorText}>{cameraError}</Text>
              <TouchableOpacity
                style={styles.retryCameraBtn}
                onPress={handleRetryCamera}
                activeOpacity={0.85}
              >
                <Feather name="refresh-cw" size={15} color={colors.white} />
                <Text style={styles.retryCameraText}>Reintentar cámara</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.fallbackManualBtn}
                onPress={openManualModal}
                activeOpacity={0.8}
              >
                <Text style={styles.fallbackManualText}>Ingresar código manualmente</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.reticleContainer} pointerEvents="none">
              <View style={styles.reticleFrame}>
                {/* Four aligned emerald corner brackets */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                {/* Loading indicator while native camera warms up */}
                {!cameraReady ? (
                  <View style={styles.cameraWarmupWrap}>
                    <ActivityIndicator size="small" color="#4ADE80" />
                    <Text style={styles.cameraWarmupText}>Iniciando cámara...</Text>
                  </View>
                ) : (
                  !scanned &&
                  !manualModalVisible && (
                    <Animated.View
                      style={[
                        styles.scanLaser,
                        { transform: [{ translateY: laserTranslateY }] },
                      ]}
                    />
                  )
                )}
              </View>
            </View>
          )}
        </View>

        {/* Bottom Status Pill (tab bar already consumes bottom safe area) */}
        <View style={styles.bottomBar}>
          {scanned ? (
            <TouchableOpacity
              style={styles.resetPill}
              onPress={() => setScanned(false)}
              activeOpacity={0.85}
            >
              <Feather name="refresh-cw" size={15} color={colors.white} />
              <Text style={styles.bottomPillText}>Escanear otro producto</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.bottomPill}>
              <Feather name="maximize" size={15} color={colors.primaryLight} />
              <Text style={styles.bottomPillText} numberOfLines={2}>
                Apunta al código de barras dentro del marco
              </Text>
            </View>
          )}
        </View>
      </View>

      {renderManualModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  cameraPlaceholder: {
    flex: 1,
    backgroundColor: '#000000',
  },
  hudOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
  },
  controlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  controlPillActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  controlPillText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  controlPillTextActive: {
    color: colors.premium.dark,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  reticleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleFrame: {
    width: VIEWFINDER_WIDTH,
    height: VIEWFINDER_HEIGHT,
    borderRadius: CORNER_RADIUS,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'rgba(2, 6, 23, 0.14)',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#4ADE80',
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: CORNER_RADIUS,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: CORNER_RADIUS,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: CORNER_RADIUS,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: CORNER_RADIUS,
  },
  scanLaser: {
    height: 2.5,
    marginHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: '#4ADE80',
    shadowColor: '#4ADE80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  cameraWarmupWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  cameraWarmupText: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '600',
  },
  cameraErrorCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderRadius: radii.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  cameraErrorTitle: {
    ...typography.h3,
    color: colors.white,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  cameraErrorText: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: spacing.md,
  },
  retryCameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: radii.md,
    width: '100%',
  },
  retryCameraText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  fallbackManualBtn: {
    marginTop: spacing.sm,
    paddingVertical: 8,
  },
  fallbackManualText: {
    ...typography.caption,
    color: colors.primaryLight,
    fontWeight: '600',
  },
  bottomBar: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
  },
  bottomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radii.full,
  },
  bottomPillText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '600',
    fontSize: 13,
    flexShrink: 1,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.xl,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.md,
    lineHeight: 19,
  },
  modalInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 52,
    gap: 10,
    marginBottom: spacing.sm,
  },
  modalInput: {
    flex: 1,
    fontSize: 17,
    color: colors.text.primary,
    fontWeight: '600',
  },
  modalError: {
    ...typography.caption,
    color: colors.status.error,
    marginBottom: spacing.sm,
  },
  modalSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    height: 50,
    borderRadius: radii.md,
    gap: 8,
    marginTop: spacing.xs,
    ...shadows.sm,
  },
  modalSubmitText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 16,
  },
  // Permission styles
  permissionSafeContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  loadingLabel: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.md,
  },
  permissionCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  permissionIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  permissionTitle: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  permissionBody: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
    fontSize: 15,
  },
  permissionPrimaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radii.md,
    marginBottom: spacing.sm + 2,
    ...shadows.sm,
  },
  permissionPrimaryText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 15,
  },
  permissionSecondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    paddingVertical: 13,
    borderRadius: radii.md,
  },
  permissionSecondaryText: {
    ...typography.bodyBold,
    color: colors.primaryDark,
    fontSize: 14,
  },
  // Web fallback styles
  webSafeContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  webScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  webCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  webIconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  webTitle: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.xs + 2,
  },
  webSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  webInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 50,
    gap: 10,
    marginBottom: spacing.sm + 2,
  },
  webInput: {
    flex: 1,
    fontSize: 16,
    color: colors.text.primary,
  },
  webSubmitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radii.md,
    gap: 8,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  webSubmitButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 15,
  },
  samplesSection: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: spacing.md,
  },
  samplesHeading: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm + 2,
  },
  samplesGrid: {
    gap: 8,
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sampleLabel: {
    ...typography.bodyBold,
    color: colors.text.primary,
    fontSize: 14,
  },
  sampleMeta: {
    ...typography.micro,
    color: colors.text.secondary,
    marginTop: 1,
  },
});

export default ScanScreen;
