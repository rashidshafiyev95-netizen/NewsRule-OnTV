import {
  AppReleaseEntry,
  AppVersionInfo,
  HardwareMetrics,
  HostDeviceKind,
  HostEnvironmentReport,
  HostOverrideMode,
} from '../types/news';

export const CURRENT_APP_VERSION = '2.4.0';
export const CURRENT_BUILD_DATE = '2026-12-20';
export const CURRENT_BUILD_CHANNEL: 'Stable' | 'Beta' = 'Stable';

export const APP_RELEASES: AppReleaseEntry[] = [
  {
    version: '2.4.0',
    date: '2026-12-20',
    title: 'Support Hub, Updates & Host Checker',
    highlights: [
      'Added Support & Updates center with live version checks and full release history.',
      'Added Smart TV vs. External Smart Box runtime detector with detailed signal report.',
      'Added full Device Info table with one-click diagnostics copy for troubleshooting.',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-19',
    title: 'Custom TV Pointer Cursor & Voice Control',
    highlights: [
      'Added configurable TV pointer cursor (On/Off, Speed 0.5x–2.5x, Small/Medium/Large).',
      'Added hands-free Voice Command Mic [K] with live transcript and typed fallback.',
      'Silenced Vite dev WebSocket noise when live reload is disabled.',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-16',
    title: 'Global Weather & Official Brand Identity',
    highlights: [
      'Upgraded Weather Assistant with live Open-Meteo data across 20+ featured countries and global search.',
      'Integrated official NewsRule TV logo across header, startup slate, ambient mode, and browser tab icon.',
      'Added Broadcast Time Zone and Kelvin (K) temperature unit preferences.',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-12',
    title: 'Hardware Detector & Expanded Settings',
    highlights: [
      'Improved hardware auto-detection with WebGL cleanup, physical DPR resolution, and live FPS probe.',
      'Added General, Display & Saver, Language & Region, Parental Controls, Audio & Voice, and System tabs.',
      'Added Gemini quota cooldown circuit breaker for reliable news and weather loading.',
    ],
  },
];

const HOST_OVERRIDE_KEY = 'newsrule_host_override_v1';

export function getHostOverrideMode(): HostOverrideMode {
  if (typeof window === 'undefined') return 'AUTO';
  try {
    const raw = localStorage.getItem(HOST_OVERRIDE_KEY);
    if (raw === 'SMART_TV' || raw === 'EXTERNAL_SMART_BOX' || raw === 'AUTO') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'AUTO';
}

export function setHostOverrideMode(mode: HostOverrideMode): void {
  try {
    localStorage.setItem(HOST_OVERRIDE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

function getKindMeta(kind: HostDeviceKind): { label: string; summary: string } {
  switch (kind) {
    case 'EXTERNAL_SMART_BOX':
      return {
        label: 'External Smart Box / Dongle',
        summary: 'Running on a plug-in streaming box, stick, or set-top box connected via HDMI.',
      };
    case 'SMART_TV':
      return {
        label: 'Built-in Smart TV',
        summary: 'Running directly inside a television’s integrated Smart TV operating system.',
      };
    case 'MOBILE_TABLET':
      return {
        label: 'Mobile / Tablet Browser',
        summary: 'Running on a handheld phone or tablet screen rather than a TV or external box.',
      };
    default:
      return {
        label: 'Desktop / Laptop Browser',
        summary: 'Running in a standard computer browser (simulated TV preview mode).',
      };
  }
}

const EXTERNAL_BOX_PATTERNS: Array<{ pattern: RegExp; model: string }> = [
  { pattern: /\bAFT(M|S|T|B|KM|KA|SS|MM|GA|SO|DEC|EU|R)\w*/i, model: 'Amazon Fire TV Box / Stick' },
  { pattern: /SHIELD Android TV|NVIDIA SHIELD/i, model: 'NVIDIA Shield TV Box' },
  { pattern: /MIBOX|MiTV-AX|Mi Box/i, model: 'Xiaomi Mi Box' },
  { pattern: /Chromecast|CrKey/i, model: 'Chromecast / Google TV Dongle' },
  { pattern: /AppleTV|Apple TV/i, model: 'Apple TV Set-Top Box' },
  { pattern: /Roku|RokuBrowser/i, model: 'Roku Streaming Box / Stick' },
  { pattern: /Nexus Player|ADT-\d/i, model: 'Google Android TV Reference Box' },
  { pattern: /\b(MXQ|X96|H96|TX3|TX6|A95X|HK1|T95|GT-King|Beelink|Mecool)\b/i, model: 'Android TV External Box' },
  { pattern: /Amlogic|S905|S912|S922|Rockchip|RK3[235]\d\d|STB|Set-Top|SetTop/i, model: 'External Set-Top / HDMI Box' },
  { pattern: /onn\.\s*4K|onn\s+TV|Kinhank|Homatics|Formuler/i, model: 'External Android TV Box' },
];

const BUILTIN_SMART_TV_PATTERNS: Array<{ pattern: RegExp; model: string }> = [
  { pattern: /Tizen/i, model: 'Samsung Tizen Smart TV' },
  { pattern: /Web0S|webOS|NetCast/i, model: 'LG webOS Smart TV' },
  { pattern: /BRAVIA/i, model: 'Sony BRAVIA Smart TV' },
  { pattern: /VIDAA|Hisense/i, model: 'Hisense VIDAA Smart TV' },
  { pattern: /Viera|Panasonic/i, model: 'Panasonic Smart TV' },
  { pattern: /PhilipsTV|NetTV/i, model: 'Philips Smart TV' },
  { pattern: /AQUOS|Sharp/i, model: 'Sharp AQUOS Smart TV' },
  { pattern: /SMART-TV|SmartTV|HbbTV|Opera TV|Maple/i, model: 'Integrated Smart TV Browser' },
  { pattern: /Android TV|GoogleTV/i, model: 'Android TV / Google TV Display' },
];

/**
 * Checks whether NewsRule TV is running on an external smart box / HDMI stick,
 * a built-in Smart TV, or a standard desktop/mobile browser.
 */
export function detectHostEnvironment(
  specs: HardwareMetrics,
  overrideMode?: HostOverrideMode
): HostEnvironmentReport {
  const ua = specs.userAgent || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const manualOverride = overrideMode ?? getHostOverrideMode();
  const signals: string[] = [];

  let detectedKind: HostDeviceKind = 'DESKTOP';
  let detectedModel: string | undefined;
  let confidence: HostEnvironmentReport['confidence'] = 'medium';

  // 1. Check explicit external smart box / HDMI dongle signatures first
  const boxHit = EXTERNAL_BOX_PATTERNS.find((entry) => entry.pattern.test(ua));
  if (boxHit) {
    detectedKind = 'EXTERNAL_SMART_BOX';
    detectedModel = boxHit.model;
    confidence = 'high';
    signals.push(`Matched external box signature: ${boxHit.model}`);
  } else {
    // 2. Check built-in Smart TV OS signatures
    const tvHit = BUILTIN_SMART_TV_PATTERNS.find((entry) => entry.pattern.test(ua));
    if (tvHit) {
      // Secondary heuristic: generic "Android TV" paired with external HDMI GPU / dongle traits
      if (/Amlogic|VideoCore|PowerVR/i.test(specs.gpuRenderer || '') && /Android TV/i.test(ua) && !/BRAVIA|Hisense|TCL|Philips|Sony/i.test(ua)) {
        detectedKind = 'EXTERNAL_SMART_BOX';
        detectedModel = 'Android TV Box (SoC Signature)';
        confidence = 'medium';
        signals.push(`Android TV paired with box SoC GPU (${specs.gpuRenderer})`);
      } else {
        detectedKind = 'SMART_TV';
        detectedModel = tvHit.model;
        confidence = 'high';
        signals.push(`Matched Smart TV OS signature: ${tvHit.model}`);
      }
    } else if (/Mobi|iPhone|iPad|iPod|Android/i.test(ua)) {
      const touchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
      const isLargeScreen =
        typeof window !== 'undefined' &&
        Math.max(window.screen?.width || 0, window.screen?.height || 0) >= 1000;
      if (isLargeScreen && !/iPad/i.test(ua) && /Android/i.test(ua) && touchPoints === 0) {
        detectedKind = 'EXTERNAL_SMART_BOX';
        detectedModel = 'Android Non-Touch Display Box';
        confidence = 'low';
        signals.push('Android OS with large display and zero touch input points');
      } else {
        detectedKind = 'MOBILE_TABLET';
        confidence = 'high';
        signals.push('Mobile/tablet user-agent detected');
      }
    } else {
      detectedKind = 'DESKTOP';
      confidence = 'high';
      signals.push(`Standard browser runtime (${specs.platformLabel})`);
    }
  }

  // Add corroborating hardware & input signals
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  signals.push(`Input mode: ${maxTouch > 0 ? `Touch (${maxTouch} pts)` : 'Remote / Pointer (0 touch pts)'}`);
  signals.push(`Panel: ${specs.screenRes} (Physical ${specs.physicalRes}, ${specs.devicePixelRatio}x DPR)`);

  if (typeof window !== 'undefined' && window.matchMedia) {
    const isHdr = window.matchMedia('(dynamic-range: high)').matches;
    const isP3 = window.matchMedia('(color-gamut: p3)').matches;
    signals.push(`Display capabilities: ${isHdr ? 'HDR' : 'SDR'} · ${isP3 ? 'Wide P3' : 'sRGB'}`);
  }

  if (specs.gpuRenderer) {
    signals.push(`GPU: ${specs.gpuRenderer.slice(0, 64)}`);
  }

  if (manualOverride !== 'AUTO') {
    signals.push(`Manual host override active: ${manualOverride === 'EXTERNAL_SMART_BOX' ? 'External Smart Box' : 'Built-in Smart TV'}`);
  }

  const effectiveKind: HostDeviceKind =
    manualOverride === 'AUTO' ? detectedKind : manualOverride;
  const meta = getKindMeta(effectiveKind);

  return {
    kind: effectiveKind,
    detectedKind,
    label: meta.label,
    detectedModel: manualOverride === 'AUTO' ? detectedModel : undefined,
    summary: meta.summary,
    confidence: manualOverride === 'AUTO' ? confidence : 'high',
    signals,
    manualOverride,
    checkedAt: new Date().toISOString(),
  };
}

export async function checkForAppUpdate(): Promise<AppVersionInfo> {
  const localFallback: AppVersionInfo = {
    currentVersion: CURRENT_APP_VERSION,
    latestVersion: CURRENT_APP_VERSION,
    buildDate: CURRENT_BUILD_DATE,
    buildChannel: CURRENT_BUILD_CHANNEL,
    updateAvailable: false,
    releases: APP_RELEASES,
    checkedAt: new Date().toISOString(),
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  };

  try {
    const res = await fetch('/api/app/version', { cache: 'no-store' });
    if (!res.ok) return localFallback;
    const data = (await res.json()) as Partial<AppVersionInfo>;
    const latest = typeof data.latestVersion === 'string' ? data.latestVersion : CURRENT_APP_VERSION;
    return {
      currentVersion: CURRENT_APP_VERSION,
      latestVersion: latest,
      buildDate: typeof data.buildDate === 'string' ? data.buildDate : CURRENT_BUILD_DATE,
      buildChannel: data.buildChannel === 'Beta' ? 'Beta' : 'Stable',
      updateAvailable: compareSemver(latest, CURRENT_APP_VERSION) > 0,
      releases:
        Array.isArray(data.releases) && data.releases.length > 0 ? data.releases : APP_RELEASES,
      checkedAt: new Date().toISOString(),
      online: true,
    };
  } catch {
    return { ...localFallback, online: false };
  }
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export interface StorageEstimateInfo {
  supported: boolean;
  usageMb?: number;
  quotaMb?: number;
  localKeysCount: number;
}

export async function getStorageEstimateInfo(): Promise<StorageEstimateInfo> {
  let localKeysCount = 0;
  try {
    localKeysCount = localStorage.length;
  } catch {
    localKeysCount = 0;
  }

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        supported: true,
        usageMb: typeof est.usage === 'number' ? Math.round((est.usage / (1024 * 1024)) * 100) / 100 : undefined,
        quotaMb: typeof est.quota === 'number' ? Math.round(est.quota / (1024 * 1024)) : undefined,
        localKeysCount,
      };
    } catch {
      // Ignore estimate failure
    }
  }
  return { supported: false, localKeysCount };
}
