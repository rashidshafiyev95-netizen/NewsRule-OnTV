import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudSun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Sun,
  RefreshCw,
  Volume2,
  VolumeX,
  MapPin,
  Wind,
  Droplets,
  Gauge,
  ArrowLeft,
  Search,
  Globe,
  Check,
  X,
  CalendarDays,
} from 'lucide-react';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';
import { speechAnchor } from '../services/speechAnchor';
import { AppLanguage, getTranslations, getLanguageMeta } from '../services/i18n';
import { TemperatureUnit, WeatherForecastDay, WeatherLocation, WeatherReport } from '../types/news';
import { formatTemperature } from '../services/timeUtils';
import {
  DEFAULT_WEATHER_LOCATION,
  PRESET_WEATHER_LOCATIONS,
} from '../services/weatherLocations';
import { WeatherMapPanel } from './WeatherMapPanel';

function renderForecastIcon(day: WeatherForecastDay, className = 'w-5 h-5') {
  const code = day.weatherCode;
  if (typeof code === 'number') {
    if (code === 0 || code === 1) return <Sun className={`${className} text-amber-500`} />;
    if (code === 2) return <CloudSun className={`${className} text-amber-400`} />;
    if (code === 3) return <Cloud className={`${className} text-zinc-400`} />;
    if (code === 45 || code === 48) return <CloudFog className={`${className} text-zinc-400`} />;
    if (code >= 95) return <CloudLightning className={`${className} text-yellow-400`} />;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
      return <CloudSnow className={`${className} text-sky-300`} />;
    }
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
      return <CloudRain className={`${className} text-cyan-500`} />;
    }
  }
  const c = day.condition.toLowerCase();
  if (c.includes('thunder') || c.includes('storm')) return <CloudLightning className={`${className} text-yellow-400`} />;
  if (c.includes('snow') || c.includes('freez')) return <CloudSnow className={`${className} text-sky-300`} />;
  if (c.includes('rain') || c.includes('shower') || c.includes('drizzle')) return <CloudRain className={`${className} text-cyan-500`} />;
  if (c.includes('fog') || c.includes('mist') || c.includes('haze')) return <CloudFog className={`${className} text-zinc-400`} />;
  if (c.includes('clear') || c.includes('sun')) return <Sun className={`${className} text-amber-500`} />;
  if (c.includes('overcast') || c.includes('cloud')) return <Cloud className={`${className} text-zinc-400`} />;
  return <CloudSun className={`${className} text-amber-400`} />;
}

interface WeatherDisplayProps {
  onBackToNews?: () => void;
  isCompact?: boolean;
  currentLanguage?: AppLanguage;
  tempUnit?: TemperatureUnit;
  weatherLocation?: WeatherLocation;
  onChangeWeatherLocation?: (loc: WeatherLocation) => void;
}

const IMG_WEATHER_BACKDROP = '/src/assets/images/baku_caspian_boulevard_1794487961025.jpg';

