import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clapperboard,
  Clock,
  CloudSun,
  FlaskConical,
  LayoutGrid,
  Lock,
  ShieldCheck,
  Smile,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ParentalControlSettings,
  TemperatureUnit,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import { AppLanguage } from '../services/i18n';
import { formatClockTime } from '../services/timeUtils';
import { soundFx } from '../services/soundFx';
import { speechAnchor } from '../services/speechAnchor';
import { WeatherDisplay } from './WeatherDisplay';
import {
  KIDS_CATEGORIES,
  KIDS_STORIES,
  KidsCategory,
  KidsStory,
} from '../data/kidsContent';

interface KidsModeViewProps {
  isOpen: boolean;
  onExit: () => void;
  parentalControls: ParentalControlSettings;
  screenTimeMinutes: number; // 0 = no limit
  language: AppLanguage;
  tempUnit: TemperatureUnit;
  timeFormat: TimeFormat;
  timeZone: TimeZoneSetting;
  weatherLocation: WeatherLocation;
  onChangeWeatherLocation: (loc: WeatherLocation) => void;
}

const ACCENT_STYLES: Record<
  KidsStory['accent'],
  { label: string; badgeBg: string; softBg: string; border: string }
> = {
  sky: {
    label: 'text-sky-700 dark:text-sky-300',
    badgeBg: 'bg-sky-600 text-white',
    softBg: 'bg-sky-50 dark:bg-sky-950/50',
    border: 'border-sky-200 dark:border-sky-800/80',
  },
  teal: {
    label: 'text-teal-700 dark:text-teal-300',
    badgeBg: 'bg-teal-600 text-white',
    softBg: 'bg-teal-50 dark:bg-teal-950/50',
    border: 'border-teal-200 dark:border-teal-800/80',
  },
  amber: {
    label: 'text-amber-700 dark:text-amber-300',
    badgeBg: 'bg-amber-500 text-zinc-950',
    softBg: 'bg-amber-50 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-800/70',
  },
  coral: {
    label: 'text-rose-700 dark:text-rose-300',
    badgeBg: 'bg-rose-600 text-white',
    softBg: 'bg-rose-50 dark:bg-rose-950/40',
    border: 'border-rose-200 dark:border-rose-800/70',
  },
};

function getKidsCategoryIcon(cat: KidsCategory) {
  switch (cat) {
    case 'All':
      return LayoutGrid;
    case 'Science':
      return FlaskConical;
    case 'Weather':
      return CloudSun;
    case 'Sports':
      return Trophy;
    case 'Entertainment':
      return Clapperboard;
  }
}

