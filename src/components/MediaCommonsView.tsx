import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Check,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Library,
  Music,
  Pin,
  Play,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DeviceProfile,
  MediaCommonsItem,
  MediaCommonsType,
} from '../types/news';
import { AppLanguage, getLanguageMeta, getTranslations } from '../services/i18n';
import { AIStudioClient } from '../services/aiStudioClient';
import { speechAnchor } from '../services/speechAnchor';
import { soundFx } from '../services/soundFx';
import { FeatureWelcomeScreen } from './FeatureWelcomeScreen';
import {
  MEDIACOMMONS_WELCOME_KEY,
  MEDIA_COMMONS_FILTERS,
  MEDIA_COMMONS_TOPICS,
  loadMediaSettings,
} from '../services/mediaSettings';

interface MediaCommonsViewProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  profile: DeviceProfile;
  pinnedAmbientIds: string[];
  onPinToAmbient: (item: MediaCommonsItem) => void;
  activeThemeImageUrl?: string;
  onUseAsTheme?: (item: MediaCommonsItem) => void;
}

const TOPIC_PRESETS = MEDIA_COMMONS_TOPICS;
const MEDIA_FILTERS = MEDIA_COMMONS_FILTERS;

export const MediaCommonsView: React.FC<MediaCommonsViewProps> = ({
  isOpen,
  onClose,
  language,
  profile,
  pinnedAmbientIds,
  onPinToAmbient,
  activeThemeImageUrl,
  onUseAsTheme,
}) => {
  const [query, setQuery] = useState<string>(() => loadMediaSettings().mediaCommonsDefaultTopic);
  const [searchInput, setSearchInput] = useState<string>(() => loadMediaSettings().mediaCommonsDefaultTopic);
  const [mediaType, setMediaType] = useState<MediaCommonsType>(() => loadMediaSettings().mediaCommonsDefaultType);
  const [items, setItems] = useState<MediaCommonsItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<MediaCommonsItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSpeakingItem, setIsSpeakingItem] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [needsPlayClick, setNeedsPlayClick] = useState<boolean>(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MEDIACOMMONS_WELCOME_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const dismissWelcome = useCallback(() => {
    try {
      localStorage.setItem(MEDIACOMMONS_WELCOME_KEY, 'true');
    } catch {
      // Storage ignore
    }
    setShowWelcome(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      speechAnchor.stop();
      setIsSpeakingItem(false);
      return;
    }
    const prefs = loadMediaSettings();
    setQuery(prefs.mediaCommonsDefaultTopic);
    setSearchInput(prefs.mediaCommonsDefaultTopic);
    setMediaType(prefs.mediaCommonsDefaultType);
    try {
      setShowWelcome(localStorage.getItem(MEDIACOMMONS_WELCOME_KEY) !== 'true');
    } catch {
      // Storage ignore
    }
  }, [isOpen]);

  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const isLegacy = profile === 'LEGACY_LITE';

  const loadArchive = useCallback(async (q: string, type: MediaCommonsType) => {
    setIsLoading(true);
    const res = await AIStudioClient.fetchMediaCommons(q, type, 18);
    setItems(res.items);
    setSelectedItem(res.items[0] || null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadArchive(query, mediaType);
  }, [isOpen, query, mediaType, loadArchive]);

  // Reset & auto-trigger playback when switching to a MediaCommons video
  useEffect(() => {
    setVideoError(null);
    setNeedsPlayClick(false);
    if (!isOpen || showWelcome || !selectedItem || selectedItem.mediaType !== 'video') return;
    const vid = videoRef.current;
    if (!vid) return;

    vid.load();
    vid.play().catch(() => {
      vid.muted = true;
      vid.play().catch(() => {
        setNeedsPlayClick(true);
      });
    });
  }, [isOpen, showWelcome, selectedItem?.id, selectedItem?.mediaType]);

  // Sync local speaking indicator cleanly with speechAnchor
  useEffect(() => {
    const unsub = speechAnchor.subscribe((speaking) => {
      if (!speaking) {
        setIsSpeakingItem(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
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

      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        e.stopPropagation();
        speechAnchor.stop();
        setIsSpeakingItem(false);
        soundFx.playBack();
        onClose();
      } else if (showWelcome && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playSelect();
        dismissWelcome();
      } else if (showWelcome) {
        return;
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && items.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playFocus();
        const idx = selectedItem ? items.findIndex((i) => i.id === selectedItem.id) : -1;
        setSelectedItem(items[(idx + 1) % items.length]);
      } else if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && items.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playFocus();
        const idx = selectedItem ? items.findIndex((i) => i.id === selectedItem.id) : 0;
        setSelectedItem(items[(idx - 1 + items.length) % items.length]);
      }
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, showWelcome, dismissWelcome, items, selectedItem, onClose]);

  const handleNarrateItem = () => {
    if (!selectedItem) return;
    if (isSpeakingItem) {
      speechAnchor.stop();
      setIsSpeakingItem(false);
    } else {
      setIsSpeakingItem(true);
      speechAnchor.speakArticle(
        selectedItem.title,
        [selectedItem.description],
        `${selectedItem.description} ${t.authorLabel}: ${selectedItem.author}. ${t.licenseLabel}: ${selectedItem.license}.`,
        language
      );
    }
  };

  if (!isOpen) return null;

  const isPinned = selectedItem ? pinnedAmbientIds.includes(selectedItem.id) : false;

  return (
    <div
      dir={langMeta.dir}
      role="dialog"
      aria-label={t.mediaCommonsTitle}
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden bg-white dark:bg-[#08080a] text-zinc-950 dark:text-zinc-100 ${
        isLegacy ? 'font-mono' : 'font-sans'
      }`}
    >
      {showWelcome && (
        <FeatureWelcomeScreen
          dir={langMeta.dir}
          title={t.mediaCommonsTitle}
          subtitle="Open Archive · Public Domain & Creative Commons"
          description="Explore curated high-resolution photography, documentary video clips, and classical audio sourced directly from Wikimedia Commons."
          badgeIcon={<Library className="w-8 h-8 text-cyan-700 dark:text-cyan-400" />}
          accentClass="text-cyan-700 dark:text-cyan-400"
          ctaLabel="Explore MediaCommons"
          shortcutHint="Press [Enter] to start · [Esc] to exit"
          highlights={[
            {
              icon: <ImageIcon className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
              title: 'Images, Video & Audio',
              description: 'Filter open-license NASA imagery, world architecture, wildlife footage, and music.',
            },
            {
              icon: <Pin className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
              title: 'Pin to Ambient Mode',
              description: 'Save your favorite gallery pieces directly to your full-screen TV Ambient slideshow.',
            },
            {
              icon: <Volume2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
              title: 'Voice Narration Ready',
              description: 'Have titles, descriptions, and license credits read aloud with one press.',
            },
          ]}
          onStart={dismissWelcome}
          onClose={() => {
            speechAnchor.stop();
            setIsSpeakingItem(false);
            onClose();
          }}
        />
      )}

      {/* Header Bar */}
      <header className="px-6 lg:px-10 py-3.5 border-b border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Library className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold font-display text-zinc-950 dark:text-white tracking-tight">
              {t.mediaCommonsTitle}
            </h2>
            <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600">·</span>
            <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
              Wikimedia Commons · Public Domain & CC
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            speechAnchor.stop();
            setIsSpeakingItem(false);
            soundFx.playBack();
            onClose();
          }}
          className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 font-mono font-bold text-xs flex items-center gap-1.5 transition-colors"
        >
          <X className="w-4 h-4" />
          <span>{t.close} [Esc]</span>
        </button>
      </header>

      {/* Search & Filter Toolbar */}
      <div className="px-6 lg:px-10 py-3.5 border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-950/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            soundFx.playSelect();
            setQuery(searchInput.trim() || 'Baku Caspian');
          }}
          className="flex items-center gap-2 flex-1 max-w-xl"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search open photography, NASA space, wildlife video, audio..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-amber-400 text-xs font-mono font-bold transition-colors"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {MEDIA_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                soundFx.playFocus();
                setMediaType(f.id);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors ${
                mediaType === f.id
                  ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                  : 'bg-white hover:bg-zinc-200 text-zinc-700 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic Presets Strip */}
      <div className="px-6 lg:px-10 py-2 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center gap-2 overflow-x-auto shrink-0">
        {TOPIC_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              soundFx.playFocus();
              setSearchInput(preset);
              setQuery(preset);
            }}
            className={`px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap transition-colors ${
              query.toLowerCase() === preset.toLowerCase()
                ? 'text-amber-800 dark:text-amber-400 font-bold underline underline-offset-4'
                : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      {/* Main Split Stage: Media Theater (Left) & Archive Grid (Right) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Theater */}
        <section className="lg:col-span-7 xl:col-span-8 p-5 lg:p-8 overflow-y-auto border-b lg:border-b-0 lg:border-e border-zinc-200 dark:border-zinc-800/80">
          {selectedItem ? (
            <div className="space-y-5">
              {/* Media Player / Canvas */}
              <div className="relative w-full aspect-video bg-zinc-950 rounded-xl overflow-hidden border border-zinc-300 dark:border-zinc-800 flex items-center justify-center">
                {selectedItem.mediaType === 'video' ? (
                  selectedItem.url ? (
                    <>
                      <video
                        ref={videoRef}
                        key={selectedItem.id}
                        poster={selectedItem.thumbUrl || undefined}
                        controls
                        autoPlay
                        playsInline
                        preload="auto"
                        onPlaying={() => {
                          setNeedsPlayClick(false);
                          setVideoError(null);
                        }}
                        onError={() => {
                          if (!isOpen) return;
                          setVideoError(
                            'Browser could not decode this legacy archive format. Open the Archive link or select a WebM/MP4 clip.'
                          );
                        }}
                        className="w-full h-full object-contain bg-black"
                      >
                        {selectedItem.sources?.map((s) => (
                          <source key={s.url} src={s.url} type={s.type} />
                        ))}
                        <source src={selectedItem.url} />
                      </video>

                      {needsPlayClick && !videoError && (
                        <button
                          type="button"
                          onClick={() => {
                            const vid = videoRef.current;
                            if (vid) {
                              vid.play().catch(() => {});
                            }
                          }}
                          className="absolute inset-0 flex items-center justify-center bg-black/45 hover:bg-black/30 transition-colors"
                          aria-label="Play Video"
                        >
                          <span className="px-5 py-3 rounded-full bg-amber-400 text-zinc-950 font-mono font-bold text-xs flex items-center gap-2 shadow-xl">
                            <Play className="w-4 h-4 fill-current" />
                            <span>Play Video</span>
                          </span>
                        </button>
                      )}

                      {videoError && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 bg-black/85 text-center">
                          <Film className="w-8 h-8 text-amber-400" />
                          <p className="text-xs sm:text-sm text-zinc-200 max-w-md font-sans">
                            {videoError}
                          </p>
                          <a
                            href={selectedItem.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 rounded-lg bg-amber-400 text-zinc-950 font-mono font-bold text-xs flex items-center gap-1.5"
                          >
                            <span>Open in Wikimedia Archive</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </>
                  ) : null
                ) : selectedItem.mediaType === 'audio' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 gap-6 bg-zinc-950 text-white">
                    <Music className="w-12 h-12 text-amber-400" />
                    <div className="text-center space-y-1 max-w-md">
                      <div className="text-base font-bold font-display">{selectedItem.title}</div>
                      <div className="text-xs font-mono text-zinc-400">{selectedItem.author}</div>
                    </div>
                    {selectedItem.url && (
                      <audio key={selectedItem.id} controls className="w-full max-w-md">
                        {selectedItem.sources?.map((s) => (
                          <source key={s.url} src={s.url} type={s.type} />
                        ))}
                        <source src={selectedItem.url} />
                      </audio>
                    )}
                  </div>
                ) : (selectedItem.thumbUrl || selectedItem.url) ? (
                  <img
                    src={selectedItem.thumbUrl || selectedItem.url}
                    alt={selectedItem.title}
                    className="w-full h-full object-contain bg-black"
                    referrerPolicy="no-referrer"
                  />
                ) : null}
              </div>

              {/* Clean Editorial Metadata & Actions */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400">
                      <span className="font-bold uppercase text-amber-700 dark:text-amber-400">
                        {selectedItem.mediaType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedItem.license}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedItem.mime}</span>
                      {selectedItem.width && selectedItem.height && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {selectedItem.width}×{selectedItem.height}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-2xl font-bold font-display text-zinc-950 dark:text-white text-balance">
                      {selectedItem.title}
                    </h3>

                    <p className="text-sm text-zinc-600 dark:text-zinc-400 font-sans leading-relaxed">
                      {selectedItem.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedItem.mediaType === 'image' && (
                      <>
                        {onUseAsTheme && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              onUseAsTheme(selectedItem);
                            }}
                            className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-colors ${
                              activeThemeImageUrl &&
                              (activeThemeImageUrl === selectedItem.thumbUrl ||
                                activeThemeImageUrl === selectedItem.url)
                                ? 'bg-emerald-600 text-white'
                                : 'border border-zinc-300 hover:border-zinc-500 text-zinc-900 dark:border-zinc-700 dark:text-amber-400'
                            }`}
                          >
                            {activeThemeImageUrl &&
                            (activeThemeImageUrl === selectedItem.thumbUrl ||
                              activeThemeImageUrl === selectedItem.url) ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <ImageIcon className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {activeThemeImageUrl &&
                              (activeThemeImageUrl === selectedItem.thumbUrl ||
                                activeThemeImageUrl === selectedItem.url)
                                ? 'Active Theme'
                                : 'Use as Theme'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playSelect();
                            onPinToAmbient(selectedItem);
                          }}
                          className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-colors ${
                            isPinned
                              ? 'bg-emerald-600 text-white'
                              : 'bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950'
                          }`}
                        >
                          {isPinned ? <Check className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          <span>{isPinned ? t.pinnedToAmbientLabel : t.useInAmbientLabel}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={handleNarrateItem}
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      {isSpeakingItem ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      <span>{isSpeakingItem ? t.readingAloud : t.voiceBrief}</span>
                    </button>

                    <a
                      href={selectedItem.pageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <span>Archive</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono text-zinc-600 dark:text-zinc-400">
                  <span>
                    {t.authorLabel}: <strong className="text-zinc-900 dark:text-zinc-200">{selectedItem.author}</strong>
                  </span>
                  <span>
                    {t.licenseLabel}: <strong className="text-zinc-900 dark:text-zinc-200">{selectedItem.license}</strong>
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs font-mono text-zinc-500">
              {isLoading ? 'Loading MediaCommons archive...' : 'Select an archive item to inspect'}
            </div>
          )}
        </section>

        {/* Right Archive List */}
        <aside className="lg:col-span-5 xl:col-span-4 overflow-y-auto p-4 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2">
          {isLoading ? (
            <div className="p-8 text-center text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Querying Wikimedia Commons repository...
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-zinc-500 dark:text-zinc-400">
              No open-licensed media matched that query.
            </div>
          ) : (
            items.map((item) => {
              const isSelected = selectedItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundFx.playSelect();
                    setSelectedItem(item);
                  }}
                  className={`w-full text-start p-2.5 rounded-lg border transition-colors flex items-center gap-3 ${
                    isSelected
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/15 dark:text-white'
                      : 'border-zinc-200 hover:border-zinc-400 bg-white dark:border-zinc-800/80 dark:hover:border-zinc-600 dark:bg-zinc-900/50'
                  }`}
                >
                  <div className="w-16 h-12 rounded bg-zinc-900 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.mediaType === 'audio' || !(item.thumbUrl || item.url) ? (
                      <Music className="w-5 h-5 text-amber-400" />
                    ) : (
                      <img
                        src={item.thumbUrl || item.url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className={`flex items-center gap-1.5 text-[11px] font-mono ${
                        isSelected
                          ? 'text-amber-300 dark:text-amber-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {item.mediaType === 'video' ? (
                        <Film className="w-3 h-3 shrink-0" />
                      ) : item.mediaType === 'audio' ? (
                        <Music className="w-3 h-3 shrink-0" />
                      ) : (
                        <ImageIcon className="w-3 h-3 shrink-0" />
                      )}
                      <span className="uppercase">{item.mediaType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.license}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold font-display truncate">
                      {item.title}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </aside>
      </div>
    </div>
  );
};
