import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  HelpCircle,
  Info,
  LifeBuoy,
  Lock,
  Monitor,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AppVersionInfo,
  DeviceProfile,
  HardwareMetrics,
  HostEnvironmentReport,
  HostOverrideMode,
  TimeZoneSetting,
} from '../types/news';
import {
  APP_RELEASES,
  CURRENT_APP_VERSION,
  CURRENT_BUILD_CHANNEL,
  CURRENT_BUILD_DATE,
  CURRENT_BUILD_ID,
  StorageEstimateInfo,
  checkForAppUpdate,
  clearLastUpdateCheck,
  detectHostEnvironment,
  getHostOverrideMode,
  getLastUpdateCheck,
  getStorageEstimateInfo,
  setHostOverrideMode,
} from '../services/deviceEnvironment';
import { detectHardwareSpecs } from '../services/hardwareDetector';
import { getResolvedTimeZoneName } from '../services/timeUtils';
import { AppLanguage, getLanguageMeta, getTranslations } from '../services/i18n';
import { soundFx } from '../services/soundFx';
import {
  MsxProbeResult,
  detectMsxRuntime,
  getMsxEndpointUrls,
  testMsxEndpoints,
} from '../services/msxSupport';

interface SupportUpdatesPanelProps {
  language: AppLanguage;
  hardwareSpecs: HardwareMetrics;
  activeProfile: DeviceProfile;
  timeZone: TimeZoneSetting;
  onCloseModal: () => void;
  onOpenDiagnostics: () => void;
  onOpenSecurity: () => void;
  onOpenTerms: () => void;
  onOpenPlayReview: () => void;
  onReplaySetup?: () => void;
  onClearOfflineCache?: () => number;
  onSwitchToSettingsTab?: (tab: 'browser' | 'media' | 'display') => void;
}

interface HelpFaqItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  actionLabel?: string;
  actionTab?: 'browser' | 'media' | 'display';
}

const REMOTE_SHORTCUTS: Array<{ key: string; label: string }> = [
  { key: 'K', label: 'Voice Mic' },
  { key: 'W', label: 'Weather Map' },
  { key: 'V', label: 'StreamScout TV' },
  { key: 'M', label: 'Media Commons' },
  { key: 'I', label: 'Web Browser' },
  { key: 'J', label: 'Kids Mode' },
  { key: 'G', label: 'Settings' },
  { key: 'L', label: 'Languages' },
  { key: 'C', label: 'Theme' },
  { key: 'A', label: 'Ambient Mode' },
  { key: 'B', label: 'Screensaver' },
  { key: 'X', label: 'Teletext' },
  { key: 'T', label: 'TV Profile' },
  { key: 'S', label: 'Terms' },
  { key: 'P', label: 'Read Aloud' },
];

