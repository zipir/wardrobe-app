import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  label: string;
  onPress: () => void;
};

// Sık kullanılan "Ekle" eylemi için başparmakla kolay ulaşılan, sağ altta duran büyük düğme.
export function FloatingAddButton({ label, onPress }: Props) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.tint, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
      ]}>
      <SymbolView name="plus" tintColor={theme.onTint} size={28} weight="semibold" />
    </Pressable>
  );
}

export const FLOATING_BUTTON_SPACE = 64 + Spacing.four;

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: Spacing.four,
    bottom: BottomTabInset + Spacing.three,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
