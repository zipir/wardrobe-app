import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/wardrobe/chip';
import { Spacing } from '@/constants/theme';
import {
  BASE_TYPE_LABELS,
  BASE_TYPE_ORDER,
  COLORS,
  type ColorId,
  FORMALITY_LABELS,
  PATTERNS,
  type PatternId,
  WARMTH_LABELS,
} from '@/constants/wardrobe';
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
      <Section title="Kategori">
        {!categoryOpen && selectedCategory ? (
          <View style={styles.wrap}>
            <Chip label={selectedCategory.name} selected onPress={() => setCategoryOpen(true)} />
            <Chip label="Değiştir" selected={false} onPress={() => setCategoryOpen(true)} />
          </View>
        ) : null}
        {(categoryOpen || !selectedCategory) && BASE_TYPE_ORDER.map((baseType) => {
          const group = categories.filter((c) => c.base_type === baseType);
          if (group.length === 0) return null;
          return (
            <View key={baseType} style={styles.group}>
              <ThemedText type="small" themeColor="textSecondary">
                {BASE_TYPE_LABELS[baseType]}
              </ThemedText>
              <View style={styles.wrap}>
                {group.map((category) => (
                  <Chip
                    key={category.id}
                    label={category.name}
                    selected={values.categoryId === category.id}
                    onPress={() => selectCategory(category)}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </Section>

      <Section title="Ana renk">
        <ColorChips selected={values.primaryColor} onSelect={(id) => onChange({ primaryColor: id })} />
      </Section>

      <Section title="İkinci renk">
        <View style={styles.wrap}>
          <Chip label="Yok" selected={values.secondaryColor === null} onPress={() => onChange({ secondaryColor: null })} />
        </View>
        <ColorChips
          selected={values.secondaryColor}
          exclude={values.primaryColor}
          onSelect={(id) => onChange({ secondaryColor: id })}
        />
      </Section>

      {showDetails ? (
        <>
          <Section title="Desen">
            <View style={styles.wrap}>
              {PATTERNS.map((pattern) => (
                <Chip
                  key={pattern.id}
                  label={pattern.label}
                  selected={values.pattern === pattern.id}
                  onPress={() => onChange({ pattern: pattern.id })}
                />
              ))}
            </View>
          </Section>

          <Section title="Resmiyet">
            <LevelChips labels={FORMALITY_LABELS} value={values.formality} onSelect={(v) => onChange({ formality: v })} />
          </Section>

          <Section title="Kalınlık">
            <LevelChips labels={WARMTH_LABELS} value={values.warmth} onSelect={(v) => onChange({ warmth: v })} />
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
  return (
    <View style={styles.wrap}>
      {COLORS.filter((c) => c.id !== exclude).map((color) => (
        <Chip
          key={color.id}
          label={color.label}
          selected={selected === color.id}
          onPress={() => onSelect(color.id)}
          leading={<View style={[styles.swatch, { backgroundColor: color.hex }]} />}
        />
      ))}
    </View>
  );
}

function LevelChips({
  labels,
  value,
  onSelect,
}: {
  labels: readonly string[];
  value: number;
  onSelect: (value: number) => void;
}) {
  return (
    <View style={styles.wrap}>
      {labels.map((label, index) => (
        <Chip key={label} label={label} selected={value === index + 1} onPress={() => onSelect(index + 1)} />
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
