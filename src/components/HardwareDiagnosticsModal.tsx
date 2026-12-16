import React from 'react';
import {
  Activity,
  Cpu,
  HardDrive,
  Monitor,
  Zap,
  Check,
  X,
  ShieldAlert,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react';
import { HardwareMetrics, ProfileMode } from '../types/news';
import { soundFx } from '../services/soundFx';

interface HardwareDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: HardwareMetrics;
  currentMode: ProfileMode;
  onSelectMode: (mode: ProfileMode) => void;
  onRefreshMetrics: () => void;
  isProbing?: boolean;
  screensaverTimeoutSec?: number;
  onChangeScreensaverTimeout?: (sec: number) => void;
  onLaunchScreensaver?: () => void;
}

export const HardwareDiagnosticsModal: React.FC<HardwareDiagnosticsModalProps> = ({
  isOpen,
  onClose,
  metrics,
  currentMode,
  onSelectMode,
  onRefreshMetrics,
  isProbing = false,
  screensaverTimeoutSec = 60,
  onChangeScreensaverTimeout,
  onLaunchScreensaver,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white dark:bg-zinc-900 border-2 border-zinc-900 dark:border-zinc-700 rounded-2xl shadow-2xl p-6 sm:p-8 text-zinc-950 dark:text-zinc-100 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-300 dark:border-zinc-800 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/15 border border-cyan-600/30 dark:border-cyan-500/30 text-cyan-800 dark:text-cyan-400">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                Hardware & RAM Detector
              </h2>
              <p className="text-xs text-cyan-800 dark:text-cyan-400 font-mono uppercase tracking-wider">
                TV Hardware Classification & Display Protection
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                soundFx.playSelect();
                onRefreshMetrics();
              }}
              disabled={isProbing}
              className="px-3 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors border border-zinc-300 dark:border-zinc-700 flex items-center gap-1.5 text-xs font-mono font-bold disabled:opacity-60"
              title="Re-probe Hardware"
              aria-label="Re-probe Hardware"
            >
              <RefreshCw className={`w-4 h-4 ${isProbing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isProbing ? 'Probing...' : 'Re-probe'}</span>
            </button>
            <button
              onClick={() => {
                soundFx.playBack();
                onClose();
              }}
              className="p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors border border-zinc-300 dark:border-zinc-700"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1.5 text-sm">
          {/* Primary Telemetry Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 text-xs mb-1">
                <HardDrive className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>System RAM</span>
              </div>
              <div className="text-2xl font-bold font-mono text-zinc-950 dark:text-zinc-100 tabular-nums">
                {metrics.totalRamGb}
                {metrics.ramIsCapped ? '+' : ''} GB
              </div>
              <span className={`text-[10px] font-mono ${metrics.totalRamGb < 3 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {metrics.ramSource === 'deviceMemory'
                  ? metrics.ramIsCapped
                    ? 'Browser API (8GB Privacy Cap)'
                    : 'DeviceMemory API'
                  : metrics.ramSource === 'heapEstimate'
                    ? 'JS Heap Estimate'
                    : 'Privacy-Safe Estimate'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 text-xs mb-1">
                <Cpu className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
                <span>CPU Logical Cores</span>
              </div>
              <div className="text-2xl font-bold font-mono text-zinc-950 dark:text-zinc-100 tabular-nums">
                {metrics.cpuCores} Cores
              </div>
              <span className={`text-[10px] font-mono ${metrics.cpuCores <= 4 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {metrics.cpuCores <= 4 ? 'Low/Mid SOC (<=4)' : 'Multi-Core SOC'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 text-xs mb-1">
                <Monitor className="w-4 h-4 text-purple-700 dark:text-purple-400" />
                <span>Display Canvas</span>
              </div>
              <div className="text-lg font-bold font-mono text-zinc-950 dark:text-zinc-100 truncate tabular-nums">
                {metrics.physicalRes}
              </div>
              <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400 block truncate">
                CSS {metrics.screenRes} · {metrics.devicePixelRatio}x DPR
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 text-xs mb-1">
                <Zap className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <span>Hardware Profile</span>
              </div>
              <div className="text-sm font-bold font-mono text-amber-700 dark:text-amber-400 uppercase truncate">
                {metrics.detectedProfile}
              </div>
              <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-400">
                {metrics.isLowSpec ? 'Legacy TV Profile' : 'Modern 4K Profile'}
              </span>
            </div>
          </div>

          {/* Secondary Telemetry Row: Refresh Rate, GPU Acceleration, Runtime */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Panel Refresh</span>
                </div>
                <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {metrics.fps} Hz
                </div>
              </div>
              <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 shrink-0">
                {metrics.fpsMeasured ? 'Live rAF' : 'Nominal'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400 flex items-center justify-between gap-1">
                <span>GPU Renderer</span>
                <span className={metrics.softwareGpu ? 'text-amber-700 dark:text-amber-400 font-bold' : 'text-emerald-700 dark:text-emerald-400 font-bold'}>
                  {metrics.softwareGpu ? 'Software' : 'Hardware'}
                </span>
              </div>
              <div className="text-xs font-mono font-semibold text-zinc-950 dark:text-zinc-100 mt-0.5 truncate" title={metrics.gpuRenderer || 'WebGL Unavailable'}>
                {metrics.gpuRenderer || 'WebGL Disabled'}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-800">
              <div className="text-[11px] font-mono text-zinc-600 dark:text-zinc-400">
                Runtime & Network
              </div>
              <div className="text-xs font-mono font-semibold text-zinc-950 dark:text-zinc-100 mt-0.5 truncate">
                {metrics.platformLabel}
                {metrics.networkType ? ` · ${metrics.networkType.toUpperCase()}` : ''}
              </div>
            </div>
          </div>

          {/* Classification Decision Breakdown */}
          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              {metrics.isLowSpec ? (
                <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              ) : (
                <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              )}
              <span>Auto-Classification Decision ({metrics.detectedProfile})</span>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-mono text-zinc-700 dark:text-zinc-300">
              {metrics.classificationReasons.map((reason, idx) => (
                <li key={idx} className="flex items-center gap-1.5">
                  <span className={metrics.isLowSpec ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                    •
                  </span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* OLED / CRT Burn-In Screensaver Timeout Config */}
          {onChangeScreensaverTimeout && (
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-zinc-950 dark:text-zinc-200 font-semibold">
                  <Monitor className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  <span>OLED / Plasma Burn-In Screensaver (Pixel-Shift)</span>
                </div>
                {onLaunchScreensaver && (
                  <button
                    onClick={() => {
                      soundFx.playSelect();
                      onClose();
                      onLaunchScreensaver();
                    }}
                    className="px-3 py-1 rounded-lg bg-zinc-950 text-white dark:bg-amber-400 dark:text-zinc-950 text-xs font-mono font-bold hover:opacity-90"
                  >
                    Preview Now [B]
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2 font-mono text-xs">
                {[
                  { label: '30s', val: 30 },
                  { label: '60s', val: 60 },
                  { label: '2m', val: 120 },
                  { label: '5m', val: 300 },
                  { label: 'Off', val: 0 },
                ].map((opt) => {
                  const active = screensaverTimeoutSec === opt.val;
                  return (
                    <button
                      key={opt.val}
                      onClick={() => {
                        soundFx.playFocus();
                        onChangeScreensaverTimeout(opt.val);
                      }}
                      className={`py-2 rounded-lg border font-bold transition-colors ${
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
          )}

          {/* Profile Selector Controls */}
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-300 dark:border-zinc-800">
            <div className="flex items-center gap-2 text-zinc-950 dark:text-zinc-200 font-semibold mb-3">
              <SlidersHorizontal className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Television Experience Profile Override (SharedPreferences)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  soundFx.playToggleMode();
                  onSelectMode('AUTO');
                }}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  currentMode === 'AUTO'
                    ? 'border-zinc-950 bg-white text-zinc-950 dark:border-amber-500 dark:bg-amber-500/10 dark:text-white'
                    : 'border-zinc-300 bg-white/60 hover:bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs uppercase tracking-wider">AUTO</span>
                  {currentMode === 'AUTO' && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight">
                  setManualProfileOverride(this, &quot;AUTO&quot;) — auto-classifies from RAM (&lt;3GB) and cores.
                </p>
              </button>

              <button
                onClick={() => {
                  soundFx.playToggleMode();
                  onSelectMode('LEGACY');
                }}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  currentMode === 'LEGACY'
                    ? 'border-zinc-950 bg-white text-zinc-950 dark:border-amber-500 dark:bg-amber-500/10 dark:text-white'
                    : 'border-zinc-300 bg-white/60 hover:bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs uppercase tracking-wider">LEGACY (LITE)</span>
                  {currentMode === 'LEGACY' && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight">
                  setManualProfileOverride(this, &quot;LEGACY&quot;) — forces low-resource text layouts and zero animations.
                </p>
              </button>

              <button
                onClick={() => {
                  soundFx.playToggleMode();
                  onSelectMode('MODERN');
                }}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  currentMode === 'MODERN'
                    ? 'border-zinc-950 bg-white text-zinc-950 dark:border-amber-500 dark:bg-amber-500/10 dark:text-white'
                    : 'border-zinc-300 bg-white/60 hover:bg-zinc-100 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs uppercase tracking-wider">MODERN (RICH)</span>
                  {currentMode === 'MODERN' && <Check className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
                </div>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight">
                  setManualProfileOverride(this, &quot;MODERN&quot;) — forces 4K animations, ambient glow, and video previews.
                </p>
              </button>
            </div>
          </div>

          {/* Reference Android TV Item Focus Selector (tv_item_selector.xml) */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-white font-bold flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-white rounded-xs inline-block" />
                TV Item Focus Selector (res/drawable/tv_item_selector.xml)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">State Focused / Pressed</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed">
{`<?xml version="1.0" encoding="utf-8"?>
<selector xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- When the TV remote highlighted/focused on the item -->
    <item android:state_focused="true" android:drawable="@android:color/white" />
    <!-- When clicked -->
    <item android:state_pressed="true" android:drawable="@android:color/white" />
    <!-- Default state -->
    <item android:drawable="@android:color/transparent" />
</selector>`}
            </pre>
          </div>

          {/* Reference Android TV XML Layout Source (activity_main.xml) */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
                Android TV XML Layout (res/layout/activity_main.xml)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">25% Menu / 75% Content Frame</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-48">
{`<?xml version="1.0" encoding="utf-8"?>
<LinearLayout 
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="horizontal"
    android:background="#000000"> <!-- Pure black background saves energy on older panels -->

    <!-- Left Side: Navigation Menu (25% Width) -->
    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="0.25"
        android:orientation="vertical"
        android:background="#111111"
        android:padding="16dp">

        <TextView
            android:id="@+id/menuTitle"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="NewsRule"
            android:textColor="#FFFFFF"
            android:textSize="24sp"
            android:textStyle="bold"
            android:layout_marginBottom="24dp"/>

        <androidx.recyclerview.widget.RecyclerView
            android:id="@+id/categoryRecyclerView"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:focusable="true"
            android:clickable="true"/>
    </LinearLayout>

    <!-- Right Side: Content Display Panel (75% Width) -->
    <FrameLayout
        android:id="@+id/contentFrame"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="0.75"
        android:padding="24dp">

        <TextView
            android:id="@+id/newsSummaryText"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="Select a category to view rules-based summaries."
            android:textColor="#CCCCCC"
            android:textSize="18sp" />
    </FrameLayout>
</LinearLayout>`}
            </pre>
          </div>

          {/* Reference Android Weather Assistant XML Layout */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
                Weather Assistant Layout (res/layout/layout_weather.xml)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">72sp Temp / 24sp Condition / 18sp Brief</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-56">
{`<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="32dp">

    <!-- Temperature Display -->
    <TextView
        android:id="@+id/weatherTempText"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="--°C"
        android:textSize="72sp"
        android:textStyle="bold"
        android:textColor="#FFFFFF"/>

    <!-- Condition Subtitle -->
    <TextView
        android:id="@+id/weatherConditionText"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Loading Forecast..."
        android:textSize="24sp"
        android:textColor="#CCCCCC"
        android:layout_marginBottom="24dp"/>

    <!-- Bulleted AI Forecast Brief -->
    <TextView
        android:id="@+id/weatherBriefText"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="• Checking local conditions..."
        android:textSize="18sp"
        android:textColor="#EAEAEA"
        android:lineSpacingExtra="8dp"/>
</LinearLayout>`}
            </pre>
          </div>

          {/* Reference Android HardwareDetector Source */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold">
                HardwareDetector Reference (Java)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">Android SDK 26+</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-56">
{`package com.newsrule.app;

import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

public class HardwareDetector {

    public enum DeviceProfile {
        LEGACY_LITE,
        MODERN_RICH
    }

    private static final String PREFS_NAME = "NewsRuleSettings";
    private static final String KEY_OVERRIDE_PROFILE = "override_hardware_profile";

    public static DeviceProfile detectDevicePerformance(Context context) {
        // 1. Check for manual user override first
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String manualPreference = prefs.getString(KEY_OVERRIDE_PROFILE, "AUTO");

        if (manualPreference.equals("LEGACY")) {
            return DeviceProfile.LEGACY_LITE;
        } else if (manualPreference.equals("MODERN")) {
            return DeviceProfile.MODERN_RICH;
        }

        // 2. Fallback to Automatic Detection if preference is set to "AUTO"
        ActivityManager activityManager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
        
        if (activityManager != null) {
            activityManager.getMemoryInfo(memoryInfo);
        }
        
        long totalRamInBytes = memoryInfo.totalMem;
        long totalRamInGb = totalRamInBytes / (1024 * 1024 * 1024);
        int cpuCores = Runtime.getRuntime().availableProcessors();
        int sdkVersion = Build.VERSION.SDK_INT;

        if (totalRamInGb < 3 || cpuCores <= 4 || sdkVersion < Build.VERSION_CODES.O) {
            return DeviceProfile.LEGACY_LITE;
        } else {
            return DeviceProfile.MODERN_RICH;
        }
    }

    // Call this method from your Settings menu when a button or switch is pressed
    public static void setManualProfileOverride(Context context, String value) {
        // Value options: "AUTO", "LEGACY", or "MODERN"
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_OVERRIDE_PROFILE, value).apply();
    }
}`}
            </pre>
          </div>

          {/* Reference Android AIStudioClient Source (Gemini Summarizer) */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-purple-400 font-bold">
                AIStudioClient Reference (Java & Gemini AI)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">fetchSummarizedNews</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-56">
{`package com.newsrule.app;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;

public class AIStudioClient {
    public static void fetchSummarizedNews(Context context, String category, NewsCallback callback) {
        HardwareDetector.DeviceProfile profile = HardwareDetector.detectDevicePerformance(context);
        final boolean isLegacy = (profile == HardwareDetector.DeviceProfile.LEGACY_LITE);

        String systemInstruction = "You are NewsRule, a strict text aggregator. Return a JSON array of recent news for category: " + category + ". "
                + "Each item must have 'title' and 'summary' (max 3 punchy bullet points). "
                + (isLegacy ? "Do not include any image fields or media links." : "Include an 'imageUrl' field with a valid thumbnail link.");
    }
}`}
            </pre>
          </div>

          {/* Reference Android TV Language Select XML Layout */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold">
                Language Dialog (res/layout/dialog_language_select.xml)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">English / Azərbaycanca / Русский</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-56">
{`<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:padding="24dp"
    android:background="#111111">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Select Language / Dil Seçimi / Выберите язык"
        android:textColor="#FFFFFF"
        android:textSize="20sp"
        android:textStyle="bold"
        android:layout_marginBottom="16dp"/>

    <Button android:id="@+id/btnLangEn" android:text="English" android:focusable="true" android:layout_marginBottom="8dp"/>
    <Button android:id="@+id/btnLangAz" android:text="Azərbaycan" android:focusable="true" android:layout_marginBottom="8dp"/>
    <Button android:id="@+id/btnLangRu" android:text="Русский" android:focusable="true"/>
</LinearLayout>`}
            </pre>
          </div>

          {/* Reference Google Play Review Manager */}
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold">
                Google Play Core ReviewManager (MainActivity.java)
              </span>
              <span className="text-[10px] font-mono text-zinc-500">ReviewManagerFactory</span>
            </div>
            <pre className="font-mono text-xs bg-zinc-900/90 text-zinc-300 p-3 rounded-lg overflow-x-auto border border-zinc-800 leading-relaxed max-h-56">
{`ReviewManager reviewManager = ReviewManagerFactory.create(this);
Task<ReviewInfo> request = reviewManager.requestReviewFlow();
request.addOnCompleteListener(task -> {
    if (task.isSuccessful()) {
        reviewInfo = task.getResult();
    }
});

public void showGooglePlayReviewPopup() {
    if (reviewInfo != null) {
        reviewManager.launchReviewFlow(this, reviewInfo);
    }
}`}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-zinc-300 dark:border-zinc-800 pt-4 mt-4 flex items-center justify-between">
          <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono">
            Active Mode:{' '}
            <strong className="text-zinc-950 dark:text-zinc-100">{currentMode}</strong>
            {currentMode === 'AUTO' && (
              <span className="ml-1.5 text-amber-700 dark:text-amber-400">
                → {metrics.detectedProfile}
              </span>
            )}
          </div>
          <button
            onClick={() => {
              soundFx.playBack();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 text-xs font-semibold"
          >
            Done [Esc]
          </button>
        </div>
      </div>
    </div>
  );
};
