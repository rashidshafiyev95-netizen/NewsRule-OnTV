import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  History,
  Home,
  Loader2,
  Lock,
  Minus,
  Monitor,
  MoreVertical,
  Pin,
  PinOff,
  Plus,
  RotateCw,
  Search,
  Settings,
  Star,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppLanguage } from '../services/i18n';
import { soundFx } from '../services/soundFx';
import { speechAnchor } from '../services/speechAnchor';
import {
  BUILT_IN_ENGINES,
  BrowserSettings,
  DEFAULT_SETTINGS,
  SearchEngineOption,
  loadSettings,
  sanitizeHttpUrl,
  saveSettings,
} from '../services/browserSettings';

interface BrowserSearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  source: string;
}

interface BrowserReaderPage {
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

interface BrowserEntry {
  kind: 'home' | 'search' | 'page';
  target: string;
  title: string;
  mode: 'reader' | 'live';
}

interface BrowserTab {
  id: string;
  history: BrowserEntry[];
  historyIndex: number;
  pinned?: boolean;
}

interface SavedBookmark {
  url: string;
  title: string;
  addedAt: string;
}

interface HistoryRecord {
  url: string;
  title: string;
  visitedAt: string;
}

interface ReadingListItem {
  url: string;
  title: string;
  siteName: string;
  savedAt: string;
  page: BrowserReaderPage;
}

interface InternetBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
}

const BOOKMARKS_KEY = 'newsrule_browser_bookmarks_v1';
const HISTORY_KEY = 'newsrule_browser_history_v1';
const READING_LIST_KEY = 'newsrule_browser_reading_list_v1';
const TABS_KEY = 'newsrule_browser_tabs_v1';

const QUICK_SITES: Array<{ title: string; url: string; subtitle: string; mode: 'reader' | 'live' }> = [
  { title: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', subtitle: 'Free encyclopedia', mode: 'live' },
  { title: 'OpenStreetMap', url: 'https://www.openstreetmap.org', subtitle: 'Interactive world map', mode: 'live' },
  { title: 'Internet Archive', url: 'https://archive.org', subtitle: 'Books, films & web', mode: 'live' },
  { title: 'NASA', url: 'https://www.nasa.gov', subtitle: 'Space news & missions', mode: 'reader' },
  { title: 'NPR Text Only', url: 'https://text.npr.org', subtitle: 'Lightweight world news', mode: 'reader' },
  { title: 'BBC News', url: 'https://www.bbc.com/news', subtitle: 'Global headlines', mode: 'reader' },
  { title: 'Wikimedia Commons', url: 'https://commons.wikimedia.org/wiki/Main_Page', subtitle: 'Open media library', mode: 'live' },
  { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/', subtitle: 'Web learning docs', mode: 'reader' },
];

const DEFAULT_BOOKMARKS: SavedBookmark[] = [
  { url: 'https://en.wikipedia.org/wiki/Main_Page', title: 'Wikipedia', addedAt: '2026-01-01T00:00:00.000Z' },
  { url: 'https://text.npr.org', title: 'NPR Text News', addedAt: '2026-01-01T00:00:00.000Z' },
  { url: 'https://www.nasa.gov', title: 'NASA', addedAt: '2026-01-01T00:00:00.000Z' },
  { url: 'https://www.openstreetmap.org', title: 'OpenStreetMap', addedAt: '2026-01-01T00:00:00.000Z' },
];

function buildSearchUrl(engine: SearchEngineOption, query: string): string | null {
  if (!engine.urlTemplate) return null;
  const candidate = engine.urlTemplate.replace('%s', encodeURIComponent(query.trim()));
  return sanitizeHttpUrl(candidate);
}

function classifyOmniboxInput(raw: string): { kind: 'home' | 'search' | 'page'; target: string } {
  const value = raw.trim();
  if (!value) return { kind: 'home', target: '' };

  if (/^https?:\/\//i.test(value)) {
    const safe = sanitizeHttpUrl(value);
    return safe ? { kind: 'page', target: safe } : { kind: 'search', target: value };
  }

  const looksLikeDomain =
    !/\s/.test(value) &&
    /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(value) &&
    !/^\./.test(value);

  if (looksLikeDomain) {
    const safe = sanitizeHttpUrl(`https://${value}`);
    if (safe) return { kind: 'page', target: safe };
  }

  return { kind: 'search', target: value };
}

function createHomeTab(): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    history: [{ kind: 'home', target: '', title: 'New Tab', mode: 'reader' }],
    historyIndex: 0,
    pinned: false,
  };
}

function loadInitialTabs(startupMode: 'newtab' | 'restore'): BrowserTab[] {
  if (startupMode === 'restore') {
    try {
      const raw = localStorage.getItem(TABS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BrowserTab[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter(
            (t) =>
              t &&
              typeof t.id === 'string' &&
              Array.isArray(t.history) &&
              t.history.length > 0 &&
              typeof t.historyIndex === 'number'
          );
          if (valid.length > 0) return valid.slice(0, 12);
        }
      }
    } catch {
      // Fall back to fresh home tab
    }
  }
  return [createHomeTab()];
}

function loadBookmarks(): SavedBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_BOOKMARKS;
    return parsed
      .filter((b): b is SavedBookmark => Boolean(b && typeof b.url === 'string' && sanitizeHttpUrl(b.url)))
      .slice(0, 40);
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((h): h is HistoryRecord => Boolean(h && typeof h.url === 'string' && sanitizeHttpUrl(h.url)))
      .slice(0, 60);
  } catch {
    return [];
  }
}

