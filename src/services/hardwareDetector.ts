import { DeviceProfile, HardwareMetrics, ProfileOverride } from '../types/news';

let lastMeasuredFps: number | null = null;

function detectPlatformLabel(ua: string): string {
  if (/Android TV|BRAVIA|AFT|GoogleTV/i.test(ua)) return 'Android TV / Google TV';
  if (/Tizen/i.test(ua)) return 'Samsung Tizen TV';
  if (/Web0S|webOS|NetCast/i.test(ua)) return 'LG webOS Smart TV';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS / iPadOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Web Broadcast Runtime';
}

function probeWebGlRenderer(): { gpuRenderer?: string; softwareGpu: boolean } {
  if (typeof document === 'undefined') {
    return { gpuRenderer: undefined, softwareGpu: false };
  }

  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let gpuRenderer: string | undefined;

  try {
    canvas = document.createElement('canvas');
    gl = (canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null;

    if (gl) {
      const dbgRenderInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbgRenderInfo) {
        const unmasked = gl.getParameter(dbgRenderInfo.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string' && unmasked.trim()) {
          gpuRenderer = unmasked.trim();
        }
      }
      if (!gpuRenderer) {
        const fallbackRenderer = gl.getParameter(gl.RENDERER);
        if (typeof fallbackRenderer === 'string' && fallbackRenderer.trim()) {
          gpuRenderer = fallbackRenderer.trim();
        }
      }
    }
  } catch {
    // Non-fatal WebGL probe error
  } finally {
    // Always release WebGL context immediately to avoid exhausting browser context limits
    if (gl) {
      try {
        const loseCtx = gl.getExtension('WEBGL_lose_context');
        loseCtx?.loseContext();
      } catch {
        // Ignore cleanup failure
      }
    }
    canvas = null;
  }

  const softwareGpu =
    !gl ||
    /swiftshader|llvmpipe|softpipe|microsoft basic render|software renderer/i.test(
      gpuRenderer || ''
    );

  return { gpuRenderer, softwareGpu };
}

/**
 * Measures actual display refresh rate (FPS) over a short requestAnimationFrame window.
 */
export function measureRefreshRateFps(durationMs: number = 320): Promise<number> {
  if (typeof window === 'undefined' || typeof requestAnimationFrame === 'undefined') {
    return Promise.resolve(lastMeasuredFps ?? 60);
  }

  return new Promise((resolve) => {
    const timestamps: number[] = [];
    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      timestamps.push(now);
      if (now - start < durationMs && timestamps.length < 48) {
        rafId = requestAnimationFrame(step);
      } else {
        if (rafId) cancelAnimationFrame(rafId);
        if (timestamps.length >= 4) {
          const deltas: number[] = [];
          for (let i = 1; i < timestamps.length; i++) {
            const d = timestamps[i] - timestamps[i - 1];
            if (d > 2 && d < 120) {
              deltas.push(d);
            }
          }
          if (deltas.length > 0) {
            deltas.sort((a, b) => a - b);
            const medianDelta = deltas[Math.floor(deltas.length / 2)];
            const rawFps = 1000 / medianDelta;
            // Snap gently to standard panel refresh buckets when within 3Hz
            const standardRates = [24, 30, 50, 60, 75, 90, 120, 144, 165, 240];
            const nearest = standardRates.find((r) => Math.abs(r - rawFps) <= 3);
            const resolved = Math.max(15, Math.round(nearest ?? rawFps));
            lastMeasuredFps = resolved;
            resolve(resolved);
            return;
          }
        }
        resolve(lastMeasuredFps ?? 60);
      }
    };

    rafId = requestAnimationFrame(step);
  });
}

/**
 * Port of com.newsrule.app.HardwareDetector to Web/Smart TV environment.
 * Evaluates available memory, CPU logical processors, physical display resolution,
 * GPU acceleration, and user agent profiles to select between LEGACY_LITE and MODERN_RICH.
 */
