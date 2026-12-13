import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/providers/auth-provider';

// Face ID kilidi açıkken uygulamanın üstünü tamamen kapatan ekran.
export function LockScreen() {
  const { unlock } = useAuth();
  const { t } = useTranslation();

  // Ekran açılınca Face ID'yi kendiliğinden iste.
  useEffect(() => {
    unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ThemedView style={styles.overlay}>
      <View style={styles.content}>
        <ThemedText type="subtitle">{t('lock.title')}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          {t('lock.subtitle')}
        </ThemedText>
        <Button title={t('lock.unlock')} onPress={unlock} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.three,
    alignItems: 'stretch',
    paddingHorizontal: Spacing.four,
    width: '100%',
    maxWidth: 400,
  },
  centered: {
    textAlign: 'center',
  },
});
