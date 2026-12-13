import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/wardrobe/chip';
import { Spacing } from '@/constants/theme';
import { BASE_TYPE_ORDER, COLORS, type ColorId, LEVELS, PATTERNS, type PatternId } from '@/constants/wardrobe';
import { categoryLabel } from '@/i18n/labels';
import type { Category } from '@/lib/wardrobe-api';

// Kıyafet etiketleme formu: ekleme gözden geçirme ekranında ve parça ayrıntısında kullanılır.

export type ItemFormValues = {
  categoryId: string | null;
  primaryColor: ColorId | null;
  secondaryColor: ColorId | null;
  pattern: PatternId;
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
        {(categoryOpen || !selectedCategory) && BASE_TYPE_ORDER.map((baseType) => {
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

      <Section title={t('itemForm.primaryColor')}>
        <ColorChips selected={values.primaryColor} onSelect={(id) => onChange({ primaryColor: id })} />
      </Section>

      <Section title={t('itemForm.secondaryColor')}>
        <View style={styles.wrap}>
          <Chip label={t('itemForm.none')} selected={values.secondaryColor === null} onPress={() => onChange({ secondaryColor: null })} />
        </View>
        <ColorChips
          selected={values.secondaryColor}
          exclude={values.primaryColor}
          onSelect={(id) => onChange({ secondaryColor: id })}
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

function ColorChips({
  selected,
  exclude,
  onSelect,
}: {
  selected: ColorId | null;
  exclude?: ColorId | null;
  onSelect: (id: ColorId) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap}>
      {COLORS.filter((c) => c.id !== exclude).map((color) => (
        <Chip
          key={color.id}
          label={t(`colors.${color.id}`)}
          selected={selected === color.id}
          onPress={() => onSelect(color.id)}
          leading={<View style={[styles.swatch, { backgroundColor: color.hex }]} />}
        />
      ))}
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
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.25)',
  },
});
