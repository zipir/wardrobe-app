import PostHog from "posthog-react-native";

import { POSTHOG_HOST, POSTHOG_PROJECT_KEY } from "@/constants/config";

// Ürün analitiği (PostHog, AB veri merkezi).
// İlke: yalnızca izleme planındaki tanımlı olaylar gönderilir; otomatik dokunma kaydı,
// ekran kaydı (session replay), e-posta, fotoğraf veya serbest metin gönderilmez.
// Kullanıcı yalnızca Supabase'deki anonim kimliğiyle tanınır.
export const posthog = new PostHog(POSTHOG_PROJECT_KEY, {
  host: POSTHOG_HOST,
  personProfiles: "identified_only",
  captureAppLifecycleEvents: true,
  enableSessionReplay: false,
});

posthog.register({ environment: __DEV__ ? "development" : "production" });

// İzleme planı: olay adı → gönderilen özellikler. Yeni olaylar önce burada tanımlanır.
type Events = {
  signed_up: Record<string, never>;
  email_verified: Record<string, never>;
  signed_in: Record<string, never>;
  signed_out: Record<string, never>;
  password_reset_completed: Record<string, never>;
  app_lock_toggled: { enabled: boolean };
};

export function track<E extends keyof Events>(
  event: E,
  ...props: Events[E] extends Record<string, never> ? [] : [Events[E]]
) {
  posthog.capture(event, props[0]);
}

export function trackScreen(path: string) {
  posthog.screen(path);
}

export function identifyUser(userId: string | null) {
  if (userId) {
    posthog.identify(userId);
  } else {
    posthog.reset();
  }
}
