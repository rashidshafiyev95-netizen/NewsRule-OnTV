import { MediaCommonsType, StreamScoutCategory } from '../types/news';

export interface MediaSuiteSettings {
  streamScoutDefaultCategory: StreamScoutCategory;
  streamScoutUseRelay: boolean;
  streamScoutStartMuted: boolean;
  streamScoutAutoProbe: boolean;
  mediaCommonsDefaultType: MediaCommonsType;
  mediaCommonsDefaultTopic: string;
}

export const MEDIA_SETTINGS_STORAGE_KEY = 'newsrule_media_settings_v1';
export const MEDIACOMMONS_WELCOME_KEY = 'newsrule_mediacommons_welcomed_v1';
export const STREAMSCOUT_WELCOME_KEY = 'newsrule_streamscout_welcomed_v1';

export const STREAM_SCOUT_CATEGORIES: StreamScoutCategory[] = [
  'All',
  'Verified',
  'News',
  'Science',
  'Documentary',
  'Weather',
  'Culture',
];

export const MEDIA_COMMONS_FILTERS: Array<{ id: MediaCommonsType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
];

export const MEDIA_COMMONS_TOPICS: string[] = [
  'Baku Caspian',
  'Earth from space NASA',
  'Renewable wind solar',
  'Deep ocean coral',
  'Classical orchestra',
  'Silk Road architecture',
];

export const DEFAULT_MEDIA_SETTINGS: MediaSuiteSettings = {
  streamScoutDefaultCategory: 'All',
  streamScoutUseRelay: false,
  streamScoutStartMuted: false,
  streamScoutAutoProbe: false,
  mediaCommonsDefaultType: 'all',
  mediaCommonsDefaultTopic: 'Baku Caspian',
};

export function loadMediaSettings(): MediaSuiteSettings {
  try {
    const raw = localStorage.getItem(MEDIA_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_MEDIA_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MediaSuiteSettings>;
    const cat =
      parsed.streamScoutDefaultCategory &&
      STREAM_SCOUT_CATEGORIES.includes(parsed.streamScoutDefaultCategory)
        ? parsed.streamScoutDefaultCategory
        : DEFAULT_MEDIA_SETTINGS.streamScoutDefaultCategory;
    const type =
      parsed.mediaCommonsDefaultType &&
      MEDIA_COMMONS_FILTERS.some((f) => f.id === parsed.mediaCommonsDefaultType)
        ? parsed.mediaCommonsDefaultType
        : DEFAULT_MEDIA_SETTINGS.mediaCommonsDefaultType;
    const topic =
      typeof parsed.mediaCommonsDefaultTopic === 'string' &&
      parsed.mediaCommonsDefaultTopic.trim().length > 0
        ? parsed.mediaCommonsDefaultTopic.trim().slice(0, 80)
        : DEFAULT_MEDIA_SETTINGS.mediaCommonsDefaultTopic;
    return {
      streamScoutDefaultCategory: cat,
      streamScoutUseRelay: Boolean(parsed.streamScoutUseRelay),
      streamScoutStartMuted: Boolean(parsed.streamScoutStartMuted),
      streamScoutAutoProbe: Boolean(parsed.streamScoutAutoProbe),
      mediaCommonsDefaultType: type,
      mediaCommonsDefaultTopic: topic,
    };
  } catch {
    return DEFAULT_MEDIA_SETTINGS;
  }
}

export function saveMediaSettings(next: MediaSuiteSettings): void {
  try {
    localStorage.setItem(MEDIA_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage ignore
  }
}

export function resetMediaSettings(): void {
  try {
    localStorage.removeItem(MEDIA_SETTINGS_STORAGE_KEY);
  } catch {
    // Storage ignore
  }
}
