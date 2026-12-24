export type City = {
  name: string;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number;
  longitude: number;
};

export type Precipitation = 'none' | 'rain' | 'snow' | 'sleet' | 'hail' | 'mixed';

export type DayForecast = {
  /** Günün başlangıcı, ISO 8601. */
  date: string;
  highC: number;
  lowC: number;
  /** Yağış olasılığı, 0–1. */
  precipitationChance: number;
  precipitation: Precipitation;
  /** WeatherKit durum kodu (clear, cloudy, rain, heavySnow …). */
  condition: string;
  /** SF Symbol adı. */
  symbolName: string;
  windKph: number;
};

export type CurrentWeather = {
  temperatureC: number;
  apparentTemperatureC: number;
  condition: string;
  symbolName: string;
  humidity: number;
  windKph: number;
  isDaylight: boolean;
};

export type WeatherAttribution = {
  serviceName: string;
  logoLightUrl: string;
  logoDarkUrl: string;
  legalPageUrl: string;
};

export type Forecast = {
  current: CurrentWeather;
  /** Bugün ve yarın. */
  days: DayForecast[];
  attribution: WeatherAttribution;
};
