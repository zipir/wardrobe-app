import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import i18n from '@/i18n';

// Face ID uygulama kilidi. Giriş yöntemi değildir; mevcut oturumun önüne konan bir kilittir.
const LOCK_KEY = 'app-lock-enabled';

export async function isLockEnabled() {
  return (await SecureStore.getItemAsync(LOCK_KEY)) === 'true';
}

export async function setLockEnabled(enabled: boolean) {
  if (enabled) {
    await SecureStore.setItemAsync(LOCK_KEY, 'true');
  } else {
    await SecureStore.deleteItemAsync(LOCK_KEY);
  }
}

// Cihazda Face ID / Touch ID kurulu mu?
export async function canUseBiometrics() {
  const [hasHardware, isEnrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hasHardware && isEnrolled;
}

export async function authenticate(promptMessage: string = i18n.t('lock.prompt')) {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: i18n.t('common.cancel'),
    fallbackLabel: i18n.t('lock.usePasscode'),
  });
  return result.success;
}
