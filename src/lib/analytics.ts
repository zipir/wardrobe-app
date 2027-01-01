import PostHog, { type PostHogCustomAppProperties } from 'posthog-react-native';

import { POSTHOG_HOST, POSTHOG_PROJECT_KEY } from '@/constants/config';

// Ürün analitiği (PostHog, AB veri merkezi).
// İlke: yalnızca izleme planındaki tanımlı olaylar gönderilir; otomatik dokunma kaydı,
// ekran kaydı (session replay), e-posta, fotoğraf veya serbest metin gönderilmez.
// Kullanıcı yalnızca Supabase'deki anonim kimliğiyle tanınır.
const ENVIRONMENT = __DEV__ ? 'development' : 'production';

export const posthog = new PostHog(POSTHOG_PROJECT_KEY, {
  host: POSTHOG_HOST,
  personProfiles: 'identified_only',
  captureAppLifecycleEvents: true,
  enableSessionReplay: false,
  // Ortam bilgisi, PostHog'un her olaya eklediği uygulama bilgilerine (sürüm, cihaz
  // modeli gibi) eklenir. Böylece otomatik olaylar dahil her olayda bulunur.
  customAppProperties: (properties) => ({ ...properties, environment: ENVIRONMENT }) as PostHogCustomAppProperties,
});

// İzleme planı: olay adı → gönderilen özellikler. Yeni olaylar önce tasarım dokümanındaki
// tabloya, sonra buraya eklenir.
type Events = {
  signed_up: Record<string, never>;
  email_verified: Record<string, never>;
  signed_in: Record<string, never>;
  signed_out: Record<string, never>;
  password_reset_completed: Record<string, never>;
  app_lock_toggled: { enabled: boolean };
  item_added: {
    source: 'camera' | 'gallery';
    tag_source: 'device' | 'ai';
    color_changed: boolean;
  };
  item_tags_edited: { fields: string[] };
  item_archived: Record<string, never>;
  item_add_started: { source: 'camera' | 'gallery'; count: number };
  outfit_feedback: {
    kind: 'wear' | 'dislike' | 'undo';
    reason: 'colors' | 'weather' | 'occasion' | 'style' | 'other' | null;
    rank: number;
    engine_version: string;
  };
  recommendation_steered: {
    occasion: 'work' | 'casual' | 'sport' | 'event' | 'dinner';
    steer: 'more_casual' | 'more_formal' | 'simpler' | 'different';
    outfit_count: number;
  };
  recommendation_requested: {
    occasion: 'work' | 'casual' | 'sport' | 'event' | 'dinner';
    engine: 'rules' | 'hybrid';
    outfit_count: number;
    has_weather: boolean;
    relaxed: boolean;
  };
  // Şehir adı veya koordinat gönderilmez; yalnızca seçim yapıldığı bilgisi.
  city_set: { first_time: boolean };
};

export function track<E extends keyof Events>(
  event: E,
  ...props: Events[E] extends Record<string, never> ? [] : [Events[E]]
) {
  posthog.capture(event, { ...props[0], environment: ENVIRONMENT });
}

export function trackScreen(path: string) {
  posthog.screen(path, { environment: ENVIRONMENT });
}

export function identifyUser(userId: string | null) {
  if (userId) {
    posthog.identify(userId);
  } else {
    posthog.reset();
  }
}
