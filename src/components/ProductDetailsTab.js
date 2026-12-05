import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from '@expo/vector-icons/Feather';
import { colors, spacing, radii, shadows, typography } from '../styles/theme';
import AIService from '../services/AIService';

const CATEGORY_LABELS = {
  alimento: 'Alimento',
  bebida: 'Bebida',
  suplemento: 'Suplemento',
  higiene: 'Higiene Personal',
  cosmetico: 'Cosmético',
  medicamento: 'Medicamento',
  general: 'Producto General',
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

const getNutrientThreshold = (key, value, isLiquid) => {
  if (!isFiniteNumber(value)) return null;

  switch (key) {
    case 'calories': {
      const high = isLiquid ? 70 : 275;
      const med = isLiquid ? 35 : 150;
      if (value >= high) return { label: 'Alto', tone: 'error' };
      if (value >= med) return { label: 'Moderado', tone: 'warning' };
      return { label: 'Bajo', tone: 'success' };
    }
    case 'sugar': {
      const high = isLiquid ? 5 : 10;
      const med = isLiquid ? 2.5 : 5;
      if (value >= high) return { label: 'Alto', tone: 'error' };
      if (value >= med) return { label: 'Moderado', tone: 'warning' };
      return { label: 'Bajo', tone: 'success' };
    }
    case 'saturatedFat': {
      const high = isLiquid ? 3 : 4;
      const med = isLiquid ? 1 : 1.5;
      if (value >= high) return { label: 'Alto', tone: 'error' };
      if (value >= med) return { label: 'Moderado', tone: 'warning' };
      return { label: 'Bajo', tone: 'success' };
    }
    case 'sodiumMg': {
      const high = isLiquid ? 100 : 400;
      const med = isLiquid ? 50 : 120;
      if (value >= high) return { label: 'Alto', tone: 'error' };
      if (value >= med) return { label: 'Moderado', tone: 'warning' };
      return { label: 'Bajo', tone: 'success' };
    }
    case 'salt': {
      const high = isLiquid ? 0.25 : 1.0;
      const med = isLiquid ? 0.12 : 0.3;
      if (value >= high) return { label: 'Alta', tone: 'error' };
      if (value >= med) return { label: 'Moderada', tone: 'warning' };
      return { label: 'Baja', tone: 'success' };
    }
    case 'proteins': {
      if (value >= 10) return { label: 'Alto aporte', tone: 'success' };
      return null;
    }
    case 'fiber': {
      if (value >= 6) return { label: 'Alta', tone: 'success' };
      if (value >= 3) return { label: 'Buena', tone: 'success' };
      return null;
    }
    default:
      return null;
  }
};

const getToneColors = (tone) => {
  switch (tone) {
    case 'error':
      return { bg: colors.status.errorBg, text: colors.status.error };
    case 'warning':
      return { bg: colors.status.warningBg, text: colors.status.warning };
    case 'success':
      return { bg: colors.status.successBg, text: colors.status.success };
    default:
      return { bg: colors.surfaceAlt, text: colors.text.secondary };
  }
};

const DetailItem = ({ label, value, icon, isLast = false }) => (
  <View style={[styles.detailItem, !isLast && styles.detailItemBorder]}>
    <View style={styles.iconContainer}>
      <Icon name={icon} size={18} color={colors.primaryDark} />
    </View>
    <View style={styles.textContainer}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || 'No especificado'}</Text>
    </View>
  </View>
);

const Section = ({ title, subtitle, icon, iconColor = colors.primary, children }) => (
  <View style={styles.section}>
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <Icon name={icon} size={19} color={iconColor} style={styles.sectionIcon} />
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
    </View>
    <View style={styles.sectionContent}>{children}</View>
  </View>
);

