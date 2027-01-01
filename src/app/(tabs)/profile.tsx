import Constants from 'expo-constants';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip } from '@/components/wardrobe/chip';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePreference, LANGUAGES, type LanguagePreference, setLanguagePreference } from '@/i18n';
import { ENGINE_VERSION } from '@/features/recommend/engine';
import { track } from '@/lib/analytics';
import { versionInfo } from '@/lib/app-updates';
import { authenticate, canUseBiometrics, isLockEnabled, setLockEnabled } from '@/lib/app-lock';
import { Sentry } from '@/lib/monitoring';
import { cityLabel, useProfile } from '@/lib/profile-api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

// Profil: hesap bilgisi, şehir, Face ID kilidi, dil ve çıkış. Stil anketi ve hesap silme M4'te eklenecek.
export default function ProfileScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { session } = useAuth();
  const profile = useProfile();
  const city = profile.data?.city_name ? cityLabel(profile.data.city_name, profile.data.city_region) : null;
  const [lockOn, setLockOn] = useState(false);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [language, setLanguage] = useState<LanguagePreference>('system');

  useEffect(() => {
    isLockEnabled().then(setLockOn);
    canUseBiometrics().then(setBiometricsAvailable);
    getLanguagePreference().then(setLanguage);
  }, []);

  const toggleLock = async (value: boolean) => {
    // Açarken bir kez Face ID istenir; böylece kullanıcı kendini kilitlemez.
    if (value && !(await authenticate(t('lock.enablePrompt')))) return;
    await setLockEnabled(value);
    setLockOn(value);
    track('app_lock_toggled', { enabled: value });
  };

  const chooseLanguage = async (preference: LanguagePreference) => {
    setLanguage(preference);
    await setLanguagePreference(preference);
  };

  const signOut = () => {
    Alert.alert(t('profile.signOut'), t('profile.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.signOut'),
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
          <ThemedText type="subtitle">{t('profile.title')}</ThemedText>

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('profile.email')}
            </ThemedText>
            <ThemedText>{session?.user.email}</ThemedText>
          </ThemedView>

          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('profile.cityHint')}
            onPress={() => router.push('/city')}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <ThemedView type="backgroundElement" style={[styles.card, styles.row]}>
              <View style={styles.flex}>
                <ThemedText>{t('profile.city')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {city ?? t('profile.cityNotSet')}
                </ThemedText>
              </View>
              <SymbolView name="chevron.right" size={14} tintColor={theme.textSecondary} />
            </ThemedView>
          </Pressable>

          <ThemedView type="backgroundElement" style={[styles.card, styles.row]}>
            <View style={styles.flex}>
              <ThemedText>{t('profile.faceId')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {biometricsAvailable ? t('profile.faceIdOn') : t('profile.faceIdUnavailable')}
              </ThemedText>
            </View>
            <Switch
              value={lockOn}
              onValueChange={toggleLock}
              disabled={!biometricsAvailable}
              trackColor={{ true: theme.tint }}
            />
          </ThemedView>

          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText>{t('profile.language')}</ThemedText>
            <View style={styles.chips}>
              <Chip
                label={t('profile.languageSystem')}
                selected={language === 'system'}
                onPress={() => chooseLanguage('system')}
              />
              {/* Dil adları her zaman kendi dilinde yazılır (Türkçe, English). */}
              {LANGUAGES.map((option) => (
                <Chip
                  key={option.code}
                  label={option.label}
                  selected={language === option.code}
                  onPress={() => chooseLanguage(option.code)}
                />
              ))}
            </View>
          </ThemedView>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/privacy')}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <ThemedView type="backgroundElement" style={[styles.card, styles.row]}>
              <ThemedText style={styles.flex}>{t('profile.privacy')}</ThemedText>
              <SymbolView name="chevron.right" size={14} tintColor={theme.textSecondary} />
            </ThemedView>
          </Pressable>

          <Button title={t('profile.signOut')} variant="secondary" onPress={signOut} />

          {__DEV__ ? (
            // Yalnızca geliştirme sırasında görünür; TestFlight ve App Store sürümünde yoktur.
            <Button
              title={t('profile.sentryTest')}
              variant="text"
              onPress={() => {
                Sentry.captureException(new Error('Wardrobe Sentry test error'));
                Alert.alert(t('profile.sentrySentTitle'), t('profile.sentrySentBody'));
              }}
            />
          ) : null}

          {/* Telefonda hangi kodun çalıştığı: destek ve güncelleme sorunlarını ayıklamak için. */}
          <ThemedText type="small" themeColor="textSecondary" selectable style={styles.version}>
            {`${t('profile.version')}: ${versionInfo(Constants.expoConfig?.version, ENGINE_VERSION)}`}
          </ThemedText>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  version: {
    textAlign: 'center',
  },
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});
