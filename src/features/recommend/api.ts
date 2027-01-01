import { useQuery } from '@tanstack/react-query';

import type { Category, Item } from '@/lib/wardrobe-api';
import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';
import type { DayForecast } from '@modules/weather';

import {
  ENGINE_VERSION,
  type EngineItem,
  type EngineResult,
  type EngineWeather,
  type HistoryOutfit,
  type Occasion,
  type Reason,
  recommend,
  type Slot,
  type Steer,
} from './engine';

// Öneri geçmişi: son 30 gün. Son 7 gün tekrar engelinde, 30 gün etkinlik butonlarının
// kullanım sıklığına göre sıralanmasında kullanılır.
const HISTORY_DAYS = 30;

export type FeedbackKind = 'wear' | 'dislike' | 'undo';
export type DislikeReason = 'colors' | 'weather' | 'occasion' | 'style' | 'other';

export type SavedOutfit = {
  id: string;
  rank: number;
  score: number;
  reasons: Reason[];
  items: { item_id: string; slot: Slot }[];
  /** Kullanıcının son tepkisi ("Geri al" tepkiyi siler). */
  reaction: 'wear' | 'dislike' | null;
};

type RawOutfit = Omit<SavedOutfit, 'reaction'> & {
  feedback: { kind: FeedbackKind; created_at: string }[];
};

export type SavedRequest = {
  id: string;
  local_date: string;
  occasion: Occasion;
  engine: string;
  engine_version: string;
  steer: Steer | null;
  parent_id: string | null;
  weather: WeatherSnapshot | null;
  created_at: string;
  outfits: SavedOutfit[];
};

/** Öneri anındaki hava; geçmiş, sonradan değişen tahminle yeniden yorumlanmasın diye saklanır. */
export type WeatherSnapshot = {
  highC: number;
  lowC: number;
  precipitationChance: number;
  precipitation: string;
  condition: string;
  warmthTarget: number;
};

/** Kullanıcının yerel tarihi, YYYY-MM-DD. */
export function localDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDate(date);
}

export const recommendationsQueryKey = ['recommendations'] as const;

async function fetchHistory(): Promise<SavedRequest[]> {
  const { data, error } = await supabase
    .from('recommendation_requests')
    .select(
      'id, local_date, occasion, engine, engine_version, steer, parent_id, weather, created_at, ' +
        'outfits(id, rank, score, reasons, items:outfit_items(item_id, slot), feedback:outfit_feedback(kind, created_at))',
    )
    .gte('local_date', daysAgo(HISTORY_DAYS))
    .order('created_at', { ascending: false });
  if (error) throw error;
  type RawRequest = Omit<SavedRequest, 'outfits'> & { outfits: RawOutfit[] };
  return (data as unknown as RawRequest[]).map((request) => ({
    ...request,
    outfits: [...request.outfits]
      .map(({ feedback, ...o }) => ({
        ...o,
        score: Number(o.score),
        reaction: latestReaction(feedback),
      }))
      .sort((a, b) => a.rank - b.rank),
  }));
}

function latestReaction(feedback: RawOutfit['feedback']): SavedOutfit['reaction'] {
  const latest = [...feedback].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return latest && latest.kind !== 'undo' ? latest.kind : null;
}

export function useRecommendationHistory() {
  return useQuery({ queryKey: recommendationsQueryKey, queryFn: fetchHistory });
}

/**
 * Bugün bu etkinlik için kaydedilmiş en son öneri. Motor sürümü değiştiyse (güncelleme geldi)
 * eski öneri sayılmaz; etkinlik seçilince yeni motorla yeniden üretilir.
 */
export function todaysRequest(history: SavedRequest[] | undefined, occasion: Occasion) {
  const today = localDate();
  return history?.find((r) => r.local_date === today && r.occasion === occasion && r.engine_version === ENGINE_VERSION);
}

/** Etkinlikleri son 30 gündeki kullanım sıklığına göre sıralar; eşitlikte varsayılan sıra korunur. */
export function sortOccasions(defaults: Occasion[], history: SavedRequest[] | undefined) {
  const counts = new Map<Occasion, number>();
  for (const r of history ?? []) counts.set(r.occasion, (counts.get(r.occasion) ?? 0) + 1);
  return [...defaults].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
}

