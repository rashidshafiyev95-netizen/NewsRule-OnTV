import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Library,
  RefreshCw,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { CustomThemeSettings, MediaCommonsItem } from '../types/news';
import {
  BUILTIN_THEME_PHOTOS,
  DEFAULT_CUSTOM_THEME,
  processUploadedThemePhoto,
} from '../services/customTheme';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';

interface CustomThemePanelProps {
  customTheme: CustomThemeSettings;
  onChangeCustomTheme: (next: CustomThemeSettings) => { ok: boolean; error?: string };
  onResetCustomTheme: () => void;
  onOpenMediaCommons?: () => void;
}

type SourceTab = 'builtin' | 'mediacommons' | 'upload';

const COMMONS_PRESETS = [
  'Mountain sunset',
  'City night skyline',
  'Earth from space NASA',
  'Ocean waves',
  'Forest mist',
  'Baku Caspian',
];

export const CustomThemePanel: React.FC<CustomThemePanelProps> = ({
  customTheme,
  onChangeCustomTheme,
  onResetCustomTheme,
  onOpenMediaCommons,
}) => {
  const [sourceTab, setSourceTab] = useState<SourceTab>(customTheme.source || 'builtin');
  const [searchInput, setSearchInput] = useState<string>('Mountain sunset');
  const [commonsItems, setCommonsItems] = useState<MediaCommonsItem[]>([]);
  const [isLoadingCommons, setIsLoadingCommons] = useState<boolean>(false);
  const [commonsLoadedOnce, setCommonsLoadedOnce] = useState<boolean>(false);
  const [uploadBusy, setUploadBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadCommonsPhotos = async (query: string) => {
    setIsLoadingCommons(true);
    setErrorMessage(null);
    try {
      const res = await AIStudioClient.fetchMediaCommons(query, 'image', 12);
      setCommonsItems(res.items.filter((it) => it.mediaType === 'image' && (it.thumbUrl || it.url)));
      setCommonsLoadedOnce(true);
    } catch {
      setErrorMessage('Could not load MediaCommons photos right now. Try again or pick a built-in photo.');
    } finally {
      setIsLoadingCommons(false);
    }
  };

  useEffect(() => {
    if (sourceTab === 'mediacommons' && !commonsLoadedOnce) {
      void loadCommonsPhotos(searchInput);
    }
  }, [sourceTab, commonsLoadedOnce, searchInput]);

  const applyUpdate = (patch: Partial<CustomThemeSettings>, notice?: string) => {
    setErrorMessage(null);
    const next: CustomThemeSettings = {
      ...customTheme,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const res = onChangeCustomTheme(next);
    if (!res.ok) {
      setErrorMessage(res.error || 'Could not save custom theme.');
      return;
    }
    if (notice) {
      setStatusMessage(notice);
    }
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    soundFx.playSelect();
    try {
      const { dataUrl, title } = await processUploadedThemePhoto(file);
      const res = onChangeCustomTheme({
        ...customTheme,
        enabled: true,
        imageUrl: dataUrl,
        title,
        source: 'upload',
        updatedAt: new Date().toISOString(),
      });
      if (!res.ok) {
        setErrorMessage(res.error || 'Could not save this photo.');
      } else {
        setStatusMessage(`Custom photo "${title}" applied privately on this device.`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not use selected photo.');
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const previewScrimColor =
    customTheme.baseTone === 'light'
      ? `rgba(255, 255, 255, ${customTheme.dimOpacity})`
      : `rgba(8, 8, 12, ${customTheme.dimOpacity})`;

  return (
    <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <ImageIcon className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span>Custom Photo Theme</span>
          </div>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
            Personalize your TV background with a MediaCommons photo or your own picture.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {customTheme.enabled && (
            <button
              type="button"
              onClick={() => {
                soundFx.playBack();
                onResetCustomTheme();
                setStatusMessage('Returned to standard theme.');
                setErrorMessage(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-[11px] font-mono font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Turn Off</span>
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={customTheme.enabled}
            aria-label="Enable custom photo theme"
            onClick={() => {
              soundFx.playToggleMode();
              applyUpdate(
                { enabled: !customTheme.enabled },
                !customTheme.enabled ? 'Custom photo theme enabled.' : 'Custom photo theme paused.'
              );
            }}
            className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 ${
              customTheme.enabled
                ? 'bg-zinc-950 dark:bg-amber-400 justify-end'
                : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white dark:bg-zinc-950 shadow" />
          </button>
        </div>
      </div>

      {/* Live Preview Banner */}
      <div className="relative h-28 sm:h-32 rounded-xl overflow-hidden border border-zinc-300 dark:border-zinc-700 flex items-end p-4">
        <img
          src={customTheme.imageUrl || DEFAULT_CUSTOM_THEME.imageUrl}
          alt={customTheme.title}
          className="absolute inset-0 w-full h-full object-cover scale-105"
          style={{
            filter: customTheme.blurPx > 0 ? `blur(${customTheme.blurPx}px)` : undefined,
          }}
        />
        <div
          className="absolute inset-0 transition-colors"
          style={{ backgroundColor: previewScrimColor }}
        />
        <div
          className={`relative z-10 w-full flex flex-wrap items-end justify-between gap-2 ${
            customTheme.baseTone === 'light' ? 'text-zinc-950' : 'text-white'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider opacity-75">
              {customTheme.enabled ? 'Live Theme Preview' : 'Preview (Currently Off)'} ·{' '}
              {customTheme.source === 'upload'
                ? 'Your Photo'
                : customTheme.source === 'mediacommons'
                ? 'MediaCommons'
                : 'Built-in'}
            </div>
            <div className="text-base font-bold font-display truncate">
              {customTheme.title}
            </div>
          </div>
          <div className="text-[11px] font-mono opacity-80 shrink-0 tabular-nums">
            Shade {Math.round(customTheme.dimOpacity * 100)}% · Blur {customTheme.blurPx}px
          </div>
        </div>
      </div>

      {/* Source Switcher Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono">
        {(
          [
            { id: 'builtin', label: 'Built-in Photos', icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'mediacommons', label: 'MediaCommons', icon: <Library className="w-3.5 h-3.5" /> },
            { id: 'upload', label: 'Your Photo', icon: <Upload className="w-3.5 h-3.5" /> },
          ] as const
        ).map((tab) => {
          const active = sourceTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundFx.playFocus();
                setSourceTab(tab.id);
              }}
              className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                active
                  ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/70'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Built-in Photos */}
      {sourceTab === 'builtin' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {BUILTIN_THEME_PHOTOS.map((photo) => {
            const active =
              customTheme.enabled &&
              customTheme.source === 'builtin' &&
              customTheme.imageUrl === photo.url;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  applyUpdate(
                    {
                      enabled: true,
                      imageUrl: photo.url,
                      title: photo.title,
                      source: 'builtin',
                    },
                    `Applied "${photo.title}" theme.`
                  );
                }}
                className={`group relative rounded-xl overflow-hidden border-2 text-start transition-colors ${
                  active
                    ? 'border-zinc-950 dark:border-amber-400'
                    : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                }`}
              >
                <div className="aspect-video w-full relative overflow-hidden bg-zinc-900">
                  <img
                    src={photo.url}
                    alt={photo.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  {active && (
                    <div className="absolute top-2 end-2 w-6 h-6 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                <div className="px-2.5 py-2 bg-white dark:bg-zinc-950">
                  <div className="text-[11px] font-bold font-display truncate text-zinc-950 dark:text-white">
                    {photo.title}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                    {photo.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 2: Live MediaCommons Photo Search */}
      {sourceTab === 'mediacommons' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              soundFx.playSelect();
              void loadCommonsPhotos(searchInput.trim() || 'Mountain sunset');
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search MediaCommons photos..."
                className="w-full ps-8 pe-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-950 dark:text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              disabled={isLoadingCommons}
              className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCommons ? 'animate-spin' : ''}`} />
              <span>Search</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono">
            {COMMONS_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  soundFx.playFocus();
                  setSearchInput(preset);
                  void loadCommonsPhotos(preset);
                }}
                className="text-zinc-600 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-400 underline-offset-2 hover:underline"
              >
                {preset}
              </button>
            ))}
            {onOpenMediaCommons && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onOpenMediaCommons();
                }}
                className="ms-auto text-amber-800 dark:text-amber-400 font-bold hover:underline"
              >
                Open Full Archive
              </button>
            )}
          </div>

          {isLoadingCommons ? (
            <div className="py-8 text-center text-xs font-mono text-zinc-500">
              Loading MediaCommons photos...
            </div>
          ) : commonsItems.length === 0 ? (
            <div className="py-6 text-center text-xs font-mono text-zinc-500">
              No photos matched that search. Try another topic above.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pe-1">
              {commonsItems.map((item) => {
                const chosenUrl = item.thumbUrl || item.url;
                const active = customTheme.enabled && customTheme.imageUrl === chosenUrl;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundFx.playSelect();
                      applyUpdate(
                        {
                          enabled: true,
                          imageUrl: chosenUrl,
                          title: item.title,
                          source: 'mediacommons',
                        },
                        `Applied MediaCommons photo "${item.title}".`
                      );
                    }}
                    className={`group relative rounded-xl overflow-hidden border-2 text-start transition-colors ${
                      active
                        ? 'border-zinc-950 dark:border-amber-400'
                        : 'border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                    }`}
                  >
                    <div className="aspect-video w-full relative overflow-hidden bg-zinc-900">
                      <img
                        src={chosenUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {active && (
                        <div className="absolute top-2 end-2 w-6 h-6 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                    <div className="px-2 py-1.5 bg-white dark:bg-zinc-950">
                      <div className="text-[11px] font-semibold truncate text-zinc-900 dark:text-zinc-100">
                        {item.title}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Upload Your Own Photo */}
      {sourceTab === 'upload' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer?.files?.[0];
            void handleFileSelected(dropped);
          }}
          className={`p-6 rounded-xl border-2 border-dashed text-center space-y-3 transition-colors ${
            isDragging
              ? 'border-amber-500 bg-amber-500/10'
              : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />
          <Upload className="w-7 h-7 mx-auto text-amber-700 dark:text-amber-400" />
          <div className="space-y-1">
            <div className="text-sm font-bold font-display text-zinc-950 dark:text-white">
              Use Your Own Photo
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto">
              Choose or drop any JPG, PNG, WebP, or GIF image (up to 15 MB). It is resized cleanly
              and kept privately on this device — never uploaded to a server.
            </p>
          </div>
          <button
            type="button"
            disabled={uploadBusy}
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadBusy ? 'Preparing Photo...' : 'Choose Photo from Device'}</span>
          </button>
        </div>
      )}

      {/* Readability Controls: Base Tone, Shade, Blur */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <div className="space-y-1.5">
          <span className="block text-[11px] font-mono font-bold text-zinc-600 dark:text-zinc-400">
            Text Tone Over Photo
          </span>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => {
                soundFx.playToggleMode();
                applyUpdate({ baseTone: 'dark' });
              }}
              className={`py-1.5 px-2 rounded-lg border font-bold ${
                customTheme.baseTone === 'dark'
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/20'
                  : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Dark Text BG
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.playToggleMode();
                applyUpdate({ baseTone: 'light' });
              }}
              className={`py-1.5 px-2 rounded-lg border font-bold ${
                customTheme.baseTone === 'light'
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/20'
                  : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              Light Text BG
            </button>
          </div>
        </div>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            <span className="font-bold">Overlay Shade</span>
            <span className="tabular-nums">{Math.round(customTheme.dimOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={20}
            max={85}
            step={5}
            value={Math.round(customTheme.dimOpacity * 100)}
            onChange={(e) => {
              const pct = parseInt(e.target.value, 10) || 60;
              applyUpdate({ dimOpacity: pct / 100 });
            }}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
            <span className="font-bold">Photo Blur</span>
            <span className="tabular-nums">{customTheme.blurPx}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={16}
            step={1}
            value={customTheme.blurPx}
            onChange={(e) => {
              const px = parseInt(e.target.value, 10) || 0;
              applyUpdate({ blurPx: px });
            }}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </label>
      </div>

      {statusMessage && !errorMessage && (
        <div className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 text-xs font-mono">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="px-3 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-red-900 dark:text-red-300 text-xs font-mono">
          {errorMessage}
        </div>
      )}
    </div>
  );
};
