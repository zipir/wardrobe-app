import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Chip } from '@/components/wardrobe/chip';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { startAddItems } from '@/features/add-items/pick-photos';
import {
  createRecommendation,
  type DislikeReason,
  localDate,
  markWorn,
  type SavedOutfit,
  type SavedRequest,
  sendFeedback,
  sortOccasions,
  todaysRequest,
  toEngineItems,
  useRecommendationHistory,
} from '@/features/recommend/api';
import { ENGINE_VERSION, type Missing, type Occasion, OCCASIONS, type Steer } from '@/features/recommend/engine';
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

const STEERS: Steer[] = ['more_casual', 'more_formal', 'simpler', 'different'];
const DISLIKE_REASONS: DislikeReason[] = ['colors', 'weather', 'occasion', 'style', 'other'];

// Bugün: hava durumu → etkinlik seçimi → 3 kombin önerisi → tepki ve yönlendirme.
// Bir etkinlik için bugün öneri yapıldıysa tekrar seçildiğinde aynı öneriler gösterilir;
// yeni öneri yönlendirme butonlarıyla ("Daha rahat", "Daha şık"…) istenir.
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
  const [busyOutfit, setBusyOutfit] = useState<string | null>(null);
  const [steering, setSteering] = useState<Steer | null>(null);
  /** Yönlendirmeye uyan yeni kombin bulunamadıysa: hangi öneri için, hangi yönlendirme. */
  const [steerNothing, setSteerNothing] = useState<{
    requestId: string;
    steer: Steer;
  } | null>(null);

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

  const generate = async (occasion: Occasion, steer?: Steer, parent?: SavedRequest) => {
    const today = forecast.data?.days[0] ?? null;
    const result = await createRecommendation({
      occasion,
      items: toEngineItems(items.data ?? [], categories.data ?? []),
      today,
      history: history.data ?? [],
      steer,
      parent,
    });
    return { result, hasWeather: today !== null };
  };

  const choose = async (occasion: Occasion) => {
    setSelected(occasion);
    setFailed(null);
    setEmpty(null);
    if (todaysRequest(history.data, occasion)) return;

    setCreating(occasion);
    try {
      const { result, hasWeather } = await generate(occasion);
      track('recommendation_requested', {
        occasion,
        engine: 'rules',
        outfit_count: result.outfits.length,
        has_weather: hasWeather,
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

  const steerTo = async (steer: Steer) => {
    if (!request || steering) return;
    setSteering(steer);
    setSteerNothing(null);
    try {
      const { result } = await generate(request.occasion, steer, request);
      track('recommendation_steered', {
        occasion: request.occasion,
        steer,
        outfit_count: result.outfits.length,
      });
      if (result.outfits.length === 0) setSteerNothing({ requestId: request.id, steer });
    } catch (error) {
      Sentry.captureException(error);
      Alert.alert(t('recommend.steer.title'), t('recommend.failed'));
    } finally {
      setSteering(null);
    }
  };

  const react = async (outfit: SavedOutfit, kind: 'wear' | 'dislike' | 'undo', reason?: DislikeReason) => {
    setBusyOutfit(outfit.id);
    try {
      if (kind === 'wear') await markWorn(outfit.id);
      else await sendFeedback(outfit.id, kind, reason);
      track('outfit_feedback', {
        kind,
        reason: reason ?? null,
        rank: outfit.rank,
        engine_version: ENGINE_VERSION,
      });
    } catch (error) {
      Sentry.captureException(error);
      Alert.alert(t('recommend.feedback.dislike'), t('recommend.feedback.failed'));
    } finally {
      setBusyOutfit(null);
    }
  };

  const askDislikeReason = (outfit: SavedOutfit) => {
    Alert.alert(t('recommend.feedback.dislikeTitle'), t('recommend.feedback.dislikeBody'), [
      ...DISLIKE_REASONS.map((reason) => ({
        text: t(`recommend.feedback.reasons.${reason}`),
        onPress: () => void react(outfit, 'dislike', reason),
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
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
                {request.steer
                  ? t('recommend.steer.applied', {
                      steer: t(`recommend.steer.${request.steer}`),
                    })
                  : t('recommend.resultsTitle', {
                      occasion: t(`occasions.${request.occasion}`),
                    })}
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
                  busy={busyOutfit === outfit.id}
                  onWear={() => void react(outfit, 'wear')}
                  onDislike={() => askDislikeReason(outfit)}
                  onUndo={() => void react(outfit, 'undo')}
                />
              ))}

              {/* Yönlendirme: mevcut önerilerden yola çıkarak yeni 3 kombin. */}
              <ThemedText type="smallBold">{t('recommend.steer.title')}</ThemedText>
              {steerNothing?.requestId === request.id ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('recommend.steer.nothing')}
                </ThemedText>
              ) : null}
              <View style={styles.steers}>
                {steering ? (
                  <ActivityIndicator />
                ) : (
                  STEERS.map((steer) => (
                    <Chip
                      key={steer}
                      label={t(`recommend.steer.${steer}`)}
                      selected={false}
                      onPress={() => void steerTo(steer)}
                    />
                  ))
                )}
              </View>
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
  steers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
