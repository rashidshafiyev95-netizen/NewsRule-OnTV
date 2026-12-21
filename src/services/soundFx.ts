/**
 * Web Audio API synthesizer for TV remote sound effects.
 * Generates tactile clicks, chimes, and alerts with zero network latency.
 */
class SoundService {
  private ctx: AudioContext | null = null;
  private startupCleanup: (() => void) | null = null;
  private setupMusicCleanup: (() => void) | null = null;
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
      this.stopSetupMusic();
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

  /**
   * Plays a calm, serene looping ambient music bed for the first-time setup screen:
   * warm low-pass filtered Cmaj9 -> Am9 -> Fmaj7 -> G6sus4 pad with soft bell shimmer.
   * Returns true if playback started and audio context is running.
   */
  public async startSetupMusic(): Promise<boolean> {
    if (!this.enabled) return false;
    try {
      this.stopSetupMusic();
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

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(1, now + 1.4);

      const masterFilter = ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.setValueAtTime(620, now);
      masterFilter.Q.setValueAtTime(0.5, now);

      masterFilter.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Gentle 4-chord calm progression (each chord plays 6s)
      const chords: Array<{ pad: number[]; shimmer: number[] }> = [
        { pad: [130.81, 196.0, 246.94, 293.66], shimmer: [523.25, 659.25] }, // Cmaj9
        { pad: [110.0, 164.81, 196.0, 246.94], shimmer: [493.88, 587.33] }, // Am9
        { pad: [87.31, 130.81, 174.61, 220.0], shimmer: [440.0, 523.25] }, // Fmaj7
        { pad: [98.0, 146.83, 196.0, 261.63], shimmer: [392.0, 587.33] }, // G6sus4
      ];

      let chordIndex = 0;
      let stopped = false;
      const activeOscs = new Set<OscillatorNode>();

      const playNextChord = () => {
        if (stopped || ctx.state !== 'running') return;
        const t = ctx.currentTime;
        const chord = chords[chordIndex % chords.length];
        chordIndex += 1;

        // Soft warm pad tones
        chord.pad.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = i === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, t);

          const peak = i === 0 ? 0.032 : 0.015;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(peak, t + 1.8);
          gain.gain.setValueAtTime(peak * 0.9, t + 4.4);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 6.8);

          osc.connect(gain);
          gain.connect(masterFilter);
          activeOscs.add(osc);
          osc.onended = () => {
            activeOscs.delete(osc);
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {
              // Ignore disconnect errors
            }
          };
          osc.start(t);
          osc.stop(t + 6.9);
        });

        // Delicate ambient bell shimmer notes
        chord.shimmer.forEach((freq, idx) => {
          const startAt = t + 1.2 + idx * 2.1;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, startAt);

          gain.gain.setValueAtTime(0.0001, startAt);
          gain.gain.linearRampToValueAtTime(0.016, startAt + 0.14);
          gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 3.2);

          osc.connect(gain);
          gain.connect(masterFilter);
          activeOscs.add(osc);
          osc.onended = () => {
            activeOscs.delete(osc);
            try {
              osc.disconnect();
              gain.disconnect();
            } catch {
              // Ignore disconnect errors
            }
          };
          osc.start(startAt);
          osc.stop(startAt + 3.3);
        });
      };

      playNextChord();
      const loopTimer = setInterval(playNextChord, 6000);

      let cleaned = false;
      this.setupMusicCleanup = () => {
        if (cleaned) return;
        cleaned = true;
        stopped = true;
        clearInterval(loopTimer);
        try {
          const stopAt = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(stopAt);
          masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), stopAt);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.7);
          setTimeout(() => {
            activeOscs.forEach((osc) => {
              try {
                osc.stop();
                osc.disconnect();
              } catch {
                // Ignore already stopped
              }
            });
            activeOscs.clear();
            try {
              masterFilter.disconnect();
              masterGain.disconnect();
            } catch {
              // Ignore disconnect
            }
          }, 760);
        } catch {
          // Ignore cleanup errors
        }
      };

      return true;
    } catch {
      return false;
    }
  }

  public stopSetupMusic() {
    if (this.setupMusicCleanup) {
      const fn = this.setupMusicCleanup;
      this.setupMusicCleanup = null;
      fn();
    }
  }

  /**
   * Gentle ascending welcome chime played during the post-setup transition animation.
   */
  public playSetupCompleteChime() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const notes = [
        { freq: 261.63, delay: 0.0, dur: 1.4 }, // C4
        { freq: 329.63, delay: 0.14, dur: 1.5 }, // E4
        { freq: 392.0, delay: 0.28, dur: 1.6 }, // G4
        { freq: 523.25, delay: 0.45, dur: 2.0 }, // C5
      ];
      notes.forEach(({ freq, delay, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + delay);

        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.linearRampToValueAtTime(0.045, now + delay + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.05);
      });
    } catch {
      // Audio autoplay fallback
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