const ProductDetailsTab = ({ product }) => {
  const navigation = useNavigation();
  if (!product) return null;

  const isFood = ['alimento', 'bebida'].includes(product.category);
  const isLiquid = product.category === 'bebida';
  const isBeauty = ['higiene', 'cosmetico'].includes(product.category);
  const isSupplement = product.category === 'suplemento';
  const isMedication = product.category === 'medicamento';

  const details = product.details || {};
  const info = details.nutritionalInfo || {};

  // Prefer sodiumMg; otherwise convert sodium from grams to mg (safely guarding values already in mg)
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
    { key: 'fats', label: 'Grasas Totales', value: info.fats, unit: 'g', decimals: 1 },
    { key: 'saturatedFat', label: 'Grasas Saturadas', value: info.saturatedFat, unit: 'g', decimals: 1, indent: true },
    { key: 'fiber', label: 'Fibra', value: info.fiber, unit: 'g', decimals: 1 },
    { key: 'sodiumMg', label: 'Sodio', value: resolvedSodiumMg, unit: 'mg', decimals: 0 },
    { key: 'salt', label: 'Sal', value: info.salt, unit: 'g', decimals: 2 },
  ].filter((row) => isFiniteNumber(row.value));

  const showNutritionSection = (isFood || isSupplement || nutritionRows.length > 0) && details.nutritionalInfo;

  const allergens = Array.isArray(product.allergens)
    ? product.allergens.map(cleanLabelText).filter(Boolean)
    : [];

  const additives = Array.isArray(product.additives)
    ? product.additives.map((a) => String(a || '').replace(/^[a-z]{2}:/i, '').trim().toUpperCase()).filter(Boolean)
    : [];

  const activeIngredients = Array.isArray(details.activeIngredients)
    ? details.activeIngredients.filter(Boolean)
    : [];

  const dosageLines = normalizeTextBlock(details.dosage);
  const labelWarnings = normalizeTextBlock(details.warnings);

  const ingredients = Array.isArray(details.ingredients)
    ? details.ingredients.map((i) => String(i || '').trim()).filter(Boolean)
    : [];

  const generalItems = [
    { label: 'Marca', value: product.brand || 'Marca desconocida', icon: 'tag' },
    { label: 'Categoría', value: CATEGORY_LABELS[product.category] || 'Producto', icon: 'box' },
    product.quantity ? { label: 'Contenido neto', value: product.quantity, icon: 'layers' } : null,
    details.servingSize ? { label: 'Tamaño por porción', value: details.servingSize, icon: 'activity' } : null,
    product.source ? { label: 'Fuente de datos', value: product.source, icon: 'database' } : null,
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
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* General Info Card */}
      <View style={styles.infoCard}>
        {generalItems.map((item, idx) => (
          <DetailItem
            key={item.label}
            label={item.label}
            value={item.value}
            icon={item.icon}
            isLast={idx === generalItems.length - 1}
          />
        ))}
      </View>

      {/* Nutritional Table (Food, Beverages & Supplements) */}
      {showNutritionSection && (
        <Section
          title="Información Nutricional"
          subtitle={`Por 100 ${isLiquid ? 'ml' : 'g'}`}
          icon="bar-chart-2"
        >
          {nutritionRows.length > 0 ? (
            <View style={styles.nutritionGrid}>
              {nutritionRows.map((row, idx) => {
                const threshold = getNutrientThreshold(row.key, row.value, isLiquid);
                const toneStyle = threshold ? getToneColors(threshold.tone) : null;
                const isLast = idx === nutritionRows.length - 1;

                return (
                  <View
                    key={row.key}
                    style={[styles.nutritionRow, isLast && styles.nutritionRowLast]}
                  >
                    <View style={styles.rowLabelWrap}>
                      <Text style={[styles.rowLabel, row.indent && styles.rowLabelIndent]}>
                        {row.indent ? `↳ ${row.label}` : row.label}
                      </Text>
                    </View>

                    <View style={styles.rowRight}>
                      {threshold && toneStyle && (
                        <View style={[styles.thresholdPill, { backgroundColor: toneStyle.bg }]}>
                          <Text style={[styles.thresholdPillText, { color: toneStyle.text }]}>
                            {threshold.label}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.rowValue}>
                        {formatNumber(row.value, row.decimals)} {row.unit}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              Los valores nutricionales por 100 {isLiquid ? 'ml' : 'g'} no están declarados en la fuente.
            </Text>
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
                <Icon name="alert-triangle" size={13} color={colors.status.error} />
                <Text style={styles.allergenChipText}>{allergen}</Text>
              </View>
            ))}
          </View>
        </Section>
      )}

      {/* Detected Additives */}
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
              const chevronColor =
                status === 'bad'
                  ? colors.status.error
                  : status === 'good'
                    ? colors.primaryDark
                    : colors.status.warning;

              return (
                <TouchableOpacity
                  key={`${additive}-${idx}`}
                  style={[styles.additiveChip, chipStyle]}
                  activeOpacity={0.75}
                  onPress={() => openIngredient(additive)}
                >
                  <Text style={[styles.additiveChipText, textStyle]}>{additive}</Text>
                  <Icon name="chevron-right" size={12} color={chevronColor} />
                </TouchableOpacity>
              );
            })}
          </View>
        </Section>
      )}

      {/* Active Ingredients (Hygiene, Cosmetics, Supplements & OTC Meds) */}
      {(isBeauty || isSupplement || isMedication) && activeIngredients.length > 0 && (
        <Section
          title="Ingredientes Activos"
          subtitle={`${activeIngredients.length}`}
          icon="star"
        >
          {activeIngredients.map((item, idx) => {
            const isObj = item && typeof item === 'object';
            const itemName = isObj ? item.name : String(item);
            const concentration = isObj ? item.concentration : null;
            const purpose = isObj ? item.purpose : null;

            return (
              <TouchableOpacity
                key={`${itemName}-${idx}`}
                style={[
                  styles.activeIngredientCard,
                  idx === activeIngredients.length - 1 && { marginBottom: 0 },
                ]}
                activeOpacity={0.75}
                onPress={() => openIngredient(itemName)}
              >
                <View style={styles.activeIngredientHeader}>
                  <Text style={styles.activeIngredientName}>{itemName}</Text>
                  <Icon name="chevron-right" size={16} color={colors.text.light} />
                </View>
                {(concentration || purpose) && (
                  <View style={styles.activeIngredientMeta}>
                    {!!concentration && (
                      <View style={styles.concentrationPill}>
                        <Text style={styles.concentrationText}>{concentration}</Text>
                      </View>
                    )}
                    {!!purpose && (
                      <Text style={styles.activeIngredientSubtle} numberOfLines={2}>
                        {purpose}
                      </Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </Section>
      )}

      {/* Dosage (OTC Meds / Supplements) */}
      {dosageLines.length > 0 && (
        <Section title="Dosis y Administración" icon="clock" iconColor={colors.status.info}>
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

      {/* Label Warnings (OTC Meds / Supplements) */}
      {labelWarnings.length > 0 && (
        <Section
          title="Advertencias de Etiqueta"
          icon="alert-triangle"
          iconColor={colors.status.error}
        >
          <View style={styles.labelWarningsWrap}>
            {labelWarnings.map((warn, idx) => (
              <View key={idx} style={styles.labelWarningRow}>
                <Icon
                  name="alert-circle"
                  size={15}
                  color={colors.status.error}
                  style={styles.labelWarningIcon}
                />
                <Text style={styles.labelWarningText}>{warn}</Text>
              </View>
            ))}
          </View>
        </Section>
      )}

      {/* Ingredients List */}
      <Section
        title="Lista de Ingredientes"
        subtitle={ingredients.length > 0 ? `${ingredients.length}` : undefined}
        icon="list"
      >
        {ingredients.length > 0 ? (
          <>
            {/* Color Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: colors.status.success }]} />
                <Text style={styles.legendText}>Beneficioso</Text>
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

            {/* Tap Hint */}
            <View style={styles.tapHintRow}>
              <Icon name="info" size={13} color={colors.primaryDark} />
              <Text style={styles.tapHintText}>
                Toca cualquier ingrediente para ver su ficha
              </Text>
            </View>

            {/* Interactive Ingredient Chips */}
            <View style={styles.ingredientsContainer}>
              {ingredients.map((ingredient, idx) => {
                const status = AIService.getIngredientStatus(ingredient, product.category);
                let chipStyle = styles.chipNeutral;
                let textStyle = styles.chipTextNeutral;

                if (status === 'bad') {
                  chipStyle = styles.chipBad;
                  textStyle = styles.chipTextBad;
                } else if (status === 'good') {
                  chipStyle = styles.chipGood;
                  textStyle = styles.chipTextGood;
                }

                return (
                  <TouchableOpacity
                    key={`${ingredient}-${idx}`}
                    style={[styles.ingredientChip, chipStyle]}
                    activeOpacity={0.7}
                    onPress={() => openIngredient(ingredient)}
                  >
                    <Text style={[styles.ingredientText, textStyle]}>{ingredient}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        ) : (
          <Text style={styles.emptySectionText}>
            La lista detallada de ingredientes no está disponible para este producto en la base de datos.
          </Text>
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
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  infoCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  detailItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm + 4,
  },
  textContainer: {
    flex: 1,
  },
  detailLabel: {
    ...typography.micro,
    color: colors.text.light,
    textTransform: 'uppercase',
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  detailValue: {
    ...typography.bodyBold,
    color: colors.text.primary,
    marginTop: 1,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sectionIcon: {
    marginRight: 8,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  sectionSubtitle: {
    ...typography.micro,
    color: colors.text.light,
    fontWeight: '700',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  nutritionRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  rowLabelWrap: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  rowLabel: {
    ...typography.body,
    color: colors.text.primary,
    fontSize: 14,
  },
  rowLabelIndent: {
    color: colors.text.secondary,
    paddingLeft: 8,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  thresholdPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  thresholdPillText: {
    ...typography.micro,
    fontWeight: '700',
  },
  rowValue: {
    ...typography.bodyBold,
    fontSize: 14,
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
  additiveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.status.warningBg,
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  additiveChipText: {
    ...typography.caption,
    color: colors.status.warning,
    fontWeight: '700',
  },
  activeIngredientCard: {
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm + 4,
    borderRadius: radii.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 3.5,
    borderLeftColor: colors.primary,
  },
  activeIngredientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  activeIngredientName: {
    ...typography.bodyBold,
    color: colors.text.primary,
    flex: 1,
  },
  activeIngredientMeta: {
    marginTop: 6,
    gap: 4,
  },
  concentrationPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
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
    lineHeight: 18,
  },
  labelBlockText: {
    ...typography.body,
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 21,
  },
  labelWarningsWrap: {
    gap: 8,
  },
  labelWarningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.status.errorBg,
    padding: spacing.sm + 2,
    borderRadius: radii.sm,
  },
  labelWarningIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  labelWarningText: {
    ...typography.caption,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 19,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: radii.full,
  },
  legendText: {
    ...typography.micro,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.sm,
    marginBottom: spacing.sm + 4,
  },
  tapHintText: {
    ...typography.micro,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  ingredientsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ingredientChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.full,
    borderWidth: 1,
  },
  chipNeutral: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
  },
  chipGood: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.success,
  },
  chipBad: {
    backgroundColor: colors.status.errorBg,
    borderColor: colors.status.error,
  },
  ingredientText: {
    ...typography.caption,
    fontSize: 13,
  },
  chipTextNeutral: {
    color: colors.text.primary,
    fontWeight: '500',
  },
  chipTextGood: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  chipTextBad: {
    color: colors.status.error,
    fontWeight: '700',
  },
  emptySectionText: {
    ...typography.caption,
    color: colors.text.light,
    lineHeight: 19,
  },
});

export default ProductDetailsTab;
