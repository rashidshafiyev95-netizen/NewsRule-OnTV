import { WeatherLocation } from '../types/news';

export const WEATHER_LOCATION_STORAGE_KEY = 'newsrule_weather_location_v1';

export const PRESET_WEATHER_LOCATIONS: WeatherLocation[] = [
  {
    id: 'az-baku',
    city: 'Baku',
    country: 'Azerbaijan',
    countryCode: 'AZ',
    lat: 40.4093,
    lon: 49.8671,
    windLabel: 'Khazri',
    regionLabel: 'Caspian Coastline',
  },
  {
    id: 'us-nyc',
    city: 'New York',
    country: 'United States',
    countryCode: 'US',
    lat: 40.7128,
    lon: -74.006,
    windLabel: 'Atlantic',
    regionLabel: 'North America East',
  },
  {
    id: 'gb-lon',
    city: 'London',
    country: 'United Kingdom',
    countryCode: 'GB',
    lat: 51.5074,
    lon: -0.1278,
    windLabel: 'Thames',
    regionLabel: 'Western Europe',
  },
  {
    id: 'tr-ist',
    city: 'Istanbul',
    country: 'Turkey',
    countryCode: 'TR',
    lat: 41.0082,
    lon: 28.9784,
    windLabel: 'Poyraz',
    regionLabel: 'Bosphorus Strait',
  },
  {
    id: 'de-ber',
    city: 'Berlin',
    country: 'Germany',
    countryCode: 'DE',
    lat: 52.52,
    lon: 13.405,
    windLabel: 'Breeze',
    regionLabel: 'Central Europe',
  },
  {
    id: 'fr-par',
    city: 'Paris',
    country: 'France',
    countryCode: 'FR',
    lat: 48.8566,
    lon: 2.3522,
    windLabel: 'Westerly',
    regionLabel: 'Seine Basin',
  },
  {
    id: 'jp-tyo',
    city: 'Tokyo',
    country: 'Japan',
    countryCode: 'JP',
    lat: 35.6762,
    lon: 139.6503,
    windLabel: 'Pacific',
    regionLabel: 'Kanto Bay',
  },
  {
    id: 'ae-dxb',
    city: 'Dubai',
    country: 'United Arab Emirates',
    countryCode: 'AE',
    lat: 25.2048,
    lon: 55.2708,
    windLabel: 'Shamal',
    regionLabel: 'Persian Gulf',
  },
  {
    id: 'cn-bjs',
    city: 'Beijing',
    country: 'China',
    countryCode: 'CN',
    lat: 39.9042,
    lon: 116.4074,
    windLabel: 'Monsoon',
    regionLabel: 'North China Plain',
  },
  {
    id: 'kr-sel',
    city: 'Seoul',
    country: 'South Korea',
    countryCode: 'KR',
    lat: 37.5665,
    lon: 126.978,
    windLabel: 'Han Breeze',
    regionLabel: 'Korean Peninsula',
  },
  {
    id: 'es-mad',
    city: 'Madrid',
    country: 'Spain',
    countryCode: 'ES',
    lat: 40.4168,
    lon: -3.7038,
    windLabel: 'Sierra',
    regionLabel: 'Iberian Plateau',
  },
  {
    id: 'it-rom',
    city: 'Rome',
    country: 'Italy',
    countryCode: 'IT',
    lat: 41.9028,
    lon: 12.4964,
    windLabel: 'Tyrrhenian',
    regionLabel: 'Mediterranean',
  },
  {
    id: 'ca-yyz',
    city: 'Toronto',
    country: 'Canada',
    countryCode: 'CA',
    lat: 43.6532,
    lon: -79.3832,
    windLabel: 'Ontario',
    regionLabel: 'Great Lakes',
  },
  {
    id: 'br-gru',
    city: 'São Paulo',
    country: 'Brazil',
    countryCode: 'BR',
    lat: -23.5505,
    lon: -46.6333,
    windLabel: 'Trade',
    regionLabel: 'South America',
  },
  {
    id: 'au-syd',
    city: 'Sydney',
    country: 'Australia',
    countryCode: 'AU',
    lat: -33.8688,
    lon: 151.2093,
    windLabel: 'Southerly',
    regionLabel: 'Tasman Coast',
  },
  {
    id: 'in-del',
    city: 'New Delhi',
    country: 'India',
    countryCode: 'IN',
    lat: 28.6139,
    lon: 77.209,
    windLabel: 'Subtropical',
    regionLabel: 'Indo-Gangetic',
  },
  {
    id: 'sa-ruh',
    city: 'Riyadh',
    country: 'Saudi Arabia',
    countryCode: 'SA',
    lat: 24.7136,
    lon: 46.6753,
    windLabel: 'Desert',
    regionLabel: 'Arabian Peninsula',
  },
  {
    id: 'sg-sin',
    city: 'Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    lat: 1.3521,
    lon: 103.8198,
    windLabel: 'Equatorial',
    regionLabel: 'Malacca Strait',
  },
  {
    id: 'ch-zrh',
    city: 'Zurich',
    country: 'Switzerland',
    countryCode: 'CH',
    lat: 47.3769,
    lon: 8.5417,
    windLabel: 'Föhn',
    regionLabel: 'Alpine Foreland',
  },
  {
    id: 'eg-cai',
    city: 'Cairo',
    country: 'Egypt',
    countryCode: 'EG',
    lat: 30.0444,
    lon: 31.2357,
    windLabel: 'Khamsin',
    regionLabel: 'Nile Delta',
  },
];

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = PRESET_WEATHER_LOCATIONS[0];

export function getSavedWeatherLocation(): WeatherLocation {
  if (typeof window === 'undefined') return DEFAULT_WEATHER_LOCATION;
  try {
    const raw = localStorage.getItem(WEATHER_LOCATION_STORAGE_KEY);
    if (!raw) return DEFAULT_WEATHER_LOCATION;
    const parsed = JSON.parse(raw) as Partial<WeatherLocation>;
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      typeof parsed.city === 'string' &&
      typeof parsed.country === 'string' &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lon === 'number'
    ) {
      return {
        id: parsed.id,
        city: parsed.city,
        country: parsed.country,
        countryCode: parsed.countryCode || 'XX',
        lat: parsed.lat,
        lon: parsed.lon,
        windLabel: parsed.windLabel,
        regionLabel: parsed.regionLabel,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_WEATHER_LOCATION;
}

export function saveWeatherLocation(loc: WeatherLocation): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WEATHER_LOCATION_STORAGE_KEY, JSON.stringify(loc));
  } catch {
    // Ignore storage write errors
  }
}
