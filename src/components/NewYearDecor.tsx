import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flower2,
  Leaf,
  PartyPopper,
  Snowflake,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { TimeZoneSetting } from '../types/news';
import {
  SeasonId,
  getCalendarPartsInZone,
} from '../services/seasonalDecor';

interface CountdownState {
  arrived: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeCountdownTo2027(now: Date, timeZone: TimeZoneSetting): CountdownState {
  const { year, month, day, hour, minute, second } = getCalendarPartsInZone(now, timeZone);
  if (year >= 2027) {
    return { arrived: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const currentUtcProxy = Date.UTC(year, month - 1, day, hour, minute, second);
  const targetUtcProxy = Date.UTC(2027, 0, 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((targetUtcProxy - currentUtcProxy) / 1000));

  if (diffSec === 0) {
    return { arrived: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { arrived: false, days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

const GARLAND_PALETTES: Record<SeasonId, { wire: string; bulbs: string[] }> = {
  'new-year': {
    wire: 'from-amber-500/20 via-amber-300/70 to-amber-500/20',
    bulbs: [
      'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.95)]',
      'bg-yellow-100 shadow-[0_0_7px_rgba(254,249,195,0.9)]',
      'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.9)]',
      'bg-cyan-200 shadow-[0_0_7px_rgba(165,243,252,0.85)]',
    ],
  },
  winter: {
    wire: 'from-sky-400/20 via-slate-200/70 to-sky-400/20',
    bulbs: [
      'bg-sky-200 shadow-[0_0_7px_rgba(186,230,253,0.9)]',
      'bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]',
      'bg-cyan-300 shadow-[0_0_7px_rgba(103,232,249,0.85)]',
    ],
  },
  spring: {
    wire: 'from-emerald-400/20 via-rose-300/60 to-emerald-400/20',
    bulbs: [
      'bg-rose-300 shadow-[0_0_7px_rgba(253,164,175,0.9)]',
      'bg-emerald-300 shadow-[0_0_7px_rgba(110,231,183,0.85)]',
      'bg-pink-200 shadow-[0_0_6px_rgba(251,207,232,0.9)]',
    ],
  },
  summer: {
    wire: 'from-amber-400/25 via-sky-300/60 to-amber-400/25',
    bulbs: [
      'bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]',
      'bg-sky-300 shadow-[0_0_7px_rgba(125,211,252,0.85)]',
      'bg-yellow-200 shadow-[0_0_7px_rgba(254,240,138,0.9)]',
    ],
  },
  autumn: {
    wire: 'from-orange-500/20 via-amber-400/65 to-orange-500/20',
    bulbs: [
      'bg-orange-400 shadow-[0_0_7px_rgba(251,146,60,0.9)]',
      'bg-amber-400 shadow-[0_0_7px_rgba(251,191,36,0.9)]',
      'bg-red-400 shadow-[0_0_7px_rgba(248,113,113,0.8)]',
    ],
  },
};

export const SeasonalGarland: React.FC<{ season: SeasonId }> = ({ season }) => {
  const palette = GARLAND_PALETTES[season];
  const bulbs = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => ({
        key: idx,
        colorClass: palette.bulbs[idx % palette.bulbs.length],
        delay: `${(idx % 6) * 0.4}s`,
        drop: idx % 2 === 0 ? 'translate-y-[3px]' : 'translate-y-[1px]',
      })),
    [palette.bulbs]
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 right-0 -bottom-[5px] h-2.5 flex items-center justify-around px-2 overflow-hidden"
    >
      <div className={`absolute left-0 right-0 top-[2px] h-px bg-gradient-to-r ${palette.wire}`} />
      {bulbs.map((b) => (
        <span
          key={b.key}
          className={`w-1.5 h-1.5 rounded-full animate-ny-twinkle ${b.colorClass} ${b.drop}`}
          style={{ animationDelay: b.delay }}
        />
      ))}
    </div>
  );
};

export const NewYearGarland: React.FC = () => <SeasonalGarland season="new-year" />;

interface SeasonalBannerProps {
  season: SeasonId;
  isAuto: boolean;
  timeZone: TimeZoneSetting;
  onCelebrate: () => void;
  onDismiss: () => void;
}

const BANNER_STYLES: Record<
  SeasonId,
  { container: string; accentText: string; button: string }
> = {
  'new-year': {
    container:
      'border-amber-400/40 dark:border-amber-500/30 bg-gradient-to-r from-amber-50 via-yellow-50/90 to-amber-50 dark:from-[#120f08] dark:via-[#1b1509] dark:to-[#120f08]',
    accentText: 'text-amber-700 dark:text-amber-400',
    button:
      'bg-amber-600 hover:bg-amber-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950',
  },
  winter: {
    container:
      'border-sky-300/60 dark:border-sky-500/30 bg-gradient-to-r from-slate-50 via-sky-50/80 to-slate-50 dark:from-[#0b1118] dark:via-[#101822] dark:to-[#0b1118]',
    accentText: 'text-sky-700 dark:text-sky-300',
    button:
      'bg-sky-700 hover:bg-sky-800 dark:bg-sky-300 dark:hover:bg-sky-200 text-white dark:text-zinc-950',
  },
  spring: {
    container:
      'border-emerald-300/60 dark:border-emerald-500/30 bg-gradient-to-r from-emerald-50/90 via-rose-50/60 to-emerald-50/90 dark:from-[#091310] dark:via-[#141012] dark:to-[#091310]',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    button:
      'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-300 dark:hover:bg-emerald-200 text-white dark:text-zinc-950',
  },
  summer: {
    container:
      'border-amber-300/70 dark:border-amber-500/30 bg-gradient-to-r from-amber-50/90 via-sky-50/70 to-amber-50/90 dark:from-[#141108] dark:via-[#0b1318] dark:to-[#141108]',
    accentText: 'text-amber-700 dark:text-amber-300',
    button:
      'bg-amber-600 hover:bg-amber-700 dark:bg-amber-300 dark:hover:bg-amber-200 text-white dark:text-zinc-950',
  },
  autumn: {
    container:
      'border-orange-300/70 dark:border-orange-500/30 bg-gradient-to-r from-orange-50/90 via-amber-50/80 to-orange-50/90 dark:from-[#160d07] dark:via-[#1c1209] dark:to-[#160d07]',
    accentText: 'text-orange-700 dark:text-orange-300',
    button:
      'bg-orange-700 hover:bg-orange-800 dark:bg-orange-400 dark:hover:bg-orange-300 text-white dark:text-zinc-950',
  },
};

export const SeasonalBanner: React.FC<SeasonalBannerProps> = ({
  season,
  isAuto,
  timeZone,
  onCelebrate,
  onDismiss,
}) => {
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    computeCountdownTo2027(new Date(), timeZone)
  );

  useEffect(() => {
    if (season !== 'new-year') return;
    setCountdown(computeCountdownTo2027(new Date(), timeZone));
    const timer = setInterval(() => {
      setCountdown(computeCountdownTo2027(new Date(), timeZone));
    }, 1000);
    return () => clearInterval(timer);
  }, [season, timeZone]);

  const style = BANNER_STYLES[season];

  const renderIcon = () => {
    if (season === 'winter') return <Snowflake className={`w-4 h-4 shrink-0 ${style.accentText}`} />;
    if (season === 'spring') return <Flower2 className={`w-4 h-4 shrink-0 ${style.accentText}`} />;
    if (season === 'summer') return <Sun className={`w-4 h-4 shrink-0 ${style.accentText}`} />;
    if (season === 'autumn') return <Leaf className={`w-4 h-4 shrink-0 ${style.accentText}`} />;
    return <Sparkles className={`w-4 h-4 shrink-0 animate-ny-twinkle ${style.accentText}`} />;
  };

  const renderTitle = () => {
    if (season === 'new-year') {
      return countdown.arrived ? (
        <>
          Happy New Year <span className={style.accentText}>2027</span> from NewsRule TV
        </>
      ) : (
        <>
          Counting Down to <span className={style.accentText}>2027</span>
        </>
      );
    }
    if (season === 'winter') return <>Winter Broadcast Edition</>;
    if (season === 'spring') return <>Spring Broadcast Edition</>;
    if (season === 'summer') return <>Summer Broadcast Edition</>;
    return <>Autumn Broadcast Edition</>;
  };

  return (
    <div
      role="region"
      aria-label={`${season} Seasonal Broadcast Banner`}
      className={`relative z-20 border-b px-4 sm:px-6 lg:px-12 py-2 flex flex-wrap items-center justify-between gap-3 ${style.container}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {renderIcon()}
        <div className="text-xs sm:text-sm font-display font-bold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
          {renderTitle()}
          {isAuto && (
            <span className="ml-2 text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 font-normal">
              Auto Season
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {season === 'new-year' && !countdown.arrived && (
          <div
            aria-label="Time until 2027"
            className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-300 tabular-nums"
          >
            {countdown.days > 0 && (
              <>
                <span>{countdown.days}d</span>
                <span className="text-amber-500/60">:</span>
              </>
            )}
            <span>{pad2(countdown.hours)}h</span>
            <span className="text-amber-500/60">:</span>
            <span>{pad2(countdown.minutes)}m</span>
            <span className="text-amber-500/60">:</span>
            <span>{pad2(countdown.seconds)}s</span>
          </div>
        )}

        <button
          type="button"
          onClick={onCelebrate}
          className={`px-3 py-1 rounded-md text-xs font-mono font-bold inline-flex items-center gap-1.5 transition-colors ${style.button}`}
        >
          <PartyPopper className="w-3.5 h-3.5" />
          <span>{season === 'new-year' ? 'Celebrate' : 'Burst'}</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Hide seasonal decor"
          title="Hide seasonal decor"
          className="p-1 rounded-md text-zinc-600 hover:text-zinc-950 hover:bg-black/10 dark:text-zinc-300/70 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

const SPARKLE_CLASSES: Record<SeasonId, string> = {
  'new-year': 'bg-amber-400/75 dark:bg-amber-300/75 shadow-[0_0_8px_rgba(251,191,36,0.7)]',
  winter: 'bg-sky-300/80 dark:bg-sky-200/75 shadow-[0_0_8px_rgba(186,230,253,0.7)]',
  spring: 'bg-rose-300/80 dark:bg-emerald-300/75 shadow-[0_0_8px_rgba(253,164,175,0.65)]',
  summer: 'bg-amber-300/80 dark:bg-sky-300/75 shadow-[0_0_8px_rgba(252,211,77,0.7)]',
  autumn: 'bg-orange-400/80 dark:bg-orange-300/75 shadow-[0_0_8px_rgba(251,146,60,0.7)]',
};

export const SeasonalAmbientSparkles: React.FC<{ season: SeasonId }> = ({ season }) => {
  const colorClass = SPARKLE_CLASSES[season];
  const stars = useMemo(
    () => [
      { left: '1.2%', top: '22%', size: 'w-1.5 h-1.5', delay: '0s' },
      { left: '2.4%', top: '48%', size: 'w-1 h-1', delay: '1.4s' },
      { left: '1.5%', top: '76%', size: 'w-1.5 h-1.5', delay: '2.6s' },
      { right: '1.4%', top: '28%', size: 'w-1.5 h-1.5', delay: '0.8s' },
      { right: '2.6%', top: '56%', size: 'w-1 h-1', delay: '2.1s' },
      { right: '1.2%', top: '80%', size: 'w-1.5 h-1.5', delay: '3.2s' },
    ],
    []
  );

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 overflow-hidden hidden sm:block">
      {stars.map((s, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full animate-ny-sparkle ${colorClass} ${s.size}`}
          style={{
            left: s.left,
            right: s.right,
            top: s.top,
            animationDelay: s.delay,
          }}
        />
      ))}
    </div>
  );
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  shape: 'circle' | 'rect';
  rotation: number;
  vRot: number;
}

const SEASON_PARTICLE_COLORS: Record<SeasonId, string[]> = {
  'new-year': ['#FBBF24', '#F59E0B', '#FEF3C7', '#FFFFFF', '#FDE68A', '#67E8F9'],
  winter: ['#BAE6FD', '#E0F2FE', '#FFFFFF', '#7DD3FC', '#CBD5E1'],
  spring: ['#FDA4AF', '#6EE7B7', '#FBCFE8', '#FEF3C7', '#FFFFFF'],
  summer: ['#FCD34D', '#38BDF8', '#FEF08A', '#FFFFFF', '#FB923C'],
  autumn: ['#FB923C', '#FBBF24', '#F87171', '#FDE68A', '#D97706'],
};

export const NewYearFireworksOverlay: React.FC<{
  burstKey: number;
  season?: SeasonId;
}> = ({ burstKey, season = 'new-year' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstKey <= 0) return;
    if (
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion-ui'))
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = SEASON_PARTICLE_COLORS[season];

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: Particle[] = [];
    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
        const speed = 1.6 + Math.random() * 5.2;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          size: 2 + Math.random() * 3.5,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          decay: 0.011 + Math.random() * 0.01,
          gravity: 0.075,
          shape: Math.random() > 0.45 ? 'rect' : 'circle',
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
        });
      }
    };

    const w = canvas.width;
    const h = canvas.height;
    spawnBurst(w * 0.24, h * 0.28, 38);
    spawnBurst(w * 0.5, h * 0.22, 48);
    spawnBurst(w * 0.76, h * 0.3, 38);

    const timer2 = setTimeout(() => {
      spawnBurst(w * 0.36, h * 0.34, 34);
      spawnBurst(w * 0.64, h * 0.26, 34);
    }, 450);

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.alpha -= p.decay;
        p.rotation += p.vRot;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      clearTimeout(timer2);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [burstKey, season]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[98]"
    />
  );
};
