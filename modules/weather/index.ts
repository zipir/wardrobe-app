import WeatherModule from './src/WeatherModule';

export type * from './src/Weather.types';

/** Bu sürümde şehir arama ve hava durumu modülü var mı? */
export const isWeatherAvailable = WeatherModule != null;

function requireModule() {
  if (!WeatherModule) throw new Error('Hava durumu modülü bu sürümde yok.');
  return WeatherModule;
}

/** Şehir adına göre arar (en az 2 harf); en fazla 10 sonuç. */
export function searchCitiesAsync(query: string) {
  return requireModule().searchCitiesAsync(query);
}

/** Verilen koordinat için anlık hava ile bugünün ve yarının tahmini. */
export function forecastAsync(latitude: number, longitude: number) {
  return requireModule().forecastAsync(latitude, longitude);
}
