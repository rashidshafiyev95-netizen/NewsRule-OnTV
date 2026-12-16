import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CloudSun,
  Cpu,
  Globe,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DeviceProfile,
  HardwareMetrics,
  NewsArticle,
  ProfileOverride,
  RegionEdition,
  TemperatureUnit,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import {
  AppLanguage,
  TOTAL_SUPPORTED_LANGUAGES,
  getLanguageMeta,
  getLocalizedCategoryName,
  getTranslations,
} from '../services/i18n';
import { formatClockTime, formatLocalizedDate, formatTemperature } from '../services/timeUtils';
import { DEFAULT_WEATHER_LOCATION } from '../services/weatherLocations';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';

interface StartupAnimationProps {
  isOpen: boolean;
  onComplete: () => void;
  language: AppLanguage;
  profile: DeviceProfile;
  profileOverride: ProfileOverride;
  hardwareSpecs: HardwareMetrics;
  theme: 'dark' | 'white-contrast';
  articles: NewsArticle[];
  screensaverTimeoutSec: number;
  onSelectLeadArticle?: (article: NewsArticle) => void;
  defaultAudioEnabled?: boolean;
  timeFormat?: TimeFormat;
  timeZone?: TimeZoneSetting;
  tempUnit?: TemperatureUnit;
  regionEdition?: RegionEdition;
  weatherLocation?: WeatherLocation;
}

const STARTUP_BACKDROP_SRC = '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg';

