import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ItemImage } from '@/components/wardrobe/item-image';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { categoryLabel } from '@/i18n/labels';
import type { Category, Item } from '@/lib/wardrobe-api';

import type { SavedOutfit } from './api';
import type { Slot } from './engine';

// Parçalar giyilme sırasıyla gösterilir: dış katman, üst, alt, ayakkabı.
const SLOT_ORDER: Slot[] = ['outerwear', 'top', 'dress', 'bottom', 'shoes', 'accessory'];

type Props = {
  outfit: SavedOutfit;
  items: Map<string, Item>;
  categories: Map<string, Category>;
  urls: Record<string, string> | undefined;
  /** Bir tepki kaydediliyor mu? */
  busy: boolean;
  onWear: () => void;
  onDislike: () => void;
  onUndo: () => void;
};

export function OutfitCard({ outfit, items, categories, urls, busy, onWear, onDislike, onUndo }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const disliked = outfit.reaction === 'dislike';
  const worn = outfit.reaction === 'wear';
  const pieces = [...outfit.items].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.card, worn && { borderColor: theme.tint, borderWidth: 2 }, disliked && styles.dimmed]}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{t('recommend.outfit', { rank: outfit.rank })}</ThemedText>
        {worn ? (
          <View style={styles.badge}>
            <SymbolView name="checkmark.circle.fill" size={16} tintColor={theme.tint} />
            <ThemedText type="small" style={{ color: theme.tint }}>
              {t('recommend.feedback.wearing')}
            </ThemedText>
          </View>
        ) : null}
      </View>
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
              <View key={piece.item_id} style={[styles.tile, styles.removed]}>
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
              key={piece.item_id}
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

      {/* Geri bildirim: öğrenmenin ham verisi. Tek dokunuş, her zaman geri alınabilir. */}
      {busy ? (
        <ActivityIndicator style={styles.footer} />
      ) : outfit.reaction ? (
        <View style={styles.footer}>
          {disliked ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
              {t('recommend.feedback.disliked')}
            </ThemedText>
          ) : (
            <View style={styles.flex} />
          )}
          <Button title={t('recommend.feedback.undo')} variant="text" onPress={onUndo} />
        </View>
      ) : (
        <View style={styles.footer}>
          <View style={styles.flex}>
            <Button title={t('recommend.feedback.wear')} onPress={onWear} />
          </View>
          <Button title={t('recommend.feedback.dislike')} variant="text" onPress={onDislike} />
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dimmed: {
    opacity: 0.55,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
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
