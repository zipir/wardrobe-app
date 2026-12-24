import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type SFSymbol, SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, useColorScheme, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { cityLabel, useProfile } from '@/lib/profile-api';
import { isWeatherAvailable } from '@modules/weather';

import { useForecast } from './use-forecast';

const deg = (value: number) => `${Math.round(value)}°`;

// Bugün ekranındaki hava durumu kartı. Şehir seçilmemişse şehir seçmeye yönlendirir.
export function WeatherCard() {
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useTranslation();
  const profile = useProfile();
  const city = profile.data;
  const forecast = useForecast(city?.latitude, city?.longitude);

  if (!isWeatherAvailable) {
    return (
      <Card>
        <ThemedText themeColor="textSecondary">{t('city.updateRequired')}</ThemedText>
      </Card>
    );
  }

  if (profile.isLoading) {
    return (
      <Card>
        <ActivityIndicator />
      </Card>
    );
  }

  if (!city?.city_name) {
    return (
      <Card>
        <ThemedText>{t('weather.chooseCityTitle')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('weather.chooseCityBody')}
        </ThemedText>
        <Button title={t('weather.chooseCity')} variant="secondary" onPress={() => router.push('/city')} />
      </Card>
    );
  }

  const label = cityLabel(city.city_name, city.city_region);
  const today = forecast.data?.days[0];
  const now = forecast.data?.current;
  const attribution = forecast.data?.attribution;

  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('profile.cityHint')}
        onPress={() => router.push('/city')}
        hitSlop={8}
        style={styles.cityRow}>
        <SymbolView name="location.fill" size={12} tintColor={theme.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
      </Pressable>

      {forecast.isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : forecast.isError || !today || !now ? (
        <View style={styles.errorBox}>
          <ThemedText themeColor="textSecondary">{t('weather.failed')}</ThemedText>
          {__DEV__ && forecast.error ? (
            // Yalnızca geliştirme sürümünde: sorunun nedenini ekranda görmek için.
            <ThemedText type="small" themeColor="textSecondary" selectable>
              {forecast.error.message}
            </ThemedText>
          ) : null}
          <Button title={t('common.retry')} variant="secondary" onPress={() => void forecast.refetch()} />
        </View>
      ) : (
        <>
          <View style={styles.main}>
            <SymbolView
              name={now.symbolName as SFSymbol}
              size={44}
              type="multicolor"
              fallback={<View style={styles.symbolFallback} />}
            />
            <View style={styles.flex}>
              <ThemedText type="title" style={styles.temperature}>
                {deg(now.temperatureC)}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('weather.feelsLike', { value: deg(now.apparentTemperatureC) })}
              </ThemedText>
            </View>
          </View>
          <ThemedText type="small">
            {t('weather.todayRange', { high: deg(today.highC), low: deg(today.lowC) })}
            {'  ·  '}
            {t('weather.rainChance', { value: Math.round(today.precipitationChance * 100) })}
          </ThemedText>
        </>
      )}

      {attribution ? (
        // Apple, WeatherKit verisinin yanında Apple Weather logosu ve yasal bağlantı istiyor.
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t('weather.legal', { service: attribution.serviceName })}
          onPress={() => void WebBrowser.openBrowserAsync(attribution.legalPageUrl)}
          hitSlop={8}
          style={styles.attribution}>
          <Image
            source={{ uri: scheme === 'dark' ? attribution.logoDarkUrl : attribution.logoLightUrl }}
            style={styles.logo}
            contentFit="contain"
            contentPosition="left"
          />
          <ThemedText type="small" themeColor="textSecondary" style={styles.legal}>
            {t('weather.legalShort')}
          </ThemedText>
        </Pressable>
      ) : null}
    </Card>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      {children}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    padding: Spacing.three,
    borderRadius: 14,
    gap: Spacing.two,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    alignSelf: 'flex-start',
  },
  loading: {
    marginVertical: Spacing.four,
  },
  errorBox: {
    gap: Spacing.two,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  symbolFallback: {
    width: 44,
    height: 44,
  },
  temperature: {
    fontSize: 40,
    lineHeight: 46,
  },
  attribution: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
  },
  logo: {
    width: 64,
    height: 14,
  },
  legal: {
    textDecorationLine: 'underline',
  },
});