const HELP_FAQ_ITEMS: HelpFaqItem[] = [
  {
    id: 'tv-setup',
    question: 'How do I optimize NewsRule TV for a Smart TV or HDMI box?',
    answer:
      'Use the Host Classification Mode above to switch between Auto Detect, Smart TV, and External Box. If an older TV feels sluggish, press [T] to switch to the Old TV (Lite) profile or reduce motion inside Display & Theme.',
    keywords: 'smart tv hdmi box remote slow lite profile performance setup',
    actionLabel: 'Open Display & Theme',
    actionTab: 'display',
  },
  {
    id: 'browser-reader',
    question: 'Why does a website open in Reader View or fail to load inside the Browser?',
    answer:
      'NewsRule TV fetches pages through a clean proxy for distraction-free TV reading and blocks unsafe embeds. Press [I] to open the browser, try switching Reader View or your default search engine, or use Reload if a site timed out.',
    keywords: 'browser internet website reader view timeout search engine duckduckgo wikipedia',
    actionLabel: 'Open Browser Settings',
    actionTab: 'browser',
  },
  {
    id: 'streamscout-relay',
    question: 'What should I do if a StreamScout TV channel buffers or fails to play?',
    answer:
      'Enable Auto-use Safe Relay Proxy in Media & Streams settings to bypass cross-origin stream blocks, or turn on Auto-Probe Signal on Switch to inspect stream availability before tuning.',
    keywords: 'streamscout live tv buffer cors relay stream error m3u8 hls video',
    actionLabel: 'Open Media & Streams',
    actionTab: 'media',
  },
  {
    id: 'mediacommons-pins',
    question: 'How do Media Commons themes and pinned ambient scenes work?',
    answer:
      'Open Media Commons [M] to search Wikimedia images, video, and audio. Any scene you pin automatically rotates during Ambient Mode [A], and you can manage defaults or clear pinned scenes in Media & Streams.',
    keywords: 'media commons ambient mode pin scenes background theme photo video audio',
    actionLabel: 'Open Media & Streams',
    actionTab: 'media',
  },
  {
    id: 'kids-pin',
    question: 'How do I lock StreamScout TV, Media Commons, or enable Kids Mode?',
    answer:
      'Open the Parental tab in Settings to set a 4-digit PIN, lock StreamScout TV or Media Commons, hide breaking news alerts, and configure Kids Mode [J] screen-time limits.',
    keywords: 'kids mode parental lock pin safe child timer',
  },
  {
    id: 'auto-season',
    question: 'How do Auto Season decorations and New Year fireworks work?',
    answer:
      'Auto Season detects your local date and time zone to show seasonal accents (including New Year celebrations Dec 28–Jan 3). You can pick a specific season, turn decor off, or replay the fireworks burst in Display & Theme.',
    keywords: 'season decor new year fireworks winter spring summer autumn sparkle',
    actionLabel: 'Open Display & Theme',
    actionTab: 'display',
  },
  {
    id: 'media-station-x',
    question: 'How do I add NewsRule TV to Media Station X (MSX) on my Smart TV?',
    answer:
      'Open Media Station X on your Smart TV, go to Settings → Start Parameter → Setup, and enter this app’s Start Parameter host shown in the Media Station X card above. MSX automatically loads /msx/start.json with CORS enabled so you can launch the full app or browse Live TV, Headlines, Media Commons, and Weather natively.',
    keywords: 'media station x msx start parameter smart tv samsung lg tizen webos android fire tv setup json cors',
  },
  {
    id: 'offline-cache',
    question: 'How do I fix stale headlines, cached data, or repeat the welcome wizard?',
    answer:
      'Use Clear Offline Cache below to refresh saved headlines and local cache without erasing your account. Use Replay First-Time Setup to revisit the boot animation and setup wizard, or Check for Updates above.',
    keywords: 'offline cache clear stale headlines reset wizard setup update version',
  },
];

