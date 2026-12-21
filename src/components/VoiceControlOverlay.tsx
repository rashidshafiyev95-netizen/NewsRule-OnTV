import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Sparkles, Volume2, X } from 'lucide-react';
import { AppLanguage, getLanguageMeta } from '../services/i18n';
import {
  BrowserSpeechRecognition,
  getSpeechRecognitionConstructor,
} from '../services/voiceCommands';
import { soundFx } from '../services/soundFx';

interface VoiceControlOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  language: AppLanguage;
  onExecuteTranscript: (transcript: string) => Promise<string> | string;
}

const EXAMPLE_COMMANDS = [
  'Weather in Tokyo',
  'Read aloud',
  'Breaking news',
  'Open StreamScout',
  'Light mode',
  'Open settings',
];

export const VoiceControlOverlay: React.FC<VoiceControlOverlayProps> = ({
  isOpen,
  onClose,
  language,
  onExecuteTranscript,
}) => {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [transcript, setTranscript] = useState<string>('');
  const [typedCommand, setTypedCommand] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);
  const onExecuteTranscriptRef = useRef(onExecuteTranscript);
  const isMountedRef = useRef<boolean>(true);
  const langMeta = getLanguageMeta(language);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onExecuteTranscriptRef.current = onExecuteTranscript;
  }, [onExecuteTranscript]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort race errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const runCommand = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      stopListening();
      setTranscript(trimmed);
      setErrorMessage(null);
      const feedback = await onExecuteTranscriptRef.current(trimmed);
      if (!isMountedRef.current) return;
      setStatusMessage(feedback);
      soundFx.playSelect();

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (!feedback.startsWith('Command not recognized')) {
        closeTimerRef.current = setTimeout(() => {
          onCloseRef.current();
        }, 950);
      }
    },
    [stopListening]
  );

  const startListening = useCallback(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setIsSupported(false);
      setIsListening(false);
      setErrorMessage(
        'Voice recognition is not supported in this browser. Type a command below or choose a quick action.'
      );
      return;
    }

    stopListening();
    setErrorMessage(null);
    setStatusMessage(null);
    setTranscript('');

    try {
      const recognition = new RecognitionCtor();
      recognition.lang = langMeta.speechLang || 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let latestText = '';
      let executedFinal = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += item;
          } else {
            interim += item;
          }
        }
        const combined = (finalText || interim).trim();
        if (combined) {
          latestText = combined;
          setTranscript(combined);
        }
        if (finalText.trim() && !executedFinal) {
          executedFinal = true;
          void runCommand(finalText.trim());
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMessage(
            'Microphone access was blocked. Allow microphone permission or type a command below.'
          );
        } else if (event.error === 'no-speech') {
          setErrorMessage('No speech detected. Tap the mic to try again.');
        } else if (event.error !== 'aborted') {
          setErrorMessage(`Voice input error (${event.error}). Try again or type a command.`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        if (latestText && !executedFinal) {
          executedFinal = true;
          void runCommand(latestText);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage('Could not start microphone. Type a command below instead.');
    }
  }, [langMeta.speechLang, runCommand, stopListening]);

  useEffect(() => {
    if (!isOpen) {
      stopListening();
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setTranscript('');
      setTypedCommand('');
      setStatusMessage(null);
      setErrorMessage(null);
      return;
    }

    setIsSupported(Boolean(getSpeechRecognitionConstructor()));
    startListening();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playBack();
        onCloseRef.current();
      } else if (
        (e.key === 'k' || e.key === 'K') &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        e.stopPropagation();
        soundFx.playBack();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      stopListening();
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen, startListening, stopListening]);

  if (!isOpen) return null;

  return (
    <div
      dir={langMeta.dir}
      role="dialog"
      aria-label="Voice Control"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md"
      onClick={() => {
        soundFx.playBack();
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border-2 border-zinc-900 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 shadow-2xl overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/newsrule-logo.jpg"
              alt="NewsRule TV"
              className="w-6 h-6 rounded-md object-cover border border-zinc-300 dark:border-zinc-700"
            />
            <div>
              <h2 className="text-base font-bold font-display leading-tight">
                Voice Command Mic
              </h2>
              <p className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                Hands-Free Control · {langMeta.nativeLabel} ({langMeta.speechLang}) · [K]
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 text-xs font-mono font-semibold flex items-center gap-1.5"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close [Esc]</span>
          </button>
        </div>

        {/* Center Microphone Stage */}
        <div className="p-6 sm:p-8 flex flex-col items-center text-center space-y-5">
          <button
            type="button"
            onClick={() => {
              if (isListening) {
                stopListening();
              } else {
                soundFx.playSelect();
                startListening();
              }
            }}
            aria-label={isListening ? 'Stop listening' : 'Start listening'}
            className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all border-2 ${
              isListening
                ? 'bg-red-600 border-red-400 text-white shadow-[0_0_0_12px_rgba(220,38,38,0.18)] animate-pulse'
                : 'bg-zinc-950 hover:bg-zinc-800 text-white border-zinc-900 dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 dark:border-amber-300 shadow-lg'
            }`}
          >
            {isListening ? <Mic className="w-10 h-10" /> : <MicOff className="w-9 h-9" />}
          </button>

          <div className="space-y-1.5 min-h-[56px] flex flex-col justify-center">
            <div className="text-xs font-mono uppercase tracking-wider font-bold text-amber-800 dark:text-amber-400">
              {statusMessage
                ? 'Executed'
                : isListening
                ? 'Listening — speak a command...'
                : isSupported
                ? 'Tap microphone to speak'
                : 'Type a command below'}
            </div>

            {statusMessage ? (
              <p className="text-lg font-bold font-display text-emerald-700 dark:text-emerald-400 flex items-center justify-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </p>
            ) : transcript ? (
              <p className="text-xl font-bold font-display text-zinc-950 dark:text-white">
                "{transcript}"
              </p>
            ) : errorMessage ? (
              <p className="text-xs font-mono text-red-600 dark:text-red-400 max-w-md">
                {errorMessage}
              </p>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Try saying &ldquo;Weather in London&rdquo;, &ldquo;Read aloud&rdquo;, or &ldquo;Open StreamScout&rdquo;
              </p>
            )}
          </div>

          {/* Typed Command Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runCommand(typedCommand);
              setTypedCommand('');
            }}
            className="w-full flex items-center gap-2"
          >
            <input
              type="text"
              value={typedCommand}
              onChange={(e) => setTypedCommand(e.target.value)}
              placeholder="Or type a voice command (e.g. weather in Paris)..."
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-950 dark:text-zinc-100 focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-zinc-950 text-xs font-mono font-bold flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Run</span>
            </button>
          </form>

          {/* Clickable Quick Commands */}
          <div className="w-full pt-3 border-t border-zinc-200 dark:border-zinc-800 text-start space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <Volume2 className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              <span>Quick Voice Commands</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EXAMPLE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => void runCommand(cmd)}
                  className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 hover:border-amber-600 dark:hover:border-amber-400 text-xs font-mono text-zinc-800 dark:text-zinc-200 text-start truncate transition-colors"
                >
                  &ldquo;{cmd}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
