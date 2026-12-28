import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { startAddItems } from '@/features/add-items/pick-photos';
import {
  createRecommendation,
  localDate,
  sortOccasions,
  todaysRequest,
  toEngineItems,
  useRecommendationHistory,
} from '@/features/recommend/api';
import { ENGINE_VERSION, type Missing, type Occasion, OCCASIONS } from '@/features/recommend/engine';
import { OccasionPicker } from '@/features/recommend/occasion-picker';
import { OutfitCard } from '@/features/recommend/outfit-card';
import { useForecast } from '@/features/weather/use-forecast';
import { WeatherCard } from '@/features/weather/weather-card';
import { track } from '@/lib/analytics';
import { Sentry } from '@/lib/monitoring';
import { useProfile } from '@/lib/profile-api';
import { useCategories, useImageUrls, useItems } from '@/lib/wardrobe-api';
import { isWeatherAvailable } from '@modules/weather';

type Empty = { occasion: Occasion; missing: Missing[] };

// Bugün: hava durumu → etkinlik seçimi → 3 kombin önerisi.
// Bir etkinlik için bugün öneri yapıldıysa tekrar seçildiğinde aynı öneriler gösterilir;
// gün içinde liste değişmez (yeni öneri isteme ve yönlendirme bir sonraki adımda).
export default function TodayScreen() {
  const { t } = useTranslation();
  const profile = useProfile();
  const forecast = useForecast(profile.data?.latitude, profile.data?.longitude);
  const history = useRecommendationHistory();
  const items = useItems();
  const categories = useCategories();

  const [selected, setSelected] = useState<Occasion | null>(null);
  const [creating, setCreating] = useState<Occasion | null>(null);
  const [failed, setFailed] = useState<Occasion | null>(null);
  const [empty, setEmpty] = useState<Empty | null>(null);

  // Ekran açıldığında, bugün en son hangi etkinlik için öneri alındıysa o gösterilir.
  const latestToday = history.data?.find((r) => r.local_date === localDate() && r.engine_version === ENGINE_VERSION);
  const current = selected ?? latestToday?.occasion ?? null;
  const request = current ? todaysRequest(history.data, current) : undefined;

  const occasions = useMemo(() => sortOccasions(OCCASIONS, history.data), [history.data]);
  const itemMap = useMemo(() => new Map((items.data ?? []).map((item) => [item.id, item])), [items.data]);
  const categoryMap = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data]);

  const shownPaths = useMemo(() => {
    const paths = new Set<string>();
    for (const outfit of request?.outfits ?? []) {
      for (const piece of outfit.items) {
        const item = itemMap.get(piece.item_id);
        if (item) paths.add(item.image_path);
      }
    }
    return [...paths].sort();
  }, [request, itemMap]);
  const urls = useImageUrls(shownPaths);

  const hasCity = !!profile.data?.city_name;
  // Soğuk günde gardıropta yeterince kalın dış giyim yoksa öneriler idare eder ama uyarı gösterilir.
  const needsOuterwear = useMemo(() => {
    const target = request?.weather?.warmthTarget;
    if (!target || target < 4) return false;
    const outerTypes = new Set((categories.data ?? []).filter((c) => c.base_type === 'outerwear').map((c) => c.id));
    return !(items.data ?? []).some((item) => outerTypes.has(item.category_id) && item.warmth >= target);
  }, [request, items.data, categories.data]);
  // Hava durumu bekleniyorsa öneri başlatılmaz; alınamadıysa havasız devam edilir.
  const weatherPending = isWeatherAvailable && hasCity && forecast.isLoading;
  const ready = history.isSuccess && items.isSuccess && categories.isSuccess && !profile.isLoading && !weatherPending;

  const choose = async (occasion: Occasion) => {
    setSelected(occasion);
    setFailed(null);
    setEmpty(null);
    if (todaysRequest(history.data, occasion)) return;

    setCreating(occasion);
    try {
      const today = forecast.data?.days[0] ?? null;
      const result = await createRecommendation({
        occasion,
        items: toEngineItems(items.data ?? [], categories.data ?? []),
        today,
        history: history.data ?? [],
      });
      track('recommendation_requested', {
        occasion,
        engine: 'rules',
        outfit_count: result.outfits.length,
        has_weather: today !== null,
        relaxed: result.relaxed,
      });
      if (result.outfits.length === 0) setEmpty({ occasion, missing: result.missing });
    } catch (error) {
      Sentry.captureException(error);
      setFailed(occasion);
    } finally {
      setCreating(null);
    }
  };

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">{t('today.title')}</ThemedText>
          <WeatherCard />

          <ThemedText type="smallBold">{t('today.question')}</ThemedText>
          <OccasionPicker
            occasions={occasions}
            selected={current}
            loading={creating}
            disabled={!ready || creating !== null}
            onSelect={choose}
          />

          {creating ? (
            <View style={styles.status}>
              <ActivityIndicator />
              <ThemedText type="small" themeColor="textSecondary">
                {t('recommend.creating')}
              </ThemedText>
            </View>
          ) : failed === current && failed ? (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText themeColor="textSecondary">{t('recommend.failed')}</ThemedText>
              <Button title={t('common.retry')} variant="secondary" onPress={() => void choose(failed)} />
            </ThemedView>
          ) : empty && empty.occasion === current ? (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">{t('recommend.emptyTitle')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('recommend.emptyHint')}
              </ThemedText>
              {empty.missing.map((missing) => (
                <ThemedText key={missing} type="small">
                  {`•  ${t(`recommend.missing.${missing}`)}`}
                </ThemedText>
              ))}
              <Button title={t('recommend.addItems')} variant="secondary" onPress={startAddItems} />
            </ThemedView>
          ) : request ? (
            <View style={styles.results}>
              <ThemedText type="smallBold">
                {t('recommend.resultsTitle', { occasion: t(`occasions.${request.occasion}`) })}
              </ThemedText>
              {!request.weather ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {hasCity ? t('recommend.noWeather') : t('recommend.noCity')}
                </ThemedText>
              ) : null}
              {needsOuterwear ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('recommend.needsOuterwear')}
                </ThemedText>
              ) : null}
              {request.outfits.map((outfit) => (
                <OutfitCard
                  key={outfit.id}
                  outfit={outfit}
                  items={itemMap}
                  categories={categoryMap}
                  urls={urls.data}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}


const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.four,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: 14,
    gap: Spacing.two,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
  },
  results: {
    gap: Spacing.three,
  },
});
