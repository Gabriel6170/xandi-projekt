import { STORAGE_KEYS } from '../constants';
import type { SoundEvent } from '../types';

interface ChordBar {
  bassRootHz: number;
  arpHz: number[];
}

// 4-bar Neon Synthwave progression: Am -> Fmaj7 -> C -> G
const SYNTHWAVE_BARS: readonly ChordBar[] = [
  { bassRootHz: 55.0, arpHz: [220.0, 261.63, 329.63, 392.0] }, // Am7
  { bassRootHz: 43.65, arpHz: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
  { bassRootHz: 65.41, arpHz: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
  { bassRootHz: 49.0, arpHz: [196.0, 246.94, 293.66, 392.0] }, // G
];

const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 0];
const BPM = 122;
const SIXTEENTH_SEC = 60 / BPM / 4; // ~0.123s
const LOOKAHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 45;

function readBoolStorage(key: string, defaultValue: boolean): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaultValue;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return defaultValue;
    if (raw === 'true' || raw === '1') return true;
    if (raw === 'false' || raw === '0') return false;
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

function writeBoolStorage(key: string, value: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value ? 'true' : 'false');
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted: boolean;
  private musicEnabled: boolean;
  private playing = false;
  private disposed = false;

  private musicTimerId: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  constructor() {
    this.muted = readBoolStorage(STORAGE_KEYS.muted, false);
    this.musicEnabled = readBoolStorage(STORAGE_KEYS.musicEnabled, true);
  }

  public unlock(): void {
    if (this.disposed) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {
          // Autoplay blocked or headless audio unavailable.
        });
      }
      this.syncMusicLoop();
    } catch {
      // Gracefully ignore blocked/unsupported Web Audio APIs.
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    writeBoolStorage(STORAGE_KEYS.muted, muted);
    this.updateGainLevels();
    this.syncMusicLoop();
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    writeBoolStorage(STORAGE_KEYS.musicEnabled, enabled);
    this.updateGainLevels();
    this.syncMusicLoop();
  }

  public setPlaying(playing: boolean): void {
    this.playing = playing;
    this.syncMusicLoop();
  }

  public play(event: SoundEvent): void {
    if (this.disposed || this.muted) return;
    try {
      const ctx = this.ctx;
      const out = this.sfxGain;
      if (!ctx || !out || ctx.state !== 'running') return;

      const t = ctx.currentTime;
      switch (event) {
        case 'kiss':
          this.playKiss(ctx, out, t, false);
          break;
        case 'doubleKiss':
          this.playKiss(ctx, out, t, true);
          break;
        case 'romanceStart':
          this.playRomanceStart(ctx, out, t);
          break;
        case 'tigerMount':
          this.playTigerMount(ctx, out, t);
          break;
        case 'tigerDismount':
          this.playTigerDismount(ctx, out, t);
          break;
        case 'tigerBoostStep':
          this.playTigerBoostStep(ctx, out, t);
          break;
        case 'spearZap':
          this.playSpearZap(ctx, out, t);
          break;
        case 'tigerKO':
          this.playTigerKO(ctx, out, t);
          break;
        case 'slapBonk':
          this.playSlapBonk(ctx, out, t);
          break;
        case 'powerUp':
          this.playPowerUp(ctx, out, t);
          break;
        case 'hurt':
          this.playHurt(ctx, out, t);
          break;
        case 'levelClear':
          this.playLevelClear(ctx, out, t);
          break;
        case 'gameOver':
          this.playGameOver(ctx, out, t);
          break;
        case 'uiClick':
          this.playUiClick(ctx, out, t);
          break;
        case 'timerTick':
          this.playTimerTick(ctx, out, t);
          break;
      }
    } catch {
      // Never let audio errors interrupt gameplay.
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.playing = false;
    this.stopMusicLoop();

    if (this.ctx) {
      try {
        void this.ctx.close().catch(() => {});
      } catch {
        // Ignore close errors.
      }
      this.ctx = null;
    }
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.noiseBuffer = null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    const sfxGain = ctx.createGain();
    const musicGain = ctx.createGain();

    sfxGain.gain.value = 0.72;
    musicGain.gain.value = this.musicEnabled && !this.muted ? 0.24 : 0.0;
    masterGain.gain.value = this.muted ? 0.0 : 0.85;

    sfxGain.connect(masterGain);
    musicGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.sfxGain = sfxGain;
    this.musicGain = musicGain;
    this.noiseBuffer = this.createNoiseBuffer(ctx);

    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.6));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private updateGainLevels(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : 0.85, now, 0.02);
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(
      this.musicEnabled && !this.muted ? 0.24 : 0.0,
      now,
      0.04,
    );
  }

  private syncMusicLoop(): void {
    const shouldPlay =
      !this.disposed &&
      this.playing &&
      this.musicEnabled &&
      !this.muted &&
      this.ctx !== null &&
      this.ctx.state === 'running';

    if (shouldPlay && this.musicTimerId === null) {
      if (this.ctx) {
        this.nextStepTime = Math.max(this.ctx.currentTime + 0.05, this.nextStepTime);
      }
      this.musicTimerId = setInterval(() => {
        this.scheduleMusic();
      }, SCHEDULER_INTERVAL_MS);
    } else if (!shouldPlay && this.musicTimerId !== null) {
      this.stopMusicLoop();
    }
  }

  private stopMusicLoop(): void {
    if (this.musicTimerId !== null) {
      clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  private scheduleMusic(): void {
    if (this.disposed || !this.ctx || !this.musicGain) return;
    if (!this.playing || !this.musicEnabled || this.muted || this.ctx.state !== 'running') {
      this.stopMusicLoop();
      return;
    }

    const now = this.ctx.currentTime;
    if (this.nextStepTime < now - 0.15) {
      this.nextStepTime = now + 0.03;
    }

    while (this.nextStepTime < now + LOOKAHEAD_SEC) {
      this.scheduleStep(this.ctx, this.musicGain, this.stepIndex, this.nextStepTime);
      this.nextStepTime += SIXTEENTH_SEC;
      this.stepIndex = (this.stepIndex + 1) % (SYNTHWAVE_BARS.length * 16);
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    out: AudioNode,
    step: number,
    time: number,
  ): void {
    const barIdx = Math.floor(step / 16) % SYNTHWAVE_BARS.length;
    const stepInBar = step % 16;
    const bar = SYNTHWAVE_BARS[barIdx];

    // Driving 8th-note synthwave bassline
    if (stepInBar % 2 === 0) {
      const octaveBoost = stepInBar % 4 === 2 ? 2 : 1;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bar.bassRootHz * octaveBoost, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, time);
      filter.frequency.exponentialRampToValueAtTime(190, time + SIXTEENTH_SEC * 1.7);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.32, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + SIXTEENTH_SEC * 1.75);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      osc.start(time);
      osc.stop(time + SIXTEENTH_SEC * 1.85);
    }

    // Sparkling 16th-note neon arpeggio
    const arpIdx = ARP_PATTERN[stepInBar];
    const arpOsc = ctx.createOscillator();
    const arpGain = ctx.createGain();
    const noteHz = bar.arpHz[arpIdx] * (stepInBar >= 12 ? 2 : 1);

    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(noteHz, time);

    arpGain.gain.setValueAtTime(0.001, time);
    arpGain.gain.linearRampToValueAtTime(0.11, time + 0.006);
    arpGain.gain.exponentialRampToValueAtTime(0.001, time + SIXTEENTH_SEC * 0.92);

    arpOsc.connect(arpGain);
    arpGain.connect(out);
    arpOsc.start(time);
    arpOsc.stop(time + SIXTEENTH_SEC * 0.98);

    // Warm four-on-the-floor kick
    if (stepInBar % 4 === 0) {
      const kick = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, time);
      kick.frequency.exponentialRampToValueAtTime(42, time + 0.11);

      kickGain.gain.setValueAtTime(0.45, time);
      kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

      kick.connect(kickGain);
      kickGain.connect(out);
      kick.start(time);
      kick.stop(time + 0.14);
    }

    // Subtle crisp off-beat hi-hat
    if (stepInBar % 4 === 2 && this.noiseBuffer) {
      const hat = ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6800, time);
      const hatGain = ctx.createGain();
      hatGain.gain.setValueAtTime(0.075, time);
      hatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

      hat.connect(hp);
      hp.connect(hatGain);
      hatGain.connect(out);
      hat.start(time);
      hat.stop(time + 0.05);
    }
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    attack = 0.008,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), startTime);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0008, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    peakGain: number,
    q = 1.5,
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), startTime + duration);
    }
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private playKiss(ctx: AudioContext, out: AudioNode, t: number, isDouble: boolean): void {
    // Classic juicy cartoon "mwah!" chirp + lip-smack pop + sparkle
    this.playTone(ctx, out, 'sine', 340, 980, t, 0.09, 0.32, 0.006);
    this.playNoise(ctx, out, t + 0.05, 0.06, 'bandpass', 2600, 1200, 0.24, 3.0);
    this.playTone(ctx, out, 'triangle', 1046.5, 1318.5, t + 0.07, 0.14, 0.18);

    if (isDouble) {
      // Celebratory second smooch + sparkling major triad
      const t2 = t + 0.11;
      this.playTone(ctx, out, 'sine', 440, 1280, t2, 0.1, 0.34, 0.006);
      this.playNoise(ctx, out, t2 + 0.055, 0.065, 'bandpass', 3100, 1500, 0.25, 3.0);
      this.playTone(ctx, out, 'triangle', 523.25, 523.25, t + 0.16, 0.28, 0.16);
      this.playTone(ctx, out, 'triangle', 659.25, 659.25, t + 0.19, 0.28, 0.16);
      this.playTone(ctx, out, 'triangle', 783.99, 783.99, t + 0.22, 0.3, 0.16);
      this.playTone(ctx, out, 'sine', 1046.5, 1046.5, t + 0.26, 0.34, 0.18);
    }
  }

  private playRomanceStart(ctx: AudioContext, out: AudioNode, t: number): void {
    // Dreamy twinkling heart arpeggio
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((hz, i) => {
      this.playTone(ctx, out, 'sine', hz, hz * 1.01, t + i * 0.055, 0.26, 0.13, 0.012);
    });
  }

  private playTigerMount(ctx: AudioContext, out: AudioNode, t: number): void {
    // Heroic saddle-up whoosh + playful tiger purr-growl
    this.playTone(ctx, out, 'triangle', 190, 520, t, 0.15, 0.26);
    this.playTone(ctx, out, 'square', 392, 587.33, t + 0.08, 0.14, 0.15);
    this.playTone(ctx, out, 'sawtooth', 95, 145, t + 0.02, 0.2, 0.12);
  }

  private playTigerDismount(ctx: AudioContext, out: AudioNode, t: number): void {
    // Bouncy downward spring "boing-plop"
    this.playTone(ctx, out, 'sine', 520, 175, t, 0.16, 0.24);
    this.playTone(ctx, out, 'triangle', 260, 195, t + 0.09, 0.12, 0.16);
  }

  private playTigerBoostStep(ctx: AudioContext, out: AudioNode, t: number): void {
    // Frantic cartoon scurry bongo tick with slight random pitch jitter
    const jitter = 0.88 + Math.random() * 0.28;
    this.playTone(ctx, out, 'triangle', 210 * jitter, 90 * jitter, t, 0.048, 0.14, 0.003);
    this.playNoise(ctx, out, t, 0.025, 'highpass', 3000, 1800, 0.06, 1.0);
  }

  private playSpearZap(ctx: AudioContext, out: AudioNode, t: number): void {
    // Sharp electric laser/taser buzz
    this.playTone(ctx, out, 'sawtooth', 1480, 190, t, 0.18, 0.22, 0.004);
    this.playTone(ctx, out, 'square', 920, 140, t + 0.02, 0.16, 0.12, 0.004);
    this.playNoise(ctx, out, t, 0.12, 'bandpass', 4200, 900, 0.18, 2.2);
  }

  private playTigerKO(ctx: AudioContext, out: AudioNode, t: number): void {
    // Comedy cartoon "BONK!" + spinning dizzy slide whistle
    this.playTone(ctx, out, 'triangle', 320, 88, t, 0.12, 0.36, 0.003);
    this.playNoise(ctx, out, t, 0.08, 'bandpass', 1800, 600, 0.22, 2.0);
    // Dizzy wobble
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.56);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(16, t + 0.09);
    lfoGain.gain.setValueAtTime(55, t + 0.09);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, t + 0.09);
    gain.gain.linearRampToValueAtTime(0.2, t + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.58);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t + 0.09);
    lfo.start(t + 0.09);
    osc.stop(t + 0.6);
    lfo.stop(t + 0.6);
  }

  private playSlapBonk(ctx: AudioContext, out: AudioNode, t: number): void {
    // Snappy comedic slap/whack
    this.playNoise(ctx, out, t, 0.065, 'highpass', 1600, 4200, 0.32, 1.4);
    this.playTone(ctx, out, 'triangle', 460, 120, t, 0.085, 0.3, 0.002);
  }

  private playPowerUp(ctx: AudioContext, out: AudioNode, t: number): void {
    // Bright arcade coin/power-up arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this.playTone(ctx, out, 'square', hz, hz * 1.02, t + i * 0.055, 0.11, 0.13, 0.005);
    });
  }

  private playHurt(ctx: AudioContext, out: AudioNode, t: number): void {
    // Crunchy descending retro buzz-thud
    this.playTone(ctx, out, 'sawtooth', 260, 62, t, 0.24, 0.3, 0.004);
    this.playTone(ctx, out, 'square', 180, 48, t + 0.03, 0.22, 0.18, 0.004);
    this.playNoise(ctx, out, t, 0.15, 'lowpass', 1400, 220, 0.26, 1.2);
  }

  private playLevelClear(ctx: AudioContext, out: AudioNode, t: number): void {
    // Upbeat triumphant retro fanfare
    const melody: Array<[number, number, number]> = [
      [523.25, 0.0, 0.11], // C5
      [659.25, 0.1, 0.11], // E5
      [783.99, 0.2, 0.11], // G5
      [1046.5, 0.31, 0.38], // C6
      [783.99, 0.31, 0.38], // G5 harmony
      [1318.5, 0.44, 0.42], // E6 shine
    ];
    for (const [hz, offset, dur] of melody) {
      this.playTone(ctx, out, 'square', hz, hz, t + offset, dur, 0.14, 0.008);
      this.playTone(ctx, out, 'triangle', hz * 0.5, hz * 0.5, t + offset, dur, 0.12, 0.008);
    }
  }

  private playGameOver(ctx: AudioContext, out: AudioNode, t: number): void {
    // Classic sad-funny "wah-wah-wah-waaah" arcade downturn
    const steps: Array<[number, number, number, number]> = [
      [392.0, 369.99, 0.0, 0.22],
      [369.99, 349.23, 0.22, 0.22],
      [349.23, 329.63, 0.44, 0.22],
      [329.63, 246.94, 0.66, 0.55],
    ];
    for (const [f0, f1, offset, dur] of steps) {
      this.playTone(ctx, out, 'sawtooth', f0, f1, t + offset, dur, 0.16, 0.015);
      this.playTone(ctx, out, 'triangle', f0 * 0.5, f1 * 0.5, t + offset, dur, 0.12, 0.015);
    }
  }

  private playUiClick(ctx: AudioContext, out: AudioNode, t: number): void {
    this.playTone(ctx, out, 'triangle', 740, 980, t, 0.045, 0.18, 0.003);
  }

  private playTimerTick(ctx: AudioContext, out: AudioNode, t: number): void {
    this.playTone(ctx, out, 'triangle', 980, 620, t, 0.055, 0.22, 0.003);
  }
}
