import {
  MediaCommonsItem,
  MediaCommonsType,
  NewsArticle,
  NewsCategory,
  StreamProbeResult,
  StreamScoutCategory,
  StreamScoutChannel,
  WeatherLocation,
  WeatherReport,
} from '../types/news';
import { DEFAULT_WEATHER_LOCATION, PRESET_WEATHER_LOCATIONS } from './weatherLocations';
import { getMockArticlesForLanguage } from '../data/mockNews';
import {
  AppLanguage,
  Translations,
  getInitialAppLanguage,
  getLanguageMeta,
  getTranslations,
  hasTranslationsLoaded,
  setDynamicTranslations,
} from './i18n';

interface RawGeneratedArticle {
  id?: string;
  channelNumber?: number;
  category?: NewsCategory;
  title: string;
  aiSummary?: string[];
  summary?: string[] | string;
  source?: string;
  timestamp?: string;
  readTime?: string;
  fullContent?: string;
  imageUrl?: string;
  isBreaking?: boolean;
  priorityScore?: number;
  tags?: string[];
}

const WEATHER_FALLBACKS: Record<string, { temp: number; condition: string; summary: string[] }> = {
  en: {
    temp: 18,
    condition: 'Caspian Breeze & Partly Cloudy',
    summary: [
      'Moderate Khazri wind gusting along Baku Boulevard with daytime highs around 18°C.',
      'A light windbreaker or layered sweater is recommended for evening strolls near the seaside.',
    ],
  },
  az: {
    temp: 18,
    condition: 'Xəzri Meh və Qismən Buludlu',
    summary: [
      'Bakı bulvarı boyunca mülayim Xəzri küləyi, gündüz temperatur təxminən 18°C.',
      'Dənizkənarı axşam gəzintiləri üçün yüngül pencək və ya gödəkcə tövsiyə olunur.',
    ],
  },
  ru: {
    temp: 18,
    condition: 'Каспийский бриз, переменная облачность',
    summary: [
      'Умеренный ветер Хазри вдоль Бакинского бульвара, дневная температура около 18°C.',
      'Для вечерней прогулки по набережной рекомендуется ветровка или легкая куртка.',
    ],
  },
  tr: {
    temp: 18,
    condition: 'Hazar Esintisi ve Parçalı Bulutlu',
    summary: [
      'Bakü Bulvarı boyunca orta şiddette Hazri rüzgarı, gündüz en yüksek sıcaklık yaklaşık 18°C.',
      'Sahil boyunca akşam yürüyüşleri için ince bir rüzgarlık veya ceket önerilir.',
    ],
  },
  es: {
    temp: 18,
    condition: 'Brisa del Caspio y Parcialmente Nublado',
    summary: [
      'Viento moderado Khazri en el Bulevar de Bakú con máximas diurnas cercanas a los 18°C.',
      'Se recomienda una chaqueta ligera para los paseos nocturnos junto al mar.',
    ],
  },
  fr: {
    temp: 18,
    condition: 'Brise Caspienne et Temps Peu Nuageux',
    summary: [
      'Vent modéré Khazri le long du boulevard de Bakou avec des maximales autour de 18°C.',
      'Un coupe-vent léger est conseillé pour les promenades en soirée en bord de mer.',
    ],
  },
  de: {
    temp: 18,
    condition: 'Kaspische Brise & Leicht Bewölkt',
    summary: [
      'Mäßiger Khazri-Wind am Baku Boulevard mit Tageshöchstwerten um 18°C.',
      'Für abendliche Spaziergänge an der Küste wird eine leichte Windjacke empfohlen.',
    ],
  },
  ar: {
    temp: 18,
    condition: 'نسيم بحر قزوين وغائم جزئياً',
    summary: [
      'رياح خزري معتدلة على طول بوليفارد باكو مع درجات حرارة نهارية تقارب 18 درجة مئوية.',
      'يُوصى بارتداء سترة خفيفة للنزهات المسائية بالقرب من الواجهة البحرية.',
    ],
  },
  zh: {
    temp: 18,
    condition: '里海微风，局部多云',
    summary: [
      '巴库海滨大道沿线吹拂温和的哈兹里风，日间最高气温约为 18°C。',
      '傍晚在海滨散步建议穿着轻便防风外套。',
    ],
  },
};

const pendingUiBundles = new Map<string, Promise<Translations>>();
const pendingWeatherRequests = new Map<string, Promise<WeatherReport>>();
const pendingNewsRequests = new Map<string, Promise<NewsArticle[]>>();
const clientArticlesCache = new Map<string, NewsArticle[]>();
const clientWeatherCache = new Map<string, WeatherReport>();

