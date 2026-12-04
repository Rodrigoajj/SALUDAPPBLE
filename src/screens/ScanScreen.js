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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';

const VIEWFINDER_WIDTH = 276;
const VIEWFINDER_HEIGHT = 188;

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'];

const WEB_SAMPLE_BARCODES = [
  { label: 'Nutella 400g', code: '3017620422003', category: 'Alimento' },
  { label: 'Coca-Cola 600ml', code: '7501055310866', category: 'Bebida' },
  { label: 'CeraVe Limpiador', code: '3337875597180', category: 'Cosmético' },
  { label: 'RXBAR Chocolate', code: '0857777004232', category: 'Snack' },
];

const ScanScreen = ({ navigation }) => {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');

  const laserAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      setScanned(false);
      return () => {
        setTorchOn(false);
      };
    }, [])
  );

  useEffect(() => {
    if (Platform.OS === 'web' || !isFocused || !permission?.granted || scanned || manualModalVisible) {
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
  }, [isFocused, permission?.granted, scanned, manualModalVisible, laserAnim]);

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
  if (!permission.granted) {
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
              onPress={requestPermission}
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
    outputRange: [10, VIEWFINDER_HEIGHT - 14],
  });

  return (
    <View style={styles.cameraContainer}>
      {isFocused && (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          enableTorch={torchOn}
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={scanned || manualModalVisible ? undefined : handleBarCodeScanned}
        />
      )}

      {/* Dark scrim around viewfinder */}
      <View style={styles.scrimOverlay} pointerEvents="none">
        <View style={styles.scrimTop} />
        <View style={styles.scrimMiddleRow}>
          <View style={styles.scrimSide} />
          <View style={styles.viewfinderWindow}>
            {/* Four emerald corner brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />

            {/* Smooth animated laser */}
            {!scanned && !manualModalVisible && (
              <Animated.View
                style={[
                  styles.scanLaser,
                  { transform: [{ translateY: laserTranslateY }] },
                ]}
              />
            )}
          </View>
          <View style={styles.scrimSide} />
        </View>
        <View style={styles.scrimBottom} />
      </View>

      {/* Top Controls */}
      <View style={[styles.topControls, { paddingTop: Math.max(insets.top + 10, 20) }]}>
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

      {/* Bottom Helpful Pill */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom + 18, 28) }]}>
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
            <Feather name="maximize" size={15} color={colors.primarySoft} />
            <Text style={styles.bottomPillText}>
              Centra el código de barras dentro del marco
            </Text>
          </View>
        )}
      </View>

      {renderManualModal()}
    </View>
  );
};

const CORNER_SIZE = 28;
const CORNER_THICKNESS = 4;

const styles = StyleSheet.create({
  cameraContainer: {
    flex: 1,
    backgroundColor: '#020617',
  },
  scrimOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  scrimTop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  scrimMiddleRow: {
    flexDirection: 'row',
    height: VIEWFINDER_HEIGHT,
  },
  scrimSide: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  viewfinderWindow: {
    width: VIEWFINDER_WIDTH,
    height: VIEWFINDER_HEIGHT,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  scrimBottom: {
    flex: 1.15,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: colors.primary,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderBottomRightRadius: 12,
  },
  scanLaser: {
    height: 2.5,
    marginHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: '#4ADE80',
    shadowColor: '#4ADE80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 6,
  },
  topControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    gap: 10,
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
    borderColor: 'rgba(255, 255, 255, 0.16)',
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
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  bottomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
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
