import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { PostHogProvider } from 'posthog-react-native';
import { useColorScheme } from 'react-native';

// Çeviriler ekranlar çizilmeden önce hazır olsun diye ilk olarak yüklenir.
import '@/i18n';

import { LockScreen } from '@/components/lock-screen';
import { posthog, trackScreen } from '@/lib/analytics';
import { useAppUpdates } from '@/lib/app-updates';
import { queryClient } from '@/lib/query-client';
import { Sentry } from '@/lib/monitoring';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Otomatik yakalama kapalı: ekranlar aşağıda elle, olaylar izleme planına göre gönderilir. */}
      <PostHogProvider client={posthog} autocapture={false}>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </QueryClientProvider>
      </PostHogProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { session, isLoading, isRecovering, isLocked } = useAuth();
  const signedIn = !!session;
  const segments = useSegments();
  // Ekran adı, rota şablonundan üretilir (örneğin /item/[id]); parça kimliği gibi
  // değişken değerler ve parametreler analitiğe gitmez.
  const screen = '/' + segments.filter((s) => !s.startsWith('(')).join('/');
  useAppUpdates();

  useEffect(() => {
    if (!isLoading) trackScreen(screen);
  }, [screen, isLoading]);

  // Çıkış yapılınca önceki kullanıcının önbellekteki verisi temizlenir.
  useEffect(() => {
    if (!signedIn) queryClient.clear();
  }, [signedIn]);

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
          {/* Yarım kalan ekleme yanlışlıkla aşağı kaydırılarak kapanmasın. */}
          <Stack.Screen name="add-items" options={{ presentation: 'modal', gestureEnabled: false }} />
          <Stack.Screen name="item/[id]" />
          <Stack.Screen name="city" options={{ presentation: 'modal' }} />
          <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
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
