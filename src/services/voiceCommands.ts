import { NewsArticle, NewsCategory } from '../types/news';

export type VoiceCommandAction =
  | { type: 'category'; category: NewsCategory }
  | { type: 'weather'; query?: string }
  | { type: 'theme'; theme: 'dark' | 'white-contrast' }
  | { type: 'profile'; profile: 'LEGACY' | 'MODERN' | 'AUTO' }
  | { type: 'openModal'; modal: 'streamscout' | 'mediacommons' | 'teletext' | 'ambient' | 'screensaver' | 'settings' | 'language' | 'diagnostics' | 'terms' | 'security' | 'startup' }
  | { type: 'speech'; mode: 'start' | 'stop' | 'toggle' }
  | { type: 'soundFx'; enabled: boolean }
  | { type: 'navigate'; direction: 'up' | 'down' | 'left' | 'right' }
  | { type: 'select' }
  | { type: 'back' }
  | { type: 'openArticle'; article: NewsArticle }
  | { type: 'unknown'; transcript: string };

export interface ParsedVoiceCommand {
  action: VoiceCommandAction;
  label: string;
}

const CATEGORY_PATTERNS: Array<{ category: NewsCategory; terms: string[] }> = [
  { category: 'Breaking', terms: ['breaking', 'urgent', 'latest news', 'crisis'] },
  { category: 'Tech & AI', terms: ['tech', 'technology', 'ai', 'artificial intelligence', 'chips'] },
  { category: 'Markets', terms: ['markets', 'market', 'economy', 'finance', 'stocks', 'business'] },
  { category: 'World', terms: ['world', 'global', 'international', 'foreign'] },
  { category: 'Science', terms: ['science', 'space', 'ocean', 'research', 'physics'] },
  { category: 'Sports', terms: ['sports', 'sport', 'football', 'soccer', 'match'] },
  { category: 'Entertainment', terms: ['entertainment', 'culture', 'movies', 'cinema'] },
  { category: 'All', terms: ['all news', 'home', 'main feed', 'live wire', 'headlines', 'front page'] },
];

