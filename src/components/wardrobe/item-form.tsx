import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/wardrobe/chip';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  BASE_TYPE_ORDER,
  COLORS,
  type ColorId,
  FABRICS,
  type FabricId,
  type FitId,
  FITS,
  LEVELS,
  PATTERNS,
  type PatternId,
} from '@/constants/wardrobe';
import { categoryLabel } from '@/i18n/labels';
import type { Category } from '@/lib/wardrobe-api';

// Kıyafet etiketleme formu: ekleme gözden geçirme ekranında ve parça ayrıntısında kullanılır.

export type ItemFormValues = {
  categoryId: string | null;
  primaryColor: ColorId | null;
  secondaryColor: ColorId | null;
  pattern: PatternId;
  fit: FitId | null;
  fabric: FabricId | null;
  formality: number;
  warmth: number;
};

type Props = {
  values: ItemFormValues;
  categories: Category[];
  onChange: (change: Partial<ItemFormValues>) => void;
  /** Kategori seçildiğinde çağrılır; resmiyet/sıcaklık varsayılanlarını uygulamak için. */
  onCategoryChange?: (category: Category) => void;
  showDetails: boolean;
};

export function ItemForm({ values, categories, onChange, onCategoryChange, showDetails }: Props) {
  const { t } = useTranslation();
  // Kategori seçilince liste kapanır ve yalnızca seçim gösterilir; uzun ekranları kısaltır.
  const [categoryOpen, setCategoryOpen] = useState(values.categoryId === null);
  const selectedCategory = categories.find((c) => c.id === values.categoryId);

  const selectCategory = (category: Category) => {
    onChange({ categoryId: category.id });
    onCategoryChange?.(category);
    setCategoryOpen(false);
  };

  return (
    <View style={styles.form}>
      <Section title={t('itemForm.category')}>
        {!categoryOpen && selectedCategory ? (
          <View style={styles.wrap}>
            <Chip label={categoryLabel(t, selectedCategory)} selected onPress={() => setCategoryOpen(true)} />
            <Chip label={t('itemForm.change')} selected={false} onPress={() => setCategoryOpen(true)} />
          </View>
        ) : null}
        {(categoryOpen || !selectedCategory) &&
          BASE_TYPE_ORDER.map((baseType) => {
            const group = categories.filter((c) => c.base_type === baseType);
            if (group.length === 0) return null;
            return (
              <View key={baseType} style={styles.group}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(`baseTypes.${baseType}`)}
                </ThemedText>
                <View style={styles.wrap}>
                  {group.map((category) => (
                    <Chip
                      key={category.id}
                      label={categoryLabel(t, category)}
                      selected={values.categoryId === category.id}
                      onPress={() => selectCategory(category)}
                    />
                  ))}
                </View>
              </View>
            );
          })}
      </Section>

      <Section
        title={t('itemForm.primaryColor')}
        value={values.primaryColor ? t(`colors.${values.primaryColor}`) : undefined}>
        <ColorSwatches selected={values.primaryColor} onSelect={(id) => onChange({ primaryColor: id })} />
      </Section>

      <Section
        title={t('itemForm.secondaryColor')}
        value={values.secondaryColor ? t(`colors.${values.secondaryColor}`) : t('itemForm.none')}>
        <ColorSwatches
          selected={values.secondaryColor}
          exclude={values.primaryColor}
          onSelect={(id) => onChange({ secondaryColor: id })}
          onClear={() => onChange({ secondaryColor: null })}
        />
      </Section>

      {showDetails ? (
        <>
          <Section title={t('itemForm.pattern')}>
            <View style={styles.wrap}>
              {PATTERNS.map((pattern) => (
                <Chip
                  key={pattern.id}
                  label={t(`patterns.${pattern.id}`)}
                  selected={values.pattern === pattern.id}
                  onPress={() => onChange({ pattern: pattern.id })}
                />
              ))}
            </View>
          </Section>

          {/* Kesim ve kumaş isteğe bağlı: seçili olana tekrar dokununca seçim kalkar. */}
          {selectedCategory?.base_type !== 'accessory' ? (
            <Section title={t('itemForm.fit')} value={values.fit ? undefined : t('itemForm.optional')}>
              <View style={styles.wrap}>
                {FITS.map((fit) => (
                  <Chip
                    key={fit}
                    label={t(`fits.${fit}`)}
                    selected={values.fit === fit}
                    onPress={() => onChange({ fit: values.fit === fit ? null : fit })}
                  />
                ))}
              </View>
            </Section>
          ) : null}

          <Section title={t('itemForm.fabric')} value={values.fabric ? undefined : t('itemForm.optional')}>
            <View style={styles.wrap}>
              {FABRICS.map((fabric) => (
                <Chip
                  key={fabric}
                  label={t(`fabrics.${fabric}`)}
                  selected={values.fabric === fabric}
                  onPress={() =>
                    onChange({
                      fabric: values.fabric === fabric ? null : fabric,
                    })
                  }
                />
              ))}
            </View>
          </Section>

          <Section title={t('itemForm.formality')}>
            <LevelChips kind="formality" value={values.formality} onSelect={(v) => onChange({ formality: v })} />
          </Section>

          <Section title={t('itemForm.warmth')}>
            <LevelChips kind="warmth" value={values.warmth} onSelect={(v) => onChange({ warmth: v })} />
          </Section>
        </>
      ) : null}
    </View>
  );
}

function Section({ title, value, children }: { title: string; value?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">
        {title}
        {value ? <ThemedText type="small" themeColor="textSecondary">{`  ·  ${value}`}</ThemedText> : null}
      </ThemedText>
      {children}
    </View>
  );
}

// Renk paleti: etiketsiz yuvarlak renk örnekleri; seçilenin adı bölüm başlığında yazar.
// Her örneğin erişilebilirlik etiketi renk adıdır (VoiceOver).
function ColorSwatches({
  selected,
  exclude,
  onSelect,
  onClear,
}: {
  selected: ColorId | null;
  exclude?: ColorId | null;
  onSelect: (id: ColorId) => void;
  onClear?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.swatches}>
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('itemForm.none')}
          accessibilityState={{ selected: selected === null }}
          onPress={onClear}
          style={[styles.swatchRing, { borderColor: selected === null ? theme.tint : 'transparent' }]}>
          <View style={[styles.swatch, styles.noneSwatch, { borderColor: theme.textSecondary }]}>
            <View style={[styles.noneSlash, { backgroundColor: theme.textSecondary }]} />
          </View>
        </Pressable>
      ) : null}
      {COLORS.filter((c) => c.id !== exclude).map((color) => {
        const isSelected = selected === color.id;
        return (
          <Pressable
            key={color.id}
            accessibilityRole="button"
            accessibilityLabel={t(`colors.${color.id}`)}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(color.id)}
            hitSlop={2}
            style={[styles.swatchRing, { borderColor: isSelected ? theme.tint : 'transparent' }]}>
            <View style={[styles.swatch, { backgroundColor: color.hex }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

function LevelChips({
  kind,
  value,
  onSelect,
}: {
  kind: 'formality' | 'warmth';
  value: number;
  onSelect: (value: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      {LEVELS.map((level) => (
        <Chip key={level} label={t(`${kind}.${level}`)} selected={value === level} onPress={() => onSelect(level)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.two,
  },
  group: {
    gap: Spacing.one,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  swatchRing: {
    padding: 3,
    borderRadius: 22,
    borderWidth: 2,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.25)',
  },
  noneSwatch: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  noneSlash: {
    width: 40,
    height: 1.5,
    transform: [{ rotate: '-45deg' }],
  },
});
