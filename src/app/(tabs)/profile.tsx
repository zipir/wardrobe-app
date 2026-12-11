import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { authenticate, canUseBiometrics, isLockEnabled, setLockEnabled } from '@/lib/app-lock';
import { track } from '@/lib/analytics';
import { Sentry } from '@/lib/monitoring';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

// Profil: hesap bilgisi, Face ID kilidi ve çıkış. Şehir, stil anketi ve hesap silme M4'te eklenecek.
export default function ProfileScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const [lockOn, setLockOn] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  useEffect(() => {
    isLockEnabled().then(setLockOn);
    canUseBiometrics().then(setBiometricsAvailable);
  }, []);

  const toggleLock = async (value: boolean) => {
    // Açarken bir kez Face ID istenir; böylece kullanıcı kendini kilitlemez.
    if (value && !(await authenticate('Face ID kilidini aç'))) return;
    await setLockEnabled(value);
    setLockOn(value);
    track('app_lock_toggled', { enabled: value });
  };

  const signOut = () => {
    Alert.alert('Çıkış yap', 'Hesabından çıkmak istediğine emin misin?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış yap',
        style: 'destructive',
        onPress: () => {
          // Olay, kullanıcı kimliği silinmeden önce gönderilir.
          track('signed_out');
          supabase.auth.signOut();
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Profil</ThemedText>

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              E-posta
            </ThemedText>
            <ThemedText>{session?.user.email}</ThemedText>
          </ThemedView>

          <ThemedView type="backgroundElement" style={[styles.card, styles.row]}>
            <View style={styles.flex}>
              <ThemedText>Face ID kilidi</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {biometricsAvailable
                  ? 'Uygulamayı her açtığında Face ID iste.'
                  : 'Bu cihazda Face ID ayarlı değil.'}
              </ThemedText>
            </View>
            <Switch
              value={lockOn}
              onValueChange={toggleLock}
              disabled={!biometricsAvailable}
              trackColor={{ true: theme.tint }}
            />
          </ThemedView>

          <Button title="Çıkış yap" variant="secondary" onPress={signOut} />

          {__DEV__ ? (
            // Yalnızca geliştirme sırasında görünür; TestFlight ve App Store sürümünde yoktur.
            <Button
              title="Sentry test hatası gönder"
              variant="text"
              onPress={() => {
                Sentry.captureException(new Error('Gardırop Sentry test hatası'));
                Alert.alert('Gönderildi', 'Birkaç saniye içinde Sentry\'de Issues sayfasında görünmeli.');
              }}
            />
          ) : null}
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
