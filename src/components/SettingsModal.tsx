import React, { useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  BookMarked,
  Check,
  Clock,
  Compass,
  Cpu,
  ExternalLink,
  EyeOff,
  Film,
  Globe,
  HardDrive,
  History,
  Library,
  LifeBuoy,
  Lock,
  MapPin,
  Monitor,
  MoonStar,
  MousePointer2,
  Pin,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Star,
  SunMoon,
  Thermometer,
  Trash2,
  Tv,
  Type,
  Unlock,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  CursorSettings,
  CursorSize,
  CustomThemeSettings,
  DeviceProfile,
  HardwareMetrics,
  MediaCommonsItem,
  ParentalControlSettings,
  ProfileOverride,
  RegionEdition,
  TemperatureUnit,
  TextScale,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import {
  AppLanguage,
  TOTAL_SUPPORTED_LANGUAGES,
  getLanguageMeta,
  getTranslations,
} from '../services/i18n';
import {
  TIME_ZONE_OPTIONS,
  formatClockTime,
  getResolvedTimeZoneName,
  getShortTimeZoneAbbr,
} from '../services/timeUtils';
import {
  DEFAULT_WEATHER_LOCATION,
  PRESET_WEATHER_LOCATIONS,
} from '../services/weatherLocations';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';
import { CURRENT_APP_VERSION } from '../services/deviceEnvironment';
import { SupportUpdatesPanel } from './SupportUpdatesPanel';
import { AccountPanel } from './AccountPanel';
import { CustomThemePanel } from './CustomThemePanel';
import type { SignInProviderId } from '../lib/firebase';
import type { SavedFamilyEntry } from '../services/familyAccounts';
import {
  BUILT_IN_ENGINES,
  BrowserSettings,
  DEFAULT_SETTINGS as DEFAULT_BROWSER_SETTINGS,
  SearchEngineOption,
  getActiveSearchEngine,
  loadSettings as loadBrowserSettings,
  sanitizeHttpUrl,
  saveSettings as saveBrowserSettings,
} from '../services/browserSettings';
import {
  SEASON_META,
  SEASON_MODE_OPTIONS,
  SeasonId,
  SeasonMode,
} from '../services/seasonalDecor';
import {
  DEFAULT_MEDIA_SETTINGS,
  MEDIACOMMONS_WELCOME_KEY,
  MEDIA_COMMONS_FILTERS,
  MEDIA_COMMONS_TOPICS,
  MediaSuiteSettings,
  STREAMSCOUT_WELCOME_KEY,
  STREAM_SCOUT_CATEGORIES,
  loadMediaSettings,
  resetMediaSettings,
  saveMediaSettings,
} from '../services/mediaSettings';

export type SettingsTab =
  | 'general'
  | 'account'
  | 'display'
  | 'browser'
  | 'media'
  | 'language'
  | 'parental'
  | 'audio'
  | 'system'
  | 'support';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  onOpenLanguageModal: () => void;
  theme: 'dark' | 'white-contrast';
  onChangeTheme: (next: 'dark' | 'white-contrast') => void;
  profileMode: ProfileOverride;
  activeProfile: DeviceProfile;
  hardwareSpecs: HardwareMetrics;
  onSelectProfileMode: (mode: ProfileOverride) => void;
  showTicker: boolean;
  onToggleTicker: (val: boolean) => void;
  startupEnabled: boolean;
  onToggleStartupEnabled: (val: boolean) => void;
  startupCalmNoise: boolean;
  onToggleStartupCalmNoise: (val: boolean) => void;
  onReplayStartup: () => void;
  textScale: TextScale;
  onChangeTextScale: (scale: TextScale) => void;
  reduceMotion: boolean;
  onToggleReduceMotion: (val: boolean) => void;
  watermarkEnabled: boolean;
  onToggleWatermark: (val: boolean) => void;
  privacyCurtainEnabled: boolean;
  onTogglePrivacyCurtain: (val: boolean) => void;
  regionEdition: RegionEdition;
  onChangeRegionEdition: (region: RegionEdition) => void;
  timeFormat: TimeFormat;
  onChangeTimeFormat: (fmt: TimeFormat) => void;
  timeZone: TimeZoneSetting;
  onChangeTimeZone: (tz: TimeZoneSetting) => void;
  tempUnit: TemperatureUnit;
  onChangeTempUnit: (unit: TemperatureUnit) => void;
  weatherLocation: WeatherLocation;
  onChangeWeatherLocation: (loc: WeatherLocation) => void;
  cursorSettings: CursorSettings;
  onChangeCursorSettings: (next: CursorSettings) => void;
  parentalControls: ParentalControlSettings;
  onChangeParentalControls: (next: ParentalControlSettings) => void;
  kidsModeEnabled: boolean;
  onToggleKidsMode: (val: boolean) => void;
  kidsScreenTimeMinutes: number;
  onChangeKidsScreenTimeMinutes: (mins: number) => void;
  screensaverTimeoutSec: number;
  onChangeScreensaverTimeout: (sec: number) => void;
  onLaunchScreensaver: () => void;
  onLaunchAmbient: () => void;
  pinnedAmbientMedia: MediaCommonsItem[];
  onClearPinnedAmbient: () => void;
  soundFxEnabled: boolean;
  onToggleSoundFx: (val: boolean) => void;
  voiceRate: number;
  onChangeVoiceRate: (rate: number) => void;
  isSpeaking: boolean;
  onTestVoice: () => void;
  onClearOfflineCache: () => number;
  onOpenDiagnostics: () => void;
  onOpenSecurity: () => void;
  onOpenTerms: () => void;
  onOpenPlayReview: () => void;
  onResetDefaults: () => void;
  initialTab?: SettingsTab;
  authUser: FirebaseUser | null;
  authReady: boolean;
  isAccountSyncing: boolean;
  lastCloudSyncAt: string | null;
  accountSyncError: string | null;
  onSignIn: (providerId: SignInProviderId) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSavePrefsToCloud: () => Promise<void>;
  onLoadPrefsFromCloud: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
  familyEntries: SavedFamilyEntry[];
  activeLocalProfileId: string | null;
  onSwitchFamilyEntry: (entry: SavedFamilyEntry) => Promise<{ prefillEmail?: string } | void>;
  onSwitchToGuest: () => Promise<void>;
  onAddLocalProfile: (displayName: string, accentColor: string) => void;
  onRemoveFamilyEntry: (entryId: string) => void;
  customTheme: CustomThemeSettings;
  onChangeCustomTheme: (next: CustomThemeSettings) => { ok: boolean; error?: string };
  onResetCustomTheme: () => void;
  onOpenMediaCommons?: () => void;
  onOpenStreamScout?: () => void;
  onOpenBrowser?: () => void;
  onReplaySetup?: () => void;
  seasonMode: SeasonMode;
  activeSeason: SeasonId | null;
  onChangeSeasonMode: (mode: SeasonMode) => void;
  onCelebrateSeason?: () => void;
  prefillEmail?: string | null;
  onClearPrefillEmail?: () => void;
}

const VOICE_SPEED_OPTIONS = [
  { label: '0.8x Calm', value: 0.8 },
  { label: '1.0x Standard', value: 1.0 },
  { label: '1.2x Fast', value: 1.2 },
  { label: '1.4x Brief', value: 1.4 },
];

