/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  Tv,
  Radio,
  Clock,
  Globe,
  Compass,
  Star,
  CloudSun,
  Cpu,
  SunMoon,
  MoonStar,
  Sparkles,
  Film,
  Library,
  Settings,
  Lock,
  ShieldAlert,
  Mic,
  Smile,
  User,
  X
} from 'lucide-react';
import {
  CursorSettings,
  CustomThemeSettings,
  DeviceProfile,
  ProfileOverride,
  HardwareMetrics,
  MediaCommonsItem,
  NewsArticle,
  NewsCategory,
  ParentalControlSettings,
  RegionEdition,
  TemperatureUnit,
  TextScale,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation
} from './types/news';
import {
  detectHardwareSpecs,
  getManualProfileOverride,
  measureRefreshRateFps,
  setManualProfileOverride
} from './services/hardwareDetector';
import { soundFx } from './services/soundFx';
import { speechAnchor } from './services/speechAnchor';
import { formatClockTime, getShortTimeZoneAbbr, isValidTimeZone } from './services/timeUtils';
import {
  DEFAULT_WEATHER_LOCATION,
  getSavedWeatherLocation,
  saveWeatherLocation,
} from './services/weatherLocations';
import { resetMediaSettings } from './services/mediaSettings';
import { detectMsxRuntime } from './services/msxSupport';
import { AIStudioClient } from './services/aiStudioClient';
import { getMockArticlesForLanguage } from './data/mockNews';
import {
  AppLanguage,
  TOTAL_SUPPORTED_LANGUAGES,
  getInitialAppLanguage,
  getLanguageMeta,
  getTranslations,
  hasTranslationsLoaded,
  saveAppLanguage,
  subscribeTranslations,
} from './services/i18n';
import { SecurityShield } from './components/SecurityShield';
import { TermsModal } from './components/TermsModal';
import { HardwareDiagnosticsModal } from './components/HardwareDiagnosticsModal';
import { VirtualTvRemote } from './components/VirtualTvRemote';
import { LegacyLiteView } from './components/LegacyLiteView';
import { ModernRichView } from './components/ModernRichView';
import { ArticleDetailModal } from './components/ArticleDetailModal';
import { TeletextView } from './components/TeletextView';
import { LanguageSelectModal } from './components/LanguageSelectModal';
import { GooglePlayReviewModal } from './components/GooglePlayReviewModal';
import { BurnInScreensaver } from './components/BurnInScreensaver';
import { StartupAnimation } from './components/StartupAnimation';
import { AmbientMode } from './components/AmbientMode';
import { StreamScoutView } from './components/StreamScoutView';
import { MediaCommonsView } from './components/MediaCommonsView';
import { SettingsModal, SettingsTab } from './components/SettingsModal';
import { VoiceControlOverlay } from './components/VoiceControlOverlay';
import { TvCursor } from './components/TvCursor';
import { FirstBootScreen } from './components/FirstBootScreen';
import { FirstTimeSetupScreen } from './components/FirstTimeSetupScreen';
import { KidsModeView } from './components/KidsModeView';
import { InternetBrowserModal } from './components/InternetBrowserModal';
import {
  NewYearFireworksOverlay,
  SeasonalAmbientSparkles,
  SeasonalBanner,
  SeasonalGarland,
} from './components/NewYearDecor';
import {
  SEASON_META,
  SeasonMode,
  loadSeasonMode,
  resolveActiveSeason,
  saveSeasonMode,
} from './services/seasonalDecor';
import { parseVoiceCommand } from './services/voiceCommands';
import {
  SyncedUserPreferences,
  deleteAccountDataAndSignOut,
  formatAuthErrorMessage,
  loadUserPreferences,
  saveUserPreferences,
  sendPasswordResetForEmail,
  signInWithEmailAccount,
  signInWithProvider,
  signOutAccount,
  signUpWithEmailAccount,
  subscribeToAuth,
} from './services/accountService';
import {
  SavedFamilyEntry,
  createLocalFamilyProfile,
  getActiveLocalProfileId,
  getFamilyEntries,
  getInitials,
  removeFamilyEntry,
  savePrefsSnapshotForEntry,
  setActiveLocalProfileId,
  upsertCloudFamilyEntry,
} from './services/familyAccounts';
import { FamilySwitcherPopover } from './components/FamilySwitcherPopover';
import {
  DEFAULT_CUSTOM_THEME,
  clearSavedCustomTheme,
  getSavedCustomTheme,
  saveCustomTheme,
} from './services/customTheme';
import type { SignInProviderId } from './lib/firebase';

const CATEGORIES: NewsCategory[] = [
  'All',
  'Weather',
  'Breaking',
  'Tech & AI',
  'Markets',
  'World',
  'Science',
  'Sports',
  'Entertainment',
];

