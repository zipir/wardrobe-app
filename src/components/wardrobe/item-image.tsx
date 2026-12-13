import { Image } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  path: string;
  url: string | undefined;
  style?: ViewStyle;
};

// Kesilmiş kıyafet görseli. İmzalı bağlantı değişse de görsel, depodaki yol anahtarıyla
// cihazda önbelleğe alındığı için yeniden indirilmez.
export function ItemImage({ path, url, style }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.frame, { backgroundColor: theme.backgroundElement }, style]}>
      {url ? (
        <Image
          source={{ uri: url, cacheKey: path }}
          style={styles.image}
          contentFit="contain"
          cachePolicy="disk"
          transition={150}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 12,
    overflow: 'hidden',
    padding: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
