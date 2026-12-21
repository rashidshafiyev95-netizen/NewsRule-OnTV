import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { soundFx } from '../services/soundFx';

export interface FeatureHighlight {
  icon: React.ReactNode;
  title: string;
  description: string;
}

interface FeatureWelcomeScreenProps {
  title: string;
  subtitle: string;
  description: string;
  badgeIcon: React.ReactNode;
  accentClass?: string;
  ctaLabel: string;
  highlights: FeatureHighlight[];
  shortcutHint: string;
  dir?: 'ltr' | 'rtl';
  onStart: () => void;
  onClose: () => void;
}

export const FeatureWelcomeScreen: React.FC<FeatureWelcomeScreenProps> = ({
  title,
  subtitle,
  description,
  badgeIcon,
  accentClass = 'text-amber-700 dark:text-amber-400',
  ctaLabel,
  highlights,
  shortcutHint,
  dir = 'ltr',
  onStart,
  onClose,
}) => {
  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${title}`}
      className="absolute inset-0 z-30 flex items-center justify-center p-4 sm:p-8 bg-white/98 dark:bg-[#08080a]/98 backdrop-blur-md overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-2xl border-2 border-zinc-900 dark:border-zinc-800 bg-white dark:bg-[#0e0e12] shadow-2xl overflow-hidden animate-startup-reveal">
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/newsrule-logo.jpg"
              alt="NewsRule TV"
              className="w-7 h-7 rounded-lg object-cover border border-zinc-300 dark:border-amber-400/50 bg-zinc-950 shrink-0"
            />
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-zinc-500 dark:text-zinc-400 truncate">
              First-Time Welcome · NewsRule TV
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            className="p-2 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-zinc-500 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero body */}
        <div className="p-6 sm:p-9 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border-2 border-zinc-300 dark:border-zinc-700 flex items-center justify-center shrink-0">
              {badgeIcon}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className={`text-xs font-mono uppercase tracking-wider font-bold ${accentClass}`}>
                {subtitle}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-white">
                Welcome to {title}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                {description}
              </p>
            </div>
          </div>

          {/* 3 Feature highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {highlights.map((item) => (
              <div
                key={item.title}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 space-y-2"
              >
                <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
                  {item.icon}
                </div>
                <div className="text-sm font-bold font-display text-zinc-950 dark:text-white leading-snug">
                  {item.title}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          {/* Action footer */}
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              {shortcutHint} · Shown once on first visit
            </div>

            <button
              type="button"
              onClick={() => {
                soundFx.playSelect();
                onStart();
              }}
              className="px-6 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-2 shadow-lg transition-colors"
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
