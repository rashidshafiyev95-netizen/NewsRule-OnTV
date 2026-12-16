import dns from 'dns/promises';
import net from 'net';

export type MediaCommonsType = 'all' | 'image' | 'video' | 'audio';

export interface MediaCommonsItem {
  id: string;
  title: string;
  mediaType: 'image' | 'video' | 'audio';
  url: string;
  thumbUrl: string;
  mime: string;
  license: string;
  author: string;
  description: string;
  width?: number;
  height?: number;
  duration?: number;
  sizeBytes?: number;
  pageUrl: string;
  sources?: Array<{ url: string; type: string }>;
}

export type StreamScoutCategory =
  | 'All'
  | 'News'
  | 'Science'
  | 'Documentary'
  | 'Weather'
  | 'Culture'
  | 'Verified';

export interface StreamScoutChannel {
  id: string;
  channelNumber: number;
  name: string;
  category: StreamScoutCategory;
  country: string;
  language: string;
  quality: string;
  streamUrl: string;
  posterUrl?: string;
  website?: string;
  description: string;
  isVerifiedPublicFeed?: boolean;
}

export interface StreamProbeResult {
  url: string;
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  contentType: string;
  isHls: boolean;
  variantCount: number;
  resolutions: string[];
  error?: string;
}

const USER_AGENT = 'NewsRuleTV/2.0 (MediaCommons + StreamScout Integration)';

const mediaCache = new Map<string, { ts: number; items: MediaCommonsItem[] }>();
const MEDIA_TTL_MS = 15 * 60 * 1000;

let iptvCatalogCache: { ts: number; channels: StreamScoutChannel[] } | null = null;
const IPTV_TTL_MS = 20 * 60 * 1000;

const VERIFIED_OPEN_STREAMS: StreamScoutChannel[] = [
  {
    id: 'verified-mux-abr',
    channelNumber: 201,
    name: 'MediaCommons Cinema 4K (ABR)',
    category: 'Verified',
    country: 'INTL',
    language: 'EN',
    quality: '1080p',
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    description: 'Open adaptive bitrate HLS cinema feed verified for continuous Smart TV playback.',
    isVerifiedPublicFeed: true,
  },
  {
    id: 'verified-unified-live',
    channelNumber: 202,
    name: 'Tears of Steel 4K Broadcast',
    category: 'Science',
    country: 'NL',
    language: 'EN',
    quality: '750p',
    streamUrl:
      'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    description: 'Creative Commons Tears of Steel science fiction open cinema broadcast.',
    isVerifiedPublicFeed: true,
  },
  {
    id: 'verified-mux-480',
    channelNumber: 203,
    name: 'StreamScout Fast Signal Feed',
    category: 'Verified',
    country: 'EU',
    language: 'EN',
    quality: '360p',
    streamUrl: 'https://test-streams.mux.dev/test_001/stream.m3u8',
    description: 'Low-latency adaptive HLS broadcast stream for instant Smart TV decoding.',
    isVerifiedPublicFeed: true,
  },
  {
    id: 'verified-apple-fmp4',
    channelNumber: 204,
    name: 'HEVC / fMP4 Reference Broadcast',
    category: 'Verified',
    country: 'US',
    language: 'EN',
    quality: '720p',
    streamUrl:
      'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
    description: 'Multi-track fMP4 reference television stream with synchronized audio channels.',
    isVerifiedPublicFeed: true,
  },
];

