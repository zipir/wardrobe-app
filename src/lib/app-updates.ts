import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';

import i18n from '@/i18n';
import { Sentry } from '@/lib/monitoring';

// Kod güncellemeleri (EAS Update) için uygulama içi kontrol.
//
// expo-updates kendiliğinden yalnızca açılışta kontrol eder ve yeni kodu ancak bir sonraki
// açılışta devreye alır; kullanıcı bunu bilemez. Burada uygulama her öne geldiğinde kontrol
// edilir, güncelleme varsa indirilir ve kullanıcıya "Yeni sürüm hazır" diye sorulur.

/** Aynı oturumda en fazla bu sıklıkta kontrol edilir. */
const CHECK_INTERVAL_MS = 15 * 60_000;

async function checkAndPrompt() {
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const fetched = await Updates.fetchUpdateAsync();
    if (!fetched.isNew) return;
    Alert.alert(i18n.t('updates.readyTitle'), i18n.t('updates.readyBody'), [
      { text: i18n.t('updates.later'), style: 'cancel' },
      { text: i18n.t('updates.restart'), onPress: () => void Updates.reloadAsync() },
    ]);
  } catch (error) {
    // Bağlantı yoksa kontrol sessizce atlanır; diğer hatalar Sentry'de görünür.
    Sentry.captureException(error, { level: 'warning' });
  }
}

export function useAppUpdates() {
  const lastCheck = useRef(0);
  useEffect(() => {
    // Geliştirme sürümünde ve güncelleme altyapısı kapalıysa çalışmaz.
    if (__DEV__ || !Updates.isEnabled) return;
    const run = () => {
      if (Date.now() - lastCheck.current < CHECK_INTERVAL_MS) return;
      lastCheck.current = Date.now();
      void checkAndPrompt();
    };
    run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, []);
}

/** Profil'deki sürüm satırı: hangi kodun çalıştığını gösterir (destek ve hata ayıklama için). */
export function versionInfo(appVersion: string | undefined, engineVersion: string) {
  const parts = [`v${appVersion ?? '?'}`, engineVersion];
  if (!Updates.isEnabled) {
    parts.push('dev');
  } else if (Updates.isEmbeddedLaunch || !Updates.updateId) {
    parts.push(i18n.t('updates.embedded'));
  } else {
    parts.push(Updates.updateId.slice(0, 8));
  }
  if (Updates.channel) parts.push(Updates.channel);
  if (Updates.runtimeVersion) parts.push(Updates.runtimeVersion.slice(0, 8));
  if (Updates.isEmergencyLaunch) parts.push('emergency');
  return parts.join(' · ');
}
