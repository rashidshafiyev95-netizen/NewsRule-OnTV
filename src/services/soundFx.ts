/**
 * Web Audio API synthesizer for TV remote sound effects.
 * Generates tactile clicks, chimes, and alerts with zero network latency.
 */
class SoundService {
  private ctx: AudioContext | null = null;
  private startupCleanup: (() => void) | null = null;
  public enabled: boolean = (() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem('newsrule_sound_fx') !== 'false';
    } catch {
      return true;
    }
  })();

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (!val) {
      this.stopStartupAmbience();
    }
    try {
      localStorage.setItem('newsrule_sound_fx', String(val));
    } catch {
      // Storage ignore
    }
  }

  private initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        this.ctx = new AudioCtxClass();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  /**
   * Starts a calm, warm low-pass filtered brown-noise bed paired with a soft
   * 3-note broadcast pad for the startup screen. Returns true if playback is active.
   */
  public async startStartupAmbience(): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      this.stopStartupAmbience();
      this.initCtx();
      if (!this.ctx) return false;

      if (this.ctx.state === 'suspended') {
        try {
          await this.ctx.resume();
        } catch {
          return false;
        }
      }

      if (this.ctx.state !== 'running') {
        return false;
      }

      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Master gain for smooth fade-in and fade-out
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(1, now + 0.8);
      masterGain.connect(ctx.destination);

      // 1. Warm brown-noise studio air (3s seamless loop)
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        output[i] = lastOut * 2.8;
      }
      // Crossfade loop seam for click-free repetition
      const fadeSamples = Math.min(2048, Math.floor(bufferSize * 0.05));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        output[i] = output[i] * t + output[bufferSize - fadeSamples + i] * (1 - t);
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(340, now);
      lowpass.Q.setValueAtTime(0.65, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.055, now + 1.0);

      noiseSource.connect(lowpass);
      lowpass.connect(noiseGain);
      noiseGain.connect(masterGain);
      noiseSource.start(now);

      // 2. Soft calm broadcast harmonic chime (C4 -> G4 -> D5)
      const notes = [
        { freq: 261.63, delay: 0.12, dur: 2.6 },
        { freq: 392.0, delay: 0.48, dur: 2.4 },
        { freq: 587.33, delay: 0.88, dur: 2.2 },
      ];
      const oscs: OscillatorNode[] = [];

      notes.forEach(({ freq, delay, dur }) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + delay);

        oscGain.gain.setValueAtTime(0.0001, now + delay);
        oscGain.gain.linearRampToValueAtTime(0.022, now + delay + 0.25);
        oscGain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

        osc.connect(oscGain);
        oscGain.connect(masterGain);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.05);
        oscs.push(osc);
      });

      let cleaned = false;
      this.startupCleanup = () => {
        if (cleaned) return;
        cleaned = true;
        try {
          const stopAt = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(stopAt);
          masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), stopAt);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.35);
          setTimeout(() => {
            try {
              noiseSource.stop();
              noiseSource.disconnect();
            } catch {
              // Ignore already stopped
            }
            oscs.forEach((o) => {
              try {
                o.stop();
                o.disconnect();
              } catch {
                // Ignore already stopped
              }
            });
            try {
              masterGain.disconnect();
            } catch {
              // Ignore disconnect
            }
          }, 380);
        } catch {
          // Ignore cleanup errors
        }
      };

      return true;
    } catch {
      return false;
    }
  }

  public stopStartupAmbience() {
    if (this.startupCleanup) {
      const fn = this.startupCleanup;
      this.startupCleanup = null;
      fn();
    }
  }

  public playFocus() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(580, this.ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.05);
    } catch {
      // Audio autoplay policy fallback
    }
  }

  public playSelect() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, this.ctx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, this.ctx.currentTime + 0.05); // E5

      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.12);
    } catch {
      // Audio fallback
    }
  }

  public playBack() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.06);

      gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.07);
    } catch {
      // Audio fallback
    }
  }

  public playSecurityAlert() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, this.ctx.currentTime);
      osc.frequency.setValueAtTime(440, this.ctx.currentTime + 0.1);
      osc.frequency.setValueAtTime(880, this.ctx.currentTime + 0.2);

      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.3);
    } catch {
      // Audio fallback
    }
  }

  public playToggleMode() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.06, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.1);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.1);
    } catch {
      // Audio fallback
    }
  }
}

export const soundFx = new SoundService();
