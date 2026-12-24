export type DeviceProfile = 'LEGACY_LITE' | 'MODERN_RICH';

export type ProfileOverride = 'AUTO' | 'LEGACY' | 'MODERN';
export type ProfileMode = ProfileOverride;

export interface HardwareMetrics {
  totalRamGb: number;
  ramSource: 'deviceMemory' | 'heapEstimate' | 'fallback';
  ramIsCapped: boolean;
  cpuCores: number;
  screenRes: string;
  physicalRes: string;
  devicePixelRatio: number;
  fps: number;
  fpsMeasured: boolean;
  isLowSpec: boolean;
  detectedProfile: DeviceProfile;
  classificationReasons: string[];
  softwareGpu: boolean;
  userAgent: string;
  gpuRenderer?: string;
  platformLabel: string;
  networkType?: string;
}

export type NewsCategory =
  | 'All'
  | 'Breaking'
  | 'Weather'
  | 'World'
  | 'Tech & AI'
  | 'Markets'
  | 'Science'
  | 'Sports'
  | 'Entertainment';

export interface NewsArticle {
  id: string;
  channelNumber: number;
  title: string;
  category: NewsCategory;
  aiSummary: string[];
  fullContent: string;
  source: string;
  timestamp: string;
  readTime: string;
  imageUrl: string;
  isBreaking?: boolean;
  priorityScore: number;
  tags: string[];
}

export interface SecurityState {
  flagSecureEnforced: boolean;
  antiCopyActive: boolean;
  windowBlurred: boolean;
  lastViolation: string | null;
  violationCount: number;
  showTerms: boolean;
  termsAccepted: boolean;
}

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

export type RegionEdition =
  | 'Global'
  | 'Caucasus & Caspian'
  | 'Europe'
  | 'Americas'
  | 'Asia-Pacific'
  | 'Middle East';

export type TemperatureUnit = 'C' | 'F' | 'K';
export type TimeFormat = '24h' | '12h';
export type TimeZoneSetting = 'auto' | string;
export type TextScale = 'standard' | 'large';

export interface ParentalControlSettings {
  enabled: boolean;
  pin: string;
  hideBreaking: boolean;
  lockStreamScout: boolean;
  lockMediaCommons: boolean;
}

export interface WeatherLocation {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
  windLabel?: string;
  regionLabel?: string;
}

export interface WeatherForecastDay {
  dayOffset: number;
  dayName: string;
  date?: string;
  tempMax: number;
  tempMin: number;
  windKmh: number;
  precipProbPct?: number;
  weatherCode?: number;
  condition: string;
}

export interface WeatherReport {
  location: WeatherLocation;
  temp: number;
  apparentTemp?: number;
  humidity: number;
  windKmh: number;
  pressureHpa: number;
  condition: string;
  summary: string[];
  forecast: WeatherForecastDay[];
  isLive?: boolean;
  updatedAt?: string;
}

export type CursorSize = 'small' | 'medium' | 'large';

export interface CursorSettings {
  enabled: boolean;
  speed: number; // 0.5x to 2.5x sensitivity multiplier
  size: CursorSize;
}

export type HostDeviceKind =
  | 'SMART_TV'
  | 'EXTERNAL_SMART_BOX'
  | 'DESKTOP'
  | 'MOBILE_TABLET';

export type HostOverrideMode = 'AUTO' | 'SMART_TV' | 'EXTERNAL_SMART_BOX';

export interface HostEnvironmentReport {
  kind: HostDeviceKind;
  detectedKind: HostDeviceKind;
  label: string;
  detectedModel?: string;
  summary: string;
  confidence: 'high' | 'medium' | 'low';
  signals: string[];
  manualOverride: HostOverrideMode;
  checkedAt: string;
}

export interface AppReleaseEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export interface AppVersionInfo {
  currentVersion: string;
  latestVersion: string;
  buildId?: string;
  currentBuildId?: string;
  buildDate: string;
  buildChannel: 'Stable' | 'Beta';
  updateAvailable: boolean;
  updateReason?: string;
  status?: 'up-to-date' | 'update-available' | 'offline' | 'server-error';
  source?: 'server-api' | 'static-manifest' | 'local-fallback';
  releases: AppReleaseEntry[];
  checkedAt?: string;
  lastCheckedAt?: string;
  errorDetail?: string;
  online: boolean;
}

export interface CustomThemeSettings {
  enabled: boolean;
  imageUrl: string;
  title: string;
  source: 'builtin' | 'mediacommons' | 'upload';
  dimOpacity: number;
  blurPx: number;
  baseTone: 'dark' | 'light';
  updatedAt: string;
}
