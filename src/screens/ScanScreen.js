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
import { useApp } from '../context/AppContext';
import ProductService from '../services/ProductService';
import ProductArtwork from '../components/ProductArtwork';
import { useResponsive, PressableScale } from '../utils/responsive';

const CORNER_SIZE = 30;
const CORNER_THICKNESS = 4;
const CORNER_RADIUS = 16;
const LOCK_FLASH_MS = 280;
const COMPARE_REARM_MS = 700;
const COMPARE_DUPLICATE_REARM_MS = 900;
const COMPARE_HINT_DURATION_MS = 2400;

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'];
const BARCODE_SCANNER_SETTINGS = { barcodeTypes: BARCODE_TYPES };

const WEB_SAMPLE_BARCODES = [
  { label: 'Nutella 400g', code: '3017620422003', category: 'Alimento' },
  { label: 'Coca-Cola 600ml', code: '7501055310866', category: 'Bebida' },
  { label: 'CeraVe Limpiador', code: '3337875597180', category: 'Cosmético' },
  { label: 'RXBAR Chocolate', code: '0857777004232', category: 'Snack' },
];

const getCompareShortName = (product, code) => {
  const rawName = String(product?.name || '').trim();
  if (rawName) {
    return rawName.length > 26 ? `${rawName.slice(0, 25).trim()}…` : rawName;
  }
  const cleanCode = String(code || '').trim();
  return cleanCode ? `#${cleanCode}` : 'Producto 1';
};