function loadReadingList(): ReadingListItem[] {
  try {
    const raw = localStorage.getItem(READING_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ReadingListItem =>
          Boolean(item && typeof item.url === 'string' && sanitizeHttpUrl(item.url) && item.page)
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function renderHighlightedSegments(
  text: string,
  query: string,
  startOffset: number,
  activeIdx: number
): { nodes: React.ReactNode; nextOffset: number } {
  const q = query.trim();
  if (!q) return { nodes: text, nextOffset: startOffset };
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  let cursor = startOffset;
  const nodes = parts.map((part, i) => {
    if (part.toLowerCase() === q.toLowerCase()) {
      const isActive = cursor === activeIdx;
      cursor++;
      return (
        <mark
          key={i}
          data-find-active={isActive ? 'true' : undefined}
          className={
            isActive
              ? 'bg-orange-500 text-white rounded-sm px-0.5 font-semibold'
              : 'bg-amber-300/90 text-zinc-950 rounded-sm px-0.5'
          }
        >
          {part}
        </mark>
      );
    }
    return part;
  });
  return { nodes, nextOffset: cursor };
}

function countQueryMatches(text: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const lower = text.toLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = lower.indexOf(q, pos)) !== -1) {
    count++;
    pos += q.length;
  }
  return count;
}

export const InternetBrowserModal: React.FC<InternetBrowserModalProps> = ({
  isOpen,
  onClose,
  language,
}) => {
  const [settings, setSettings] = useState<BrowserSettings>(() => loadSettings());
  const [tabs, setTabs] = useState<BrowserTab[]>(() => loadInitialTabs(loadSettings().startupMode));
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [omniboxText, setOmniboxText] = useState<string>('');
  const [omniboxFocused, setOmniboxFocused] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(() => loadBookmarks());
  const [historyList, setHistoryList] = useState<HistoryRecord[]>(() => loadHistory());
  const [readingList, setReadingList] = useState<ReadingListItem[]>(() => loadReadingList());

  const [sidePanel, setSidePanel] = useState<'none' | 'history' | 'reading' | 'settings'>('none');
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [showSiteInfo, setShowSiteInfo] = useState<boolean>(false);
  const [showEnginePicker, setShowEnginePicker] = useState<boolean>(false);
  const [showFindBar, setShowFindBar] = useState<boolean>(false);
  const [findQuery, setFindQuery] = useState<string>('');
  const [activeMatchIdx, setActiveMatchIdx] = useState<number>(0);
  const [zoomPercent, setZoomPercent] = useState<number>(() => loadSettings().defaultZoom);
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [showNewTabEnginePicker, setShowNewTabEnginePicker] = useState<boolean>(false);

  // Add custom search engine form inside Settings
  const [customEngineName, setCustomEngineName] = useState<string>('');
  const [customEngineUrl, setCustomEngineUrl] = useState<string>('');
  const [customEngineError, setCustomEngineError] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readerPage, setReaderPage] = useState<BrowserReaderPage | null>(null);
  const [searchResults, setSearchResults] = useState<BrowserSearchResult[]>([]);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const omniboxRef = useRef<HTMLInputElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const newTabEngineRef = useRef<HTMLDivElement | null>(null);
  const viewportScrollRef = useRef<HTMLDivElement | null>(null);
  const readingListRef = useRef<ReadingListItem[]>(readingList);
  const openOfflinePageRef = useRef<BrowserReaderPage | null>(null);
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    readingListRef.current = readingList;
  }, [readingList]);

  const allSearchEngines = useMemo(
    () => [...BUILT_IN_ENGINES, ...settings.customEngines],
    [settings.customEngines]
  );

  const activeEngine = useMemo(
    () => allSearchEngines.find((e) => e.id === settings.defaultEngineId) || BUILT_IN_ENGINES[0],
    [allSearchEngines, settings.defaultEngineId]
  );

  const updateSettings = useCallback((patch: Partial<BrowserSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // Persist open tabs when "Continue where you left off" is enabled
  useEffect(() => {
    if (settings.startupMode !== 'restore') return;
    try {
      localStorage.setItem(TABS_KEY, JSON.stringify(tabs.slice(0, 12)));
    } catch {
      // Storage ignore
    }
  }, [tabs, settings.startupMode]);

  useEffect(() => {
    if (!tabs.some((t) => t.id === activeTabId)) {
      setActiveTabId(tabs[0]?.id || '');
    }
  }, [tabs, activeTabId]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  const currentEntry: BrowserEntry = activeTab?.history[activeTab.historyIndex] || {
    kind: 'home',
    target: '',
    title: 'New Tab',
    mode: settings.defaultPageMode,
  };

  useEffect(() => {
    setOmniboxText(currentEntry.target);
    setShowSiteInfo(false);
    setShowMenu(false);
    setShowEnginePicker(false);
    setShowNewTabEnginePicker(false);
    setShowFindBar(false);
    setFindQuery('');
  }, [currentEntry.kind, currentEntry.target, activeTabId]);

  useEffect(() => {
    const unsub = speechAnchor.subscribe((speaking) => setIsSpeaking(speaking));
    return unsub;
  }, []);

  useEffect(() => {
    if (isOpen) {
      const fresh = loadSettings();
      setSettings(fresh);
      setZoomPercent(fresh.defaultZoom);
      setHistoryList(loadHistory());
      setReadingList(loadReadingList());
    } else {
      speechAnchor.stop();
      setShowMenu(false);
      setShowSiteInfo(false);
      setShowEnginePicker(false);
      setShowNewTabEnginePicker(false);
      setShowFindBar(false);
      setFindQuery('');
    }
  }, [isOpen]);

  // Dismiss open toolbar popovers on outside click
  useEffect(() => {
    if (!isOpen || (!showMenu && !showEnginePicker && !showSiteInfo && !showNewTabEnginePicker)) {
      return;
    }
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        (showMenu || showEnginePicker || showSiteInfo) &&
        toolbarRef.current &&
        !toolbarRef.current.contains(target)
      ) {
        setShowMenu(false);
        setShowEnginePicker(false);
        setShowSiteInfo(false);
      }
      if (
        showNewTabEnginePicker &&
        newTabEngineRef.current &&
        !newTabEngineRef.current.contains(target)
      ) {
        setShowNewTabEnginePicker(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, showMenu, showEnginePicker, showSiteInfo, showNewTabEnginePicker]);

  const handleNewTab = useCallback(() => {
    soundFx.playSelect();
    const tab = createHomeTab();
    setTabs((prev) => [...prev, tab]);
    setActiveTabId(tab.id);
    setShowMenu(false);
    setTimeout(() => omniboxRef.current?.focus(), 40);
  }, []);

  const handleReopenClosedTab = useCallback(() => {
    if (closedTabs.length === 0) return;
    soundFx.playSelect();
    const [last, ...rest] = closedTabs;
    setClosedTabs(rest);
    setTabs((prev) => [...prev, last]);
    setActiveTabId(last.id);
    setShowMenu(false);
  }, [closedTabs]);

  // Chromium keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showFindBar) {
          setShowFindBar(false);
          setFindQuery('');
        } else if (showMenu) {
          setShowMenu(false);
        } else if (showEnginePicker) {
          setShowEnginePicker(false);
        } else if (showSiteInfo) {
          setShowSiteInfo(false);
        } else if (sidePanel !== 'none') {
          setSidePanel('none');
        } else if (omniboxFocused) {
          setOmniboxFocused(false);
          omniboxRef.current?.blur();
        } else {
          soundFx.playBack();
          onClose();
        }
      } else if (mod && key === 'l') {
        e.preventDefault();
        omniboxRef.current?.focus();
        omniboxRef.current?.select();
      } else if (mod && e.shiftKey && key === 't') {
        e.preventDefault();
        handleReopenClosedTab();
      } else if (mod && key === 't') {
        e.preventDefault();
        handleNewTab();
      } else if (mod && e.shiftKey && key === 'b') {
        e.preventDefault();
        updateSettings({ showBookmarksBar: !settings.showBookmarksBar });
      } else if (mod && key === 'f') {
        e.preventDefault();
        setShowFindBar(true);
        setTimeout(() => findInputRef.current?.focus(), 30);
      } else if (mod && key === 'h') {
        e.preventDefault();
        setSidePanel((p) => (p === 'history' ? 'none' : 'history'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    isOpen,
    showFindBar,
    showMenu,
    showEnginePicker,
    showSiteInfo,
    sidePanel,
    omniboxFocused,
    settings.showBookmarksBar,
    onClose,
    handleNewTab,
    handleReopenClosedTab,
    updateSettings,
  ]);

  const saveBookmarks = useCallback((next: SavedBookmark[]) => {
    setBookmarks(next);
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {
      // Storage ignore
    }
  }, []);

  const saveReadingList = useCallback((next: ReadingListItem[]) => {
    setReadingList(next);
    try {
      localStorage.setItem(READING_LIST_KEY, JSON.stringify(next));
    } catch {
      // Storage ignore
    }
  }, []);

  const recordHistory = useCallback(
    (url: string, title: string) => {
      if (!settings.saveHistory) return;
      const safeUrl = sanitizeHttpUrl(url);
      if (!safeUrl) return;
      setHistoryList((prev) => {
        const filtered = prev.filter((item) => item.url !== safeUrl);
        const next = [
          { url: safeUrl, title: title || getHostname(safeUrl), visitedAt: new Date().toISOString() },
          ...filtered,
        ].slice(0, 60);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        } catch {
          // Storage ignore
        }
        return next;
      });
    },
    [settings.saveHistory]
  );

  const updateCurrentTabEntryTitle = useCallback(
    (tabId: string, entryTarget: string, title: string) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab;
          const idx = tab.historyIndex;
          const existing = tab.history[idx];
          if (!existing || existing.target !== entryTarget || existing.title === title) return tab;
          const updatedHistory = [...tab.history];
          updatedHistory[idx] = { ...existing, title };
          return { ...tab, history: updatedHistory };
        })
      );
    },
    []
  );

  // Load page / search results when active entry changes
  useEffect(() => {
    if (!isOpen || !activeTab) return;
    const seq = ++requestSeqRef.current;
    speechAnchor.stop();
    setErrorMsg(null);

    if (currentEntry.kind === 'home') {
      setLoading(false);
      setReaderPage(null);
      setSearchResults([]);
      return;
    }

    if (currentEntry.kind === 'search') {
      setLoading(true);
      setReaderPage(null);
      setSearchResults([]);
      fetch(`/api/browser/search?q=${encodeURIComponent(currentEntry.target)}`)
        .then(async (res) => {
          const data = (await res.json()) as {
            success?: boolean;
            results?: BrowserSearchResult[];
            error?: string;
          };
          if (seq !== requestSeqRef.current) return;
          if (!res.ok || data.success === false) {
            throw new Error(data.error || 'Search failed');
          }
          setSearchResults(Array.isArray(data.results) ? data.results : []);
        })
        .catch((err: unknown) => {
          if (seq !== requestSeqRef.current) return;
          setErrorMsg(err instanceof Error ? err.message : 'Unable to complete web search.');
        })
        .finally(() => {
          if (seq === requestSeqRef.current) setLoading(false);
        });
      return;
    }

    if (currentEntry.mode === 'live') {
      setLoading(false);
      setReaderPage(null);
      setSearchResults([]);
      recordHistory(currentEntry.target, currentEntry.title || getHostname(currentEntry.target));
      return;
    }

    // If opened directly from the Reading List, show snapshot instantly without flashing loader
    const pendingOffline = openOfflinePageRef.current;
    if (pendingOffline && pendingOffline.url === currentEntry.target) {
      openOfflinePageRef.current = null;
      setReaderPage(pendingOffline);
      setLoading(false);
      return;
    }

    // Check offline Reading List cache first if available
    const savedOffline = readingListRef.current.find((r) => r.url === currentEntry.target);
    if (savedOffline && !navigator.onLine) {
      setReaderPage(savedOffline.page);
      setLoading(false);
      return;
    }

    setLoading(true);
    setReaderPage(null);
    setSearchResults([]);
    fetch(`/api/browser/reader?url=${encodeURIComponent(currentEntry.target)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          success?: boolean;
          page?: BrowserReaderPage;
          error?: string;
        };
        if (seq !== requestSeqRef.current) return;
        if (!res.ok || !data.success || !data.page) {
          throw new Error(data.error || 'Could not extract readable content from this page.');
        }
        setReaderPage(data.page);
        updateCurrentTabEntryTitle(activeTab.id, currentEntry.target, data.page.title);
        recordHistory(data.page.finalUrl || currentEntry.target, data.page.title);
      })
      .catch((err: unknown) => {
        if (seq !== requestSeqRef.current) return;
        if (savedOffline) {
          setReaderPage(savedOffline.page);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Could not load this page.');
        }
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false);
      });
  }, [
    isOpen,
    activeTab?.id,
    activeTab?.historyIndex,
    currentEntry.kind,
    currentEntry.target,
    currentEntry.mode,
    reloadTick,
    recordHistory,
    updateCurrentTabEntryTitle,
  ]);

  const findMatchCount = useMemo(() => {
    const q = findQuery.trim();
    if (!q || !readerPage) return 0;
    return (
      countQueryMatches(readerPage.title, q) +
      countQueryMatches(readerPage.description || '', q) +
      readerPage.paragraphs.reduce((sum, p) => sum + countQueryMatches(p, q), 0)
    );
  }, [findQuery, readerPage]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [findQuery, readerPage]);

  // Scroll the active Find-in-Page match into view
  useEffect(() => {
    if (!showFindBar || !findQuery.trim() || findMatchCount === 0) return;
    const container = viewportScrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector('mark[data-find-active="true"]');
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeMatchIdx, showFindBar, findQuery, findMatchCount]);

  const suggestions = useMemo(() => {
    if (!omniboxFocused) return [];
    const q = omniboxText.trim().toLowerCase();
    if (!q) {
      return QUICK_SITES.slice(0, 5).map((s) => ({
        kind: 'site' as const,
        title: s.title,
        subtitle: s.url,
        target: s.url,
        mode: s.mode,
      }));
    }

    const items: Array<{
      kind: 'search' | 'bookmark' | 'history' | 'site';
      title: string;
      subtitle: string;
      target: string;
      mode: 'reader' | 'live';
    }> = [];

    const seen = new Set<string>();
    const addUnique = (item: typeof items[number]) => {
      if (seen.has(item.target)) return;
      seen.add(item.target);
      items.push(item);
    };

    for (const bm of bookmarks) {
      if (bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q)) {
        addUnique({ kind: 'bookmark', title: bm.title, subtitle: bm.url, target: bm.url, mode: settings.defaultPageMode });
      }
    }
    for (const h of historyList) {
      if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
        addUnique({ kind: 'history', title: h.title, subtitle: h.url, target: h.url, mode: settings.defaultPageMode });
      }
    }
    for (const s of QUICK_SITES) {
      if (s.title.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)) {
        addUnique({ kind: 'site', title: s.title, subtitle: s.url, target: s.url, mode: s.mode });
      }
    }

    const trimmed = omniboxText.trim();
    const first = {
      kind: 'search' as const,
      title: `${activeEngine.name}: "${trimmed}"`,
      subtitle: activeEngine.isBuiltIn ? 'In-app search' : `Search with ${activeEngine.name}`,
      target: trimmed,
      mode: 'reader' as const,
    };
    return [first, ...items.slice(0, 5)];
  }, [omniboxFocused, omniboxText, bookmarks, historyList, activeEngine, settings.defaultPageMode]);

  const navigateActiveTab = useCallback(
    (entry: BrowserEntry) => {
      if (!activeTab) return;
      soundFx.playSelect();
      setShowMenu(false);
      setShowSiteInfo(false);
      setShowEnginePicker(false);
      setOmniboxFocused(false);
      omniboxRef.current?.blur();
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTab.id) return tab;
          const sliced = tab.history.slice(0, tab.historyIndex + 1);
          const nextHistory = [...sliced, entry];
          return {
            ...tab,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
          };
        })
      );
    },
    [activeTab]
  );

  const handleNavigateInput = (raw: string, preferredMode?: 'reader' | 'live') => {
    const classified = classifyOmniboxInput(raw);
    const mode = preferredMode || settings.defaultPageMode;
    if (classified.kind === 'home') {
      navigateActiveTab({ kind: 'home', target: '', title: 'New Tab', mode });
    } else if (classified.kind === 'search') {
      navigateActiveTab({
        kind: 'search',
        target: classified.target,
        title: `${activeEngine.isBuiltIn ? 'Search' : activeEngine.name}: ${classified.target}`,
        mode: 'reader',
      });
    } else {
      navigateActiveTab({
        kind: 'page',
        target: classified.target,
        title: getHostname(classified.target),
        mode,
      });
    }
  };

  const handleSwitchMode = (mode: 'reader' | 'live') => {
    if (!activeTab || currentEntry.kind !== 'page' || currentEntry.mode === mode) return;
    soundFx.playFocus();
    setShowSiteInfo(false);
    setShowMenu(false);
    setTabs((prev) =>
      prev.map((tab) => {
        if (tab.id !== activeTab.id) return tab;
        const updated = [...tab.history];
        updated[tab.historyIndex] = { ...currentEntry, mode };
        return { ...tab, history: updated };
      })
    );
  };

  const handleGoBack = () => {
    if (!activeTab || activeTab.historyIndex <= 0) return;
    soundFx.playBack();
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id ? { ...tab, historyIndex: tab.historyIndex - 1 } : tab
      )
    );
  };

  const handleGoForward = () => {
    if (!activeTab || activeTab.historyIndex >= activeTab.history.length - 1) return;
    soundFx.playFocus();
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id ? { ...tab, historyIndex: tab.historyIndex + 1 } : tab
      )
    );
  };

  const handleReload = () => {
    if (!activeTab) return;
    soundFx.playFocus();
    setErrorMsg(null);
    if (currentEntry.kind === 'page' && currentEntry.mode === 'live') {
      setIframeKey((k) => k + 1);
      return;
    }
    if (currentEntry.kind === 'page' || currentEntry.kind === 'search') {
      setReloadTick((t) => t + 1);
    }
  };

  const handleCloseTab = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundFx.playBack();
    const closing = tabs.find((t) => t.id === tabId);
    if (closing && closing.history[closing.historyIndex]?.kind !== 'home') {
      setClosedTabs((prev) => [closing, ...prev].slice(0, 10));
    }
    if (tabs.length === 1) {
      const fresh = createHomeTab();
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === tabId);
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
      setActiveTabId(fallback.id);
    }
  };

  const handleDuplicateActiveTab = () => {
    if (!activeTab) return;
    soundFx.playSelect();
    const dup: BrowserTab = {
      id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      history: [...activeTab.history],
      historyIndex: activeTab.historyIndex,
      pinned: false,
    };
    setTabs((prev) => [...prev, dup]);
    setActiveTabId(dup.id);
    setShowMenu(false);
  };

  const handleTogglePinActiveTab = () => {
    if (!activeTab) return;
    soundFx.playFocus();
    setTabs((prev) =>
      [...prev.map((t) => (t.id === activeTab.id ? { ...t, pinned: !t.pinned } : t))].sort(
        (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
      )
    );
    setShowMenu(false);
  };

  const handleAddCustomEngine = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customEngineName.trim();
    const urlTemplate = customEngineUrl.trim();
    if (!name) {
      setCustomEngineError('Enter a name for the search engine.');
      return;
    }
    if (!urlTemplate.includes('%s')) {
      setCustomEngineError('Include %s where the search query goes (e.g. https://example.com/search?q=%s).');
      return;
    }
    if (!sanitizeHttpUrl(urlTemplate.replace('%s', 'test'))) {
      setCustomEngineError('Only valid http:// or https:// addresses are allowed.');
      return;
    }
    const newEngine: SearchEngineOption = {
      id: `custom-${Date.now()}`,
      name: name.slice(0, 32),
      shortLabel: name.slice(0, 2).toUpperCase(),
      urlTemplate,
      isCustom: true,
    };
    updateSettings({
      customEngines: [...settings.customEngines, newEngine],
      defaultEngineId: newEngine.id,
    });
    setCustomEngineName('');
    setCustomEngineUrl('');
    setCustomEngineError(null);
    soundFx.playSelect();
  };

  const handleRemoveCustomEngine = (id: string) => {
    const nextEngines = settings.customEngines.filter((e) => e.id !== id);
    updateSettings({
      customEngines: nextEngines,
      defaultEngineId: settings.defaultEngineId === id ? 'builtin' : settings.defaultEngineId,
    });
  };

  const safeCurrentPageUrl =
    currentEntry.kind === 'page' ? sanitizeHttpUrl(currentEntry.target) : null;
  const isHttps = Boolean(safeCurrentPageUrl && safeCurrentPageUrl.startsWith('https://'));

  const isBookmarked = Boolean(
    safeCurrentPageUrl && bookmarks.some((b) => b.url === safeCurrentPageUrl)
  );

  const isInReadingList = Boolean(
    safeCurrentPageUrl && readingList.some((r) => r.url === safeCurrentPageUrl)
  );

  const handleToggleBookmark = () => {
    if (!safeCurrentPageUrl) return;
    soundFx.playSelect();
    if (isBookmarked) {
      saveBookmarks(bookmarks.filter((b) => b.url !== safeCurrentPageUrl));
    } else {
      const title = readerPage?.title || currentEntry.title || getHostname(safeCurrentPageUrl);
      saveBookmarks([
        { url: safeCurrentPageUrl, title, addedAt: new Date().toISOString() },
        ...bookmarks,
      ].slice(0, 40));
    }
  };

  const handleToggleReadingList = () => {
    if (!readerPage || !safeCurrentPageUrl) return;
    soundFx.playSelect();
    if (isInReadingList) {
      saveReadingList(readingList.filter((r) => r.url !== safeCurrentPageUrl));
    } else {
      const entry: ReadingListItem = {
        url: safeCurrentPageUrl,
        title: readerPage.title,
        siteName: readerPage.siteName,
        savedAt: new Date().toISOString(),
        page: readerPage,
      };
      saveReadingList([entry, ...readingList.filter((r) => r.url !== safeCurrentPageUrl)].slice(0, 10));
    }
  };

  const handleToggleReadAloud = () => {
    if (!readerPage) return;
    soundFx.playSelect();
    if (isSpeaking) {
      speechAnchor.stop();
    } else {
      speechAnchor.speakArticle(
        readerPage.title,
        readerPage.description ? [readerPage.description] : [],
        readerPage.paragraphs.slice(0, 12).join('\n\n'),
        language
      );
    }
  };

  if (!isOpen) return null;

  const canGoBack = Boolean(activeTab && activeTab.historyIndex > 0);
  const canGoForward = Boolean(activeTab && activeTab.historyIndex < activeTab.history.length - 1);
  const externalActiveSearchUrl =
    currentEntry.kind === 'search' ? buildSearchUrl(activeEngine, currentEntry.target) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chromium-Style Web Browser"
      className="fixed inset-0 z-[90] flex flex-col bg-[#DEE1E6] dark:bg-[#202124] text-[#202124] dark:text-[#E8EAED]"
    >
      {/* 1. CHROMIUM TAB STRIP */}
      <div className="bg-[#DEE1E6] dark:bg-[#202124] px-2 pt-2 flex items-end justify-between gap-2 select-none">
        <div className="flex items-end gap-0.5 overflow-x-auto flex-1 min-w-0">
          {tabs.map((tab) => {
            const entry = tab.history[tab.historyIndex];
            const isActive = tab.id === activeTab?.id;
            return (
              <div
                key={tab.id}
                role="tab"
                tabIndex={0}
                aria-selected={isActive}
                title={entry?.title || 'New Tab'}
                onClick={() => {
                  soundFx.playFocus();
                  setActiveTabId(tab.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveTabId(tab.id);
                  }
                }}
                className={`group flex items-center gap-2 h-9 px-3 rounded-t-xl text-xs cursor-pointer transition-colors shrink-0 ${
                  tab.pinned ? 'w-11 justify-center px-0' : 'max-w-[220px] min-w-[120px]'
                } ${
                  isActive
                    ? 'bg-white dark:bg-[#35363A] text-[#202124] dark:text-[#E8EAED] font-medium shadow-[0_-1px_4px_rgba(0,0,0,0.06)]'
                    : 'bg-transparent hover:bg-[#CFD3D9] dark:hover:bg-[#2B2C30] text-[#4A4E54] dark:text-[#9AA0A6]'
                }`}
              >
                <Globe
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#1A73E8] dark:text-[#8AB4F8]' : 'text-[#5F6368] dark:text-[#9AA0A6]'
                  }`}
                />
                {!tab.pinned && (
                  <>
                    <span className="truncate flex-1">{entry?.title || 'New Tab'}</span>
                    <button
                      type="button"
                      aria-label="Close tab"
                      onClick={(e) => handleCloseTab(tab.id, e)}
                      className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/15 shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleNewTab}
            title="New Tab (Ctrl+T)"
            aria-label="New Tab"
            className="w-8 h-8 mb-0.5 ml-1 rounded-full hover:bg-[#CFD3D9] dark:hover:bg-[#35363A] flex items-center justify-center shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 pb-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            title="Minimize back to NewsRule TV"
            aria-label="Minimize browser"
            className="w-8 h-7 rounded-md hover:bg-[#CFD3D9] dark:hover:bg-[#35363A] flex items-center justify-center transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            title="Close Browser (Esc)"
            aria-label="Close Browser"
            className="w-8 h-7 rounded-md hover:bg-[#E81123] hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. CHROMIUM TOOLBAR & OMNIBOX */}
      <div
        ref={toolbarRef}
        className="relative bg-white dark:bg-[#35363A] border-b border-[#DADCE0] dark:border-[#202124] px-2.5 py-1.5 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={handleGoBack}
          disabled={!canGoBack}
          aria-label="Back"
          title="Back"
          className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] disabled:opacity-35 flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleGoForward}
          disabled={!canGoForward}
          aria-label="Forward"
          title="Forward"
          className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] disabled:opacity-35 flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleReload}
          aria-label="Reload"
          title="Reload"
          className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] flex items-center justify-center shrink-0 transition-colors"
        >
          <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => navigateActiveTab({ kind: 'home', target: '', title: 'New Tab', mode: settings.defaultPageMode })}
          aria-label="Home"
          title="Home"
          className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] flex items-center justify-center shrink-0 transition-colors"
        >
          <Home className="w-4 h-4" />
        </button>

        {/* Rounded Chromium Omnibox */}
        <div className="relative flex-1 min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleNavigateInput(omniboxText);
            }}
            className={`flex items-center gap-2 h-9 px-3 rounded-full transition-colors ${
              omniboxFocused
                ? 'bg-white dark:bg-[#202124] ring-2 ring-[#1A73E8] dark:ring-[#8AB4F8]'
                : 'bg-[#F1F3F4] dark:bg-[#202124] hover:bg-[#E8EAED] dark:hover:bg-[#292A2D]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (currentEntry.kind === 'page') {
                  setShowSiteInfo((v) => !v);
                  setShowEnginePicker(false);
                } else {
                  setShowEnginePicker((v) => !v);
                  setShowSiteInfo(false);
                }
              }}
              aria-label={currentEntry.kind === 'page' ? 'Site information' : 'Choose search engine'}
              title={
                currentEntry.kind === 'page'
                  ? isHttps
                    ? 'HTTPS connection'
                    : 'HTTP connection'
                  : `Search engine: ${activeEngine.name}`
              }
              className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
            >
              {currentEntry.kind === 'page' ? (
                isHttps ? (
                  <Lock className="w-3.5 h-3.5 text-[#188038] dark:text-[#81C995]" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D93025] dark:text-[#F28B82]" />
                )
              ) : (
                <Search className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
              )}
            </button>

            <input
              ref={omniboxRef}
              type="text"
              value={omniboxText}
              onFocus={() => {
                setOmniboxFocused(true);
                setShowSiteInfo(false);
                setShowMenu(false);
                setShowEnginePicker(false);
              }}
              onBlur={() => setTimeout(() => setOmniboxFocused(false), 160)}
              onChange={(e) => setOmniboxText(e.target.value)}
              placeholder={`Search ${activeEngine.name} or type a URL`}
              className="w-full bg-transparent outline-none text-[13px] text-[#202124] dark:text-[#E8EAED] placeholder:text-[#5F6368] dark:placeholder:text-[#9AA0A6]"
            />

            {safeCurrentPageUrl && (
              <button
                type="button"
                onClick={handleToggleBookmark}
                title={isBookmarked ? 'Edit bookmark' : 'Bookmark this tab'}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this tab'}
                className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
              >
                <Star
                  className={`w-4 h-4 ${
                    isBookmarked
                      ? 'fill-[#1A73E8] text-[#1A73E8] dark:fill-[#8AB4F8] dark:text-[#8AB4F8]'
                      : 'text-[#5F6368] dark:text-[#9AA0A6]'
                  }`}
                />
              </button>
            )}
          </form>

          {/* Search Engine Quick Switcher Popover */}
          {showEnginePicker && (
            <div className="absolute left-0 top-11 z-40 w-64 rounded-2xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-xl py-1.5 text-xs">
              <div className="px-3.5 py-1.5 text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
                Default Search Engine
              </div>
              {allSearchEngines.map((eng) => {
                const selected = eng.id === activeEngine.id;
                return (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      updateSettings({ defaultEngineId: eng.id });
                      setShowEnginePicker(false);
                      soundFx.playFocus();
                    }}
                    className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
                  >
                    <span className="truncate font-medium">{eng.name}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8] shrink-0" />}
                  </button>
                );
              })}
              <div className="my-1 border-t border-[#DADCE0] dark:border-[#3C4043]" />
              <button
                type="button"
                onClick={() => {
                  setShowEnginePicker(false);
                  setSidePanel('settings');
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2 text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] font-medium"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Manage search engines</span>
              </button>
            </div>
          )}

          {/* Omnibox Autocomplete Dropdown */}
          {omniboxFocused && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-40 rounded-2xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-xl py-1.5 overflow-hidden">
              {suggestions.map((s) => (
                <button
                  key={`${s.kind}-${s.target}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleNavigateInput(s.target, s.mode);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-3 hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] text-start text-xs"
                >
                  {s.kind === 'search' ? (
                    <Search className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#9AA0A6] shrink-0" />
                  ) : s.kind === 'bookmark' ? (
                    <Star className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8] shrink-0" />
                  ) : s.kind === 'history' ? (
                    <Clock className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#9AA0A6] shrink-0" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#9AA0A6] shrink-0" />
                  )}
                  <span className="font-medium truncate">{s.title}</span>
                  <span className="text-[#5F6368] dark:text-[#9AA0A6] truncate ml-auto max-w-[45%] font-mono text-[11px]">
                    {s.kind === 'search' ? s.subtitle : getHostname(s.subtitle)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Site Info Popover */}
          {showSiteInfo && safeCurrentPageUrl && (
            <div className="absolute left-0 top-11 z-40 w-80 rounded-2xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-xl p-4 space-y-3 text-xs">
              <div className="font-semibold text-sm truncate">{getHostname(safeCurrentPageUrl)}</div>
              <div className="flex items-center gap-2 text-[#5F6368] dark:text-[#9AA0A6]">
                {isHttps ? (
                  <Lock className="w-4 h-4 text-[#188038] dark:text-[#81C995] shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#D93025] dark:text-[#F28B82] shrink-0" />
                )}
                <span>{isHttps ? 'HTTPS address' : 'Unencrypted HTTP address'}</span>
              </div>
              <div className="pt-2 border-t border-[#DADCE0] dark:border-[#3C4043] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('reader')}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-medium ${
                    currentEntry.mode === 'reader'
                      ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                      : 'border-[#DADCE0] dark:border-[#3C4043]'
                  }`}
                >
                  Reader View
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('live')}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-medium ${
                    currentEntry.mode === 'live'
                      ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                      : 'border-[#DADCE0] dark:border-[#3C4043]'
                  }`}
                >
                  Live Web
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Mode toggle */}
        {currentEntry.kind === 'page' && (
          <button
            type="button"
            onClick={() => handleSwitchMode(currentEntry.mode === 'reader' ? 'live' : 'reader')}
            title={currentEntry.mode === 'reader' ? 'Switch to Live Web' : 'Switch to Reader View'}
            className="hidden sm:flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#F1F3F4] dark:bg-[#202124] hover:bg-[#E8EAED] dark:hover:bg-[#292A2D] text-xs font-medium shrink-0 transition-colors"
          >
            {currentEntry.mode === 'reader' ? (
              <>
                <BookOpen className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
                <span>Reader</span>
              </>
            ) : (
              <>
                <Monitor className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8]" />
                <span>Live</span>
              </>
            )}
          </button>
        )}

        {/* Reading List toggle */}
        <button
          type="button"
          onClick={() => setSidePanel((p) => (p === 'reading' ? 'none' : 'reading'))}
          title="Reading list"
          aria-label="Reading list"
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${
            sidePanel === 'reading'
              ? 'bg-[#E8F0FE] dark:bg-[#394457] text-[#1A73E8] dark:text-[#8AB4F8]'
              : 'hover:bg-[#F1F3F4] dark:hover:bg-[#46474B]'
          }`}
        >
          <BookMarked className="w-4 h-4" />
        </button>

        {safeCurrentPageUrl && (
          <a
            href={safeCurrentPageUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in host browser tab"
            aria-label="Open in host browser tab"
            className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] flex items-center justify-center shrink-0 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}

        {/* Chromium Three-Dot Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowMenu((v) => !v);
              setShowSiteInfo(false);
              setShowEnginePicker(false);
            }}
            aria-label="Browser menu"
            title="Customize and control browser"
            className="w-8 h-8 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] flex items-center justify-center transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-10 z-50 w-64 rounded-xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-2xl py-1.5 text-xs">
              <button
                type="button"
                onClick={handleNewTab}
                className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <span className="flex items-center gap-2.5"><Plus className="w-3.5 h-3.5" /> New tab</span>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Ctrl+T</span>
              </button>
              <button
                type="button"
                disabled={closedTabs.length === 0}
                onClick={handleReopenClosedTab}
                className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] disabled:opacity-40"
              >
                <span className="flex items-center gap-2.5"><Undo2 className="w-3.5 h-3.5" /> Reopen closed tab</span>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Ctrl+Shift+T</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicateActiveTab}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate tab
              </button>
              <button
                type="button"
                onClick={handleTogglePinActiveTab}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                {activeTab?.pinned ? (
                  <><PinOff className="w-3.5 h-3.5" /> Unpin tab</>
                ) : (
                  <><Pin className="w-3.5 h-3.5" /> Pin tab</>
                )}
              </button>

              <div className="my-1.5 border-t border-[#DADCE0] dark:border-[#3C4043]" />

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setShowFindBar(true);
                  setTimeout(() => findInputRef.current?.focus(), 30);
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <span className="flex items-center gap-2.5"><Search className="w-3.5 h-3.5" /> Find in page</span>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Ctrl+F</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setSidePanel((p) => (p === 'history' ? 'none' : 'history'));
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <span className="flex items-center gap-2.5"><History className="w-3.5 h-3.5" /> History</span>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Ctrl+H</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setSidePanel((p) => (p === 'reading' ? 'none' : 'reading'));
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <BookMarked className="w-3.5 h-3.5" /> Reading list ({readingList.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ showBookmarksBar: !settings.showBookmarksBar });
                  setShowMenu(false);
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <span className="flex items-center gap-2.5">
                  <Star className="w-3.5 h-3.5" /> {settings.showBookmarksBar ? 'Hide bookmarks bar' : 'Show bookmarks bar'}
                </span>
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Ctrl+Shift+B</span>
              </button>

              <div className="my-1.5 border-t border-[#DADCE0] dark:border-[#3C4043]" />

              <div className="px-3.5 py-1.5 flex items-center justify-between">
                <span>Zoom</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.max(80, z - 10))}
                    className="w-6 h-6 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] font-bold"
                  >
                    -
                  </button>
                  <span className="w-10 text-center font-mono tabular-nums">{zoomPercent}%</span>
                  <button
                    type="button"
                    onClick={() => setZoomPercent((z) => Math.min(150, z + 10))}
                    className="w-6 h-6 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="my-1.5 border-t border-[#DADCE0] dark:border-[#3C4043]" />

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setSidePanel('settings');
                }}
                className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] font-medium"
              >
                <Settings className="w-3.5 h-3.5" /> Settings &amp; Search Engines
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. BOOKMARKS BAR */}
      {settings.showBookmarksBar && bookmarks.length > 0 && (
        <div className="bg-white dark:bg-[#35363A] border-b border-[#DADCE0] dark:border-[#202124] px-3 py-1 flex items-center gap-1 overflow-x-auto">
          {bookmarks.slice(0, 12).map((bm) => (
            <button
              key={bm.url}
              type="button"
              onClick={() => handleNavigateInput(bm.url, settings.defaultPageMode)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#46474B] text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              <Globe className="w-3 h-3 text-[#5F6368] dark:text-[#9AA0A6] shrink-0" />
              <span className="max-w-[140px] truncate">{bm.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* 4. MAIN VIEWPORT */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Floating Find in Page Bar */}
        {showFindBar && (
          <div className="absolute right-4 top-2 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-xl text-xs">
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && findMatchCount > 0) {
                  e.preventDefault();
                  setActiveMatchIdx((i) =>
                    e.shiftKey
                      ? (i - 1 + findMatchCount) % Math.max(1, findMatchCount)
                      : (i + 1) % Math.max(1, findMatchCount)
                  );
                }
              }}
              placeholder="Find in page..."
              className="w-40 bg-transparent outline-none"
            />
            {findQuery && (
              <span className="text-[#5F6368] dark:text-[#9AA0A6] font-mono tabular-nums px-1">
                {findMatchCount > 0 ? `${activeMatchIdx + 1}/${findMatchCount}` : '0/0'}
              </span>
            )}
            <button
              type="button"
              disabled={findMatchCount === 0}
              onClick={() =>
                setActiveMatchIdx((i) => (i - 1 + findMatchCount) % Math.max(1, findMatchCount))
              }
              aria-label="Previous match"
              className="p-1 rounded hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] disabled:opacity-35"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={findMatchCount === 0}
              onClick={() => setActiveMatchIdx((i) => (i + 1) % Math.max(1, findMatchCount))}
              aria-label="Next match"
              className="p-1 rounded hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] disabled:opacity-35"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowFindBar(false);
                setFindQuery('');
              }}
              aria-label="Close find bar"
              className="p-1 rounded hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          ref={viewportScrollRef}
          className="flex-1 min-w-0 h-full overflow-y-auto bg-white dark:bg-[#202124]"
        >
          {/* NEW TAB PAGE */}
          {currentEntry.kind === 'home' && (
            <div className="max-w-3xl mx-auto px-6 py-16 sm:py-20 flex flex-col items-center space-y-10">
              <div className="text-center space-y-2">
                <h1 className="text-4xl sm:text-5xl font-display font-bold tracking-tight">
                  <span className="text-[#4285F4]">N</span>
                  <span className="text-[#EA4335]">e</span>
                  <span className="text-[#FBBC05]">w</span>
                  <span className="text-[#4285F4]">s</span>
                  <span className="text-[#34A853]">R</span>
                  <span className="text-[#EA4335]">u</span>
                  <span className="text-[#4285F4]">l</span>
                  <span className="text-[#34A853]">e</span>
                  <span className="ml-2 text-[#5F6368] dark:text-[#9AA0A6] font-normal">Web</span>
                </h1>
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Default search engine: <strong className="text-[#202124] dark:text-[#E8EAED]">{activeEngine.name}</strong>
                  {' · '}
                  <button
                    type="button"
                    onClick={() => setSidePanel('settings')}
                    className="text-[#1A73E8] dark:text-[#8AB4F8] hover:underline"
                  >
                    Change
                  </button>
                </p>
                <p className="text-[11px] font-mono text-amber-700 dark:text-amber-400 tracking-wider uppercase">
                  Happy New Year 2027
                </p>
              </div>

              <div ref={newTabEngineRef} className="relative w-full max-w-xl">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleNavigateInput(omniboxText);
                  }}
                  className="w-full flex items-center gap-3 px-4 h-12 rounded-full bg-white dark:bg-[#303134] border border-[#DADCE0] dark:border-[#3C4043] shadow-sm focus-within:shadow-md transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => setShowNewTabEnginePicker((v) => !v)}
                    title={`Search engine: ${activeEngine.name} (click to switch)`}
                    aria-label="Switch default search engine"
                    className="px-2 py-1 rounded-full bg-[#F1F3F4] dark:bg-[#202124] hover:bg-[#E8EAED] dark:hover:bg-[#3C4043] text-[11px] font-mono font-bold text-[#1A73E8] dark:text-[#8AB4F8] shrink-0 transition-colors"
                  >
                    {activeEngine.shortLabel}
                  </button>
                  <input
                    type="text"
                    value={omniboxText}
                    onChange={(e) => setOmniboxText(e.target.value)}
                    placeholder={`Search ${activeEngine.name} or type a URL`}
                    className="w-full bg-transparent outline-none text-sm"
                  />
                </form>

                {showNewTabEnginePicker && (
                  <div className="absolute left-2 top-14 z-40 w-64 rounded-2xl bg-white dark:bg-[#292A2D] border border-[#DADCE0] dark:border-[#3C4043] shadow-xl py-1.5 text-xs">
                    <div className="px-3.5 py-1.5 text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">
                      Choose default search engine
                    </div>
                    {allSearchEngines.map((eng) => {
                      const selected = eng.id === activeEngine.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => {
                            updateSettings({ defaultEngineId: eng.id });
                            setShowNewTabEnginePicker(false);
                            soundFx.playFocus();
                          }}
                          className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
                        >
                          <span className="truncate font-medium">{eng.name}</span>
                          {selected && <Check className="w-3.5 h-3.5 text-[#1A73E8] dark:text-[#8AB4F8] shrink-0" />}
                        </button>
                      );
                    })}
                    <div className="my-1 border-t border-[#DADCE0] dark:border-[#3C4043]" />
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewTabEnginePicker(false);
                        setSidePanel('settings');
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2 text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] font-medium"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Manage search engines</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-xl">
                {QUICK_SITES.map((site) => (
                  <button
                    key={site.url}
                    type="button"
                    onClick={() => handleNavigateInput(site.url, site.mode)}
                    className="flex flex-col items-center gap-2.5 p-3 rounded-xl hover:bg-[#F1F3F4] dark:hover:bg-[#303134] transition-colors"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#F1F3F4] dark:bg-[#303134] border border-[#E8EAED] dark:border-[#3C4043] flex items-center justify-center text-[#1A73E8] dark:text-[#8AB4F8] font-display font-bold text-lg">
                      {site.title.charAt(0)}
                    </div>
                    <span className="text-xs font-medium truncate max-w-full">{site.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* LOADING */}
          {loading && currentEntry.kind !== 'home' && (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center gap-3 text-[#5F6368] dark:text-[#9AA0A6]">
              <Loader2 className="w-7 h-7 animate-spin text-[#1A73E8] dark:text-[#8AB4F8]" />
              <p className="text-xs font-mono">
                {currentEntry.kind === 'search'
                  ? `Searching "${currentEntry.target}"...`
                  : `Loading ${getHostname(currentEntry.target)}...`}
              </p>
            </div>
          )}

          {/* ERROR */}
          {!loading && errorMsg && currentEntry.kind !== 'home' && (
            <div className="max-w-lg mx-auto px-6 py-16 text-center space-y-4">
              <h2 className="text-xl font-bold font-display">This site could not be loaded</h2>
              <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6]">{errorMsg}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {currentEntry.kind === 'page' && (
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('live')}
                    className="px-4 py-2 rounded-full bg-[#1A73E8] text-white text-xs font-semibold"
                  >
                    Try Live Web
                  </button>
                )}
                {safeCurrentPageUrl && (
                  <a
                    href={safeCurrentPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full border border-[#DADCE0] dark:border-[#3C4043] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Open in New Tab</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}

          {/* SEARCH RESULTS */}
          {!loading && !errorMsg && currentEntry.kind === 'search' && (
            <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EAED] dark:border-[#3C4043] pb-3">
                <div className="text-xs text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                  About {searchResults.length} in-app results for &ldquo;{currentEntry.target}&rdquo;
                </div>
                {externalActiveSearchUrl && (
                  <a
                    href={externalActiveSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-full bg-[#1A73E8] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#1765CC] transition-colors"
                  >
                    <span>Open on {activeEngine.name}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {/* Search on another engine row */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#5F6368] dark:text-[#9AA0A6]">Search with:</span>
                {allSearchEngines
                  .filter((e) => !e.isBuiltIn)
                  .slice(0, 6)
                  .map((eng) => {
                    const href = buildSearchUrl(eng, currentEntry.target);
                    if (!href) return null;
                    return (
                      <a
                        key={eng.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-full bg-[#F1F3F4] dark:bg-[#303134] hover:bg-[#E8EAED] dark:hover:bg-[#3C4043] font-medium inline-flex items-center gap-1"
                      >
                        <span>{eng.name}</span>
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </a>
                    );
                  })}
              </div>

              {searchResults.length === 0 ? (
                <p className="text-sm text-[#5F6368] dark:text-[#9AA0A6]">
                  No in-app results matched your search. Try one of the search engines above or enter a website URL directly.
                </p>
              ) : (
                <div className="space-y-6">
                  {searchResults.map((hit) => (
                    <article key={hit.url} className="space-y-1.5">
                      <div className="text-xs text-[#5F6368] dark:text-[#9AA0A6] truncate">
                        {hit.source} · {hit.domain}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNavigateInput(hit.url, settings.defaultPageMode)}
                        className="text-lg font-medium text-[#1A0DAB] dark:text-[#8AB4F8] hover:underline text-start leading-snug"
                      >
                        {hit.title}
                      </button>
                      {hit.snippet && (
                        <p className="text-sm text-[#4D5156] dark:text-[#BDC1C6] leading-relaxed">
                          {hit.snippet}
                        </p>
                      )}
                      <div className="pt-1 flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => handleNavigateInput(hit.url, 'reader')}
                          className="text-[#1A73E8] dark:text-[#8AB4F8] font-medium hover:underline"
                        >
                          Reader View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNavigateInput(hit.url, 'live')}
                          className="text-[#5F6368] dark:text-[#9AA0A6] hover:underline"
                        >
                          Live Web
                        </button>
                        <a
                          href={hit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#5F6368] dark:text-[#9AA0A6] hover:underline inline-flex items-center gap-1"
                        >
                          Open Tab <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* READER VIEW */}
          {!loading && !errorMsg && currentEntry.kind === 'page' && currentEntry.mode === 'reader' && readerPage && (
            <article className="max-w-3xl mx-auto px-6 py-8 sm:py-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8EAED] dark:border-[#3C4043]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6] font-mono tabular-nums">
                  <span className="font-semibold text-[#202124] dark:text-[#E8EAED]">
                    {readerPage.siteName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{readerPage.readTimeMinutes} min read</span>
                  <span aria-hidden="true">·</span>
                  <span>{readerPage.wordCount} words</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleReadingList}
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      isInReadingList
                        ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                        : 'border-[#DADCE0] dark:border-[#3C4043] hover:bg-[#F1F3F4] dark:hover:bg-[#303134]'
                    }`}
                  >
                    <BookMarked className="w-3.5 h-3.5" />
                    <span>{isInReadingList ? 'Saved' : 'Save for later'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleReadAloud}
                    className="px-3.5 py-1.5 rounded-full bg-[#1A73E8] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#1765CC] transition-colors"
                  >
                    {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{isSpeaking ? 'Stop' : 'Read aloud'}</span>
                  </button>
                </div>
              </div>

              {(() => {
                let offset = 0;
                const titleSeg = renderHighlightedSegments(readerPage.title, findQuery, offset, activeMatchIdx);
                offset = titleSeg.nextOffset;
                const descSeg = readerPage.description
                  ? renderHighlightedSegments(readerPage.description, findQuery, offset, activeMatchIdx)
                  : null;
                if (descSeg) offset = descSeg.nextOffset;
                const paraSegs = readerPage.paragraphs.map((para) => {
                  const seg = renderHighlightedSegments(para, findQuery, offset, activeMatchIdx);
                  offset = seg.nextOffset;
                  return seg.nodes;
                });

                return (
                  <>
                    <header className="space-y-3">
                      <h1 className="text-2xl sm:text-4xl font-bold font-display leading-tight tracking-tight">
                        {titleSeg.nodes}
                      </h1>
                      {descSeg && (
                        <p className="text-base text-[#5F6368] dark:text-[#BDC1C6] leading-relaxed">
                          {descSeg.nodes}
                        </p>
                      )}
                    </header>

                    {readerPage.headings.length > 1 && (
                      <section className="p-4 rounded-xl bg-[#F8F9FA] dark:bg-[#292A2D] border border-[#E8EAED] dark:border-[#3C4043] space-y-2">
                        <h2 className="text-[11px] font-mono uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6] font-semibold">
                          Key Sections
                        </h2>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#202124] dark:text-[#E8EAED]">
                          {readerPage.headings.slice(0, 8).map((heading, idx) => (
                            <li key={idx} className="truncate">
                              · {heading}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    <div
                      className="space-y-4 leading-relaxed font-sans"
                      style={{ fontSize: `${zoomPercent / 100}rem` }}
                    >
                      {paraSegs.map((content, idx) => (
                        <p key={idx}>{content}</p>
                      ))}
                    </div>
                  </>
                );
              })()}

              {readerPage.links.length > 0 && (
                <section className="pt-6 border-t border-[#E8EAED] dark:border-[#3C4043] space-y-3">
                  <h2 className="text-xs font-mono uppercase tracking-wider text-[#5F6368] dark:text-[#9AA0A6]">
                    Links on this page
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {readerPage.links.map((link) => (
                      <button
                        key={link.url}
                        type="button"
                        onClick={() => handleNavigateInput(link.url, 'reader')}
                        className="p-2.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] hover:bg-[#F1F3F4] dark:hover:bg-[#303134] text-start text-xs truncate transition-colors"
                      >
                        <div className="font-medium truncate">{link.text}</div>
                        <div className="font-mono text-[#5F6368] dark:text-[#9AA0A6] truncate">
                          {getHostname(link.url)}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}

          {/* LIVE WEB EMBED */}
          {!loading && !errorMsg && currentEntry.kind === 'page' && currentEntry.mode === 'live' && safeCurrentPageUrl && (
            <div className="h-full flex flex-col">
              <div className="px-4 py-1.5 bg-[#F8F9FA] dark:bg-[#292A2D] border-b border-[#DADCE0] dark:border-[#3C4043] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                <span>
                  Sites that disallow framing appear blank here. Use Reader View or open externally.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('reader')}
                    className="font-semibold text-[#1A73E8] dark:text-[#8AB4F8] hover:underline"
                  >
                    Reader View
                  </button>
                  <span aria-hidden="true">·</span>
                  <a
                    href={safeCurrentPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#1A73E8] dark:text-[#8AB4F8] hover:underline inline-flex items-center gap-1"
                  >
                    Open Tab <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
              <iframe
                key={`${safeCurrentPageUrl}-${iframeKey}`}
                src={safeCurrentPageUrl}
                title={currentEntry.title || getHostname(safeCurrentPageUrl)}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="no-referrer"
                className="w-full flex-1 border-0 bg-white"
              />
            </div>
          )}
        </div>

        {/* SIDE PANELS: History | Reading List | Browser Settings */}
        {sidePanel !== 'none' && (
          <aside className="w-full sm:w-80 md:w-96 shrink-0 h-full overflow-y-auto bg-white dark:bg-[#292A2D] border-s border-[#DADCE0] dark:border-[#3C4043] p-4 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8EAED] dark:border-[#3C4043]">
              <div className="flex items-center gap-2 font-semibold text-sm">
                {sidePanel === 'history' ? (
                  <><Clock className="w-4 h-4 text-[#1A73E8] dark:text-[#8AB4F8]" /> <span>History</span></>
                ) : sidePanel === 'reading' ? (
                  <><BookMarked className="w-4 h-4 text-[#1A73E8] dark:text-[#8AB4F8]" /> <span>Reading List</span></>
                ) : (
                  <><Settings className="w-4 h-4 text-[#1A73E8] dark:text-[#8AB4F8]" /> <span>Browser Settings</span></>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSidePanel('none')}
                aria-label="Close side panel"
                className="p-1 rounded-full hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* HISTORY PANEL */}
            {sidePanel === 'history' && (
              <div className="space-y-3">
                {historyList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryList([]);
                      try {
                        localStorage.removeItem(HISTORY_KEY);
                      } catch {
                        // Storage ignore
                      }
                    }}
                    className="text-xs text-[#D93025] dark:text-[#F28B82] hover:underline"
                  >
                    Clear browsing history
                  </button>
                )}
                {historyList.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">No browsing history yet.</p>
                ) : (
                  <div className="space-y-1">
                    {historyList.map((item) => (
                      <button
                        key={`${item.url}-${item.visitedAt}`}
                        type="button"
                        onClick={() => {
                          setSidePanel('none');
                          handleNavigateInput(item.url, settings.defaultPageMode);
                        }}
                        className="w-full p-2.5 rounded-lg hover:bg-[#F1F3F4] dark:hover:bg-[#35363A] text-start transition-colors"
                      >
                        <div className="text-xs font-medium truncate">{item.title}</div>
                        <div className="text-[11px] font-mono text-[#5F6368] dark:text-[#9AA0A6] truncate">
                          {getHostname(item.url)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* READING LIST PANEL */}
            {sidePanel === 'reading' && (
              <div className="space-y-3">
                <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                  Save Reader View pages to read offline anytime (up to 10 pages).
                </p>
                {readingList.length === 0 ? (
                  <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                    Nothing saved yet. Open any page in Reader View and tap Save for later.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {readingList.map((item) => (
                      <div
                        key={item.url}
                        className="p-3 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] flex items-start justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSidePanel('none');
                            openOfflinePageRef.current = { ...item.page, url: item.url };
                            navigateActiveTab({
                              kind: 'page',
                              target: item.url,
                              title: item.title,
                              mode: 'reader',
                            });
                          }}
                          className="flex-1 min-w-0 text-start"
                        >
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div className="text-[11px] font-mono text-[#5F6368] dark:text-[#9AA0A6] truncate">
                            {item.siteName}
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() =>
                            saveReadingList(readingList.filter((r) => r.url !== item.url))
                          }
                          className="p-1 text-[#5F6368] hover:text-[#D93025] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SETTINGS & SEARCH ENGINES PANEL */}
            {sidePanel === 'settings' && (
              <div className="space-y-6 text-xs">
                {/* Default Search Engine */}
                <section className="space-y-2.5">
                  <div className="font-semibold text-sm">Default Search Engine</div>
                  <div className="space-y-1.5">
                    {allSearchEngines.map((eng) => {
                      const active = eng.id === settings.defaultEngineId;
                      return (
                        <div
                          key={eng.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                            active
                              ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                              : 'border-[#DADCE0] dark:border-[#3C4043]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              updateSettings({ defaultEngineId: eng.id });
                              soundFx.playFocus();
                            }}
                            className="flex-1 flex items-center justify-between text-start min-w-0"
                          >
                            <span className="font-medium truncate">{eng.name}</span>
                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                          {eng.isCustom && (
                            <button
                              type="button"
                              aria-label={`Delete ${eng.name}`}
                              onClick={() => handleRemoveCustomEngine(eng.id)}
                              className="p-1 text-[#D93025] hover:bg-red-500/10 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Custom Search Engine */}
                  <form
                    onSubmit={handleAddCustomEngine}
                    className="pt-2 space-y-2 border-t border-[#E8EAED] dark:border-[#3C4043]"
                  >
                    <div className="font-medium text-[#5F6368] dark:text-[#9AA0A6]">
                      Add custom search engine
                    </div>
                    <input
                      type="text"
                      value={customEngineName}
                      onChange={(e) => {
                        setCustomEngineName(e.target.value);
                        setCustomEngineError(null);
                      }}
                      placeholder="Name (e.g. Startpage)"
                      className="w-full px-3 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-transparent outline-none"
                    />
                    <input
                      type="text"
                      value={customEngineUrl}
                      onChange={(e) => {
                        setCustomEngineUrl(e.target.value);
                        setCustomEngineError(null);
                      }}
                      placeholder="https://example.com/search?q=%s"
                      className="w-full px-3 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-transparent outline-none font-mono text-[11px]"
                    />
                    {customEngineError && (
                      <p className="text-[11px] text-[#D93025] dark:text-[#F28B82]">{customEngineError}</p>
                    )}
                    <button
                      type="submit"
                      className="w-full py-1.5 rounded-lg bg-[#1A73E8] text-white font-semibold hover:bg-[#1765CC] transition-colors"
                    >
                      Add &amp; Set Default
                    </button>
                  </form>
                </section>

                {/* Startup Behavior */}
                <section className="space-y-2 pt-4 border-t border-[#E8EAED] dark:border-[#3C4043]">
                  <div className="font-semibold text-sm">On Startup</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateSettings({ startupMode: 'newtab' })}
                      className={`py-2 px-2.5 rounded-lg border font-medium ${
                        settings.startupMode === 'newtab'
                          ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                          : 'border-[#DADCE0] dark:border-[#3C4043]'
                      }`}
                    >
                      New Tab Page
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ startupMode: 'restore' })}
                      className={`py-2 px-2.5 rounded-lg border font-medium ${
                        settings.startupMode === 'restore'
                          ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                          : 'border-[#DADCE0] dark:border-[#3C4043]'
                      }`}
                    >
                      Restore Tabs
                    </button>
                  </div>
                </section>

                {/* Default Page Mode */}
                <section className="space-y-2 pt-4 border-t border-[#E8EAED] dark:border-[#3C4043]">
                  <div className="font-semibold text-sm">Default Page Mode</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => updateSettings({ defaultPageMode: 'reader' })}
                      className={`py-2 px-2.5 rounded-lg border font-medium ${
                        settings.defaultPageMode === 'reader'
                          ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                          : 'border-[#DADCE0] dark:border-[#3C4043]'
                      }`}
                    >
                      Reader View
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ defaultPageMode: 'live' })}
                      className={`py-2 px-2.5 rounded-lg border font-medium ${
                        settings.defaultPageMode === 'live'
                          ? 'bg-[#E8F0FE] dark:bg-[#394457] border-[#1A73E8] text-[#1967D2] dark:text-[#8AB4F8]'
                          : 'border-[#DADCE0] dark:border-[#3C4043]'
                      }`}
                    >
                      Live Web
                    </button>
                  </div>
                </section>

                {/* Appearance & Privacy */}
                <section className="space-y-3 pt-4 border-t border-[#E8EAED] dark:border-[#3C4043]">
                  <div className="font-semibold text-sm">Privacy &amp; Appearance</div>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>Show Bookmarks Bar</span>
                    <input
                      type="checkbox"
                      checked={settings.showBookmarksBar}
                      onChange={(e) => updateSettings({ showBookmarksBar: e.target.checked })}
                      className="accent-[#1A73E8]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span>Save Browsing History</span>
                    <input
                      type="checkbox"
                      checked={settings.saveHistory}
                      onChange={(e) => updateSettings({ saveHistory: e.target.checked })}
                      className="accent-[#1A73E8]"
                    />
                  </label>
                  <div className="flex items-center justify-between">
                    <span>Default Zoom</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const z = Math.max(80, settings.defaultZoom - 10);
                          updateSettings({ defaultZoom: z });
                          setZoomPercent(z);
                        }}
                        className="w-6 h-6 rounded border border-[#DADCE0] dark:border-[#3C4043] font-bold"
                      >
                        -
                      </button>
                      <span className="w-10 text-center font-mono tabular-nums">
                        {settings.defaultZoom}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const z = Math.min(150, settings.defaultZoom + 10);
                          updateSettings({ defaultZoom: z });
                          setZoomPercent(z);
                        }}
                        className="w-6 h-6 rounded border border-[#DADCE0] dark:border-[#3C4043] font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </section>

                {/* Reset / Clear Data */}
                <section className="space-y-2 pt-4 border-t border-[#E8EAED] dark:border-[#3C4043]">
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryList([]);
                      try {
                        localStorage.removeItem(HISTORY_KEY);
                      } catch {
                        // Storage ignore
                      }
                    }}
                    className="w-full py-2 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] text-[#D93025] dark:text-[#F28B82] font-medium hover:bg-red-500/10"
                  >
                    Clear browsing history
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings(DEFAULT_SETTINGS);
                      setZoomPercent(DEFAULT_SETTINGS.defaultZoom);
                      soundFx.playBack();
                    }}
                    className="w-full py-2 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] font-medium hover:bg-[#F1F3F4] dark:hover:bg-[#35363A]"
                  >
                    Reset browser settings
                  </button>
                </section>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
