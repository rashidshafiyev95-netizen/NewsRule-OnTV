import { validateSafePublicUrl } from './serverMediaCommons';

export interface BrowserSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  source: string;
}

export interface BrowserReaderPage {
  url: string;
  finalUrl: string;
  hostname: string;
  title: string;
  description: string;
  siteName: string;
  headings: string[];
  paragraphs: string[];
  links: Array<{ text: string; url: string }>;
  contentType: string;
  wordCount: number;
  readTimeMinutes: number;
  fetchedAt: string;
}

const MAX_HTML_BYTES = 1_500_000;
const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 12000;
const USER_AGENT = 'Mozilla/5.0 (compatible; NewsRuleTV/1.0)';

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&lsquo;': '‘',
  '&rsquo;': '’',
  '&ldquo;': '“',
  '&rdquo;': '”',
  '&copy;': '©',
  '&reg;': '®',
  '&trade;': '™',
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#([0-9]+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&[a-zA-Z0-9]+;/g, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity);
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function isSafeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function safeFetchFollowingRedirects(initialUrl: string): Promise<{
  response: Response;
  finalUrl: URL;
}> {
  let currentUrl = await validateSafePublicUrl(initialUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const resp = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const isRedirect = resp.status >= 300 && resp.status < 400;
    if (isRedirect) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error('Redirect response missing Location header');
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects while loading page');
      }
      const nextRaw = new URL(location, currentUrl).toString();
      currentUrl = await validateSafePublicUrl(nextRaw);
      continue;
    }

    return { response: resp, finalUrl: currentUrl };
  }

  throw new Error('Too many redirects while loading page');
}

async function readBodyCapped(resp: Response, maxBytes: number): Promise<string> {
  const contentLength = parseInt(resp.headers.get('content-length') || '0', 10);
  if (contentLength > maxBytes) {
    throw new Error('Page is too large for Reader View');
  }

  const reader = resp.body?.getReader();
  if (!reader) {
    const text = await resp.text();
    return text.slice(0, maxBytes);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        break;
      }
      chunks.push(value);
    }
  }

  const combined = new Uint8Array(total > maxBytes ? maxBytes : total);
  let offset = 0;
  for (const chunk of chunks) {
    const remaining = combined.byteLength - offset;
    if (remaining <= 0) break;
    const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk;
    combined.set(slice, offset);
    offset += slice.byteLength;
  }

  const contentType = resp.headers.get('content-type') || '';
  const charsetMatch = contentType.match(/charset=([a-zA-Z0-9_-]+)/i);
  const charset = charsetMatch?.[1]?.toLowerCase() || 'utf-8';
  try {
    return new TextDecoder(charset, { fatal: false }).decode(combined);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(combined);
  }
}

function extractMetaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reA = new RegExp(
    `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const matchA = html.match(reA);
  if (matchA?.[1]) return decodeHtmlEntities(matchA[1]).trim();

  const reB = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["']`,
    'i'
  );
  const matchB = html.match(reB);
  if (matchB?.[1]) return decodeHtmlEntities(matchB[1]).trim();

  return '';
}