export const StartupAnimation: React.FC<StartupAnimationProps> = ({
  isOpen,
  onComplete,
  language,
  profile,
  profileOverride,
  hardwareSpecs,
  theme,
  articles,
  screensaverTimeoutSec,
  onSelectLeadArticle,
  defaultAudioEnabled = true,
  timeFormat = '24h',
  timeZone = 'auto',
  tempUnit = 'C',
  regionEdition = 'Global',
  weatherLocation = DEFAULT_WEATHER_LOCATION,
}) => {
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => !defaultAudioEnabled);
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);
  const [clockText, setClockText] = useState<string>('');
  const [dateText, setDateText] = useState<string>('');
  const [weather, setWeather] = useState<{ temp: number | string; condition: string }>({
    temp: 18,
    condition: 'Caspian Breeze & Partly Cloudy',
  });

  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const isLegacy = profile === 'LEGACY_LITE';
  const leadArticle = articles[0] || null;

  // Live clock & localized date for the startup broadcast slate
  useEffect(() => {
    if (!isOpen) return;

    const updateTime = () => {
      const now = new Date();
      setClockText(formatClockTime(now, timeFormat, timeZone, true));
      setDateText(
        formatLocalizedDate(
          now,
          language,
          {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          },
          timeZone
        )
      );
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, [isOpen, language, timeFormat, timeZone]);

  // Sync live weather for the selected city/country into startup header telemetry
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    AIStudioClient.fetchWeather(weatherLocation, language).then((data) => {
      if (active) {
        setWeather({ temp: data.temp, condition: data.condition });
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, language, weatherLocation]);

  // Reset pause, fade & default audio mute state whenever startup opens
  useEffect(() => {
    if (isOpen) {
      setIsFadingOut(false);
      setIsPaused(false);
      setIsAudioMuted(!defaultAudioEnabled);
    }
  }, [isOpen, defaultAudioEnabled]);

  // Calm brown-noise & soft broadcast chime audio bed while startup screen is open
  useEffect(() => {
    if (!isOpen || isAudioMuted) {
      soundFx.stopStartupAmbience();
      setIsAudioActive(false);
      return;
    }

    let cancelled = false;
    let gestureAttached = false;

    const tryStartAudio = async () => {
      const ok = await soundFx.startStartupAmbience();
      if (!cancelled) {
        setIsAudioActive(ok);
      }
      return ok;
    };

    const handleFirstGesture = () => {
      gestureAttached = false;
      tryStartAudio();
    };

    tryStartAudio().then((ok) => {
      if (!ok && !cancelled && !gestureAttached) {
        gestureAttached = true;
        window.addEventListener('pointerdown', handleFirstGesture, { once: true });
        window.addEventListener('keydown', handleFirstGesture, { once: true });
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      soundFx.stopStartupAmbience();
      setIsAudioActive(false);
    };
  }, [isOpen, isAudioMuted]);

  // Auto-advance timer & keyboard handling (Enter/Esc skip, Space toggles hold, M toggles calm noise)
  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        soundFx.stopStartupAmbience();
        soundFx.playSelect();
        onComplete();
      } else if (e.key === ' ') {
        e.preventDefault();
        soundFx.playFocus();
        setIsPaused((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsAudioMuted((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKey);

    if (isPaused) {
      return () => {
        window.removeEventListener('keydown', handleKey);
      };
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const holdDurationMs = prefersReducedMotion ? 650 : isLegacy ? 1400 : 3800;
    const fadeDurationMs = prefersReducedMotion || isLegacy ? 200 : 450;

    const fadeTimer = setTimeout(() => {
      setIsFadingOut(true);
      soundFx.stopStartupAmbience();
    }, holdDurationMs);

    const doneTimer = setTimeout(() => {
      onComplete();
    }, holdDurationMs + fadeDurationMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, isLegacy, isPaused, onComplete]);

  if (!isOpen) return null;

  const activeCategoryLabels = Array.from(
    new Set(articles.slice(0, 6).map((a) => getLocalizedCategoryName(a.category, language)))
  ).slice(0, 4);

  return (
    <div
      dir={langMeta.dir}
      role="status"
      aria-label={`${t.appName} TV Startup`}
      className={`fixed inset-0 z-[120] flex flex-col justify-between p-6 sm:p-10 lg:p-14 select-none overflow-y-auto bg-white dark:bg-[#08080a] text-zinc-950 dark:text-zinc-100 transition-opacity ${
        isLegacy ? 'duration-150 font-mono' : 'duration-500'
      } ${isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      {/* Subtle Architectural Broadcast Backdrop & Calm Visual Grain (Modern Profile Only) */}
      {!isLegacy && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={STARTUP_BACKDROP_SRC}
            alt=""
            className="w-full h-full object-cover opacity-[0.06] dark:opacity-[0.14] scale-105"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/85 via-white/75 to-white dark:from-[#08080a]/85 dark:via-[#08080a]/70 dark:to-[#08080a]" />
          <svg className="absolute inset-0 w-full h-full opacity-[0.035] dark:opacity-[0.045]" xmlns="http://www.w3.org/2000/svg">
            <filter id="startupCalmGrain">
              <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch" />
            </filter>
            <rect width="100%" height="100%" filter="url(#startupCalmGrain)" />
          </svg>
        </div>
      )}

      {/* Top Broadcast Identity & Live Clock / Weather Strip */}
      <header className="relative z-10 w-full max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800/80">
        <div className="flex items-center gap-3 text-xs sm:text-sm font-mono text-zinc-600 dark:text-zinc-400">
          <img
            src="/newsrule-logo.jpg"
            alt="NewsRule TV"
            className="w-5 h-5 rounded object-cover border border-zinc-300 dark:border-zinc-700 shrink-0"
          />
          <span className="font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
            {t.appName} TV
          </span>
          <span aria-hidden="true">·</span>
          <span>{regionEdition}</span>
          <span aria-hidden="true" className="hidden md:inline">·</span>
          <span className="hidden md:inline text-zinc-700 dark:text-zinc-300">
            {t.liveBroadcast}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm font-mono text-zinc-700 dark:text-zinc-300">
          <div className="flex items-center gap-2">
            <CloudSun className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              {weatherLocation.city}, {weatherLocation.countryCode}
            </span>
            <span className="font-bold tabular-nums text-zinc-950 dark:text-white">
              {formatTemperature(weather.temp, tempUnit)}
            </span>
            <span className="text-zinc-600 dark:text-zinc-400 truncate max-w-[180px]">
              {weather.condition}
            </span>
          </div>
          <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600 hidden sm:inline">
            ·
          </span>
          <div className="flex items-center gap-2 tabular-nums">
            <span className="font-bold text-zinc-950 dark:text-white">
              {clockText || '00:00:00'}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400 hidden lg:inline font-sans">
              {dateText}
            </span>
          </div>
        </div>
      </header>

      {/* Center Focal Broadcast Reveal & Lead Wire Spotlight */}
      <main className="relative z-10 w-full max-w-6xl mx-auto my-auto py-8 sm:py-10 flex flex-col items-start gap-8">
        {/* Aperture Accent Line & Brand Title */}
        <div className="space-y-4 max-w-3xl">
          <div
            className={`w-28 h-[2px] bg-amber-600 dark:bg-amber-400 ${
              isLegacy ? '' : 'animate-startup-line'
            }`}
          />

          <div
            className={`flex items-center gap-4 sm:gap-5 ${
              isLegacy ? '' : 'animate-startup-reveal'
            }`}
          >
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-zinc-300 dark:border-amber-400/50 shadow-lg shrink-0 bg-zinc-950">
              <img
                src="/newsrule-logo.jpg"
                alt="NewsRule TV Official Logo"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold font-display tracking-tight text-zinc-950 dark:text-white uppercase leading-none">
                {t.appName}{' '}
                <span className="text-amber-700 dark:text-amber-400">TV</span>
              </h1>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 font-sans text-balance">
                {t.tagline}
              </p>
            </div>
          </div>
        </div>

        {/* Lead Broadcast Story Slate & 4-Column Readiness Matrix */}
        <div
          className={`w-full space-y-8 ${
            isLegacy ? '' : 'animate-startup-slate'
          }`}
        >
          {/* Lead Wire Preview */}
          {leadArticle && (
            <button
              type="button"
              onClick={() => {
                soundFx.playSelect();
                if (onSelectLeadArticle) {
                  onSelectLeadArticle(leadArticle);
                }
                onComplete();
              }}
              className="w-full text-start p-5 sm:p-6 rounded-xl border border-zinc-200 hover:border-zinc-400 bg-zinc-50/90 hover:bg-zinc-100/90 dark:border-zinc-800 dark:hover:border-amber-500/60 dark:bg-zinc-900/60 dark:hover:bg-zinc-900/90 transition-colors group"
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-zinc-600 dark:text-zinc-400 mb-2">
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  CH {leadArticle.channelNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getLocalizedCategoryName(leadArticle.category, language)}</span>
                <span aria-hidden="true">·</span>
                <span>{leadArticle.source}</span>
                <span aria-hidden="true">·</span>
                <span>{leadArticle.readTime}</span>
              </div>

              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1.5 max-w-4xl">
                  <h2 className="text-lg sm:text-2xl font-bold font-display text-zinc-950 dark:text-white group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors text-balance leading-snug">
                    {leadArticle.title}
                  </h2>
                  {leadArticle.aiSummary[0] && (
                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 font-sans line-clamp-2 max-w-3xl">
                      {leadArticle.aiSummary[0]}
                    </p>
                  )}
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-zinc-900 dark:text-amber-400 shrink-0 uppercase tracking-wider">
                  <span>{t.openInFullReader}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </button>
          )}

          {/* 4-Column Unboxed Hardware, Language, Wire & Controls Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-zinc-200 dark:border-zinc-800/80">
            {/* Column 1: Language & Region */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                <Globe className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>{t.navHints.language.replace('[L] ', '')}</span>
              </div>
              <div className="text-base font-bold font-display text-zinc-950 dark:text-white truncate">
                {langMeta.nativeLabel}
              </div>
              <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
                {language.toUpperCase()} · {langMeta.region} · {TOTAL_SUPPORTED_LANGUAGES}
              </div>
            </div>

            {/* Column 2: Display & Hardware Profile */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                <Cpu className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>{profileOverride === 'AUTO' ? t.autoMode : t.forcedMode}</span>
              </div>
              <div className="text-base font-bold font-display text-zinc-950 dark:text-white truncate">
                {isLegacy ? t.oldTvLite : t.smartTv4k}
              </div>
              <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                {hardwareSpecs.screenRes} · {hardwareSpecs.cpuCores}C · {hardwareSpecs.totalRamGb}GB
              </div>
            </div>

            {/* Column 3: Active Channels & Security */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                <Radio className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>{t.newsWire}</span>
              </div>
              <div className="text-base font-bold font-display text-zinc-950 dark:text-white tabular-nums">
                {articles.length} {t.storiesActive}
              </div>
              <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 truncate">
                {activeCategoryLabels.join(' · ')}
              </div>
            </div>

            {/* Column 4: Screen Protection & Theme */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>{theme === 'white-contrast' ? t.headerWhiteTheme : t.headerDarkTheme}</span>
              </div>
              <div className="text-base font-bold font-display text-zinc-950 dark:text-white truncate">
                {screensaverTimeoutSec > 0
                  ? `${t.headerSaver} · ${screensaverTimeoutSec}s`
                  : t.flagSecureActive}
              </div>
              <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400 truncate">
                [V] {t.headerStreamScout} · [M] {t.headerMediaCommons} · [A] {t.headerAmbient}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Calibration Sweep & Explicit Action Bar */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto pt-5 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 flex flex-col gap-2 max-w-xl">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-600 dark:text-zinc-400">
            <span>{t.verifiedFeed}</span>
            <span>{t.navHints.navigate} · {t.navHints.open}</span>
          </div>
          <div className="w-full h-[3px] bg-zinc-200 dark:bg-zinc-800 overflow-hidden rounded-full">
            <div
              className={`h-full w-full bg-zinc-950 dark:bg-amber-400 ${
                isPaused || isLegacy ? 'w-full' : 'animate-startup-sweep'
              }`}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={async () => {
              if (!isAudioMuted && !isAudioActive) {
                const ok = await soundFx.startStartupAmbience();
                setIsAudioActive(ok);
              } else {
                setIsAudioMuted((prev) => !prev);
              }
            }}
            className={`px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors ${
              !isAudioMuted && isAudioActive
                ? 'border-amber-600/60 text-amber-800 dark:border-amber-400/50 dark:text-amber-300'
                : 'border-zinc-300 hover:border-zinc-500 text-zinc-700 hover:text-zinc-950 dark:border-zinc-700 dark:hover:border-zinc-500 dark:text-zinc-300 dark:hover:text-white'
            }`}
            title="Toggle Calm Startup Audio [M]"
            aria-label="Toggle Calm Startup Audio"
          >
            {isAudioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>[M]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playFocus();
              setIsPaused((prev) => !prev);
            }}
            className="px-3.5 py-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-700 hover:text-zinc-950 dark:border-zinc-700 dark:hover:border-zinc-500 dark:text-zinc-300 dark:hover:text-white text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
            title="Hold / Resume Startup Slate [Space]"
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>[Space]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.stopStartupAmbience();
              soundFx.playSelect();
              onComplete();
            }}
            className="px-5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-2 transition-colors shadow-sm"
          >
            <span>{t.startupSkip} [OK / Esc]</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
