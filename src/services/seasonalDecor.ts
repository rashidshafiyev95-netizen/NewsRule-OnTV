import { TimeZoneSetting } from '../types/news';

export type SeasonId = 'new-year' | 'winter' | 'spring' | 'summer' | 'autumn';
export type SeasonMode = 'auto' | 'off' | SeasonId;

export const SEASON_MODE_STORAGE_KEY = 'newsrule_season_mode_v1';
const LEGACY_NEW_YEAR_STORAGE_KEY = 'newsrule_newyear_2027_decor_v1';

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  tagline: string;
  shortDesc: string;
}

export const SEASON_META: Record<SeasonId, SeasonMeta> = {
  'new-year': {
    id: 'new-year',
    label: 'New Year',
    tagline: 'Festive countdown & golden sparkles',
    shortDesc: 'Dec 28 – Jan 3',
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    tagline: 'Frosty silver hairline & snow flecks',
    shortDesc: 'Dec – Feb',
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    tagline: 'Blossom rose & fresh green accents',
    shortDesc: 'Mar – May',
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    tagline: 'Warm solar gold & horizon cyan',
    shortDesc: 'Jun – Aug',
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    tagline: 'Copper, amber & maple flecks',
    shortDesc: 'Sep – Nov',
  },
};

export const SEASON_MODE_OPTIONS: Array<{
  id: SeasonMode;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'Auto Season', hint: 'Matches today’s date' },
  { id: 'off', label: 'Off', hint: 'No seasonal decor' },
  { id: 'new-year', label: 'New Year', hint: 'Countdown & fireworks' },
  { id: 'winter', label: 'Winter', hint: 'Frost & snow flecks' },
  { id: 'spring', label: 'Spring', hint: 'Fresh blossom accents' },
  { id: 'summer', label: 'Summer', hint: 'Solar gold shimmer' },
  { id: 'autumn', label: 'Autumn', hint: 'Copper & amber warmth' },
];

export function getCalendarPartsInZone(now: Date, timeZone: TimeZoneSetting) {
  try {
    const resolved =
      timeZone && timeZone !== 'auto'
        ? timeZone
        : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: resolved,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
    return {
      year: get('year'),
      month: get('month'),
      day: get('day'),
      hour: get('hour') % 24,
      minute: get('minute'),
      second: get('second'),
    };
  } catch {
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      second: now.getSeconds(),
    };
  }
}

export function detectSeasonForDate(now: Date, timeZone: TimeZoneSetting): SeasonId {
  const { month, day } = getCalendarPartsInZone(now, timeZone);

  // Holiday override around New Year's Eve & New Year's Day
  if ((month === 12 && day >= 28) || (month === 1 && day <= 3)) {
    return 'new-year';
  }
  if (month === 12 || month === 1 || month === 2) {
    return 'winter';
  }
  if (month >= 3 && month <= 5) {
    return 'spring';
  }
  if (month >= 6 && month <= 8) {
    return 'summer';
  }
  return 'autumn';
}

export function resolveActiveSeason(
  mode: SeasonMode,
  now: Date,
  timeZone: TimeZoneSetting
): SeasonId | null {
  if (mode === 'off') return null;
  if (mode === 'auto') return detectSeasonForDate(now, timeZone);
  return mode;
}

export function loadSeasonMode(): SeasonMode {
  try {
    const raw = localStorage.getItem(SEASON_MODE_STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'off' ||
      raw === 'new-year' ||
      raw === 'winter' ||
      raw === 'spring' ||
      raw === 'summer' ||
      raw === 'autumn'
    ) {
      return raw;
    }
    const legacy = localStorage.getItem(LEGACY_NEW_YEAR_STORAGE_KEY);
    if (legacy === 'false') return 'off';
  } catch {
    // Storage ignore
  }
  return 'auto';
}

export function saveSeasonMode(mode: SeasonMode): void {
  try {
    localStorage.setItem(SEASON_MODE_STORAGE_KEY, mode);
    localStorage.setItem(LEGACY_NEW_YEAR_STORAGE_KEY, mode === 'off' ? 'false' : 'true');
  } catch {
    // Storage ignore
  }
}