export const SupportUpdatesPanel: React.FC<SupportUpdatesPanelProps> = ({
  language,
  hardwareSpecs,
  activeProfile,
  timeZone,
  onCloseModal,
  onOpenDiagnostics,
  onOpenSecurity,
  onOpenTerms,
  onOpenPlayReview,
  onReplaySetup,
  onClearOfflineCache,
  onSwitchToSettingsTab,
}) => {
  const t = getTranslations(language);
  const langMeta = getLanguageMeta(language);

  const [hostOverride, setHostOverride] = useState<HostOverrideMode>(() => getHostOverrideMode());
  const [hostReport, setHostReport] = useState<HostEnvironmentReport>(() =>
    detectHostEnvironment(hardwareSpecs)
  );
  const [isCheckingHost, setIsCheckingHost] = useState<boolean>(false);

  const [versionInfo, setVersionInfo] = useState<AppVersionInfo>(() => {
    const saved = getLastUpdateCheck();
    return {
      currentVersion: CURRENT_APP_VERSION,
      latestVersion: saved?.latestVersion ?? CURRENT_APP_VERSION,
      currentBuildId: CURRENT_BUILD_ID,
      buildId: saved?.buildId ?? CURRENT_BUILD_ID,
      buildDate: CURRENT_BUILD_DATE,
      buildChannel: CURRENT_BUILD_CHANNEL,
      updateAvailable: saved?.status === 'update-available',
      status: saved?.status,
      source: saved?.source,
      lastCheckedAt: saved?.checkedAt,
      releases: APP_RELEASES,
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    };
  });
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);

  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo>({
    supported: false,
    localKeysCount: 0,
  });
  const [copiedNotice, setCopiedNotice] = useState<'device' | 'support' | 'error' | null>(null);
  const [msxCopiedField, setMsxCopiedField] = useState<'host' | 'start' | 'menu' | 'error' | null>(null);
  const [msxTesting, setMsxTesting] = useState<boolean>(false);
  const [msxProbe, setMsxProbe] = useState<MsxProbeResult | null>(null);
  const [expandedRelease, setExpandedRelease] = useState<string>(CURRENT_APP_VERSION);
  const [faqQuery, setFaqQuery] = useState<string>('');
  const [expandedFaqId, setExpandedFaqId] = useState<string>('tv-setup');
  const [quickFixNotice, setQuickFixNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const msxRuntime = detectMsxRuntime();
  const msxUrls = getMsxEndpointUrls();

  const normalizedFaqQuery = faqQuery.trim().toLowerCase();
  const filteredFaqItems = normalizedFaqQuery
    ? HELP_FAQ_ITEMS.filter((item) =>
        `${item.question} ${item.answer} ${item.keywords}`.toLowerCase().includes(normalizedFaqQuery)
      )
    : HELP_FAQ_ITEMS;

  const isMountedRef = useRef<boolean>(true);
  const rerunTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (rerunTimerRef.current) clearTimeout(rerunTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    setHostReport(detectHostEnvironment(hardwareSpecs, hostOverride));
  }, [hardwareSpecs, hostOverride]);

  useEffect(() => {
    getStorageEstimateInfo().then((info) => {
      if (isMountedRef.current) setStorageInfo(info);
    });
  }, []);

  const handleRerunHostCheck = useCallback(() => {
    soundFx.playSelect();
    setIsCheckingHost(true);
    if (rerunTimerRef.current) clearTimeout(rerunTimerRef.current);
    rerunTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      const freshSpecs = detectHardwareSpecs();
      setHostReport(detectHostEnvironment(freshSpecs, hostOverride));
      getStorageEstimateInfo().then((info) => {
        if (isMountedRef.current) setStorageInfo(info);
      });
      setIsCheckingHost(false);
      rerunTimerRef.current = null;
    }, 320);
  }, [hostOverride]);

  const handleOverrideChange = (next: HostOverrideMode) => {
    soundFx.playFocus();
    setHostOverride(next);
    setHostOverrideMode(next);
    setHostReport(detectHostEnvironment(hardwareSpecs, next));
  };

  const runUpdateCheck = useCallback(async (playSound: boolean) => {
    if (playSound) soundFx.playSelect();
    setIsCheckingUpdate(true);
    if (playSound) setUpdateMessage(null);
    const result = await checkForAppUpdate();
    if (!isMountedRef.current) return;
    setVersionInfo(result);
    if (result.status === 'offline' || !result.online) {
      setUpdateMessage(result.errorDetail || 'Offline — could not reach update server. Using installed version info.');
    } else if (result.status === 'server-error') {
      setUpdateMessage(result.errorDetail || 'Update server returned an unexpected response. Try again shortly.');
    } else if (result.updateAvailable) {
      setUpdateMessage(
        result.updateReason ||
          `Update available: v${result.latestVersion} (installed: v${result.currentVersion}).`
      );
    } else {
      setUpdateMessage(`NewsRule TV is up to date on v${result.currentVersion} (${result.buildChannel}).`);
    }
    setIsCheckingUpdate(false);
  }, []);

  const handleCheckUpdates = useCallback(() => {
    void runUpdateCheck(true);
  }, [runUpdateCheck]);

  const handleReloadToUpdate = useCallback(() => {
    soundFx.playSelect();
    clearLastUpdateCheck();
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  useEffect(() => {
    void runUpdateCheck(false);
  }, [runUpdateCheck]);

  const isHdr =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(dynamic-range: high)').matches
      : false;
  const isP3 =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(color-gamut: p3)').matches
      : false;
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const hasSpeechTts = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const hasSpeechMic =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const buildReportText = (includeSupportHeader: boolean) => {
    const lines = [
      includeSupportHeader ? '=== NewsRule TV Support Diagnostics ===' : '=== NewsRule TV Device Info ===',
      `App Version: v${versionInfo.currentVersion} (${versionInfo.buildChannel}, built ${versionInfo.buildDate})`,
      `Host Check: ${hostReport.label}${hostReport.detectedModel ? ` — ${hostReport.detectedModel}` : ''} (${hostReport.confidence} confidence, mode: ${hostReport.manualOverride})`,
      `Active Profile: ${activeProfile} (Detected: ${hardwareSpecs.detectedProfile})`,
      `Platform: ${hardwareSpecs.platformLabel}`,
      `Screen: ${hardwareSpecs.screenRes} (Physical: ${hardwareSpecs.physicalRes}, DPR: ${hardwareSpecs.devicePixelRatio}x)`,
      `Display: ${isHdr ? 'HDR' : 'SDR'} / ${isP3 ? 'Wide P3' : 'sRGB'} @ ~${hardwareSpecs.fps} Hz`,
      `CPU / RAM: ${hardwareSpecs.cpuCores} cores / ~${hardwareSpecs.totalRamGb}${hardwareSpecs.ramIsCapped ? '+' : ''} GB (${hardwareSpecs.ramSource})`,
      `GPU: ${hardwareSpecs.gpuRenderer || 'Default renderer'}${hardwareSpecs.softwareGpu ? ' (Software)' : ''}`,
      `Input: ${maxTouch > 0 ? `Touch (${maxTouch} pts)` : 'Remote / Pointer'}`,
      `Voice: TTS ${hasSpeechTts ? 'Available' : 'Unavailable'} | Mic ${hasSpeechMic ? 'Available' : 'Unavailable'}`,
      `Network: ${isOnline ? 'Online' : 'Offline'}${hardwareSpecs.networkType ? ` (${hardwareSpecs.networkType})` : ''}`,
      `Storage: ${storageInfo.localKeysCount} local keys${
        storageInfo.supported && storageInfo.usageMb !== undefined && storageInfo.quotaMb !== undefined
          ? ` (${storageInfo.usageMb} MB / ${storageInfo.quotaMb} MB)`
          : ''
      }`,
      `Language / TZ: ${langMeta.englishName} (${language}) / ${getResolvedTimeZoneName(timeZone)}`,
    ];
    return lines.join('\n');
  };

  const handleCopy = async (kind: 'device' | 'support') => {
    soundFx.playSelect();
    const text = buildReportText(kind === 'support');
    let copied = false;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied && typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.setAttribute('data-nr-clipboard', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(ta);
      }
    }

    if (!isMountedRef.current) return;
    setCopiedNotice(copied ? kind : 'error');
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setCopiedNotice(null);
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleCopyMsxValue = async (field: 'host' | 'start' | 'menu', value: string) => {
    soundFx.playSelect();
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', 'true');
      ta.setAttribute('data-nr-clipboard', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      ta.style.pointerEvents = 'none';
      document.body.appendChild(ta);
      ta.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (!isMountedRef.current) return;
    setMsxCopiedField(copied ? field : 'error');
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) setMsxCopiedField(null);
      copyTimerRef.current = null;
    }, 2200);
  };

  const handleTestMsx = useCallback(async () => {
    soundFx.playSelect();
    setMsxTesting(true);
    const result = await testMsxEndpoints();
    if (!isMountedRef.current) return;
    setMsxProbe(result);
    setMsxTesting(false);
  }, []);

  const renderHostIcon = () => {
    if (hostReport.kind === 'EXTERNAL_SMART_BOX') {
      return <Box className="w-6 h-6 text-cyan-700 dark:text-cyan-400 shrink-0" />;
    }
    if (hostReport.kind === 'SMART_TV') {
      return <Tv className="w-6 h-6 text-amber-700 dark:text-amber-400 shrink-0" />;
    }
    if (hostReport.kind === 'MOBILE_TABLET') {
      return <Smartphone className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />;
    }
    return <Monitor className="w-6 h-6 text-zinc-700 dark:text-zinc-300 shrink-0" />;
  };

  const deviceRows: Array<{ label: string; value: string }> = [
    { label: 'Current Update', value: `v${versionInfo.currentVersion} (${versionInfo.buildChannel})` },
    { label: 'Host Device', value: hostReport.label },
    { label: 'Platform / OS', value: hardwareSpecs.platformLabel },
    { label: 'Display Profile', value: activeProfile === 'LEGACY_LITE' ? 'Old TV (Lite)' : 'Smart TV (4K)' },
    { label: 'Screen Resolution', value: `${hardwareSpecs.screenRes} (Phys ${hardwareSpecs.physicalRes})` },
    { label: 'Pixel Ratio / Rate', value: `${hardwareSpecs.devicePixelRatio}x DPR · ${hardwareSpecs.fps} Hz` },
    { label: 'Color & Dynamic Range', value: `${isHdr ? 'HDR' : 'SDR'} · ${isP3 ? 'Wide P3' : 'sRGB'}` },
    {
      label: 'CPU / Memory',
      value: `${hardwareSpecs.cpuCores} cores · ~${hardwareSpecs.totalRamGb}${hardwareSpecs.ramIsCapped ? '+' : ''} GB`,
    },
    {
      label: 'GPU Renderer',
      value: hardwareSpecs.gpuRenderer
        ? hardwareSpecs.gpuRenderer.slice(0, 42)
        : hardwareSpecs.softwareGpu
        ? 'Software Rasterizer'
        : 'Hardware WebGL',
    },
    { label: 'Input Type', value: maxTouch > 0 ? `Touch (${maxTouch} points)` : 'Remote / Pointer (0 touch)' },
    { label: 'Network Status', value: `${isOnline ? 'Online' : 'Offline'}${hardwareSpecs.networkType ? ` · ${hardwareSpecs.networkType}` : ''}` },
    { label: 'Voice / Mic Support', value: `TTS ${hasSpeechTts ? 'Yes' : 'No'} · Mic ${hasSpeechMic ? 'Yes' : 'No'}` },
    {
      label: 'Storage',
      value:
        storageInfo.supported && storageInfo.usageMb !== undefined && storageInfo.quotaMb !== undefined
          ? `${storageInfo.usageMb} MB / ${storageInfo.quotaMb} MB (${storageInfo.localKeysCount} keys)`
          : `${storageInfo.localKeysCount} local keys saved`,
    },
    { label: 'Time Zone & Locale', value: `${getResolvedTimeZoneName(timeZone)} · ${langMeta.nativeLabel}` },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Smart TV vs External Smart Box Checker */}
      <div className="p-4 sm:p-5 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/70 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800">
              {renderHostIcon()}
            </div>
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Smart TV / External Smart Box Checker
              </div>
              <div className="text-lg font-bold font-display text-zinc-950 dark:text-white leading-tight mt-0.5">
                {hostReport.label}
              </div>
              {hostReport.detectedModel && (
                <div className="text-xs font-mono text-amber-800 dark:text-amber-400 mt-0.5">
                  Model Match: {hostReport.detectedModel}
                </div>
              )}
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-md">
                {hostReport.summary}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRerunHostCheck}
            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCheckingHost ? 'animate-spin' : ''}`} />
            <span>Re-run Check</span>
          </button>
        </div>

        {/* Override Mode Buttons */}
        <div className="space-y-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            <span className="uppercase tracking-wider font-bold">Host Classification Mode</span>
            <span>Confidence: {hostReport.confidence.toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            {(
              [
                { id: 'AUTO' as HostOverrideMode, label: 'Auto Detect' },
                { id: 'SMART_TV' as HostOverrideMode, label: 'Smart TV' },
                { id: 'EXTERNAL_SMART_BOX' as HostOverrideMode, label: 'External Box' },
              ]
            ).map((opt) => {
              const active = hostOverride === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleOverrideChange(opt.id)}
                  className={`py-2 px-2 rounded-lg border font-bold transition-colors ${
                    active
                      ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-amber-400 dark:text-zinc-950 dark:border-amber-400'
                      : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-800 hover:border-zinc-500'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Signals Breakdown */}
        <div className="space-y-1.5 pt-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Detection Signals
          </div>
          <ul className="space-y-1 text-xs font-mono text-zinc-700 dark:text-zinc-300">
            {hostReport.signals.map((sig, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <span className="break-words">{sig}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 1B. Media Station X (MSX) Smart TV Integration */}
      <div className="p-4 sm:p-5 rounded-xl border-2 border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/70 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800">
              <Radio className="w-6 h-6 text-cyan-700 dark:text-cyan-400 shrink-0" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <span>Media Station X (MSX)</span>
                <span
                  className={`font-bold ${
                    msxRuntime.isMsxEnvironment
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-800 dark:text-amber-400'
                  }`}
                >
                  · {msxRuntime.isMsxEnvironment ? 'Running in MSX' : 'Ready for Smart TVs'}
                </span>
              </div>
              <div className="text-lg font-bold font-display text-zinc-950 dark:text-white leading-tight mt-0.5">
                Launch NewsRule TV in Media Station X
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-xl">
                Connect Samsung Tizen, LG webOS, Android TV, Fire TV, Vidaa, or Apple TV via Media
                Station X. Includes CORS-enabled native JSON feeds for Headlines, StreamScout Live
                TV, Media Commons, and Weather plus deep-link launchers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestMsx}
              disabled={msxTesting}
              className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${msxTesting ? 'animate-spin' : ''}`} />
              <span>{msxTesting ? 'Testing...' : 'Test MSX Feeds'}</span>
            </button>
            <a
              href={msxUrls.simulatorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
            >
              <span>Open in MSX Web</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {msxProbe && (
          <div
            className={`px-3.5 py-2 rounded-lg border text-xs font-mono flex items-center gap-2 ${
              msxProbe.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-900 dark:text-red-300'
            }`}
          >
            {msxProbe.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="break-words">{msxProbe.message}</span>
          </div>
        )}

        <div className="space-y-2">
          {(
            [
              {
                id: 'host' as const,
                label: 'Start Parameter (Host)',
                value: msxUrls.startParameterHost,
              },
              {
                id: 'start' as const,
                label: 'start.json URL',
                value: msxUrls.startJsonUrl,
              },
              {
                id: 'menu' as const,
                label: 'menu.json URL',
                value: msxUrls.menuJsonUrl,
              },
            ]
          ).map((row) => (
            <div
              key={row.id}
              className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {row.label}
                </div>
                <div className="text-zinc-950 dark:text-zinc-100 font-semibold truncate">
                  {row.value}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyMsxValue(row.id, row.value)}
                className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
              >
                {msxCopiedField === row.id ? (
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>
                  {msxCopiedField === row.id
                    ? 'Copied'
                    : msxCopiedField === 'error'
                    ? 'Blocked'
                    : 'Copy'}
                </span>
              </button>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-zinc-600 dark:text-zinc-400">
            <strong className="text-zinc-900 dark:text-zinc-100">TV Setup:</strong> Open MSX →
            Settings → Start Parameter → Setup → enter the host above and confirm.
          </div>
          <a
            href={msxUrls.startJsonUrl}
            download="start.json"
            className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-[11px] font-mono font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download start.json</span>
          </a>
        </div>
      </div>

      {/* 2. Current Update & Release History */}
      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              <Download className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Current Update & Software Updates</span>
            </div>
            <div className="text-sm font-bold font-display text-zinc-950 dark:text-white mt-1 tabular-nums">
              NewsRule TV v{versionInfo.currentVersion}{' '}
              <span className="text-xs font-mono font-normal text-zinc-500 dark:text-zinc-400">
                · {versionInfo.buildChannel} · Released {versionInfo.buildDate}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Build: {CURRENT_BUILD_ID}</span>
              {versionInfo.lastCheckedAt && (
                <span>
                  · Last checked: {new Date(versionInfo.lastCheckedAt).toLocaleTimeString()}
                </span>
              )}
              {versionInfo.source && (
                <span>
                  · Source:{' '}
                  {versionInfo.source === 'server-api'
                    ? 'Live Server'
                    : versionInfo.source === 'static-manifest'
                    ? 'Version Manifest'
                    : 'Local'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {versionInfo.updateAvailable && (
              <button
                type="button"
                onClick={handleReloadToUpdate}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-mono font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Reload App to Update</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCheckUpdates}
              disabled={isCheckingUpdate}
              className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-amber-400 border border-zinc-900 dark:border-zinc-700 text-xs font-mono font-bold flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
              <span>{isCheckingUpdate ? 'Checking...' : 'Check for Updates'}</span>
            </button>
          </div>
        </div>

        {updateMessage && (
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-xs font-mono flex flex-wrap items-center justify-between gap-2 ${
              versionInfo.status === 'offline' || !versionInfo.online
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-300'
                : versionInfo.status === 'server-error'
                ? 'border-red-500/40 bg-red-500/10 text-red-900 dark:text-red-300'
                : versionInfo.updateAvailable
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-900 dark:text-cyan-300'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {versionInfo.status === 'offline' || !versionInfo.online ? (
                <WifiOff className="w-4 h-4 shrink-0" />
              ) : versionInfo.status === 'server-error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : versionInfo.updateAvailable ? (
                <Download className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span className="break-words">{updateMessage}</span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider shrink-0">
              {versionInfo.status === 'offline' || !versionInfo.online
                ? 'Offline'
                : versionInfo.status === 'server-error'
                ? 'Server Error'
                : versionInfo.updateAvailable
                ? 'Update Ready'
                : 'Up to Date'}
            </span>
          </div>
        )}

        {/* Release Notes History */}
        <div className="space-y-2">
          {versionInfo.releases.map((rel) => {
            const isCurrent = rel.version === versionInfo.currentVersion;
            const expanded = expandedRelease === rel.version;
            return (
              <div
                key={rel.version}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playFocus();
                    setExpandedRelease(expanded ? '' : rel.version);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-start text-xs font-mono hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-zinc-950 dark:text-white tabular-nums">
                      v{rel.version}
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-400 truncate">
                      {rel.title}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-400 shrink-0">
                        · Current
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                    {rel.date}
                  </span>
                </button>
                {expanded && (
                  <ul className="px-4 pb-3 pt-1 border-t border-zinc-200 dark:border-zinc-800/80 space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                    {rel.highlights.map((h, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-amber-700 dark:text-amber-400 font-bold shrink-0">•</span>
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Device Info */}
      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <Info className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span>Device Info</span>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('device')}
            className="px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
          >
            {copiedNotice === 'device' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedNotice === 'device'
                ? 'Copied Info'
                : copiedNotice === 'error'
                ? 'Copy Blocked'
                : 'Copy Device Info'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {deviceRows.map((row) => (
            <div
              key={row.label}
              className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-3 text-xs font-mono"
            >
              <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{row.label}</span>
              <span className="text-zinc-950 dark:text-zinc-100 font-semibold text-end truncate">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 4. NewsRule Support & Help */}
      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            <LifeBuoy className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span>NewsRule Support & Help</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
            {REMOTE_SHORTCUTS.length} remote shortcuts · {HELP_FAQ_ITEMS.length} help topics
          </span>
        </div>

        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
          <div className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            Find answers for Smart TV setup, the built-in browser, StreamScout TV, Media Commons,
            and Kids Mode. Copy your diagnostics report or run a quick fix below.
          </div>

          {quickFixNotice && (
            <div className="px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 text-xs font-mono">
              {quickFixNotice}
            </div>
          )}

          {/* Full Remote & Keyboard Shortcuts */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
              Remote & Keyboard Shortcuts
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
              {REMOTE_SHORTCUTS.map((sc) => (
                <div
                  key={sc.key}
                  className="px-2.5 py-1.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 truncate"
                >
                  <strong className="text-zinc-950 dark:text-amber-400">[{sc.key}]</strong>{' '}
                  {sc.label}
                </div>
              ))}
            </div>
          </div>

          {/* Searchable Help & Troubleshooting FAQ */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
                Help & Troubleshooting FAQ
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={faqQuery}
                  onChange={(e) => setFaqQuery(e.target.value)}
                  placeholder="Search help topics..."
                  className="w-full ps-8 pe-7 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-amber-500"
                />
                {faqQuery && (
                  <button
                    type="button"
                    aria-label="Clear help search"
                    onClick={() => setFaqQuery('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {filteredFaqItems.length === 0 ? (
              <div className="px-3 py-4 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-xs font-mono text-zinc-500 dark:text-zinc-400">
                No matching help topics for &ldquo;{faqQuery.trim()}&rdquo;.
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredFaqItems.map((item) => {
                  const isExpanded = expandedFaqId === item.id || Boolean(normalizedFaqQuery);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.playFocus();
                          setExpandedFaqId(expandedFaqId === item.id ? '' : item.id);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-start text-xs font-semibold text-zinc-950 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
                      >
                        <span>{item.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isExpanded && (
                        <div className="px-3.5 pb-3 pt-1.5 border-t border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed space-y-2">
                          <p>{item.answer}</p>
                          {item.actionTab && item.actionLabel && onSwitchToSettingsTab && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFx.playSelect();
                                onSwitchToSettingsTab(item.actionTab!);
                              }}
                              className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-[11px] font-mono font-bold text-amber-800 dark:text-amber-400"
                            >
                              {item.actionLabel}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Fixes & Support Actions */}
          <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-zinc-500 dark:text-zinc-400">
              Quick Fixes & Tools
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('support')}
                className="px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5"
              >
                {copiedNotice === 'support' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <HelpCircle className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedNotice === 'support'
                    ? 'Diagnostics Copied'
                    : copiedNotice === 'error'
                    ? 'Copy Blocked'
                    : 'Copy Support Report'}
                </span>
              </button>

              {onReplaySetup && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playSelect();
                    onCloseModal();
                    onReplaySetup();
                  }}
                  className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>Replay First-Time Setup</span>
                </button>
              )}

              {onClearOfflineCache && (
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playBack();
                    const removed = onClearOfflineCache();
                    setQuickFixNotice(
                      removed > 0
                        ? `Cleared ${removed} cached offline ${removed === 1 ? 'entry' : 'entries'}.`
                        : 'Offline cache is already clean.'
                    );
                    getStorageEstimateInfo().then((info) => {
                      if (isMountedRef.current) setStorageInfo(info);
                    });
                  }}
                  className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-700 dark:text-red-400" />
                  <span>Clear Offline Cache</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onCloseModal();
                  onOpenDiagnostics();
                }}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400" />
                <span>Hardware Specs</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onCloseModal();
                  onOpenSecurity();
                }}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Security</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onCloseModal();
                  onOpenTerms();
                }}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                <span>{t.termsTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFx.playSelect();
                  onCloseModal();
                  onOpenPlayReview();
                }}
                className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-xs font-mono font-semibold flex items-center gap-1.5"
              >
                <Star className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                <span>{t.rateApp}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
