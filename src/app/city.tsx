import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { Sentry } from '@/lib/monitoring';
import { cityLabel, saveCity, useProfile } from '@/lib/profile-api';
import { useAuth } from '@/providers/auth-provider';
import { type City, isWeatherAvailable, searchCitiesAsync } from '@modules/weather';

// Yazmayı bıraktıktan sonra aranır; her harfte sorgu atılmaz (Apple arama hızını sınırlıyor).
const SEARCH_DELAY_MS = 400;

// Şehir seçimi: hava durumu için. Konum izni istenmez; kullanıcı şehrini yazarak seçer.
export default function CityScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { session } = useAuth();
  const profile = useProfile();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const search = useQuery({
    queryKey: ['city-search', debounced],
    enabled: isWeatherAvailable && debounced.length >= 2,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      try {
        return await searchCitiesAsync(debounced);
      } catch (error) {
        Sentry.captureException(error);
        throw error;
      }
    },
  });

  const choose = async (city: City, key: string) => {
    if (!session || savingKey) return;
    setSavingKey(key);
    try {
      await saveCity(session.user.id, city);
      track('city_set', { first_time: !profile.data?.city_name });
      router.back();
    } catch (error) {
      Sentry.captureException(error);
      Alert.alert(t('city.title'), t('common.saveFailed'));
      setSavingKey(null);
    }
  };

  const trimmed = query.trim();
  const ready = trimmed.length >= 2;
  const results = ready ? (search.data ?? []) : [];
  const searching = ready && (trimmed !== debounced || search.isFetching);
  const searchFailed = ready && !searching && search.isError;
  const current = profile.data?.city_name ? cityLabel(profile.data.city_name, profile.data.city_region) : null;

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView edges={['top']} style={[styles.topBar, { borderBottomColor: theme.border }]}>
        <View style={styles.topBarSide}>
          <Button title={t('common.cancel')} variant="text" onPress={() => router.back()} disabled={!!savingKey} />
        </View>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.topBarTitle}>
          {t('city.title')}
        </ThemedText>
        <View style={styles.topBarSide} />
      </SafeAreaView>

      {!isWeatherAvailable ? (
        <View style={styles.content}>
          <ThemedText themeColor="textSecondary">{t('city.updateRequired')}</ThemedText>
        </View>
      ) : (
        <View style={[styles.flex, styles.content]}>
          <TextField
            label={t('city.searchLabel')}
            placeholder={t('city.placeholder')}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
            autoCapitalize="words"
            returnKeyType="search"
            textContentType="addressCity"
          />
          {current ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('city.current', { city: current })}
            </ThemedText>
          ) : null}

          <FlatList
            data={results}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(city, index) => `${city.name}|${city.region}|${city.countryCode}|${index}`}
            ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.border }]} />}
            ListEmptyComponent={
              searching ? (
                <ActivityIndicator style={styles.status} />
              ) : searchFailed ? (
                <ThemedText themeColor="textSecondary" style={styles.status}>
                  {t('city.searchFailed')}
                </ThemedText>
              ) : ready ? (
                <ThemedText themeColor="textSecondary" style={styles.status}>
                  {t('city.noResults')}
                </ThemedText>
              ) : (
                <ThemedText type="small" themeColor="textSecondary" style={styles.status}>
                  {t('city.privacy')}
                </ThemedText>
              )
            }
            renderItem={({ item, index }) => {
              const key = `${item.name}|${item.region}|${item.countryCode}|${index}`;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('city.choose', { city: cityLabel(item.name, item.region) })}
                  disabled={!!savingKey}
                  onPress={() => choose(item, key)}
                  style={({ pressed }) => [styles.result, { opacity: pressed ? 0.6 : 1 }]}>
                  <View style={styles.flex}>
                    <ThemedText>{item.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {[item.region !== item.name ? item.region : null, item.country].filter(Boolean).join(', ')}
                    </ThemedText>
                  </View>
                  {savingKey === key ? <ActivityIndicator /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.one,
  },
  topBarSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topBarTitle: {
    flex: 2,
    textAlign: 'center',
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: Spacing.two,
    gap: Spacing.three,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  status: {
    marginTop: Spacing.four,
    textAlign: 'center',
  },
});
