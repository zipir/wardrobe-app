import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { PostHogProvider } from 'posthog-react-native';
import { useColorScheme } from 'react-native';

import { LockScreen } from '@/components/lock-screen';
import { posthog, trackScreen } from '@/lib/analytics';
import { Sentry } from '@/lib/monitoring';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Otomatik yakalama kapalı: ekranlar aşağıda elle, olaylar izleme planına göre gönderilir. */}
      <PostHogProvider client={posthog} autocapture={false}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </PostHogProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { session, isLoading, isRecovering, isLocked } = useAuth();
  const signedIn = !!session;
  const pathname = usePathname();

  // Ekran görüntüleme olayı. Yol (örneğin /wardrobe) kişisel veri içermez; e-posta gibi
  // parametreler yola dahil değildir.
  useEffect(() => {
    if (!isLoading) trackScreen(pathname);
  }, [pathname, isLoading]);

  // Kayıtlı oturum okunana kadar açılış ekranı açık kalır; yanlış ekran bir an bile görünmez.
  useEffect(() => {
    if (!isLoading) SplashScreen.hideAsync();
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn && !isRecovering}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && isRecovering}>
          <Stack.Screen name="reset-password" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {signedIn && isLocked ? <LockScreen /> : null}
    </>
  );
}

// Sentry.wrap, uygulamanın her yerindeki yakalanmamış hataları Sentry'ye raporlar.
export default Sentry.wrap(RootLayout);
