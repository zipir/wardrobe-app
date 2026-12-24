import { useQuery } from '@tanstack/react-query';

import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';
import type { City } from '@modules/weather';

// Kullanıcı profili. Şimdilik yalnızca hava durumu için seçilen şehir tutuluyor.
export type Profile = {
  city_name: string | null;
  city_region: string | null;
  country_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

export const profileQueryKey = ['profile'] as const;

async function fetchProfile(): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('city_name, city_region, country_code, latitude, longitude')
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // Postgres numeric tipi metin olarak gelebilir; sayıya çevrilir.
  return {
    ...data,
    latitude: data.latitude == null ? null : Number(data.latitude),
    longitude: data.longitude == null ? null : Number(data.longitude),
  } as Profile;
}

export function useProfile() {
  return useQuery({ queryKey: profileQueryKey, queryFn: fetchProfile });
}

// Şehir merkezi yaklaşık 1 km hassasiyetle saklanır; hava durumu için yeterli.
const round = (value: number) => Math.round(value * 100) / 100;

export async function saveCity(userId: string, city: City) {
  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    city_name: city.name,
    city_region: city.region,
    country_code: city.countryCode,
    latitude: round(city.latitude),
    longitude: round(city.longitude),
  });
  if (error) throw error;
  await queryClient.invalidateQueries({ queryKey: profileQueryKey });
}

/** Ekranda gösterilecek şehir adı: "Kadıköy, İstanbul". */
export function cityLabel(name: string, region: string | null) {
  return region && region !== name ? `${name}, ${region}` : name;
}
