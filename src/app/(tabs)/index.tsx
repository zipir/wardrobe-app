import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { WeatherCard } from '@/features/weather/weather-card';

// Bugün: hava durumu, etkinlik seçimi ve 3 kombin önerisi.
// M3'ün bu adımında yalnızca hava durumu var; etkinlik ve öneriler sonraki adımda.
export default function TodayScreen() {
  const { t } = useTranslation();
  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">{t('today.title')}</ThemedText>
          <WeatherCard />
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText themeColor="textSecondary">{t('today.description')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('today.milestone')}
            </ThemedText>
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: 14,
    gap: Spacing.one,
  },
});
