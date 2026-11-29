import * as SecureStore from 'expo-secure-store';

// Oturum bilgisini iPhone Anahtar Zinciri'nde (Keychain) saklayan depolama katmanı.
// Keychain tek değer için boyut sınırı koyabildiği için uzun değerler parçalara bölünür:
//   <anahtar>.n  -> parça sayısı
//   <anahtar>.0, <anahtar>.1, ... -> parçalar
const CHUNK_SIZE = 1800;

const options: SecureStore.SecureStoreOptions = {
  // Telefon kilidi açıldıktan sonra okunabilir; yedekle başka cihaza taşınmaz.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function getChunkCount(key: string) {
  const raw = await SecureStore.getItemAsync(`${key}.n`, options);
  return raw ? Number(raw) : 0;
}

async function removeItem(key: string) {
  const count = await getChunkCount(key);
  for (let i = 0; i < count; i++) {
    await SecureStore.deleteItemAsync(`${key}.${i}`, options);
  }
  await SecureStore.deleteItemAsync(`${key}.n`, options);
}

async function getItem(key: string) {
  const count = await getChunkCount(key);
  if (count === 0) return null;
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const part = await SecureStore.getItemAsync(`${key}.${i}`, options);
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join('');
}

async function setItem(key: string, value: string) {
  await removeItem(key);
  const count = Math.ceil(value.length / CHUNK_SIZE);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), options);
  }
  await SecureStore.setItemAsync(`${key}.n`, String(count), options);
}

export const secureStorage = { getItem, setItem, removeItem };
