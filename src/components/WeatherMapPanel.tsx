import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Compass, Layers, MapPin, Navigation } from 'lucide-react';
import { TemperatureUnit, WeatherLocation, WeatherReport } from '../types/news';
import { PRESET_WEATHER_LOCATIONS } from '../services/weatherLocations';
import { formatTemperature } from '../services/timeUtils';
import { AppLanguage } from '../services/i18n';
import { soundFx } from '../services/soundFx';

type MapLayerMode = 'roadmap' | 'hybrid' | 'terrain';

interface WeatherMapPanelProps {
  location: WeatherLocation;
  weather: WeatherReport;
  tempUnit: TemperatureUnit;
  language: AppLanguage;
  onSelectLocation: (loc: WeatherLocation) => void;
}

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function formatCoord(val: number, posLabel: string, negLabel: string): string {
  return `${Math.abs(val).toFixed(2)}°${val >= 0 ? posLabel : negLabel}`;
}

function findNearestPreset(lat: number, lon: number, maxDeg = 0.35): WeatherLocation | null {
  let best: WeatherLocation | null = null;
  let bestDist = Infinity;
  for (const preset of PRESET_WEATHER_LOCATIONS) {
    const dLat = preset.lat - lat;
    const dLon = preset.lon - lon;
    const dist = Math.hypot(dLat, dLon);
    if (dist <= maxDeg && dist < bestDist) {
      bestDist = dist;
      best = preset;
    }
  }
  return best;
}

function MapCameraSync({
  lat,
  lon,
  zoom,
  resetNonce,
}: {
  lat: number;
  lon: number;
  zoom: number;
  resetNonce: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng: lon });
    if (resetNonce > 0) {
      map.setZoom(zoom);
    }
  }, [map, lat, lon, zoom, resetNonce]);

  return null;
}

