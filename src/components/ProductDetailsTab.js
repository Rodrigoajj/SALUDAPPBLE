import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import AIService from '../services/AIService';
import { useResponsive, PressableScale } from '../utils/responsive';

const CATEGORY_LABELS = {
  alimento: 'Alimento',
  bebida: 'Bebida',
  suplemento: 'Suplemento',
  higiene: 'Higiene',
  cosmetico: 'Cosmético',
  medicamento: 'Medicamento',
  general: 'Producto',
};

const isFiniteNumber = (val) => typeof val === 'number' && Number.isFinite(val);

const formatNumber = (val, decimals = 1) => {
  if (!isFiniteNumber(val)) return String(val);
  if (decimals === 0 || Number.isInteger(val)) return String(Math.round(val));
  return val.toFixed(decimals).replace(/\.0$/, '');
};

const cleanLabelText = (raw) => {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/^[a-z]{2}:/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

const normalizeTextBlock = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const str = String(value).trim();
  return str ? [str] : [];
};

/**
 * Computes self-explanatory visual progress bar metrics (color + percentage fill)
 * aligned with Chilean MINSAL thresholds and healthy nutrient targets per 100g/100ml.
 */
const getNutrientVisual = (key, value, isLiquid) => {
  if (!isFiniteNumber(value)) return { pct: 0, color: colors.text.light, isAlert: false };

  const computePct = (max) => {
    if (value <= 0) return 0;
    return Math.max(6, Math.min(100, Math.round((value / max) * 100)));
  };

  switch (key) {
    case 'calories': {
      const high = isLiquid ? 70 : 275;
      const med = isLiquid ? 35 : 150;
      const max = isLiquid ? 120 : 500;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    case 'proteins': {
      const max = isLiquid ? 12 : 25;
      const color =
        value >= (isLiquid ? 5 : 10)
          ? colors.status.success
          : value >= (isLiquid ? 2 : 4)
            ? colors.primaryLight
            : colors.text.light;
      return { pct: computePct(max), color, isAlert: false };
    }
    case 'carbs': {
      const high = isLiquid ? 12 : 55;
      const med = isLiquid ? 6 : 25;
      const max = isLiquid ? 20 : 75;
      const color =
        value >= high
          ? colors.status.warning
          : value >= med
            ? colors.status.info
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: false };
    }
    case 'sugar': {
      const high = isLiquid ? 5 : 10;
      const med = isLiquid ? 2.5 : 5;
      const max = isLiquid ? 15 : 30;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    case 'fats': {
      const high = isLiquid ? 10 : 20;
      const med = isLiquid ? 4 : 10;
      const max = isLiquid ? 15 : 35;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    case 'saturatedFat': {
      const high = isLiquid ? 3 : 4;
      const med = isLiquid ? 1 : 1.5;
      const max = isLiquid ? 6 : 12;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    case 'fiber': {
      const max = 10;
      const color =
        value >= 3
          ? colors.status.success
          : value >= 1.5
            ? colors.primaryLight
            : colors.text.light;
      return { pct: computePct(max), color, isAlert: false };
    }
    case 'sodiumMg': {
      const high = isLiquid ? 100 : 400;
      const med = isLiquid ? 50 : 120;
      const max = isLiquid ? 220 : 900;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    case 'salt': {
      const high = isLiquid ? 0.25 : 1.0;
      const med = isLiquid ? 0.12 : 0.3;
      const max = isLiquid ? 0.6 : 2.5;
      const color =
        value >= high
          ? colors.status.error
          : value >= med
            ? colors.status.warning
            : colors.status.success;
      return { pct: computePct(max), color, isAlert: value >= high };
    }
    default:
      return { pct: 0, color: colors.text.light, isAlert: false };
  }
};

const Section = ({ title, subtitle, headerRight, icon, iconColor = colors.primary, children }) => (
  <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <Icon name={icon} size={17} color={iconColor} style={styles.sectionIcon} />
        <Text style={styles.sectionTitle} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
      </View>
      {headerRight}
    </View>
    <View style={styles.sectionContent}>{children}</View>
  </View>
);

const ProductDetailsTab = ({ product }) => {
  const navigation = useNavigation();
  const { horizontalPadding, containerStyle, isCompact } = useResponsive();
  if (!product) return null;

  const isFood = ['alimento', 'bebida'].includes(product.category);
  const isLiquid = product.category === 'bebida';
  const isBeauty = ['higiene', 'cosmetico'].includes(product.category);
  const isSupplement = product.category === 'suplemento';
  const isMedication = product.category === 'medicamento';

  const details = product.details || {};
  const info = details.nutritionalInfo || {};

  const resolvedSodiumMg = isFiniteNumber(info.sodiumMg)
    ? info.sodiumMg
    : isFiniteNumber(info.sodium)
      ? info.sodium > 20
        ? info.sodium
        : info.sodium * 1000
      : null;

  const nutritionRows = [
    { key: 'calories', label: 'Energía', value: info.calories, unit: 'kcal', decimals: 0 },
    { key: 'proteins', label: 'Proteínas', value: info.proteins, unit: 'g', decimals: 1 },
    { key: 'carbs', label: 'Carbohidratos', value: info.carbs, unit: 'g', decimals: 1 },
    { key: 'sugar', label: 'Azúcares', value: info.sugar, unit: 'g', decimals: 1, indent: true },
    { key: 'fats', label: 'Grasas', value: info.fats, unit: 'g', decimals: 1 },
    { key: 'saturatedFat', label: 'Saturadas', value: info.saturatedFat, unit: 'g', decimals: 1, indent: true },
    { key: 'fiber', label: 'Fibra', value: info.fiber, unit: 'g', decimals: 1 },
    { key: 'sodiumMg', label: 'Sodio', value: resolvedSodiumMg, unit: 'mg', decimals: 0 },
    resolvedSodiumMg === null
      ? { key: 'salt', label: 'Sal', value: info.salt, unit: 'g', decimals: 2 }
      : null,
  ]
    .filter(Boolean)
    .filter((row) => isFiniteNumber(row.value));

  const showNutritionSection =
    (isFood || isSupplement || nutritionRows.length > 0) && details.nutritionalInfo;

  const allergens = Array.isArray(product.allergens)
    ? product.allergens.map(cleanLabelText).filter(Boolean)
    : [];

  const additives = Array.isArray(product.additives)
    ? product.additives
        .map((a) => String(a || '').replace(/^[a-z]{2}:/i, '').trim().toUpperCase())
        .filter(Boolean)
    : [];

  const activeIngredients = Array.isArray(details.activeIngredients)
    ? details.activeIngredients.filter(Boolean)
    : [];

  const dosageLines = normalizeTextBlock(details.dosage);
  const labelWarnings = normalizeTextBlock(details.warnings);

  const ingredients = Array.isArray(details.ingredients)
    ? details.ingredients.map((i) => String(i || '').trim()).filter(Boolean)
    : [];

  const metadataTiles = [
    { label: 'Marca', value: product.brand || 'Desconocida' },
    { label: 'Categoría', value: CATEGORY_LABELS[product.category] || 'Producto' },
    details.servingSize ? { label: 'Porción', value: details.servingSize } : null,
    product.quantity ? { label: 'Contenido', value: product.quantity } : null,
  ].filter(Boolean);

  const openIngredient = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    navigation.navigate('IngredientDetails', {
      ingredientName: clean,
      category: product.category,
    });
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
      {/* Compact 2-Column Metadata Grid */}
      <View style={styles.metaGrid}>
        {metadataTiles.map((item) => (
          <View key={item.label} style={styles.metaTile}>
            <Text style={styles.metaTileLabel}>{item.label}</Text>
            <Text style={styles.metaTileValue} numberOfLines={2}>
              {item.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Self-Explanatory Visual Nutrition Bars */}
      {showNutritionSection && (
        <Section
          title="Nutrición"
          subtitle={`100 ${isLiquid ? 'ml' : 'g'}`}
          icon="bar-chart-2"
        >
          {nutritionRows.length > 0 ? (
            <View style={styles.nutritionGrid}>
              {nutritionRows.map((row, idx) => {
                const visual = getNutrientVisual(row.key, row.value, isLiquid);
                const isLast = idx === nutritionRows.length - 1;

                return (
                  <View
                    key={row.key}
                    style={[styles.nutritionRow, isLast && styles.nutritionRowLast]}
                  >
                    <Text
                      style={[
                        styles.rowLabel,
                        isCompact && styles.rowLabelCompact,
                        row.indent && styles.rowLabelIndent,
                      ]}
                      numberOfLines={1}
                    >
                      {row.label}
                    </Text>

                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${visual.pct}%`, backgroundColor: visual.color },
                        ]}
                      />
                    </View>

                    <Text
                      style={[
                        styles.rowValue,
                        visual.isAlert && { color: colors.status.error },
                      ]}
                      numberOfLines={1}
                    >
                      {formatNumber(row.value, row.decimals)} {row.unit}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>Sin datos nutricionales declarados.</Text>
          )}
        </Section>
      )}

      {/* Allergens */}
      {allergens.length > 0 && (
        <Section
          title="Alérgenos"
          subtitle={`${allergens.length}`}
          icon="alert-circle"
          iconColor={colors.status.error}
        >
          <View style={styles.chipsWrap}>
            {allergens.map((allergen, idx) => (
              <View key={`${allergen}-${idx}`} style={styles.allergenChip}>
                <Icon name="alert-triangle" size={12} color={colors.status.error} />
                <Text style={styles.allergenChipText}>{allergen}</Text>
              </View>
            ))}
          </View>
        </Section>
      )}

      {/* Detected Additives — strictly using AIService.getIngredientStatus() */}
      {additives.length > 0 && (
        <Section
          title="Aditivos Detectados"
          subtitle={`${additives.length}`}
          icon="sliders"
          iconColor={colors.status.warning}
        >
          <View style={styles.chipsWrap}>
            {additives.map((additive, idx) => {
              const status = AIService.getIngredientStatus(additive, product.category);
              const chipStyle =
                status === 'bad'
                  ? styles.chipBad
                  : status === 'good'
                    ? styles.chipGood
                    : styles.additiveChip;
              const textStyle =
                status === 'bad'
                  ? styles.chipTextBad
                  : status === 'good'
                    ? styles.chipTextGood
                    : styles.additiveChipText;
              const dotColor =
                status === 'bad'
                  ? colors.status.error
                  : status === 'good'
                    ? colors.status.success
                    : colors.status.warning;

              return (
                <PressableScale
                  key={`${additive}-${idx}`}
                  scaleTo={0.95}
                  style={[styles.interactiveChip, chipStyle]}
                  onPress={() => openIngredient(additive)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver aditivo ${additive}`}
                >
                  <View style={[styles.chipDot, { backgroundColor: dotColor }]} />
                  <Text style={[styles.chipText, textStyle]}>{additive}</Text>
                  <Icon name="chevron-right" size={12} color={dotColor} />
                </PressableScale>
              );
            })}
          </View>
        </Section>
      )}

      {/* Active Ingredients (Beauty / Supplements / OTC Meds) */}
      {(isBeauty || isSupplement || isMedication) && activeIngredients.length > 0 && (
        <Section
          title="Activos"
          subtitle={`${activeIngredients.length}`}
          icon="star"
        >
          {activeIngredients.map((item, idx) => {
            const isObj = item && typeof item === 'object';
            const itemName = isObj ? item.name : String(item);
            const concentration = isObj ? item.concentration : null;
            const purpose = isObj ? item.purpose : null;

            return (
              <PressableScale
                key={`${itemName}-${idx}`}
                scaleTo={0.98}
                style={[
                  styles.activeIngredientCard,
                  idx === activeIngredients.length - 1 && { marginBottom: 0 },
                ]}
                onPress={() => openIngredient(itemName)}
                accessibilityRole="button"
                accessibilityLabel={`Ver ingrediente activo ${itemName}`}
              >
                <View style={styles.activeIngredientHeader}>
                  <Text style={styles.activeIngredientName}>{itemName}</Text>
                  {!!concentration && (
                    <View style={styles.concentrationPill}>
                      <Text style={styles.concentrationText}>{concentration}</Text>
                    </View>
                  )}
                  <Icon name="chevron-right" size={15} color={colors.text.light} />
                </View>
                {!!purpose && (
                  <Text style={styles.activeIngredientSubtle} numberOfLines={2}>
                    {purpose}
                  </Text>
                )}
              </PressableScale>
            );
          })}
        </Section>
      )}

      {/* Dosage */}
      {dosageLines.length > 0 && (
        <Section title="Dosis" icon="clock" iconColor={colors.status.info}>
          {dosageLines.map((line, idx) => (
            <Text
              key={idx}
              style={[styles.labelBlockText, idx > 0 && { marginTop: spacing.sm }]}
            >
              {line}
            </Text>
          ))}
        </Section>
      )}

      {/* Label Warnings */}
      {labelWarnings.length > 0 && (
        <Section
          title="Advertencias"
          icon="alert-triangle"
          iconColor={colors.status.error}
        >
          <View style={styles.labelWarningsWrap}>
            {labelWarnings.map((warn, idx) => (
              <View key={idx} style={styles.labelWarningRow}>
                <Icon
                  name="alert-circle"
                  size={14}
                  color={colors.status.error}
                  style={styles.labelWarningIcon}
                />
                <Text style={styles.labelWarningText}>{warn}</Text>
              </View>
            ))}
          </View>
        </Section>
      )}

      {/* Lista de Ingredientes — compact inline 3-dot legend & self-evident interactive chips */}
      <Section
        title="Ingredientes"
        subtitle={ingredients.length > 0 ? `${ingredients.length}` : undefined}
        icon="list"
        headerRight={
          ingredients.length > 0 ? (
            <View style={styles.headerLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.status.success }]} />
                <Text style={styles.legendText}>Bueno</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.text.light }]} />
                <Text style={styles.legendText}>Neutro</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.status.error }]} />
                <Text style={styles.legendText}>Atención</Text>
              </View>
            </View>
          ) : null
        }
      >
        {ingredients.length > 0 ? (
          <View style={styles.ingredientsContainer}>
            {ingredients.map((ingredient, idx) => {
              const status = AIService.getIngredientStatus(ingredient, product.category);
              let chipStyle = styles.chipNeutral;
              let textStyle = styles.chipTextNeutral;
              let accentColor = colors.text.light;

              if (status === 'bad') {
                chipStyle = styles.chipBad;
                textStyle = styles.chipTextBad;
                accentColor = colors.status.error;
              } else if (status === 'good') {
                chipStyle = styles.chipGood;
                textStyle = styles.chipTextGood;
                accentColor = colors.status.success;
              }

              return (
                <PressableScale
                  key={`${ingredient}-${idx}`}
                  scaleTo={0.95}
                  style={[styles.interactiveChip, chipStyle]}
                  onPress={() => openIngredient(ingredient)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver ficha de ${ingredient}`}
                >
                  <View style={[styles.chipDot, { backgroundColor: accentColor }]} />
                  <Text style={[styles.chipText, textStyle]}>{ingredient}</Text>
                  <Icon name="chevron-right" size={11} color={accentColor} />
                </PressableScale>
              );
            })}
          </View>
        ) : (
          <Text style={styles.emptySectionText}>Lista de ingredientes no declarada.</Text>
        )}
      </Section>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.md,
  },
  metaTile: {
    flexGrow: 1,
    flexBasis: '46%',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  metaTileLabel: {
    ...typography.micro,
    fontSize: 10,
    color: colors.text.light,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metaTileValue: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: spacing.sm,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionIcon: {
    marginRight: 1,
  },
  sectionTitle: {
    ...typography.bodyBold,
    fontSize: 16,
    color: colors.text.primary,
  },
  sectionSubtitle: {
    ...typography.micro,
    color: colors.text.secondary,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  sectionContent: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  nutritionGrid: {
    width: '100%',
  },
  nutritionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: 10,
  },
  nutritionRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  rowLabel: {
    ...typography.caption,
    fontSize: 13.5,
    color: colors.text.primary,
    width: 108,
    fontWeight: '600',
  },
  rowLabelCompact: {
    width: 92,
    fontSize: 12.5,
  },
  rowLabelIndent: {
    color: colors.text.secondary,
    fontWeight: '500',
    paddingLeft: 10,
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radii.full,
  },
  rowValue: {
    ...typography.caption,
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text.primary,
    minWidth: 64,
    textAlign: 'right',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  allergenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.status.errorBg,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  allergenChipText: {
    ...typography.caption,
    color: colors.status.error,
    fontWeight: '700',
  },
  headerLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: radii.full,
  },
  legendText: {
    ...typography.micro,
    fontSize: 10.5,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  ingredientsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  interactiveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  chipDot: {
    width: 6,
    height: 6,
    borderRadius: radii.full,
  },
  chipNeutral: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
  },
  chipGood: {
    backgroundColor: colors.status.successBg,
    borderColor: '#86EFAC',
  },
  chipBad: {
    backgroundColor: colors.status.errorBg,
    borderColor: '#FCA5A5',
  },
  additiveChip: {
    backgroundColor: colors.status.warningBg,
    borderColor: '#FCD34D',
  },
  chipText: {
    ...typography.caption,
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipTextNeutral: {
    color: colors.text.secondary,
  },
  chipTextGood: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  chipTextBad: {
    color: colors.status.error,
    fontWeight: '700',
  },
  additiveChipText: {
    color: colors.status.warning,
    fontWeight: '700',
  },
  activeIngredientCard: {
    backgroundColor: colors.surfaceAlt,
    padding: 12,
    borderRadius: radii.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  activeIngredientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activeIngredientName: {
    ...typography.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
    flex: 1,
  },
  concentrationPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  concentrationText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  activeIngredientSubtle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 4,
    lineHeight: 18,
  },
  labelBlockText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  labelWarningsWrap: {
    gap: 8,
  },
  labelWarningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.status.errorBg,
    padding: 10,
    borderRadius: radii.sm,
    gap: 8,
  },
  labelWarningIcon: {
    marginTop: 2,
  },
  labelWarningText: {
    ...typography.caption,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 18,
  },
  emptySectionText: {
    ...typography.caption,
    color: colors.text.light,
  },
});

export default ProductDetailsTab;