export function toEngineItems(items: Item[], categories: Category[]): EngineItem[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return items.flatMap((item) => {
    const category = byId.get(item.category_id);
    if (!category) return [];
    return [
      {
        id: item.id,
        baseType: category.base_type,
        slug: category.slug,
        primaryColor: item.primary_color,
        secondaryColor: item.secondary_color,
        pattern: item.pattern,
        fit: item.fit,
        fabric: item.fabric,
        formality: item.formality,
        warmth: item.warmth,
        categoryFormality: category.default_formality,
      },
    ];
  });
}

type CreateInput = {
  occasion: Occasion;
  items: EngineItem[];
  today: DayForecast | null;
  history: SavedRequest[];
  /** Yönlendirme: mevcut öneriden yola çıkarak yeni öneri */
  steer?: Steer;
  parent?: SavedRequest;
};

/**
 * Motoru çalıştırır ve kombin bulunduysa sonucu kaydeder. Kombin bulunamadıysa hiçbir şey
 * kaydedilmez; ekranda neyin eksik olduğu gösterilir.
 */
export async function createRecommendation({
  occasion,
  items,
  today,
  history,
  steer,
  parent,
}: CreateInput): Promise<EngineResult> {
  const weather: EngineWeather | null = today
    ? {
        highC: today.highC,
        lowC: today.lowC,
        precipitationChance: today.precipitationChance,
        precipitation: today.precipitation,
      }
    : null;

  const historyOutfits: HistoryOutfit[] = history.flatMap((request) =>
    request.outfits.map((outfit) => ({
      localDate: request.local_date,
      items: outfit.items.map((piece) => ({
        itemId: piece.item_id,
        slot: piece.slot,
      })),
      worn: outfit.reaction === 'wear',
      disliked: outfit.reaction === 'dislike',
    })),
  );

  // "Bambaşka": bir önceki önerideki parçalar mümkün olduğunca tekrar kullanılmaz.
  const avoid = parent?.outfits.flatMap((outfit) => outfit.items.map((piece) => piece.item_id)) ?? [];

  const result = recommend({
    items,
    occasion,
    weather,
    history: historyOutfits,
    today: localDate(),
    steer,
    avoid,
  });
  if (result.outfits.length === 0) return result;

  const snapshot: WeatherSnapshot | null = today
    ? {
        highC: Math.round(today.highC * 10) / 10,
        lowC: Math.round(today.lowC * 10) / 10,
        precipitationChance: today.precipitationChance,
        precipitation: today.precipitation,
        condition: today.condition,
        warmthTarget: result.warmthTarget,
      }
    : null;

  const { error } = await supabase.rpc('create_recommendation', {
    p_local_date: localDate(),
    p_occasion: occasion,
    p_engine: 'rules',
    p_engine_version: ENGINE_VERSION,
    p_weather: snapshot,
    p_steer: steer ?? null,
    p_parent_id: parent?.id ?? null,
    p_outfits: result.outfits.map((outfit) => ({
      rank: outfit.rank,
      score: outfit.score,
      reasons: outfit.reasons,
      items: outfit.items.map((piece) => ({
        item_id: piece.itemId,
        slot: piece.slot,
      })),
    })),
  });
  if (error) throw error;

  await queryClient.invalidateQueries({ queryKey: recommendationsQueryKey });
  return result;
}

// ---------------------------------------------------------------------------
// Geri bildirim
// ---------------------------------------------------------------------------

/** "Bunu giyiyorum": tepkiyi kaydeder ve parçaların son giyilme tarihini günceller. */
export async function markWorn(outfitId: string) {
  const { error } = await supabase.rpc('mark_outfit_worn', {
    p_outfit_id: outfitId,
    p_local_date: localDate(),
  });
  if (error) throw error;
  await queryClient.invalidateQueries({ queryKey: recommendationsQueryKey });
}

/** "Beğenmedim" (+ neden) ya da "Geri al". */
export async function sendFeedback(outfitId: string, kind: 'dislike' | 'undo', reason?: DislikeReason) {
  const { error } = await supabase.from('outfit_feedback').insert({
    outfit_id: outfitId,
    kind,
    reason: kind === 'dislike' ? (reason ?? null) : null,
  });
  if (error) throw error;
  await queryClient.invalidateQueries({ queryKey: recommendationsQueryKey });
}