function ActiveStationMarker({
  location,
  weather,
  tempUnit,
  infoOpen,
  onToggleInfo,
}: {
  location: WeatherLocation;
  weather: WeatherReport;
  tempUnit: TemperatureUnit;
  infoOpen: boolean;
  onToggleInfo: (open: boolean) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const displayTemp = formatTemperature(weather.temp, tempUnit);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: location.lat, lng: location.lon }}
        title={`${location.city}, ${location.country} — ${displayTemp}`}
        onClick={() => {
          soundFx.playFocus();
          onToggleInfo(!infoOpen);
        }}
      >
        <Pin
          background="#f59e0b"
          borderColor="#78350f"
          glyphColor="#09090b"
          scale={1.15}
        />
      </AdvancedMarker>

      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => onToggleInfo(false)}
        >
          <div className="p-1 text-zinc-900 font-sans space-y-1 min-w-[175px]">
            <div className="text-sm font-bold leading-tight">
              {location.city}, {location.country}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold tabular-nums text-amber-700">
                {displayTemp}
              </span>
              <span className="text-xs text-zinc-600">{weather.condition}</span>
            </div>
            <div className="text-[11px] font-mono text-zinc-600 pt-1 border-t border-zinc-200 flex items-center justify-between gap-2">
              <span>Wind {weather.windKmh} km/h</span>
              <span>RH {weather.humidity}%</span>
            </div>
            <div className="text-[10px] font-mono text-zinc-500">
              {formatCoord(location.lat, 'N', 'S')}, {formatCoord(location.lon, 'E', 'W')}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export const WeatherMapPanel: React.FC<WeatherMapPanelProps> = ({
  location,
  weather,
  tempUnit,
  language,
  onSelectLocation,
}) => {
  const [mapTypeId, setMapTypeId] = useState<MapLayerMode>('roadmap');
  const [infoOpen, setInfoOpen] = useState<boolean>(true);
  const [resetNonce, setResetNonce] = useState<number>(0);

  useEffect(() => {
    setInfoOpen(true);
  }, [location.id, location.lat, location.lon]);

  const handleMapClick = (event: MapMouseEvent) => {
    const latLng = event.detail.latLng;
    if (!latLng) return;
    soundFx.playSelect();

    const snapped = findNearestPreset(latLng.lat, latLng.lng);
    if (snapped) {
      onSelectLocation(snapped);
      return;
    }

    const latLabel = formatCoord(latLng.lat, 'N', 'S');
    const lonLabel = formatCoord(latLng.lng, 'E', 'W');
    onSelectLocation({
      id: `pin-${latLng.lat.toFixed(3)}-${latLng.lng.toFixed(3)}`,
      city: `${latLabel}, ${lonLabel}`,
      country: 'Map Pin',
      countryCode: 'GL',
      lat: Number(latLng.lat.toFixed(4)),
      lon: Number(latLng.lng.toFixed(4)),
      regionLabel: 'Selected Coordinates',
    });
  };

  const mapRegion =
    location.countryCode && /^[A-Za-z]{2}$/.test(location.countryCode) && location.countryCode !== 'GL'
      ? location.countryCode.toUpperCase()
      : undefined;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-amber-700 dark:text-amber-400" />
          <h3 className="text-sm font-mono uppercase tracking-wider text-amber-800 dark:text-amber-400 font-bold">
            Interactive Weather Map
          </h3>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 hidden sm:inline">
            · Click any station dot or anywhere on the map
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <div className="flex items-center rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-0.5">
            {(
              [
                { id: 'roadmap' as const, label: 'Map' },
                { id: 'hybrid' as const, label: 'Satellite' },
                { id: 'terrain' as const, label: 'Terrain' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundFx.playFocus();
                  setMapTypeId(opt.id);
                }}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors flex items-center gap-1 ${
                  mapTypeId === opt.id
                    ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {opt.id === 'hybrid' && <Layers className="w-3 h-3" />}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playSelect();
              setResetNonce((n) => n + 1);
              setInfoOpen(true);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-amber-500 text-zinc-800 dark:text-zinc-200 font-bold flex items-center gap-1"
            title="Recenter on active city"
          >
            <Navigation className="w-3 h-3" />
            <span className="hidden sm:inline">Recenter</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden border-2 border-zinc-300 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 shadow-lg">
        {!MAPS_API_KEY ? (
          <div className="h-[320px] w-full flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MapPin className="w-8 h-8 text-amber-700 dark:text-amber-400" />
            <div className="text-sm font-bold font-display text-zinc-900 dark:text-zinc-100">
              Google Maps API Key Not Available
            </div>
            <p className="text-xs font-mono text-zinc-600 dark:text-zinc-400 max-w-md">
              Enable Google Maps in your project settings to display the interactive station map for{' '}
              {location.city}, {location.country} ({formatCoord(location.lat, 'N', 'S')},{' '}
              {formatCoord(location.lon, 'E', 'W')}).
            </p>
          </div>
        ) : (
          <div className="h-[360px] sm:h-[420px] w-full relative">
            <APIProvider
              apiKey={MAPS_API_KEY}
              libraries={['marker']}
              language={language}
              region={mapRegion}
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={{ lat: location.lat, lng: location.lon }}
                defaultZoom={7}
                mapTypeId={mapTypeId}
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                fullscreenControl={true}
                onClick={handleMapClick}
                className="w-full h-full"
              >
                <MapCameraSync
                  lat={location.lat}
                  lon={location.lon}
                  zoom={7}
                  resetNonce={resetNonce}
                />

                {/* Quick-switch markers for other featured weather stations */}
                {PRESET_WEATHER_LOCATIONS.filter((p) => p.id !== location.id).map((preset) => (
                  <AdvancedMarker
                    key={preset.id}
                    position={{ lat: preset.lat, lng: preset.lon }}
                    title={`Switch weather to ${preset.city}, ${preset.country}`}
                    onClick={() => {
                      soundFx.playSelect();
                      onSelectLocation(preset);
                    }}
                  >
                    <div className="w-3.5 h-3.5 rounded-full bg-zinc-900/90 border-2 border-cyan-400 shadow-md hover:scale-125 transition-transform cursor-pointer" />
                  </AdvancedMarker>
                ))}

                {/* Active selected weather location pin + InfoWindow */}
                <ActiveStationMarker
                  location={location}
                  weather={weather}
                  tempUnit={tempUnit}
                  infoOpen={infoOpen}
                  onToggleInfo={setInfoOpen}
                />
              </GoogleMap>
            </APIProvider>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-600 dark:text-zinc-400 px-1">
        <span>
          Active Pin: {location.city}, {location.country} ({formatCoord(location.lat, 'N', 'S')},{' '}
          {formatCoord(location.lon, 'E', 'W')})
        </span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-amber-900" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-900 border-2 border-cyan-400" />
            Featured Stations
          </span>
        </span>
      </div>
    </section>
  );
};