export async function fetchBrowserReaderPage(rawUrl: string): Promise<BrowserReaderPage> {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  const { response, finalUrl } = await safeFetchFollowingRedirects(normalized);
  if (!response.ok) {
    throw new Error(`Site returned HTTP ${response.status}`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (
    contentType &&
    !contentType.includes('text/html') &&
    !contentType.includes('application/xhtml+xml') &&
    !contentType.includes('text/plain')
  ) {
    throw new Error('This link is not a readable web page');
  }

  const rawText = await readBodyCapped(response, MAX_HTML_BYTES);

  if (contentType.includes('text/plain')) {
    const plainParagraphs = rawText
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter((p) => p.length > 0)
      .slice(0, 60);
    const words = plainParagraphs.join(' ').split(/\s+/).filter(Boolean).length;

    return {
      url: normalized,
      finalUrl: finalUrl.toString(),
      hostname: finalUrl.hostname,
      title: finalUrl.hostname,
      description: '',
      siteName: finalUrl.hostname,
      headings: [],
      paragraphs: plainParagraphs,
      links: [],
      contentType: 'text/plain',
      wordCount: words,
      readTimeMinutes: Math.max(1, Math.round(words / 220)),
      fetchedAt: new Date().toISOString(),
    };
  }

  // Strip non-content sections before extracting plain text (preserve <header> so titles aren't dropped)
  const cleaned = rawText
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<(?:nav|footer|form)\b[^>]*>[\s\S]*?<\/(?:nav|footer|form)>/gi, ' ');

  const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    extractMetaContent(rawText, 'og:title') ||
    (titleMatch ? stripTags(titleMatch[1]) : '') ||
    finalUrl.hostname;

  const description =
    extractMetaContent(rawText, 'og:description') ||
    extractMetaContent(rawText, 'description');

  const siteName =
    extractMetaContent(rawText, 'og:site_name') ||
    finalUrl.hostname.replace(/^www\./, '');

  // Prefer <article> or <main> body if substantial
  const articleMatch = cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const scope =
    articleMatch && articleMatch[1].length > 500
      ? articleMatch[1]
      : mainMatch && mainMatch[1].length > 500
      ? mainMatch[1]
      : cleaned;

  const headings: string[] = [];
  const headingRegex = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headingRegex.exec(scope)) !== null && headings.length < 14) {
    const txt = stripTags(hMatch[1]);
    if (txt.length >= 4 && txt.length <= 180 && !headings.includes(txt)) {
      headings.push(txt);
    }
  }

  const paragraphs: string[] = [];
  const pRegex = /<(?:p|li|blockquote)\b[^>]*>([\s\S]*?)<\/(?:p|li|blockquote)>/gi;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(scope)) !== null && paragraphs.length < 60) {
    const txt = stripTags(pMatch[1]);
    if (txt.length >= 18 && !paragraphs.includes(txt)) {
      paragraphs.push(txt);
    }
  }

  // Fallback if site used div blocks
  if (paragraphs.length === 0) {
    const fallbackText = stripTags(scope);
    if (fallbackText.length > 0) {
      paragraphs.push(fallbackText.slice(0, 1200));
    }
  }

  const links: Array<{ text: string; url: string }> = [];
  const seenUrls = new Set<string>();
  const linkRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let lMatch: RegExpExecArray | null;
  while ((lMatch = linkRegex.exec(scope)) !== null && links.length < 18) {
    const hrefRaw = decodeHtmlEntities(lMatch[1]).trim();
    if (!hrefRaw || hrefRaw.startsWith('#')) continue;
    let resolved: string | null = null;
    try {
      resolved = isSafeHttpUrl(new URL(hrefRaw, finalUrl).toString());
    } catch {
      resolved = null;
    }
    if (!resolved || seenUrls.has(resolved)) continue;
    const text = stripTags(lMatch[2]);
    if (text.length < 3 || text.length > 90) continue;
    seenUrls.add(resolved);
    links.push({ text, url: resolved });
  }

  const wordCount = paragraphs.join(' ').split(/\s+/).filter(Boolean).length;

  return {
    url: normalized,
    finalUrl: finalUrl.toString(),
    hostname: finalUrl.hostname,
    title: title.slice(0, 220),
    description: description.slice(0, 380),
    siteName: siteName.slice(0, 80),
    headings,
    paragraphs,
    links,
    contentType: 'text/html',
    wordCount,
    readTimeMinutes: Math.max(1, Math.round(wordCount / 220)),
    fetchedAt: new Date().toISOString(),
  };
}

export async function searchWeb(query: string): Promise<BrowserSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const results: BrowserSearchResult[] = [];
  const seen = new Set<string>();

  const pushResult = (item: BrowserSearchResult) => {
    const safeUrl = isSafeHttpUrl(item.url);
    if (!safeUrl || seen.has(safeUrl)) return;
    seen.add(safeUrl);
    results.push({ ...item, url: safeUrl });
  };

  const wikiTask = (async (): Promise<BrowserSearchResult[]> => {
    const items: BrowserSearchResult[] = [];
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=10&srsearch=${encodeURIComponent(q)}`;
    const resp = await fetch(wikiUrl, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return items;
    const data = (await resp.json()) as {
      query?: {
        search?: Array<{ title?: string; snippet?: string }>;
      };
    };
    for (const hit of data.query?.search || []) {
      if (!hit.title) continue;
      const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, '_'))}`;
      items.push({
        title: hit.title,
        url: pageUrl,
        snippet: stripTags(hit.snippet || ''),
        domain: 'en.wikipedia.org',
        source: 'Wikipedia',
      });
    }
    return items;
  })();

  const ddgTask = (async (): Promise<BrowserSearchResult[]> => {
    const items: BrowserSearchResult[] = [];
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`;
    const resp = await fetch(ddgUrl, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return items;
    const data = (await resp.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      AbstractSource?: string;
      RelatedTopics?: Array<{
        Text?: string;
        FirstURL?: string;
        Topics?: Array<{ Text?: string; FirstURL?: string }>;
      }>;
    };

    if (data.AbstractURL && data.AbstractText) {
      let host = 'web';
      try {
        host = new URL(data.AbstractURL).hostname;
      } catch {
        host = 'web';
      }
      items.push({
        title: data.Heading || q,
        url: data.AbstractURL,
        snippet: data.AbstractText,
        domain: host,
        source: data.AbstractSource || host,
      });
    }

    for (const topic of data.RelatedTopics || []) {
      const subItems = topic.Topics ? topic.Topics : [topic];
      for (const sub of subItems) {
        if (!sub.FirstURL || !sub.Text) continue;
        let host = 'web';
        try {
          host = new URL(sub.FirstURL).hostname;
        } catch {
          host = 'web';
        }
        const titlePart = sub.Text.split(' - ')[0] || sub.Text.slice(0, 60);
        items.push({
          title: titlePart,
          url: sub.FirstURL,
          snippet: sub.Text,
          domain: host,
          source: host.replace(/^www\./, ''),
        });
        if (items.length >= 12) break;
      }
      if (items.length >= 12) break;
    }
    return items;
  })();

  const [wikiRes, ddgRes] = await Promise.allSettled([wikiTask, ddgTask]);
  if (wikiRes.status === 'fulfilled') {
    for (const item of wikiRes.value) pushResult(item);
  }
  if (ddgRes.status === 'fulfilled') {
    for (const item of ddgRes.value) pushResult(item);
  }

  return results.slice(0, 16);
}
