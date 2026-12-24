import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { City, Forecast } from './Weather.types';

declare class WeatherModule extends NativeModule<Record<string, never>> {
  searchCitiesAsync(query: string): Promise<City[]>;
  forecastAsync(latitude: number, longitude: number): Promise<Forecast>;
}

// Modül yalnızca bu modülü içeren geliştirme/TestFlight sürümünde bulunur; eski bir
// sürümde null döner ve uygulama çökmeden "güncelleme gerekli" mesajı gösterir.
export default requireOptionalNativeModule<WeatherModule>('Weather');
