import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  getLocalizedBakuWeather,
  getLocalizedNewsArticles,
  getLocalizedUiBundle,
  getLocalizedWeatherForLocation,
  searchWeatherLocations,
} from './serverTranslator';
import {
  MediaCommonsType,
  StreamScoutCategory,
  probeStreamSignal,
  rewriteHlsManifest,
  scoutLiveStreams,
  searchMediaCommons,
  validateSafePublicUrl,
} from './serverMediaCommons';
import {
  APP_RELEASES,
  CURRENT_APP_VERSION,
  CURRENT_BUILD_CHANNEL,
  CURRENT_BUILD_DATE,
} from './src/services/deviceEnvironment';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json());

/**
 * App Version, Current Update & Release Notes endpoint
 */
app.get('/api/app/version', (_req, res) => {
  return res.json({
    currentVersion: CURRENT_APP_VERSION,
    latestVersion: CURRENT_APP_VERSION,
    buildDate: CURRENT_BUILD_DATE,
    buildChannel: CURRENT_BUILD_CHANNEL,
    updateAvailable: false,
    releases: APP_RELEASES,
    serverUptimeSec: Math.round(process.uptime()),
  });
});

/**
 * 102-Language UI Translation Bundle endpoint:
 * Returns localized labels, navigation strings, category titles, and ticker headlines
 * across all 102 supported languages via Gemini / Neural MT + in-memory cache.
 */
app.get('/api/i18n/bundle', async (req, res) => {
  try {
    const lang = ((req.query.lang as string) || 'en').trim();
    const langName = (req.query.langName as string) || '';
    const nativeLabel = (req.query.nativeLabel as string) || '';

    const bundle = await getLocalizedUiBundle(lang, langName, nativeLabel);
    return res.json({
      success: true,
      language: lang,
      bundle,
    });
  } catch (error: unknown) {
    console.error('Error fetching UI translation bundle:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Translation bundle error',
    });
  }
});

/**
 * Server-side AIStudioClient endpoint:
 * Mirrors com.newsrule.app.AIStudioClient.fetchSummarizedNews
 * Adapts payload to hardware profile and returns localized articles across all 102 languages.
 */
app.post('/api/news/summarize', async (req, res) => {
  try {
    const {
      category = 'World',
      isLegacy = false,
      language = 'en',
      languageName,
      nativeLabel,
    } = req.body;

    const { articles, sourceType } = await getLocalizedNewsArticles({
      category,
      isLegacy,
      language,
      languageName,
      nativeLabel,
    });

    return res.json({
      success: true,
      category,
      language,
      isLegacy,
      sourceType,
      fallback: sourceType === 'native' && articles.length === 0,
      articles,
    });
  } catch (error: unknown) {
    console.error('Error generating summarized news:', error);
    return res.status(200).json({
      fallback: true,
      error: error instanceof Error ? error.message : 'Unknown generation error',
      articles: [],
    });
  }
});

/**
 * NewsRule Global Weather Search:
 * Finds cities and countries worldwide via Open-Meteo Geocoding + curated country presets.
 */
app.get('/api/weather/search', async (req, res) => {
  try {
    const q = ((req.query.q as string) || '').trim();
    const locations = await searchWeatherLocations(q);
    return res.json({ success: true, locations });
  } catch (error: unknown) {
    console.error('Weather location search error:', error);
    return res.status(500).json({ success: false, locations: [] });
  }
});

/**
 * NewsRule Weather Assistant:
 * Live localized weather for any city/country worldwide with 102-language support.
 */
app.get('/api/weather', async (req, res) => {
  const lang = ((req.query.lang as string) || 'en').trim();
  const languageName = (req.query.langName as string) || '';
  const nativeLabel = (req.query.nativeLabel as string) || '';
  const id = (req.query.id as string) || '';
  const city = (req.query.city as string) || '';
  const country = (req.query.country as string) || '';
  const countryCode = (req.query.countryCode as string) || '';
  const windLabel = (req.query.windLabel as string) || '';
  const regionLabel = (req.query.regionLabel as string) || '';
  const parsedLat = parseFloat((req.query.lat as string) || '');
  const parsedLon = parseFloat((req.query.lon as string) || '');

  try {
    const data = await getLocalizedWeatherForLocation({
      location: {
        id: id || undefined,
        city: city || undefined,
        country: country || undefined,
        countryCode: countryCode || undefined,
        windLabel: windLabel || undefined,
        regionLabel: regionLabel || undefined,
        lat: Number.isFinite(parsedLat) ? parsedLat : undefined,
        lon: Number.isFinite(parsedLon) ? parsedLon : undefined,
      },
      lang,
      langName: languageName,
      nativeLabel,
    });
    return res.json(data);
  } catch (error: unknown) {
    console.error('Weather Assistant generation error:', error);
    return res.status(500).json({ error: 'Weather lookup failed' });
  }
});