const ARTICLES_STORAGE_PREFIX = 'newsrule_articles_v2_';
const WEATHER_STORAGE_PREFIX = 'newsrule_weather_v3_';
const WEATHER_STORAGE_TTL_MS = 15 * 60 * 1000;

function loadCachedWeather(cacheKey: string): WeatherReport | null {
  if (clientWeatherCache.has(cacheKey)) {
    return clientWeatherCache.get(cacheKey) || null;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${WEATHER_STORAGE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      ts?: number;
      data?: WeatherReport;
    };
    if (
      parsed?.data &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts < WEATHER_STORAGE_TTL_MS
    ) {
      clientWeatherCache.set(cacheKey, parsed.data);
      return parsed.data;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveCachedWeather(cacheKey: string, data: WeatherReport): void {
  clientWeatherCache.set(cacheKey, data);
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${WEATHER_STORAGE_PREFIX}${cacheKey}`,
      JSON.stringify({ ts: Date.now(), data })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadCachedArticles(key: string): NewsArticle[] | null {
  if (clientArticlesCache.has(key)) {
    return clientArticlesCache.get(key) || null;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${ARTICLES_STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NewsArticle[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      clientArticlesCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveCachedArticles(key: string, articles: NewsArticle[]): void {
  clientArticlesCache.set(key, articles);
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ARTICLES_STORAGE_PREFIX}${key}`, JSON.stringify(articles));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Port of com.newsrule.app.AIStudioClient to Web environment.
 * Dispatches 102-language UI bundles, summarized news, and weather briefs.
 */
export class AIStudioClient {
  public static async fetchUiTranslations(language: AppLanguage): Promise<Translations> {
    if (hasTranslationsLoaded(language)) {
      return getTranslations(language);
    }

    const existing = pendingUiBundles.get(language);
    if (existing) return existing;

    const langMeta = getLanguageMeta(language);
    const task = (async () => {
      try {
        const res = await fetch(
          `/api/i18n/bundle?lang=${encodeURIComponent(language)}&langName=${encodeURIComponent(
            langMeta.englishName
          )}&nativeLabel=${encodeURIComponent(langMeta.nativeLabel)}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data?.bundle) {
          return setDynamicTranslations(language, data.bundle);
        }
      } catch (err) {
        console.warn('UI bundle translation fallback:', err);
      } finally {
        pendingUiBundles.delete(language);
      }
      return getTranslations(language);
    })();

    pendingUiBundles.set(language, task);
    return task;
  }

  public static async fetchSummarizedNews(
    category: NewsCategory,
    isLegacy: boolean,
    language: AppLanguage,
    callback: {
      onSuccess: (articles: NewsArticle[]) => void;
      onFailure: (err: Error) => void;
    }
  ): Promise<void> {
    const cacheKey = `${category}_${language}`;
    const DEFAULT_IMAGE = '/src/assets/images/hero_global_energy_grid_1794487958839.jpg';
    const cached = loadCachedArticles(cacheKey);
    if (cached && cached.length > 0) {
      callback.onSuccess(
        cached.map((a) => ({
          ...a,
          imageUrl: isLegacy ? '' : a.imageUrl || DEFAULT_IMAGE,
        }))
      );
      return;
    }

    try {
      const existing = pendingNewsRequests.get(cacheKey);
      let resolvedArticles: NewsArticle[];
      if (existing) {
        resolvedArticles = await existing;
      } else {
        const task = (async (): Promise<NewsArticle[]> => {
          const langMeta = getLanguageMeta(language);
          const t = getTranslations(language);
          const response = await fetch('/api/news/summarize', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              category,
              isLegacy,
              language,
              languageName: langMeta.englishName,
              nativeLabel: langMeta.nativeLabel,
            }),
          });

          if (!response.ok) {
            throw new Error(`HTTP Error Code: ${response.status}`);
          }

          const data = await response.json();

          if (data.fallback || !Array.isArray(data.articles) || data.articles.length === 0) {
            const localizedPool = getMockArticlesForLanguage(language);
            const fallbackList =
              category === 'All'
                ? localizedPool
                : localizedPool.filter((a) => a.category === category);
            return fallbackList.length > 0 ? fallbackList : localizedPool;
          }

          const mappedArticles: NewsArticle[] = data.articles.map(
            (item: RawGeneratedArticle, idx: number) => {
              const rawSummary = item.aiSummary || item.summary;
              const summaries = Array.isArray(rawSummary)
                ? rawSummary
                : typeof rawSummary === 'string'
                ? [rawSummary]
                : [t.rulesBasedSummary];

              return {
                id: item.id || `ai-${language}-${Date.now()}-${idx}`,
                channelNumber: item.channelNumber || 100 + (idx + 1) * 11,
                title: item.title || t.channelHeadlines,
                category: item.category || (category === 'All' ? 'Breaking' : category),
                aiSummary: summaries.slice(0, 3),
                fullContent: item.fullContent || summaries.join('\n\n'),
                source: item.source || `${t.appName}`,
                timestamp: item.timestamp || t.liveBroadcast,
                readTime: item.readTime || '3 min',
                imageUrl: item.imageUrl || DEFAULT_IMAGE,
                isBreaking: typeof item.isBreaking === 'boolean' ? item.isBreaking : idx === 0,
                priorityScore: item.priorityScore ?? 90 - idx * 5,
                tags: Array.isArray(item.tags) ? item.tags : [category],
              };
            }
          );

          saveCachedArticles(cacheKey, mappedArticles);
          return mappedArticles;
        })();

        pendingNewsRequests.set(cacheKey, task);
        try {
          resolvedArticles = await task;
        } finally {
          pendingNewsRequests.delete(cacheKey);
        }
      }

      callback.onSuccess(
        resolvedArticles.map((a) => ({
          ...a,
          imageUrl: isLegacy ? '' : a.imageUrl || DEFAULT_IMAGE,
        }))
      );
    } catch (err: unknown) {
      console.warn('AIStudioClient fetch error, using localized wire cache fallback:', err);
      const localizedPool = getMockArticlesForLanguage(language);
      const fallbackList =
        category === 'All'
          ? localizedPool
          : localizedPool.filter((a) => a.category === category);
      callback.onSuccess(fallbackList.length > 0 ? fallbackList : localizedPool);
      callback.onFailure(err instanceof Error ? err : new Error(String(err)));
    }
  }

  /**
   * Search countries and cities worldwide for NewsRule Weather Assistant.
   */
  public static async searchWeatherLocations(query: string): Promise<WeatherLocation[]> {
    const q = query.trim();
    if (!q) return PRESET_WEATHER_LOCATIONS;
    try {
      const res = await fetch(`/api/weather/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data.locations)) {
        return data.locations;
      }
    } catch (err) {
      console.warn('Weather location search fallback:', err);
    }
    const lower = q.toLowerCase();
    return PRESET_WEATHER_LOCATIONS.filter(
      (loc) =>
        loc.city.toLowerCase().includes(lower) ||
        loc.country.toLowerCase().includes(lower) ||
        loc.countryCode.toLowerCase() === lower
    );
  }

  /**
   * Fetch live localized weather report for any configured city/country.
   */
  public static async fetchWeather(
    location: WeatherLocation = DEFAULT_WEATHER_LOCATION,
    lang?: AppLanguage,
    forceRefresh: boolean = false
  ): Promise<WeatherReport> {
    const activeLang = lang || getInitialAppLanguage();
    const cacheKey = `${location.id}_${activeLang}`;
    if (!forceRefresh) {
      const cached = loadCachedWeather(cacheKey);
      if (cached) return cached;
    }

    const existing = pendingWeatherRequests.get(cacheKey);
    if (existing && !forceRefresh) return existing;

    const langMeta = getLanguageMeta(activeLang);
    const bakuFallback = WEATHER_FALLBACKS[activeLang] || WEATHER_FALLBACKS.en;
    const isBaku = location.id === DEFAULT_WEATHER_LOCATION.id;

    const fallbackReport: WeatherReport = {
      location,
      temp: 18,
      apparentTemp: 17,
      humidity: 62,
      windKmh: 16,
      pressureHpa: 1016,
      condition: isBaku ? bakuFallback.condition : 'Partly Cloudy & Clear',
      summary: isBaku
        ? bakuFallback.summary
        : [
            `${location.city}, ${location.country}: Seasonal daytime weather around 18°C.`,
            'Adaptable layered clothing is recommended for outdoor transit.',
          ],
      forecast: Array.from({ length: 10 }, (_, i) => {
        const dt = new Date(Date.now() + i * 86400000);
        const dayName =
          i === 0
            ? 'TODAY'
            : i === 1
            ? 'TOMORROW'
            : dt.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
        const date = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const deltas = [0, 2, 1, -1, 0, 2, 3, 1, -1, 1];
        const precip = [10, 5, 15, 25, 20, 5, 55, 20, 30, 10];
        const codes = [2, 1, 2, 3, 2, 0, 61, 2, 3, 1];
        const conds = [
          'Partly Cloudy',
          'Mostly Clear',
          'Partly Cloudy',
          'Scattered Clouds',
          'Mild Breeze',
          'Sunny & Clear',
          'Light Showers',
          'Partly Cloudy',
          'Breezy & Cool',
          'Mostly Sunny',
        ];
        return {
          dayOffset: i,
          dayName,
          date,
          tempMax: 18 + deltas[i],
          tempMin: 13 + deltas[i],
          windKmh: 14 + (i % 4),
          precipProbPct: precip[i],
          weatherCode: codes[i],
          condition: conds[i],
        };
      }),
      isLive: false,
    };

    const task = (async (): Promise<WeatherReport> => {
      try {
        const params = new URLSearchParams({
          id: location.id,
          city: location.city,
          country: location.country,
          countryCode: location.countryCode,
          lat: String(location.lat),
          lon: String(location.lon),
          lang: activeLang,
          langName: langMeta.englishName,
          nativeLabel: langMeta.nativeLabel,
        });
        if (location.windLabel) params.set('windLabel', location.windLabel);
        if (location.regionLabel) params.set('regionLabel', location.regionLabel);

        const res = await fetch(`/api/weather?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Partial<WeatherReport>;
        const result: WeatherReport = {
          location: data.location || location,
          temp: typeof data.temp === 'number' ? data.temp : fallbackReport.temp,
          apparentTemp:
            typeof data.apparentTemp === 'number' ? data.apparentTemp : fallbackReport.apparentTemp,
          humidity: typeof data.humidity === 'number' ? data.humidity : fallbackReport.humidity,
          windKmh: typeof data.windKmh === 'number' ? data.windKmh : fallbackReport.windKmh,
          pressureHpa:
            typeof data.pressureHpa === 'number' ? data.pressureHpa : fallbackReport.pressureHpa,
          condition: data.condition || fallbackReport.condition,
          summary:
            Array.isArray(data.summary) && data.summary.length > 0
              ? data.summary
              : fallbackReport.summary,
          forecast:
            Array.isArray(data.forecast) && data.forecast.length > 0
              ? data.forecast
              : fallbackReport.forecast,
          isLive: Boolean(data.isLive),
          updatedAt: data.updatedAt,
        };
        saveCachedWeather(cacheKey, result);
        return result;
      } catch (err) {
        console.warn('Weather fetch fallback:', err);
        return fallbackReport;
      } finally {
        pendingWeatherRequests.delete(cacheKey);
      }
    })();

    pendingWeatherRequests.set(cacheKey, task);
    return task;
  }

  /**
   * Backwards-compatible wrapper for Baku Weather Assistant.
   */
  public static async fetchBakuWeather(lang?: AppLanguage): Promise<WeatherReport> {
    return AIStudioClient.fetchWeather(DEFAULT_WEATHER_LOCATION, lang);
  }

  /**
   * Search open Creative Commons & Public Domain media via MediaCommons.
   */
  public static async fetchMediaCommons(
    query: string,
    mediaType: MediaCommonsType = 'all',
    limit: number = 18
  ): Promise<{ items: MediaCommonsItem[]; source: string }> {
    try {
      const params = new URLSearchParams({
        q: query.trim() || 'Baku Caspian',
        type: mediaType,
        limit: String(limit),
      });
      const res = await fetch(`/api/mediacommons/search?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        items: Array.isArray(data.items) ? data.items : [],
        source: data.source || 'wikimedia',
      };
    } catch (err) {
      console.warn('MediaCommons search error:', err);
      return { items: [], source: 'fallback' };
    }
  }

  /**
   * Scout live public HLS & broadcast channels via StreamScout TV.
   */
  public static async fetchStreamScoutChannels(options: {
    category?: StreamScoutCategory;
    query?: string;
    country?: string;
    limit?: number;
  }): Promise<{ channels: StreamScoutChannel[]; totalCatalogCount: number }> {
    try {
      const params = new URLSearchParams();
      if (options.category) params.set('category', options.category);
      if (options.query) params.set('q', options.query);
      if (options.country) params.set('country', options.country);
      if (options.limit) params.set('limit', String(options.limit));

      const res = await fetch(`/api/streamscout/channels?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        channels: Array.isArray(data.channels) ? data.channels : [],
        totalCatalogCount: typeof data.totalCatalogCount === 'number' ? data.totalCatalogCount : 0,
      };
    } catch (err) {
      console.warn('StreamScout directory error:', err);
      return { channels: [], totalCatalogCount: 0 };
    }
  }

  /**
   * Run a live StreamScout reachability & HLS manifest signal probe.
   */
  public static async probeStreamSignal(url: string): Promise<StreamProbeResult | null> {
    try {
      const res = await fetch(`/api/streamscout/probe?url=${encodeURIComponent(url.trim())}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.probe || null;
    } catch {
      return null;
    }
  }
}
