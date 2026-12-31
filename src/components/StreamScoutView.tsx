import React, { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Play,
  Radio,
  RefreshCw,
  Search,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DeviceProfile,
  StreamProbeResult,
  StreamScoutCategory,
  StreamScoutChannel,
} from '../types/news';
import { AppLanguage, getLanguageMeta, getTranslations } from '../services/i18n';
import { AIStudioClient } from '../services/aiStudioClient';
import { soundFx } from '../services/soundFx';
import { FeatureWelcomeScreen } from './FeatureWelcomeScreen';
import {
  STREAMSCOUT_WELCOME_KEY,
  STREAM_SCOUT_CATEGORIES,
  loadMediaSettings,
} from '../services/mediaSettings';

interface StreamScoutViewProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  profile: DeviceProfile;
}

const STREAM_CATEGORIES: StreamScoutCategory[] = STREAM_SCOUT_CATEGORIES;

export const StreamScoutView: React.FC<StreamScoutViewProps> = ({
  isOpen,
  onClose,
  language,
  profile,
}) => {
  const [channels, setChannels] = useState<StreamScoutChannel[]>([]);
  const [totalCatalogCount, setTotalCatalogCount] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<StreamScoutCategory>(
    () => loadMediaSettings().streamScoutDefaultCategory
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeChannel, setActiveChannel] = useState<StreamScoutChannel | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [useRelayProxy, setUseRelayProxy] = useState<boolean>(
    () => loadMediaSettings().streamScoutUseRelay
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(
    () => loadMediaSettings().streamScoutStartMuted
  );
  const [autoProbe, setAutoProbe] = useState<boolean>(
    () => loadMediaSettings().streamScoutAutoProbe
  );
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [needsPlayClick, setNeedsPlayClick] = useState<boolean>(false);
  const [probeResult, setProbeResult] = useState<StreamProbeResult | null>(null);
  const [isProbing, setIsProbing] = useState<boolean>(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STREAMSCOUT_WELCOME_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const dismissWelcome = useCallback(() => {
    try {
      localStorage.setItem(STREAMSCOUT_WELCOME_KEY, 'true');
    } catch {
      // Storage ignore
    }
    setShowWelcome(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.pause();
      }
      return;
    }
    const prefs = loadMediaSettings();
    setSelectedCategory(prefs.streamScoutDefaultCategory);
    setUseRelayProxy(prefs.streamScoutUseRelay);
    setIsMuted(prefs.streamScoutStartMuted);
    setAutoProbe(prefs.streamScoutAutoProbe);
    try {
      setShowWelcome(localStorage.getItem(STREAMSCOUT_WELCOME_KEY) !== 'true');
    } catch {
      // Storage ignore
    }
  }, [isOpen]);

  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);
  const isLegacy = profile === 'LEGACY_LITE';

  const loadChannels = useCallback(async (cat: StreamScoutCategory, q: string) => {
    setIsLoading(true);
    const result = await AIStudioClient.fetchStreamScoutChannels({
      category: cat,
      query: q,
      limit: 60,
    });
    setChannels(result.channels);
    setTotalCatalogCount(result.totalCatalogCount);
    setActiveChannel((prev) => {
      if (prev && result.channels.some((c) => c.id === prev.id)) return prev;
      return result.channels[0] || prev || null;
    });
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    loadChannels(selectedCategory, searchQuery);
  }, [isOpen, selectedCategory, loadChannels]);

  const handleRunProbe = useCallback(async (urlToProbe: string) => {
    if (!urlToProbe) return;
    setIsProbing(true);
    const probe = await AIStudioClient.probeStreamSignal(urlToProbe);
    setProbeResult(probe);
    setIsProbing(false);
  }, []);

  useEffect(() => {
    if (!isOpen || showWelcome || !autoProbe || !activeChannel?.streamUrl) return;
    void handleRunProbe(activeChannel.streamUrl);
  }, [isOpen, showWelcome, autoProbe, activeChannel?.streamUrl, handleRunProbe]);

  // Attach HLS.js or native HTML5 playback whenever activeChannel or relay mode changes
  useEffect(() => {
    if (!isOpen || showWelcome || !activeChannel) return;
    const video = videoRef.current;
    if (!video) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    setPlayerError(null);
    setIsBuffering(true);
    setNeedsPlayClick(false);
    setProbeResult(null);

    // Reset any previously attached native src cleanly without triggering spurious empty-src errors
    video.pause();
    if (video.getAttribute('src')) {
      video.removeAttribute('src');
    }

    const rawUrl = activeChannel.streamUrl;
    const playbackUrl = useRelayProxy
      ? `/api/streamscout/relay?url=${encodeURIComponent(rawUrl)}`
      : rawUrl;

    const isHlsSource = rawUrl.toLowerCase().includes('.m3u8');

    const startPlayback = () => {
      video.muted = isMuted;
      video.play().catch(() => {
        video.muted = true;
        setIsMuted(true);
        video.play().catch(() => {
          setNeedsPlayClick(true);
        });
      });
    };

    if (isHlsSource && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: !isLegacy,
        lowLatencyMode: false,
        backBufferLength: 30,
      });
      hlsRef.current = hls;

      hls.loadSource(playbackUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsBuffering(false);
        startPlayback();
      });

      hls.on(Hls.Events.FRAG_LOADED, () => {
        setIsBuffering(false);
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setIsBuffering(false);
          if (!useRelayProxy) {
            // Automatically retry once via StreamScout SSRF-safe HLS relay for CORS-restricted feeds
            setUseRelayProxy(true);
          } else {
            setPlayerError(
              `Stream unavailable (${data.details || 'network/codec error'}). Try probing or switching channels.`
            );
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl') || !isHlsSource) {
      video.src = playbackUrl;
      video.load();
      startPlayback();
    } else {
      setIsBuffering(false);
      setPlayerError('HLS playback is not supported in this browser.');
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [isOpen, showWelcome, activeChannel, useRelayProxy, isLegacy]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const handleTuneChannel = useCallback((channel: StreamScoutChannel) => {
    soundFx.playSelect();
    setUseRelayProxy(false);
    setActiveChannel(channel);
  }, []);

  const handleChannelStep = useCallback(
    (delta: number) => {
      if (channels.length === 0) return;
      soundFx.playFocus();
      const idx = activeChannel ? channels.findIndex((c) => c.id === activeChannel.id) : 0;
      const nextIdx = (idx + delta + channels.length) % channels.length;
      setUseRelayProxy(false);
      setActiveChannel(channels[nextIdx]);
    },
    [channels, activeChannel]
  );

  // Keyboard / TV Remote shortcuts inside StreamScout TV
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

      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playBack();
        onClose();
      } else if (showWelcome && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playSelect();
        dismissWelcome();
      } else if (showWelcome) {
        return;
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        e.stopPropagation();
        handleChannelStep(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        e.stopPropagation();
        handleChannelStep(-1);
      }
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [isOpen, showWelcome, dismissWelcome, handleChannelStep, onClose]);

  const handleTuneCustomStream = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (!trimmed) return;
    soundFx.playSelect();
    const customChannel: StreamScoutChannel = {
      id: `custom-${Date.now()}`,
      channelNumber: 999,
      name: 'Custom Scouted Stream',
      category: 'Verified',
      country: 'LIVE',
      language: language.toUpperCase(),
      quality: 'AUTO',
      streamUrl: trimmed,
      description: trimmed,
    };
    setUseRelayProxy(false);
    setActiveChannel(customChannel);
    handleRunProbe(trimmed);
  };

  if (!isOpen) return null;

  return (
    <div
      dir={langMeta.dir}
      role="dialog"
      aria-label={t.streamScoutTitle}
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden bg-white dark:bg-[#08080a] text-zinc-950 dark:text-zinc-100 ${
        isLegacy ? 'font-mono' : 'font-sans'
      }`}
    >
      {showWelcome && (
        <FeatureWelcomeScreen
          dir={langMeta.dir}
          title={t.streamScoutTitle}
          subtitle="Live Broadcast Tuner · Public HLS Streams"
          description="Discover and tune live public news, science, weather, documentary, and culture channels from around the world right inside NewsRule TV."
          badgeIcon={<Tv className="w-8 h-8 text-amber-700 dark:text-amber-400" />}
          accentClass="text-amber-700 dark:text-amber-400"
          ctaLabel="Start Watching StreamScout TV"
          shortcutHint="Press [Enter] to tune in · [Esc] to exit"
          highlights={[
            {
              icon: <Radio className="w-4 h-4 text-amber-700 dark:text-amber-400" />,
              title: 'Live Global Channels',
              description: 'Browse verified open streams by category or zap up and down with remote arrows.',
            },
            {
              icon: <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />,
              title: 'Signal Probe & Relay',
              description: 'Check live latency and stream health, with automatic HLS relay fallback when needed.',
            },
            {
              icon: <Search className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />,
              title: 'Custom Stream URLs',
              description: 'Paste any public .m3u8 broadcast link to probe and watch it on the big screen.',
            },
          ]}
          onStart={dismissWelcome}
          onClose={onClose}
        />
      )}
      {/* Top StreamScout Broadcast Bar */}
      <header className="px-6 lg:px-10 py-3.5 border-b border-zinc-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Tv className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold font-display text-zinc-950 dark:text-white tracking-tight">
              {t.streamScoutTitle}
            </h2>
            <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600">·</span>
            <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
              {totalCatalogCount || channels.length} {t.channelsTitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleChannelStep(-1)}
            className="p-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-800 dark:hover:border-zinc-600 dark:text-zinc-200 transition-colors"
            title="Previous Channel [▲]"
            aria-label="Previous Channel"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleChannelStep(1)}
            className="p-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-800 dark:hover:border-zinc-600 dark:text-zinc-200 transition-colors"
            title="Next Channel [▼]"
            aria-label="Next Channel"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 font-mono font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <X className="w-4 h-4" />
            <span>{t.close} [Esc]</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage: Live Broadcast Theater (Left) & Channel Scout Directory (Right) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left Theater Column */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col p-5 lg:p-8 overflow-y-auto border-b lg:border-b-0 lg:border-e border-zinc-200 dark:border-zinc-800/80">
          {/* Video Frame */}
          <div
            ref={playerContainerRef}
            className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-zinc-300 dark:border-zinc-800 shadow-lg"
          >
            <video
              ref={videoRef}
              controls
              autoPlay
              playsInline
              preload="auto"
              onCanPlay={() => setIsBuffering(false)}
              onPlaying={() => {
                setIsBuffering(false);
                setNeedsPlayClick(false);
                setPlayerError(null);
              }}
              onWaiting={() => setIsBuffering(true)}
              onError={() => {
                const video = videoRef.current;
                if (!isOpen || !video || (!video.currentSrc && !hlsRef.current)) return;
                setIsBuffering(false);
                if (!useRelayProxy) {
                  setUseRelayProxy(true);
                } else {
                  setPlayerError('Unable to decode stream. Try another channel or probe signal.');
                }
              }}
              className="w-full h-full object-contain bg-black"
            />

            {isBuffering && !playerError && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-xs font-mono text-amber-300">
                Tuning live stream...
              </div>
            )}

            {needsPlayClick && !isBuffering && !playerError && (
              <button
                type="button"
                onClick={() => {
                  const vid = videoRef.current;
                  if (vid) {
                    vid.play().catch(() => {});
                  }
                }}
                className="absolute inset-0 flex items-center justify-center bg-black/45 hover:bg-black/30 transition-colors"
                aria-label="Start Live Broadcast"
              >
                <span className="px-5 py-3 rounded-full bg-amber-400 text-zinc-950 font-mono font-bold text-xs flex items-center gap-2 shadow-xl">
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Broadcast</span>
                </span>
              </button>
            )}

            {playerError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 bg-black/85 text-center">
                <Radio className="w-8 h-8 text-amber-400" />
                <p className="text-sm text-zinc-200 max-w-md font-sans">{playerError}</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setUseRelayProxy((prev) => !prev)}
                    className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-mono font-bold text-xs transition-colors"
                  >
                    {useRelayProxy ? 'Try Direct Stream' : 'Retry via Safe Relay'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChannelStep(1)}
                    className="px-4 py-2 rounded-lg border border-white/25 text-white hover:bg-white/10 font-mono font-semibold text-xs transition-colors"
                  >
                    Next Channel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Active Channel Metadata & Broadcast Actions */}
          {activeChannel && (
            <div className="mt-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-600 dark:text-zinc-400">
                    <span className="font-bold text-amber-700 dark:text-amber-400">
                      CH {activeChannel.channelNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChannel.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChannel.country}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChannel.quality}</span>
                    <span aria-hidden="true">·</span>
                    <span>{useRelayProxy ? 'Relay Mode' : 'Direct HLS'}</span>
                  </div>
                  <h3 className="text-2xl font-bold font-display text-zinc-950 dark:text-white text-balance">
                    {activeChannel.name}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 font-sans max-w-2xl">
                    {activeChannel.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className="px-3 py-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUseRelayProxy((p) => !p)}
                    className="px-3 py-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{useRelayProxy ? 'Direct' : 'Relay'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRunProbe(activeChannel.streamUrl)}
                    disabled={isProbing}
                    className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-amber-400 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{isProbing ? '...' : t.probeSignalLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = playerContainerRef.current;
                      if (target && target.requestFullscreen) {
                        target.requestFullscreen().catch(() => {});
                      }
                    }}
                    className="p-2 rounded-lg border border-zinc-300 hover:border-zinc-500 text-zinc-800 dark:border-zinc-700 dark:text-zinc-200 transition-colors"
                    title="Fullscreen Player"
                    aria-label="Fullscreen Player"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Real Signal Probe Readout (Only displayed when user probes a stream) */}
              {probeResult && (
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
                  <span
                    className={`font-bold ${
                      probeResult.reachable
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {probeResult.reachable ? `HTTP ${probeResult.statusCode} Reachable` : 'Unreachable'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-zinc-700 dark:text-zinc-300">
                    {probeResult.latencyMs}ms
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-600 dark:text-zinc-400">{probeResult.contentType}</span>
                  {probeResult.isHls && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-700 dark:text-zinc-300">
                        HLS Variants: {probeResult.variantCount || 1}
                        {probeResult.resolutions.length > 0
                          ? ` (${probeResult.resolutions.join(', ')})`
                          : ''}
                      </span>
                    </>
                  )}
                  {probeResult.error && (
                    <span className="text-red-600 dark:text-red-400">{probeResult.error}</span>
                  )}
                </div>
              )}

              {/* Custom Stream Scout URL Bar */}
              <form
                onSubmit={handleTuneCustomStream}
                className="pt-4 border-t border-zinc-200 dark:border-zinc-800/80 flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder={t.customStreamPlaceholder}
                  className="flex-1 px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Tune & Probe</span>
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Right Channel Scout Directory Column */}
        <aside className="lg:col-span-5 xl:col-span-4 flex flex-col min-h-0 bg-zinc-50/70 dark:bg-zinc-950/60">
          {/* Search & Category Controls */}
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadChannels(selectedCategory, searchQuery);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search country, station, topic..."
                  className="w-full pl-8 pr-8 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      loadChannels(selectedCategory, '');
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-zinc-950 text-white dark:bg-zinc-800 dark:text-amber-400 text-xs font-mono font-bold"
              >
                Scout
              </button>
            </form>

            {/* Interactive Category Filter Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {STREAM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setSelectedCategory(cat);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950'
                      : 'bg-white hover:bg-zinc-200 text-zinc-700 border border-zinc-300 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Channel Guide */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {isLoading ? (
              <div className="p-8 text-center text-xs font-mono text-zinc-500 dark:text-zinc-400">
                Scouting public broadcast streams...
              </div>
            ) : channels.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-zinc-500 dark:text-zinc-400">
                No matching live channels found. Try clearing your filter.
              </div>
            ) : (
              channels.map((ch) => {
                const isSelected = activeChannel?.id === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleTuneChannel(ch)}
                    className={`w-full text-start p-3 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-amber-400 dark:bg-amber-400/15 dark:text-white'
                        : 'border-zinc-200 hover:border-zinc-400 bg-white dark:border-zinc-800/80 dark:hover:border-zinc-600 dark:bg-zinc-900/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div
                        className={`flex items-center gap-2 text-[11px] font-mono ${
                          isSelected
                            ? 'text-amber-300 dark:text-amber-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        <span className="font-bold tabular-nums">CH {ch.channelNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ch.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ch.country}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ch.quality}</span>
                      </div>
                      <div className="text-sm font-bold font-display truncate">
                        {ch.name}
                      </div>
                    </div>

                    {ch.website && (
                      <a
                        href={ch.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={`p-1 shrink-0 ${
                          isSelected
                            ? 'text-zinc-300 hover:text-white'
                            : 'text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`}
                        title="Station Website"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
