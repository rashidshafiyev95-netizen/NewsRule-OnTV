import type { Request, Response, Express } from 'express';
import {
  getLocalizedNewsArticles,
  getLocalizedWeatherForLocation,
} from './serverTranslator';
import {
  MediaCommonsType,
  StreamScoutCategory,
  scoutLiveStreams,
  searchMediaCommons,
} from './serverMediaCommons';
import { CURRENT_APP_VERSION } from './src/services/deviceEnvironment';

/**
 * Resolves a safe public origin (protocol + host) for Media Station X URLs
 * without allowing arbitrary host header injection.
 */
function resolveSafeBaseUrl(req: Request): string {
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === 'http' ? 'http' : 'https';

  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  // Allow only standard hostname / IPv4 / bracketed IPv6 / optional port characters
  const safeHost = /^[a-zA-Z0-9.\-:\[\]]+$/.test(rawHost) ? rawHost : 'localhost:3000';
  return `${proto}://${safeHost}`;
}

function setMsxCorsHeaders(res: Response): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Origin');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
}

function truncateText(value: string, maxLen: number): string {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function safeMsxActionUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function buildMsxStartPayload(baseUrl: string) {
  return {
    name: 'NewsRule TV',
    version: CURRENT_APP_VERSION,
    parameter: `menu:${baseUrl}/msx/menu.json`,
    welcome: 'none',
    headline: 'NewsRule TV',
    note: 'Open the full NewsRule TV interface or browse native live TV, news, media, and weather inside Media Station X.',
    dictionary: `${baseUrl}/msx/status.json`,
  };
}

export function buildMsxMenuPayload(baseUrl: string, lang: string) {
  const qLang = encodeURIComponent(lang);
  const logoUrl = `${baseUrl}/newsrule-logo.jpg`;

  return {
    headline: 'NewsRule TV',
    extension: `v${CURRENT_APP_VERSION} · Media Station X`,
    background: logoUrl,
    transparent: 2,
    menu: [
      {
        icon: 'tv',
        label: 'Full App',
        data: {
          type: 'pages',
          headline: 'Launch NewsRule TV',
          template: {
            type: 'button',
            layout: '0,0,4,2',
            iconSize: 'medium',
            alignment: 'left',
          },
          items: [
            {
              title: 'Open NewsRule TV',
              text: 'Launch the full Smart TV newsroom with AI summaries, voice control, and themes.',
              icon: 'tv',
              action: `link:${baseUrl}/?msx=1`,
            },
            {
              title: 'StreamScout TV',
              text: 'Open the built-in live broadcast directory and signal probe inside NewsRule TV.',
              icon: 'live-tv',
              action: `link:${baseUrl}/?msx=1&launch=streams`,
            },
            {
              title: 'Media Commons',
              text: 'Explore Wikimedia photography, video, and audio inside NewsRule TV.',
              icon: 'photo-library',
              action: `link:${baseUrl}/?msx=1&launch=media`,
            },
            {
              title: 'Internet Browser',
              text: 'Launch the distraction-free TV Reader View browser.',
              icon: 'public',
              action: `link:${baseUrl}/?msx=1&launch=browser`,
            },
            {
              title: 'Kids Mode',
              text: 'Jump straight into the safe, kid-friendly NewsRule TV experience.',
              icon: 'child-care',
              action: `link:${baseUrl}/?msx=1&launch=kids`,
            },
            {
              title: 'Ambient Mode',
              text: 'Full-screen TV clock and rotating Media Commons scenes.',
              icon: 'wallpaper',
              action: `link:${baseUrl}/?msx=1&launch=ambient`,
            },
            {
              title: 'Weather Map',
              text: 'Launch the interactive weather radar and 10-day forecast.',
              icon: 'cloud',
              action: `link:${baseUrl}/?msx=1&launch=weather`,
            },
            {
              title: 'Settings & Setup',
              text: 'Configure language, season decor, browser, media, and parental PIN.',
              icon: 'settings',
              action: `link:${baseUrl}/?msx=1&launch=settings`,
            },
          ],
        },
      },
      {
        icon: 'newspaper',
        label: 'Headlines',
        data: `content:${baseUrl}/msx/news.json?lang=${qLang}&category=World`,
      },
      {
        icon: 'live-tv',
        label: 'Live TV',
        data: `content:${baseUrl}/msx/streams.json?category=All`,
      },
      {
        icon: 'photo-library',
        label: 'Media Commons',
        data: `content:${baseUrl}/msx/media.json?q=Earth%20from%20space%20NASA&type=all`,
      },
      {
        icon: 'cloud',
        label: 'Weather',
        data: `content:${baseUrl}/msx/weather.json?lang=${qLang}`,
      },
      {
        icon: 'settings',
        label: 'About MSX',
        data: {
          type: 'list',
          headline: 'NewsRule TV on Media Station X',
          template: {
            type: 'default',
            layout: '0,0,12,1',
          },
          items: [
            {
              title: 'Start Parameter Host',
              titleFooter: baseUrl.replace(/^https?:\/\//, ''),
              action: 'info:Enter this host in MSX Settings → Start Parameter → Setup.',
            },
            {
              title: 'Start JSON Endpoint',
              titleFooter: `${baseUrl}/msx/start.json`,
              action: `link:${baseUrl}/msx/start.json`,
            },
            {
              title: 'Version & Status',
              titleFooter: `NewsRule TV v${CURRENT_APP_VERSION} · CORS Enabled`,
              action: `link:${baseUrl}/?msx=1&launch=settings`,
            },
          ],
        },
      },
    ],
  };
}

export function registerMsxRoutes(app: Express): void {
  // CORS preflight for all /msx/* endpoints
  app.options('/msx/*', (_req, res) => {
    setMsxCorsHeaders(res);
    return res.status(204).end();
  });

  // Primary Media Station X entry point
  app.get('/msx/start.json', (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    return res.json(buildMsxStartPayload(baseUrl));
  });

  // Status / metadata dictionary endpoint
  app.get('/msx/status.json', (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    return res.json({
      app: 'NewsRule TV',
      version: CURRENT_APP_VERSION,
      msxCompatible: true,
      corsEnabled: true,
      startUrl: `${baseUrl}/msx/start.json`,
      menuUrl: `${baseUrl}/msx/menu.json`,
      endpoints: {
        start: `${baseUrl}/msx/start.json`,
        menu: `${baseUrl}/msx/menu.json`,
        news: `${baseUrl}/msx/news.json`,
        streams: `${baseUrl}/msx/streams.json`,
        media: `${baseUrl}/msx/media.json`,
        weather: `${baseUrl}/msx/weather.json`,
      },
      generatedAt: new Date().toISOString(),
    });
  });

  // Main MSX Menu structure
  app.get('/msx/menu.json', (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    const lang = typeof req.query.lang === 'string' && req.query.lang.trim() ? req.query.lang.trim().slice(0, 12) : 'en';
    return res.json(buildMsxMenuPayload(baseUrl, lang));
  });

  // Native MSX Headlines content grid
  app.get('/msx/news.json', async (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    const lang = typeof req.query.lang === 'string' && req.query.lang.trim() ? req.query.lang.trim().slice(0, 12) : 'en';
    const category =
      typeof req.query.category === 'string' && req.query.category.trim()
        ? req.query.category.trim().slice(0, 32)
        : 'World';

    try {
      const { articles } = await getLocalizedNewsArticles({
        category,
        isLegacy: false,
        language: lang,
      });

      const items = articles.slice(0, 12).map((article, idx) => {
        const summaryText = Array.isArray(article.aiSummary) && article.aiSummary.length > 0
          ? article.aiSummary.join(' ')
          : article.fullContent;
        return {
          title: truncateText(article.title, 72),
          text: truncateText(summaryText, 180),
          titleFooter: `${article.source || 'NewsRule TV'} · ${article.readTime || '1 min'}`,
          image: safeMsxActionUrl(article.imageUrl) || `${baseUrl}/newsrule-logo.jpg`,
          badge: article.isBreaking ? 'BREAKING' : `${article.category || category}`,
          action: `panel:data`,
          data: {
            headline: truncateText(article.title, 90),
            pages: [
              {
                items: [
                  {
                    type: 'space',
                    layout: '0,0,8,5',
                    headline: truncateText(article.title, 90),
                    text: truncateText(
                      `${summaryText}\n\n${article.fullContent || ''}`.trim(),
                      720
                    ),
                  },
                  {
                    type: 'default',
                    layout: '8,0,4,2',
                    image: safeMsxActionUrl(article.imageUrl) || `${baseUrl}/newsrule-logo.jpg`,
                    title: `${article.source || 'NewsRule TV'}`,
                    titleFooter: `${article.category || category} · CH ${article.channelNumber || idx + 1}`,
                  },
                  {
                    type: 'button',
                    layout: '8,3,4,1',
                    label: 'Open in NewsRule TV',
                    icon: 'open-in-new',
                    action: `link:${baseUrl}/?msx=1`,
                  },
                ],
              },
            ],
          },
        };
      });

      return res.json({
        type: 'pages',
        headline: `NewsRule TV · ${category} Headlines`,
        template: {
          type: 'default',
          layout: '0,0,4,3',
          imageFiller: 'cover',
        },
        items,
      });
    } catch (error: unknown) {
      console.error('MSX news feed error:', error);
      return res.status(502).json({
        type: 'list',
        headline: 'Headlines Unavailable',
        items: [
          {
            title: 'Could not load headlines right now',
            text: 'Launch the full NewsRule TV app to retry.',
            action: `link:${baseUrl}/?msx=1`,
          },
        ],
      });
    }
  });

  // Native MSX StreamScout Live TV grid (uses native Smart TV video: action)
  app.get('/msx/streams.json', async (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    const rawCat = typeof req.query.category === 'string' ? req.query.category.trim() : 'All';
    const validCategories: StreamScoutCategory[] = [
      'All',
      'Verified',
      'News',
      'Science',
      'Documentary',
      'Weather',
      'Culture',
    ];
    const category: StreamScoutCategory = validCategories.includes(rawCat as StreamScoutCategory)
      ? (rawCat as StreamScoutCategory)
      : 'All';

    try {
      const { channels } = await scoutLiveStreams({
        category,
        limit: 24,
      });

      const items = channels
        .filter((ch) => safeMsxActionUrl(ch.streamUrl))
        .map((ch) => ({
          title: truncateText(ch.name, 48),
          titleFooter: `${ch.category} · ${ch.country} · ${ch.quality}`,
          text: truncateText(ch.description, 120),
          playerLabel: ch.name,
          image: safeMsxActionUrl(ch.posterUrl || '') || `${baseUrl}/newsrule-logo.jpg`,
          badge: ch.isVerifiedPublicFeed ? 'LIVE' : ch.quality,
          action: `video:${ch.streamUrl}`,
        }));

      return res.json({
        type: 'pages',
        headline: `StreamScout Live TV · ${category}`,
        template: {
          type: 'default',
          layout: '0,0,4,3',
          imageFiller: 'cover',
        },
        items,
      });
    } catch (error: unknown) {
      console.error('MSX streams feed error:', error);
      return res.status(502).json({
        type: 'list',
        headline: 'Live Streams Unavailable',
        items: [
          {
            title: 'Could not load StreamScout TV channels',
            text: 'Open StreamScout TV inside the full NewsRule TV app.',
            action: `link:${baseUrl}/?msx=1&launch=streams`,
          },
        ],
      });
    }
  });

  // Native MSX Media Commons gallery (supports image:/video:/audio: native playback)
  app.get('/msx/media.json', async (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    const q =
      typeof req.query.q === 'string' && req.query.q.trim()
        ? req.query.q.trim().slice(0, 80)
        : 'Earth from space NASA';
    const rawType = typeof req.query.type === 'string' ? req.query.type.toLowerCase() : 'all';
    const mediaType: MediaCommonsType =
      rawType === 'image' || rawType === 'video' || rawType === 'audio' ? rawType : 'all';

    try {
      const { items: mediaItems } = await searchMediaCommons(q, mediaType, 18);
      const items = mediaItems
        .filter((item) => safeMsxActionUrl(item.url))
        .map((item) => {
          const actionPrefix =
            item.mediaType === 'video'
              ? 'video:'
              : item.mediaType === 'audio'
              ? 'audio:'
              : 'image:';
          return {
            title: truncateText(item.title, 48),
            titleFooter: `${item.mediaType.toUpperCase()} · ${item.license || 'Commons'}`,
            text: truncateText(item.description || item.author || '', 120),
            playerLabel: item.title,
            image: safeMsxActionUrl(item.thumbUrl || item.url) || `${baseUrl}/newsrule-logo.jpg`,
            action: `${actionPrefix}${item.url}`,
          };
        });

      return res.json({
        type: 'pages',
        headline: `Media Commons · ${q}`,
        template: {
          type: 'default',
          layout: '0,0,4,3',
          imageFiller: 'cover',
        },
        items,
      });
    } catch (error: unknown) {
      console.error('MSX media feed error:', error);
      return res.status(502).json({
        type: 'list',
        headline: 'Media Commons Unavailable',
        items: [
          {
            title: 'Could not load Media Commons',
            text: 'Launch Media Commons inside the full NewsRule TV app.',
            action: `link:${baseUrl}/?msx=1&launch=media`,
          },
        ],
      });
    }
  });

  // Native MSX Weather forecast cards
  app.get('/msx/weather.json', async (req, res) => {
    setMsxCorsHeaders(res);
    const baseUrl = resolveSafeBaseUrl(req);
    const lang = typeof req.query.lang === 'string' && req.query.lang.trim() ? req.query.lang.trim().slice(0, 12) : 'en';

    try {
      const report = await getLocalizedWeatherForLocation({ lang });
      const items: Array<Record<string, unknown>> = [
        {
          title: `${report.location.city}, ${report.location.country}`,
          titleFooter: `${Math.round(report.temp)}°C · ${report.condition}`,
          text: `Humidity ${report.humidity}% · Wind ${Math.round(report.windKmh)} km/h · Pressure ${report.pressureHpa} hPa`,
          icon: 'cloud',
          action: `link:${baseUrl}/?msx=1&launch=weather`,
        },
      ];

      if (Array.isArray(report.forecast)) {
        for (const day of report.forecast.slice(0, 5)) {
          items.push({
            title: day.dayName || 'Forecast',
            titleFooter: `${Math.round(day.tempMax)}° / ${Math.round(day.tempMin)}°C`,
            text: day.condition || 'Forecast update',
            icon: 'wb-sunny',
            action: `link:${baseUrl}/?msx=1&launch=weather`,
          });
        }
      }

      return res.json({
        type: 'pages',
        headline: `Weather · ${report.location.city}`,
        template: {
          type: 'default',
          layout: '0,0,4,2',
          iconSize: 'medium',
        },
        items,
      });
    } catch (error: unknown) {
      console.error('MSX weather feed error:', error);
      return res.status(502).json({
        type: 'list',
        headline: 'Weather Unavailable',
        items: [
          {
            title: 'Could not load live weather',
            text: 'Open the full Weather Map inside NewsRule TV.',
            action: `link:${baseUrl}/?msx=1&launch=weather`,
          },
        ],
      });
    }
  });
}
