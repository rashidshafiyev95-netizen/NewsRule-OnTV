export type MsxLaunchTarget =
  | 'streams'
  | 'media'
  | 'browser'
  | 'kids'
  | 'weather'
  | 'settings'
  | 'ambient';

export interface MsxRuntimeInfo {
  isMsxEnvironment: boolean;
  launchTarget: MsxLaunchTarget | null;
  detectionReason: string | null;
}

const VALID_LAUNCH_TARGETS: MsxLaunchTarget[] = [
  'streams',
  'media',
  'browser',
  'kids',
  'weather',
  'settings',
  'ambient',
];

export function detectMsxRuntime(): MsxRuntimeInfo {
  if (typeof window === 'undefined') {
    return { isMsxEnvironment: false, launchTarget: null, detectionReason: null };
  }

  let launchTarget: MsxLaunchTarget | null = null;
  let isMsx = false;
  let reason: string | null = null;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('msx') === '1' || params.get('msx') === 'true') {
      isMsx = true;
      reason = 'Launched with Media Station X flag (?msx=1)';
    }
    const rawLaunch = (params.get('launch') || '').trim().toLowerCase();
    if (VALID_LAUNCH_TARGETS.includes(rawLaunch as MsxLaunchTarget)) {
      launchTarget = rawLaunch as MsxLaunchTarget;
    }
  } catch {
    // Ignore URL parse errors
  }

  if (!isMsx) {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const ref = typeof document !== 'undefined' ? document.referrer || '' : '';
    if (/Media Station X|\bMSX\b/i.test(ua)) {
      isMsx = true;
      reason = 'Media Station X user-agent detected';
    } else if (/msx\.benzac\.de/i.test(ref)) {
      isMsx = true;
      reason = 'Launched from msx.benzac.de';
    }
  }

  return {
    isMsxEnvironment: isMsx,
    launchTarget,
    detectionReason: reason,
  };
}

export interface MsxEndpointUrls {
  origin: string;
  startParameterHost: string;
  startJsonUrl: string;
  menuJsonUrl: string;
  statusJsonUrl: string;
  newsJsonUrl: string;
  streamsJsonUrl: string;
  mediaJsonUrl: string;
  weatherJsonUrl: string;
  simulatorUrl: string;
}

export function getMsxEndpointUrls(): MsxEndpointUrls {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://newsrule.tv';
  const startParameterHost = origin.replace(/^https?:\/\//, '');
  const startJsonUrl = `${origin}/msx/start.json`;
  const menuJsonUrl = `${origin}/msx/menu.json`;
  const statusJsonUrl = `${origin}/msx/status.json`;
  const newsJsonUrl = `${origin}/msx/news.json`;
  const streamsJsonUrl = `${origin}/msx/streams.json`;
  const mediaJsonUrl = `${origin}/msx/media.json`;
  const weatherJsonUrl = `${origin}/msx/weather.json`;
  const simulatorUrl = `https://msx.benzac.de/?start=menu:${encodeURIComponent(startJsonUrl)}`;

  return {
    origin,
    startParameterHost,
    startJsonUrl,
    menuJsonUrl,
    statusJsonUrl,
    newsJsonUrl,
    streamsJsonUrl,
    mediaJsonUrl,
    weatherJsonUrl,
    simulatorUrl,
  };
}

export interface MsxProbeResult {
  ok: boolean;
  startOk: boolean;
  menuOk: boolean;
  corsHeader: string | null;
  menuItemCount: number;
  version: string | null;
  message: string;
}

export async function testMsxEndpoints(): Promise<MsxProbeResult> {
  try {
    const [startRes, menuRes] = await Promise.all([
      fetch('/msx/start.json', { cache: 'no-store', headers: { Accept: 'application/json' } }),
      fetch('/msx/menu.json', { cache: 'no-store', headers: { Accept: 'application/json' } }),
    ]);

    const corsHeader = startRes.headers.get('access-control-allow-origin');
    const startOk = startRes.ok;
    const menuOk = menuRes.ok;

    if (!startOk || !menuOk) {
      return {
        ok: false,
        startOk,
        menuOk,
        corsHeader,
        menuItemCount: 0,
        version: null,
        message: `MSX check failed (start.json: HTTP ${startRes.status}, menu.json: HTTP ${menuRes.status}).`,
      };
    }

    const startJson = (await startRes.json()) as { version?: string; parameter?: string };
    const menuJson = (await menuRes.json()) as { menu?: unknown[] };
    const menuItemCount = Array.isArray(menuJson.menu) ? menuJson.menu.length : 0;

    return {
      ok: true,
      startOk,
      menuOk,
      corsHeader,
      menuItemCount,
      version: startJson.version || null,
      message: `Ready for Media Station X · ${menuItemCount} menu sections${
        corsHeader ? ` · CORS: ${corsHeader}` : ''
      }.`,
    };
  } catch (err) {
    return {
      ok: false,
      startOk: false,
      menuOk: false,
      corsHeader: null,
      menuItemCount: 0,
      version: null,
      message: err instanceof Error ? err.message : 'Could not reach MSX endpoints.',
    };
  }
}