function formatCountdown(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const KidsModeView: React.FC<KidsModeViewProps> = ({
  isOpen,
  onExit,
  parentalControls,
  screenTimeMinutes,
  language,
  tempUnit,
  timeFormat,
  timeZone,
  weatherLocation,
  onChangeWeatherLocation,
}) => {
  const [activeCategory, setActiveCategory] = useState<KidsCategory>('All');
  const [selectedStory, setSelectedStory] = useState<KidsStory | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [clockText, setClockText] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    screenTimeMinutes > 0 ? screenTimeMinutes * 60 : 0
  );
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Parent Exit / Extend Time gate
  const [gateAction, setGateAction] = useState<'exit' | 'extend' | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [mathChallenge, setMathChallenge] = useState<{ a: number; b: number }>({ a: 8, b: 6 });
  const [gateError, setGateError] = useState<string | null>(null);

  const hasPin = parentalControls.enabled && Boolean(parentalControls.pin);
  const timeUp = screenTimeMinutes > 0 && secondsLeft <= 0;

  // Reset state whenever Kids Mode opens or configured limit changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveCategory('All');
    setSelectedStory(null);
    setGateAction(null);
    setPinInput('');
    setGateError(null);
    setSecondsLeft(screenTimeMinutes > 0 ? screenTimeMinutes * 60 : 0);
  }, [isOpen, screenTimeMinutes]);

  // Live clock inside Kids Mode
  useEffect(() => {
    if (!isOpen) return;
    const updateClock = () => {
      setClockText(formatClockTime(new Date(), timeFormat, timeZone, false));
    };
    updateClock();
    const id = setInterval(updateClock, 15000);
    return () => clearInterval(id);
  }, [isOpen, timeFormat, timeZone]);

  // Optional screen-time countdown
  useEffect(() => {
    if (!isOpen || screenTimeMinutes <= 0 || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, screenTimeMinutes, secondsLeft <= 0]);

  // Sync speech anchor status
  useEffect(() => {
    const unsub = speechAnchor.subscribe((speaking) => setIsSpeaking(speaking));
    return unsub;
  }, []);

  // Stop speech when leaving Kids Mode
  useEffect(() => {
    if (!isOpen) {
      speechAnchor.stop();
    }
  }, [isOpen]);

  // Keyboard navigation isolation inside Kids Mode
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Escape' && gateAction) {
          e.preventDefault();
          setGateAction(null);
          setPinInput('');
          setGateError(null);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (gateAction) {
          setGateAction(null);
          setPinInput('');
          setGateError(null);
        } else if (selectedStory) {
          speechAnchor.stop();
          setSelectedStory(null);
        }
      } else if ((e.key === 'p' || e.key === 'P') && selectedStory) {
        e.preventDefault();
        if (isSpeaking) {
          speechAnchor.stop();
        } else {
          speechAnchor.speakArticle(
            selectedStory.title,
            [selectedStory.summary, selectedStory.funFact],
            selectedStory.paragraphs.join('\n\n'),
            language
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, gateAction, selectedStory, isSpeaking, language]);

  const filteredStories = useMemo(() => {
    if (activeCategory === 'Weather') return [];
    if (activeCategory === 'All') return KIDS_STORIES;
    return KIDS_STORIES.filter((s) => s.category === activeCategory);
  }, [activeCategory]);

  const heroStory = filteredStories[0] || null;
  const gridStories = filteredStories.slice(1);

  const openGate = (action: 'exit' | 'extend') => {
    soundFx.playSelect();
    setGateAction(action);
    setPinInput('');
    setGateError(null);
    if (!hasPin) {
      const a = 6 + Math.floor(Math.random() * 8);
      const b = 5 + Math.floor(Math.random() * 9);
      setMathChallenge({ a, b });
    }
  };

  const handleSubmitGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPin) {
      if (pinInput !== parentalControls.pin) {
        soundFx.playBack();
        setGateError('That PIN does not match. Please try again.');
        setPinInput('');
        return;
      }
    } else {
      const expected = mathChallenge.a + mathChallenge.b;
      if (parseInt(pinInput.trim(), 10) !== expected) {
        soundFx.playBack();
        setGateError('Not quite—ask a grown-up for help and try again.');
        setPinInput('');
        return;
      }
    }

    soundFx.playSelect();
    if (gateAction === 'extend') {
      setSecondsLeft((prev) => prev + 15 * 60);
      setGateAction(null);
      setPinInput('');
      setGateError(null);
    } else {
      speechAnchor.stop();
      setGateAction(null);
      setPinInput('');
      setGateError(null);
      onExit();
    }
  };

  const handleToggleStorySpeech = (story: KidsStory) => {
    soundFx.playSelect();
    if (isSpeaking) {
      speechAnchor.stop();
    } else {
      speechAnchor.speakArticle(
        story.title,
        [story.summary, `Did you know? ${story.funFact}`],
        story.paragraphs.join('\n\n'),
        language
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="region"
      aria-label="NewsRule Kids Mode"
      className="fixed inset-0 z-[95] overflow-y-auto bg-[#F3F8FF] dark:bg-[#0C1422] text-zinc-900 dark:text-zinc-100 flex flex-col"
    >
      {/* Top Friendly Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F192B]/95 backdrop-blur-md border-b border-sky-200/80 dark:border-sky-900/60 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Brand Title */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-zinc-950 flex items-center justify-center shadow-sm shrink-0">
              <Smile className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-zinc-950 dark:text-white leading-none whitespace-nowrap">
                NewsRule <span className="text-sky-600 dark:text-sky-400">Kids</span>
              </h1>
              <div className="text-xs font-sans text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Safe stories &amp; weather</span>
              </div>
            </div>
          </div>

          {/* Right Utilities: Timer, Clock, Parent Exit */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {screenTimeMinutes > 0 && (
              <div
                className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-mono font-bold tabular-nums flex items-center gap-1.5 whitespace-nowrap ${
                  secondsLeft <= 60
                    ? 'bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-900/40 dark:border-amber-600 dark:text-amber-200'
                    : 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/60 dark:border-sky-800 dark:text-sky-200'
                }`}
                title="Kids Mode screen timer"
              >
                <Timer className="w-4 h-4 shrink-0" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
            )}

            <div className="hidden sm:flex items-center gap-1.5 text-sm font-mono font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>{clockText || '12:00'}</span>
            </div>

            <button
              type="button"
              onClick={() => openGate('exit')}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-zinc-300 hover:border-zinc-500 bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:border-zinc-700 dark:hover:border-zinc-500 text-zinc-900 dark:text-zinc-100 text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Parent Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
        {/* Category Switcher */}
        <nav
          aria-label="Kids channels"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {KIDS_CATEGORIES.map((cat) => {
            const Icon = getKidsCategoryIcon(cat);
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  soundFx.playFocus();
                  setActiveCategory(cat);
                }}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-sky-600 text-white border-sky-700 shadow-sm dark:bg-sky-500 dark:border-sky-400 dark:text-zinc-950'
                    : 'bg-white text-zinc-800 border-sky-200/90 hover:bg-sky-50 hover:border-sky-300 dark:bg-zinc-900/80 dark:text-zinc-200 dark:border-sky-900/60 dark:hover:bg-sky-950/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{cat === 'All' ? 'All Stories' : cat}</span>
              </button>
            );
          })}
        </nav>

        {/* Weather Tab reuses live WeatherDisplay with map & 10-day forecast */}
        {activeCategory === 'Weather' ? (
          <div className="rounded-3xl bg-white dark:bg-zinc-950 border border-sky-200 dark:border-sky-900/60 p-4 sm:p-6 shadow-sm">
            <WeatherDisplay
              currentLanguage={language}
              tempUnit={tempUnit}
              weatherLocation={weatherLocation}
              onChangeWeatherLocation={onChangeWeatherLocation}
              onBackToNews={() => setActiveCategory('All')}
            />
          </div>
        ) : (
          <>
            {/* Featured Hero Story */}
            {heroStory && (
              <section
                className={`rounded-3xl overflow-hidden bg-white dark:bg-[#111C2E] border ${ACCENT_STYLES[heroStory.accent].border} shadow-sm grid grid-cols-1 lg:grid-cols-12 items-stretch`}
              >
                <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[360px] bg-sky-100 dark:bg-sky-950 overflow-hidden">
                  {!failedImages[heroStory.id] ? (
                    <img
                      src={heroStory.imageUrl}
                      alt={heroStory.imageAlt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [heroStory.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-sky-700 dark:text-sky-300">
                      <Sparkles className="w-12 h-12 mb-2" />
                      <span className="font-display font-bold text-lg">{heroStory.category}</span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-sans text-zinc-600 dark:text-zinc-400">
                      <span className={`font-bold ${ACCENT_STYLES[heroStory.accent].label}`}>
                        {heroStory.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{heroStory.ageRange}</span>
                      <span aria-hidden="true">·</span>
                      <span>{heroStory.readTime}</span>
                    </div>

                    <h2
                      className="text-2xl sm:text-4xl font-bold font-display text-zinc-950 dark:text-white leading-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      {heroStory.title}
                    </h2>

                    <p className="text-base sm:text-lg text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans max-w-2xl">
                      {heroStory.summary}
                    </p>

                    <div
                      className={`p-4 rounded-2xl ${ACCENT_STYLES[heroStory.accent].softBg} border ${ACCENT_STYLES[heroStory.accent].border} text-sm text-zinc-800 dark:text-zinc-200`}
                    >
                      <span className={`font-bold ${ACCENT_STYLES[heroStory.accent].label}`}>
                        Did you know?{' '}
                      </span>
                      {heroStory.funFact}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSelect();
                        setSelectedStory(heroStory);
                      }}
                      className="min-h-[48px] px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950 font-bold text-sm sm:text-base flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
                    >
                      <BookOpen className="w-5 h-5 shrink-0" />
                      <span>Read Story</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStorySpeech(heroStory)}
                      className="min-h-[48px] px-5 py-3 rounded-2xl border border-zinc-300 hover:border-zinc-500 bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700 dark:hover:border-zinc-500 text-zinc-900 dark:text-white font-bold text-sm sm:text-base flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      {isSpeaking ? (
                        <VolumeX className="w-5 h-5 shrink-0" />
                      ) : (
                        <Volume2 className="w-5 h-5 shrink-0" />
                      )}
                      <span>{isSpeaking ? 'Stop Reading' : 'Read Aloud'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* More Kid-Friendly Stories Grid */}
            {gridStories.length > 0 && (
              <section className="space-y-4">
                <h3 className="text-xl font-bold font-display text-zinc-950 dark:text-white">
                  More Fun Stories
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {gridStories.map((story) => {
                    const style = ACCENT_STYLES[story.accent];
                    return (
                      <article
                        key={story.id}
                        className={`rounded-3xl overflow-hidden bg-white dark:bg-[#111C2E] border ${style.border} flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow`}
                      >
                        <div>
                          <div className="h-48 w-full bg-sky-100 dark:bg-sky-950 overflow-hidden">
                            {!failedImages[story.id] ? (
                              <img
                                src={story.imageUrl}
                                alt={story.imageAlt}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [story.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-sky-700 dark:text-sky-300">
                                <Sparkles className="w-10 h-10" />
                              </div>
                            )}
                          </div>

                          <div className="p-5 space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                              <span className={`font-bold ${style.label}`}>{story.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>{story.ageRange}</span>
                              <span aria-hidden="true">·</span>
                              <span>{story.readTime}</span>
                            </div>

                            <h4 className="text-lg font-bold font-display text-zinc-950 dark:text-white leading-snug">
                              {story.title}
                            </h4>

                            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed line-clamp-3">
                              {story.summary}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundFx.playSelect();
                              setSelectedStory(story);
                            }}
                            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                          >
                            <BookOpen className="w-4 h-4 shrink-0" />
                            <span>Open</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStorySpeech(story)}
                            aria-label={`Read aloud: ${story.title}`}
                            className="min-h-[44px] min-w-[44px] px-3 py-2.5 rounded-xl border border-zinc-300 hover:border-zinc-500 dark:border-zinc-700 dark:hover:border-zinc-500 text-zinc-800 dark:text-zinc-200 flex items-center justify-center transition-colors"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Story Reader Modal */}
      {selectedStory && (
        <div
          className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={() => {
            speechAnchor.stop();
            setSelectedStory(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedStory.title}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#111C2E] text-zinc-950 dark:text-zinc-100 border border-sky-200 dark:border-sky-800 shadow-2xl"
          >
            <div className="relative h-56 sm:h-72 w-full bg-sky-100 dark:bg-sky-950 overflow-hidden">
              {!failedImages[selectedStory.id] ? (
                <img
                  src={selectedStory.imageUrl}
                  alt={selectedStory.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sky-700 dark:text-sky-300">
                  <Sparkles className="w-12 h-12" />
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  soundFx.playBack();
                  speechAnchor.stop();
                  setSelectedStory(null);
                }}
                aria-label="Close story"
                className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/95 dark:bg-zinc-950/90 text-zinc-950 dark:text-white flex items-center justify-center shadow-md hover:scale-105 transition-transform"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
                <span className={`font-bold ${ACCENT_STYLES[selectedStory.accent].label}`}>
                  {selectedStory.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedStory.ageRange}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedStory.readTime}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold font-display leading-tight text-zinc-950 dark:text-white">
                {selectedStory.title}
              </h2>

              <div className="space-y-4 text-base sm:text-lg leading-relaxed text-zinc-800 dark:text-zinc-200 max-w-prose">
                {selectedStory.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>

              <div
                className={`p-5 rounded-2xl ${ACCENT_STYLES[selectedStory.accent].softBg} border ${ACCENT_STYLES[selectedStory.accent].border} text-base text-zinc-900 dark:text-zinc-100`}
              >
                <div className={`font-bold text-sm mb-1 ${ACCENT_STYLES[selectedStory.accent].label}`}>
                  Did you know?
                </div>
                <p>{selectedStory.funFact}</p>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.playBack();
                    speechAnchor.stop();
                    setSelectedStory(null);
                  }}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold text-sm flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Stories</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleStorySpeech(selectedStory)}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-zinc-950 font-bold text-sm flex items-center gap-2 transition-colors"
                >
                  {isSpeaking ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  <span>{isSpeaking ? 'Stop Reading' : 'Read Aloud'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gentle Screen-Time Break Screen */}
      {timeUp && !gateAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Time for a break"
          className="fixed inset-0 z-[110] bg-[#EAF4FF]/98 dark:bg-[#0B1320]/98 backdrop-blur-md flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#111C2E] border border-sky-200 dark:border-sky-800 p-8 text-center shadow-xl space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-amber-400 text-zinc-950 flex items-center justify-center mx-auto">
              <Timer className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-zinc-950 dark:text-white">
                Time for a quick break
              </h2>
              <p className="text-base text-zinc-700 dark:text-zinc-300">
                Your {screenTimeMinutes}-minute Kids Mode timer is done. Stretch, grab a glass of water, or ask a grown-up for more time.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => openGate('extend')}
                className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm transition-colors"
              >
                Add 15 Minutes
              </button>
              <button
                type="button"
                onClick={() => openGate('exit')}
                className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white font-bold text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Parent Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Parent Gate Modal (PIN or Grown-Up Math Check) */}
      {gateAction && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setGateAction(null);
            setPinInput('');
            setGateError(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Grown-up check"
            onSubmit={handleSubmitGate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-950 dark:text-zinc-100 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                <h3 className="font-display font-bold text-lg">
                  {gateAction === 'extend' ? 'Grown-Up Time Check' : 'Exit Kids Mode'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGateAction(null);
                  setPinInput('');
                  setGateError(null);
                }}
                aria-label="Cancel"
                className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {hasPin
                ? 'Enter your 4-digit Parental PIN to continue.'
                : `Quick grown-up check: what is ${mathChallenge.a} + ${mathChallenge.b}?`}
            </p>

            <input
              type={hasPin ? 'password' : 'text'}
              inputMode="numeric"
              maxLength={hasPin ? 4 : 3}
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(
                  e.target.value.replace(/\D/g, '').slice(0, hasPin ? 4 : 3)
                );
                setGateError(null);
              }}
              placeholder={hasPin ? '••••' : 'Answer'}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 font-mono text-center text-lg tracking-widest"
            />

            {gateError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{gateError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setGateAction(null);
                  setPinInput('');
                  setGateError(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-zinc-950 dark:bg-amber-400 text-white dark:text-zinc-950 text-sm font-bold"
              >
                {gateAction === 'extend' ? 'Add 15 Min' : 'Exit Kids Mode'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
