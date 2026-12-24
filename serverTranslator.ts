import { GoogleGenAI } from '@google/genai';
import { TRANSLATIONS, Translations } from './src/services/i18n';
import { MOCK_NEWS_ARTICLES_EN } from './src/data/mockNews';
import { NewsArticle, WeatherForecastDay, WeatherLocation, WeatherReport } from './src/types/news';
import {
  DEFAULT_WEATHER_LOCATION,
  PRESET_WEATHER_LOCATIONS,
} from './src/services/weatherLocations';

let cachedAiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

const GEMINI_TEXT_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
const modelCooldownUntil = new Map<string, number>();

const MYMEMORY_LANG_MAP: Record<string, string> = {
  zh: 'zh-CN',
  'zh-tw': 'zh-TW',
  'zh-TW': 'zh-TW',
  jv: 'jv-ID',
  tl: 'fil',
  no: 'nb-NO',
  he: 'he-IL',
  hy: 'hy-AM',
};

const MINT_LANG_MAP: Record<string, string> = {
  // zh-TW uses Traditional Chinese via MyMemory directly
};

const NATIVE_PACK_LANGS = new Set(['en', 'az', 'ru', 'tr', 'es', 'fr', 'de', 'ar', 'zh']);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function protectHotkeys(text: string): { clean: string; suffix: string; prefix: string } {
  let clean = text;
  let prefix = '';
  let suffix = '';

  const prefixMatch = clean.match(/^(\[[^\]]+\]|#[0-9a-fA-F]{6})\s+/);
  if (prefixMatch) {
    prefix = prefixMatch[1] + ' ';
    clean = clean.slice(prefixMatch[0].length);
  }

  const suffixMatch = clean.match(/\s+(\[[A-Za-z0-9/]+\])$/);
  if (suffixMatch) {
    suffix = ' ' + suffixMatch[1];
    clean = clean.slice(0, -suffixMatch[0].length);
  }

  return { clean, prefix, suffix };
}

async function translateBatchViaMinT(texts: string[], targetLang: string): Promise<string[] | null> {
  if (targetLang === 'zh-TW') return null;
  const mintTarget = MINT_LANG_MAP[targetLang] || targetLang;

  try {
    const htmlBlocks = texts
      .map((t, idx) => `<p id="nr_${idx}">${escapeHtml(t)}</p>`)
      .join('');
    const payload = `<div>${htmlBlocks}</div>`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch('https://translate.wmcloud.org/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'NewsRuleTV/1.0 (TV Broadcast Localization)',
      },
      body: JSON.stringify({
        source_language: 'en',
        target_language: mintTarget,
        format: 'html',
        content: payload,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = (await res.json()) as { translation?: string };
    if (!data.translation) return null;

    const extractedById = new Map<number, string>();
    const idRegex = /<p\b[^>]*id=["']?nr_(\d+)["']?[^>]*>([\s\S]*?)<\/p>/gi;
    let match: RegExpExecArray | null;
    while ((match = idRegex.exec(data.translation)) !== null) {
      const idx = parseInt(match[1], 10);
      const inner = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, '').trim());
      if (inner) extractedById.set(idx, inner);
    }

    if (extractedById.size === texts.length) {
      return texts.map((orig, i) => extractedById.get(i) || orig);
    }

    // Fallback positional <p> matching if model stripped id attribute
    const ordered: string[] = [];
    const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    while ((match = pRegex.exec(data.translation)) !== null) {
      ordered.push(decodeHtmlEntities(match[1].replace(/<[^>]+>/g, '').trim()));
    }
    if (ordered.length === texts.length) {
      return ordered.map((t, i) => t || texts[i]);
    }

    if (extractedById.size > 0) {
      return texts.map((orig, i) => extractedById.get(i) || orig);
    }

    return null;
  } catch {
    return null;
  }
}

async function translateSingleViaMyMemory(text: string, targetLang: string): Promise<string> {
  if (!text.trim() || text.length > 450) return text;
  const mmTarget = MYMEMORY_LANG_MAP[targetLang] || MYMEMORY_LANG_MAP[targetLang.toLowerCase()] || targetLang;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text
    )}&langpair=${encodeURIComponent(`en|${mmTarget}`)}&de=broadcast@newsrule.tv`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return text;
    const json = (await res.json()) as {
      responseStatus?: number;
      responseData?: { translatedText?: string };
      matches?: Array<{ translation?: string }>;
    };
    if (json.responseStatus === 200) {
      const candidate = json.responseData?.translatedText || json.matches?.[0]?.translation;
      if (candidate && !candidate.includes('MYMEMORY WARNING') && !candidate.includes('INVALID TARGET')) {
        return decodeHtmlEntities(candidate.trim());
      }
    }
  } catch {
    // Fallback to source text
  }
  return text;
}

async function translateViaMyMemory(texts: string[], targetLang: string): Promise<string[]> {
  // Fast delimiter-packed grouping for short strings (<= 380 chars total per batch)
  const isShortOnly = texts.every((t) => t.length <= 120);
  if (isShortOnly && texts.length > 1) {
    const groups: Array<{ start: number; items: string[] }> = [];
    let current: string[] = [];
    let startIdx = 0;
    let runningLen = 0;

    texts.forEach((t, idx) => {
      const addLen = t.length + 5;
      if (current.length >= 6 || (runningLen + addLen > 360 && current.length > 0)) {
        groups.push({ start: startIdx, items: current });
        current = [t];
        startIdx = idx;
        runningLen = t.length;
      } else {
        current.push(t);
        runningLen += addLen;
      }
    });
    if (current.length > 0) {
      groups.push({ start: startIdx, items: current });
    }

    const packedResults = [...texts];
    await Promise.all(
      groups.map(async (g) => {
        if (g.items.length === 1) {
          packedResults[g.start] = await translateSingleViaMyMemory(g.items[0], targetLang);
          return;
        }
        const joined = g.items.join(' || ');
        const res = await translateSingleViaMyMemory(joined, targetLang);
        const parts = res.split(/\s*\|\|\s*/);
        if (parts.length === g.items.length) {
          parts.forEach((p, idx) => {
            packedResults[g.start + idx] = p.trim() || g.items[idx];
          });
        } else {
          // Positional mismatch fallback to individual calls for this group
          const singles = await Promise.all(
            g.items.map((item) => translateSingleViaMyMemory(item, targetLang))
          );
          singles.forEach((p, idx) => {
            packedResults[g.start + idx] = p || g.items[idx];
          });
        }
      })
    );
    return packedResults;
  }

  const results = new Array<string>(texts.length);
  const CONCURRENCY = 6;

  for (let i = 0; i < texts.length; i += CONCURRENCY) {
    const slice = texts.slice(i, i + CONCURRENCY);
    const translated = await Promise.all(
      slice.map((item) => {
        if (item.length <= 420) {
          return translateSingleViaMyMemory(item, targetLang);
        }
        // Split long multi-sentence paragraphs cleanly below MyMemory 500-byte limit
        const sentences = item.match(/[^.!?]+[.!?]*\s*/g) || [item];
        const chunks: string[] = [];
        let buf = '';
        for (const s of sentences) {
          if ((buf + s).length > 380 && buf) {
            chunks.push(buf.trim());
            buf = s;
          } else {
            buf += s;
          }
        }
        if (buf.trim()) chunks.push(buf.trim());
        return Promise.all(chunks.map((c) => translateSingleViaMyMemory(c, targetLang))).then((parts) =>
          parts.join(' ')
        );
      })
    );
    translated.forEach((val, offset) => {
      results[i + offset] = val;
    });
  }
  return results;
}

export async function translateStrings(
  texts: string[],
  targetLang: string,
  preserveHotkeys = false
): Promise<string[]> {
  if (!targetLang || targetLang === 'en' || texts.length === 0) return texts;

  const processed = preserveHotkeys
    ? texts.map(protectHotkeys)
    : texts.map((clean) => ({ clean, prefix: '', suffix: '' }));
  const cleanInputs = processed.map((p) => p.clean);

  // Split into optimal chunks (~14 strings / ~3KB max per MinT call, concurrency 6)
  const CHUNK_SIZE = 14;
  const chunks: Array<{ start: number; items: string[] }> = [];
  for (let i = 0; i < cleanInputs.length; i += CHUNK_SIZE) {
    chunks.push({ start: i, items: cleanInputs.slice(i, i + CHUNK_SIZE) });
  }

  const output = [...cleanInputs];
  const CONCURRENCY = 6;

  for (let c = 0; c < chunks.length; c += CONCURRENCY) {
    const wave = chunks.slice(c, c + CONCURRENCY);
    await Promise.all(
      wave.map(async (chunk) => {
        let translatedChunk = await translateBatchViaMinT(chunk.items, targetLang);
        if (!translatedChunk) {
          translatedChunk = await translateViaMyMemory(chunk.items, targetLang);
        }
        translatedChunk.forEach((val, idx) => {
          output[chunk.start + idx] = val || chunk.items[idx];
        });
      })
    );
  }

  return processed.map((meta, i) => `${meta.prefix}${output[i]}${meta.suffix}`);
}

function parseErrorInfo(err: unknown): {
  isQuota: boolean;
  isAuthOrBadModel: boolean;
  retryAfterMs: number;
} {
  const msg = err instanceof Error ? err.message : String(err || '');
  const isQuota =
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota');
  const isAuthOrBadModel =
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND');

  let retryAfterMs = 15 * 60 * 1000;
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryMatch) {
    const parsedSec = parseInt(retryMatch[1], 10);
    if (!Number.isNaN(parsedSec) && parsedSec > 0) {
      retryAfterMs = Math.min(Math.max(parsedSec * 1000, 60 * 1000), 60 * 60 * 1000);
    }
  }
  return { isQuota, isAuthOrBadModel, retryAfterMs };
}

export async function generateWithGeminiJson<T>(
  systemInstruction: string,
  prompt: string
): Promise<T | null> {
  const ai = getAiClient();
  if (!ai) return null;

  const now = Date.now();

  for (const model of GEMINI_TEXT_MODELS) {
    const cooldownEnds = modelCooldownUntil.get(model) || 0;
    if (now < cooldownEnds) {
      continue;
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
          },
        });
        const rawText = response.text || '';
        const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        if (!cleanJson) break;
        return JSON.parse(cleanJson) as T;
      } catch (err) {
        const { isQuota, isAuthOrBadModel, retryAfterMs } = parseErrorInfo(err);
        if (isQuota || isAuthOrBadModel) {
          modelCooldownUntil.set(model, Date.now() + retryAfterMs);
          console.info(
            `Gemini ${model} paused for ${Math.round(retryAfterMs / 60000)}m (${
              isQuota ? 'quota limit reached' : 'model/key unavailable'
            }); using fallback.`
          );
          break;
        }
        // Single short retry for transient network / 5xx errors
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        console.info(`Gemini ${model} transient failure; switching to fallback.`);
      }
    }
  }
  return null;
}

// =========================================================================
// Server-side Caches & In-Flight Deduplication
// =========================================================================
const CACHE_TTL_MS = 60 * 60 * 1000;
const i18nCache = new Map<string, Translations>();
const i18nInFlight = new Map<string, Promise<Translations>>();

const newsCache = new Map<string, { ts: number; articles: NewsArticle[] }>();
const newsInFlight = new Map<string, Promise<NewsArticle[]>>();

const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
const weatherCache = new Map<string, { ts: number; data: WeatherReport }>();
const weatherInFlight = new Map<string, Promise<WeatherReport>>();

const CONTEXTUAL_PHRASE_OVERRIDES: Record<string, string> = {
  'categories.all': 'All News',
  'categories.breaking': 'Breaking News',
  'headerWhiteTheme': 'Light Mode',
  'headerSaver': 'Screensaver',
  'saverHint': 'Screensaver',
};

function extractTranslatableEntries(en: Translations): Array<{ path: string; value: string }> {
  const entries: Array<{ path: string; value: string }> = [];
  const skipTopKeys = new Set(['appName', 'langDescriptions', 'teletextDisclaimer']);

  for (const [k, v] of Object.entries(en)) {
    if (skipTopKeys.has(k)) continue;
    if (typeof v === 'string') {
      entries.push({ path: k, value: CONTEXTUAL_PHRASE_OVERRIDES[k] || v });
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [subK, subV] of Object.entries(v as Record<string, unknown>)) {
        if (typeof subV === 'string') {
          const fullPath = `${k}.${subK}`;
          entries.push({
            path: fullPath,
            value: CONTEXTUAL_PHRASE_OVERRIDES[fullPath] || subV,
          });
        }
      }
    }
  }
  return entries;
}

export async function getLocalizedUiBundle(
  lang: string,
  langName?: string,
  nativeLabel?: string
): Promise<Translations> {
  if (NATIVE_PACK_LANGS.has(lang) && TRANSLATIONS[lang]) {
    return TRANSLATIONS[lang];
  }
  const cached = i18nCache.get(lang);
  if (cached) return cached;

  const existing = i18nInFlight.get(lang);
  if (existing) return existing;

  const task = (async (): Promise<Translations> => {
    const en = TRANSLATIONS.en;
    const entries = extractTranslatableEntries(en);

    // 1. Try Gemini 4 Hydrogen first if API key is present
    if (process.env.GEMINI_API_KEY) {
      const flatInput: Record<string, string> = {};
      entries.forEach((e) => {
        flatInput[e.path] = e.value;
      });
      const aiTranslated = await generateWithGeminiJson<Record<string, string>>(
        `You are a professional broadcast localization engineer. Translate every UI string value in the provided JSON object accurately into ${
          langName || lang
        }${nativeLabel ? ` (${nativeLabel})` : ''} [ISO: ${lang}]. Keep bracket keyboard hints like [P], [R], [L], [T], [Esc], [OK], [▲/▼/◄/►] unchanged. Preserve keys exactly. Return only a valid JSON object.`,
        JSON.stringify(flatInput)
      );
      if (aiTranslated && typeof aiTranslated === 'object' && aiTranslated['categories.all']) {
        const bundle = applyFlatEntries(en, entries, (path, fallback) =>
          typeof aiTranslated[path] === 'string' && aiTranslated[path].trim()
            ? aiTranslated[path].trim()
            : fallback
        );
        i18nCache.set(lang, bundle);
        return bundle;
      }
    }

    // 2. Neural MT (MinT / MyMemory) batch translation for ALL 102 languages
    const sourceValues = entries.map((e) => e.value);
    const translatedValues = await translateStrings(sourceValues, lang, true);
    const valueMap = new Map<string, string>();
    entries.forEach((e, idx) => {
      valueMap.set(e.path, translatedValues[idx] || e.value);
    });

    const bundle = applyFlatEntries(en, entries, (path, fallback) => valueMap.get(path) || fallback);
    i18nCache.set(lang, bundle);
    return bundle;
  })();

  i18nInFlight.set(lang, task);
  try {
    return await task;
  } finally {
    i18nInFlight.delete(lang);
  }
}

function applyFlatEntries(
  en: Translations,
  entries: Array<{ path: string; value: string }>,
  picker: (path: string, fallback: string) => string
): Translations {
  const clone: Translations = {
    ...en,
    categories: { ...en.categories },
    navHints: { ...en.navHints },
    tickerItems: { ...en.tickerItems },
    langDescriptions: { ...en.langDescriptions },
  };

  for (const { path, value } of entries) {
    const val = picker(path, value);
    if (path.startsWith('categories.')) {
      const sub = path.slice('categories.'.length) as keyof Translations['categories'];
      clone.categories[sub] = val;
    } else if (path.startsWith('navHints.')) {
      const sub = path.slice('navHints.'.length) as keyof Translations['navHints'];
      clone.navHints[sub] = val;
    } else if (path.startsWith('tickerItems.')) {
      const sub = path.slice('tickerItems.'.length) as keyof Translations['tickerItems'];
      clone.tickerItems[sub] = val;
    } else {
      (clone as unknown as Record<string, unknown>)[path] = val;
    }
  }
  return clone;
}

export async function getLocalizedNewsArticles(options: {
  category: string;
  isLegacy: boolean;
  language: string;
  languageName?: string;
  nativeLabel?: string;
}): Promise<{ articles: NewsArticle[]; sourceType: 'gemini' | 'neural_mt' | 'native' }> {
  const { category, isLegacy, language, languageName, nativeLabel } = options;
  const cacheKey = `${category}_${language}`;
  const cached = newsCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return {
      articles: cached.articles.map((a) => ({ ...a, imageUrl: isLegacy ? '' : a.imageUrl })),
      sourceType: 'neural_mt',
    };
  }

  const existing = newsInFlight.get(cacheKey);
  if (existing) {
    const res = await existing;
    return {
      articles: res.map((a) => ({ ...a, imageUrl: isLegacy ? '' : a.imageUrl })),
      sourceType: 'neural_mt',
    };
  }

  const task = (async (): Promise<NewsArticle[]> => {
    // 1. Try Gemini 4 Hydrogen if configured
    if (process.env.GEMINI_API_KEY) {
      const langDesc = languageName
        ? `${languageName}${nativeLabel ? ` (${nativeLabel})` : ''} [ISO: ${language}]`
        : language;
      const systemInstruction =
        `You are NewsRule, a strict text aggregator designed for TV broadcast displays. ` +
        `CRITICAL: Respond STRICTLY in ${langDesc}. All titles, summary bullet points, sources, readTimes, and fullContent MUST be in natural, professional ${langDesc} journalism. ` +
        `Return a JSON array of 5 recent news stories for the category: ${category}. ` +
        `Each item must have: 'title' (string), 'summary' (array of 3 punchy, factual bullet points), 'source' (string), 'readTime' (string), 'fullContent' (string, 2 paragraphs).`;

      const aiArticles = await generateWithGeminiJson<
        Array<{
          title?: string;
          summary?: string[];
          source?: string;
          readTime?: string;
          fullContent?: string;
        }>
      >(systemInstruction, `Generate breaking news summaries for category: ${category} in language: ${language}`);

      if (Array.isArray(aiArticles) && aiArticles.length > 0) {
        const defaultImgs = [
          '/src/assets/images/hero_global_energy_grid_1794487958839.jpg',
          '/src/assets/images/tech_silicon_photonics_1794487958876.jpg',
          '/src/assets/images/markets_stock_trading_1794487961178.jpg',
          '/src/assets/images/science_deep_ocean_1794487960917.jpg',
          '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg',
        ];
        const normalized: NewsArticle[] = aiArticles.map((item, idx) => ({
          id: `ai-${language}-${idx}-${Date.now()}`,
          channelNumber: 100 + (idx + 1) * 11,
          title: item.title || MOCK_NEWS_ARTICLES_EN[idx % MOCK_NEWS_ARTICLES_EN.length].title,
          category: (category === 'All' ? 'Breaking' : category) as NewsArticle['category'],
          aiSummary: Array.isArray(item.summary) ? item.summary.slice(0, 3) : [],
          fullContent: item.fullContent || (Array.isArray(item.summary) ? item.summary.join('\n\n') : ''),
          source: item.source || 'NewsRule Wire',
          timestamp: 'LIVE',
          readTime: item.readTime || '3 min',
          imageUrl: defaultImgs[idx % defaultImgs.length],
          isBreaking: idx === 0,
          priorityScore: 95 - idx * 4,
          tags: [category],
        }));
        newsCache.set(cacheKey, { ts: Date.now(), articles: normalized });
        return normalized;
      }
    }

    // 2. If one of the 9 languages with pre-authored native journalism and no API key, return [] so client loads native rich mocks instantly
    if (NATIVE_PACK_LANGS.has(language)) {
      return [];
    }

    // 3. Neural MT translation of the curated English broadcast wire into ANY of the other 93 languages
    const pool =
      category === 'All'
        ? MOCK_NEWS_ARTICLES_EN
        : MOCK_NEWS_ARTICLES_EN.filter((a) => a.category === category);
    const sourceArticles = pool.length > 0 ? pool : MOCK_NEWS_ARTICLES_EN;

    // Flatten translatable fields in order: title, source, timestamp, readTime, 3 bullets, paragraphs
    const flatTexts: string[] = [];
    const shapes = sourceArticles.map((article) => {
      const paragraphs = article.fullContent.split('\n\n').filter(Boolean);
      const start = flatTexts.length;
      flatTexts.push(article.title, article.source, article.timestamp, article.readTime);
      const bulletsStart = flatTexts.length;
      flatTexts.push(...article.aiSummary);
      const paraStart = flatTexts.length;
      flatTexts.push(...paragraphs);
      return {
        start,
        bulletsStart,
        bulletsCount: article.aiSummary.length,
        paraStart,
        paraCount: paragraphs.length,
      };
    });

    const translated = await translateStrings(flatTexts, language, false);

    const localizedArticles: NewsArticle[] = sourceArticles.map((orig, idx) => {
      const s = shapes[idx];
      return {
        ...orig,
        id: `${orig.id}-${language}`,
        title: translated[s.start] || orig.title,
        source: translated[s.start + 1] || orig.source,
        timestamp: translated[s.start + 2] || orig.timestamp,
        readTime: translated[s.start + 3] || orig.readTime,
        aiSummary: translated.slice(s.bulletsStart, s.bulletsStart + s.bulletsCount),
        fullContent: translated.slice(s.paraStart, s.paraStart + s.paraCount).join('\n\n'),
      };
    });

    newsCache.set(cacheKey, { ts: Date.now(), articles: localizedArticles });
    return localizedArticles;
  })();

  newsInFlight.set(cacheKey, task);
  try {
    const result = await task;
    return {
      articles: result.map((a) => ({ ...a, imageUrl: isLegacy ? '' : a.imageUrl })),
      sourceType: result.length === 0 ? 'native' : 'neural_mt',
    };
  } finally {
    newsInFlight.delete(cacheKey);
  }
}

function describeWmoCode(code: number): { condition: string; advice: string } {
  if (code === 0) {
    return {
      condition: 'Clear Skies & Bright Sun',
      advice: 'Clear visibility across the metro corridor; sunglasses or light breathable layers are ideal.',
    };
  }
  if (code >= 1 && code <= 3) {
    return {
      condition: code === 1 ? 'Mainly Clear & Mild' : 'Partly Cloudy & Breezy',
      advice: 'A light overshirt or thin windbreaker is recommended for evening outdoor transit.',
    };
  }
  if (code === 45 || code === 48) {
    return {
      condition: 'Coastal & Valley Mist',
      advice: 'Reduced surface visibility expected; allow extra commute time and wear a light jacket.',
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      condition: code >= 63 || code >= 81 ? 'Steady Rain & Showers' : 'Scattered Light Rain',
      advice: 'Carry a compact umbrella and wear a water-resistant shell or trench coat today.',
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      condition: 'Snowfall & Freezing Air',
      advice: 'Insulated winter coat, gloves, and traction footwear are strongly advised.',
    };
  }
  if (code >= 95) {
    return {
      condition: 'Thunderstorms & Gusty Front',
      advice: 'Stay indoors during peak squalls and wear waterproof outerwear if commuting.',
    };
  }
  return {
    condition: 'Variable Atmospheric Conditions',
    advice: 'Dress in adaptable layers suited to changing daytime and evening conditions.',
  };
}

function getWeekdayShort(dateIso: string, offset: number): string {
  if (offset === 0) return 'TODAY';
  if (offset === 1) return 'TOMORROW';
  try {
    const dt = new Date(`${dateIso}T12:00:00Z`);
    return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase();
  } catch {
    return `DAY +${offset}`;
  }
}

export async function searchWeatherLocations(query: string): Promise<WeatherLocation[]> {
  const q = query.trim();
  if (!q) return PRESET_WEATHER_LOCATIONS;

  const lower = q.toLowerCase();
  const presetMatches = PRESET_WEATHER_LOCATIONS.filter(
    (loc) =>
      loc.city.toLowerCase().includes(lower) ||
      loc.country.toLowerCase().includes(lower) ||
      loc.countryCode.toLowerCase() === lower
  );

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      q
    )}&count=8&language=en&format=json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'NewsRuleTV/2.0 (Weather Search)' },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        results?: Array<{
          id?: number;
          name?: string;
          country?: string;
          country_code?: string;
          latitude?: number;
          longitude?: number;
          admin1?: string;
        }>;
      };
      if (Array.isArray(json.results) && json.results.length > 0) {
        const mapped: WeatherLocation[] = json.results
          .filter(
            (r) =>
              typeof r.name === 'string' &&
              typeof r.latitude === 'number' &&
              typeof r.longitude === 'number'
          )
          .map((r) => ({
            id: `om-${r.id || `${r.name}-${r.country_code || 'XX'}`}`.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
            city: r.name as string,
            country: r.country || r.country_code || 'International',
            countryCode: (r.country_code || 'XX').toUpperCase(),
            lat: r.latitude as number,
            lon: r.longitude as number,
            windLabel: 'Surface Wind',
            regionLabel: r.admin1 || r.country || 'Global Station',
          }));

        // Merge deduplicated preset hits first if exact city/country match
        const seen = new Set<string>();
        const combined: WeatherLocation[] = [];
        for (const item of [...presetMatches, ...mapped]) {
          const key = `${item.city.toLowerCase()}|${item.country.toLowerCase()}`;
          if (!seen.has(key)) {
            seen.add(key);
            combined.push(item);
          }
        }
        return combined.slice(0, 10);
      }
    }
  } catch {
    // Fall back to curated preset matches when offline
  }

  return presetMatches;
}

function formatShortDateLabel(dateIso: string | undefined, offset: number): string {
  try {
    const dt = dateIso
      ? new Date(`${dateIso}T12:00:00Z`)
      : new Date(Date.now() + offset * 86400000);
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return `Day ${offset + 1}`;
  }
}

function buildFallback10DayForecast(
  baseTemp: number,
  baseWind: number,
  baseCondition: string
): WeatherForecastDay[] {
  const offsets = [0, 2, 1, -1, 0, 2, 3, 1, -1, 1];
  const conditions = [
    baseCondition,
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
  const precip = [10, 5, 15, 25, 20, 5, 55, 20, 30, 10];
  const codes = [2, 1, 2, 3, 2, 0, 61, 2, 3, 1];

  return offsets.map((delta, i) => {
    const iso = new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
    return {
      dayOffset: i,
      dayName: getWeekdayShort(iso, i),
      date: formatShortDateLabel(iso, i),
      tempMax: baseTemp + delta,
      tempMin: baseTemp + delta - 5,
      windKmh: Math.max(6, baseWind + (i % 3 === 0 ? 2 : -2)),
      precipProbPct: precip[i],
      weatherCode: codes[i],
      condition: conditions[i],
    };
  });
}

async function fetchLiveOpenMeteoWeather(loc: WeatherLocation): Promise<WeatherReport | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      String(loc.lat)
    )}&longitude=${encodeURIComponent(
      String(loc.lon)
    )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,surface_pressure&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_probability_max&timezone=auto&forecast_days=10`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'NewsRuleTV/2.0 (Global Weather)' },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        apparent_temperature?: number;
        weather_code?: number;
        wind_speed_10m?: number;
        surface_pressure?: number;
      };
      daily?: {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        wind_speed_10m_max?: number[];
        precipitation_probability_max?: number[];
      };
    };

    if (!json.current || typeof json.current.temperature_2m !== 'number') {
      return null;
    }

    const temp = Math.round(json.current.temperature_2m);
    const apparentTemp =
      typeof json.current.apparent_temperature === 'number'
        ? Math.round(json.current.apparent_temperature)
        : temp;
    const humidity = Math.round(json.current.relative_humidity_2m ?? 60);
    const windKmh = Math.round(json.current.wind_speed_10m ?? 14);
    const pressureHpa = Math.round(json.current.surface_pressure ?? 1015);
    const wmoCode = typeof json.current.weather_code === 'number' ? json.current.weather_code : 2;
    const { condition, advice } = describeWmoCode(wmoCode);

    const windName = loc.windLabel || 'Surface Wind';
    const forecast: WeatherForecastDay[] = [];
    const times = json.daily?.time || [];
    for (let i = 0; i < Math.min(10, times.length); i++) {
      const fCode = json.daily?.weather_code?.[i] ?? wmoCode;
      const rawPrecip = json.daily?.precipitation_probability_max?.[i];
      forecast.push({
        dayOffset: i,
        dayName: getWeekdayShort(times[i], i),
        date: formatShortDateLabel(times[i], i),
        tempMax: Math.round(json.daily?.temperature_2m_max?.[i] ?? temp),
        tempMin: Math.round(json.daily?.temperature_2m_min?.[i] ?? temp - 4),
        windKmh: Math.round(json.daily?.wind_speed_10m_max?.[i] ?? windKmh),
        precipProbPct:
          typeof rawPrecip === 'number' ? Math.max(0, Math.min(100, Math.round(rawPrecip))) : undefined,
        weatherCode: fCode,
        condition: describeWmoCode(fCode).condition,
      });
    }

    if (forecast.length === 0) {
      forecast.push(...buildFallback10DayForecast(temp, windKmh, condition));
    }

    const highToday = forecast[0]?.tempMax ?? temp;
    const lowToday = forecast[0]?.tempMin ?? temp - 4;

    return {
      location: loc,
      temp,
      apparentTemp,
      humidity,
      windKmh,
      pressureHpa,
      condition,
      summary: [
        `${loc.city}, ${loc.country}: Currently ${temp}°C (feels like ${apparentTemp}°C) with ${windName.toLowerCase()} winds at ${windKmh} km/h and range ${lowToday}°C–${highToday}°C.`,
        advice,
      ],
      forecast,
      isLive: true,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function getLocalizedWeatherForLocation(options: {
  location?: Partial<WeatherLocation>;
  lang: string;
  langName?: string;
  nativeLabel?: string;
}): Promise<WeatherReport> {
  const requestedLoc = options.location || {};
  const presetMatch = PRESET_WEATHER_LOCATIONS.find(
    (p) =>
      (requestedLoc.id && p.id === requestedLoc.id) ||
      (requestedLoc.city &&
        requestedLoc.country &&
        p.city.toLowerCase() === requestedLoc.city.toLowerCase() &&
        p.country.toLowerCase() === requestedLoc.country.toLowerCase())
  );

  const resolvedLocation: WeatherLocation = presetMatch
    ? presetMatch
    : requestedLoc.city &&
      typeof requestedLoc.lat === 'number' &&
      typeof requestedLoc.lon === 'number' &&
      Number.isFinite(requestedLoc.lat) &&
      Number.isFinite(requestedLoc.lon)
    ? {
        id: requestedLoc.id || `custom-${requestedLoc.city.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        city: requestedLoc.city,
        country: requestedLoc.country || 'International',
        countryCode: (requestedLoc.countryCode || 'XX').toUpperCase(),
        lat: requestedLoc.lat,
        lon: requestedLoc.lon,
        windLabel: requestedLoc.windLabel || 'Surface Wind',
        regionLabel: requestedLoc.regionLabel || requestedLoc.country || 'Global Station',
      }
    : DEFAULT_WEATHER_LOCATION;

  const lang = options.lang || 'en';
  const cacheKey = `${resolvedLocation.id}_${lang}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS) {
    return cached.data;
  }

  const existing = weatherInFlight.get(cacheKey);
  if (existing) return existing;

  const task = (async (): Promise<WeatherReport> => {
    const liveReport = await fetchLiveOpenMeteoWeather(resolvedLocation);

    const baseEn: WeatherReport = liveReport || {
      location: resolvedLocation,
      temp: 18,
      apparentTemp: 17,
      humidity: 62,
      windKmh: 16,
      pressureHpa: 1016,
      condition:
        resolvedLocation.id === 'az-baku'
          ? 'Caspian Breeze & Partly Cloudy'
          : 'Partly Cloudy & Clear Visibility',
      summary: [
        `${resolvedLocation.city}, ${resolvedLocation.country}: Moderate ${(
          resolvedLocation.windLabel || 'surface'
        ).toLowerCase()} breeze near 16 km/h with seasonal daytime temperatures.`,
        'Adaptable layered clothing is recommended for evening outdoor transit.',
      ],
      forecast: buildFallback10DayForecast(18, 16, 'Partly Cloudy'),
      isLive: false,
      updatedAt: new Date().toISOString(),
    };

    if (lang === 'en') {
      weatherCache.set(cacheKey, { ts: Date.now(), data: baseEn });
      return baseEn;
    }

    // Check Gemini when live/custom, or MinT / MyMemory neural translation for all 102 languages
    if (process.env.GEMINI_API_KEY) {
      const langDesc = options.langName
        ? `${options.langName}${options.nativeLabel ? ` (${options.nativeLabel})` : ''} [ISO: ${lang}]`
        : lang;
      const aiTranslated = await generateWithGeminiJson<{
        condition?: string;
        summary?: string[];
      }>(
        `You are NewsRule Weather Assistant. CRITICAL: Respond STRICTLY in ${langDesc}. Translate and adapt the provided live weather telemetry for ${resolvedLocation.city}, ${resolvedLocation.country} (${baseEn.temp}°C, wind ${baseEn.windKmh} km/h, humidity ${baseEn.humidity}%). Return JSON with 'condition' (short sky summary in ${langDesc}) and 'summary' (2 concise sentences with today's conditions & clothing advice in ${langDesc}).`,
        JSON.stringify({ condition: baseEn.condition, summary: baseEn.summary })
      );
      if (aiTranslated?.condition && Array.isArray(aiTranslated.summary) && aiTranslated.summary.length > 0) {
        const result: WeatherReport = {
          ...baseEn,
          condition: aiTranslated.condition,
          summary: aiTranslated.summary.slice(0, 2),
        };
        weatherCache.set(cacheKey, { ts: Date.now(), data: result });
        return result;
      }
    }

    const translatedTexts = await translateStrings(
      [baseEn.condition, baseEn.summary[0], baseEn.summary[1]],
      lang,
      false
    );
    const localized: WeatherReport = {
      ...baseEn,
      condition: translatedTexts[0] || baseEn.condition,
      summary: [
        translatedTexts[1] || baseEn.summary[0],
        translatedTexts[2] || baseEn.summary[1],
      ],
    };
    weatherCache.set(cacheKey, { ts: Date.now(), data: localized });
    return localized;
  })();

  weatherInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    weatherInFlight.delete(cacheKey);
  }
}

export async function getLocalizedBakuWeather(
  lang: string,
  langName?: string,
  nativeLabel?: string
): Promise<WeatherReport> {
  return getLocalizedWeatherForLocation({
    location: DEFAULT_WEATHER_LOCATION,
    lang,
    langName,
    nativeLabel,
  });
}
