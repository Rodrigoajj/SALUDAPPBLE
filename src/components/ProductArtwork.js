import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, View } from 'react-native';
import { colors } from '../styles/theme';
import { getProductFallbackImage } from '../utils/productArtwork';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Displays a product's real photograph when available with smooth fade-in,
 * falling back seamlessly to SaludAppble's cohesive bespoke category artwork.
 */
function ProductArtwork({
  product = null,
  uri = null,
  category = null,
  name = null,
  size = 56,
  borderRadius = 12,
  style = null,
  resizeMode = 'cover',
}) {
  const rawUri = uri ?? product?.image_url ?? product?.imageUrl ?? null;
  const imageUri =
    typeof rawUri === 'string' && rawUri.trim().length > 0 ? rawUri.trim() : null;

  const fallbackSource = getProductFallbackImage(
    product || category,
    name || product?.name || ''
  );

  const [failed, setFailed] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setFailed(false);
    fadeAnim.setValue(0);
  }, [imageUri, fadeAnim]);

  const handleLoad = useCallback(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [fadeAnim]);

  const handleError = useCallback(() => {
    setFailed(true);
  }, []);

  const showRemote = Boolean(imageUri && !failed);
  const innerInset = Math.max(2, Math.round(size * 0.06));

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: showRemote ? colors.surface : colors.surfaceAlt,
        },
        style,
      ]}
    >
      {showRemote ? (
        <Animated.Image
          source={{ uri: imageUri }}
          resizeMode="contain"
          onLoad={handleLoad}
          onError={handleError}
          accessibilityIgnoresInvertColors
          style={[
            styles.remoteImage,
            {
              top: innerInset,
              right: innerInset,
              bottom: innerInset,
              left: innerInset,
              opacity: fadeAnim,
            },
          ]}
        />
      ) : (
        <Image
          source={fallbackSource}
          resizeMode={resizeMode}
          accessibilityIgnoresInvertColors
          style={styles.fallbackImage}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  remoteImage: {
    position: 'absolute',
  },
  fallbackImage: {
    width: '100%',
    height: '100%',
  },
});

export default memo(ProductArtwork);