const SAVER_TIMEOUT_OPTIONS = [
  { label: '30s', val: 30 },
  { label: '60s', val: 60 },
  { label: '2m', val: 120 },
  { label: '5m', val: 300 },
  { label: 'Off', val: 0 },
];

const REGION_EDITIONS: RegionEdition[] = [
  'Global',
  'Caucasus & Caspian',
  'Europe',
  'Americas',
  'Asia-Pacific',
  'Middle East',
];

function SwitchControl({
  checked,
  disabled = false,
  onToggle,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 ${
        disabled ? 'opacity-45 cursor-not-allowed' : ''
      } ${
        checked
          ? 'bg-zinc-950 dark:bg-amber-400 justify-end'
          : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white dark:bg-zinc-950 shadow" />
    </button>
  );
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  language,
  onOpenLanguageModal,
  theme,
  onChangeTheme,
  profileMode,
  activeProfile,
  hardwareSpecs,
  onSelectProfileMode,
  showTicker,
  onToggleTicker,
  startupEnabled,
  onToggleStartupEnabled,
  startupCalmNoise,
  onToggleStartupCalmNoise,
  onReplayStartup,
  textScale,
  onChangeTextScale,
  reduceMotion,
  onToggleReduceMotion,
  watermarkEnabled,
  onToggleWatermark,
  privacyCurtainEnabled,
  onTogglePrivacyCurtain,
  regionEdition,
  onChangeRegionEdition,
  timeFormat,
  onChangeTimeFormat,
  timeZone,
  onChangeTimeZone,
  tempUnit,
  onChangeTempUnit,
  weatherLocation,
  onChangeWeatherLocation,
  cursorSettings,
  onChangeCursorSettings,
  parentalControls,
  onChangeParentalControls,
  kidsModeEnabled,
  onToggleKidsMode,
  kidsScreenTimeMinutes,
  onChangeKidsScreenTimeMinutes,
  screensaverTimeoutSec,
  onChangeScreensaverTimeout,
  onLaunchScreensaver,
  onLaunchAmbient,
  pinnedAmbientMedia,
  onClearPinnedAmbient,
  soundFxEnabled,
  onToggleSoundFx,
  voiceRate,
  onChangeVoiceRate,
  isSpeaking,
  onTestVoice,
  onClearOfflineCache,
  onOpenDiagnostics,
  onOpenSecurity,
  onOpenTerms,
  onOpenPlayReview,
  onResetDefaults,
  initialTab,
  authUser,
  authReady,
  isAccountSyncing,
  lastCloudSyncAt,
  accountSyncError,
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSendPasswordReset,
  onSignOut,
  onSavePrefsToCloud,
  onLoadPrefsFromCloud,
  onDeleteAccountData,
  familyEntries,
  activeLocalProfileId,
  onSwitchFamilyEntry,
  onSwitchToGuest,
  onAddLocalProfile,
  onRemoveFamilyEntry,
  customTheme,
  onChangeCustomTheme,
  onResetCustomTheme,
  onOpenMediaCommons,
  onOpenStreamScout,
  onOpenBrowser,
  onReplaySetup,
  seasonMode,
  activeSeason,
  onChangeSeasonMode,
  onCelebrateSeason,
  prefillEmail,
  onClearPrefillEmail,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'general');

  // Shared browser configuration state synced with localStorage
  const [browserConfig, setBrowserConfig] = useState<BrowserSettings>(() => loadBrowserSettings());
  const [customEngineName, setCustomEngineName] = useState<string>('');
  const [customEngineUrl, setCustomEngineUrl] = useState<string>('');
  const [customEngineError, setCustomEngineError] = useState<string | null>(null);
  const [browserNotice, setBrowserNotice] = useState<string | null>(null);

  // Shared StreamScout TV & Media Commons configuration state
  const [mediaConfig, setMediaConfig] = useState<MediaSuiteSettings>(() => loadMediaSettings());
  const [customTopicInput, setCustomTopicInput] = useState<string>(() => loadMediaSettings().mediaCommonsDefaultTopic);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const updateMediaConfig = (patch: Partial<MediaSuiteSettings>) => {
    setMediaConfig((prev) => {
      const next = { ...prev, ...patch };
      saveMediaSettings(next);
      return next;
    });
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'general');
      setBrowserConfig(loadBrowserSettings());
      const loadedMedia = loadMediaSettings();
      setMediaConfig(loadedMedia);
      setCustomTopicInput(loadedMedia.mediaCommonsDefaultTopic);
      setCustomEngineError(null);
      setBrowserNotice(null);
      setMediaNotice(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (isOpen && activeTab === 'browser') {
      setBrowserConfig(loadBrowserSettings());
    }
    if (isOpen && activeTab === 'media') {
      const loadedMedia = loadMediaSettings();
      setMediaConfig(loadedMedia);
      setCustomTopicInput(loadedMedia.mediaCommonsDefaultTopic);
    }
  }, [isOpen, activeTab]);

  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [weatherSearch, setWeatherSearch] = useState<string>('');
  const [weatherResults, setWeatherResults] = useState<WeatherLocation[]>([]);
  const [isSearchingWeather, setIsSearchingWeather] = useState<boolean>(false);

  // Parental PIN inline management
  const [isParentalUnlocked, setIsParentalUnlocked] = useState<boolean>(
    !parentalControls.enabled || !parentalControls.pin
  );
  const [pinEntryInput, setPinEntryInput] = useState<string>('');
  const [newPinInput, setNewPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);

  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);

  useEffect(() => {
    const q = weatherSearch.trim();
    if (!q || !isOpen) {
      setWeatherResults([]);
      setIsSearchingWeather(false);
      return;
    }
    let cancelled = false;
    setIsSearchingWeather(true);
    const timer = setTimeout(() => {
      AIStudioClient.searchWeatherLocations(q).then((hits) => {
        if (!cancelled) {
          setWeatherResults(hits);
          setIsSearchingWeather(false);
        }
      });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [weatherSearch, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      setCacheNotice(null);
      setPinEntryInput('');
      setNewPinInput('');
      setPinError(null);
      setIsParentalUnlocked(!parentalControls.enabled || !parentalControls.pin);
      return;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playBack();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, onClose, parentalControls.enabled, parentalControls.pin]);

  if (!isOpen) return null;

  const parentalLockedView =
    parentalControls.enabled && Boolean(parentalControls.pin) && !isParentalUnlocked;

  const handleUnlockParental = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinEntryInput === parentalControls.pin) {
      soundFx.playSelect();
      setIsParentalUnlocked(true);
      setPinEntryInput('');
      setPinError(null);
    } else {
      soundFx.playSecurityAlert();
      setPinError('Incorrect 4-digit PIN.');
    }
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPinInput.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      setPinError('Enter exactly 4 digits (e.g., 1234).');
      return;
    }
    soundFx.playSelect();
    onChangeParentalControls({
      ...parentalControls,
      enabled: true,
      pin: cleaned,
    });
    setNewPinInput('');
    setPinError(null);
    setIsParentalUnlocked(true);
  };

  const updateBrowserConfig = (patch: Partial<BrowserSettings>) => {
    setBrowserConfig((prev) => {
      const next = { ...prev, ...patch };
      saveBrowserSettings(next);
      return next;
    });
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
      setCustomEngineError('URL must include %s where the search query goes.');
      return;
    }
    if (!sanitizeHttpUrl(urlTemplate.replace('%s', 'test'))) {
      setCustomEngineError('Use a valid http:// or https:// address.');
      return;
    }
    const newEngine: SearchEngineOption = {
      id: `custom-${Date.now()}`,
      name: name.slice(0, 32),
      shortLabel: name.slice(0, 2).toUpperCase(),
      urlTemplate,
      isCustom: true,
    };
    soundFx.playSelect();
    updateBrowserConfig({
      customEngines: [...browserConfig.customEngines, newEngine],
      defaultEngineId: newEngine.id,
    });
    setCustomEngineName('');
    setCustomEngineUrl('');
    setCustomEngineError(null);
    setBrowserNotice(`Added ${newEngine.name} as default search engine.`);
  };

  const allBrowserEngines = [...BUILT_IN_ENGINES, ...browserConfig.customEngines];
  const activeBrowserEngine = getActiveSearchEngine(browserConfig);

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'general', label: t.settingsGeneralTab, icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'account', label: 'Account', icon: <User className="w-4 h-4" /> },
    { id: 'display', label: t.settingsDisplayTab, icon: <Monitor className="w-4 h-4" /> },
    { id: 'browser', label: 'Browser', icon: <Compass className="w-4 h-4" /> },
    { id: 'media', label: 'Media & Streams', icon: <Film className="w-4 h-4" /> },
    { id: 'language', label: t.settingsLanguageRegionTab, icon: <Globe className="w-4 h-4" /> },
    { id: 'parental', label: t.settingsParentalTab, icon: <Lock className="w-4 h-4" /> },
    { id: 'audio', label: t.settingsAudioTab, icon: <Volume2 className="w-4 h-4" /> },
    { id: 'system', label: t.settingsSystemTab, icon: <Cpu className="w-4 h-4" /> },
    { id: 'support', label: 'Support & Help', icon: <LifeBuoy className="w-4 h-4" /> },
  ];

  return (
    <div
      dir={langMeta.dir}
      role="dialog"
      aria-label={t.settingsTitle}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md"
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-zinc-900 border-2 border-zinc-900 dark:border-zinc-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-zinc-950 dark:text-zinc-100">
        {/* Top Modal Header */}
        <div className="px-6 py-5 border-b border-zinc-300 dark:border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <Settings className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
            <div>
              <h2 className="text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-white">
                {t.settingsTitle}
              </h2>
              <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                {t.appName} TV · v{CURRENT_APP_VERSION} · {langMeta.nativeLabel} · {regionEdition} ·{' '}
                {activeProfile === 'LEGACY_LITE' ? t.oldTvLite : t.smartTv4k}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            className="px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-mono font-bold flex items-center gap-1.5 border border-zinc-300 dark:border-zinc-700 transition-colors"
          >
            <X className="w-4 h-4" />
            <span>{t.close} [Esc]</span>
          </button>
        </div>

        {/* Body: Left Category Sidebar + Right Options Stage */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Category Tabs */}
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-e border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3 flex md:flex-col gap-1.5 overflow-x-auto">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setActiveTab(tab.id);
                  }}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold whitespace-nowrap transition-colors text-start ${
                    active
                      ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 shadow-sm'
                      : 'text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'parental' && parentalControls.enabled && (
                    <Lock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-amber-300 dark:text-zinc-950' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </aside>

          {/* Settings Content Area */}
          <div className="md:col-span-8 p-6 overflow-y-auto space-y-6">
            {/* 1. GENERAL SETTINGS */}
            {activeTab === 'general' && (
              <div className="space-y-6">
                {/* Startup Screen Switch + Replay */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold font-display">{t.settingsStartupScreen}</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {t.broadcastEdition}
                    </div>
                  </div>
                  <SwitchControl
                    checked={startupEnabled}
                    label={t.settingsStartupScreen}
                    onToggle={() => {
                      soundFx.playToggleMode();
                      onToggleStartupEnabled(!startupEnabled);
                    }}
                  />
                </div>

                {/* Lower-Third Marquee Ticker Toggle */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold font-display flex items-center gap-2">
                      <Radio className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>{t.settingsShowTicker}</span>
                    </div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {t.newsWire}
                    </div>
                  </div>
                  <SwitchControl
                    checked={showTicker}
                    label={t.settingsShowTicker}
                    onToggle={() => {
                      soundFx.playToggleMode();
                      onToggleTicker(!showTicker);
                    }}
                  />
                </div>

                {/* Reading Text Scale */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <Type className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span>Reading Text Size</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { id: 'standard', label: 'Standard TV', desc: 'Balanced 10-foot UI density' },
                        { id: 'large', label: 'Large Accessibility', desc: 'Boosted article & UI legibility' },
                      ] as const
                    ).map((opt) => {
                      const active = textScale === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playToggleMode();
                            onChangeTextScale(opt.id);
                          }}
                          className={`p-3 rounded-xl border-2 text-start transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono font-bold text-xs">
                            <span>{opt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />}
                          </div>
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Reduce Motion */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold font-display">Reduce Screen Motion</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      Pauses marquee scroll and Ken Burns ambient drift
                    </div>
                  </div>
                  <SwitchControl
                    checked={reduceMotion}
                    label="Reduce Screen Motion"
                    onToggle={() => {
                      soundFx.playToggleMode();
                      onToggleReduceMotion(!reduceMotion);
                    }}
                  />
                </div>

                {/* TV Cursor / Air Mouse Controls */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display flex items-center gap-2">
                        <MousePointer2 className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        <span>TV Pointer Cursor</span>
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        High-contrast custom arrow with adjustable speed and size
                      </div>
                    </div>
                    <SwitchControl
                      checked={cursorSettings.enabled}
                      label="TV Pointer Cursor"
                      onToggle={() => {
                        soundFx.playToggleMode();
                        onChangeCursorSettings({
                          ...cursorSettings,
                          enabled: !cursorSettings.enabled,
                        });
                      }}
                    />
                  </div>

                  {cursorSettings.enabled && (
                    <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 space-y-4">
                      {/* Cursor Speed */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono">
                          <span className="font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                            Cursor Speed
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playFocus();
                                const next = Math.max(0.5, Math.round((cursorSettings.speed - 0.1) * 10) / 10);
                                onChangeCursorSettings({ ...cursorSettings, speed: next });
                              }}
                              className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold hover:border-amber-500"
                              aria-label="Decrease cursor speed"
                            >
                              -
                            </button>
                            <span className="w-12 text-center font-bold text-amber-800 dark:text-amber-400 tabular-nums">
                              {cursorSettings.speed.toFixed(1)}x
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playFocus();
                                const next = Math.min(2.5, Math.round((cursorSettings.speed + 0.1) * 10) / 10);
                                onChangeCursorSettings({ ...cursorSettings, speed: next });
                              }}
                              className="w-6 h-6 rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-bold hover:border-amber-500"
                              aria-label="Increase cursor speed"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2 font-mono text-xs">
                          {(
                            [
                              { label: 'Slow 0.6x', value: 0.6 },
                              { label: 'Normal 1.0x', value: 1.0 },
                              { label: 'Fast 1.5x', value: 1.5 },
                              { label: 'Turbo 2.0x', value: 2.0 },
                            ] as const
                          ).map((preset) => {
                            const active = Math.abs(cursorSettings.speed - preset.value) < 0.05;
                            return (
                              <button
                                key={preset.value}
                                type="button"
                                onClick={() => {
                                  soundFx.playFocus();
                                  onChangeCursorSettings({ ...cursorSettings, speed: preset.value });
                                }}
                                className={`py-2 px-1.5 rounded-lg border font-bold transition-colors ${
                                  active
                                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Cursor Size */}
                      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                        <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          Cursor Size
                        </div>
                        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                          {(
                            [
                              { id: 'small' as CursorSize, label: 'Small', iconClass: 'w-3.5 h-3.5' },
                              { id: 'medium' as CursorSize, label: 'Medium', iconClass: 'w-5 h-5' },
                              { id: 'large' as CursorSize, label: 'Large', iconClass: 'w-6 h-6' },
                            ]
                          ).map((opt) => {
                            const active = cursorSettings.size === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  soundFx.playFocus();
                                  onChangeCursorSettings({ ...cursorSettings, size: opt.id });
                                }}
                                className={`py-2.5 px-3 rounded-lg border font-bold flex items-center justify-center gap-2 transition-colors ${
                                  active
                                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                                }`}
                              >
                                <MousePointer2 className={opt.iconClass} />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Privacy Curtain & Forensic Watermark */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display flex items-center gap-2">
                        <EyeOff className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        <span>{t.settingsPrivacyCurtain}</span>
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Mirrors Android FLAG_SECURE blackout when switching windows
                      </div>
                    </div>
                    <SwitchControl
                      checked={privacyCurtainEnabled}
                      label={t.settingsPrivacyCurtain}
                      onToggle={() => {
                        soundFx.playToggleMode();
                        onTogglePrivacyCurtain(!privacyCurtainEnabled);
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display">Floating Session Watermark</div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Displays drifting anti-piracy broadcast watermark
                      </div>
                    </div>
                    <SwitchControl
                      checked={watermarkEnabled}
                      label="Floating Session Watermark"
                      onToggle={() => {
                        soundFx.playToggleMode();
                        onToggleWatermark(!watermarkEnabled);
                      }}
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      onClose();
                      onReplayStartup();
                    }}
                    className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold flex items-center gap-2 transition-colors"
                  >
                    <Tv className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Replay Startup Screen</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. DISPLAY & SCREENSAVER */}
            {activeTab === 'display' && (
              <div className="space-y-6">
                {/* Color Theme */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <SunMoon className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span>{t.themeHint} [C]</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playToggleMode();
                        onChangeTheme('dark');
                      }}
                      className={`p-3.5 rounded-xl border-2 text-start transition-colors ${
                        theme === 'dark'
                          ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/15'
                          : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-sm font-display">
                        <span>{t.headerDarkTheme}</span>
                        {theme === 'dark' && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="text-xs font-mono opacity-75 mt-1">#08080a OLED Studio</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playToggleMode();
                        onChangeTheme('white-contrast');
                      }}
                      className={`p-3.5 rounded-xl border-2 text-start transition-colors ${
                        theme === 'white-contrast'
                          ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400'
                          : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-sm font-display">
                        <span>{t.headerWhiteTheme}</span>
                        {theme === 'white-contrast' && <Check className="w-4 h-4 text-amber-400" />}
                      </div>
                      <div className="text-xs font-mono opacity-75 mt-1">#FFFFFF High Contrast</div>
                    </button>
                  </div>
                </div>

                {/* Auto Season & Holiday Decor */}
                <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>Seasonal Decor &amp; Auto Season</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeSeason && (
                        <span className="text-[11px] font-mono text-amber-800 dark:text-amber-400">
                          Active: {SEASON_META[activeSeason].label}
                        </span>
                      )}
                      {activeSeason && onCelebrateSeason && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playSelect();
                            onCelebrateSeason();
                          }}
                          className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950 text-[11px] font-mono font-bold transition-colors"
                        >
                          {activeSeason === 'new-year' ? 'Fireworks' : 'Burst'}
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Automatically switches seasonal garland, accents, and countdown banner based on today&rsquo;s date in your time zone, or pick one manually.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SEASON_MODE_OPTIONS.map((opt) => {
                      const active = seasonMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playToggleMode();
                            onChangeSeasonMode(opt.id);
                          }}
                          className={`p-2.5 rounded-xl border-2 text-start transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-mono font-bold">
                            <span className="truncate">{opt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />}
                          </div>
                          <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Photo Theme (MediaCommons or Your Own Photo) */}
                <CustomThemePanel
                  customTheme={customTheme}
                  onChangeCustomTheme={onChangeCustomTheme}
                  onResetCustomTheme={onResetCustomTheme}
                  onOpenMediaCommons={() => {
                    onClose();
                    onOpenMediaCommons?.();
                  }}
                />

                {/* Hardware Display Profile */}
                <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    <Monitor className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span>Display Profile [T]</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          id: 'AUTO',
                          label: t.autoMode,
                          desc: hardwareSpecs.detectedProfile === 'LEGACY_LITE' ? t.oldTvLite : t.smartTv4k,
                        },
                        { id: 'LEGACY', label: t.oldTvLite, desc: 'Lite Text Layout' },
                        { id: 'MODERN', label: t.smartTv4k, desc: '4K Motion & Media' },
                      ] as const
                    ).map((opt) => {
                      const active = profileMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playToggleMode();
                            onSelectProfileMode(opt.id);
                          }}
                          className={`p-3 rounded-xl border-2 text-start transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono font-bold text-xs">
                            <span>{opt.label}</span>
                            {active && <Check className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />}
                          </div>
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 truncate">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Burn-In Screensaver Timeout */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <MoonStar className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>{t.pureBlackSaver}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onLaunchScreensaver();
                      }}
                      className="px-3 py-1 rounded-md bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                    >
                      {t.headerSaver} [B]
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-2 font-mono text-xs">
                    {SAVER_TIMEOUT_OPTIONS.map((opt) => {
                      const active = screensaverTimeoutSec === opt.val;
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeScreensaverTimeout(opt.val);
                          }}
                          className={`py-2 rounded-lg border font-bold transition-colors ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambient Mode Pins */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold font-display flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>{t.ambientTitle}</span>
                    </div>
                    <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {pinnedAmbientMedia.length} MediaCommons scenes pinned
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {pinnedAmbientMedia.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playBack();
                          onClearPinnedAmbient();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono text-red-700 dark:text-red-400 flex items-center gap-1 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear Pins</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onLaunchAmbient();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-zinc-950 text-white dark:bg-zinc-800 dark:text-amber-400 text-xs font-mono font-bold"
                    >
                      {t.headerAmbient} [A]
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2B. BROWSER CONFIGURATION */}
            {activeTab === 'browser' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold font-display flex items-center gap-2">
                      <Compass className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />
                      <span>Internet Browser Configuration</span>
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      Changes sync instantly with the built-in browser and setup wizard.
                    </p>
                  </div>
                  {onOpenBrowser && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onOpenBrowser();
                      }}
                      className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold inline-flex items-center gap-1.5"
                    >
                      <span>Open Browser [I]</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {browserNotice && (
                  <div className="px-3.5 py-2 rounded-lg border border-amber-400/50 bg-amber-50 dark:bg-amber-500/10 text-xs font-mono text-amber-900 dark:text-amber-200">
                    {browserNotice}
                  </div>
                )}

                {/* Default Search Engine */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Search className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>Default Search Engine</span>
                    </span>
                    <span className="text-amber-800 dark:text-amber-400 font-bold">
                      {activeBrowserEngine.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {allBrowserEngines.map((engine) => {
                      const active = browserConfig.defaultEngineId === engine.id;
                      return (
                        <div
                          key={engine.id}
                          className={`rounded-xl border-2 p-2.5 flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              updateBrowserConfig({ defaultEngineId: engine.id });
                            }}
                            className="flex items-center gap-2 min-w-0 flex-1 text-start"
                          >
                            <span className="w-7 h-7 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                              {engine.shortLabel}
                            </span>
                            <span className="text-xs font-bold truncate">{engine.name}</span>
                          </button>
                          {engine.isCustom ? (
                            <button
                              type="button"
                              aria-label={`Remove ${engine.name}`}
                              onClick={() => {
                                soundFx.playBack();
                                const remaining = browserConfig.customEngines.filter(
                                  (c) => c.id !== engine.id
                                );
                                updateBrowserConfig({
                                  customEngines: remaining,
                                  defaultEngineId:
                                    browserConfig.defaultEngineId === engine.id
                                      ? 'builtin'
                                      : browserConfig.defaultEngineId,
                                });
                              }}
                              className="p-1 text-zinc-400 hover:text-red-500 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : active ? (
                            <Check className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>

                  {/* Add Custom Search Engine */}
                  <form
                    onSubmit={handleAddCustomEngine}
                    className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2.5"
                  >
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                      Add Custom Search Engine
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={customEngineName}
                        onChange={(e) => {
                          setCustomEngineName(e.target.value);
                          setCustomEngineError(null);
                        }}
                        placeholder="Name (e.g. Startpage)"
                        className="sm:col-span-4 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                      />
                      <input
                        type="text"
                        value={customEngineUrl}
                        onChange={(e) => {
                          setCustomEngineUrl(e.target.value);
                          setCustomEngineError(null);
                        }}
                        placeholder="https://example.com/search?q=%s"
                        className="sm:col-span-6 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="sm:col-span-2 px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                    {customEngineError && (
                      <div className="text-[11px] font-mono text-red-600 dark:text-red-400">
                        {customEngineError}
                      </div>
                    )}
                  </form>
                </div>

                {/* Startup & Default Page Mode */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="space-y-2">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      On Startup
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: 'newtab' as const, label: 'New Tab Page' },
                          { id: 'restore' as const, label: 'Restore Tabs' },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            updateBrowserConfig({ startupMode: opt.id });
                          }}
                          className={`py-2 px-3 rounded-lg border font-bold transition-colors ${
                            browserConfig.startupMode === opt.id
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      Default Page Mode
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: 'reader' as const, label: 'Reader View' },
                          { id: 'live' as const, label: 'Live Web' },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            updateBrowserConfig({ defaultPageMode: opt.id });
                          }}
                          className={`py-2 px-3 rounded-lg border font-bold transition-colors ${
                            browserConfig.defaultPageMode === opt.id
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bookmarks Bar, History & Zoom */}
                <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display flex items-center gap-2">
                        <BookMarked className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        <span>Show Bookmarks Bar</span>
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Display saved sites right below the address bar
                      </div>
                    </div>
                    <SwitchControl
                      checked={browserConfig.showBookmarksBar}
                      label="Show Bookmarks Bar"
                      onToggle={() => {
                        soundFx.playToggleMode();
                        updateBrowserConfig({ showBookmarksBar: !browserConfig.showBookmarksBar });
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display flex items-center gap-2">
                        <History className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        <span>Save Browsing History</span>
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Keep recent sites in the History panel for quick autocomplete
                      </div>
                    </div>
                    <SwitchControl
                      checked={browserConfig.saveHistory}
                      label="Save Browsing History"
                      onToggle={() => {
                        soundFx.playToggleMode();
                        updateBrowserConfig({ saveHistory: !browserConfig.saveHistory });
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold font-display">Default Page Zoom</div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Applies to Reader View text sizing when opening pages
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          updateBrowserConfig({ defaultZoom: Math.max(80, browserConfig.defaultZoom - 10) });
                        }}
                        aria-label="Decrease browser zoom"
                        className="w-7 h-7 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold hover:border-amber-500"
                      >
                        -
                      </button>
                      <span className="w-12 text-center font-bold tabular-nums text-amber-800 dark:text-amber-400">
                        {browserConfig.defaultZoom}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          updateBrowserConfig({ defaultZoom: Math.min(150, browserConfig.defaultZoom + 10) });
                        }}
                        aria-label="Increase browser zoom"
                        className="w-7 h-7 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold hover:border-amber-500"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Data Cleanup & Reset */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      try {
                        localStorage.removeItem('newsrule_browser_history_v1');
                      } catch {
                        // Storage ignore
                      }
                      setBrowserNotice('Browsing history cleared.');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-mono font-bold"
                  >
                    Clear Browsing History
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      try {
                        localStorage.removeItem('newsrule_browser_reading_list_v1');
                      } catch {
                        // Storage ignore
                      }
                      setBrowserNotice('Offline Reading List cleared.');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-mono font-bold"
                  >
                    Clear Reading List
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      updateBrowserConfig(DEFAULT_BROWSER_SETTINGS);
                      setBrowserNotice('Browser settings reset to defaults.');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold"
                  >
                    Reset Browser Defaults
                  </button>
                </div>
              </div>
            )}

            {/* 2C. MEDIA COMMONS & STREAMSCOUT TV */}
            {activeTab === 'media' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold font-display flex items-center gap-2">
                    <Film className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                    <span>Media Commons &amp; StreamScout TV</span>
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Configure default live stream playback, relay proxy behavior, Wikimedia library
                    filters, and pinned Ambient Mode scenes.
                  </p>
                </div>

                {mediaNotice && (
                  <div className="px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-xs font-mono text-emerald-900 dark:text-emerald-200">
                    {mediaNotice}
                  </div>
                )}

                {/* StreamScout TV Card */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold font-display">
                        <Radio className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                        <span>StreamScout TV</span>
                        {parentalControls.enabled && parentalControls.lockStreamScout && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              setActiveTab('parental');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Locked</span>
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Default channel category, relay proxy, audio, and signal probing.
                      </p>
                    </div>
                    {onOpenStreamScout && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playSelect();
                          onClose();
                          onOpenStreamScout();
                        }}
                        className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold inline-flex items-center gap-1.5"
                      >
                        <span>Open StreamScout TV [V]</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Default Category */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                      Default Channel Category
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {STREAM_SCOUT_CATEGORIES.map((cat) => {
                        const active = mediaConfig.streamScoutDefaultCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              updateMediaConfig({ streamScoutDefaultCategory: cat });
                              setMediaNotice(`StreamScout default category set to ${cat}.`);
                            }}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold transition-colors ${
                              active
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* StreamScout Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        {
                          key: 'streamScoutUseRelay' as const,
                          label: 'Safe Relay Proxy',
                          desc: 'Auto-route streams through proxy to avoid CORS blocks.',
                        },
                        {
                          key: 'streamScoutStartMuted' as const,
                          label: 'Start Muted',
                          desc: 'Open live broadcasts muted until unmuted manually.',
                        },
                        {
                          key: 'streamScoutAutoProbe' as const,
                          label: 'Auto-Probe Signal',
                          desc: 'Check stream status automatically when switching channels.',
                        },
                      ]
                    ).map((opt) => {
                      const enabled = mediaConfig[opt.key];
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            updateMediaConfig({ [opt.key]: !enabled });
                          }}
                          className={`p-3 rounded-xl border text-start transition-colors space-y-1 ${
                            enabled
                              ? 'border-emerald-500/60 bg-emerald-500/10'
                              : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-500'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold">{opt.label}</span>
                            <span
                              className={`text-[10px] font-mono font-bold uppercase ${
                                enabled
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {enabled ? 'ON' : 'OFF'}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-snug">
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        try {
                          localStorage.removeItem(STREAMSCOUT_WELCOME_KEY);
                        } catch {
                          // Storage ignore
                        }
                        setMediaNotice('StreamScout TV welcome screen will show next time it opens.');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Replay Welcome Screen</span>
                    </button>
                  </div>
                </div>

                {/* Media Commons Card */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold font-display">
                        <Library className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
                        <span>Media Commons</span>
                        {parentalControls.enabled && parentalControls.lockMediaCommons && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              setActiveTab('parental');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300"
                          >
                            <Lock className="w-3 h-3" />
                            <span>Locked</span>
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        Default media filter, opening topic, and pinned Ambient Mode scenes.
                      </p>
                    </div>
                    {onOpenMediaCommons && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playSelect();
                          onClose();
                          onOpenMediaCommons();
                        }}
                        className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold inline-flex items-center gap-1.5"
                      >
                        <span>Open Media Commons [M]</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Default Media Filter */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                      Default Media Filter
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {MEDIA_COMMONS_FILTERS.map((f) => {
                        const active = mediaConfig.mediaCommonsDefaultType === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              updateMediaConfig({ mediaCommonsDefaultType: f.id });
                              setMediaNotice(`Media Commons default filter set to ${f.label}.`);
                            }}
                            className={`py-2 px-3 rounded-lg border text-xs font-mono font-bold transition-colors ${
                              active
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                                : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Default Topic Presets & Custom Topic */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                        Default Opening Topic
                      </span>
                      <span className="text-amber-800 dark:text-amber-400 font-bold truncate max-w-[200px]">
                        {mediaConfig.mediaCommonsDefaultTopic}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {MEDIA_COMMONS_TOPICS.map((topic) => {
                        const active = mediaConfig.mediaCommonsDefaultTopic === topic;
                        return (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              setCustomTopicInput(topic);
                              updateMediaConfig({ mediaCommonsDefaultTopic: topic });
                              setMediaNotice(`Default topic set to "${topic}".`);
                            }}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-semibold transition-colors ${
                              active
                                ? 'border-zinc-950 bg-zinc-200 dark:border-amber-400 dark:bg-amber-400/15 text-zinc-950 dark:text-amber-200'
                                : 'border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-500'
                            }`}
                          >
                            {topic}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={customTopicInput}
                        onChange={(e) => setCustomTopicInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = customTopicInput.trim();
                            if (trimmed) {
                              soundFx.playSelect();
                              updateMediaConfig({ mediaCommonsDefaultTopic: trimmed.slice(0, 80) });
                              setMediaNotice(`Saved custom opening topic "${trimmed.slice(0, 80)}".`);
                            }
                          }
                        }}
                        placeholder="Custom search topic (e.g. Northern lights)"
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = customTopicInput.trim();
                          if (!trimmed) return;
                          soundFx.playSelect();
                          updateMediaConfig({ mediaCommonsDefaultTopic: trimmed.slice(0, 80) });
                          setMediaNotice(`Saved custom opening topic "${trimmed.slice(0, 80)}".`);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold"
                      >
                        Save Topic
                      </button>
                    </div>
                  </div>

                  {/* Pinned Ambient Scenes Manager */}
                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <Pin className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                      <span>
                        <strong>{pinnedAmbientMedia.length}</strong>{' '}
                        {pinnedAmbientMedia.length === 1 ? 'scene' : 'scenes'} pinned to Ambient Mode
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pinnedAmbientMedia.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playBack();
                            onClearPinnedAmbient();
                            setMediaNotice('Cleared all pinned Media Commons ambient scenes.');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-mono font-bold inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear Pinned Scenes</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playSelect();
                          try {
                            localStorage.removeItem(MEDIACOMMONS_WELCOME_KEY);
                          } catch {
                            // Storage ignore
                          }
                          setMediaNotice('Media Commons welcome screen will show next time it opens.');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Replay Welcome Screen</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Reset Media Defaults */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    Restore StreamScout TV and Media Commons preferences to factory defaults.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playBack();
                      resetMediaSettings();
                      setMediaConfig(DEFAULT_MEDIA_SETTINGS);
                      setCustomTopicInput(DEFAULT_MEDIA_SETTINGS.mediaCommonsDefaultTopic);
                      setMediaNotice('Media & Stream defaults restored.');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold"
                  >
                    Reset Media &amp; Stream Defaults
                  </button>
                </div>
              </div>
            )}

            {/* 3. LANGUAGE & REGION */}
            {activeTab === 'language' && (
              <div className="space-y-6">
                {/* Language Card */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                      <Globe className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>{TOTAL_SUPPORTED_LANGUAGES} Broadcast Languages</span>
                    </div>
                    <div className="text-base font-bold font-display">
                      {langMeta.nativeLabel} ({language.toUpperCase()})
                    </div>
                    <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                      {langMeta.englishName} · {langMeta.region} · {langMeta.dir.toUpperCase()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      onClose();
                      onOpenLanguageModal();
                    }}
                    className="px-4 py-2 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                  >
                    Change Language [L]
                  </button>
                </div>

                {/* Broadcast Region / Edition */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Broadcast Region Edition
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {REGION_EDITIONS.map((reg) => {
                      const active = regionEdition === reg;
                      return (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeRegionEdition(reg);
                          }}
                          className={`px-3 py-2.5 rounded-lg border text-xs font-mono font-semibold text-start flex items-center justify-between gap-1.5 transition-colors ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <span className="truncate">{reg}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Clock Format & Temperature Unit */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>Clock Format</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: '24h', label: '24-Hour (18:30)' },
                          { id: '12h', label: '12-Hour (6:30 PM)' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeTimeFormat(opt.id);
                          }}
                          className={`py-2 px-3 rounded-lg border font-bold transition-colors ${
                            timeFormat === opt.id
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      <Thermometer className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>Weather Units</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                      {(
                        [
                          { id: 'C', label: 'Celsius (°C)' },
                          { id: 'F', label: 'Fahrenheit (°F)' },
                          { id: 'K', label: 'Kelvin (K)' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeTempUnit(opt.id);
                          }}
                          className={`py-2 px-2.5 rounded-lg border font-bold transition-colors ${
                            tempUnit === opt.id
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Time Zone Selector */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                        <Globe className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                        <span>Broadcast Time Zone</span>
                      </div>
                      <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Active: {getResolvedTimeZoneName(timeZone)} ·{' '}
                        <span className="text-zinc-900 dark:text-amber-400 font-bold">
                          {formatClockTime(new Date(), timeFormat, timeZone, false)}{' '}
                          {getShortTimeZoneAbbr(timeZone)}
                        </span>
                      </div>
                    </div>
                    {timeZone !== 'auto' && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          onChangeTimeZone('auto');
                        }}
                        className="px-2.5 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 text-[11px] font-mono font-semibold hover:border-zinc-500"
                      >
                        Use Device Local
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {TIME_ZONE_OPTIONS.map((tz) => {
                      const active = timeZone === tz.id;
                      return (
                        <button
                          key={tz.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeTimeZone(tz.id);
                          }}
                          className={`px-3 py-2 rounded-lg border text-xs font-mono text-start flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{tz.label}</div>
                            <div
                              className={`text-[10px] truncate ${
                                active
                                  ? 'text-zinc-300 dark:text-zinc-900/80'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {tz.id === 'auto'
                                ? getResolvedTimeZoneName('auto')
                                : tz.offsetHint}
                            </div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Weather Country & City Selector */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                        <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                        <span>Weather Country & City</span>
                      </div>
                      <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                        Active:{' '}
                        <span className="text-zinc-900 dark:text-amber-400 font-bold">
                          {weatherLocation.city}, {weatherLocation.country} ({weatherLocation.countryCode})
                        </span>
                      </div>
                    </div>
                    {weatherLocation.id !== DEFAULT_WEATHER_LOCATION.id && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          onChangeWeatherLocation(DEFAULT_WEATHER_LOCATION);
                        }}
                        className="px-2.5 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 text-[11px] font-mono font-semibold hover:border-zinc-500"
                      >
                        Reset to Baku
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={weatherSearch}
                      onChange={(e) => setWeatherSearch(e.target.value)}
                      placeholder="Search any city or country worldwide..."
                      className="w-full pl-9 pr-8 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                    />
                    {weatherSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setWeatherSearch('');
                          setWeatherResults([]);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                        aria-label="Clear weather search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {weatherSearch.trim() ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {isSearchingWeather ? (
                        <div className="text-xs font-mono text-zinc-500 col-span-full py-2">
                          Searching global weather stations...
                        </div>
                      ) : weatherResults.length > 0 ? (
                        weatherResults.map((loc) => {
                          const active = weatherLocation.id === loc.id;
                          return (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() => {
                                soundFx.playSelect();
                                onChangeWeatherLocation(loc);
                                setWeatherSearch('');
                                setWeatherResults([]);
                              }}
                              className={`px-3 py-2 rounded-lg border text-xs font-mono text-start flex items-center justify-between gap-2 transition-colors ${
                                active
                                  ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                                  : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold">
                                  {loc.city}, {loc.country}
                                </div>
                                <div className="text-[10px] opacity-75 truncate">
                                  {loc.countryCode} · {loc.regionLabel || 'Global'}
                                </div>
                              </div>
                              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          );
                        })
                      ) : (
                        <div className="text-xs font-mono text-zinc-500 col-span-full py-2">
                          No matching city or country found.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PRESET_WEATHER_LOCATIONS.slice(0, 12).map((loc) => {
                        const active = weatherLocation.id === loc.id;
                        return (
                          <button
                            key={loc.id}
                            type="button"
                            onClick={() => {
                              soundFx.playFocus();
                              onChangeWeatherLocation(loc);
                            }}
                            className={`px-2.5 py-2 rounded-lg border text-xs font-mono text-start flex items-center justify-between gap-1.5 transition-colors ${
                              active
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                                : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold">{loc.city}</div>
                              <div className="text-[10px] opacity-75 truncate">{loc.country}</div>
                            </div>
                            {active && <Check className="w-3 h-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. PARENTAL CONTROLS */}
            {activeTab === 'parental' && (
              <div className="space-y-6">
                {/* Status Banner */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {parentalControls.enabled ? (
                      <Lock className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                    ) : (
                      <Unlock className="w-5 h-5 text-zinc-500 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-bold font-display">{t.settingsKidSafeFilter}</div>
                      <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                        {parentalControls.enabled
                          ? parentalControls.pin
                            ? `Active · PIN Protected (${isParentalUnlocked ? 'Unlocked' : 'Locked'})`
                            : 'Active · No PIN Required'
                          : 'Off · Unrestricted TV Channels'}
                      </div>
                    </div>
                  </div>

                  {parentalControls.enabled && parentalControls.pin && isParentalUnlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playBack();
                        setIsParentalUnlocked(false);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono font-bold flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Now</span>
                    </button>
                  )}
                </div>

                {parentalLockedView ? (
                  <form
                    onSubmit={handleUnlockParental}
                    className="p-5 rounded-xl border-2 border-amber-500/40 bg-amber-500/5 space-y-3"
                  >
                    <div className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Enter 4-Digit Parental PIN to Modify Restrictions</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinEntryInput}
                        onChange={(e) => {
                          setPinEntryInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="••••"
                        className="w-32 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-center text-base tracking-[0.4em]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                      >
                        Unlock Settings
                      </button>
                    </div>
                    {pinError && (
                      <p className="text-xs font-mono text-red-600 dark:text-red-400">{pinError}</p>
                    )}
                  </form>
                ) : (
                  <div className="space-y-5">
                    {/* Dedicated Kids Mode Launch & Timer */}
                    <div className="p-4 rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/30 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-400 text-zinc-950 flex items-center justify-center shrink-0">
                            <Smile className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-sm font-bold font-display">Kids Mode</div>
                            <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                              Safe stories, weather &amp; read-aloud locked with your PIN or grown-up check
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playSelect();
                            onToggleKidsMode(!kidsModeEnabled);
                            if (!kidsModeEnabled) onClose();
                          }}
                          className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950 text-xs font-mono font-bold whitespace-nowrap transition-colors"
                        >
                          {kidsModeEnabled ? 'Exit Kids Mode' : 'Enter Kids Mode'}
                        </button>
                      </div>

                      <div className="pt-3 border-t border-sky-200/80 dark:border-sky-900/50 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300">
                          Screen-Time Break Timer
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[0, 15, 30, 45, 60].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => {
                                soundFx.playFocus();
                                onChangeKidsScreenTimeMinutes(mins);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors border ${
                                kidsScreenTimeMinutes === mins
                                  ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-zinc-500'
                              }`}
                            >
                              {mins === 0 ? 'Off' : `${mins}m`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Master Enable Switch */}
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-bold font-display">Enable Parental Controls</div>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                          Applies family-safe filtering across TV feeds & external streams
                        </div>
                      </div>
                      <SwitchControl
                        checked={parentalControls.enabled}
                        label="Enable Parental Controls"
                        onToggle={() => {
                          soundFx.playToggleMode();
                          onChangeParentalControls({
                            ...parentalControls,
                            enabled: !parentalControls.enabled,
                          });
                        }}
                      />
                    </div>

                    {/* Restriction Toggles */}
                    <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-bold font-display">Hide Breaking & Crisis News</div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                            Filters out breaking news category and distress headlines
                          </div>
                        </div>
                        <SwitchControl
                          checked={parentalControls.hideBreaking}
                          label="Hide Breaking & Crisis News"
                          onToggle={() => {
                            soundFx.playToggleMode();
                            onChangeParentalControls({
                              ...parentalControls,
                              enabled: true,
                              hideBreaking: !parentalControls.hideBreaking,
                            });
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-bold font-display">Lock Live StreamScout Channels [V]</div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                            Requires PIN unlock before opening external broadcast feeds
                          </div>
                        </div>
                        <SwitchControl
                          checked={parentalControls.lockStreamScout}
                          label="Lock Live StreamScout Channels"
                          onToggle={() => {
                            soundFx.playToggleMode();
                            onChangeParentalControls({
                              ...parentalControls,
                              enabled: true,
                              lockStreamScout: !parentalControls.lockStreamScout,
                            });
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-bold font-display">Lock MediaCommons Search [M]</div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                            Prevents open web archive searches without parental PIN
                          </div>
                        </div>
                        <SwitchControl
                          checked={parentalControls.lockMediaCommons}
                          label="Lock MediaCommons Search"
                          onToggle={() => {
                            soundFx.playToggleMode();
                            onChangeParentalControls({
                              ...parentalControls,
                              enabled: true,
                              lockMediaCommons: !parentalControls.lockMediaCommons,
                            });
                          }}
                        />
                      </div>
                    </div>

                    {/* Set or Remove 4-Digit PIN */}
                    <form
                      onSubmit={handleSaveNewPin}
                      className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5"
                    >
                      <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                        {parentalControls.pin ? 'Update or Clear 4-Digit PIN' : 'Set 4-Digit Parental PIN'}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={newPinInput}
                          onChange={(e) => {
                            setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                            setPinError(null);
                          }}
                          placeholder="4 digits"
                          className="w-32 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono text-center text-xs tracking-widest"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold"
                        >
                          Save PIN
                        </button>
                        {parentalControls.pin && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playBack();
                              onChangeParentalControls({
                                ...parentalControls,
                                pin: '',
                              });
                              setPinError(null);
                            }}
                            className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono text-red-700 dark:text-red-400 hover:bg-red-500/10"
                          >
                            Clear PIN
                          </button>
                        )}
                      </div>
                      {pinError && (
                        <p className="text-xs font-mono text-red-600 dark:text-red-400">{pinError}</p>
                      )}
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* 5. AUDIO & VOICE */}
            {activeTab === 'audio' && (
              <div className="space-y-6">
                {/* TV Remote Sound Effects */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold font-display">{t.settingsSoundFx}</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      D-Pad focus, select & navigation chimes
                    </div>
                  </div>
                  <SwitchControl
                    checked={soundFxEnabled}
                    label={t.settingsSoundFx}
                    onToggle={() => {
                      const next = !soundFxEnabled;
                      onToggleSoundFx(next);
                      if (next) soundFx.playSelect();
                    }}
                  />
                </div>

                {/* Calm Startup Ambience Audio */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold font-display">{t.settingsCalmNoise}</div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      Soft studio brown-noise bed & startup chime [M]
                    </div>
                  </div>
                  <SwitchControl
                    checked={startupCalmNoise}
                    label={t.settingsCalmNoise}
                    onToggle={() => {
                      soundFx.playToggleMode();
                      onToggleStartupCalmNoise(!startupCalmNoise);
                    }}
                  />
                </div>

                {/* Voice Anchor Reading Speed */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold font-display">{t.settingsVoiceSpeed}</span>
                    <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400 font-bold">
                      {voiceRate.toFixed(1)}x
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {VOICE_SPEED_OPTIONS.map((opt) => {
                      const active = Math.abs(voiceRate - opt.value) < 0.05;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeVoiceRate(opt.value);
                          }}
                          className={`py-2 px-3 rounded-lg border text-xs font-mono font-bold transition-colors ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                              : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onTestVoice();
                      }}
                      className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-amber-400 text-xs font-mono font-bold flex items-center gap-2 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{isSpeaking ? t.readingAloud : t.voiceBrief}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 6. SYSTEM & CACHE */}
            {activeTab === 'system' && (
              <div className="space-y-6">
                {/* Hardware Telemetry Summary */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                    <span>{hardwareSpecs.screenRes}</span>
                    <span aria-hidden="true">·</span>
                    <span>{hardwareSpecs.cpuCores} Cores</span>
                    <span aria-hidden="true">·</span>
                    <span>~{hardwareSpecs.totalRamGb} GB RAM</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeProfile}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onOpenDiagnostics();
                      }}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                    >
                      <Cpu className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                      <span>Hardware & SDK Specs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onOpenSecurity();
                      }}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>Security Architecture</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onOpenTerms();
                      }}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>{t.termsTitle} [S]</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        onClose();
                        onOpenPlayReview();
                      }}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>{t.rateApp}</span>
                    </button>
                  </div>
                </div>

                {/* Clear Offline Cache */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold font-display flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>{t.settingsClearCache}</span>
                    </div>
                    <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {cacheNotice || 'Removes cached localized news summaries & UI packs'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      const removed = onClearOfflineCache();
                      setCacheNotice(`Cleared ${removed} cached storage entries.`);
                    }}
                    className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold transition-colors"
                  >
                    Clear Cache
                  </button>
                </div>

                {/* Two-Step Reset All Settings */}
                <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono">
                    {t.flagSecureActive}
                  </div>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playFocus();
                        setConfirmReset(true);
                      }}
                      className="px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-500/10 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.settingsResetDefaults}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-mono"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playSelect();
                          onResetDefaults();
                          setConfirmReset(false);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-mono font-bold"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'account' && (
              <AccountPanel
                user={authUser}
                authReady={authReady}
                isSyncing={isAccountSyncing}
                lastSyncedAt={lastCloudSyncAt}
                syncError={accountSyncError}
                onSignIn={onSignIn}
                onEmailSignIn={onEmailSignIn}
                onEmailSignUp={onEmailSignUp}
                onSendPasswordReset={onSendPasswordReset}
                onSignOut={onSignOut}
                onSaveToCloud={onSavePrefsToCloud}
                onLoadFromCloud={onLoadPrefsFromCloud}
                onDeleteAccountData={onDeleteAccountData}
                familyEntries={familyEntries}
                activeLocalProfileId={activeLocalProfileId}
                onSwitchFamilyEntry={onSwitchFamilyEntry}
                onSwitchToGuest={onSwitchToGuest}
                onAddLocalProfile={onAddLocalProfile}
                onRemoveFamilyEntry={onRemoveFamilyEntry}
                prefillEmail={prefillEmail}
                onClearPrefillEmail={onClearPrefillEmail}
              />
            )}

            {activeTab === 'support' && (
              <SupportUpdatesPanel
                language={language}
                hardwareSpecs={hardwareSpecs}
                activeProfile={activeProfile}
                timeZone={timeZone}
                onCloseModal={onClose}
                onOpenDiagnostics={onOpenDiagnostics}
                onOpenSecurity={onOpenSecurity}
                onOpenTerms={onOpenTerms}
                onOpenPlayReview={onOpenPlayReview}
                onReplaySetup={onReplaySetup}
                onClearOfflineCache={onClearOfflineCache}
                onSwitchToSettingsTab={(tab) => setActiveTab(tab)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
