import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { Occasion } from './engine';

const ICONS: Record<Occasion, SFSymbol> = {
  casual: 'cup.and.saucer.fill',
  work: 'briefcase.fill',
  dinner: 'fork.knife',
  event: 'sparkles',
  sport: 'figure.run',
};

type Props = {
  occasions: Occasion[];
  selected: Occasion | null;
  loading: Occasion | null;
  disabled: boolean;
  onSelect: (occasion: Occasion) => void;
};

// Etkinlik seçimi: tek dokunuşla öneriyi başlatan büyük butonlar (iki sütun).
export function OccasionPicker({ occasions, selected, loading, disabled, onSelect }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={styles.grid}>
      {occasions.map((occasion) => {
        const isSelected = occasion === selected;
        const color = isSelected ? theme.onTint : theme.text;
        return (
          <Pressable
            key={occasion}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected, disabled, busy: loading === occasion }}
            disabled={disabled}
            onPress={() => onSelect(occasion)}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: isSelected ? theme.tint : theme.backgroundElement,
                borderColor: isSelected ? theme.tint : theme.border,
                opacity: pressed ? 0.8 : disabled && !isSelected ? 0.6 : 1,
              },
            ]}>
            {loading === occasion ? (
              <ActivityIndicator color={color} />
            ) : (
              <SymbolView name={ICONS[occasion]} size={20} tintColor={color} />
            )}
            <ThemedText type="smallBold" numberOfLines={2} style={[styles.label, { color }]}>
              {t(`occasions.${occasion}`)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  button: {
    // İki sütun; arada 8 pt boşluk.
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
  },
});
