import { useQuery } from '@tanstack/react-query';
import { File } from 'expo-file-system';

import type { BaseType, ColorId, FabricId, FitId, PatternId } from '@/constants/wardrobe';
import { WARDROBE_BUCKET } from '@/constants/wardrobe';
import { supabase } from '@/lib/supabase';

// Gardırop verisine erişim: kategoriler, parçalar ve fotoğraf deposu.
// Güvenlik veritabanındaki RLS kurallarıyla sağlanır; buradaki sorgular yalnızca
// giriş yapmış kullanıcının kendi verisini döndürebilir.

export type Category = {
  id: string;
  user_id: string | null;
  /** Sistem kategorilerinin dilden bağımsız kimliği; kullanıcı kategorilerinde null. */
  slug: string | null;
  name: string;
  base_type: BaseType;
  default_formality: number;
  default_warmth: number;
  sort_order: number;
};

export type Item = {
  id: string;
  category_id: string;
  image_path: string;
  image_width: number | null;
  image_height: number | null;
  primary_color: ColorId;
  secondary_color: ColorId | null;
  pattern: PatternId;
  fit: FitId | null;
  fabric: FabricId | null;
  formality: number;
  warmth: number;
  last_worn_at: string | null;
  tag_source: 'device' | 'ai' | 'user';
  created_at: string;
};

export type ItemFields = Pick<
  Item,
  'category_id' | 'primary_color' | 'secondary_color' | 'pattern' | 'fit' | 'fabric' | 'formality' | 'warmth'
>;

const ITEM_COLUMNS =
  'id, category_id, image_path, image_width, image_height, primary_color, secondary_color, pattern, fit, fabric, formality, warmth, last_worn_at, tag_source, created_at';

export const queryKeys = {
  categories: ['categories'] as const,
  items: ['items'] as const,
  imageUrls: (paths: string[]) => ['image-urls', ...paths] as const,
};

// ---------------------------------------------------------------------------
// Okuma
// ---------------------------------------------------------------------------

async function fetchCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, user_id, slug, name, base_type, default_formality, default_warmth, sort_order')
    .order('sort_order')
    .order('name');
  if (error) throw error;
  return data as Category[];
}

async function fetchItems() {
  const { data, error } = await supabase
    .from('items')
    .select(ITEM_COLUMNS)
    .is('archived_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as Item[];
}

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories,
    staleTime: 60 * 60_000,
  });
}

export function useItems() {
  return useQuery({ queryKey: queryKeys.items, queryFn: fetchItems });
}

// Depo gizli olduğu için görseller süreli, imzalı bağlantılarla gösterilir (1 saat).
// Görseller cihazda yol (path) anahtarıyla önbelleğe alınır; bağlantı değişse de yeniden
// indirilmez.
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export function useImageUrls(paths: string[]) {
  return useQuery({
    queryKey: queryKeys.imageUrls(paths),
    enabled: paths.length > 0,
    staleTime: (SIGNED_URL_TTL_SECONDS - 10 * 60) * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(WARDROBE_BUCKET)
        .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
      if (error) throw error;
      const urls: Record<string, string> = {};
      for (const entry of data) {
        if (entry.path && entry.signedUrl) urls[entry.path] = entry.signedUrl;
      }
      return urls;
    },
  });
}

// ---------------------------------------------------------------------------
// Yazma
// ---------------------------------------------------------------------------

type NewItem = ItemFields & {
  localUri: string;
  width: number;
  height: number;
};

/** Kesilmiş görseli depoya yükler ve parçayı kaydeder. Kayıt başarısız olursa yüklenen dosyayı geri siler. */
export async function createItem(userId: string, item: NewItem) {
  const file = new File(item.localUri);
  const bytes = await file.arrayBuffer();
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.png`;

  const upload = await supabase.storage
    .from(WARDROBE_BUCKET)
    .upload(path, bytes, { contentType: 'image/png', upsert: false });
  if (upload.error) throw upload.error;

  const { data, error } = await supabase
    .from('items')
    .insert({
      category_id: item.category_id,
      image_path: path,
      image_width: item.width,
      image_height: item.height,
      primary_color: item.primary_color,
      secondary_color: item.secondary_color,
      pattern: item.pattern,
      formality: item.formality,
      warmth: item.warmth,
      tag_source: 'device',
    })
    .select(ITEM_COLUMNS)
    .single();

  if (error) {
    await supabase.storage.from(WARDROBE_BUCKET).remove([path]);
    throw error;
  }

  // Geçici kesilmiş görsel artık gerekli değil.
  try {
    file.delete();
  } catch {
    // Silinemese de sorun değil; işletim sistemi önbellek klasörünü zamanla temizler.
  }

  return data as Item;
}

export async function updateItem(id: string, fields: Partial<ItemFields>) {
  const { data, error } = await supabase
    .from('items')
    .update({ ...fields, tag_source: 'user' })
    .eq('id', id)
    .select(ITEM_COLUMNS)
    .single();
  if (error) throw error;
  return data as Item;
}

/** Parça listeden kaldırılır ama silinmez; geçmiş öneriler bozulmaz. */
export async function archiveItem(id: string) {
  const { error } = await supabase.from('items').update({ archived_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
