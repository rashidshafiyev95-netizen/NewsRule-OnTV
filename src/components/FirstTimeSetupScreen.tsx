import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Box,
  Check,
  Clock,
  CloudSun,
  Globe,
  History,
  MapPin,
  Monitor,
  MousePointer2,
  Music,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  SunMoon,
  Thermometer,
  Trash2,
  Tv,
  Users,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import {
  CursorSettings,
  CursorSize,
  DeviceProfile,
  HardwareMetrics,
  HostOverrideMode,
  ProfileOverride,
  TemperatureUnit,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import {
  AppLanguage,
  TOTAL_SUPPORTED_LANGUAGES,
  getLanguageMeta,
} from '../services/i18n';
import {
  detectHostEnvironment,
  getHostOverrideMode,
  setHostOverrideMode,
} from '../services/deviceEnvironment';
import {
  TIME_ZONE_OPTIONS,
  formatClockTime,
  getResolvedTimeZoneName,
} from '../services/timeUtils';
import { PRESET_WEATHER_LOCATIONS } from '../services/weatherLocations';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';
import { AccountPanel } from './AccountPanel';
import type { SignInProviderId } from '../lib/firebase';
import type { SavedFamilyEntry } from '../services/familyAccounts';
import {
  BUILT_IN_ENGINES,
  BrowserSettings,
  DEFAULT_SETTINGS,
  SearchEngineOption,
  getActiveSearchEngine,
  loadSettings as loadBrowserSettings,
  sanitizeHttpUrl,
  saveSettings as saveBrowserSettings,
} from '../services/browserSettings';

interface FirstTimeSetupScreenProps {
  isOpen: boolean;
  onComplete: () => void;
  language: AppLanguage;
  onSelectLanguage: (lang: AppLanguage) => void;
  onOpenAllLanguages: () => void;
  isLanguageModalOpen: boolean;
  theme: 'dark' | 'white-contrast';
  onChangeTheme: (next: 'dark' | 'white-contrast') => void;
  profileMode: ProfileOverride;
  activeProfile: DeviceProfile;
  hardwareSpecs: HardwareMetrics;
  onSelectProfileMode: (mode: ProfileOverride) => void;
  weatherLocation: WeatherLocation;
  onChangeWeatherLocation: (loc: WeatherLocation) => void;
  tempUnit: TemperatureUnit;
  onChangeTempUnit: (unit: TemperatureUnit) => void;
  timeFormat: TimeFormat;
  onChangeTimeFormat: (fmt: TimeFormat) => void;
  timeZone: TimeZoneSetting;
  onChangeTimeZone: (tz: TimeZoneSetting) => void;
  cursorSettings: CursorSettings;
  onChangeCursorSettings: (next: CursorSettings) => void;
  soundFxEnabled: boolean;
  onToggleSoundFx: (enabled: boolean) => void;
  authUser: FirebaseUser | null;
  authReady: boolean;
  isAccountSyncing: boolean;
  lastCloudSyncAt: string | null;
  accountSyncError: string | null;
  familyEntries: SavedFamilyEntry[];
  activeLocalProfileId: string | null;
  onSwitchFamilyEntry: (entry: SavedFamilyEntry) => Promise<{ prefillEmail?: string } | void>;
  onSwitchToGuest: () => Promise<void>;
  onAddLocalProfile: (displayName: string, accentColor: string) => void;
  onRemoveFamilyEntry: (entryId: string) => void;
  onSignIn: (providerId: SignInProviderId) => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string, displayName: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSavePrefsToCloud: () => Promise<void>;
  onLoadPrefsFromCloud: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
}

const TOTAL_STEPS = 6;
const ACCOUNTS_STEP = 3;
const BROWSER_STEP = 4;
const READY_STEP = 5;
const ZOOM_OPTIONS = [80, 90, 100, 110, 125, 150];

const QUICK_LANGUAGES: Array<{ code: AppLanguage; native: string; english: string }> = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'az', native: 'Azərbaycan', english: 'Azerbaijani' },
  { code: 'tr', native: 'Türkçe', english: 'Turkish' },
  { code: 'ru', native: 'Русский', english: 'Russian' },
  { code: 'es', native: 'Español', english: 'Spanish' },
  { code: 'fr', native: 'Français', english: 'French' },
  { code: 'de', native: 'Deutsch', english: 'German' },
  { code: 'ar', native: 'العربية', english: 'Arabic' },
];