export function detectHardwareSpecs(): HardwareMetrics {
  let ramGb = 4;
  let ramSource: HardwareMetrics['ramSource'] = 'fallback';
  let ramIsCapped = false;

  // 1. Check deviceMemory API (Chromium/Android TV); note W3C privacy cap at 8 GB
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string } }) : undefined;
  if (nav && typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0) {
    ramGb = nav.deviceMemory;
    ramSource = 'deviceMemory';
    ramIsCapped = nav.deviceMemory >= 8;
  } else if (typeof performance !== 'undefined' && 'memory' in performance) {
    const perfMemory = (performance as unknown as { memory?: { jsHeapSizeLimit?: number } }).memory;
    if (perfMemory?.jsHeapSizeLimit && perfMemory.jsHeapSizeLimit > 0) {
      // jsHeapSizeLimit is typically 2-4GB on 64-bit desktop tabs and 256-512MB on low-RAM Android TVs
      const heapGb = perfMemory.jsHeapSizeLimit / (1024 * 1024 * 1024);
      ramGb = heapGb >= 1.5 ? 4 : Math.max(1, Math.round(heapGb * 2));
      ramSource = 'heapEstimate';
    }
  }

  // 2. Check CPU processor cores
  const cpuCores = nav?.hardwareConcurrency && nav.hardwareConcurrency > 0 ? nav.hardwareConcurrency : 4;

  // 3. Screen resolution, DPR, & User Agent heuristics
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? Math.round(window.devicePixelRatio * 100) / 100 : 1;
  const rawW = typeof window !== 'undefined' ? window.screen?.width || window.innerWidth || 1920 : 1920;
  const rawH = typeof window !== 'undefined' ? window.screen?.height || window.innerHeight || 1080 : 1080;
  const screenRes = `${rawW}x${rawH}`;
  const physW = Math.round(rawW * dpr);
  const physH = Math.round(rawH * dpr);
  const physicalRes = `${physW}x${physH}`;

  const ua = nav?.userAgent || '';
  const platformLabel = detectPlatformLabel(ua);
  const networkType = nav?.connection?.effectiveType;

  // Check for legacy Android TV versions (Android 7 or lower / SDK < 26) or older Smart TV firmwares
  const isLegacyOs =
    /Android [1-7]\./i.test(ua) ||
    /Tizen [1-4]\./i.test(ua) ||
    /webOS\/[1-3]\./i.test(ua) ||
    /Web0S\/[1-3]\./i.test(ua) ||
    /NetCast/i.test(ua) ||
    /\bAFTB\b/i.test(ua);

  const isSmallPanel = Math.max(physW, physH) < 1280 || Math.min(physW, physH) < 720;

  // 4. WebGL GPU Renderer & Software Rasterizer Check
  const { gpuRenderer, softwareGpu } = probeWebGlRenderer();

  // 5. Evaluate classification reasons matching HardwareDetector thresholds
  const reasons: string[] = [];
  if (ramGb < 3) reasons.push(`Detected RAM (${ramGb} GB) is below 3 GB threshold`);
  if (cpuCores <= 4) reasons.push(`CPU logical processors (${cpuCores}) at or below 4-core threshold`);
  if (isLegacyOs) reasons.push(`Legacy TV / OS runtime detected (${platformLabel})`);
  if (isSmallPanel) reasons.push(`Physical panel below 720p HD (${physicalRes})`);
  if (softwareGpu) reasons.push('Software GPU / no hardware WebGL acceleration');

  const isLowSpec = reasons.length > 0;
  if (!isLowSpec) {
    reasons.push(`RAM (${ramGb}${ramIsCapped ? '+' : ''} GB) ≥ 3 GB`);
    reasons.push(`CPU (${cpuCores} cores) > 4 cores`);
    reasons.push(`Hardware GPU & ${physicalRes} panel verified`);
  }

  const detectedProfile: DeviceProfile = isLowSpec ? 'LEGACY_LITE' : 'MODERN_RICH';

  return {
    totalRamGb: ramGb,
    ramSource,
    ramIsCapped,
    cpuCores,
    screenRes,
    physicalRes,
    devicePixelRatio: dpr,
    fps: lastMeasuredFps ?? 60,
    fpsMeasured: lastMeasuredFps !== null,
    isLowSpec,
    detectedProfile,
    classificationReasons: reasons,
    softwareGpu,
    userAgent: ua,
    gpuRenderer,
    platformLabel,
    networkType,
  };
}

/**
 * Android SharedPreferences compatibility layer:
 * PREFS_NAME = "NewsRuleSettings"
 * KEY_OVERRIDE_PROFILE = "override_hardware_profile"
 */
const PREFS_NAME = 'NewsRuleSettings';
const KEY_OVERRIDE_PROFILE = 'override_hardware_profile';

export function getManualProfileOverride(): ProfileOverride {
  if (typeof window === 'undefined') return 'AUTO';
  try {
    const raw = localStorage.getItem(`${PREFS_NAME}_${KEY_OVERRIDE_PROFILE}`);
    if (raw === 'LEGACY' || raw === 'MODERN' || raw === 'AUTO') {
      return raw;
    }
  } catch {
    // Storage access issue fallback
  }
  return 'AUTO';
}

export function setManualProfileOverride(value: ProfileOverride): void {
  try {
    localStorage.setItem(`${PREFS_NAME}_${KEY_OVERRIDE_PROFILE}`, value);
  } catch {
    // Storage access issue fallback
  }
}

/**
 * Exact implementation of HardwareDetector.detectDevicePerformance(Context context):
 * 1. Checks for manual user override first: "LEGACY" -> LEGACY_LITE, "MODERN" -> MODERN_RICH
 * 2. Fallback to Automatic Detection if preference is set to "AUTO"
 */
export function detectDevicePerformance(): DeviceProfile {
  const manualPreference = getManualProfileOverride();

  if (manualPreference === 'LEGACY') {
    return 'LEGACY_LITE';
  } else if (manualPreference === 'MODERN') {
    return 'MODERN_RICH';
  }

  const specs = detectHardwareSpecs();
  return specs.detectedProfile;
}

// Backward compatibility aliases
export const getSavedProfileMode = getManualProfileOverride;
export const saveProfileMode = setManualProfileOverride;