export const WeatherDisplay: React.FC<WeatherDisplayProps> = ({
  onBackToNews,
  isCompact = false,
  currentLanguage = 'en',
  tempUnit = 'C',
  weatherLocation = DEFAULT_WEATHER_LOCATION,
  onChangeWeatherLocation,
}) => {
  const t = getTranslations(currentLanguage);

  const [weather, setWeather] = useState<WeatherReport>({
    location: weatherLocation,
    temp: 18,
    apparentTemp: 17,
    humidity: 62,
    windKmh: 16,
    pressureHpa: 1016,
    condition: 'Partly Cloudy & Clear',
    summary: [t.weatherBriefTitle],
    forecast: [
      { dayOffset: 0, dayName: 'TODAY', tempMax: 18, tempMin: 13, windKmh: 16, condition: 'Partly Cloudy' },
      { dayOffset: 1, dayName: 'TOMORROW', tempMax: 20, tempMin: 14, windKmh: 14, condition: 'Mostly Clear' },
      { dayOffset: 2, dayName: 'DAY +2', tempMax: 19, tempMin: 13, windKmh: 15, condition: 'Mild Breeze' },
    ],
    isLive: false,
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);

  // Global Country / City Search state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<WeatherLocation[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showCountryPicker, setShowCountryPicker] = useState<boolean>(false);

  const loadWeather = useCallback(
    async (forceRefresh: boolean = false) => {
      setIsLoading(true);
      const data = await AIStudioClient.fetchWeather(
        weatherLocation,
        currentLanguage,
        forceRefresh
      );
      setWeather(data);
      setIsLoading(false);
    },
    [weatherLocation, currentLanguage]
  );

  useEffect(() => {
    loadWeather(false);
  }, [loadWeather]);

  useEffect(() => {
    const unsub = speechAnchor.subscribe((speaking) => {
      setIsSpeaking(speaking);
    });
    return unsub;
  }, []);

  // Debounced global city/country search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(() => {
      AIStudioClient.searchWeatherLocations(trimmed).then((hits) => {
        if (!cancelled) {
          setSearchResults(hits);
          setIsSearching(false);
        }
      });
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSelectLocation = (loc: WeatherLocation) => {
    soundFx.playSelect();
    if (onChangeWeatherLocation) {
      onChangeWeatherLocation(loc);
    }
    setSearchQuery('');
    setSearchResults([]);
    setShowCountryPicker(false);
  };

  const displayTemp = formatTemperature(weather.temp, tempUnit);
  const activeLoc = weather.location || weatherLocation;

  const handleReadAloud = () => {
    soundFx.playSelect();
    if (isSpeaking) {
      speechAnchor.stop();
    } else {
      const headline = `${activeLoc.city}, ${activeLoc.country}: ${displayTemp}, ${weather.condition}`;
      speechAnchor.speakArticle(headline, weather.summary, undefined, currentLanguage);
    }
  };

  // Compact Header Strip View
  if (isCompact) {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900/90 border border-zinc-300 dark:border-zinc-800 text-xs font-mono">
        <CloudSun className="w-4 h-4 text-amber-700 dark:text-amber-400" />
        <span className="text-zinc-600 dark:text-zinc-400">{activeLoc.city}</span>
        <span className="font-bold text-zinc-950 dark:text-white tabular-nums">{displayTemp}</span>
        <span className="text-zinc-600 dark:text-zinc-400 hidden xl:inline truncate max-w-[120px]">
          {weather.condition}
        </span>
      </div>
    );
  }

  // Full Screen TV Global Weather Hub
  return (
    <div className="w-full flex-1 flex flex-col rounded-2xl overflow-hidden border-2 border-zinc-300 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 select-none shadow-2xl">
      {/* Top Hero Banner */}
      <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-zinc-900">
        <img
          src={IMG_WEATHER_BACKDROP}
          alt={`${activeLoc.city}, ${activeLoc.country} Atmospheric Skyline`}
          className="w-full h-full object-cover opacity-55"
          loading="eager"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/90 via-zinc-950/45 to-transparent" />

        {/* Top Floating Controls */}
        <div className="absolute top-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
            <span className="text-amber-400 font-bold">CH 010</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 text-white font-semibold">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                {activeLoc.city}, {activeLoc.country}
              </span>
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="text-zinc-400 hidden sm:inline">
              {activeLoc.regionLabel || activeLoc.countryCode}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                soundFx.playSelect();
                setShowCountryPicker((prev) => !prev);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                showCountryPicker
                  ? 'bg-amber-400 text-zinc-950 border-amber-400 font-bold'
                  : 'bg-zinc-900/85 backdrop-blur-md border-zinc-700/80 text-zinc-200 hover:bg-zinc-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Change Country / City</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFx.playSelect();
                loadWeather(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900/85 backdrop-blur-md border border-zinc-700/80 text-zinc-200 text-xs font-mono hover:bg-zinc-800 transition-colors"
              title="Refresh Forecast"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
              <span className="hidden sm:inline">{t.refreshForecast}</span>
            </button>

            <button
              type="button"
              onClick={handleReadAloud}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                isSpeaking
                  ? 'bg-amber-400 text-black border-amber-400 font-bold animate-pulse'
                  : 'bg-zinc-900/85 backdrop-blur-md hover:bg-zinc-800 text-amber-300 border-amber-500/30'
              }`}
            >
              {isSpeaking ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{isSpeaking ? t.readingForecast : t.voiceBrief}</span>
            </button>

            {onBackToNews && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playBack();
                  onBackToNews();
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900/85 backdrop-blur-md border border-zinc-700 text-zinc-300 text-xs font-mono hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.backToMenu} [Esc]</span>
              </button>
            )}
          </div>
        </div>

        {/* Hero Temperature Readout Overlay */}
        <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-baseline gap-3">
              <span className="text-6xl sm:text-7xl font-bold font-display tracking-tight text-white tabular-nums leading-none">
                {displayTemp}
              </span>
              <span className="text-xl sm:text-2xl text-zinc-300 font-medium font-display">
                {weather.condition}
              </span>
            </div>
            <p className="text-xs text-zinc-400 font-mono mt-1">
              {activeLoc.city}, {activeLoc.country} · {weather.isLive ? 'Live Meteorological Telemetry' : 'Regional Station Briefing'}
            </p>
          </div>

          {/* Meteorological Vector Gauges */}
          <div className="flex items-center gap-4 text-xs font-mono text-zinc-300 bg-black/60 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10">
            <div className="flex items-center gap-1.5">
              <Wind className="w-4 h-4 text-cyan-400" />
              <span>
                {activeLoc.windLabel || 'Wind'}: {weather.windKmh} km/h
              </span>
            </div>
            <span className="text-zinc-600">|</span>
            <div className="flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-blue-400" />
              <span>
                {t.weatherHumidity}: {weather.humidity}%
              </span>
            </div>
            <span className="text-zinc-600">|</span>
            <div className="flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-amber-400" />
              <span>{weather.pressureHpa} hPa</span>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Country & Global City Picker */}
      <div className="px-6 sm:px-8 pt-5 pb-4 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50 dark:bg-zinc-900/40 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Global Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any city or country (e.g. Tokyo, London, Brazil)..."
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                aria-label="Clear city search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400">
            <span>{PRESET_WEATHER_LOCATIONS.length} Featured Countries + Global Search</span>
          </div>
        </div>

        {/* Live Search Dropdown Results */}
        {searchQuery.trim() && (
          <div className="p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 space-y-2">
            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              {isSearching ? 'Searching global stations...' : `Matches for "${searchQuery}"`}
            </div>
            {searchResults.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {searchResults.map((loc) => {
                  const selected = loc.id === activeLoc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectLocation(loc)}
                      className={`px-3 py-2 rounded-lg border text-xs font-mono text-start flex items-center justify-between gap-2 transition-colors ${
                        selected
                          ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                          : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold">
                          {loc.city}, {loc.country}
                        </div>
                        <div
                          className={`text-[10px] truncate ${
                            selected ? 'opacity-80' : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {loc.countryCode} · {loc.regionLabel || 'Global'}
                        </div>
                      </div>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : !isSearching ? (
              <p className="text-xs font-mono text-zinc-500">
                No matching city or country found. Try another name.
              </p>
            ) : null}
          </div>
        )}

        {/* Featured Countries Bar (Quick One-Click Switch or Expanded Full Grid) */}
        <div
          className={
            showCountryPicker
              ? 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2'
              : 'flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none'
          }
        >
          {(showCountryPicker
            ? PRESET_WEATHER_LOCATIONS
            : PRESET_WEATHER_LOCATIONS.slice(0, 10)
          ).map((loc) => {
            const selected = loc.id === activeLoc.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => handleSelectLocation(loc)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono whitespace-nowrap flex items-center justify-between gap-1.5 shrink-0 transition-colors ${
                  selected
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400 font-bold'
                    : 'bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                }`}
              >
                <span className="truncate">
                  {loc.countryCode} · {loc.city}
                </span>
                {selected && <Check className="w-3 h-3 shrink-0" />}
              </button>
            );
          })}
          {!showCountryPicker && (
            <button
              type="button"
              onClick={() => {
                soundFx.playFocus();
                setShowCountryPicker(true);
              }}
              className="px-3 py-1.5 rounded-lg border border-dashed border-zinc-400 dark:border-zinc-700 text-xs font-mono text-zinc-700 dark:text-zinc-300 hover:border-amber-500 shrink-0"
            >
              +{PRESET_WEATHER_LOCATIONS.length - 10} More...
            </button>
          )}
        </div>
      </div>

      {/* Advisory Content & Bulleted Insights */}
      <div
        dir={getLanguageMeta(currentLanguage).dir}
        className="p-6 sm:p-8 space-y-6 bg-white dark:bg-zinc-950"
      >
        <div>
          <h3 className="text-sm font-mono uppercase tracking-wider text-amber-800 dark:text-amber-400 font-bold mb-3 flex items-center justify-between">
            <span>{t.weatherBriefTitle}</span>
            <span className="text-[11px] text-zinc-600 dark:text-zinc-500 font-normal">
              {activeLoc.country} · {weather.isLive ? 'Live Telemetry' : 'Forecast Ready'}
            </span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {weather.summary.map((bullet, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-300 dark:border-zinc-800 flex items-start gap-3"
              >
                <div className="w-2 h-2 rounded-full bg-amber-700 dark:bg-amber-400 mt-2 shrink-0" />
                <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {bullet.replace(/^[•\s-]+/, '')}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Google Weather Map */}
        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800/80">
          <WeatherMapPanel
            location={activeLoc}
            weather={weather}
            tempUnit={tempUnit}
            language={currentLanguage}
            onSelectLocation={handleSelectLocation}
          />
        </div>

        {/* 10-Day Forecast Outlook */}
        {(() => {
          const days = weather.forecast.slice(0, 10);
          const minAll = days.length > 0 ? Math.min(...days.map((d) => d.tempMin)) : 0;
          const maxAll = days.length > 0 ? Math.max(...days.map((d) => d.tempMax)) : 1;
          const span = Math.max(1, maxAll - minAll);
          const activeDay = days.find((d) => d.dayOffset === selectedDayOffset) || days[0];

          return (
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-amber-800 dark:text-amber-400 font-bold uppercase tracking-wider flex items-center gap-2">
                  <CalendarDays className="w-4 h-4" />
                  <span>
                    {activeLoc.city}, {activeLoc.country} · 10-Day Forecast
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                  {days.length} days · Select any day for details
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono">
                {days.map((day) => {
                  const label =
                    day.dayOffset === 0
                      ? t.weatherToday
                      : day.dayOffset === 1
                      ? t.weatherTomorrow
                      : day.dayName;
                  const isSelected = activeDay?.dayOffset === day.dayOffset;
                  const barLeft = ((day.tempMin - minAll) / span) * 100;
                  const barWidth = Math.max(8, ((day.tempMax - day.tempMin) / span) * 100);

                  return (
                    <button
                      key={day.dayOffset}
                      type="button"
                      onClick={() => {
                        soundFx.playFocus();
                        setSelectedDayOffset(day.dayOffset);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-start transition-colors flex items-center gap-3 ${
                        isSelected
                          ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400/15 dark:text-white dark:border-amber-400/70'
                          : 'bg-zinc-50 dark:bg-zinc-900/40 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500 dark:hover:border-zinc-600'
                      }`}
                    >
                      <div className="w-20 shrink-0">
                        <div className="text-xs font-bold truncate">{label}</div>
                        {day.date && (
                          <div
                            className={`text-[10px] truncate ${
                              isSelected ? 'text-zinc-300 dark:text-amber-300/90' : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            {day.date}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 w-14 shrink-0">
                        {renderForecastIcon(day, 'w-5 h-5 shrink-0')}
                        {typeof day.precipProbPct === 'number' && (
                          <span
                            className={`text-[10px] tabular-nums ${
                              isSelected
                                ? 'text-cyan-300'
                                : day.precipProbPct >= 40
                                ? 'text-cyan-700 dark:text-cyan-400 font-bold'
                                : 'text-zinc-500 dark:text-zinc-400'
                            }`}
                          >
                            {day.precipProbPct}%
                          </span>
                        )}
                      </div>

                      {/* Temperature Range Bar */}
                      <div className="flex-1 flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[11px] tabular-nums w-9 text-end shrink-0 ${
                            isSelected ? 'text-zinc-300' : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {formatTemperature(day.tempMin, tempUnit)}
                        </span>
                        <div
                          className={`relative h-1.5 flex-1 rounded-full overflow-hidden ${
                            isSelected ? 'bg-white/20' : 'bg-zinc-300 dark:bg-zinc-800'
                          }`}
                        >
                          <div
                            className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-orange-500"
                            style={{ left: `${barLeft}%`, width: `${barWidth}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold tabular-nums w-9 shrink-0">
                          {formatTemperature(day.tempMax, tempUnit)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeDay && (
                <div className="p-4 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex flex-wrap items-center justify-between gap-4 text-xs font-mono">
                  <div className="flex items-center gap-3 min-w-0">
                    {renderForecastIcon(activeDay, 'w-7 h-7 shrink-0')}
                    <div className="min-w-0">
                      <div className="font-bold text-sm font-display text-zinc-950 dark:text-white truncate">
                        {activeDay.dayOffset === 0
                          ? t.weatherToday
                          : activeDay.dayOffset === 1
                          ? t.weatherTomorrow
                          : activeDay.dayName}
                        {activeDay.date ? ` · ${activeDay.date}` : ''}
                      </div>
                      <div className="text-zinc-600 dark:text-zinc-400 truncate">
                        {activeDay.condition}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 tabular-nums">
                    <div>
                      <span className="text-zinc-500 dark:text-zinc-400 me-1">High / Low:</span>
                      <strong className="text-zinc-950 dark:text-white">
                        {formatTemperature(activeDay.tempMax, tempUnit)} /{' '}
                        {formatTemperature(activeDay.tempMin, tempUnit)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-zinc-500 dark:text-zinc-400 me-1">Wind:</span>
                      <strong className="text-zinc-950 dark:text-white">{activeDay.windKmh} km/h</strong>
                    </div>
                    {typeof activeDay.precipProbPct === 'number' && (
                      <div>
                        <span className="text-zinc-500 dark:text-zinc-400 me-1">Precip:</span>
                        <strong className="text-cyan-700 dark:text-cyan-400">
                          {activeDay.precipProbPct}%
                        </strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
};
