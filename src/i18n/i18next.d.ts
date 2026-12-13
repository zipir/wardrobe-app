import 'i18next';

import type { tr } from './locales/tr';

// Çeviri anahtarlarını tip güvenli yapar: t('yanlis.anahtar') derleme hatası verir.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof tr;
    };
  }
}