export const FirstTimeSetupScreen: React.FC<FirstTimeSetupScreenProps> = ({
  isOpen,
  onComplete,
  language,
  onSelectLanguage,
  onOpenAllLanguages,
  isLanguageModalOpen,
  theme,
  onChangeTheme,
  profileMode,
  activeProfile,
  hardwareSpecs,
  onSelectProfileMode,
  weatherLocation,
  onChangeWeatherLocation,
  tempUnit,
  onChangeTempUnit,
  timeFormat,
  onChangeTimeFormat,
  timeZone,
  onChangeTimeZone,
  cursorSettings,
  onChangeCursorSettings,
  soundFxEnabled,
  onToggleSoundFx,
  authUser,
  authReady,
  isAccountSyncing,
  lastCloudSyncAt,
  accountSyncError,
  familyEntries,
  activeLocalProfileId,
  onSwitchFamilyEntry,
  onSwitchToGuest,
  onAddLocalProfile,
  onRemoveFamilyEntry,
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSendPasswordReset,
  onSignOut,
  onSavePrefsToCloud,
  onLoadPrefsFromCloud,
  onDeleteAccountData,
}) => {
  const [step, setStep] = useState<number>(0);
  const [hostOverride, setHostOverride] = useState<HostOverrideMode>(() => getHostOverrideMode());
  const [weatherSearch, setWeatherSearch] = useState<string>('');
  const [weatherResults, setWeatherResults] = useState<WeatherLocation[]>([]);
  const [isSearchingWeather, setIsSearchingWeather] = useState<boolean>(false);
  const [clockPreview, setClockPreview] = useState<string>(() =>
    formatClockTime(new Date(), timeFormat, timeZone, false)
  );
  const [musicEnabled, setMusicEnabled] = useState<boolean>(soundFxEnabled);
  const [completionPhase, setCompletionPhase] = useState<'idle' | 'playing' | 'fading'>('idle');
  const finishTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [browserSettings, setBrowserSettings] = useState<BrowserSettings>(() =>
    loadBrowserSettings()
  );
  const [customEngineName, setCustomEngineName] = useState<string>('');
  const [customEngineUrl, setCustomEngineUrl] = useState<string>('');
  const [customEngineError, setCustomEngineError] = useState<string | null>(null);

  const langMeta = getLanguageMeta(language);
  const hostReport = useMemo(
    () => detectHostEnvironment(hardwareSpecs, hostOverride),
    [hardwareSpecs, hostOverride]
  );

  const accountSummaryLabel = useMemo(() => {
    if (authUser) {
      return authUser.displayName || authUser.email || 'Signed In';
    }
    if (activeLocalProfileId) {
      const local = familyEntries.find((e) => e.id === activeLocalProfileId);
      if (local) return local.displayName;
    }
    return 'Guest (Full Features)';
  }, [authUser, activeLocalProfileId, familyEntries]);

  const allSearchEngines = useMemo(
    () => [...BUILT_IN_ENGINES, ...browserSettings.customEngines],
    [browserSettings.customEngines]
  );

  const activeSearchEngine = useMemo(
    () => getActiveSearchEngine(browserSettings),
    [browserSettings]
  );

  const updateBrowserConfig = useCallback((patch: Partial<BrowserSettings>) => {
    setBrowserSettings((prev) => {
      const next = { ...prev, ...patch };
      saveBrowserSettings(next);
      return next;
    });
  }, []);

  const handleAddCustomEngine = useCallback(
    (e: React.FormEvent) => {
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
        setCustomEngineError('Use a valid http:// or https:// URL.');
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
        customEngines: [...browserSettings.customEngines, newEngine],
        defaultEngineId: newEngine.id,
      });
      setCustomEngineName('');
      setCustomEngineUrl('');
      setCustomEngineError(null);
    },
    [browserSettings.customEngines, customEngineName, customEngineUrl, updateBrowserConfig]
  );

  useEffect(() => {
    if (isOpen) {
      setStep(0);
      setBrowserSettings(loadBrowserSettings());
      setCustomEngineError(null);
    }
  }, [isOpen]);

  // Clear completion animation timers on unmount
  useEffect(() => {
    return () => {
      finishTimersRef.current.forEach((t) => clearTimeout(t));
      finishTimersRef.current = [];
      soundFx.stopSetupMusic();
    };
  }, []);

  // Keep music toggle aligned if user turns global Remote Sound FX off
  useEffect(() => {
    if (!soundFxEnabled) {
      setMusicEnabled(false);
      soundFx.stopSetupMusic();
    }
  }, [soundFxEnabled]);

  // Play calm ambient setup music while setup wizard is open (with first-gesture autoplay unlock)
  useEffect(() => {
    if (!isOpen || completionPhase !== 'idle' || !musicEnabled || !soundFxEnabled) {
      soundFx.stopSetupMusic();
      return;
    }

    let cancelled = false;
    let removeGestureListeners: (() => void) | null = null;

    const tryStart = async () => {
      const ok = await soundFx.startSetupMusic();
      if (!ok && !cancelled && !removeGestureListeners) {
        const unlock = () => {
          removeGestureListeners?.();
          removeGestureListeners = null;
          if (!cancelled) {
            void soundFx.startSetupMusic();
          }
        };
        window.addEventListener('pointerdown', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });
        removeGestureListeners = () => {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        };
      }
    };

    void tryStart();

    return () => {
      cancelled = true;
      removeGestureListeners?.();
      soundFx.stopSetupMusic();
    };
  }, [isOpen, completionPhase, musicEnabled, soundFxEnabled]);

  const clearFinishTimers = useCallback(() => {
    finishTimersRef.current.forEach((t) => clearTimeout(t));
    finishTimersRef.current = [];
  }, []);

  const handleCompleteImmediately = useCallback(() => {
    clearFinishTimers();
    soundFx.stopSetupMusic();
    setCompletionPhase('idle');
    onComplete();
  }, [clearFinishTimers, onComplete]);

  const handleFinishWithAnimation = useCallback(() => {
    if (completionPhase !== 'idle') return;
    soundFx.stopSetupMusic();
    soundFx.playSetupCompleteChime();
    setCompletionPhase('playing');

    clearFinishTimers();
    const fadeTimer = setTimeout(() => {
      setCompletionPhase('fading');
    }, 2200);
    const doneTimer = setTimeout(() => {
      setCompletionPhase('idle');
      onComplete();
    }, 2700);
    finishTimersRef.current = [fadeTimer, doneTimer];
  }, [completionPhase, clearFinishTimers, onComplete]);

  useEffect(() => {
    if (!isOpen) return;
    setClockPreview(formatClockTime(new Date(), timeFormat, timeZone, false));
    const timer = setInterval(() => {
      setClockPreview(formatClockTime(new Date(), timeFormat, timeZone, false));
    }, 15000);
    return () => clearInterval(timer);
  }, [isOpen, timeFormat, timeZone]);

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

  // Remote & keyboard navigation inside first-boot setup
  useEffect(() => {
    if (!isOpen || isLanguageModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;

      if (e.key === 'Escape') {
        if (inInput) {
          (target as HTMLElement).blur();
          return;
        }
        e.preventDefault();
        soundFx.playBack();
        handleCompleteImmediately();
        return;
      }

      if (completionPhase !== 'idle') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCompleteImmediately();
        }
        return;
      }

      if (inInput) return;

      const nextKey = langMeta.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const prevKey = langMeta.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

      if (e.key === nextKey) {
        if (step < TOTAL_STEPS - 1) {
          e.preventDefault();
          soundFx.playFocus();
          setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
        }
      } else if (e.key === prevKey) {
        if (step > 0) {
          e.preventDefault();
          soundFx.playFocus();
          setStep((s) => Math.max(0, s - 1));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLanguageModalOpen, langMeta.dir, step, completionPhase, handleCompleteImmediately]);

  if (!isOpen) return null;

  const renderHostIcon = () => {
    if (hostReport.kind === 'EXTERNAL_SMART_BOX') {
      return <Box className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0" />;
    }
    if (hostReport.kind === 'SMART_TV') {
      return <Tv className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />;
    }
    if (hostReport.kind === 'MOBILE_TABLET') {
      return <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />;
    }
    return <Monitor className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />;
  };

  const stepLabels = ['Language', 'Display', 'Weather & Time', 'Account', 'Browser', 'Ready'];
  const quickCities = PRESET_WEATHER_LOCATIONS.slice(0, 8);

  const handleHostOverride = (next: HostOverrideMode) => {
    soundFx.playFocus();
    setHostOverride(next);
    setHostOverrideMode(next);
  };

  if (completionPhase !== 'idle') {
    return (
      <div
        dir={langMeta.dir}
        role="dialog"
        aria-modal="true"
        aria-label="Launching NewsRule TV"
        onClick={handleCompleteImmediately}
        className={`fixed inset-0 z-[95] flex flex-col items-center justify-center p-6 bg-zinc-50 dark:bg-[#060608] text-zinc-950 dark:text-zinc-100 transition-opacity duration-500 cursor-pointer ${
          completionPhase === 'fading' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative flex flex-col items-center text-center max-w-xl w-full space-y-7">
          {/* Concentric Expanding Glow Rings + Official Logo */}
          <div className="relative flex items-center justify-center w-36 h-36">
            <span className="absolute inset-0 rounded-full border-2 border-amber-500/40 animate-setup-ring" />
            <span className="absolute inset-0 rounded-full border border-amber-500/30 animate-setup-ring-delay" />
            <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-zinc-900 dark:border-amber-400/60 shadow-2xl bg-zinc-950 animate-startup-reveal">
              <img
                src="/newsrule-logo.jpg"
                alt="NewsRule TV Logo"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="space-y-2 animate-startup-slate">
            <div className="w-24 h-0.5 bg-amber-600 dark:bg-amber-400 mx-auto animate-startup-line" />
            <div className="text-[11px] font-mono uppercase tracking-[0.24em] text-amber-800 dark:text-amber-400 font-bold pt-2">
              Setup Complete
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight">
              Welcome to News<span className="text-amber-700 dark:text-amber-400">Rule</span> TV
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Preparing your personalized broadcast feed...
            </p>
          </div>

          {/* Chosen Setup Recap */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/70 text-xs font-mono animate-startup-slate">
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Language</div>
              <div className="font-bold truncate mt-0.5">{langMeta.nativeLabel}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Device</div>
              <div className="font-bold truncate mt-0.5">
                {hostReport.kind === 'EXTERNAL_SMART_BOX'
                  ? 'External Box'
                  : hostReport.kind === 'SMART_TV'
                  ? 'Smart TV'
                  : 'Browser TV'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Weather</div>
              <div className="font-bold truncate mt-0.5">
                {weatherLocation.city} ({tempUnit === 'K' ? 'K' : `°${tempUnit}`})
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Time Zone</div>
              <div className="font-bold truncate mt-0.5">{getResolvedTimeZoneName(timeZone)}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Account</div>
              <div className="font-bold truncate mt-0.5">{accountSummaryLabel}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-500 uppercase">Browser</div>
              <div className="font-bold truncate mt-0.5">{activeSearchEngine.name}</div>
            </div>
          </div>

          {/* Smooth Progress Line */}
          <div className="w-full max-w-sm space-y-2 animate-startup-slate">
            <div className="w-full h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div className="h-full bg-amber-600 dark:bg-amber-400 animate-setup-progress" />
            </div>
            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-500">
              Press Enter or click anywhere to launch immediately
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={langMeta.dir}
      role="dialog"
      aria-modal="true"
      aria-label="NewsRule TV First-Time Setup"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 sm:p-6 bg-zinc-100 dark:bg-[#060608] text-zinc-950 dark:text-zinc-100 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl border-2 border-zinc-900 dark:border-zinc-800 bg-white dark:bg-[#0e0e11] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Setup Header */}
        <div className="px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/newsrule-logo.jpg"
              alt="NewsRule TV Logo"
              className="w-10 h-10 rounded-xl object-cover border border-zinc-300 dark:border-amber-400/50 bg-zinc-950 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-amber-800 dark:text-amber-400 font-bold">
                First-Time Boot Setup
              </div>
              <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight truncate">
                Welcome to News<span className="text-amber-700 dark:text-amber-400">Rule</span> TV
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!soundFxEnabled) {
                  onToggleSoundFx(true);
                  setMusicEnabled(true);
                } else {
                  setMusicEnabled((prev) => !prev);
                }
              }}
              aria-label={musicEnabled && soundFxEnabled ? 'Mute setup music' : 'Play calm setup music'}
              className={`px-3 py-2 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors ${
                musicEnabled && soundFxEnabled
                  ? 'border-amber-600/50 bg-amber-500/10 text-amber-800 dark:border-amber-400/50 dark:text-amber-300'
                  : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-zinc-500'
              }`}
            >
              {musicEnabled && soundFxEnabled ? (
                <Music className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {musicEnabled && soundFxEnabled ? 'Music On' : 'Music Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playBack();
                handleCompleteImmediately();
              }}
              className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white shrink-0 transition-colors"
            >
              Skip Setup
            </button>
          </div>
        </div>

        {/* Step Progress Indicator */}
        <div className="px-6 py-3 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2 shrink-0">
          <div className="grid grid-cols-6 gap-2 w-full">
            {stepLabels.map((label, idx) => {
              const active = idx === step;
              const completed = idx < step;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setStep(idx);
                  }}
                  className="text-start space-y-1.5 group"
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${
                      active
                        ? 'bg-amber-600 dark:bg-amber-400'
                        : completed
                        ? 'bg-zinc-900 dark:bg-zinc-400'
                        : 'bg-zinc-300 dark:bg-zinc-800 group-hover:bg-zinc-400 dark:group-hover:bg-zinc-700'
                    }`}
                  />
                  <div
                    className={`text-[11px] font-mono truncate ${
                      active
                        ? 'font-bold text-zinc-950 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {idx + 1}. {label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 space-y-6">
          {/* STEP 1: Welcome & Language */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="flex items-center gap-3 min-w-0">
                  {renderHostIcon()}
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Detected Device
                    </div>
                    <div className="text-sm font-bold font-display truncate">
                      {hostReport.label}
                      {hostReport.detectedModel ? ` — ${hostReport.detectedModel}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                  {hardwareSpecs.screenRes} · {hardwareSpecs.cpuCores} cores · ~
                  {hardwareSpecs.totalRamGb}
                  {hardwareSpecs.ramIsCapped ? '+' : ''} GB
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold font-display flex items-center gap-2">
                      <Globe className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                      <span>Choose Your Broadcast Language</span>
                    </h2>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                      NewsRule TV translates headlines, menus, weather, and voice readout automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      onOpenAllLanguages();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-xs font-mono font-semibold"
                  >
                    All {TOTAL_SUPPORTED_LANGUAGES} Languages →
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {QUICK_LANGUAGES.map((lang) => {
                    const active = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          soundFx.playSelect();
                          onSelectLanguage(lang.code);
                        }}
                        className={`p-3 rounded-xl border-2 text-start transition-colors ${
                          active
                            ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 hover:border-zinc-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-sm truncate">{lang.native}</span>
                          {active && (
                            <Check className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {lang.english}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Display, Theme & Host Mode */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <SunMoon className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                  <span>Display & Television Mode</span>
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Pick your preferred contrast theme and performance profile. You can change these anytime in Settings.
                </p>
              </div>

              {/* Theme */}
              <div className="space-y-2.5">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Visual Theme
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'dark' as const,
                        title: 'Dark Broadcast',
                        desc: 'OLED-friendly studio dark for living rooms',
                      },
                      {
                        id: 'white-contrast' as const,
                        title: 'White High-Contrast',
                        desc: 'Ultra-crisp daylight viewing legibility',
                      },
                    ]
                  ).map((opt) => {
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundFx.playToggleMode();
                          onChangeTheme(opt.id);
                        }}
                        className={`p-4 rounded-xl border-2 text-start transition-colors ${
                          active
                            ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-500'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-sm">
                          <span>{opt.title}</span>
                          {active && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
                        </div>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Performance Profile */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    TV Performance Profile
                  </span>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Active: {activeProfile === 'LEGACY_LITE' ? 'Old TV (Lite)' : 'Smart TV (4K)'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
                  {(
                    [
                      { id: 'AUTO' as ProfileOverride, label: 'Auto Detect', sub: 'Recommended' },
                      { id: 'MODERN' as ProfileOverride, label: 'Smart TV 4K', sub: 'Full graphics' },
                      { id: 'LEGACY' as ProfileOverride, label: 'Old TV Lite', sub: 'Low RAM' },
                    ]
                  ).map((opt) => {
                    const active = profileMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          onSelectProfileMode(opt.id);
                        }}
                        className={`p-3 rounded-xl border-2 text-start transition-colors ${
                          active
                            ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-500'
                        }`}
                      >
                        <div className="font-bold">{opt.label}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Smart TV vs External Smart Box */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Running On
                  </span>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Detected: {hostReport.label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
                  {(
                    [
                      { id: 'AUTO' as HostOverrideMode, label: 'Auto Detect' },
                      { id: 'SMART_TV' as HostOverrideMode, label: 'Built-in Smart TV' },
                      { id: 'EXTERNAL_SMART_BOX' as HostOverrideMode, label: 'External Box' },
                    ]
                  ).map((opt) => {
                    const active = hostOverride === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleHostOverride(opt.id)}
                        className={`py-2.5 px-3 rounded-xl border-2 font-bold transition-colors ${
                          active
                            ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-500'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Weather, Time & Temperature Units */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <CloudSun className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                  <span>Local Weather, Clock & Units</span>
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Select your city/country for live forecasts and set your preferred time zone and temperature scale.
                </p>
              </div>

              {/* Weather Search */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    Selected: {weatherLocation.city}, {weatherLocation.country}
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={weatherSearch}
                    onChange={(e) => setWeatherSearch(e.target.value)}
                    placeholder="Search any city or country worldwide..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                  />
                </div>

                {weatherSearch.trim() ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                    {isSearchingWeather ? (
                      <div className="text-xs font-mono text-zinc-500 py-2">Searching stations...</div>
                    ) : weatherResults.length === 0 ? (
                      <div className="text-xs font-mono text-zinc-500 py-2">No matching city found.</div>
                    ) : (
                      weatherResults.slice(0, 6).map((loc) => (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            soundFx.playSelect();
                            onChangeWeatherLocation(loc);
                            setWeatherSearch('');
                          }}
                          className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-amber-500 text-start text-xs font-mono flex items-center justify-between"
                        >
                          <span className="truncate font-bold">{loc.city}</span>
                          <span className="text-zinc-500 dark:text-zinc-400 shrink-0 ms-2">
                            {loc.country}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {quickCities.map((loc) => {
                      const active = weatherLocation.id === loc.id;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeWeatherLocation(loc);
                          }}
                          className={`px-3 py-2 rounded-lg border text-start text-xs font-mono transition-colors ${
                            active
                              ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15 font-bold'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-500'
                          }`}
                        >
                          <div className="truncate">{loc.city}</div>
                          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                            {loc.country}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Temperature & Clock Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-2">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Temperature Unit</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                    {(
                      [
                        { id: 'C' as TemperatureUnit, label: '°C Celsius' },
                        { id: 'F' as TemperatureUnit, label: '°F Fahr.' },
                        { id: 'K' as TemperatureUnit, label: 'K Kelvin' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          onChangeTempUnit(opt.id);
                        }}
                        className={`py-2 px-2 rounded-lg border font-bold transition-colors ${
                          tempUnit === opt.id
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
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                      <span>Clock Format</span>
                    </span>
                    <span className="tabular-nums text-amber-800 dark:text-amber-400">
                      {clockPreview}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                    {(['24h', '12h'] as TimeFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          onChangeTimeFormat(fmt);
                        }}
                        className={`py-2 px-3 rounded-lg border font-bold transition-colors ${
                          timeFormat === fmt
                            ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                            : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                        }`}
                      >
                        {fmt === '24h' ? '24-Hour (19:30)' : '12-Hour (7:30 PM)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Time Zone Select */}
              <div className="space-y-1.5">
                <label
                  htmlFor="setup-tz-select"
                  className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block"
                >
                  Broadcast Time Zone
                </label>
                <select
                  id="setup-tz-select"
                  value={timeZone}
                  onChange={(e) => {
                    soundFx.playFocus();
                    onChangeTimeZone(e.target.value);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                >
                  {TIME_ZONE_OPTIONS.map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label} ({tz.offsetHint})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* STEP 4: Optional Accounts & Family Profiles */}
          {step === ACCOUNTS_STEP && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold font-display flex items-center gap-2">
                    <Users className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                    <span>Accounts & Family Profiles (Optional)</span>
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Sign in to sync your preferences across devices or add family profiles on this TV. Guests get the exact same features.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playSelect();
                    setStep(BROWSER_STEP);
                  }}
                  className="px-3.5 py-2 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-amber-400 text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>Skip for Now (Guest)</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </div>

              <AccountPanel
                user={authUser}
                authReady={authReady}
                isSyncing={isAccountSyncing}
                lastSyncedAt={lastCloudSyncAt}
                syncError={accountSyncError}
                familyEntries={familyEntries}
                activeLocalProfileId={activeLocalProfileId}
                onSwitchFamilyEntry={onSwitchFamilyEntry}
                onSwitchToGuest={onSwitchToGuest}
                onAddLocalProfile={onAddLocalProfile}
                onRemoveFamilyEntry={onRemoveFamilyEntry}
                onSignIn={onSignIn}
                onEmailSignIn={onEmailSignIn}
                onEmailSignUp={onEmailSignUp}
                onSendPasswordReset={onSendPasswordReset}
                onSignOut={onSignOut}
                onSaveToCloud={onSavePrefsToCloud}
                onLoadFromCloud={onLoadPrefsFromCloud}
                onDeleteAccountData={onDeleteAccountData}
              />
            </div>
          )}

          {/* STEP 5: Internet Browser Configuration */}
          {step === BROWSER_STEP && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold font-display flex items-center gap-2">
                    <Globe className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                    <span>Internet Browser Configuration</span>
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                    Pick your default search engine, startup behavior, reading mode, and zoom level for the built-in browser.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playBack();
                    updateBrowserConfig(DEFAULT_SETTINGS);
                    setStep(READY_STEP);
                  }}
                  className="px-3.5 py-2 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 hover:border-zinc-950 dark:hover:border-amber-400 text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <span>Use Defaults</span>
                  <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </button>
              </div>

              {/* Default Search Engine Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Default Search Engine</span>
                  </span>
                  <span className="text-amber-800 dark:text-amber-400 font-bold">
                    {activeSearchEngine.name}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {allSearchEngines.map((engine) => {
                    const active = browserSettings.defaultEngineId === engine.id;
                    return (
                      <div
                        key={engine.id}
                        className={`rounded-xl border-2 p-2.5 flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? 'border-zinc-950 bg-zinc-100 dark:border-amber-400 dark:bg-amber-400/15'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 hover:border-zinc-500'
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
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{engine.name}</div>
                            <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                              {engine.isBuiltIn
                                ? 'In-app results'
                                : engine.isCustom
                                ? 'Custom engine'
                                : 'Web search'}
                            </div>
                          </div>
                        </button>
                        {engine.isCustom ? (
                          <button
                            type="button"
                            aria-label={`Remove ${engine.name}`}
                            onClick={() => {
                              soundFx.playBack();
                              const remaining = browserSettings.customEngines.filter(
                                (c) => c.id !== engine.id
                              );
                              updateBrowserConfig({
                                customEngines: remaining,
                                defaultEngineId:
                                  browserSettings.defaultEngineId === engine.id
                                    ? 'builtin'
                                    : browserSettings.defaultEngineId,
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
                  className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2"
                >
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Add Custom Search Engine (Optional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="text"
                      value={customEngineName}
                      onChange={(e) => {
                        setCustomEngineName(e.target.value);
                        if (customEngineError) setCustomEngineError(null);
                      }}
                      placeholder="Name (e.g. Startpage)"
                      className="sm:col-span-4 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                    />
                    <input
                      type="text"
                      value={customEngineUrl}
                      onChange={(e) => {
                        setCustomEngineUrl(e.target.value);
                        if (customEngineError) setCustomEngineError(null);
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-2">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
                          browserSettings.startupMode === opt.id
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
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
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
                          browserSettings.defaultPageMode === opt.id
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

              {/* Bookmarks Bar, History & Default Zoom */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playToggleMode();
                    updateBrowserConfig({ showBookmarksBar: !browserSettings.showBookmarksBar });
                  }}
                  className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2 text-start"
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <BookMarked className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Bookmarks Bar</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      browserSettings.showBookmarksBar
                        ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                        : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {browserSettings.showBookmarksBar ? 'Show' : 'Hide'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFx.playToggleMode();
                    updateBrowserConfig({ saveHistory: !browserSettings.saveHistory });
                  }}
                  className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2 text-start"
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Save History</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      browserSettings.saveHistory
                        ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                        : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {browserSettings.saveHistory ? 'On' : 'Off'}
                  </span>
                </button>

                <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2">
                  <label
                    htmlFor="setup-browser-zoom"
                    className="text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <ZoomIn className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Zoom</span>
                  </label>
                  <select
                    id="setup-browser-zoom"
                    value={browserSettings.defaultZoom}
                    onChange={(e) => {
                      soundFx.playFocus();
                      updateBrowserConfig({ defaultZoom: Number(e.target.value) });
                    }}
                    className="px-2 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono font-bold focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                  >
                    {ZOOM_OPTIONS.map((z) => (
                      <option key={z} value={z}>
                        {z}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Cursor, Sound & Summary */}
          {step === READY_STEP && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                  <span>Pointer, Audio & Ready to Watch</span>
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  Fine-tune your remote cursor and sound feedback. This setup only appears on first boot.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Cursor Card */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold flex items-center gap-2">
                      <MousePointer2 className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      <span>TV Pointer Cursor</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playToggleMode();
                        onChangeCursorSettings({
                          ...cursorSettings,
                          enabled: !cursorSettings.enabled,
                        });
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                        cursorSettings.enabled
                          ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                          : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {cursorSettings.enabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {cursorSettings.enabled && (
                    <div className="grid grid-cols-3 gap-2 font-mono text-xs pt-1">
                      {(['small', 'medium', 'large'] as CursorSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            soundFx.playFocus();
                            onChangeCursorSettings({ ...cursorSettings, size: sz });
                          }}
                          className={`py-1.5 rounded-lg border font-bold capitalize ${
                            cursorSettings.size === sz
                              ? 'border-zinc-950 bg-white dark:border-amber-400 dark:bg-amber-400/15'
                              : 'border-zinc-300 dark:border-zinc-800'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sound Card */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold flex items-center gap-2">
                      {soundFxEnabled ? (
                        <Volume2 className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-zinc-500" />
                      )}
                      <span>Remote Sound FX</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleSoundFx(!soundFxEnabled);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                        soundFxEnabled
                          ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                          : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {soundFxEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Subtle click and focus chimes as you navigate channels with your TV remote or keyboard.
                  </p>
                </div>
              </div>

              {/* Compact Setup Summary */}
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5 font-bold">
                  Your Setup Summary
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs font-mono">
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Language</div>
                    <div className="font-bold mt-0.5 truncate">{langMeta.nativeLabel}</div>
                  </div>
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Host</div>
                    <div className="font-bold mt-0.5 truncate">
                      {hostReport.kind === 'EXTERNAL_SMART_BOX'
                        ? 'External Box'
                        : hostReport.kind === 'SMART_TV'
                        ? 'Smart TV'
                        : 'Browser TV'}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Weather</div>
                    <div className="font-bold mt-0.5 truncate">
                      {weatherLocation.city} ({tempUnit === 'K' ? 'K' : `°${tempUnit}`})
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Time Zone</div>
                    <div className="font-bold mt-0.5 truncate">
                      {getResolvedTimeZoneName(timeZone)}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Account</div>
                    <div className="font-bold mt-0.5 truncate">{accountSummaryLabel}</div>
                  </div>
                  <div>
                    <div className="text-zinc-500 dark:text-zinc-400">Browser</div>
                    <div className="font-bold mt-0.5 truncate">
                      {activeSearchEngine.name} · {browserSettings.defaultZoom}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Bar */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => {
              soundFx.playBack();
              setStep((s) => Math.max(0, s - 1));
            }}
            className="px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 disabled:opacity-40 disabled:pointer-events-none text-xs font-mono font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>Back</span>
          </button>

          <div className="hidden sm:block text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            Step {step + 1} of {TOTAL_STEPS} · You can adjust everything later in Settings [G]
          </div>

          {step < TOTAL_STEPS - 1 ? (
            <div className="flex items-center gap-2 shrink-0">
              {(step === ACCOUNTS_STEP || step === BROWSER_STEP) && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playBack();
                    setStep(step === ACCOUNTS_STEP ? BROWSER_STEP : READY_STEP);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  Skip This Step
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1));
                }}
                className="px-5 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleFinishWithAnimation}
              className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-2 shadow-lg"
            >
              <Check className="w-4 h-4" />
              <span>Start Watching NewsRule TV</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