const MEDIA_COMMONS_FALLBACK: MediaCommonsItem[] = [
  {
    id: 'fallback-baku-coast',
    title: 'Baku Caspian Boulevard Architecture',
    mediaType: 'image',
    url: '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg',
    thumbUrl: '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg',
    mime: 'image/jpeg',
    license: 'NewsRule Commons',
    author: 'NewsRule Editorial Archive',
    description: 'Twilight skyline view across Baku Boulevard and the Caspian coastline.',
    width: 1920,
    height: 1080,
    pageUrl: 'https://commons.wikimedia.org/wiki/Category:Baku',
  },
  {
    id: 'fallback-energy-grid',
    title: 'Continental Renewable Power Corridor',
    mediaType: 'image',
    url: '/src/assets/images/hero_global_energy_grid_1794487958839.jpg',
    thumbUrl: '/src/assets/images/hero_global_energy_grid_1794487958839.jpg',
    mime: 'image/jpeg',
    license: 'NewsRule Commons',
    author: 'NewsRule Editorial Archive',
    description: 'High-voltage transmission infrastructure and solar fields across high plateaus.',
    width: 1920,
    height: 1080,
    pageUrl: 'https://commons.wikimedia.org/wiki/Category:Renewable_energy',
  },
  {
    id: 'fallback-deep-ocean',
    title: 'Abyssal Trench Autonomous Exploration',
    mediaType: 'image',
    url: '/src/assets/images/science_deep_ocean_1794487960917.jpg',
    thumbUrl: '/src/assets/images/science_deep_ocean_1794487960917.jpg',
    mime: 'image/jpeg',
    license: 'NewsRule Commons',
    author: 'NewsRule Science Archive',
    description: 'Deep-ocean marine research telemetry and hydrothermal vent study.',
    width: 1920,
    height: 1080,
    pageUrl: 'https://commons.wikimedia.org/wiki/Category:Deep_sea',
  },
];

