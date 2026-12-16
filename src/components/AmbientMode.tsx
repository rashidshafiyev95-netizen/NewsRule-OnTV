import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudSun,
  ArrowRight,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import {
  NewsArticle,
  TemperatureUnit,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import {
  AppLanguage,
  getLanguageMeta,
  getLocalizedCategoryName,
  getTranslations,
} from '../services/i18n';
import { formatClockTime, formatLocalizedDate, formatTemperature } from '../services/timeUtils';
import { DEFAULT_WEATHER_LOCATION } from '../services/weatherLocations';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';

interface AmbientModeProps {
  isOpen: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  onSelectArticle: (article: NewsArticle) => void;
  currentLanguage: AppLanguage;
  isSpeaking: boolean;
  onToggleSpeech: (article?: NewsArticle) => void;
  pinnedScenes?: Array<{ src: string; caption: string }>;
  timeFormat?: TimeFormat;
  timeZone?: TimeZoneSetting;
  tempUnit?: TemperatureUnit;
  weatherLocation?: WeatherLocation;
}

const AMBIENT_SCENES = [
  {
    src: '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg',
    caption: 'Baku Caspian Coastline',
  },
  {
    src: '/src/assets/images/hero_global_energy_grid_1794487958839.jpg',
    caption: 'Unified Continental Grid',
  },
  {
    src: '/src/assets/images/science_deep_ocean_1794487960917.jpg',
    caption: 'Southern Trench Abyssal Corridor',
  },
  {
    src: '/src/assets/images/tech_silicon_photonics_1794487958876.jpg',
    caption: 'Optical Silicon Architecture',
  },
  {
    src: '/src/assets/images/markets_stock_trading_1794487961178.jpg',
    caption: 'Global Exchange Telemetry',
  },
];

export const AmbientMode: React.FC<AmbientModeProps> = ({
  isOpen,
  onClose,
  articles,
  onSelectArticle,
  currentLanguage,
  isSpeaking,
  onToggleSpeech,
  pinnedScenes = [],
  timeFormat = '24h',
  timeZone = 'auto',
  tempUnit = 'C',
  weatherLocation = DEFAULT_WEATHER_LOCATION,
}) => {
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [clockText, setClockText] = useState<string>('');
  const [dateText, setDateText] = useState<string>('');
  const [hudShift, setHudShift] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [weather, setWeather] = useState<{ temp: number | string; condition: string }>({
    temp: 18,
    condition: 'Caspian Breeze & Partly Cloudy',
  });

  const t = getTranslations(currentLanguage);
  const langMeta = getLanguageMeta(currentLanguage);

  // Sync active city/country weather brief into Ambient clock & atmosphere readout
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    AIStudioClient.fetchWeather(weatherLocation, currentLanguage).then((data) => {
      if (active) {
        setWeather({ temp: data.temp, condition: data.condition });
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, currentLanguage, weatherLocation]);

  // Live clock, localized date, gentle gallery cycle (16s), and anti-burn-in HUD drift (22s)
  useEffect(() => {
    if (!isOpen) return;

    const updateClock = () => {
      const now = new Date();
      setClockText(formatClockTime(now, timeFormat, timeZone, false));
      setDateText(
        formatLocalizedDate(
          now,
          currentLanguage,
          {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          },
          timeZone
        )
      );
    };

    updateClock();
    const clockTimer = setInterval(updateClock, 1000);

    const slideTimer = setInterval(() => {
      setSceneIndex((prev) => prev + 1);
    }, 16000);

    const driftTimer = setInterval(() => {
      setHudShift({
        x: Math.round((Math.random() - 0.5) * 14),
        y: Math.round((Math.random() - 0.5) * 10),
      });
    }, 22000);

    return () => {
      clearInterval(clockTimer);
      clearInterval(slideTimer);
      clearInterval(driftTimer);
    };
  }, [isOpen, currentLanguage, timeFormat, timeZone]);

  const validPinned = pinnedScenes.filter((s) => Boolean(s.src && s.src.trim()));
  const allScenes = validPinned.length > 0 ? [...validPinned, ...AMBIENT_SCENES] : AMBIENT_SCENES;
  const activeArticle =
    articles.length > 0 ? articles[sceneIndex % articles.length] : null;
  const activeScene = allScenes[sceneIndex % allScenes.length];

  const handlePrev = useCallback(() => {
    soundFx.playFocus();
    setSceneIndex((prev) => (prev > 0 ? prev - 1 : allScenes.length - 1));
  }, [allScenes.length]);

  const handleNext = useCallback(() => {
    soundFx.playFocus();
    setSceneIndex((prev) => prev + 1);
  }, []);

  // Keyboard & TV Remote handling inside Ambient Mode
  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playBack();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        handlePrev();
      } else if (e.key === 'Enter' && activeArticle) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playSelect();
        onClose();
        onSelectArticle(activeArticle);
      } else if ((e.key === 'p' || e.key === 'P' || e.key === ' ') && activeArticle) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playSelect();
        onToggleSpeech(activeArticle);
      }
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, activeArticle, handleNext, handlePrev, onClose, onSelectArticle, onToggleSpeech]);

  if (!isOpen) return null;

  return (
    <div
      dir={langMeta.dir}
      className="fixed inset-0 z-[95] bg-black text-white overflow-hidden select-none"
      role="dialog"
      aria-label={t.ambientTitle}
    >
      {/* Full-Bleed Ken Burns Architectural & Photo Canvas */}
      <div className="absolute inset-0">
        {allScenes.map((scene, idx) => {
          const isCurrent = idx === sceneIndex % allScenes.length;
          return (
            <img
              key={`${scene.src}-${idx}`}
              src={scene.src}
              alt={scene.caption}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[1800ms] ease-in-out ${
                isCurrent ? 'opacity-80 animate-ambient-drift' : 'opacity-0'
              }`}
              referrerPolicy="no-referrer"
            />
          );
        })}

        {/* Deep Editorial Gradient Scrims for >= 7:1 Typography Contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/35" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-transparent to-black/40" />
      </div>

      {/* Subtle Anti-Burn-In Drifting HUD Container */}
      <div
        className="relative z-10 h-full w-full flex flex-col justify-between p-6 sm:p-10 lg:p-14 transition-transform duration-[4000ms] ease-out motion-reduce:transition-none"
        style={{
          transform: `translate3d(${hudShift.x}px, ${hudShift.y}px, 0)`,
        }}
      >
        {/* Top Ambient Broadcast Ribbon */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-mono text-zinc-200">
            <img
              src="/newsrule-logo.jpg"
              alt="NewsRule TV"
              className="w-6 h-6 rounded-md object-cover border border-white/20 shrink-0"
            />
            <span className="font-bold tracking-wider uppercase text-white">
              {t.appName} TV
            </span>
            <span aria-hidden="true" className="text-zinc-500">·</span>
            <span className="text-amber-300">{t.ambientTitle}</span>
            <span aria-hidden="true" className="text-zinc-500 hidden sm:inline">·</span>
            <span className="text-zinc-300 hidden sm:inline">{langMeta.nativeLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="p-2.5 rounded-lg bg-black/50 hover:bg-black/80 text-zinc-200 hover:text-white border border-white/15 backdrop-blur-md transition-colors"
              aria-label="Previous Scene"
              title="[◄]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="p-2.5 rounded-lg bg-black/50 hover:bg-black/80 text-zinc-200 hover:text-white border border-white/15 backdrop-blur-md transition-colors"
              aria-label={t.ambientNextScene}
              title={`${t.ambientNextScene} [►]`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {activeArticle && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onToggleSpeech(activeArticle);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold border backdrop-blur-md flex items-center gap-2 transition-colors ${
                  isSpeaking
                    ? 'bg-amber-400 text-zinc-950 border-amber-400'
                    : 'bg-black/50 hover:bg-black/80 text-zinc-200 border-white/15'
                }`}
              >
                {isSpeaking ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span className="hidden sm:inline">
                  {isSpeaking ? t.readingAloud : t.voiceBrief}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundFx.playBack();
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-white/95 hover:bg-white text-zinc-950 font-mono font-bold text-xs flex items-center gap-1.5 transition-colors shadow-lg"
            >
              <X className="w-4 h-4" />
              <span>{t.ambientExit} [Esc]</span>
            </button>
          </div>
        </div>

        {/* Lower Exhibition Stage: Left Headline Spotlight / Right Clock & Weather */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pt-6">
          {/* Editorial Story Spotlight */}
          {activeArticle ? (
            <div className="max-w-2xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
                <span className="text-amber-400 font-bold">
                  CH {activeArticle.channelNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getLocalizedCategoryName(activeArticle.category, currentLanguage)}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.source}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.readTime}</span>
              </div>

              <h2
                className="text-2xl sm:text-4xl lg:text-[2.65rem] font-bold font-display text-white leading-tight tracking-tight cursor-pointer hover:text-amber-300 transition-colors"
                style={{ textWrap: 'balance' }}
                onClick={() => {
                  soundFx.playSelect();
                  onClose();
                  onSelectArticle(activeArticle);
                }}
              >
                {activeArticle.title}
              </h2>

              {activeArticle.aiSummary[0] && (
                <p className="text-sm sm:text-base text-zinc-200/90 leading-relaxed max-w-xl font-sans line-clamp-2">
                  {activeArticle.aiSummary[0]}
                </p>
              )}

              <div className="pt-1 flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playSelect();
                    onClose();
                    onSelectArticle(activeArticle);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-mono font-bold text-amber-400 hover:text-amber-300 tracking-wider uppercase transition-colors"
                >
                  <span>{t.openInFullReader} [OK]</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <span className="text-xs font-mono text-zinc-400">
                  {activeScene.caption}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-sm font-mono text-zinc-400">{activeScene.caption}</div>
          )}

          {/* Editorial Time & Live Baku Weather Telemetry */}
          <div className="lg:text-end space-y-3 shrink-0">
            <div className="text-6xl sm:text-7xl lg:text-8xl font-bold font-mono tabular-nums tracking-tight text-white leading-none">
              {clockText}
            </div>
            <div className="text-sm sm:text-base text-zinc-300 font-sans capitalize">
              {dateText}
            </div>

            <div className="pt-2 border-t border-white/15 inline-flex items-center gap-3 text-sm font-mono text-zinc-200">
              <CloudSun className="w-5 h-5 text-amber-400 shrink-0" />
              <span className="text-zinc-300">
                {weatherLocation.city}, {weatherLocation.countryCode}
              </span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span className="font-bold text-white tabular-nums">
                {formatTemperature(weather.temp, tempUnit)}
              </span>
              <span aria-hidden="true" className="text-zinc-500">·</span>
              <span className="text-zinc-300 max-w-[220px] truncate">{weather.condition}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
