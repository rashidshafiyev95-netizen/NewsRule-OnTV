import { TemperatureUnit, TimeFormat } from '../types/news';

export interface TimeZoneOption {
  id: string;
  label: string;
  offsetHint: string;
}

export const TIME_ZONE_OPTIONS: TimeZoneOption[] = [
  { id: 'auto', label: 'Device Local (Auto)', offsetHint: 'System' },
  { id: 'UTC', label: 'UTC / Coordinated', offsetHint: 'UTC+0' },
  { id: 'Asia/Baku', label: 'Baku', offsetHint: 'UTC+4' },
  { id: 'Europe/London', label: 'London', offsetHint: 'GMT/BST' },
  { id: 'Europe/Paris', label: 'Paris / Berlin', offsetHint: 'CET' },
  { id: 'Europe/Istanbul', label: 'Istanbul', offsetHint: 'UTC+3' },
  { id: 'Asia/Dubai', label: 'Dubai', offsetHint: 'UTC+4' },
  { id: 'Asia/Singapore', label: 'Singapore', offsetHint: 'UTC+8' },
  { id: 'Asia/Shanghai', label: 'Shanghai', offsetHint: 'UTC+8' },
  { id: 'Asia/Tokyo', label: 'Tokyo', offsetHint: 'UTC+9' },
  { id: 'Australia/Sydney', label: 'Sydney', offsetHint: 'AEST' },
  { id: 'America/New_York', label: 'New York', offsetHint: 'ET' },
  { id: 'America/Chicago', label: 'Chicago', offsetHint: 'CT' },
  { id: 'America/Los_Angeles', label: 'Los Angeles', offsetHint: 'PT' },
  { id: 'America/Sao_Paulo', label: 'São Paulo', offsetHint: 'BRT' },
];

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz === 'auto') return true;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getResolvedTimeZoneName(tz: string): string {
  if (!tz || tz === 'auto') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
    } catch {
      return 'Local';
    }
  }
  return tz;
}

export function getShortTimeZoneAbbr(tz: string, date: Date = new Date()): string {
  try {
    const resolved = tz && tz !== 'auto' ? tz : undefined;
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: resolved,
      timeZoneName: 'short',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName');
    return tzPart?.value || '';
  } catch {
    return '';
  }
}

export function formatClockTime(
  date: Date,
  timeFormat: TimeFormat,
  timeZone: string,
  includeSeconds: boolean = true
): string {
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: timeFormat === '12h',
    ...(timeZone && timeZone !== 'auto' ? { timeZone } : {}),
  };

  try {
    return date.toLocaleTimeString([], options);
  } catch {
    const fallbackOptions: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? { second: '2-digit' } : {}),
      hour12: timeFormat === '12h',
    };
    return date.toLocaleTimeString([], fallbackOptions);
  }
}

export function formatLocalizedDate(
  date: Date,
  locale: string,
  dateOptions: Intl.DateTimeFormatOptions,
  timeZone: string
): string {
  const options: Intl.DateTimeFormatOptions = {
    ...dateOptions,
    ...(timeZone && timeZone !== 'auto' ? { timeZone } : {}),
  };

  try {
    return date.toLocaleDateString(locale, options);
  } catch {
    try {
      return date.toLocaleDateString(undefined, options);
    } catch {
      return date.toLocaleDateString(undefined, dateOptions);
    }
  }
}

export function formatTemperature(celsius: number | string, unit: TemperatureUnit): string {
  const num = typeof celsius === 'number' ? celsius : parseFloat(String(celsius));
  if (Number.isNaN(num)) {
    return unit === 'K' ? `${celsius} K` : `${celsius}°${unit}`;
  }
  if (unit === 'F') {
    return `${Math.round((num * 9) / 5 + 32)}°F`;
  }
  if (unit === 'K') {
    return `${Math.round(num + 273.15)} K`;
  }
  return `${Math.round(num)}°C`;
}
