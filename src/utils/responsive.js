import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { colors } from '../styles/theme';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Adaptive layout metrics backed by live window dimensions across
 * compact phones (iPhone SE), standard phones, tablets (iPad), and desktop web.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const isCompact = width < 375;
    const isTablet = width >= 768;
    const isDesktop = width >= 1024;
    const contentMaxWidth = isDesktop ? 920 : isTablet ? 720 : width;
    const horizontalPadding = isCompact ? 12 : isTablet ? 24 : 16;
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    return {
      width,
      height,
      isCompact,
      isTablet,
      isDesktop,
      contentMaxWidth,
      horizontalPadding,
      numColumns,
      containerStyle: {
        width: '100%',
        maxWidth: contentMaxWidth,
        alignSelf: 'center',
      },
    };
  }, [width, height]);
}

/**
 * Tactile spring-physics pressable for cards, chips, pills, and CTAs.
 */
export function PressableScale({
  children,
  onPress,
  style,
  scaleTo = 0.97,
  disabled = false,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  onPressIn,
  onPressOut,
  ...rest
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: USE_NATIVE_DRIVER,
      tension: 260,
      friction: 20,
    }).start();
  };

  const handlePressIn = (event) => {
    if (!disabled) {
      animateTo(scaleTo);
    }
    if (typeof onPressIn === 'function') {
      onPressIn(event);
    }
  };

  const handlePressOut = (event) => {
    animateTo(1);
    if (typeof onPressOut === 'function') {
      onPressOut(event);
    }
  };

  const animatedTransform = { transform: [{ scale }] };

  if (typeof style === 'function') {
    return (
      <Animated.View style={animatedTransform}>
        <Pressable
          onPress={onPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled}
          hitSlop={hitSlop}
          accessibilityRole={accessibilityRole}
          accessibilityLabel={accessibilityLabel}
          style={style}
          {...rest}
        >
          {children}
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      style={[style, animatedTransform]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}

/**
 * Smooth pulsing shimmer skeleton placeholder for zero-jank loading states.
 */
export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style = null,
}) {
  const opacity = useRef(new Animated.Value(0.42)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.88,
          duration: 760,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(opacity, {
          toValue: 0.42,
          duration: 760,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    loop.start();
    return () => {
      loop.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius,
          opacity,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.surfaceAlt,
  },
});

export default {
  useResponsive,
  PressableScale,
  SkeletonBox,
};