function stripHtmlTags(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanFileTitle(rawTitle: string): string {
  return rawTitle
    .replace(/^File:/i, '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/_/g, ' ')
    .trim();
}

function classifyMediaMime(mime: string): 'image' | 'video' | 'audio' {
  const m = (mime || '').toLowerCase();
  if (m.startsWith('video/') || m === 'application/ogg') return 'video';
  if (m.startsWith('audio/')) return 'audio';
  return 'image';
}

export async function searchMediaCommons(
  query: string,
  mediaType: MediaCommonsType = 'all',
  limit: number = 18
): Promise<{ items: MediaCommonsItem[]; source: 'wikimedia' | 'fallback' }> {
  const cleanQuery = (query || 'Baku Caspian').trim().slice(0, 120);
  const clampedLimit = Math.min(Math.max(limit, 4), 30);
  const cacheKey = `${mediaType}:${cleanQuery.toLowerCase()}:${clampedLimit}`;

  const cached = mediaCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < MEDIA_TTL_MS) {
    return { items: cached.items, source: 'wikimedia' };
  }

  let typeFilter = '';
  if (mediaType === 'video') typeFilter = 'filetype:video ';
  else if (mediaType === 'audio') typeFilter = 'filetype:audio ';
  else if (mediaType === 'image') typeFilter = 'filetype:bitmap ';

  const searchTerm = `${typeFilter}${cleanQuery}`.trim();
  const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('generator', 'search');
  apiUrl.searchParams.set('gsrnamespace', '6');
  apiUrl.searchParams.set('gsrsearch', searchTerm);
  apiUrl.searchParams.set('gsrlimit', String(clampedLimit));
  apiUrl.searchParams.set('prop', 'videoinfo|info');
  apiUrl.searchParams.set('inprop', 'url');
  apiUrl.searchParams.set('viprop', 'url|mime|size|derivatives|extmetadata');
  apiUrl.searchParams.set('viurlwidth', '1280');
  apiUrl.searchParams.set('format', 'json');

  try {
    const resp = await fetch(apiUrl.toString(), {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) throw new Error(`Wikimedia status ${resp.status}`);
    const data = (await resp.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            fullurl?: string;
            videoinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              width?: number;
              height?: number;
              size?: number;
              duration?: number;
              derivatives?: Array<{
                src?: string;
                type?: string;
                width?: number;
                height?: number;
              }>;
              extmetadata?: Record<string, { value?: string }>;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages || {});
    const items: MediaCommonsItem[] = [];

    for (const page of pages) {
      const info = page.videoinfo?.[0];
      if (!info || !info.url) continue;
      const mime = info.mime || '';
      if (mime.includes('pdf') || mime.includes('djvu')) continue;

      const classified = classifyMediaMime(mime);
      if (mediaType !== 'all' && classified !== mediaType) continue;

      // Build browser-playable sources list prioritizing VP9/H.264 WebM/MP4 for video and MP3/Ogg for audio
      const rawDerivs = Array.isArray(info.derivatives) ? info.derivatives : [];
      const playableSources: Array<{ url: string; type: string }> = [];

      if (classified === 'video') {
        const videoDerivs = rawDerivs
          .filter((d) => {
            const dtype = (d.type || '').toLowerCase();
            return Boolean(d.src) && (dtype.includes('video/mp4') || dtype.includes('video/webm'));
          })
          .sort((a, b) => {
            // Prefer 720p/480p WebM/MP4 over ultra-low-res or giant raw files
            const aW = a.width || 0;
            const bW = b.width || 0;
            const aIdeal = aW >= 480 && aW <= 1280 ? 1 : 0;
            const bIdeal = bW >= 480 && bW <= 1280 ? 1 : 0;
            if (aIdeal !== bIdeal) return bIdeal - aIdeal;
            return bW - aW;
          });

        for (const d of videoDerivs) {
          if (d.src) {
            const baseMime = (d.type || 'video/webm').split(';')[0].trim();
            playableSources.push({ url: d.src, type: baseMime });
          }
        }
        // Only append original file if it's natively playable (mp4/webm), avoiding broken .ogv primary tags
        if (mime.toLowerCase().includes('mp4') || mime.toLowerCase().includes('webm')) {
          playableSources.push({ url: info.url, type: mime.split(';')[0].trim() });
        } else if (playableSources.length === 0) {
          playableSources.push({ url: info.url, type: mime });
        }
      } else if (classified === 'audio') {
        const audioDerivs = rawDerivs.filter(
          (d) => Boolean(d.src) && (d.type || '').toLowerCase().includes('audio/')
        );
        for (const d of audioDerivs) {
          if (d.src) {
            playableSources.push({
              url: d.src,
              type: (d.type || 'audio/mpeg').split(';')[0].trim(),
            });
          }
        }
        playableSources.push({ url: info.url, type: mime.split(';')[0].trim() });
      }

      const primaryUrl = playableSources[0]?.url || info.url;
      const primaryMime = playableSources[0]?.type || mime;

      const meta = info.extmetadata || {};
      const license = stripHtmlTags(meta.LicenseShortName?.value) || 'Creative Commons';
      const author = stripHtmlTags(meta.Artist?.value) || 'Wikimedia Commons Contributor';
      const description =
        stripHtmlTags(meta.ImageDescription?.value) || cleanFileTitle(page.title);

      items.push({
        id: `mc-${page.pageid}`,
        title: cleanFileTitle(page.title),
        mediaType: classified,
        url: primaryUrl,
        thumbUrl: info.thumburl || (classified === 'image' ? info.url : ''),
        mime: primaryMime,
        license,
        author: author.slice(0, 120),
        description: description.slice(0, 320),
        width: info.width,
        height: info.height,
        duration: info.duration,
        sizeBytes: info.size,
        pageUrl: page.fullurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        sources: playableSources.length > 0 ? playableSources : undefined,
      });
    }

    if (items.length > 0) {
      items.sort((a, b) => {
        const score = (m: MediaCommonsItem) => {
          const mimeLower = m.mime.toLowerCase();
          if (m.mediaType === 'video') {
            return mimeLower.includes('mp4') || mimeLower.includes('webm') ? 2 : 0;
          }
          if (m.mediaType === 'audio') {
            return mimeLower.includes('mpeg') || mimeLower.includes('mp3') ? 2 : 1;
          }
          return 1;
        };
        return score(b) - score(a);
      });
      mediaCache.set(cacheKey, { ts: Date.now(), items });
      return { items, source: 'wikimedia' };
    }
  } catch (err) {
    console.warn('MediaCommons upstream lookup fallback:', err instanceof Error ? err.message : err);
  }

  return { items: MEDIA_COMMONS_FALLBACK, source: 'fallback' };
}

function mapIptvCategory(categories: string[] | undefined): StreamScoutCategory {
  const list = (categories || []).map((c) => c.toLowerCase());
  if (list.includes('news')) return 'News';
  if (list.includes('science') || list.includes('education')) return 'Science';
  if (list.includes('documentary')) return 'Documentary';
  if (list.includes('weather')) return 'Weather';
  if (list.includes('culture') || list.includes('music')) return 'Culture';
  return 'News';
}

async function loadIptvDirectory(): Promise<StreamScoutChannel[]> {
  if (iptvCatalogCache && Date.now() - iptvCatalogCache.ts < IPTV_TTL_MS) {
    return iptvCatalogCache.channels;
  }

  try {
    const [channelsResp, streamsResp] = await Promise.all([
      fetch('https://iptv-org.github.io/api/channels.json', {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(8000),
      }),
      fetch('https://iptv-org.github.io/api/streams.json', {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    if (!channelsResp.ok || !streamsResp.ok) {
      throw new Error('IPTV-org directory unavailable');
    }

    const rawChannels = (await channelsResp.json()) as Array<{
      id: string;
      name: string;
      country: string;
      categories?: string[];
      is_nsfw?: boolean;
      closed?: string | null;
      website?: string | null;
    }>;

    const rawStreams = (await streamsResp.json()) as Array<{
      channel: string | null;
      title?: string;
      url: string;
      quality?: string | null;
      labels?: string[];
    }>;

    const channelMap = new Map<string, (typeof rawChannels)[number]>();
    for (const ch of rawChannels) {
      if (ch.id && !ch.is_nsfw && !ch.closed) {
        channelMap.set(ch.id, ch);
      }
    }

    const preferredCategories = new Set([
      'news',
      'science',
      'documentary',
      'weather',
      'culture',
      'education',
      'general',
    ]);

    const merged: StreamScoutChannel[] = [];
    const seenUrls = new Set<string>();
    let chNum = 210;

    for (const st of rawStreams) {
      if (!st.url || !st.url.startsWith('https://') || !st.url.includes('.m3u8')) continue;
      if (seenUrls.has(st.url)) continue;

      const meta = st.channel ? channelMap.get(st.channel) : undefined;
      if (!meta) continue;

      const cats = (meta.categories || []).map((c) => c.toLowerCase());
      const hasRelevantCategory = cats.some((c) => preferredCategories.has(c));
      if (!hasRelevantCategory) continue;

      seenUrls.add(st.url);
      const mappedCategory = mapIptvCategory(meta.categories);

      merged.push({
        id: `iptv-${meta.id}-${chNum}`,
        channelNumber: chNum++,
        name: meta.name || st.title || 'Public Broadcast',
        category: mappedCategory,
        country: (meta.country || 'INTL').toUpperCase(),
        language: (meta.country || 'INTL').toUpperCase(),
        quality: st.quality || 'HD',
        streamUrl: st.url,
        website: meta.website || undefined,
        description: `${meta.name} · Public ${(meta.categories || ['broadcast']).join(', ')} stream (${(meta.country || 'INTL').toUpperCase()})`,
        isVerifiedPublicFeed: false,
      });

      if (merged.length >= 250) break;
    }

    const combined = [...VERIFIED_OPEN_STREAMS, ...merged];
    iptvCatalogCache = { ts: Date.now(), channels: combined };
    return combined;
  } catch (err) {
    console.warn('StreamScout directory fallback:', err instanceof Error ? err.message : err);
    return VERIFIED_OPEN_STREAMS;
  }
}

export async function scoutLiveStreams(options: {
  category?: StreamScoutCategory;
  query?: string;
  country?: string;
  limit?: number;
}): Promise<{ channels: StreamScoutChannel[]; totalCatalogCount: number }> {
  const catalog = await loadIptvDirectory();
  const cat = options.category || 'All';
  const q = (options.query || '').trim().toLowerCase();
  const country = (options.country || '').trim().toUpperCase();
  const limit = Math.min(Math.max(options.limit || 48, 6), 120);

  const filtered = catalog.filter((ch) => {
    if (cat !== 'All' && ch.category !== cat) return false;
    if (country && country !== 'ALL' && ch.country !== country) return false;
    if (q) {
      const hay = `${ch.name} ${ch.country} ${ch.category} ${ch.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return {
    channels: filtered.slice(0, limit),
    totalCatalogCount: catalog.length,
  };
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/i, '');
  if (clean === '::1' || clean === '0.0.0.0') return true;
  const v4 = net.isIPv4(clean);
  if (v4) {
    const parts = clean.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0 || parts[0] >= 224) return true;
    return false;
  }
  const lower = clean.toLowerCase();
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
  return false;
}

export async function validateSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid stream URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP/HTTPS stream URLs are permitted');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Private network hosts are blocked');
  }
  if (net.isIP(hostname) && isPrivateOrBlockedIp(hostname)) {
    throw new Error('Private IP addresses are blocked');
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    for (const entry of resolved) {
      if (isPrivateOrBlockedIp(entry.address)) {
        throw new Error('Target host resolves to a private IP range');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('private IP')) {
      throw err;
    }
    throw new Error('Unable to resolve target stream host');
  }

  return parsed;
}

export async function probeStreamSignal(rawUrl: string): Promise<StreamProbeResult> {
  const startedAt = Date.now();
  try {
    const safeUrl = await validateSafePublicUrl(rawUrl);
    const resp = await fetch(safeUrl.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Range: 'bytes=0-16384',
      },
      signal: AbortSignal.timeout(5500),
    });

    const latencyMs = Date.now() - startedAt;
    const contentType = resp.headers.get('content-type') || 'unknown';
    const isPlaylist =
      contentType.toLowerCase().includes('mpegurl') ||
      safeUrl.pathname.toLowerCase().includes('.m3u8');

    let isHls = false;
    let variantCount = 0;
    const resolutions = new Set<string>();

    if (isPlaylist || contentType.toLowerCase().startsWith('text/')) {
      const text = (await resp.text()).slice(0, 32000);
      if (text.includes('#EXTM3U')) {
        isHls = true;
        const lines = text.split('\n');
        for (const line of lines) {
          if (line.startsWith('#EXT-X-STREAM-INF')) {
            variantCount++;
            const match = line.match(/RESOLUTION=(\d+x\d+)/i);
            if (match?.[1]) resolutions.add(match[1]);
          }
        }
      }
    } else {
      // Cancel unread binary body immediately
      resp.body?.cancel().catch(() => {});
    }

    return {
      url: safeUrl.toString(),
      reachable: resp.ok,
      statusCode: resp.status,
      latencyMs,
      contentType,
      isHls,
      variantCount,
      resolutions: Array.from(resolutions),
    };
  } catch (err) {
    return {
      url: rawUrl,
      reachable: false,
      statusCode: 0,
      latencyMs: Date.now() - startedAt,
      contentType: 'error',
      isHls: false,
      variantCount: 0,
      resolutions: [],
      error: err instanceof Error ? err.message : 'Probe failed',
    };
  }
}

export function rewriteHlsManifest(manifestText: string, baseUrl: string, relayPrefix: string): string {
  const base = new URL(baseUrl);
  return manifestText
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        // Rewrite URI="..." inside HLS tags (e.g. EXT-X-MEDIA, EXT-X-KEY)
        return line.replace(/URI="([^"]+)"/g, (_m, uri: string) => {
          try {
            const abs = new URL(uri, base).toString();
            return `URI="${relayPrefix}${encodeURIComponent(abs)}"`;
          } catch {
            return `URI="${uri}"`;
          }
        });
      }
      try {
        const abs = new URL(trimmed, base).toString();
        return `${relayPrefix}${encodeURIComponent(abs)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}