export function parseVoiceCommand(
  rawTranscript: string,
  articles: NewsArticle[] = []
): ParsedVoiceCommand {
  const cleaned = rawTranscript.trim();
  const text = cleaned.toLowerCase().replace(/[.,!?;:]+$/g, '').trim();

  if (!text) {
    return { action: { type: 'unknown', transcript: '' }, label: 'Did not hear a command' };
  }

  // 1. Weather + optional city/country extraction ("weather in Tokyo", "forecast London", "Tokyo weather")
  const weatherInMatch = text.match(
    /\b(?:weather|forecast|temperature|temp)\s+(?:in|for|at|of)\s+(.+)/i
  );
  if (weatherInMatch && weatherInMatch[1]?.trim()) {
    const query = weatherInMatch[1].trim();
    return {
      action: { type: 'weather', query },
      label: `Weather → ${query}`,
    };
  }
  const cityWeatherMatch = text.match(/^([a-z\s'-]{2,32})\s+(?:weather|forecast|temperature)$/i);
  if (cityWeatherMatch && cityWeatherMatch[1]?.trim()) {
    const query = cityWeatherMatch[1].trim();
    if (!['open', 'show', 'go', 'check', 'get', 'the', 'my', 'today', 'live'].includes(query)) {
      return {
        action: { type: 'weather', query },
        label: `Weather → ${query}`,
      };
    }
  }
  if (/\b(weather|forecast|temperature)\b/.test(text)) {
    return {
      action: { type: 'weather' },
      label: 'Opening Weather',
    };
  }

  // 2. Speech / Read aloud controls
  if (
    /\b(stop reading|stop talking|be quiet|quiet|silence|mute voice|stop voice)\b/.test(text) ||
    text === 'stop' ||
    text === 'mute'
  ) {
    return {
      action: { type: 'speech', mode: 'stop' },
      label: 'Stopping Voice Anchor',
    };
  }
  if (/\b(read aloud|read this|read news|read story|read headline|speak|narrate)\b/.test(text)) {
    return {
      action: { type: 'speech', mode: 'start' },
      label: 'Reading Headline Aloud',
    };
  }

  // 3. Sound FX toggles
  if (/\b(sound off|mute sounds|mute effects|disable sound)\b/.test(text)) {
    return { action: { type: 'soundFx', enabled: false }, label: 'Remote Sound FX Off' };
  }
  if (/\b(sound on|enable sound|unmute effects)\b/.test(text)) {
    return { action: { type: 'soundFx', enabled: true }, label: 'Remote Sound FX On' };
  }

  // 4. Theme toggles
  if (/\b(light mode|white mode|white theme|day mode|bright mode|light theme)\b/.test(text)) {
    return { action: { type: 'theme', theme: 'white-contrast' }, label: 'Switching to Light Mode' };
  }
  if (/\b(dark mode|dark theme|night mode|black theme)\b/.test(text)) {
    return { action: { type: 'theme', theme: 'dark' }, label: 'Switching to Dark Mode' };
  }

  // 5. Display profile toggles
  if (/\b(old tv|legacy mode|legacy|lite mode|low ram)\b/.test(text)) {
    return { action: { type: 'profile', profile: 'LEGACY' }, label: 'Switching to Old TV (Lite)' };
  }
  if (/\b(modern mode|smart tv|4k mode|rich mode|modern)\b/.test(text)) {
    return { action: { type: 'profile', profile: 'MODERN' }, label: 'Switching to Smart TV (4K)' };
  }
  if (/\b(auto mode|auto profile|automatic display)\b/.test(text)) {
    return { action: { type: 'profile', profile: 'AUTO' }, label: 'Display Profile: Auto' };
  }

  // 6. Modals, apps, and overlays
  if (/\b(stream\s*scout|live tv|live channels|tv channels|streams|broadcasts)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'streamscout' }, label: 'Opening StreamScout TV' };
  }
  if (/\b(media\s*commons|archive|open archive|library|media library)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'mediacommons' }, label: 'Opening MediaCommons' };
  }
  if (/\b(teletext|ceefax|text tv)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'teletext' }, label: 'Opening Teletext' };
  }
  if (/\b(ambient|gallery mode|art mode)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'ambient' }, label: 'Launching Ambient Mode' };
  }
  if (/\b(screensaver|screen saver|sleep mode|black screen|burn in)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'screensaver' }, label: 'Starting Screensaver' };
  }
  const isNewsUpdatePhrase = /\b(breaking|latest|news|live|world|market|sports)\s+updates?\b/.test(text);
  if (
    !isNewsUpdatePhrase &&
    /\b(settings|preferences|options|config|menu settings|support|check for updates|current update|software update|updates|update app|device info|app version|version|smart box)\b/.test(text)
  ) {
    return { action: { type: 'openModal', modal: 'settings' }, label: 'Opening Settings & Support' };
  }
  if (/\b(language|languages|translate|translator)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'language' }, label: 'Opening Language Picker' };
  }
  if (/\b(specs|hardware|diagnostics|ram|fps|system info)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'diagnostics' }, label: 'Opening Hardware Specs' };
  }
  if (/\b(security|privacy|shield|flag secure)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'security' }, label: 'Opening Security Shield' };
  }
  if (/\b(terms|policy|legal)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'terms' }, label: 'Opening Terms of Service' };
  }
  if (/\b(startup|intro|replay intro)\b/.test(text)) {
    return { action: { type: 'openModal', modal: 'startup' }, label: 'Replaying Startup Screen' };
  }

  // 7. Categories (word-boundary match so "ai" does not match "email", "main", "wait", etc.)
  for (const entry of CATEGORY_PATTERNS) {
    if (
      entry.terms.some((term) => {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
      })
    ) {
      return {
        action: { type: 'category', category: entry.category },
        label: `Category → ${entry.category}`,
      };
    }
  }

  // 8. Remote Navigation
  if (/\b(go back|back|close|exit|dismiss|cancel)\b/.test(text)) {
    return { action: { type: 'back' }, label: 'Going Back' };
  }
  if (/\b(open this|open story|select|confirm|enter|ok)\b/.test(text)) {
    return { action: { type: 'select' }, label: 'Selecting Focused Item' };
  }
  if (/\b(scroll down|move down|next story|next|down)\b/.test(text)) {
    return { action: { type: 'navigate', direction: 'down' }, label: 'Navigating Down' };
  }
  if (/\b(scroll up|move up|previous story|previous|prev|up)\b/.test(text)) {
    return { action: { type: 'navigate', direction: 'up' }, label: 'Navigating Up' };
  }
  if (/\b(move left|go left|left)\b/.test(text)) {
    return { action: { type: 'navigate', direction: 'left' }, label: 'Navigating Left' };
  }
  if (/\b(move right|go right|right)\b/.test(text)) {
    return { action: { type: 'navigate', direction: 'right' }, label: 'Navigating Right' };
  }

  // 9. Smart headline keyword lookup
  const words = text
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !['open', 'show', 'find', 'play', 'read', 'about', 'with', 'from', 'that'].includes(w));
  if (words.length > 0 && articles.length > 0) {
    const matched = articles.find((article) => {
      const hay = `${article.title} ${article.source} ${article.category}`.toLowerCase();
      return words.some((w) => hay.includes(w));
    });
    if (matched) {
      return {
        action: { type: 'openArticle', article: matched },
        label: `Opening: ${matched.title}`,
      };
    }
  }

  return {
    action: { type: 'unknown', transcript: cleaned },
    label: `Command not recognized: "${cleaned}"`,
  };
}

export interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length: number;
      [index: number]: { transcript: string; confidence: number };
    };
  };
}

export interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function getSpeechRecognitionConstructor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
