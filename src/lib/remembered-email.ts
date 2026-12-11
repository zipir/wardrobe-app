import * as SecureStore from 'expo-secure-store';

// "Beni hatırla": e-posta yalnızca bu telefonun Anahtar Zinciri'nde (Keychain) saklanır,
// sunucuya veya analitiğe gönderilmez. Şifre asla saklanmaz.
const KEY = 'remembered-email';

export async function getRememberedEmail() {
  return SecureStore.getItemAsync(KEY);
}

export async function rememberEmail(email: string | null) {
  if (email) {
    await SecureStore.setItemAsync(KEY, email);
  } else {
    await SecureStore.deleteItemAsync(KEY);
  }
}