export default function App() {
  // 1. Hardware & Profile Engine
  const [profileMode, setProfileMode] = useState<ProfileOverride>(() => getManualProfileOverride());
  const [hardwareSpecs, setHardwareSpecs] = useState<HardwareMetrics>(() => detectHardwareSpecs());
  const [isProbingHardware, setIsProbingHardware] = useState<boolean>(false);

  const activeProfile: DeviceProfile = useMemo(() => {
    if (profileMode === 'LEGACY') return 'LEGACY_LITE';
    if (profileMode === 'MODERN') return 'MODERN_RICH';
    return hardwareSpecs.detectedProfile;
  }, [profileMode, hardwareSpecs.detectedProfile]);

  // 2. Modals & Dialogs State
  const [showTermsModal, setShowTermsModal] = useState<boolean>(false);
  const [showSecurityModal, setShowSecurityModal] = useState<boolean>(false);
  const [showDiagnosticsModal, setShowDiagnosticsModal] = useState<boolean>(false);
  const [showTeletext, setShowTeletext] = useState<boolean>(false);
  const [showLanguageModal, setShowLanguageModal] = useState<boolean>(false);
  const [showPlayReviewModal, setShowPlayReviewModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab | undefined>(undefined);
  const [prefillEmailRequest, setPrefillEmailRequest] = useState<string | null>(null);
  const [showVoiceModal, setShowVoiceModal] = useState<boolean>(false);
  const [showBrowser, setShowBrowser] = useState<boolean>(false);
  const [seasonMode, setSeasonMode] = useState<SeasonMode>(() => loadSeasonMode());
  const [fireworksBurstKey, setFireworksBurstKey] = useState<number>(0);

  const handleChangeSeasonMode = useCallback((next: SeasonMode) => {
    setSeasonMode(next);
    saveSeasonMode(next);
  }, []);
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAccountSyncing, setIsAccountSyncing] = useState<boolean>(false);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [accountSyncError, setAccountSyncError] = useState<string | null>(null);
  const [familyEntries, setFamilyEntries] = useState<SavedFamilyEntry[]>(() => getFamilyEntries());
  const [activeLocalProfileId, setActiveLocalProfileIdState] = useState<string | null>(() =>
    getActiveLocalProfileId()
  );
  const [showFamilyPopover, setShowFamilyPopover] = useState<boolean>(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [currentLanguage, setCurrentLanguage] = useState<AppLanguage>(() => getInitialAppLanguage());

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);
  const [theme, setTheme] = useState<'dark' | 'white-contrast'>(() => {
    try {
      const saved = localStorage.getItem('newsrule_theme');
      return saved === 'white-contrast' ? 'white-contrast' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [customTheme, setCustomTheme] = useState<CustomThemeSettings>(() =>
    getSavedCustomTheme()
  );
  const effectiveTheme: 'dark' | 'white-contrast' = customTheme.enabled
    ? customTheme.baseTone === 'light'
      ? 'white-contrast'
      : 'dark'
    : theme;
  const [screensaverTimeoutSec, setScreensaverTimeoutSec] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('newsrule_screensaver_timeout');
      const parsed = saved !== null ? parseInt(saved, 10) : 60;
      return Number.isNaN(parsed) ? 60 : parsed;
    } catch {
      return 60;
    }
  });
  const [showTicker, setShowTicker] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_show_ticker') !== 'false';
    } catch {
      return true;
    }
  });
  const [startupEnabled, setStartupEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_startup_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [startupCalmNoise, setStartupCalmNoise] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_startup_calm_noise') !== 'false';
    } catch {
      return true;
    }
  });
  const [soundFxEnabled, setSoundFxEnabled] = useState<boolean>(() => soundFx.enabled);
  const [voiceRate, setVoiceRate] = useState<number>(() => speechAnchor.getRate());
  const [textScale, setTextScale] = useState<TextScale>(() => {
    try {
      return localStorage.getItem('newsrule_text_scale') === 'large' ? 'large' : 'standard';
    } catch {
      return 'standard';
    }
  });
  const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_reduce_motion') === 'true';
    } catch {
      return false;
    }
  });
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_watermark_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [privacyCurtainEnabled, setPrivacyCurtainEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_privacy_curtain') === 'true';
    } catch {
      return false;
    }
  });
  const [regionEdition, setRegionEdition] = useState<RegionEdition>(() => {
    try {
      const saved = localStorage.getItem('newsrule_region_edition') as RegionEdition | null;
      const allowed: RegionEdition[] = [
        'Global',
        'Caucasus & Caspian',
        'Europe',
        'Americas',
        'Asia-Pacific',
        'Middle East',
      ];
      return saved && allowed.includes(saved) ? saved : 'Global';
    } catch {
      return 'Global';
    }
  });
  const [timeFormat, setTimeFormat] = useState<TimeFormat>(() => {
    try {
      return localStorage.getItem('newsrule_time_format') === '12h' ? '12h' : '24h';
    } catch {
      return '24h';
    }
  });
  const [timeZone, setTimeZone] = useState<TimeZoneSetting>(() => {
    try {
      const saved = localStorage.getItem('newsrule_time_zone');
      return saved && isValidTimeZone(saved) ? saved : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [tempUnit, setTempUnit] = useState<TemperatureUnit>(() => {
    try {
      const saved = localStorage.getItem('newsrule_temp_unit');
      return saved === 'F' || saved === 'K' ? saved : 'C';
    } catch {
      return 'C';
    }
  });
  const [weatherLocation, setWeatherLocation] = useState<WeatherLocation>(() =>
    getSavedWeatherLocation()
  );
  const [cursorSettings, setCursorSettings] = useState<CursorSettings>(() => {
    try {
      const raw = localStorage.getItem('newsrule_cursor_settings_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CursorSettings>;
        const speed =
          typeof parsed.speed === 'number' && Number.isFinite(parsed.speed)
            ? Math.min(Math.max(parsed.speed, 0.5), 2.5)
            : 1.0;
        const size =
          parsed.size === 'small' || parsed.size === 'medium' || parsed.size === 'large'
            ? parsed.size
            : 'medium';
        return {
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
          speed,
          size,
        };
      }
    } catch {
      // Storage ignore
    }
    return { enabled: true, speed: 1.0, size: 'medium' };
  });
  const [parentalControls, setParentalControls] = useState<ParentalControlSettings>(() => {
    try {
      const raw = localStorage.getItem('newsrule_parental_controls');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          enabled: Boolean(parsed.enabled),
          pin: typeof parsed.pin === 'string' ? parsed.pin : '',
          hideBreaking: Boolean(parsed.hideBreaking),
          lockStreamScout: Boolean(parsed.lockStreamScout),
          lockMediaCommons: Boolean(parsed.lockMediaCommons),
        };
      }
    } catch {
      // Storage ignore
    }
    return {
      enabled: false,
      pin: '',
      hideBreaking: false,
      lockStreamScout: false,
      lockMediaCommons: false,
    };
  });
  const [kidsModeEnabled, setKidsModeEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_kids_mode_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [kidsScreenTimeMinutes, setKidsScreenTimeMinutes] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem('newsrule_kids_screen_time_min') || '30', 10);
      return [0, 15, 30, 45, 60].includes(saved) ? saved : 30;
    } catch {
      return 30;
    }
  });
  const [pendingLockedTarget, setPendingLockedTarget] = useState<'streamscout' | 'mediacommons' | null>(null);
  const [pinPromptInput, setPinPromptInput] = useState<string>('');
  const [pinPromptError, setPinPromptError] = useState<string | null>(null);
  const [showFirstTimeSetup, setShowFirstTimeSetup] = useState<boolean>(() => {
    try {
      if (detectMsxRuntime().isMsxEnvironment) return false;
      return localStorage.getItem('newsrule_setup_completed_v1') !== 'true';
    } catch {
      return false;
    }
  });
  const [showFirstBootAnimation, setShowFirstBootAnimation] = useState<boolean>(() => {
    try {
      if (detectMsxRuntime().isMsxEnvironment) return false;
      return localStorage.getItem('newsrule_setup_completed_v1') !== 'true';
    } catch {
      return false;
    }
  });
  const [showStartup, setShowStartup] = useState<boolean>(() => {
    try {
      if (detectMsxRuntime().isMsxEnvironment) return false;
      return localStorage.getItem('newsrule_startup_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [isAmbientMode, setIsAmbientMode] = useState<boolean>(false);
  const [showStreamScout, setShowStreamScout] = useState<boolean>(false);
  const [showMediaCommons, setShowMediaCommons] = useState<boolean>(false);
  const [isScreensaverActive, setIsScreensaverActive] = useState<boolean>(false);
  const [pinnedAmbientMedia, setPinnedAmbientMedia] = useState<MediaCommonsItem[]>(() => {
    try {
      const raw = localStorage.getItem('newsrule_ambient_pins_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Storage ignore
    }
    return [];
  });
  const [articlesReadCount, setArticlesReadCount] = useState<number>(0);
  const [termsAccepted, setTermsAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('newsrule_terms_accepted') === 'true';
    } catch {
      return false;
    }
  });

  const [translationsVersion, setTranslationsVersion] = useState<number>(0);
  const [isTranslatingUi, setIsTranslatingUi] = useState<boolean>(false);

  const t = useMemo(
    () => getTranslations(currentLanguage),
    [currentLanguage, translationsVersion]
  );
  const langMeta = useMemo(() => getLanguageMeta(currentLanguage), [currentLanguage]);

  // 3. Navigation & Content State
  const [activeCategory, setActiveCategory] = useState<NewsCategory>('All');
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [focusZone, setFocusZone] = useState<'menu' | 'content'>('content');
  const [newsByCat, setNewsByCat] = useState<Record<string, NewsArticle[]>>({});
  const [isFetchingAi, setIsFetchingAi] = useState<boolean>(false);

  // Sync Dark / White Contrast, Text Scale, and Reduce Motion classes on <html>
  useEffect(() => {
    if (effectiveTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('newsrule_theme', theme);
    } catch {
      // Storage ignore
    }
  }, [effectiveTheme, theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('large-tv-text', textScale === 'large');
  }, [textScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion-ui', reduceMotion);
  }, [reduceMotion]);

  const handleChangeCustomTheme = useCallback((next: CustomThemeSettings): { ok: boolean; error?: string } => {
    const res = saveCustomTheme(next);
    if (res.ok) {
      setCustomTheme(next);
    }
    return res;
  }, []);

  const handleResetCustomTheme = useCallback(() => {
    clearSavedCustomTheme();
    setCustomTheme(DEFAULT_CUSTOM_THEME);
  }, []);

  const handleUseMediaCommonsAsTheme = useCallback((item: MediaCommonsItem) => {
    const url = item.thumbUrl || item.url;
    if (!url) return;
    const next: CustomThemeSettings = {
      ...customTheme,
      enabled: true,
      imageUrl: url,
      title: item.title || 'MediaCommons Photo',
      source: 'mediacommons',
      updatedAt: new Date().toISOString(),
    };
    const res = saveCustomTheme(next);
    if (res.ok) {
      setCustomTheme(next);
    }
  }, [customTheme]);

  const handleToggleTheme = useCallback(() => {
    if (customTheme.enabled) {
      const nextTone: 'dark' | 'light' = customTheme.baseTone === 'dark' ? 'light' : 'dark';
      const next: CustomThemeSettings = {
        ...customTheme,
        baseTone: nextTone,
        updatedAt: new Date().toISOString(),
      };
      setCustomTheme(next);
      saveCustomTheme(next);
      return;
    }
    setTheme((prev) => (prev === 'dark' ? 'white-contrast' : 'dark'));
  }, [customTheme]);

  const handleChangeScreensaverTimeout = useCallback((sec: number) => {
    setScreensaverTimeoutSec(sec);
    try {
      localStorage.setItem('newsrule_screensaver_timeout', String(sec));
    } catch {
      // Storage ignore
    }
  }, []);

  const handlePinAmbientMedia = useCallback((item: MediaCommonsItem) => {
    setPinnedAmbientMedia((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      const next = exists ? prev.filter((p) => p.id !== item.id) : [item, ...prev].slice(0, 10);
      try {
        localStorage.setItem('newsrule_ambient_pins_v1', JSON.stringify(next));
      } catch {
        // Storage ignore
      }
      return next;
    });
  }, []);

  const handleToggleTicker = useCallback((val: boolean) => {
    setShowTicker(val);
    try {
      localStorage.setItem('newsrule_show_ticker', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleStartupEnabled = useCallback((val: boolean) => {
    setStartupEnabled(val);
    try {
      localStorage.setItem('newsrule_startup_enabled', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleStartupCalmNoise = useCallback((val: boolean) => {
    setStartupCalmNoise(val);
    try {
      localStorage.setItem('newsrule_startup_calm_noise', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleSoundFx = useCallback((val: boolean) => {
    setSoundFxEnabled(val);
    soundFx.setEnabled(val);
  }, []);

  const handleChangeVoiceRate = useCallback((rate: number) => {
    setVoiceRate(rate);
    speechAnchor.setRate(rate);
  }, []);

  const handleClearPinnedAmbient = useCallback(() => {
    setPinnedAmbientMedia([]);
    try {
      localStorage.removeItem('newsrule_ambient_pins_v1');
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeTextScale = useCallback((scale: TextScale) => {
    setTextScale(scale);
    try {
      localStorage.setItem('newsrule_text_scale', scale);
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleReduceMotion = useCallback((val: boolean) => {
    setReduceMotion(val);
    try {
      localStorage.setItem('newsrule_reduce_motion', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleWatermark = useCallback((val: boolean) => {
    setWatermarkEnabled(val);
    try {
      localStorage.setItem('newsrule_watermark_enabled', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleTogglePrivacyCurtain = useCallback((val: boolean) => {
    setPrivacyCurtainEnabled(val);
    try {
      localStorage.setItem('newsrule_privacy_curtain', String(val));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeRegionEdition = useCallback((region: RegionEdition) => {
    setRegionEdition(region);
    try {
      localStorage.setItem('newsrule_region_edition', region);
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeTimeFormat = useCallback((fmt: TimeFormat) => {
    setTimeFormat(fmt);
    try {
      localStorage.setItem('newsrule_time_format', fmt);
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeTimeZone = useCallback((tz: TimeZoneSetting) => {
    const safeTz = isValidTimeZone(tz) ? tz : 'auto';
    setTimeZone(safeTz);
    try {
      localStorage.setItem('newsrule_time_zone', safeTz);
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeTempUnit = useCallback((unit: TemperatureUnit) => {
    setTempUnit(unit);
    try {
      localStorage.setItem('newsrule_temp_unit', unit);
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeWeatherLocation = useCallback((loc: WeatherLocation) => {
    setWeatherLocation(loc);
    saveWeatherLocation(loc);
  }, []);

  const handleChangeCursorSettings = useCallback((next: CursorSettings) => {
    const safeNext: CursorSettings = {
      enabled: Boolean(next.enabled),
      speed: Math.min(Math.max(Math.round(next.speed * 10) / 10, 0.5), 2.5),
      size: next.size === 'small' || next.size === 'large' ? next.size : 'medium',
    };
    setCursorSettings(safeNext);
    try {
      localStorage.setItem('newsrule_cursor_settings_v1', JSON.stringify(safeNext));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleChangeParentalControls = useCallback((next: ParentalControlSettings) => {
    setParentalControls(next);
    try {
      localStorage.setItem('newsrule_parental_controls', JSON.stringify(next));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleToggleKidsMode = useCallback((val: boolean) => {
    setKidsModeEnabled(val);
    try {
      localStorage.setItem('newsrule_kids_mode_enabled', String(val));
    } catch {
      // Storage ignore
    }
    if (val) {
      setShowSettingsModal(false);
      setShowStreamScout(false);
      setShowMediaCommons(false);
      setShowTeletext(false);
      setShowVoiceModal(false);
      setShowBrowser(false);
      setShowFamilyPopover(false);
      setIsAmbientMode(false);
      setActiveArticle(null);
    }
  }, []);

  const handleChangeKidsScreenTimeMinutes = useCallback((mins: number) => {
    setKidsScreenTimeMinutes(mins);
    try {
      localStorage.setItem('newsrule_kids_screen_time_min', String(mins));
    } catch {
      // Storage ignore
    }
  }, []);

  const handleClearOfflineCache = useCallback(() => {
    let removed = 0;
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith('newsrule_articles_v') ||
            key.startsWith('newsrule_i18n_v') ||
            key.startsWith('newsrule_weather_v'))
        ) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach((k) => {
        localStorage.removeItem(k);
        removed += 1;
      });
      setNewsByCat({});
    } catch {
      // Storage ignore
    }
    return removed;
  }, []);

  const handleResetDefaults = useCallback(() => {
    setTheme('dark');
    setProfileMode('AUTO');
    setManualProfileOverride('AUTO');
    handleToggleTicker(true);
    handleToggleStartupEnabled(true);
    handleToggleStartupCalmNoise(true);
    handleChangeScreensaverTimeout(60);
    handleToggleSoundFx(true);
    handleChangeVoiceRate(1.0);
    handleClearPinnedAmbient();
    handleChangeTextScale('standard');
    handleToggleReduceMotion(false);
    handleToggleWatermark(true);
    handleTogglePrivacyCurtain(false);
    handleChangeRegionEdition('Global');
    handleChangeTimeFormat('24h');
    handleChangeTimeZone('auto');
    handleChangeTempUnit('C');
    handleChangeWeatherLocation(DEFAULT_WEATHER_LOCATION);
    handleChangeCursorSettings({ enabled: true, speed: 1.0, size: 'medium' });
    handleChangeParentalControls({
      enabled: false,
      pin: '',
      hideBreaking: false,
      lockStreamScout: false,
      lockMediaCommons: false,
    });
    handleToggleKidsMode(false);
    handleChangeKidsScreenTimeMinutes(30);
    handleChangeSeasonMode('auto');
    resetMediaSettings();
    try {
      localStorage.removeItem('newsrule_setup_completed_v1');
      localStorage.removeItem('newsrule_mediacommons_welcomed_v1');
      localStorage.removeItem('newsrule_streamscout_welcomed_v1');
    } catch {
      // Storage ignore
    }
    clearSavedCustomTheme();
    setCustomTheme(DEFAULT_CUSTOM_THEME);
    setShowFirstBootAnimation(true);
    setShowFirstTimeSetup(true);
    speechAnchor.stop();
    soundFx.stopStartupAmbience();
  }, [
    handleToggleTicker,
    handleToggleStartupEnabled,
    handleToggleStartupCalmNoise,
    handleChangeScreensaverTimeout,
    handleToggleSoundFx,
    handleChangeVoiceRate,
    handleClearPinnedAmbient,
    handleChangeTextScale,
    handleToggleReduceMotion,
    handleToggleWatermark,
    handleTogglePrivacyCurtain,
    handleChangeRegionEdition,
    handleChangeTimeFormat,
    handleChangeTimeZone,
    handleChangeTempUnit,
    handleChangeWeatherLocation,
    handleChangeCursorSettings,
    handleChangeParentalControls,
    handleChangeSeasonMode,
  ]);

  // Subscribe to Firebase Auth state (optional equal-access accounts)
  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setLastCloudSyncAt(null);
        setAccountSyncError(null);
      }
    });
    return unsubscribe;
  }, []);

  const getCurrentSyncedPrefs = useCallback((): SyncedUserPreferences => ({
    language: currentLanguage,
    theme,
    profileMode,
    regionEdition,
    timeFormat,
    timeZone,
    tempUnit,
    weatherLocation,
    cursorSettings,
    textScale,
    reduceMotion,
    showTicker,
    startupEnabled,
    startupCalmNoise,
    soundFxEnabled,
    voiceRate,
    screensaverTimeoutSec,
  }), [
    currentLanguage,
    theme,
    profileMode,
    regionEdition,
    timeFormat,
    timeZone,
    tempUnit,
    weatherLocation,
    cursorSettings,
    textScale,
    reduceMotion,
    showTicker,
    startupEnabled,
    startupCalmNoise,
    soundFxEnabled,
    voiceRate,
    screensaverTimeoutSec,
  ]);

  const applySyncedPrefs = useCallback((p: Partial<SyncedUserPreferences>) => {
    if (p.language) {
      setCurrentLanguage(p.language);
      saveAppLanguage(p.language);
    }
    if (p.theme === 'dark' || p.theme === 'white-contrast') setTheme(p.theme);
    if (p.profileMode === 'AUTO' || p.profileMode === 'LEGACY' || p.profileMode === 'MODERN') {
      setProfileMode(p.profileMode);
      setManualProfileOverride(p.profileMode);
    }
    if (p.regionEdition) handleChangeRegionEdition(p.regionEdition);
    if (p.timeFormat) handleChangeTimeFormat(p.timeFormat);
    if (p.timeZone && isValidTimeZone(p.timeZone)) handleChangeTimeZone(p.timeZone);
    if (p.tempUnit) handleChangeTempUnit(p.tempUnit);
    if (p.weatherLocation) handleChangeWeatherLocation(p.weatherLocation);
    if (p.cursorSettings) handleChangeCursorSettings(p.cursorSettings);
    if (p.textScale) handleChangeTextScale(p.textScale);
    if (typeof p.reduceMotion === 'boolean') handleToggleReduceMotion(p.reduceMotion);
    if (typeof p.showTicker === 'boolean') handleToggleTicker(p.showTicker);
    if (typeof p.startupEnabled === 'boolean') handleToggleStartupEnabled(p.startupEnabled);
    if (typeof p.startupCalmNoise === 'boolean') handleToggleStartupCalmNoise(p.startupCalmNoise);
    if (typeof p.soundFxEnabled === 'boolean') handleToggleSoundFx(p.soundFxEnabled);
    if (typeof p.voiceRate === 'number') handleChangeVoiceRate(p.voiceRate);
    if (typeof p.screensaverTimeoutSec === 'number') {
      handleChangeScreensaverTimeout(p.screensaverTimeoutSec);
    }
  }, [
    handleChangeRegionEdition,
    handleChangeTimeFormat,
    handleChangeTimeZone,
    handleChangeTempUnit,
    handleChangeWeatherLocation,
    handleChangeCursorSettings,
    handleChangeTextScale,
    handleToggleReduceMotion,
    handleToggleTicker,
    handleToggleStartupEnabled,
    handleToggleStartupCalmNoise,
    handleToggleSoundFx,
    handleChangeVoiceRate,
    handleChangeScreensaverTimeout,
  ]);

  const handleSignInAccount = useCallback(async (providerId: SignInProviderId, loginHint?: string) => {
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const user = await signInWithProvider(providerId, loginHint);
      setAuthUser(user);
      setActiveLocalProfileId(null);
      setActiveLocalProfileIdState(null);
      const saved = await loadUserPreferences(user);
      if (saved) {
        applySyncedPrefs(saved);
        setFamilyEntries(upsertCloudFamilyEntry(user, providerId, saved));
      } else {
        const current = getCurrentSyncedPrefs();
        await saveUserPreferences(user, current);
        setFamilyEntries(upsertCloudFamilyEntry(user, providerId, current));
      }
      setLastCloudSyncAt(new Date().toISOString());
    } catch (err) {
      const friendly = formatAuthErrorMessage(err, providerId);
      if (friendly) {
        setAccountSyncError(friendly);
      }
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [applySyncedPrefs, getCurrentSyncedPrefs]);

  const handleEmailSignIn = useCallback(async (email: string, password: string) => {
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const user = await signInWithEmailAccount(email, password);
      setAuthUser(user);
      setActiveLocalProfileId(null);
      setActiveLocalProfileIdState(null);
      const saved = await loadUserPreferences(user);
      if (saved) {
        applySyncedPrefs(saved);
        setFamilyEntries(upsertCloudFamilyEntry(user, 'email', saved));
      } else {
        const current = getCurrentSyncedPrefs();
        await saveUserPreferences(user, current);
        setFamilyEntries(upsertCloudFamilyEntry(user, 'email', current));
      }
      setLastCloudSyncAt(new Date().toISOString());
    } catch (err) {
      const friendly = formatAuthErrorMessage(err, 'email');
      if (friendly) {
        setAccountSyncError(friendly);
      }
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [applySyncedPrefs, getCurrentSyncedPrefs]);

  const handleEmailSignUp = useCallback(async (email: string, password: string, displayName: string) => {
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const user = await signUpWithEmailAccount(email, password, displayName);
      setAuthUser(user);
      setActiveLocalProfileId(null);
      setActiveLocalProfileIdState(null);
      const current = getCurrentSyncedPrefs();
      await saveUserPreferences(user, current);
      setFamilyEntries(upsertCloudFamilyEntry(user, 'email', current));
      setLastCloudSyncAt(new Date().toISOString());
    } catch (err) {
      const friendly = formatAuthErrorMessage(err, 'email');
      if (friendly) {
        setAccountSyncError(friendly);
      }
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [getCurrentSyncedPrefs]);

  const handleSendPasswordReset = useCallback(async (email: string) => {
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      await sendPasswordResetForEmail(email);
    } catch (err) {
      const friendly = formatAuthErrorMessage(err, 'email');
      if (friendly) {
        setAccountSyncError(friendly);
      }
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, []);

  const handleSignOutAccount = useCallback(async () => {
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      await signOutAccount();
      setAuthUser(null);
      setLastCloudSyncAt(null);
    } catch (err) {
      setAccountSyncError('Could not sign out right now.');
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, []);

  const handleSavePrefsToCloud = useCallback(async () => {
    if (!authUser) return;
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const current = getCurrentSyncedPrefs();
      await saveUserPreferences(authUser, current);
      setFamilyEntries(upsertCloudFamilyEntry(authUser, undefined, current));
      setLastCloudSyncAt(new Date().toISOString());
    } catch (err) {
      setAccountSyncError('Could not save settings to cloud. Check connection and try again.');
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [authUser, getCurrentSyncedPrefs]);

  const handleLoadPrefsFromCloud = useCallback(async () => {
    if (!authUser) return;
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const saved = await loadUserPreferences(authUser);
      if (saved) {
        applySyncedPrefs(saved);
        setFamilyEntries(upsertCloudFamilyEntry(authUser, undefined, saved));
        setLastCloudSyncAt(new Date().toISOString());
      } else {
        setAccountSyncError('No saved cloud preferences found yet. Save your current settings first.');
        throw new Error('No saved preferences');
      }
    } catch (err) {
      if (err instanceof Error && err.message !== 'No saved preferences') {
        setAccountSyncError('Could not load settings from cloud. Check connection and try again.');
      }
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [authUser, applySyncedPrefs]);

  const handleDeleteAccountData = useCallback(async () => {
    if (!authUser) return;
    setIsAccountSyncing(true);
    setAccountSyncError(null);
    try {
      const removedId = `cloud:${authUser.uid}`;
      await deleteAccountDataAndSignOut(authUser);
      setFamilyEntries(removeFamilyEntry(removedId));
      setAuthUser(null);
      setLastCloudSyncAt(null);
    } catch (err) {
      setAccountSyncError('Could not delete account data right now. Please sign in again and retry.');
      throw err;
    } finally {
      setIsAccountSyncing(false);
    }
  }, [authUser]);

  // Save current preferences into the active local family profile before switching away
  const snapshotActiveProfile = useCallback(() => {
    const currentPrefs = getCurrentSyncedPrefs();
    if (!authUser && activeLocalProfileId) {
      setFamilyEntries(savePrefsSnapshotForEntry(activeLocalProfileId, currentPrefs));
    } else if (authUser) {
      setFamilyEntries(upsertCloudFamilyEntry(authUser, undefined, currentPrefs));
    }
  }, [authUser, activeLocalProfileId, getCurrentSyncedPrefs]);

  const handleAddLocalProfile = useCallback((displayName: string, accentColor: string) => {
    snapshotActiveProfile();
    const { entries, created } = createLocalFamilyProfile(
      displayName,
      accentColor,
      getCurrentSyncedPrefs()
    );
    setFamilyEntries(entries);
    if (authUser) {
      void signOutAccount().catch(() => undefined);
      setAuthUser(null);
      setLastCloudSyncAt(null);
    }
    setActiveLocalProfileId(created.id);
    setActiveLocalProfileIdState(created.id);
  }, [snapshotActiveProfile, getCurrentSyncedPrefs, authUser]);

  const handleRemoveFamilyEntry = useCallback((entryId: string) => {
    setFamilyEntries(removeFamilyEntry(entryId));
    if (activeLocalProfileId === entryId) {
      setActiveLocalProfileId(null);
      setActiveLocalProfileIdState(null);
    }
  }, [activeLocalProfileId]);

  const handleSwitchToGuest = useCallback(async () => {
    snapshotActiveProfile();
    setAccountSyncError(null);
    if (authUser) {
      await signOutAccount();
      setAuthUser(null);
      setLastCloudSyncAt(null);
    }
    setActiveLocalProfileId(null);
    setActiveLocalProfileIdState(null);
  }, [snapshotActiveProfile, authUser]);

  const handleSwitchFamilyEntry = useCallback(async (entry: SavedFamilyEntry): Promise<{ prefillEmail?: string } | void> => {
    snapshotActiveProfile();
    setAccountSyncError(null);

    if (entry.kind === 'local') {
      if (authUser) {
        await signOutAccount();
        setAuthUser(null);
        setLastCloudSyncAt(null);
      }
      setActiveLocalProfileId(entry.id);
      setActiveLocalProfileIdState(entry.id);
      if (entry.prefsSnapshot) {
        applySyncedPrefs(entry.prefsSnapshot);
      }
      return;
    }

    // Cloud family account — only apply cloud prefs after sign-in succeeds
    if (authUser && entry.firebaseUid === authUser.uid) {
      return;
    }
    if (entry.firebaseProviderId === 'password' && entry.email) {
      if (authUser) {
        await signOutAccount();
        setAuthUser(null);
        setLastCloudSyncAt(null);
      }
      setPrefillEmailRequest(entry.email);
      setSettingsInitialTab('account');
      setShowSettingsModal(true);
      return { prefillEmail: entry.email };
    }
    await handleSignInAccount(entry.providerId || 'google', entry.email);
  }, [snapshotActiveProfile, authUser, applySyncedPrefs, handleSignInAccount]);

  // Burn-in screensaver idle monitor (paused during Startup, Ambient Mode, StreamScout, MediaCommons, or Settings)
  useEffect(() => {
    if (
      screensaverTimeoutSec <= 0 ||
      isScreensaverActive ||
      isAmbientMode ||
      showFirstTimeSetup ||
      showStartup ||
      kidsModeEnabled ||
      showStreamScout ||
      showMediaCommons ||
      showBrowser ||
      showSettingsModal ||
      showVoiceModal ||
      Boolean(pendingLockedTarget)
    ) {
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    const resetIdleTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setIsScreensaverActive(true);
      }, screensaverTimeoutSec * 1000);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [
    screensaverTimeoutSec,
    isScreensaverActive,
    isAmbientMode,
    showFirstTimeSetup,
    showStartup,
    kidsModeEnabled,
    showStreamScout,
    showMediaCommons,
    showBrowser,
    showSettingsModal,
    showVoiceModal,
    pendingLockedTarget,
  ]);

  // Subscribe to dynamic UI translation pack updates across all 102 languages
  useEffect(() => {
    const unsub = subscribeTranslations(() => {
      setTranslationsVersion((v) => v + 1);
    });
    return unsub;
  }, []);

  // Synchronize speechAnchor, HTML lang/dir attributes, and dynamic UI bundle with active language
  useEffect(() => {
    speechAnchor.setLanguage(currentLanguage);
    document.documentElement.lang = currentLanguage;

    if (!hasTranslationsLoaded(currentLanguage)) {
      setIsTranslatingUi(true);
      AIStudioClient.fetchUiTranslations(currentLanguage).finally(() => {
        setIsTranslatingUi(false);
        setTranslationsVersion((v) => v + 1);
      });
    } else {
      setIsTranslatingUi(false);
    }
  }, [currentLanguage]);

  // Fetch summarized news via AIStudioClient
  const fetchCategoryNews = useCallback(
    (cat: NewsCategory, legacyMode: boolean, lang?: AppLanguage) => {
      if (cat === 'Weather') {
        setIsFetchingAi(false);
        return;
      }
      const activeLang = lang || currentLanguage;
      setIsFetchingAi(true);
      AIStudioClient.fetchSummarizedNews(cat, legacyMode, activeLang, {
        onSuccess: (articles) => {
          setNewsByCat((prev) => ({ ...prev, [`${cat}_${activeLang}`]: articles }));
          setIsFetchingAi(false);
        },
        onFailure: () => {
          setIsFetchingAi(false);
        },
      });
    },
    [currentLanguage]
  );

  useEffect(() => {
    fetchCategoryNews(activeCategory, activeProfile === 'LEGACY_LITE', currentLanguage);
  }, [activeCategory, activeProfile, currentLanguage, fetchCategoryNews]);

  const kidSafeHideBreaking = parentalControls.enabled && parentalControls.hideBreaking;

  const visibleCategories = useMemo(
    () => (kidSafeHideBreaking ? CATEGORIES.filter((c) => c !== 'Breaking') : CATEGORIES),
    [kidSafeHideBreaking]
  );

  useEffect(() => {
    if (kidSafeHideBreaking && activeCategory === 'Breaking') {
      setActiveCategory('All');
      setFocusedIndex(0);
    }
  }, [kidSafeHideBreaking, activeCategory]);

  // Live filtered articles
  const filteredArticles = useMemo(() => {
    const cacheKey = `${activeCategory}_${currentLanguage}`;
    const fromAi = newsByCat[cacheKey];
    let list: NewsArticle[];
    if (fromAi && fromAi.length > 0) {
      list = fromAi;
    } else {
      const localizedPool = getMockArticlesForLanguage(currentLanguage);
      if (activeCategory === 'All') {
        list = localizedPool;
      } else {
        const filtered = localizedPool.filter((a) => a.category === activeCategory);
        list = filtered.length > 0 ? filtered : localizedPool;
      }
    }

    if (kidSafeHideBreaking) {
      const safeList = list.filter((a) => !a.isBreaking && a.category !== 'Breaking');
      return safeList;
    }
    return list;
  }, [activeCategory, currentLanguage, newsByCat, kidSafeHideBreaking]);

  useEffect(() => {
    setFocusedIndex((prev) => {
      if (filteredArticles.length === 0) return 0;
      return prev >= filteredArticles.length ? filteredArticles.length - 1 : prev;
    });
  }, [filteredArticles.length]);

  // Clock update for TV broadcast header
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(formatClockTime(now, timeFormat, timeZone, true));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [timeFormat, timeZone]);

  // Listen to speech anchor status changes
  useEffect(() => {
    const unsub = speechAnchor.subscribe((speaking) => {
      setIsSpeaking(speaking);
    });
    return unsub;
  }, []);

  // Language change handler
  const handleSelectLanguage = useCallback(
    (lang: AppLanguage) => {
      setCurrentLanguage(lang);
      saveAppLanguage(lang);
      speechAnchor.setLanguage(lang);
      fetchCategoryNews(activeCategory, activeProfile === 'LEGACY_LITE', lang);
    },
    [activeCategory, activeProfile, fetchCategoryNews]
  );

  // Toggle profile mode (Legacy Lite vs Modern Rich)
  const handleToggleProfile = useCallback(() => {
    setProfileMode((prev) => {
      let next: ProfileOverride;
      if (prev === 'LEGACY') next = 'MODERN';
      else if (prev === 'MODERN') next = 'LEGACY';
      else {
        next = activeProfile === 'LEGACY_LITE' ? 'MODERN' : 'LEGACY';
      }
      setManualProfileOverride(next);
      return next;
    });
  }, [activeProfile]);

  const handleSelectProfileMode = (mode: ProfileOverride) => {
    setProfileMode(mode);
    setManualProfileOverride(mode);
  };

  const handleRefreshHardware = useCallback(async () => {
    setIsProbingHardware(true);
    const fresh = detectHardwareSpecs();
    setHardwareSpecs(fresh);
    const fps = await measureRefreshRateFps(320);
    setHardwareSpecs((prev) => ({ ...prev, fps, fpsMeasured: true }));
    setIsProbingHardware(false);
  }, []);

  // Measure real display refresh rate once after mount so FPS telemetry is live
  useEffect(() => {
    let active = true;
    measureRefreshRateFps(320).then((fps) => {
      if (active) {
        setHardwareSpecs((prev) => ({ ...prev, fps, fpsMeasured: true }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleAcceptTerms = () => {
    setTermsAccepted(true);
    try {
      localStorage.setItem('newsrule_terms_accepted', 'true');
    } catch {
      // Storage error
    }
  };

  const handleCompleteFirstBoot = useCallback(() => {
    setShowFirstBootAnimation(false);
  }, []);

  const handleCompleteStartup = useCallback(() => {
    setShowStartup(false);
  }, []);

  // Toggle Voice Anchor Read Aloud
  const handleToggleSpeech = useCallback(
    (overrideArticle?: NewsArticle) => {
      if (isSpeaking) {
        speechAnchor.stop();
      } else {
        const targetArticle =
          overrideArticle || activeArticle || filteredArticles[focusedIndex] || filteredArticles[0];
        if (targetArticle) {
          speechAnchor.speakArticle(
            targetArticle.title,
            targetArticle.aiSummary,
            targetArticle.fullContent,
            currentLanguage
          );
        }
      }
    },
    [isSpeaking, activeArticle, filteredArticles, focusedIndex, currentLanguage]
  );

  const openStreamScoutWithGate = useCallback(() => {
    if (showStreamScout) {
      setShowStreamScout(false);
      return;
    }
    if (parentalControls.enabled && parentalControls.lockStreamScout) {
      setShowMediaCommons(false);
      setPinPromptInput('');
      setPinPromptError(null);
      setPendingLockedTarget('streamscout');
      return;
    }
    setShowMediaCommons(false);
    setShowStreamScout(true);
  }, [showStreamScout, parentalControls.enabled, parentalControls.lockStreamScout]);

  const openMediaCommonsWithGate = useCallback(() => {
    if (showMediaCommons) {
      setShowMediaCommons(false);
      return;
    }
    if (parentalControls.enabled && parentalControls.lockMediaCommons) {
      setShowStreamScout(false);
      setPinPromptInput('');
      setPinPromptError(null);
      setPendingLockedTarget('mediacommons');
      return;
    }
    setShowStreamScout(false);
    setShowMediaCommons(true);
  }, [showMediaCommons, parentalControls.enabled, parentalControls.lockMediaCommons]);

  // Honor Media Station X (MSX) deep-link launch targets once on initial mount
  const msxLaunchHandledRef = useRef<boolean>(false);
  useEffect(() => {
    if (msxLaunchHandledRef.current) return;
    msxLaunchHandledRef.current = true;
    const msx = detectMsxRuntime();
    if (!msx.launchTarget) return;
    switch (msx.launchTarget) {
      case 'streams':
        openStreamScoutWithGate();
        break;
      case 'media':
        openMediaCommonsWithGate();
        break;
      case 'browser':
        setShowBrowser(true);
        break;
      case 'kids':
        handleToggleKidsMode(true);
        break;
      case 'weather':
        setActiveCategory('Weather');
        break;
      case 'settings':
        setShowSettingsModal(true);
        break;
      case 'ambient':
        setIsAmbientMode(true);
        break;
      default:
        break;
    }
  }, [openStreamScoutWithGate, openMediaCommonsWithGate, handleToggleKidsMode]);

  const handleSubmitPinGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentalControls.pin) {
      setPinPromptError('Locked in Kid-Safe mode. Disable lock inside Settings [G].');
      return;
    }
    if (pinPromptInput === parentalControls.pin) {
      soundFx.playSelect();
      const target = pendingLockedTarget;
      setPendingLockedTarget(null);
      setPinPromptInput('');
      setPinPromptError(null);
      if (target === 'streamscout') {
        setShowMediaCommons(false);
        setShowStreamScout(true);
      } else if (target === 'mediacommons') {
        setShowStreamScout(false);
        setShowMediaCommons(true);
      }
    } else {
      soundFx.playBack();
      setPinPromptError('Incorrect 4-digit PIN.');
      setPinPromptInput('');
    }
  };

  // TV D-Pad Navigation Handler (Side news bar on both Legacy Lite and Modern Rich)
  const handleNavigate = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      if (activeArticle) return;

      const isRtl = langMeta.dir === 'rtl';
      const toMenuDir = isRtl ? 'right' : 'left';
      const toContentDir = isRtl ? 'left' : 'right';

      if (direction === toMenuDir) {
        setFocusZone('menu');
        return;
      }
      if (direction === toContentDir) {
        setFocusZone('content');
        return;
      }
      if (direction === 'up') {
        if (focusZone === 'menu') {
          const catIdx = visibleCategories.indexOf(activeCategory);
          if (catIdx > 0) {
            setActiveCategory(visibleCategories[catIdx - 1]);
            setFocusedIndex(0);
          }
        } else {
          setFocusedIndex((prev) => (prev > 0 ? prev - 1 : 0));
        }
      } else if (direction === 'down') {
        if (focusZone === 'menu') {
          const catIdx = visibleCategories.indexOf(activeCategory);
          if (catIdx < visibleCategories.length - 1) {
            setActiveCategory(visibleCategories[catIdx + 1]);
            setFocusedIndex(0);
          }
        } else {
          setFocusedIndex((prev) => (prev < filteredArticles.length - 1 ? prev + 1 : prev));
        }
      }
    },
    [activeArticle, langMeta.dir, focusZone, activeCategory, visibleCategories, filteredArticles.length]
  );

  const handleSelectCurrent = useCallback(() => {
    if (
      showFirstTimeSetup ||
      kidsModeEnabled ||
      showSettingsModal ||
      showBrowser ||
      showVoiceModal ||
      showTermsModal ||
      showDiagnosticsModal ||
      showSecurityModal ||
      showLanguageModal ||
      showPlayReviewModal ||
      showFamilyPopover ||
      Boolean(pendingLockedTarget)
    ) {
      return;
    }
    if (activeArticle) return;

    if (focusZone === 'menu') {
      setFocusZone('content');
      return;
    }

    const item = filteredArticles[focusedIndex];
    if (item) {
      setActiveArticle(item);
      setArticlesReadCount((prev) => {
        const next = prev + 1;
        if (next === 2) {
          setTimeout(() => {
            setShowPlayReviewModal(true);
          }, 1500);
        }
        return next;
      });
    }
  }, [
    showFirstTimeSetup,
    kidsModeEnabled,
    showSettingsModal,
    showBrowser,
    showVoiceModal,
    showTermsModal,
    showDiagnosticsModal,
    showSecurityModal,
    showLanguageModal,
    showPlayReviewModal,
    showFamilyPopover,
    pendingLockedTarget,
    activeArticle,
    focusZone,
    filteredArticles,
    focusedIndex,
  ]);

  const handleBack = useCallback(() => {
    if (showFirstTimeSetup || kidsModeEnabled) return;
    if (showFamilyPopover) {
      setShowFamilyPopover(false);
      return;
    }
    if (pendingLockedTarget) {
      setPendingLockedTarget(null);
      return;
    }
    if (activeArticle) {
      setActiveArticle(null);
      return;
    }
    if (showBrowser) {
      setShowBrowser(false);
      return;
    }
    if (showVoiceModal) {
      setShowVoiceModal(false);
      return;
    }
    if (showSettingsModal) {
      setShowSettingsModal(false);
      return;
    }
    if (showLanguageModal) {
      setShowLanguageModal(false);
      return;
    }
    if (showPlayReviewModal) {
      setShowPlayReviewModal(false);
      return;
    }
    if (showTeletext) {
      setShowTeletext(false);
      return;
    }
    if (showTermsModal) {
      setShowTermsModal(false);
      return;
    }
    if (showDiagnosticsModal) {
      setShowDiagnosticsModal(false);
      return;
    }
    if (showSecurityModal) {
      setShowSecurityModal(false);
      return;
    }
    if (focusZone === 'content') {
      setFocusZone('menu');
      return;
    }
    if (activeCategory !== 'All') {
      setActiveCategory('All');
      setFocusedIndex(0);
    }
  }, [
    showFirstTimeSetup,
    kidsModeEnabled,
    showFamilyPopover,
    pendingLockedTarget,
    activeArticle,
    showBrowser,
    showVoiceModal,
    showSettingsModal,
    showLanguageModal,
    showPlayReviewModal,
    showTeletext,
    showTermsModal,
    showDiagnosticsModal,
    showSecurityModal,
    focusZone,
    activeCategory,
  ]);

  // Global TV Remote Keyboard Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        showFirstTimeSetup ||
        showStartup ||
        kidsModeEnabled ||
        isScreensaverActive ||
        isAmbientMode ||
        showStreamScout ||
        showMediaCommons ||
        showBrowser ||
        showSettingsModal ||
        showVoiceModal ||
        showTeletext ||
        showFamilyPopover
      ) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        if (e.key === 'Escape' && pendingLockedTarget) {
          e.preventDefault();
          soundFx.playBack();
          setPendingLockedTarget(null);
        }
        return;
      }

      // Let LanguageSelectModal handle 1-9, D-Pad, Enter, and Esc/Backspace exclusively while open
      if (showLanguageModal) {
        if (e.key === 'l' || e.key === 'L') {
          e.preventDefault();
          soundFx.playBack();
          setShowLanguageModal(false);
        }
        return;
      }

      // Isolate modal dialogs so background D-pad and mode hotkeys cannot trigger underneath
      if (
        Boolean(pendingLockedTarget) ||
        Boolean(activeArticle) ||
        showTermsModal ||
        showDiagnosticsModal ||
        showSecurityModal ||
        showPlayReviewModal
      ) {
        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          soundFx.playBack();
          handleBack();
        } else if (showTermsModal && (e.key === 's' || e.key === 'S')) {
          e.preventDefault();
          soundFx.playBack();
          setShowTermsModal(false);
        } else if (Boolean(activeArticle) && (e.key === 'p' || e.key === 'P')) {
          e.preventDefault();
          soundFx.playSelect();
          handleToggleSpeech();
        }
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          soundFx.playFocus();
          handleNavigate('down');
          break;
        case 'ArrowUp':
          e.preventDefault();
          soundFx.playFocus();
          handleNavigate('up');
          break;
        case 'ArrowRight':
          e.preventDefault();
          soundFx.playFocus();
          handleNavigate('right');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          soundFx.playFocus();
          handleNavigate('left');
          break;
        case 'Enter':
          e.preventDefault();
          soundFx.playSelect();
          handleSelectCurrent();
          break;
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          soundFx.playBack();
          handleBack();
          break;
        case 't':
        case 'T':
          e.preventDefault();
          soundFx.playToggleMode();
          handleToggleProfile();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          soundFx.playToggleMode();
          handleToggleTheme();
          break;
        case 'b':
        case 'B':
          e.preventDefault();
          soundFx.playSelect();
          setIsScreensaverActive(true);
          break;
        case 'a':
        case 'A':
          e.preventDefault();
          soundFx.playSelect();
          setIsAmbientMode((prev) => !prev);
          break;
        case 'v':
        case 'V':
          e.preventDefault();
          soundFx.playSelect();
          openStreamScoutWithGate();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          soundFx.playSelect();
          openMediaCommonsWithGate();
          break;
        case 'w':
        case 'W':
          e.preventDefault();
          soundFx.playSelect();
          setActiveCategory('Weather');
          setFocusZone('content');
          break;
        case 'p':
        case 'P':
        case ' ':
          e.preventDefault();
          soundFx.playSelect();
          handleToggleSpeech();
          break;
        case 'x':
        case 'X':
          e.preventDefault();
          soundFx.playSelect();
          setShowTeletext((prev) => !prev);
          break;
        case 's':
        case 'S':
          e.preventDefault();
          soundFx.playSelect();
          setShowTermsModal((prev) => !prev);
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          soundFx.playSelect();
          setShowLanguageModal((prev) => !prev);
          break;
        case 'g':
        case 'G':
          e.preventDefault();
          soundFx.playSelect();
          setShowSettingsModal((prev) => !prev);
          break;
        case 'k':
        case 'K':
          e.preventDefault();
          soundFx.playSelect();
          setShowVoiceModal((prev) => !prev);
          break;
        case 'j':
        case 'J':
          e.preventDefault();
          soundFx.playSelect();
          handleToggleKidsMode(true);
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          soundFx.playSelect();
          setShowBrowser(true);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showFirstTimeSetup,
    showStartup,
    kidsModeEnabled,
    isScreensaverActive,
    isAmbientMode,
    showStreamScout,
    showMediaCommons,
    showBrowser,
    showSettingsModal,
    showVoiceModal,
    showTeletext,
    showFamilyPopover,
    showLanguageModal,
    pendingLockedTarget,
    activeArticle,
    showTermsModal,
    showDiagnosticsModal,
    showSecurityModal,
    showPlayReviewModal,
    handleNavigate,
    handleSelectCurrent,
    handleBack,
    handleToggleProfile,
    handleToggleTheme,
    handleToggleSpeech,
    handleToggleKidsMode,
    openStreamScoutWithGate,
    openMediaCommonsWithGate,
  ]);

  const handleExecuteVoiceCommand = useCallback(
    async (transcript: string): Promise<string> => {
      const parsed = parseVoiceCommand(transcript, filteredArticles);
      const { action } = parsed;

      switch (action.type) {
        case 'weather': {
          setActiveCategory('Weather');
          setFocusZone('content');
          if (action.query) {
            const matches = await AIStudioClient.searchWeatherLocations(action.query);
            if (matches.length > 0) {
              handleChangeWeatherLocation(matches[0]);
              return `Weather → ${matches[0].city}, ${matches[0].country}`;
            }
            return `Opened Weather (no station matched "${action.query}")`;
          }
          return parsed.label;
        }
        case 'category':
          setActiveCategory(action.category);
          setFocusedIndex(0);
          setFocusZone('content');
          return parsed.label;
        case 'theme':
          setTheme(action.theme);
          return parsed.label;
        case 'profile':
          setProfileMode(action.profile);
          setManualProfileOverride(action.profile);
          return parsed.label;
        case 'openModal':
          if (action.modal === 'streamscout') openStreamScoutWithGate();
          else if (action.modal === 'mediacommons') openMediaCommonsWithGate();
          else if (action.modal === 'teletext') setShowTeletext(true);
          else if (action.modal === 'ambient') setIsAmbientMode(true);
          else if (action.modal === 'screensaver') setIsScreensaverActive(true);
          else if (action.modal === 'settings') setShowSettingsModal(true);
          else if (action.modal === 'language') setShowLanguageModal(true);
          else if (action.modal === 'diagnostics') setShowDiagnosticsModal(true);
          else if (action.modal === 'terms') setShowTermsModal(true);
          else if (action.modal === 'security') setShowSecurityModal(true);
          else if (action.modal === 'startup') setShowStartup(true);
          return parsed.label;
        case 'speech':
          if (action.mode === 'stop') {
            speechAnchor.stop();
          } else {
            const target = activeArticle || filteredArticles[focusedIndex] || filteredArticles[0];
            if (target) {
              speechAnchor.speakArticle(
                target.title,
                target.aiSummary,
                target.fullContent,
                currentLanguage
              );
            }
          }
          return parsed.label;
        case 'soundFx':
          handleToggleSoundFx(action.enabled);
          return parsed.label;
        case 'navigate':
          handleNavigate(action.direction);
          return parsed.label;
        case 'select':
          handleSelectCurrent();
          return parsed.label;
        case 'back':
          handleBack();
          return parsed.label;
        case 'openArticle':
          setActiveArticle(action.article);
          return parsed.label;
        default:
          return parsed.label;
      }
    },
    [
      filteredArticles,
      handleChangeWeatherLocation,
      openStreamScoutWithGate,
      openMediaCommonsWithGate,
      activeArticle,
      focusedIndex,
      currentLanguage,
      handleToggleSoundFx,
      handleNavigate,
      handleSelectCurrent,
      handleBack,
    ]
  );

  const isLegacy = activeProfile === 'LEGACY_LITE';
  const activeSeason = useMemo(
    () => resolveActiveSeason(seasonMode, new Date(), timeZone),
    [seasonMode, timeZone]
  );

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col select-none text-zinc-950 dark:text-zinc-100 ${
        customTheme.enabled && customTheme.imageUrl
          ? 'bg-transparent font-sans'
          : isLegacy
          ? 'bg-white dark:bg-black font-mono transition-none'
          : 'bg-white dark:bg-[#08080a] font-sans'
      }`}
    >
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Full-Viewport Custom Photo Theme Background Layer */}
      {customTheme.enabled && customTheme.imageUrl && (
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
        >
          <img
            src={customTheme.imageUrl}
            alt=""
            className="w-full h-full object-cover scale-105"
            style={{
              filter: customTheme.blurPx > 0 ? `blur(${customTheme.blurPx}px)` : undefined,
            }}
          />
          <div
            className="absolute inset-0 transition-colors"
            style={{
              backgroundColor:
                customTheme.baseTone === 'light'
                  ? `rgba(255, 255, 255, ${customTheme.dimOpacity})`
                  : `rgba(8, 8, 12, ${customTheme.dimOpacity})`,
            }}
          />
        </div>
      )}

      {/* Custom Configurable TV Pointer Cursor */}
      <TvCursor settings={cursorSettings} theme={effectiveTheme} />

      {/* Seasonal Ambient Sparkles & Celebratory Burst */}
      {activeSeason && !isLegacy && !kidsModeEnabled && !showFirstTimeSetup && !showStartup && (
        <SeasonalAmbientSparkles season={activeSeason} />
      )}
      <NewYearFireworksOverlay burstKey={fireworksBurstKey} season={activeSeason || 'new-year'} />

      {/* First-Boot Power-On Animation (plays once right before first-time setup) */}
      <FirstBootScreen
        isOpen={showFirstTimeSetup && showFirstBootAnimation}
        onComplete={handleCompleteFirstBoot}
        activeProfile={activeProfile}
        hardwareSpecs={hardwareSpecs}
        soundFxEnabled={soundFxEnabled}
      />

      {/* First-Time Boot Setup Screen (only runs once until completed or factory reset) */}
      <FirstTimeSetupScreen
        isOpen={showFirstTimeSetup && !showFirstBootAnimation}
        onComplete={() => {
          try {
            localStorage.setItem('newsrule_setup_completed_v1', 'true');
          } catch {
            // Storage ignore
          }
          setShowFirstBootAnimation(false);
          setShowFirstTimeSetup(false);
        }}
        language={currentLanguage}
        onSelectLanguage={handleSelectLanguage}
        onOpenAllLanguages={() => setShowLanguageModal(true)}
        isLanguageModalOpen={showLanguageModal}
        theme={theme}
        onChangeTheme={(next) => setTheme(next)}
        profileMode={profileMode}
        activeProfile={activeProfile}
        hardwareSpecs={hardwareSpecs}
        onSelectProfileMode={handleSelectProfileMode}
        weatherLocation={weatherLocation}
        onChangeWeatherLocation={handleChangeWeatherLocation}
        tempUnit={tempUnit}
        onChangeTempUnit={handleChangeTempUnit}
        timeFormat={timeFormat}
        onChangeTimeFormat={handleChangeTimeFormat}
        timeZone={timeZone}
        onChangeTimeZone={handleChangeTimeZone}
        cursorSettings={cursorSettings}
        onChangeCursorSettings={handleChangeCursorSettings}
        soundFxEnabled={soundFxEnabled}
        onToggleSoundFx={handleToggleSoundFx}
        authUser={authUser}
        authReady={authReady}
        isAccountSyncing={isAccountSyncing}
        lastCloudSyncAt={lastCloudSyncAt}
        accountSyncError={accountSyncError}
        familyEntries={familyEntries}
        activeLocalProfileId={activeLocalProfileId}
        onSwitchFamilyEntry={handleSwitchFamilyEntry}
        onSwitchToGuest={handleSwitchToGuest}
        onAddLocalProfile={handleAddLocalProfile}
        onRemoveFamilyEntry={handleRemoveFamilyEntry}
        onSignIn={handleSignInAccount}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onSendPasswordReset={handleSendPasswordReset}
        onSignOut={handleSignOutAccount}
        onSavePrefsToCloud={handleSavePrefsToCloud}
        onLoadPrefsFromCloud={handleLoadPrefsFromCloud}
        onDeleteAccountData={handleDeleteAccountData}
      />

      {/* Broadcast Startup Intro Animation */}
      <StartupAnimation
        isOpen={showStartup && !showFirstTimeSetup}
        onComplete={handleCompleteStartup}
        language={currentLanguage}
        profile={activeProfile}
        profileOverride={profileMode}
        hardwareSpecs={hardwareSpecs}
        theme={effectiveTheme}
        articles={filteredArticles}
        screensaverTimeoutSec={screensaverTimeoutSec}
        onSelectLeadArticle={(article) => setActiveArticle(article)}
        defaultAudioEnabled={startupCalmNoise}
        timeFormat={timeFormat}
        timeZone={timeZone}
        tempUnit={tempUnit}
        regionEdition={regionEdition}
        weatherLocation={weatherLocation}
      />

      {/* Safe Full-Screen Kids Mode Experience */}
      <KidsModeView
        isOpen={kidsModeEnabled && !showFirstTimeSetup && !showStartup}
        onExit={() => handleToggleKidsMode(false)}
        parentalControls={parentalControls}
        screenTimeMinutes={kidsScreenTimeMinutes}
        language={currentLanguage}
        tempUnit={tempUnit}
        timeFormat={timeFormat}
        timeZone={timeZone}
        weatherLocation={weatherLocation}
        onChangeWeatherLocation={handleChangeWeatherLocation}
      />

      {/* Built-In Multi-Tab Internet Browser (blocked while in Kids Mode) */}
      <InternetBrowserModal
        isOpen={showBrowser && !kidsModeEnabled && !showFirstTimeSetup && !showStartup}
        onClose={() => setShowBrowser(false)}
        language={currentLanguage}
      />

      {/* Serene Full-Bleed TV Ambient Mode */}
      <AmbientMode
        isOpen={isAmbientMode}
        onClose={() => setIsAmbientMode(false)}
        articles={filteredArticles}
        onSelectArticle={(article) => setActiveArticle(article)}
        currentLanguage={currentLanguage}
        isSpeaking={isSpeaking}
        onToggleSpeech={(article) => handleToggleSpeech(article)}
        pinnedScenes={pinnedAmbientMedia.map((m) => ({
          src: m.thumbUrl || m.url,
          caption: `${m.title} · ${m.author}`,
        }))}
        timeFormat={timeFormat}
        timeZone={timeZone}
        tempUnit={tempUnit}
        weatherLocation={weatherLocation}
      />

      {/* Merged StreamScout TV Live Broadcast Channels */}
      <StreamScoutView
        isOpen={showStreamScout}
        onClose={() => setShowStreamScout(false)}
        language={currentLanguage}
        profile={activeProfile}
      />

      {/* Merged MediaCommons Open Archive */}
      <MediaCommonsView
        isOpen={showMediaCommons}
        onClose={() => setShowMediaCommons(false)}
        language={currentLanguage}
        profile={activeProfile}
        pinnedAmbientIds={pinnedAmbientMedia.map((m) => m.id)}
        onPinToAmbient={handlePinAmbientMedia}
        activeThemeImageUrl={customTheme.enabled ? customTheme.imageUrl : undefined}
        onUseAsTheme={handleUseMediaCommonsAsTheme}
      />

      {/* OLED / Plasma Burn-In Pixel-Shift Screensaver */}
      <BurnInScreensaver
        isActive={isScreensaverActive}
        onWake={() => setIsScreensaverActive(false)}
        articles={filteredArticles}
        currentLanguage={currentLanguage}
        timeFormat={timeFormat}
        timeZone={timeZone}
      />

      {/* Anti-Screen Recording & Anti-Copy Security Shield */}
      <SecurityShield
        showDetailsModal={showSecurityModal}
        onCloseDetailsModal={() => setShowSecurityModal(false)}
        onOpenTerms={() => setShowTermsModal(true)}
        privacyCurtainEnabled={privacyCurtainEnabled}
        watermarkEnabled={watermarkEnabled}
      />

      {/* Top Bar Contract: 3-Zone Architecture */}
      <header
        className={`sticky top-0 z-30 px-6 lg:px-12 py-3.5 border-b border-zinc-300 dark:border-zinc-800/80 backdrop-blur-md flex items-center justify-between gap-8 ${
          customTheme.enabled
            ? 'bg-white/75 dark:bg-zinc-950/75'
            : 'bg-white/95 dark:bg-zinc-950/95'
        }`}
      >
        {/* Zone 1: Brand Wordmark (Click to replay startup slate) */}
        <button
          type="button"
          onClick={() => {
            soundFx.playSelect();
            setShowStartup(true);
          }}
          title="NewsRule TV Startup Screen"
          className="flex items-center gap-3 shrink-0 text-start hover:opacity-85 transition-opacity"
        >
          <img
            src="/newsrule-logo.jpg"
            alt="NewsRule TV Official Logo"
            className="w-8 h-8 rounded-lg object-cover border border-zinc-300 dark:border-amber-400/50 shadow-sm shrink-0 bg-zinc-950"
          />
          <span className="text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-white uppercase whitespace-nowrap">
            News<span className="text-amber-700 dark:text-amber-400">Rule</span> TV
          </span>
        </button>

        {/* Zone 2: Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-3 lg:gap-4 text-xs font-mono font-medium text-zinc-600 dark:text-zinc-400 overflow-x-auto min-w-0">
          <button
            onClick={() => {
              soundFx.playSelect();
              setActiveCategory('All');
              setFocusZone('content');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white ${
              activeCategory !== 'Weather' ? 'text-zinc-950 dark:text-amber-400 font-bold' : ''
            }`}
          >
            {t.headerLiveWire}
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              openStreamScoutWithGate();
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title={`${t.streamScoutTitle} [V]`}
          >
            {parentalControls.enabled && parentalControls.lockStreamScout ? (
              <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            ) : (
              <Film className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            )}
            <span>{t.headerStreamScout} [V]</span>
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              openMediaCommonsWithGate();
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title={`${t.mediaCommonsTitle} [M]`}
          >
            {parentalControls.enabled && parentalControls.lockMediaCommons ? (
              <Lock className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
            ) : (
              <Library className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
            )}
            <span>{t.headerMediaCommons} [M]</span>
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              setActiveCategory('Weather');
              setFocusZone('content');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1 ${
              activeCategory === 'Weather' ? 'text-zinc-950 dark:text-amber-400 font-bold' : ''
            }`}
          >
            <CloudSun className="w-3.5 h-3.5" />
            <span>{t.headerWeather} [W]</span>
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              setShowTeletext(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t.headerTeletext} [X]</span>
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              setIsAmbientMode(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title={`${t.ambientTitle} [A]`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            <span>{t.headerAmbient} [A]</span>
          </button>

          <button
            onClick={() => {
              soundFx.playToggleMode();
              handleToggleTheme();
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title="Switch White High-Contrast / Dark Broadcast Theme [C]"
          >
            <SunMoon className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            <span>{theme === 'white-contrast' ? `${t.headerDarkTheme} [C]` : `${t.headerWhiteTheme} [C]`}</span>
          </button>

          <button
            onClick={() => {
              soundFx.playSelect();
              setIsScreensaverActive(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title="Launch OLED Burn-In Screensaver [B]"
          >
            <MoonStar className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            <span>{t.headerSaver} [B]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              setShowBrowser(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-950 dark:hover:text-white flex items-center gap-1"
            title="Open Internet Browser [I]"
          >
            <Compass className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
            <span>Browser [I]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              handleToggleKidsMode(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-sky-700 dark:hover:text-sky-300 flex items-center gap-1 text-sky-700 dark:text-sky-400 font-bold"
            title="Enter Kids Mode [J]"
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Kids [J]</span>
          </button>
        </nav>

        {/* Zone 3: Primary Language Action & Compact Utilities */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Live Clock */}
          <div className="hidden lg:flex items-center gap-1.5 text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
            <span>{currentTime || '00:00:00'}</span>
            {timeZone !== 'auto' && (
              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-400">
                {getShortTimeZoneAbbr(timeZone)}
              </span>
            )}
          </div>

          {/* Primary Action: Language Selector */}
          <button
            onClick={() => {
              soundFx.playSelect();
              setShowLanguageModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-amber-400 border border-zinc-950 dark:border-zinc-700/80 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            title={`${t.selectLanguageTitle} (${TOTAL_SUPPORTED_LANGUAGES} Languages) [L]`}
          >
            <Globe className={`w-3.5 h-3.5 text-amber-400 dark:text-cyan-400 ${isTranslatingUi || isFetchingAi ? 'animate-spin' : ''}`} />
            <span>{currentLanguage.toUpperCase()}</span>
            <span className="text-zinc-200 dark:text-zinc-300 font-sans hidden xl:inline font-medium">
              {isTranslatingUi ? t.translatingLabel : langMeta.nativeLabel}
            </span>
            <span className="text-[10px] text-zinc-300 dark:text-zinc-400 font-sans hidden sm:inline">[L]</span>
          </button>

          {/* Voice Command Mic */}
          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              setShowVoiceModal(true);
            }}
            className="p-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-amber-400 border border-zinc-950 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 dark:border-amber-400 transition-colors"
            title="Voice Command Mic [K]"
            aria-label="Voice Command Mic"
          >
            <Mic className="w-4 h-4" />
          </button>

          {/* Account / Family Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                soundFx.playSelect();
                setShowFamilyPopover((prev) => !prev);
              }}
              className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-800 transition-colors flex items-center gap-1.5"
              title={
                authUser
                  ? `Switch Account (${authUser.displayName || authUser.email})`
                  : activeLocalProfileId
                  ? `Switch Profile (${
                      familyEntries.find((e) => e.id === activeLocalProfileId)?.displayName || 'Family'
                    })`
                  : 'Family Accounts & Switcher'
              }
              aria-label="Switch Family Account"
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Account'}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover"
                />
              ) : !authUser && activeLocalProfileId ? (
                (() => {
                  const local = familyEntries.find((e) => e.id === activeLocalProfileId);
                  return local ? (
                    <span
                      className="w-4 h-4 rounded-full text-[9px] font-mono font-bold text-white flex items-center justify-center"
                      style={{ backgroundColor: local.accentColor }}
                    >
                      {getInitials(local.displayName)}
                    </span>
                  ) : (
                    <User className="w-4 h-4" />
                  );
                })()
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>
            <FamilySwitcherPopover
              isOpen={showFamilyPopover}
              onClose={() => setShowFamilyPopover(false)}
              authUser={authUser}
              activeLocalProfileId={activeLocalProfileId}
              familyEntries={familyEntries}
              onSwitchToEntry={(entry) => {
                void handleSwitchFamilyEntry(entry).catch(() => undefined);
              }}
              onSwitchToGuest={() => {
                void handleSwitchToGuest().catch(() => undefined);
              }}
              onOpenManageAccounts={() => {
                setSettingsInitialTab('account');
                setShowSettingsModal(true);
              }}
            />
          </div>

          {/* TV Settings */}
          <button
            onClick={() => {
              soundFx.playSelect();
              setSettingsInitialTab('general');
              setShowSettingsModal(true);
            }}
            className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-900 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-amber-400 dark:border-zinc-800 transition-colors"
            title={`${t.settingsTitle} [G]`}
            aria-label={t.settingsTitle}
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Hardware Specs & Burn-In Config */}
          <button
            onClick={() => {
              soundFx.playSelect();
              setShowDiagnosticsModal(true);
            }}
            className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-cyan-400 dark:border-zinc-800 transition-colors"
            title="Hardware Specs & Burn-In Saver Settings"
            aria-label="Hardware Specs"
          >
            <Cpu className="w-4 h-4" />
          </button>

          {/* Seasonal Decor Toggle / Celebrate */}
          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              if (activeSeason) {
                setFireworksBurstKey((k) => k + 1);
              } else {
                handleChangeSeasonMode('auto');
                setFireworksBurstKey((k) => k + 1);
              }
            }}
            className={`p-1.5 rounded-lg border transition-colors ${
              activeSeason
                ? 'bg-amber-100 hover:bg-amber-200 text-amber-800 border-amber-400/70 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:text-amber-300 dark:border-amber-400/50'
                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-800'
            }`}
            title={
              activeSeason
                ? `Launch ${SEASON_META[activeSeason].label} Celebration`
                : 'Enable Auto Season Decor'
            }
            aria-label={
              activeSeason
                ? `Launch ${SEASON_META[activeSeason].label} Celebration`
                : 'Enable Auto Season Decor'
            }
          >
            <Sparkles className="w-4 h-4" />
          </button>

          {/* Google Play Review Star */}
          <button
            onClick={() => {
              soundFx.playSelect();
              setShowPlayReviewModal(true);
            }}
            className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-amber-700 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-amber-400 dark:border-zinc-800 transition-colors"
            title="Google Play Store Review"
            aria-label="Google Play Review"
          >
            <Star className="w-4 h-4 fill-amber-500/20" />
          </button>
        </div>

        {/* Subtle Twinkling Seasonal Garland along Header Edge */}
        {activeSeason && !isLegacy && <SeasonalGarland season={activeSeason} />}
      </header>

      {/* Seasonal Broadcast Banner (Auto Season / New Year 2027 Countdown) */}
      {activeSeason && !kidsModeEnabled && !showFirstTimeSetup && !showStartup && (
        <SeasonalBanner
          season={activeSeason}
          isAuto={seasonMode === 'auto'}
          timeZone={timeZone}
          onCelebrate={() => {
            soundFx.playSelect();
            setFireworksBurstKey((k) => k + 1);
          }}
          onDismiss={() => {
            soundFx.playBack();
            handleChangeSeasonMode('off');
          }}
        />
      )}

      {/* Main Broadcast Stage */}
      <main dir={langMeta.dir} className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col">
        {isLegacy ? (
          <LegacyLiteView
            articles={filteredArticles}
            focusedIndex={focusedIndex}
            onSelectArticle={(article) => setActiveArticle(article)}
            onArticleFocus={(idx) => setFocusedIndex(idx)}
            activeCategory={activeCategory}
            onSelectCategory={(cat) => {
              setActiveCategory(cat);
              setFocusedIndex(0);
            }}
            categories={visibleCategories}
            focusZone={focusZone}
            onSetFocusZone={(zone) => setFocusZone(zone)}
            language={currentLanguage}
            tempUnit={tempUnit}
            weatherLocation={weatherLocation}
            onChangeWeatherLocation={handleChangeWeatherLocation}
          />
        ) : (
          <ModernRichView
            articles={filteredArticles}
            focusedIndex={focusedIndex}
            onSelectArticle={(article) => setActiveArticle(article)}
            onArticleFocus={(idx) => setFocusedIndex(idx)}
            activeCategory={activeCategory}
            onSelectCategory={(cat) => {
              setActiveCategory(cat);
              setFocusedIndex(0);
            }}
            categories={visibleCategories}
            focusZone={focusZone}
            onSetFocusZone={(zone) => setFocusZone(zone)}
            language={currentLanguage}
            tempUnit={tempUnit}
            weatherLocation={weatherLocation}
            onChangeWeatherLocation={handleChangeWeatherLocation}
          />
        )}
      </main>

      {/* Lower-Third News Marquee Ticker */}
      {showTicker && (
        <footer className="sticky bottom-0 z-30 bg-zinc-100 dark:bg-zinc-950 border-t-2 border-zinc-300 dark:border-zinc-800 text-zinc-900 dark:text-zinc-200 text-xs font-mono select-none">
          <div className="flex items-center">
            {/* Breaking Channel Mark */}
            <div className="bg-red-700 dark:bg-red-600 px-4 py-2.5 font-bold text-white flex items-center gap-2 uppercase tracking-wider shrink-0 shadow-md">
              <Radio className="w-3.5 h-3.5" />
              <span>{t.newsWire}</span>
            </div>

            {/* Scrolling Ticker Text */}
            <div className="flex-1 overflow-hidden py-2 px-3 whitespace-nowrap bg-white dark:bg-zinc-900/90 text-zinc-800 dark:text-zinc-300">
              <div className="inline-block animate-marquee hover:pause">
                {!kidSafeHideBreaking && (
                  <>
                    <span className="text-amber-800 dark:text-amber-400 font-bold mr-2">{t.tickerBreaking}</span>
                    <span>{t.tickerItems.breaking}</span>
                    <span className="mx-4 text-zinc-400 dark:text-zinc-600">■</span>
                  </>
                )}
                <span className="text-cyan-800 dark:text-cyan-400 font-bold mr-2">{t.tickerTech}</span>
                <span>{t.tickerItems.tech}</span>
                <span className="mx-4 text-zinc-400 dark:text-zinc-600">■</span>
                <span className="text-emerald-800 dark:text-emerald-400 font-bold mr-2">{t.tickerMarkets}</span>
                <span>{t.tickerItems.markets}</span>
                <span className="mx-4 text-zinc-400 dark:text-zinc-600">■</span>
                <span className="text-purple-800 dark:text-purple-400 font-bold mr-2">{t.tickerPolicy}</span>
                <span>{t.tickerItems.policy}</span>
              </div>
            </div>

            {/* Remote Navigation Guide */}
            <div className="hidden md:flex items-center gap-3 px-4 py-2 text-[11px] text-zinc-700 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-950 border-l border-zinc-300 dark:border-zinc-800 shrink-0 font-mono">
              <span>{t.navHints.navigate}</span>
              <span>{t.navHints.open}</span>
              <span>{t.navHints.mode}</span>
              <span>{t.navHints.language}</span>
              <span>[C] {t.themeHint}</span>
              <span>[B] {t.saverHint}</span>
              <span>[G] {t.settingsTitle}</span>
            </div>
          </div>
        </footer>
      )}

      {/* Virtual TV Remote Controller */}
      <VirtualTvRemote
        onNavigate={handleNavigate}
        onSelect={handleSelectCurrent}
        onBack={handleBack}
        onToggleMode={handleToggleProfile}
        onToggleTeletext={() => setShowTeletext((prev) => !prev)}
        onOpenTerms={() => setShowTermsModal(true)}
        onOpenDiagnostics={() => setShowDiagnosticsModal(true)}
        onToggleSpeech={() => handleToggleSpeech()}
        onOpenLanguage={() => setShowLanguageModal(true)}
        onSelectWeather={() => {
          setActiveCategory('Weather');
          setFocusZone('content');
        }}
        onToggleTheme={handleToggleTheme}
        onStartScreensaver={() => setIsScreensaverActive(true)}
        onStartAmbient={() => setIsAmbientMode(true)}
        onOpenStreamScout={openStreamScoutWithGate}
        onOpenMediaCommons={openMediaCommonsWithGate}
        onOpenSettings={() => setShowSettingsModal(true)}
        onOpenVoice={() => setShowVoiceModal(true)}
        soundFxEnabled={soundFxEnabled}
        onToggleSoundFx={handleToggleSoundFx}
        isSpeaking={isSpeaking}
        currentProfile={activeProfile}
        isTeletextOpen={showTeletext}
        currentLanguage={currentLanguage}
        currentTheme={effectiveTheme}
      />

      {/* Article Detail Reader Modal */}
      <ArticleDetailModal
        article={activeArticle}
        isOpen={Boolean(activeArticle)}
        onClose={() => setActiveArticle(null)}
        isSpeaking={isSpeaking}
        onToggleSpeech={() => handleToggleSpeech()}
        profile={activeProfile}
        language={currentLanguage}
      />

      {/* Retro Teletext View Modal */}
      <TeletextView
        isOpen={showTeletext}
        onClose={() => setShowTeletext(false)}
        articles={filteredArticles}
        onSelectArticle={(article) => {
          setShowTeletext(false);
          setActiveArticle(article);
        }}
        language={currentLanguage}
      />

      {/* Terms of Service Modal */}
      <TermsModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
        onAccept={handleAcceptTerms}
        isAccepted={termsAccepted}
      />

      {/* Hardware Diagnostics & Burn-In Config Modal */}
      <HardwareDiagnosticsModal
        isOpen={showDiagnosticsModal}
        onClose={() => setShowDiagnosticsModal(false)}
        metrics={hardwareSpecs}
        currentMode={profileMode}
        onSelectMode={handleSelectProfileMode}
        onRefreshMetrics={handleRefreshHardware}
        isProbing={isProbingHardware}
        screensaverTimeoutSec={screensaverTimeoutSec}
        onChangeScreensaverTimeout={handleChangeScreensaverTimeout}
        onLaunchScreensaver={() => setIsScreensaverActive(true)}
      />

      {/* Language Select Modal */}
      <LanguageSelectModal
        isOpen={showLanguageModal}
        onClose={() => setShowLanguageModal(false)}
        currentLanguage={currentLanguage}
        onSelectLanguage={handleSelectLanguage}
      />

      {/* Google Play Review Modal */}
      <GooglePlayReviewModal
        isOpen={showPlayReviewModal}
        onClose={() => setShowPlayReviewModal(false)}
        language={currentLanguage}
      />

      {/* Voice Command Microphone Overlay */}
      <VoiceControlOverlay
        isOpen={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
        language={currentLanguage}
        onExecuteTranscript={handleExecuteVoiceCommand}
      />

      {/* Unified TV Settings Modal */}
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => {
          setShowSettingsModal(false);
          setSettingsInitialTab(undefined);
          setPrefillEmailRequest(null);
        }}
        initialTab={settingsInitialTab}
        prefillEmail={prefillEmailRequest}
        onClearPrefillEmail={() => setPrefillEmailRequest(null)}
        authUser={authUser}
        authReady={authReady}
        isAccountSyncing={isAccountSyncing}
        lastCloudSyncAt={lastCloudSyncAt}
        accountSyncError={accountSyncError}
        onSignIn={handleSignInAccount}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onSendPasswordReset={handleSendPasswordReset}
        onSignOut={handleSignOutAccount}
        onSavePrefsToCloud={handleSavePrefsToCloud}
        onLoadPrefsFromCloud={handleLoadPrefsFromCloud}
        onDeleteAccountData={handleDeleteAccountData}
        familyEntries={familyEntries}
        activeLocalProfileId={activeLocalProfileId}
        onSwitchFamilyEntry={handleSwitchFamilyEntry}
        onSwitchToGuest={handleSwitchToGuest}
        onAddLocalProfile={handleAddLocalProfile}
        onRemoveFamilyEntry={handleRemoveFamilyEntry}
        language={currentLanguage}
        onOpenLanguageModal={() => setShowLanguageModal(true)}
        theme={effectiveTheme}
        onChangeTheme={(next) => {
          if (customTheme.enabled) {
            const disabled: CustomThemeSettings = { ...customTheme, enabled: false };
            setCustomTheme(disabled);
            saveCustomTheme(disabled);
          }
          setTheme(next);
        }}
        customTheme={customTheme}
        onChangeCustomTheme={handleChangeCustomTheme}
        onResetCustomTheme={handleResetCustomTheme}
        onOpenMediaCommons={openMediaCommonsWithGate}
        onOpenStreamScout={openStreamScoutWithGate}
        onOpenBrowser={() => setShowBrowser(true)}
        onReplaySetup={() => {
          setShowFirstBootAnimation(true);
          setShowFirstTimeSetup(true);
        }}
        seasonMode={seasonMode}
        activeSeason={activeSeason}
        onChangeSeasonMode={handleChangeSeasonMode}
        onCelebrateSeason={() => setFireworksBurstKey((k) => k + 1)}
        profileMode={profileMode}
        activeProfile={activeProfile}
        hardwareSpecs={hardwareSpecs}
        onSelectProfileMode={handleSelectProfileMode}
        showTicker={showTicker}
        onToggleTicker={handleToggleTicker}
        startupEnabled={startupEnabled}
        onToggleStartupEnabled={handleToggleStartupEnabled}
        startupCalmNoise={startupCalmNoise}
        onToggleStartupCalmNoise={handleToggleStartupCalmNoise}
        onReplayStartup={() => setShowStartup(true)}
        textScale={textScale}
        onChangeTextScale={handleChangeTextScale}
        reduceMotion={reduceMotion}
        onToggleReduceMotion={handleToggleReduceMotion}
        watermarkEnabled={watermarkEnabled}
        onToggleWatermark={handleToggleWatermark}
        privacyCurtainEnabled={privacyCurtainEnabled}
        onTogglePrivacyCurtain={handleTogglePrivacyCurtain}
        regionEdition={regionEdition}
        onChangeRegionEdition={handleChangeRegionEdition}
        timeFormat={timeFormat}
        onChangeTimeFormat={handleChangeTimeFormat}
        timeZone={timeZone}
        onChangeTimeZone={handleChangeTimeZone}
        tempUnit={tempUnit}
        onChangeTempUnit={handleChangeTempUnit}
        weatherLocation={weatherLocation}
        onChangeWeatherLocation={handleChangeWeatherLocation}
        cursorSettings={cursorSettings}
        onChangeCursorSettings={handleChangeCursorSettings}
        parentalControls={parentalControls}
        onChangeParentalControls={handleChangeParentalControls}
        kidsModeEnabled={kidsModeEnabled}
        onToggleKidsMode={handleToggleKidsMode}
        kidsScreenTimeMinutes={kidsScreenTimeMinutes}
        onChangeKidsScreenTimeMinutes={handleChangeKidsScreenTimeMinutes}
        screensaverTimeoutSec={screensaverTimeoutSec}
        onChangeScreensaverTimeout={handleChangeScreensaverTimeout}
        onLaunchScreensaver={() => setIsScreensaverActive(true)}
        onLaunchAmbient={() => setIsAmbientMode(true)}
        pinnedAmbientMedia={pinnedAmbientMedia}
        onClearPinnedAmbient={handleClearPinnedAmbient}
        soundFxEnabled={soundFxEnabled}
        onToggleSoundFx={handleToggleSoundFx}
        voiceRate={voiceRate}
        onChangeVoiceRate={handleChangeVoiceRate}
        isSpeaking={isSpeaking}
        onTestVoice={() => handleToggleSpeech()}
        onClearOfflineCache={handleClearOfflineCache}
        onOpenDiagnostics={() => setShowDiagnosticsModal(true)}
        onOpenSecurity={() => setShowSecurityModal(true)}
        onOpenTerms={() => setShowTermsModal(true)}
        onOpenPlayReview={() => setShowPlayReviewModal(true)}
        onResetDefaults={handleResetDefaults}
      />

      {/* Parental PIN Gate Modal */}
      {pendingLockedTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md"
          onClick={() => setPendingLockedTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border-2 border-zinc-900 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                <div>
                  <h3 className="font-display font-bold text-base">
                    {pendingLockedTarget === 'streamscout' ? t.headerStreamScout : t.headerMediaCommons}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                    {t.settingsKidSafeFilter}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFx.playBack();
                  setPendingLockedTarget(null);
                }}
                className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {parentalControls.pin ? (
              <form onSubmit={handleSubmitPinGate} className="space-y-3">
                <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                  Enter 4-digit Parental PIN to open this broadcast channel.
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  value={pinPromptInput}
                  onChange={(e) => {
                    setPinPromptInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setPinPromptError(null);
                  }}
                  placeholder="••••"
                  className="w-full px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono text-center text-lg tracking-[0.5em]"
                />
                {pinPromptError && (
                  <p className="text-xs font-mono text-red-600 dark:text-red-400 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>{pinPromptError}</span>
                  </p>
                )}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      setPendingLockedTarget(null);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
                  >
                    {t.close}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                  >
                    Unlock
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                  This channel is locked by Kid-Safe Filter. Manage restrictions inside Settings [G].
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      setPendingLockedTarget(null);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
                  >
                    {t.close}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      setPendingLockedTarget(null);
                      setShowSettingsModal(true);
                    }}
                    className="px-4 py-2 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                  >
                    {t.settingsTitle}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
