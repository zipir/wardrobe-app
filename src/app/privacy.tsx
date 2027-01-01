import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const SECTIONS = ['photos', 'data', 'use', 'analytics', 'delete'] as const;

// Gizlilik ve veriler: test kullanıcılarına verilerinin nerede durduğunu ve neye
// kullanıldığını sade bir dille anlatır. KVKK aydınlatma metninin ilk hali.
export default function PrivacyScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView edges={['top']} style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarSide}>
          <Button title={t('common.close')} variant="text" onPress={() => router.back()} />
        </View>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.topBarTitle}>
          {t('privacy.title')}
        </ThemedText>
        <View style={styles.topBarSide} />
      </SafeAreaView>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText themeColor="textSecondary">{t('privacy.intro')}</ThemedText>
        {SECTIONS.map((section) => (
          <View key={section} style={styles.section}>
            <ThemedText type="smallBold">{t(`privacy.${section}Title`)}</ThemedText>
            <ThemedText>{t(`privacy.${section}`)}</ThemedText>
          </View>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.one,
  },
  topBarSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topBarTitle: {
    flex: 2,
    textAlign: 'center',
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.four,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  section: {
    gap: Spacing.one,
  },
});