const ScanScreen = (props) => {
  const { route, navigation } = props;
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, isCompact, isTablet, containerStyle, horizontalPadding } = useResponsive();
  const { userProfile, recordHabitActivity } = useApp();
  const [permission, requestPermission, getPermission] = useCameraPermissions();

  const [appState, setAppState] = useState(AppState.currentState || 'active');
  const [cameraMountReady, setCameraMountReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [cameraKey, setCameraKey] = useState(0);

  const [scanned, setScanned] = useState(false);
  const [lockDetected, setLockDetected] = useState(false);
  const [lockLabel, setLockLabel] = useState('Código detectado');
  const [torchOn, setTorchOn] = useState(false);
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');

  // Comparar 2 state
  const [scanMode, setScanMode] = useState('normal');
  const [firstCompareProduct, setFirstCompareProduct] = useState(null);
  const [firstCompareCode, setFirstCompareCode] = useState(null);
  const [compareHint, setCompareHint] = useState('');

  const laserAnim = useRef(new Animated.Value(0)).current;
  const lockScaleAnim = useRef(new Animated.Value(1)).current;
  const lockFlashAnim = useRef(new Animated.Value(0)).current;
  const navTimerRef = useRef(null);
  const lockFadeTimerRef = useRef(null);
  const hintTimerRef = useRef(null);
  const previewFetchIdRef = useRef(0);
  const firstCompareProductRef = useRef(null);
  const firstCompareCodeRef = useRef(null);
  const scanModeRef = useRef('normal');

  const isAppActive = appState === 'active';
  const hasPermission = Boolean(permission?.granted);

  // Responsive reticle sizing across iPhone SE, standard iPhones, and iPads
  const reticleWidth = Math.round(
    Math.min(isTablet ? 360 : 300, Math.max(230, width * (isCompact ? 0.78 : 0.72)))
  );
  const reticleHeight = Math.round(reticleWidth * 0.66);

  const clearPendingNav = useCallback(() => {
    if (navTimerRef.current) {
      clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (lockFadeTimerRef.current) {
      clearTimeout(lockFadeTimerRef.current);
      lockFadeTimerRef.current = null;
    }
  }, []);

  const clearCompareHint = useCallback(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setCompareHint('');
  }, []);

  const showCompareHint = useCallback((message) => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setCompareHint(message);
    hintTimerRef.current = setTimeout(() => {
      hintTimerRef.current = null;
      setCompareHint('');
    }, COMPARE_HINT_DURATION_MS);
  }, []);

  const clearCompareDraft = useCallback(() => {
    previewFetchIdRef.current += 1;
    firstCompareProductRef.current = null;
    firstCompareCodeRef.current = null;
    setFirstCompareProduct(null);
    setFirstCompareCode(null);
    clearCompareHint();
  }, [clearCompareHint]);

  const trackScanActivity = useCallback(
    (barcode) => {
      if (typeof recordHabitActivity === 'function' && barcode) {
        Promise.resolve(recordHabitActivity('scan', { barcode })).catch(() => {});
      }
    },
    [recordHabitActivity]
  );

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
      clearPendingNav();
      clearCompareHint();
      setScanned(false);
      setLockDetected(false);
      setLockLabel('Código detectado');
      setCameraError(null);
      lockScaleAnim.setValue(1);
      lockFlashAnim.setValue(0);
      if (Platform.OS !== 'web') {
        getPermission?.();
      }
      return () => {
        clearPendingNav();
        clearCompareHint();
        previewFetchIdRef.current += 1;
        setTorchOn(false);
        setCameraReady(false);
        setCameraMountReady(false);
        setLockDetected(false);
      };
    }, [getPermission, clearPendingNav, clearCompareHint, lockScaleAnim, lockFlashAnim])
  );

  // Sync Comparar 2 route params on focus (e.g. jumping from CompareScreen with Product A preloaded)
  useEffect(() => {
    if (!isFocused) return;
    const modeParam = route?.params?.mode;
    const compareProdParam = route?.params?.compareWithProduct;
    if (modeParam === undefined && compareProdParam === undefined) return;

    if (modeParam === 'compare' || compareProdParam) {
      setScanMode('compare');
      scanModeRef.current = 'compare';
      clearCompareHint();
      if (compareProdParam) {
        const preloadedCode = String(
          compareProdParam.barcode || compareProdParam.id || ''
        ).trim();
        previewFetchIdRef.current += 1;
        firstCompareProductRef.current = compareProdParam;
        firstCompareCodeRef.current = preloadedCode || null;
        setFirstCompareProduct(compareProdParam);
        setFirstCompareCode(preloadedCode || null);
      } else if (compareProdParam === null) {
        clearCompareDraft();
      }
    } else if (modeParam === 'normal') {
      setScanMode('normal');
      scanModeRef.current = 'normal';
      clearCompareDraft();
    }

    navigation.setParams?.({ mode: undefined, compareWithProduct: undefined });
  }, [
    isFocused,
    route?.params?.mode,
    route?.params?.compareWithProduct,
    navigation,
    clearCompareHint,
    clearCompareDraft,
  ]);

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
  }, [
    isFocused,
    hasPermission,
    cameraMountReady,
    scanned,
    manualModalVisible,
    cameraError,
    laserAnim,
  ]);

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

  const playLockFlash = useCallback(
    (labelText = 'Código detectado') => {
      setLockLabel(labelText);
      setLockDetected(true);
      lockFlashAnim.setValue(0);
      lockScaleAnim.setValue(1);

      Animated.parallel([
        Animated.sequence([
          Animated.timing(lockFlashAnim, {
            toValue: 1,
            duration: 110,
            useNativeDriver: true,
          }),
          Animated.timing(lockFlashAnim, {
            toValue: 0.35,
            duration: 160,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.spring(lockScaleAnim, {
            toValue: 1.04,
            tension: 300,
            friction: 16,
            useNativeDriver: true,
          }),
          Animated.spring(lockScaleAnim, {
            toValue: 1,
            tension: 260,
            friction: 18,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    },
    [lockFlashAnim, lockScaleAnim]
  );

  const navigateWithBarcode = useCallback(
    (rawBarcode, options = {}) => {
      const { withLockFlash = false } = options;
      const cleanCode = String(rawBarcode || '').trim();
      if (!cleanCode) return;

      const activeMode = scanModeRef.current;

      // Mode: Comparar 2
      if (activeMode === 'compare') {
        const existingCodeA =
          firstCompareCodeRef.current ||
          String(
            firstCompareProductRef.current?.barcode ||
              firstCompareProductRef.current?.id ||
              ''
          ).trim();
        const existingIdA = String(firstCompareProductRef.current?.id || '').trim();

        // Barcode #1
        if (!existingCodeA) {
          clearPendingNav();
          clearCompareHint();
          trackScanActivity(cleanCode);

          firstCompareCodeRef.current = cleanCode;
          firstCompareProductRef.current = null;
          setFirstCompareCode(cleanCode);
          setFirstCompareProduct(null);

          // Quietly resolve preview in background while keeping barcode fallback visible
          const fetchId = ++previewFetchIdRef.current;
          ProductService.getProductByBarcode(cleanCode, userProfile)
            .then((prod) => {
              if (fetchId !== previewFetchIdRef.current) return;
              if (firstCompareCodeRef.current !== cleanCode) return;
              if (prod) {
                firstCompareProductRef.current = prod;
                setFirstCompareProduct(prod);
              }
            })
            .catch(() => {
              // Silent fallback: CompareScreen will fetch by barcodeA
            });

          if (!withLockFlash) {
            setScanned(false);
            return;
          }

          setScanned(true);
          playLockFlash('1/2 listo');

          lockFadeTimerRef.current = setTimeout(() => {
            lockFadeTimerRef.current = null;
            setLockDetected(false);
          }, LOCK_FLASH_MS);

          navTimerRef.current = setTimeout(() => {
            navTimerRef.current = null;
            setScanned(false);
          }, COMPARE_REARM_MS);
          return;
        }

        // Duplicate barcode check on scan #2
        if (cleanCode === existingCodeA || (existingIdA && cleanCode === existingIdA)) {
          showCompareHint('Escanea un producto distinto');
          if (withLockFlash) {
            clearPendingNav();
            setScanned(true);
            navTimerRef.current = setTimeout(() => {
              navTimerRef.current = null;
              setScanned(false);
            }, COMPARE_DUPLICATE_REARM_MS);
          }
          return;
        }

        // Barcode #2 -> navigate straight to Compare
        clearPendingNav();
        clearCompareHint();
        setScanned(true);
        setTorchOn(false);
        trackScanActivity(cleanCode);

        const finishCompareNavigation = () => {
          const productA = firstCompareProductRef.current;
          const barcodeA = existingCodeA;
          previewFetchIdRef.current += 1;
          firstCompareProductRef.current = null;
          firstCompareCodeRef.current = null;
          setFirstCompareProduct(null);
          setFirstCompareCode(null);
          setLockDetected(false);
          navigation.navigate('Compare', {
            productA,
            barcodeA,
            barcodeB: cleanCode,
          });
        };

        if (!withLockFlash) {
          finishCompareNavigation();
          return;
        }

        playLockFlash('Comparando...');
        navTimerRef.current = setTimeout(() => {
          navTimerRef.current = null;
          finishCompareNavigation();
        }, LOCK_FLASH_MS);
        return;
      }

      // Mode: Normal
      clearPendingNav();
      setScanned(true);
      setTorchOn(false);
      trackScanActivity(cleanCode);

      if (!withLockFlash) {
        navigation.navigate('ProductDetails', { barcode: cleanCode });
        return;
      }

      playLockFlash('Código detectado');

      navTimerRef.current = setTimeout(() => {
        navTimerRef.current = null;
        setLockDetected(false);
        navigation.navigate('ProductDetails', { barcode: cleanCode });
      }, LOCK_FLASH_MS);
    },
    [
      navigation,
      userProfile,
      clearPendingNav,
      clearCompareHint,
      showCompareHint,
      trackScanActivity,
      playLockFlash,
    ]
  );

  const handleBarCodeScanned = useCallback(
    ({ data }) => {
      if (scanned || manualModalVisible) return;
      const clean = String(data || '').trim();
      if (!clean) return;
      navigateWithBarcode(clean, { withLockFlash: true });
    },
    [scanned, manualModalVisible, navigateWithBarcode]
  );

  const handleCameraReady = useCallback(() => {
    setCameraReady(true);
    setCameraError(null);
  }, []);

  const handleCameraMountError = useCallback((event) => {
    const message = event?.message || 'No se pudo iniciar la cámara.';
    if (__DEV__) {
      console.warn('[ScanScreen] Camera mount error:', message);
    }
    setCameraReady(false);
    setCameraError(message);
  }, []);

  const handleModeChange = useCallback(
    (nextMode) => {
      if (nextMode === scanModeRef.current) return;
      clearPendingNav();
      clearCompareHint();
      setLockDetected(false);
      setScanned(false);
      setScanMode(nextMode);
      scanModeRef.current = nextMode;
    },
    [clearPendingNav, clearCompareHint]
  );

  const handleClearCompareDraft = useCallback(() => {
    clearPendingNav();
    clearCompareDraft();
    setScanned(false);
    setLockDetected(false);
  }, [clearPendingNav, clearCompareDraft]);

  const handleManualSubmit = () => {
    const clean = manualCode.replace(/\s+/g, '');
    if (clean.length < 4) {
      setManualError('Ingresa al menos 4 dígitos.');
      return;
    }
    if (
      scanModeRef.current === 'compare' &&
      firstCompareCodeRef.current &&
      clean === firstCompareCodeRef.current
    ) {
      setManualError('Escanea o ingresa un producto distinto.');
      return;
    }
    setManualError('');
    setManualModalVisible(false);
    setManualCode('');
    navigateWithBarcode(clean, { withLockFlash: false });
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

  const hasFirstCompare = Boolean(firstCompareCode || firstCompareProduct);
  const firstCompareShortName = getCompareShortName(firstCompareProduct, firstCompareCode);

  const renderManualModal = () => {
    const isCompareSecond = scanMode === 'compare' && hasFirstCompare;
    const modalHeading =
      scanMode === 'compare'
        ? isCompareSecond
          ? '2° producto (Comparar)'
          : '1° producto (Comparar)'
        : 'Código manual';
    const submitLabel =
      scanMode === 'compare'
        ? isCompareSecond
          ? 'Comparar ahora'
          : 'Fijar 1° producto'
        : 'Analizar';

    return (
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
          <View style={[styles.modalSheet, isTablet && styles.modalSheetTablet]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{modalHeading}</Text>
              <PressableScale
                style={styles.modalCloseBtn}
                onPress={closeManualModal}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                scaleTo={0.92}
                accessibilityLabel="Cerrar"
              >
                <Feather name="x" size={18} color={colors.text.secondary} />
              </PressableScale>
            </View>

            <View style={styles.modalInputWrap}>
              <Feather name="hash" size={18} color={colors.text.light} />
              <TextInput
                style={styles.modalInput}
                placeholder="7501055310866"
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
                <PressableScale
                  onPress={() => setManualCode('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  scaleTo={0.9}
                >
                  <Feather name="x-circle" size={16} color={colors.text.light} />
                </PressableScale>
              )}
            </View>

            {Boolean(manualError) && (
              <Text style={styles.modalError}>{manualError}</Text>
            )}

            <PressableScale
              style={styles.modalSubmitBtn}
              onPress={handleManualSubmit}
              scaleTo={0.97}
            >
              <Feather
                name={scanMode === 'compare' ? 'columns' : 'search'}
                size={17}
                color={colors.white}
              />
              <Text style={styles.modalSubmitText}>{submitLabel}</Text>
            </PressableScale>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  // Web Fallback
  if (Platform.OS === 'web') {
    const isWebCompareSecond = scanMode === 'compare' && hasFirstCompare;

    return (
      <SafeAreaView style={styles.webSafeContainer}>
        <ScrollView
          contentContainerStyle={[
            styles.webScrollContent,
            containerStyle,
            { paddingHorizontal: horizontalPadding },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.webCard}>
            {/* Mode Switcher on Web so Comparar 2 is testable on web too */}
            <View style={styles.webModeSegment}>
              <PressableScale
                style={[
                  styles.webModeOption,
                  scanMode === 'normal' && styles.webModeOptionActive,
                ]}
                onPress={() => handleModeChange('normal')}
                scaleTo={0.97}
              >
                <Text
                  style={[
                    styles.webModeOptionText,
                    scanMode === 'normal' && styles.webModeOptionTextActive,
                  ]}
                >
                  Normal
                </Text>
              </PressableScale>
              <PressableScale
                style={[
                  styles.webModeOption,
                  scanMode === 'compare' && styles.webModeOptionActive,
                ]}
                onPress={() => handleModeChange('compare')}
                scaleTo={0.97}
              >
                <Feather
                  name="columns"
                  size={13}
                  color={scanMode === 'compare' ? colors.white : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.webModeOptionText,
                    scanMode === 'compare' && styles.webModeOptionTextActive,
                  ]}
                >
                  Comparar 2
                </Text>
              </PressableScale>
            </View>

            <View style={styles.webIconCircle}>
              <Feather
                name={scanMode === 'compare' ? 'columns' : 'camera-off'}
                size={26}
                color={colors.primary}
              />
            </View>
            <Text style={styles.webTitle}>
              {scanMode === 'compare' ? 'Comparar 2 productos' : 'Escáner en móvil'}
            </Text>
            <Text style={styles.webSubtitle}>
              {scanMode === 'compare'
                ? isWebCompareSecond
                  ? 'Ingresa o elige el 2° código para ver el ganador.'
                  : 'Elige o ingresa 2 códigos de barras para compararlos.'
                : 'Ingresa un código de barras para analizar en web.'}
            </Text>

            {scanMode === 'compare' && hasFirstCompare && (
              <View style={styles.webCompareDraftPill}>
                <ProductArtwork
                  product={firstCompareProduct}
                  name={firstCompareProduct?.name || firstCompareCode}
                  size={34}
                  borderRadius={8}
                />
                <View style={styles.webCompareDraftBody}>
                  <Text style={styles.webCompareDraftTitle} numberOfLines={1}>
                    1/2 listo · {firstCompareShortName}
                  </Text>
                  <Text style={styles.webCompareDraftSub} numberOfLines={1}>
                    Escanea o elige el 2°
                  </Text>
                </View>
                <PressableScale
                  style={styles.webCompareDraftClear}
                  onPress={handleClearCompareDraft}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  scaleTo={0.9}
                  accessibilityLabel="Quitar primer producto"
                >
                  <Feather name="x" size={14} color={colors.text.secondary} />
                </PressableScale>
              </View>
            )}

            {Boolean(compareHint) && (
              <View style={styles.webHintBanner}>
                <Feather name="alert-circle" size={14} color={colors.status.warning} />
                <Text style={styles.webHintText}>{compareHint}</Text>
              </View>
            )}

            <View style={styles.webInputWrap}>
              <Feather name="hash" size={18} color={colors.text.light} />
              <TextInput
                style={styles.webInput}
                placeholder={isWebCompareSecond ? 'Código del 2° producto' : '3017620422003'}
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

            <PressableScale
              style={styles.webSubmitButton}
              onPress={handleManualSubmit}
              scaleTo={0.97}
            >
              <Feather
                name={scanMode === 'compare' ? 'columns' : 'search'}
                size={17}
                color={colors.white}
              />
              <Text style={styles.webSubmitButtonText}>
                {scanMode === 'compare'
                  ? isWebCompareSecond
                    ? 'Comparar'
                    : 'Fijar 1° producto'
                  : 'Buscar'}
              </Text>
            </PressableScale>

            <View style={styles.samplesSection}>
              <Text style={styles.samplesHeading}>Ejemplos</Text>
              <View style={styles.samplesGrid}>
                {WEB_SAMPLE_BARCODES.map((sample) => {
                  const isSelectedFirst =
                    scanMode === 'compare' && firstCompareCode === sample.code;
                  return (
                    <PressableScale
                      key={sample.code}
                      style={[
                        styles.sampleChip,
                        isSelectedFirst && styles.sampleChipSelected,
                      ]}
                      onPress={() => navigateWithBarcode(sample.code, { withLockFlash: false })}
                      scaleTo={0.98}
                    >
                      <View style={styles.sampleInfo}>
                        <Text style={styles.sampleLabel}>{sample.label}</Text>
                        <Text style={styles.sampleMeta}>
                          {sample.category} · {sample.code}
                        </Text>
                      </View>
                      {isSelectedFirst ? (
                        <View style={styles.samplePickedBadge}>
                          <Text style={styles.samplePickedText}>1°</Text>
                        </View>
                      ) : (
                        <Feather name="arrow-right" size={15} color={colors.primary} />
                      )}
                    </PressableScale>
                  );
                })}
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
            <Feather name="camera-off" size={30} color={colors.primary} />
          </View>
          <Text style={styles.permissionTitle}>Acceso a la cámara</Text>
          <Text style={styles.permissionBody}>
            Escanea códigos de barras en tu dispositivo.
          </Text>

          {permanentlyDenied ? (
            <PressableScale
              style={styles.permissionPrimaryBtn}
              onPress={() => Linking.openSettings()}
              scaleTo={0.97}
            >
              <Feather name="settings" size={17} color={colors.white} />
              <Text style={styles.permissionPrimaryText}>Abrir Ajustes</Text>
            </PressableScale>
          ) : (
            <PressableScale
              style={styles.permissionPrimaryBtn}
              onPress={handleRequestPermission}
              scaleTo={0.97}
            >
              <Feather name="camera" size={17} color={colors.white} />
              <Text style={styles.permissionPrimaryText}>Permitir cámara</Text>
            </PressableScale>
          )}

          <PressableScale
            style={styles.permissionSecondaryBtn}
            onPress={openManualModal}
            scaleTo={0.97}
          >
            <Feather name="edit-3" size={16} color={colors.primaryDark} />
            <Text style={styles.permissionSecondaryText}>Código manual</Text>
          </PressableScale>
        </View>
        {renderManualModal()}
      </SafeAreaView>
    );
  }

  const laserTranslateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, Math.max(24, reticleHeight - 16)],
  });

  const shouldRenderCamera = isFocused && hasPermission && isAppActive && cameraMountReady;
  const idleBottomLabel =
    scanMode === 'compare'
      ? hasFirstCompare
        ? 'Escanea el 2° producto'
        : 'Escanea el 1° producto'
      : 'Centra el código';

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
          active={isFocused && isAppActive && cameraMountReady && !manualModalVisible}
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
        {/* Top Controls + Compact Mode Segmented Pill */}
        <View
          style={[
            styles.topBar,
            {
              paddingTop: Math.max(insets.top + 12, 20),
              paddingHorizontal: horizontalPadding,
            },
          ]}
        >
          <View style={styles.topBarRow}>
            <PressableScale
              style={[styles.controlPill, torchOn && styles.controlPillActive]}
              onPress={() => setTorchOn((prev) => !prev)}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel={torchOn ? 'Apagar linterna' : 'Encender linterna'}
            >
              <Feather
                name={torchOn ? 'zap' : 'zap-off'}
                size={15}
                color={torchOn ? colors.premium.dark : colors.white}
              />
              <Text style={[styles.controlPillText, torchOn && styles.controlPillTextActive]}>
                Linterna
              </Text>
            </PressableScale>

            <PressableScale
              style={styles.controlPill}
              onPress={openManualModal}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Ingresar código manual"
            >
              <Feather name="edit-3" size={15} color={colors.white} />
              <Text style={styles.controlPillText}>Manual</Text>
            </PressableScale>
          </View>

          {/* Compact translucent Normal | Comparar 2 segmented pill */}
          <View style={styles.modeSegmentWrap}>
            <PressableScale
              style={[
                styles.modeSegmentOption,
                scanMode === 'normal' && styles.modeSegmentOptionActive,
              ]}
              onPress={() => handleModeChange('normal')}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel="Modo escaneo normal"
            >
              <Text
                style={[
                  styles.modeSegmentText,
                  scanMode === 'normal' && styles.modeSegmentTextActive,
                ]}
              >
                Normal
              </Text>
            </PressableScale>

            <PressableScale
              style={[
                styles.modeSegmentOption,
                scanMode === 'compare' && styles.modeSegmentOptionActive,
              ]}
              onPress={() => handleModeChange('compare')}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel="Modo Comparar 2 productos"
            >
              <Feather
                name="columns"
                size={12}
                color={scanMode === 'compare' ? colors.premium.dark : 'rgba(255, 255, 255, 0.85)'}
              />
              <Text
                style={[
                  styles.modeSegmentText,
                  scanMode === 'compare' && styles.modeSegmentTextActive,
                ]}
              >
                Comparar 2
              </Text>
            </PressableScale>
          </View>
        </View>

        {/* Center Reticle or Error / Loading state */}
        <View style={styles.centerStage} pointerEvents="box-none">
          {cameraError ? (
            <View style={styles.cameraErrorCard}>
              <Feather name="alert-circle" size={28} color={colors.status.warning} />
              <Text style={styles.cameraErrorTitle}>Cámara no disponible</Text>
              <Text style={styles.cameraErrorText}>{cameraError}</Text>
              <PressableScale
                style={styles.retryCameraBtn}
                onPress={handleRetryCamera}
                scaleTo={0.96}
              >
                <Feather name="refresh-cw" size={15} color={colors.white} />
                <Text style={styles.retryCameraText}>Reintentar</Text>
              </PressableScale>
              <PressableScale
                style={styles.fallbackManualBtn}
                onPress={openManualModal}
                scaleTo={0.96}
              >
                <Text style={styles.fallbackManualText}>Código manual</Text>
              </PressableScale>
            </View>
          ) : (
            <>
              {/* Floating glass pill when 1/2 product is locked in Comparar 2 mode */}
              {scanMode === 'compare' && hasFirstCompare && (
                <View
                  style={[
                    styles.compareDraftPill,
                    { maxWidth: Math.min(reticleWidth + 28, width - horizontalPadding * 2) },
                  ]}
                >
                  <ProductArtwork
                    product={firstCompareProduct}
                    name={firstCompareProduct?.name || firstCompareCode}
                    size={34}
                    borderRadius={8}
                  />
                  <View style={styles.compareDraftBody}>
                    <Text style={styles.compareDraftTitle} numberOfLines={1}>
                      1/2 listo · {firstCompareShortName}
                    </Text>
                    <Text style={styles.compareDraftSub} numberOfLines={1}>
                      Escanea el 2°
                    </Text>
                  </View>
                  <PressableScale
                    style={styles.compareDraftClearBtn}
                    onPress={handleClearCompareDraft}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    scaleTo={0.9}
                    accessibilityRole="button"
                    accessibilityLabel="Quitar primer producto"
                  >
                    <Feather name="x" size={14} color={colors.white} />
                  </PressableScale>
                </View>
              )}

              <View style={styles.reticleContainer} pointerEvents="none">
                <Animated.View
                  style={[
                    styles.reticleFrame,
                    {
                      width: reticleWidth,
                      height: reticleHeight,
                      transform: [{ scale: lockScaleAnim }],
                    },
                    lockDetected && styles.reticleFrameLocked,
                  ]}
                >
                  {/* Instant emerald lock flash fill */}
                  <Animated.View
                    style={[
                      styles.lockFlashOverlay,
                      { opacity: lockFlashAnim },
                    ]}
                    pointerEvents="none"
                  />

                  {/* Four aligned emerald corner brackets */}
                  <View style={[styles.corner, styles.cornerTL, lockDetected && styles.cornerLocked]} />
                  <View style={[styles.corner, styles.cornerTR, lockDetected && styles.cornerLocked]} />
                  <View style={[styles.corner, styles.cornerBL, lockDetected && styles.cornerLocked]} />
                  <View style={[styles.corner, styles.cornerBR, lockDetected && styles.cornerLocked]} />

                  {/* Loading indicator while native camera warms up */}
                  {!cameraReady ? (
                    <View style={styles.cameraWarmupWrap}>
                      <ActivityIndicator size="small" color="#4ADE80" />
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
                </Animated.View>
              </View>
            </>
          )}
        </View>

        {/* Bottom Status Pill (tab bar already consumes bottom safe area) */}
        <View style={styles.bottomBar}>
          {lockDetected ? (
            <View style={styles.detectedPill}>
              <Feather name="check-circle" size={15} color={colors.white} />
              <Text style={styles.detectedPillText}>{lockLabel}</Text>
            </View>
          ) : Boolean(compareHint) ? (
            <View style={styles.compareHintPill}>
              <Feather name="alert-circle" size={15} color={colors.white} />
              <Text style={styles.detectedPillText}>{compareHint}</Text>
            </View>
          ) : scanned && scanMode === 'normal' ? (
            <PressableScale
              style={styles.resetPill}
              onPress={() => setScanned(false)}
              scaleTo={0.95}
            >
              <Feather name="refresh-cw" size={15} color={colors.white} />
              <Text style={styles.bottomPillText}>Escanear otro</Text>
            </PressableScale>
          ) : (
            <View style={styles.bottomPill}>
              <Feather
                name={scanMode === 'compare' ? 'columns' : 'maximize'}
                size={14}
                color={colors.primaryLight}
              />
              <Text style={styles.bottomPillText}>{idleBottomLabel}</Text>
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
    paddingBottom: spacing.md,
    backgroundColor: 'rgba(2, 6, 23, 0.36)',
    gap: 10,
  },
  topBarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modeSegmentWrap: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: radii.full,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    gap: 3,
  },
  modeSegmentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  modeSegmentOptionActive: {
    backgroundColor: colors.primarySoft,
  },
  modeSegmentText: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.88)',
    fontWeight: '700',
    fontSize: 12,
  },
  modeSegmentTextActive: {
    color: colors.premium.dark,
  },
  controlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 9,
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
  compareDraftPill: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    borderRadius: radii.lg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.5)',
    ...shadows.md,
  },
  compareDraftBody: {
    flex: 1,
    minWidth: 0,
  },
  compareDraftTitle: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 17,
  },
  compareDraftSub: {
    ...typography.micro,
    color: colors.primaryLight,
    fontWeight: '600',
    fontSize: 11,
    marginTop: 1,
  },
  compareDraftClearBtn: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleFrame: {
    borderRadius: CORNER_RADIUS,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'rgba(2, 6, 23, 0.14)',
  },
  reticleFrameLocked: {
    borderWidth: 2,
    borderColor: '#4ADE80',
    shadowColor: '#4ADE80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 16,
  },
  lockFlashOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: CORNER_RADIUS - 1,
    backgroundColor: 'rgba(74, 222, 128, 0.28)',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#4ADE80',
  },
  cornerLocked: {
    borderColor: '#86EFAC',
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
    backgroundColor: 'rgba(2, 6, 23, 0.36)',
  },
  bottomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  detectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#86EFAC',
    ...shadows.md,
  },
  compareHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.warning,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: '#FDE68A',
    ...shadows.md,
  },
  detectedPillText: {
    ...typography.caption,
    color: colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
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
  modalSheetTablet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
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
    marginBottom: spacing.md,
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
  permissionCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  permissionIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  permissionTitle: {
    ...typography.h2,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.xs + 2,
  },
  permissionBody: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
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
    paddingVertical: spacing.lg,
  },
  webCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  webModeSegment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.full,
    padding: 3,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  webModeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: radii.full,
  },
  webModeOptionActive: {
    backgroundColor: colors.primary,
  },
  webModeOptionText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '700',
    fontSize: 13,
  },
  webModeOptionTextActive: {
    color: colors.white,
  },
  webCompareDraftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  webCompareDraftBody: {
    flex: 1,
    minWidth: 0,
  },
  webCompareDraftTitle: {
    ...typography.caption,
    color: colors.premium.dark,
    fontWeight: '700',
    fontSize: 13,
  },
  webCompareDraftSub: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '600',
    marginTop: 1,
  },
  webCompareDraftClear: {
    width: 26,
    height: 26,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webHintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.status.warningBg,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: spacing.sm + 2,
  },
  webHintText: {
    ...typography.caption,
    color: colors.status.warning,
    fontWeight: '600',
    flex: 1,
  },
  webIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
    marginBottom: spacing.xs,
  },
  webSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    fontSize: 14,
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
    height: 48,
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
    paddingVertical: 13,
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
    ...typography.micro,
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
  sampleChipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  sampleInfo: {
    flex: 1,
    marginRight: spacing.sm,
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
  samplePickedBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.full,
  },
  samplePickedText: {
    ...typography.micro,
    color: colors.white,
    fontWeight: '800',
    fontSize: 11,
  },
});

export default ScanScreen;
