export interface SearchEngineOption {
  id: string;
  name: string;
  shortLabel: string;
  urlTemplate: string; // contains %s; empty for built-in in-app search
  isCustom?: boolean;
  isBuiltIn?: boolean;
}

export interface BrowserSettings {
  defaultEngineId: string;
  customEngines: SearchEngineOption[];
  startupMode: 'newtab' | 'restore';
  defaultPageMode: 'reader' | 'live';
  saveHistory: boolean;
  showBookmarksBar: boolean;
  defaultZoom: number;
}

export const SETTINGS_KEY = 'newsrule_browser_settings_v1';

export const BUILT_IN_ENGINES: SearchEngineOption[] = [
  { id: 'builtin', name: 'NewsRule Built-In', shortLabel: 'Built-In', urlTemplate: '', isBuiltIn: true },
  { id: 'google', name: 'Google', shortLabel: 'G', urlTemplate: 'https://www.google.com/search?q=%s' },
  { id: 'duckduckgo', name: 'DuckDuckGo', shortLabel: 'DDG', urlTemplate: 'https://duckduckgo.com/?q=%s' },
  { id: 'bing', name: 'Bing', shortLabel: 'B', urlTemplate: 'https://www.bing.com/search?q=%s' },
  { id: 'brave', name: 'Brave Search', shortLabel: 'Br', urlTemplate: 'https://search.brave.com/search?q=%s' },
  { id: 'yahoo', name: 'Yahoo', shortLabel: 'Y!', urlTemplate: 'https://search.yahoo.com/search?p=%s' },
  { id: 'yandex', name: 'Yandex', shortLabel: 'Ya', urlTemplate: 'https://yandex.com/search/?text=%s' },
  { id: 'ecosia', name: 'Ecosia', shortLabel: 'Ec', urlTemplate: 'https://www.ecosia.org/search?q=%s' },
  { id: 'wikipedia', name: 'Wikipedia', shortLabel: 'W', urlTemplate: 'https://en.wikipedia.org/w/index.php?search=%s' },
];

export const DEFAULT_SETTINGS: BrowserSettings = {
  defaultEngineId: 'builtin',
  customEngines: [],
  startupMode: 'newtab',
  defaultPageMode: 'reader',
  saveHistory: true,
  showBookmarksBar: true,
  defaultZoom: 100,
};

export function sanitizeHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function loadSettings(): BrowserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BrowserSettings>;
    const customEngines = Array.isArray(parsed.customEngines)
      ? parsed.customEngines.filter(
          (e): e is SearchEngineOption =>
            Boolean(
              e &&
                typeof e.id === 'string' &&
                typeof e.name === 'string' &&
                typeof e.urlTemplate === 'string' &&
                e.urlTemplate.includes('%s') &&
                sanitizeHttpUrl(e.urlTemplate.replace('%s', 'test'))
            )
        )
      : [];
    return {
      defaultEngineId: typeof parsed.defaultEngineId === 'string' ? parsed.defaultEngineId : 'builtin',
      customEngines,
      startupMode: parsed.startupMode === 'restore' ? 'restore' : 'newtab',
      defaultPageMode: parsed.defaultPageMode === 'live' ? 'live' : 'reader',
      saveHistory: typeof parsed.saveHistory === 'boolean' ? parsed.saveHistory : true,
      showBookmarksBar: typeof parsed.showBookmarksBar === 'boolean' ? parsed.showBookmarksBar : true,
      defaultZoom:
        typeof parsed.defaultZoom === 'number' && parsed.defaultZoom >= 80 && parsed.defaultZoom <= 150
          ? parsed.defaultZoom
          : 100,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: BrowserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Storage ignore
  }
}

export function getActiveSearchEngine(settings: BrowserSettings): SearchEngineOption {
  return (
    [...BUILT_IN_ENGINES, ...settings.customEngines].find(
      (e) => e.id === settings.defaultEngineId
    ) || BUILT_IN_ENGINES[0]
  );
}