/**
 * NewsRule Weather Assistant (Baku compatibility route):
 */
app.get('/api/weather/baku', async (req, res) => {
  const lang = ((req.query.lang as string) || 'en').trim();
  const languageName = (req.query.langName as string) || '';
  const nativeLabel = (req.query.nativeLabel as string) || '';

  try {
    const data = await getLocalizedBakuWeather(lang, languageName, nativeLabel);
    return res.json(data);
  } catch (error: unknown) {
    console.error('Weather Assistant generation error:', error);
    return res.json({
      temp: 18,
      humidity: 62,
      windKmh: 18,
      pressureHpa: 1016,
      condition: 'Caspian Breeze & Partly Cloudy',
      summary: [
        'Moderate Khazri wind gusting along Baku Boulevard with daytime highs around 18°C.',
        'A light windbreaker or layered sweater is recommended for evening strolls near the seaside.',
      ],
      forecast: [],
    });
  }
});

/**
 * MediaCommons Archive Search:
 * Searches open Creative Commons & Public Domain video, audio, and photography.
 */
app.get('/api/mediacommons/search', async (req, res) => {
  try {
    const q = ((req.query.q as string) || 'Caspian Baku').trim();
    const rawType = ((req.query.type as string) || 'all').toLowerCase();
    const mediaType: MediaCommonsType =
      rawType === 'image' || rawType === 'video' || rawType === 'audio' ? rawType : 'all';
    const limit = parseInt((req.query.limit as string) || '18', 10) || 18;

    const result = await searchMediaCommons(q, mediaType, limit);
    return res.json({
      success: true,
      query: q,
      mediaType,
      source: result.source,
      items: result.items,
    });
  } catch (error: unknown) {
    console.error('MediaCommons search error:', error);
    return res.status(500).json({
      success: false,
      items: [],
      error: error instanceof Error ? error.message : 'MediaCommons search failed',
    });
  }
});

/**
 * StreamScout TV Directory:
 * Scouts curated open feeds + live global public HLS broadcasts.
 */
app.get('/api/streamscout/channels', async (req, res) => {
  try {
    const category = ((req.query.category as string) || 'All') as StreamScoutCategory;
    const query = ((req.query.q as string) || '').trim();
    const country = ((req.query.country as string) || '').trim();
    const limit = parseInt((req.query.limit as string) || '48', 10) || 48;

    const result = await scoutLiveStreams({ category, query, country, limit });
    return res.json({
      success: true,
      channels: result.channels,
      totalCatalogCount: result.totalCatalogCount,
    });
  } catch (error: unknown) {
    console.error('StreamScout channels error:', error);
    return res.status(500).json({
      success: false,
      channels: [],
      totalCatalogCount: 0,
      error: error instanceof Error ? error.message : 'StreamScout lookup failed',
    });
  }
});

/**
 * StreamScout Signal Probe:
 * Verifies real reachability, latency, HTTP status, and HLS ladder metadata.
 */
app.get('/api/streamscout/probe', async (req, res) => {
  const target = ((req.query.url as string) || '').trim();
  if (!target) {
    return res.status(400).json({ success: false, error: 'Missing url query parameter' });
  }
  const probe = await probeStreamSignal(target);
  return res.json({ success: true, probe });
});

/**
 * StreamScout Safe HLS Relay:
 * SSRF-guarded relay for public HLS manifests & media segments lacking browser CORS headers.
 */
app.get('/api/streamscout/relay', async (req, res) => {
  const target = ((req.query.url as string) || '').trim();
  if (!target) {
    return res.status(400).send('Missing url');
  }

  try {
    const safeUrl = await validateSafePublicUrl(target);
    const upstream = await fetch(safeUrl.toString(), {
      headers: {
        'User-Agent': 'NewsRuleTV/2.0 (StreamScout Relay)',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).send(`Upstream returned ${upstream.status}`);
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const isManifest =
      contentType.toLowerCase().includes('mpegurl') ||
      safeUrl.pathname.toLowerCase().includes('.m3u8');

    if (isManifest) {
      const text = await upstream.text();
      if (text.length > 2 * 1024 * 1024) {
        return res.status(413).send('Playlist too large');
      }
      const rewritten = rewriteHlsManifest(
        text,
        upstream.url || safeUrl.toString(),
        '/api/streamscout/relay?url='
      );
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(rewritten);
    }

    const contentLength = parseInt(upstream.headers.get('content-length') || '0', 10);
    if (contentLength > 15 * 1024 * 1024) {
      return res.status(413).send('Segment exceeds relay cap');
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength > 15 * 1024 * 1024) {
      return res.status(413).send('Segment exceeds relay cap');
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=15');
    return res.send(Buffer.from(arrayBuf));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Relay failed';
    const status = msg.includes('blocked') || msg.includes('Invalid') ? 400 : 502;
    return res.status(status).send(msg);
  }
});

// Full-stack Vite integration
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NewsRule TV Server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
