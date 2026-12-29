import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { DeviceProfile, HardwareMetrics } from '../types/news';
import { TOTAL_SUPPORTED_LANGUAGES } from '../services/i18n';
import { soundFx } from '../services/soundFx';

interface FirstBootScreenProps {
  isOpen: boolean;
  onComplete: () => void;
  activeProfile: DeviceProfile;
  hardwareSpecs: HardwareMetrics;
  soundFxEnabled: boolean;
}

export const FirstBootScreen: React.FC<FirstBootScreenProps> = ({
  isOpen,
  onComplete,
  activeProfile,
  hardwareSpecs,
  soundFxEnabled,
}) => {
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => !soundFxEnabled);
  const [isAudioActive, setIsAudioActive] = useState<boolean>(false);
  const completedRef = useRef<boolean>(false);
  const isLegacy = activeProfile === 'LEGACY_LITE';

  const triggerComplete = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    soundFx.stopStartupAmbience();
    onComplete();
  };

  useEffect(() => {
    if (!isOpen) return;
    completedRef.current = false;
    setIsFadingOut(false);
    setIsMuted(!soundFxEnabled);
  }, [isOpen, soundFxEnabled]);

  // Optional calm power-on audio bed while the first-boot sequence runs
  useEffect(() => {
    if (!isOpen || isMuted || !soundFxEnabled) {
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
      void tryStartAudio();
    };

    void tryStartAudio().then((ok) => {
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
  }, [isOpen, isMuted, soundFxEnabled]);

  // Timed boot progression and keyboard skip (Enter / Esc / Space, M to mute)
  useEffect(() => {
    if (!isOpen) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion-ui'));

    const holdMs = prefersReducedMotion ? 750 : isLegacy ? 1400 : 3200;
    const fadeMs = prefersReducedMotion || isLegacy ? 200 : 520;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Backspace' || e.key === ' ') {
        e.preventDefault();
        soundFx.playSelect();
        setIsFadingOut(true);
        setTimeout(triggerComplete, 180);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    const fadeTimer = setTimeout(() => {
      setIsFadingOut(true);
      soundFx.stopStartupAmbience();
    }, holdMs);

    const doneTimer = setTimeout(() => {
      triggerComplete();
    }, holdMs + fadeMs);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isLegacy, onComplete]);

  if (!isOpen) return null;

  return (
    <div
      role="status"
      aria-label="NewsRule TV First Boot"
      className={`fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-hidden bg-[#050507] text-zinc-100 select-none transition-opacity ${
        isLegacy ? 'duration-200 font-mono' : 'duration-500'
      } ${isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      {/* Subtle warm radial glow behind emblem */}
      {!isLegacy && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="w-[46rem] h-[46rem] rounded-full animate-first-boot-aura"
            style={{
              background:
                'radial-gradient(circle, rgba(245,158,11,0.18) 0%, rgba(245,158,11,0.06) 36%, rgba(5,5,7,0) 70%)',
            }}
          />
        </div>
      )}

      {/* Horizontal TV power-on aperture beam */}
      {!isLegacy && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center px-8"
        >
          <div className="w-full max-w-4xl h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-first-boot-beam" />
        </div>
      )}

      {/* Center Emblem & Wordmark Sequence */}
      <div className="relative z-10 flex flex-col items-center text-center px-6">
        <div className="relative flex items-center justify-center mb-8">
          {!isLegacy && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border border-amber-400/45 animate-first-boot-ring"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-28 h-28 sm:w-32 sm:h-32 rounded-3xl border border-amber-200/25 animate-first-boot-ring-delay"
              />
            </>
          )}

          <div
            className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border border-amber-400/50 bg-zinc-950 shadow-[0_0_60px_rgba(245,158,11,0.2)] ${
              isLegacy ? '' : 'animate-first-boot-logo'
            }`}
          >
            <img
              src="/newsrule-logo.jpg"
              alt="NewsRule TV Logo"
              className="w-full h-full object-cover"
            />
            {!isLegacy && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-first-boot-sheen"
              />
            )}
          </div>
        </div>

        {/* Masked display wordmark */}
        <div className="overflow-hidden">
          <h1
            className={`text-4xl sm:text-6xl font-bold font-display tracking-tight uppercase leading-none text-white ${
              isLegacy ? '' : 'animate-first-boot-wordmark'
            }`}
          >
            News<span className="text-amber-400">Rule</span> TV
          </h1>
        </div>

        <div className="overflow-hidden mt-3">
          <p
            className={`text-sm sm:text-base font-sans text-zinc-300 tracking-wide ${
              isLegacy ? '' : 'animate-first-boot-subtitle'
            }`}
          >
            Welcome · Starting first-time setup
          </p>
        </div>

        {/* Minimal sweep progress bar & real display summary */}
        <div
          className={`mt-10 w-64 sm:w-80 flex flex-col items-center gap-3 ${
            isLegacy ? '' : 'animate-first-boot-meta'
          }`}
        >
          <div className="w-full h-[2px] bg-zinc-800 overflow-hidden rounded-full">
            <div
              className={`h-full w-full bg-amber-400 ${
                isLegacy ? 'w-full' : 'animate-first-boot-progress'
              }`}
            />
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400 tabular-nums">
            <span>{isLegacy ? 'Lite Display' : 'Smart TV'}</span>
            <span aria-hidden="true">·</span>
            <span>{hardwareSpecs.screenRes}</span>
            <span aria-hidden="true">·</span>
            <span>{TOTAL_SUPPORTED_LANGUAGES} languages</span>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Action Strip */}
      <div className="fixed bottom-6 right-6 z-20 flex items-center gap-2.5">
        {soundFxEnabled && (
          <button
            type="button"
            onClick={async () => {
              if (!isMuted && !isAudioActive) {
                const ok = await soundFx.startStartupAmbience();
                setIsAudioActive(ok);
              } else {
                setIsMuted((prev) => !prev);
              }
            }}
            aria-label={isMuted ? 'Unmute boot audio' : 'Mute boot audio'}
            title="Toggle Boot Audio [M]"
            className={`px-3 py-2 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              !isMuted && isAudioActive
                ? 'border-amber-400/50 text-amber-300 bg-zinc-950/70'
                : 'border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-white bg-zinc-950/70'
            }`}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>[M]</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            soundFx.playSelect();
            setIsFadingOut(true);
            setTimeout(triggerComplete, 180);
          }}
          className="px-4 py-2 rounded-lg border border-zinc-700 hover:border-zinc-400 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-100 text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>Skip</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
