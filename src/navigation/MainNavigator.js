import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useApp } from '../context/AppContext';
import OnboardingScreen from '../screens/OnboardingScreen';
import SearchScreen from '../screens/SearchScreen';
import ScanScreen from '../screens/ScanScreen';
import HistoryScreen from '../screens/HistoryScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ProductDetailsScreen from '../screens/ProductDetailsScreen';
import CompareScreen from '../screens/CompareScreen';
import IngredientDetailsScreen from '../screens/IngredientDetailsScreen';
import LegalScreen from '../screens/LegalScreen';
import { colors, radii, shadows, spacing, typography } from '../styles/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function BrandedSplash() {
  return (
    <View style={styles.splashContainer}>
      <View style={styles.splashLogoWrap}>
        <Feather name="shield" size={40} color={colors.primary} />
      </View>
      <Text style={styles.splashTitle}>SaludAppble</Text>
      <Text style={styles.splashSubtitle}>Entiende lo que consumes</Text>
      <ActivityIndicator size="small" color={colors.primary} style={styles.splashLoader} />
    </View>
  );
}

function TabIcon({ name, color, focused }) {
  return (
    <View style={[styles.iconPill, focused && styles.iconPillActive]}>
      <Feather name={name} size={22} color={color} />
    </View>
  );
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8);

  return (
    <Tab.Navigator
      initialRouteName="Buscar"
      detachInactiveScreens={false} // Preserved for iOS New Architecture safety
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          color: colors.text.primary,
          fontSize: 18,
          fontWeight: '700',
        },
        headerTintColor: colors.text.primary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 60 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
          ...shadows.sm,
        },
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.text.light,
        tabBarHideOnKeyboard: Platform.OS === 'android',
      }}
    >
      <Tab.Screen
        name="Buscar"
        component={SearchScreen}
        options={{
          headerShown: false,
          tabBarLabel: 'Buscar',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="search" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Escanear"
        component={ScanScreen}
        options={{
          headerShown: false,
          tabBarLabel: 'Escanear',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="camera" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Historial"
        component={HistoryScreen}
        options={{
          headerShown: false,
          title: 'Mi Casa',
          tabBarLabel: 'Mi Casa',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" color={color} focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Ajustes"
        component={SettingsScreen}
        options={{
          headerShown: true,
          title: 'Ajustes',
          tabBarLabel: 'Ajustes',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="sliders" color={color} focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function MainNavigator() {
  const { onboardingDone, onboardingLoaded } = useApp();

  if (!onboardingLoaded) {
    return <BrandedSplash />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerShadowVisible: false,
        headerTintColor: colors.text.primary,
        headerTitleStyle: {
          color: colors.text.primary,
          fontSize: 17,
          fontWeight: '700',
        },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      {!onboardingDone ? (
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ProductDetails"
            component={ProductDetailsScreen}
            options={{ title: 'Análisis del Producto' }}
          />
          <Stack.Screen
            name="Compare"
            component={CompareScreen}
            options={{ title: 'Comparar VS' }}
          />
          <Stack.Screen
            name="IngredientDetails"
            component={IngredientDetailsScreen}
            options={{ title: 'Ingrediente' }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{ title: 'Ajustes' }}
          />
        </>
      )}
      <Stack.Screen
        name="Legal"
        component={LegalScreen}
        options={{ title: 'Información Legal' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  splashLogoWrap: {
    width: 84,
    height: 84,
    borderRadius: radii.xl,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  splashTitle: {
    ...typography.h1,
    color: colors.text.primary,
  },
  splashSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  splashLoader: {
    marginTop: spacing.lg,
  },
  iconPill: {
    width: 44,
    height: 30,
    borderRadius: radii.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.primarySoft,
  },
});
