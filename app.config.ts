import type { ConfigContext, ExpoConfig } from 'expo/config';

import en from './locales/en.json';
import tr from './locales/tr.json';

// Uygulama varyantları. Temel ayarlar app.json'dadır; burada yalnızca varyanta göre
// değişenler ayarlanır.
//
// - Geliştirme sürümü (eas.json'daki "development" profili, APP_VARIANT=development):
//   ayrı uygulama kimliği ve "Dev" ekli adla kurulur. Böylece TestFlight sürümüyle aynı
//   telefonda yan yana durabilir.
// - TestFlight / App Store sürümü: com.onurt.wardrobe
const IS_DEV = process.env.APP_VARIANT === 'development';

const BUNDLE_ID = IS_DEV ? 'com.onurt.wardrobe.dev' : 'com.onurt.wardrobe';
const SUFFIX = IS_DEV ? ' Dev' : '';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `${config.name}${SUFFIX}`,
  slug: config.slug ?? 'wardrobe-app',
  scheme: IS_DEV ? 'wardrobe-dev' : config.scheme,
  ios: {
    ...config.ios,
    bundleIdentifier: BUNDLE_ID,
  },
  android: {
    ...config.android,
    package: BUNDLE_ID,
  },
  // Ana ekrandaki uygulama adı ve iOS izin metinleri, telefonun dilinde.
  locales: {
    tr: { ...tr, CFBundleDisplayName: `${tr.CFBundleDisplayName}${SUFFIX}` },
    en: { ...en, CFBundleDisplayName: `${en.CFBundleDisplayName}${SUFFIX}` },
  },
});
