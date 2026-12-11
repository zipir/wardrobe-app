import * as Sentry from '@sentry/react-native';

import { SENTRY_DSN } from '@/constants/config';

// Hata takibi (Sentry). Çöken ekranlar ve beklenmeyen hatalar AB veri merkezine raporlanır.
// Gizlilik: e-posta, IP adresi veya ekran görüntüsü gönderilmez; kullanıcı yalnızca
// anonim kullanıcı kimliğiyle (Supabase'deki rastgele UUID) eşleştirilir.
Sentry.init({
  dsn: SENTRY_DSN,
  environment: __DEV__ ? 'development' : 'production',
  sendDefaultPii: false,
  attachScreenshot: false,
  attachViewHierarchy: false,
  // Performans izleme şimdilik kapalı; ücretsiz kotayı hatalara ayırıyoruz.
  tracesSampleRate: 0,
});

export function setMonitoringUser(userId: string | null) {
  Sentry.setUser(userId ? { id: userId } : null);
}

export { Sentry };
