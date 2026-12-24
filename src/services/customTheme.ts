import bakuImg from '../assets/images/baku_caspian_boulevard_1794487961025.jpg';
import energyImg from '../assets/images/hero_global_energy_grid_1794487958839.jpg';
import marketsImg from '../assets/images/markets_stock_trading_1794487961178.jpg';
import oceanImg from '../assets/images/science_deep_ocean_1794487960917.jpg';
import techImg from '../assets/images/tech_silicon_photonics_1794487958876.jpg';
import { CustomThemeSettings } from '../types/news';

export const CUSTOM_THEME_STORAGE_KEY = 'newsrule_custom_theme_v1';

export interface BuiltInThemePhoto {
  id: string;
  title: string;
  subtitle: string;
  url: string;
}

export const BUILTIN_THEME_PHOTOS: BuiltInThemePhoto[] = [
  {
    id: 'builtin-baku',
    title: 'Baku Caspian Boulevard',
    subtitle: 'Twilight skyline · MediaCommons',
    url: bakuImg,
  },
  {
    id: 'builtin-energy',
    title: 'Continental Energy Grid',
    subtitle: 'Solar plateau · MediaCommons',
    url: energyImg,
  },
  {
    id: 'builtin-ocean',
    title: 'Abyssal Deep Ocean',
    subtitle: 'Marine horizon · MediaCommons',
    url: oceanImg,
  },
  {
    id: 'builtin-tech',
    title: 'Silicon Photonics',
    subtitle: 'Studio macro · MediaCommons',
    url: techImg,
  },
  {
    id: 'builtin-markets',
    title: 'Global Financial Exchange',
    subtitle: 'Trading floor · MediaCommons',
    url: marketsImg,
  },
];

export const DEFAULT_CUSTOM_THEME: CustomThemeSettings = {
  enabled: false,
  imageUrl: bakuImg,
  title: 'Baku Caspian Boulevard',
  source: 'builtin',
  dimOpacity: 0.62,
  blurPx: 2,
  baseTone: 'dark',
  updatedAt: '',
};

export function isSafeThemeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCustomTheme(raw: Partial<CustomThemeSettings> | null | undefined): CustomThemeSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_CUSTOM_THEME;
  const imageUrl = typeof raw.imageUrl === 'string' && isSafeThemeImageUrl(raw.imageUrl)
    ? raw.imageUrl.trim()
    : DEFAULT_CUSTOM_THEME.imageUrl;
  const dimOpacity =
    typeof raw.dimOpacity === 'number' && Number.isFinite(raw.dimOpacity)
      ? Math.min(Math.max(raw.dimOpacity, 0.15), 0.88)
      : DEFAULT_CUSTOM_THEME.dimOpacity;
  const blurPx =
    typeof raw.blurPx === 'number' && Number.isFinite(raw.blurPx)
      ? Math.min(Math.max(Math.round(raw.blurPx), 0), 16)
      : DEFAULT_CUSTOM_THEME.blurPx;
  const source: CustomThemeSettings['source'] =
    raw.source === 'mediacommons' || raw.source === 'upload' ? raw.source : 'builtin';
  const baseTone: CustomThemeSettings['baseTone'] =
    raw.baseTone === 'light' ? 'light' : 'dark';

  return {
    enabled: Boolean(raw.enabled),
    imageUrl,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 120) : 'Custom Photo',
    source,
    dimOpacity,
    blurPx,
    baseTone,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function getSavedCustomTheme(): CustomThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_THEME;
  try {
    const raw = localStorage.getItem(CUSTOM_THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_CUSTOM_THEME;
    const parsed = JSON.parse(raw) as Partial<CustomThemeSettings>;
    return sanitizeCustomTheme(parsed);
  } catch {
    return DEFAULT_CUSTOM_THEME;
  }
}

export function saveCustomTheme(settings: CustomThemeSettings): { ok: boolean; error?: string } {
  const safe = sanitizeCustomTheme({ ...settings, updatedAt: new Date().toISOString() });
  try {
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(safe));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Photo is too large to save in browser storage. Try a smaller photo or a MediaCommons image.',
    };
  }
}

export function clearSavedCustomTheme(): void {
  try {
    localStorage.removeItem(CUSTOM_THEME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image file.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file data.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

function drawScaledJpeg(img: HTMLImageElement, maxWidth: number, quality: number): string {
  const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Validates and compresses a user-selected local image so it looks crisp on TV
 * displays while fitting comfortably in localStorage with zero server upload.
 */
export async function processUploadedThemePhoto(file: File): Promise<{ dataUrl: string; title: string }> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, WebP, or GIF).');
  }
  const MAX_RAW_BYTES = 15 * 1024 * 1024;
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image is larger than 15 MB. Please select a smaller photo.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  let compressed = drawScaledJpeg(img, 1600, 0.82);
  // If still large (> ~1.4 MB base64), compress slightly more for reliable localStorage persistence
  if (compressed.length > 1_400_000) {
    compressed = drawScaledJpeg(img, 1280, 0.72);
  }
  if (compressed.length > 2_000_000) {
    compressed = drawScaledJpeg(img, 960, 0.62);
  }

  const cleanName = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  return {
    dataUrl: compressed,
    title: (cleanName || 'My Photo').slice(0, 60),
  };
}
