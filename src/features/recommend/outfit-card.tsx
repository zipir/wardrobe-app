import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ItemImage } from '@/components/wardrobe/item-image';
import { Spacing } from '@/constants/theme';
import { categoryLabel } from '@/i18n/labels';
import type { Category, Item } from '@/lib/wardrobe-api';

import type { SavedOutfit } from './api';
import type { Slot } from './engine';

// Parçalar giyilme sırasıyla gösterilir: dış katman, üst, alt, ayakkabı.
const SLOT_ORDER: Slot[] = ['outerwear', 'top', 'dress', 'bottom', 'shoes'];

type Props = {
  outfit: SavedOutfit;
  items: Map<string, Item>;
  categories: Map<string, Category>;
  urls: Record<string, string> | undefined;
};

export function OutfitCard({ outfit, items, categories, urls }: Props) {
  const { t } = useTranslation();
  const pieces = [...outfit.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold">{t('recommend.outfit', { rank: outfit.rank })}</ThemedText>
      {outfit.reasons.length > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {outfit.reasons.map((reason) => t(`recommend.reasons.${reason}`)).join(' · ')}
        </ThemedText>
      ) : null}

      <View style={styles.grid}>
        {pieces.map((piece) => {
          const item = items.get(piece.item_id);
          if (!item) {
            return (
              <View key={piece.slot} style={[styles.tile, styles.removed]}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.removedText}>
                  {t('recommend.removedPiece')}
                </ThemedText>
              </View>
            );
          }
          const category = categories.get(item.category_id);
          const label = category ? categoryLabel(t, category) : '';
          return (
            <Pressable
              key={piece.slot}
              accessibilityRole="button"
              accessibilityLabel={t('recommend.openItem', { category: label })}
              onPress={() => router.push(`/item/${item.id}`)}
              style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.7 : 1 }]}>
              <ItemImage path={item.image_path} url={urls?.[item.image_path]} style={styles.image} />
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: 14,
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tile: {
    // İki sütun: 3–4 parça iki satıra yerleşir, görseller büyük kalır.
    width: '48%',
    gap: Spacing.one,
  },
  image: {
    aspectRatio: 1,
  },
  removed: {
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.two,
  },
  removedText: {
    textAlign: 'center',
  },
});
