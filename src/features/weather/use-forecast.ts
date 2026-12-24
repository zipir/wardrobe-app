import { useQuery } from '@tanstack/react-query';

import { Sentry } from '@/lib/monitoring';
import { forecastAsync, isWeatherAvailable } from '@modules/weather';

// Hava durumu 30 dakika boyunca önbellekten gösterilir; WeatherKit kotası boşa
// harcanmaz ve ekranlar arasında geçişte tekrar sorgu yapılmaz.
const STALE_MS = 30 * 60_000;

export function useForecast(latitude: number | null | undefined, longitude: number | null | undefined) {
  const ready = isWeatherAvailable && latitude != null && longitude != null;
  return useQuery({
    queryKey: ['forecast', latitude, longitude],
    enabled: ready,
    staleTime: STALE_MS,
    retry: 1,
    queryFn: async () => {
      try {
        return await forecastAsync(latitude as number, longitude as number);
      } catch (error) {
        // Hata ayrıntısı (örneğin WeatherKit yetki hatası) Sentry'de görünür.
        Sentry.captureException(error);
        throw error;
      }
    },
  });
}
