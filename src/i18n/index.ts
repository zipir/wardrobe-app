import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { en } from './locales/en';
import { tr } from './locales/tr';

// Çoklu dil altyapısı.
// - Uygulama telefonun diliyle açılır; desteklenmeyen dillerde İngilizce kullanılır.
// - Kullanıcı Profil'den dili elle seçebilir; seçim telefonda saklanır.
// - Yeni dil eklemek: locales/ altına çeviri dosyası ekle, LANGUAGES ve resources'a kaydet.

export const LANGUAGES = [
  { code: 'tr', label: 'Türkçe' },
  { code: 'en', label: 'English' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];
export type LanguagePreference = LanguageCode | 'system';

const FALLBACK: LanguageCode = 'en';
const PREFERENCE_KEY = 'app-language';

function isSupported(code: string | null | undefined): code is LanguageCode {
  return LANGUAGES.some((language) => language.code === code);
}

export function systemLanguage(): LanguageCode {
  // Telefonun tercih ettiği diller sırayla denenir (örneğin önce Almanca, sonra Türkçe).
  for (const locale of getLocales()) {
    if (isSupported(locale.languageCode)) return locale.languageCode;
  }
  return FALLBACK;
}

// Uygulamaya ait tek çeviri örneği; react-i18next'e buradan kaydedilir.
const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: {
    tr: { translation: tr },
    en: { translation: en },
  },
  lng: systemLanguage(),
  fallbackLng: FALLBACK,
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

// Kayıtlı tercih varsa uygula (açılışta bir kez).
SecureStore.getItemAsync(PREFERENCE_KEY)
  .then((saved) => {
    if (isSupported(saved) && saved !== i18n.language) void i18n.changeLanguage(saved);
  })
  .catch(() => {});

export async function getLanguagePreference(): Promise<LanguagePreference> {
  const saved = await SecureStore.getItemAsync(PREFERENCE_KEY);
  return isSupported(saved) ? saved : 'system';
}

export async function setLanguagePreference(preference: LanguagePreference) {
  if (preference === 'system') {
    await SecureStore.deleteItemAsync(PREFERENCE_KEY);
    await i18n.changeLanguage(systemLanguage());
  } else {
    await SecureStore.setItemAsync(PREFERENCE_KEY, preference);
    await i18n.changeLanguage(preference);
  }
}

/** Ekranda görünen dil (tarih, sayı biçimleri ve e-posta tercihi için). */
export function currentLanguage(): LanguageCode {
  return isSupported(i18n.language) ? i18n.language : FALLBACK;
}

export default i18n;
