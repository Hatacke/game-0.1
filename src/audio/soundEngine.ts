import type { BaseDefenseUltId, BossDefeatAnimType, SectorId, WeaponId } from '../types/game';

// Procedural Web Audio API sound engine:
// Master SFX Gain -> DynamicsCompressorNode -> destination (+ lightweight Delay reverb bus)
// Cached 1.5s white noise buffer, strict voice cap, per-event throttling, StereoPannerNode, iOS/Android unlock

export const SECTOR_ROOT_MIDI_MAP: Partial<Record<SectorId, number>> = {
  1: 38, 2: 36, 3: 40, 4: 37, 5: 41, 6: 39, 7: 43, 8: 35, 9: 42, 10: 38,
  11: 44, 12: 34, 13: 45, 14: 36, 15: 38, 16: 35, 17: 41, 18: 33, 19: 39, 20: 36,
  21: 42, 22: 40, 23: 34, 24: 37, 25: 43, 26: 41, 27: 35, 28: 38, 29: 44, 30: 36,
  31: 45, 32: 40, 33: 41, 34: 34, 35: 37, 36: 35, 37: 42, 38: 33, 39: 38, 40: 35,
  41: 40, 42: 42, 43: 37, 44: 34, 45: 41, 46: 36, 47: 43, 48: 33, 49: 37, 50: 40,
  51: 34, 52: 42, 53: 39, 54: 35, 55: 43, 56: 36, 57: 41, 58: 33, 59: 38, 60: 32,
  61: 41, 62: 37, 63: 43, 64: 35, 65: 40, 66: 34, 67: 44, 68: 36, 69: 42, 70: 33,
  71: 39, 72: 45, 73: 38, 74: 35, 75: 41, 76: 37, 77: 43, 78: 34, 79: 40, 80: 36,
  81: 42, 82: 38, 83: 44, 84: 35, 85: 41, 86: 33, 87: 39, 88: 45, 89: 37, 90: 34,
  91: 40, 92: 43, 93: 36, 94: 42, 95: 38, 96: 35, 97: 41, 98: 33, 99: 44, 100: 32,
};

interface ToneOpts {
  detune?: number;
  pan?: number;
  reverb?: number;
  lpFreq?: number;
  lpEndFreq?: number;
  hpFreq?: number;
  priority?: boolean;
}

interface NoiseOpts {
  delay?: number;
  q?: number;
  pan?: number;
  reverb?: number;
  priority?: boolean;
}

export type TurretSoundKind =
  | 'perimeter'
  | 'turret'
  | 'mortar'
  | 'laser'
  | 'cryo'
  | 'flame'
  | 'rail'
  | 'tesla'
  | 'inferno';

const MAX_VOICES = 24;
const PRIORITY_VOICE_CAP = 28;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxMasterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private sfxVolume = 0.85;
  private activeVoices = 0;
  private activeTurretVoices = 0;
  private lastEventTime = new Map<string, number>();

  private muteListeners = new Set<(muted: boolean) => void>();
  private unlockListeners = new Set<() => void>();
  private duckListeners = new Set<(durationSec: number, duckFactor: number) => void>();
  private userGestureUnlocked = false;
  private unlockInstalled = false;

  constructor() {
    this.installUnlockListeners();
  }

  installUnlockListeners() {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;

    const tryResume = () => {
      this.userGestureUnlocked = true;
      if (this.ctx) {
        const st = this.ctx.state as string;
        if (st === 'suspended' || st === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
      }
      for (const listener of this.unlockListeners) {
        try {
          listener();
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('pointerdown', tryResume, { capture: true, passive: true });
    window.addEventListener('touchstart', tryResume, { capture: true, passive: true });
    window.addEventListener('keydown', tryResume, { capture: true, passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.ctx && !this.muted) {
          const st = this.ctx.state as string;
          if (st === 'suspended' || st === 'interrupted') {
            this.ctx.resume().catch(() => {});
          }
        }
      });
    }
  }

  onUnlock(listener: () => void): () => void {
    this.unlockListeners.add(listener);
    return () => {
      this.unlockListeners.delete(listener);
    };
  }

  onMusicDuck(listener: (durationSec: number, duckFactor: number) => void): () => void {
    this.duckListeners.add(listener);
    return () => {
      this.duckListeners.delete(listener);
    };
  }

  private requestMusicDuck(durationSec = 0.35, duckFactor = 0.63) {
    // -4 dB ≈ 0.63 linear gain
    for (const listener of this.duckListeners) {
      try {
        listener(durationSec, duckFactor);
      } catch {
        // ignore
      }
    }
  }

  isUnlocked(): boolean {
    return this.userGestureUnlocked;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.syncMasterGain();
    for (const listener of this.muteListeners) {
      listener(muted);
    }
  }

  setSfxVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.syncMasterGain();
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  onMuteChange(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  isMuted(): boolean {
    return this.muted;
  }

  getContext(): AudioContext | null {
    return this.ensureContext();
  }

  getDebugStats() {
    return {
      hasContext: Boolean(this.ctx),
      contextState: this.ctx?.state ?? 'none',
      hasMasterGain: Boolean(this.sfxMasterGain),
      hasCompressor: Boolean(this.compressor),
      hasReverbBus: Boolean(this.reverbInput),
      hasNoiseBuffer: Boolean(this.noiseBuffer),
      noiseBufferDuration: this.noiseBuffer?.duration ?? 0,
      activeVoices: this.activeVoices,
      maxVoices: MAX_VOICES,
      muted: this.muted,
      sfxVolume: this.sfxVolume,
    };
  }

  private syncMasterGain() {
    if (!this.sfxMasterGain || !this.ctx || this.ctx.state === 'closed') return;
    try {
      const now = this.ctx.currentTime;
      const target = this.muted || this.sfxVolume <= 0.001 ? 0.0001 : this.sfxVolume;
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      this.sfxMasterGain.gain.setTargetAtTime(target, now, 0.02);
    } catch {
      // ignore
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.userGestureUnlocked) {
      const activation = (
        navigator as unknown as { userActivation?: { hasBeenActive?: boolean; isActive?: boolean } }
      )?.userActivation;
      if (activation?.isActive || activation?.hasBeenActive) {
        this.userGestureUnlocked = true;
      } else {
        return null;
      }
    }
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.sfxMasterGain = null;
        this.compressor = null;
        this.reverbInput = null;
        this.noiseBuffer = null;
      }
      const st = this.ctx.state as string;
      if (st === 'suspended' || st === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
      this.ensureSfxBus(this.ctx);
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureSfxBus(ctx: AudioContext) {
    if (this.sfxMasterGain && this.sfxMasterGain.context === ctx) return;
    try {
      const master = ctx.createGain();
      const targetGain = this.muted || this.sfxVolume <= 0.001 ? 0.0001 : this.sfxVolume;
      master.gain.setValueAtTime(targetGain, ctx.currentTime);

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, ctx.currentTime);
      comp.knee.setValueAtTime(8, ctx.currentTime);
      comp.ratio.setValueAtTime(10, ctx.currentTime);
      comp.attack.setValueAtTime(0.002, ctx.currentTime);
      comp.release.setValueAtTime(0.11, ctx.currentTime);

      master.connect(comp);
      comp.connect(ctx.destination);

      // Lightweight procedural delay-reverb bus: Delay(0.16s) -> LP(2400Hz) -> Feedback(0.22)
      const revIn = ctx.createGain();
      revIn.gain.setValueAtTime(0.75, ctx.currentTime);
      const delay = ctx.createDelay(0.4);
      delay.delayTime.setValueAtTime(0.16, ctx.currentTime);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.22, ctx.currentTime);

      revIn.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(master);

      this.sfxMasterGain = master;
      this.compressor = comp;
      this.reverbInput = revIn;

      // Cached 1.5s white noise buffer (zero runtime allocations in playNoise / playFilteredNoise)
      const bufLen = Math.max(2048, Math.floor(ctx.sampleRate * 1.5));
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    } catch {
      // ignore
    }
  }

  private throttle(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastEventTime.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastEventTime.set(key, now);
    return true;
  }

  private canSpawnVoice(priority = false): boolean {
    const cap = priority ? PRIORITY_VOICE_CAP : MAX_VOICES;
    return this.activeVoices < cap;
  }

  /**
   * Плотный низкочастотный удар (sub-bass punch с быстрым pitch-drop + короткий транзиент атаки),
   * слышимый и на наушниках, и на мобильных динамиках.
   */
  private playSubPunch(
    startFreq = 145,
    endFreq = 34,
    duration = 0.24,
    gainPeak = 0.16,
    delay = 0,
    opts?: { pan?: number; reverb?: number; clickFreq?: number; clickGain?: number }
  ) {
    this.playTone(startFreq, endFreq, duration, 'sine', gainPeak, delay, {
      pan: opts?.pan ?? 0,
      reverb: opts?.reverb ?? 0,
      priority: true,
    });
    // Тёплый обертон в районе 80-160 Гц для читаемости баса на динамиках смартфона
    this.playTone(startFreq * 1.35, Math.max(46, endFreq * 1.5), Math.min(0.18, duration * 0.65), 'triangle', gainPeak * 0.55, delay, {
      pan: opts?.pan ?? 0,
      lpFreq: 420,
      priority: true,
    });
    // Хлёсткий транзиентный щелчок атаки (18 мс)
    const clickFreq = opts?.clickFreq ?? 1850;
    const clickGain = opts?.clickGain ?? gainPeak * 0.36;
    if (clickGain > 0.005) {
      this.playFilteredNoise(0.022, clickGain, 'bandpass', clickFreq, clickFreq * 0.55, delay, 1.4, {
        pan: opts?.pan ?? 0,
        priority: true,
      });
    }
  }

  private connectOutput(
    ctx: AudioContext,
    sourceEnd: AudioNode,
    nodesToCleanup: AudioNode[],
    pan = 0,
    reverbSendAmt = 0
  ) {
    if (!this.sfxMasterGain) return;
    let tail: AudioNode = sourceEnd;
    if (Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.6, Math.min(0.6, pan)), ctx.currentTime);
      tail.connect(panner);
      tail = panner;
      nodesToCleanup.push(panner);
    }
    tail.connect(this.sfxMasterGain);
    if (reverbSendAmt > 0.01 && this.reverbInput) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(Math.min(0.55, reverbSendAmt), ctx.currentTime);
      tail.connect(send);
      send.connect(this.reverbInput);
      nodesToCleanup.push(send);
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delay = 0,
    opts?: ToneOpts
  ) {
    if (this.muted || this.sfxVolume <= 0.001) return;
    if (!this.canSpawnVoice(opts?.priority)) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.sfxMasterGain) return;
    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.08;
      const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
      const safeStartFreq = Number.isFinite(freqStart) ? Math.max(20, freqStart) : 440;
      const safeEndFreq = Number.isFinite(freqEnd) ? Math.max(20, freqEnd) : safeStartFreq;
      const peak = Math.max(0.0002, Number.isFinite(gainPeak) ? gainPeak : 0.05);
      const now = ctx.currentTime + safeDelay;
      const attackTime = Math.min(0.008, safeDuration * 0.3);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const cleanup: AudioNode[] = [osc, gain];

      osc.type = type;
      osc.frequency.setValueAtTime(safeStartFreq, now);
      if (safeEndFreq !== safeStartFreq) {
        osc.frequency.exponentialRampToValueAtTime(safeEndFreq, now + safeDuration);
      }
      if (opts?.detune && Number.isFinite(opts.detune)) {
        osc.detune.setValueAtTime(opts.detune, now);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + attackTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      let chain: AudioNode = osc;
      if (opts?.lpFreq) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.max(40, opts.lpFreq), now);
        if (opts.lpEndFreq && opts.lpEndFreq !== opts.lpFreq) {
          lp.frequency.exponentialRampToValueAtTime(Math.max(40, opts.lpEndFreq), now + safeDuration);
        }
        chain.connect(lp);
        chain = lp;
        cleanup.push(lp);
      } else if (opts?.hpFreq) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(Math.max(40, opts.hpFreq), now);
        chain.connect(hp);
        chain = hp;
        cleanup.push(hp);
      }

      chain.connect(gain);
      this.connectOutput(ctx, gain, cleanup, opts?.pan ?? 0, opts?.reverb ?? 0);

      this.activeVoices += 1;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        for (const n of cleanup) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
      };

      osc.start(now);
      osc.stop(now + safeDuration + 0.015);
    } catch {
      // ignore Web Audio failures
    }
  }

  private playNoise(duration: number, gainPeak = 0.08, filterFreq = 900, opts?: NoiseOpts) {
    this.playFilteredNoise(
      duration,
      gainPeak,
      'bandpass',
      filterFreq,
      filterFreq,
      opts?.delay ?? 0,
      opts?.q ?? 1.2,
      opts
    );
  }

  private playFilteredNoise(
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    delay = 0,
    q = 1.0,
    opts?: NoiseOpts
  ) {
    if (this.muted || this.sfxVolume <= 0.001) return;
    if (!this.canSpawnVoice(opts?.priority)) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed' || !this.sfxMasterGain || !this.noiseBuffer) return;
    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, Math.min(1.4, duration)) : 0.12;
      const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
      const safeStartFreq = Number.isFinite(freqStart) ? Math.max(30, freqStart) : 600;
      const safeEndFreq = Number.isFinite(freqEnd) ? Math.max(30, freqEnd) : safeStartFreq;
      const peak = Math.max(0.0002, Number.isFinite(gainPeak) ? gainPeak : 0.05);
      const now = ctx.currentTime + safeDelay;

      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(safeStartFreq, now);
      if (safeEndFreq !== safeStartFreq) {
        filter.frequency.exponentialRampToValueAtTime(safeEndFreq, now + safeDuration);
      }
      filter.Q.setValueAtTime(Number.isFinite(q) ? Math.max(0.1, q) : 1.0, now);

      const gain = ctx.createGain();
      const attackTime = Math.min(0.02, safeDuration * 0.15);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + attackTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      const cleanup: AudioNode[] = [source, filter, gain];
      source.connect(filter);
      filter.connect(gain);
      this.connectOutput(ctx, gain, cleanup, opts?.pan ?? 0, opts?.reverb ?? 0);

      this.activeVoices += 1;
      source.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        for (const n of cleanup) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
      };

      const maxOffset = Math.max(0, this.noiseBuffer.duration - safeDuration - 0.02);
      const offset = maxOffset > 0 ? Math.random() * Math.min(0.5, maxOffset) : 0;
      source.start(now, offset, safeDuration + 0.015);
    } catch {
      // ignore Web Audio failures
    }
  }

  // ==================== UI & META SFX ====================

  uiClick() {
    if (!this.throttle('uiClick', 28)) return;
    const j = 0.96 + Math.random() * 0.08;
    this.playTone(580 * j, 780 * j, 0.048, 'sine', 0.046);
    this.playFilteredNoise(0.018, 0.022, 'highpass', 3200, 4200, 0, 1.4);
  }

  uiTab() {
    if (!this.throttle('uiTab', 35)) return;
    const j = 0.97 + Math.random() * 0.06;
    this.playTone(420 * j, 520 * j, 0.055, 'triangle', 0.04);
  }

  uiClose() {
    if (!this.throttle('uiClose', 35)) return;
    this.playTone(540, 340, 0.065, 'sine', 0.044);
  }

  uiBack() {
    this.uiClose();
  }

  uiError() {
    if (!this.throttle('uiError', 120)) return;
    this.playTone(185, 138, 0.085, 'square', 0.055, 0, { lpFreq: 650 });
    this.playTone(150, 115, 0.09, 'square', 0.05, 0.08, { lpFreq: 620 });
  }

  uiLocked() {
    this.uiError();
  }

  resourceCollect(kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds' | 'crystals' = 'alloy') {
    if (!this.throttle(`res_${kind}`, 45)) return;
    const j = 0.96 + Math.random() * 0.08;
    if (kind === 'alloy') {
      // Muted metallic clink
      this.playTone(320 * j, 220 * j, 0.09, 'triangle', 0.06, 0, { lpFreq: 1400 });
      this.playFilteredNoise(0.045, 0.045, 'bandpass', 1100, 650, 0, 2.2);
    } else if (kind === 'plasma') {
      // Liquid synth bubble rise
      this.playTone(360 * j, 860 * j, 0.14, 'sine', 0.055, 0, { reverb: 0.18 });
      this.playTone(540 * j, 1080 * j, 0.11, 'triangle', 0.038, 0.03);
    } else if (kind === 'nanites') {
      // Subtle nanite swarm hum
      this.playTone(680 * j, 920 * j, 0.08, 'triangle', 0.042, 0, { detune: 14 });
      this.playTone(680 * j, 960 * j, 0.09, 'sine', 0.036, 0.02, { detune: -14 });
    } else if (kind === 'diamonds') {
      // Crisp crystalline chime 2093 / 2637 Hz
      this.playTone(2093 * j, 2093 * j, 0.18, 'sine', 0.058, 0, { reverb: 0.3 });
      this.playTone(2637 * j, 2637 * j, 0.22, 'triangle', 0.05, 0.045, { reverb: 0.35 });
      this.playFilteredNoise(0.05, 0.028, 'highpass', 3800, 5200);
    } else {
      this.playTone(880 * j, 1320 * j, 0.1, 'sine', 0.052, 0, { reverb: 0.15 });
    }
  }

  buildStart() {
    // Mechanical pneumatic thud + lock
    this.playTone(165, 68, 0.14, 'triangle', 0.075, 0, { lpFreq: 800 });
    this.playFilteredNoise(0.09, 0.065, 'bandpass', 720, 280, 0, 1.5);
    this.playTone(460, 620, 0.07, 'sine', 0.045, 0.06);
  }

  buildComplete() {
    this.playTone(440, 659.25, 0.14, 'triangle', 0.06, 0, { reverb: 0.2 });
    this.playTone(659.25, 880, 0.2, 'sine', 0.065, 0.07, { reverb: 0.25 });
  }

  purchaseConfirm() {
    this.playTone(587.33, 880, 0.1, 'triangle', 0.058, 0, { reverb: 0.18 });
    this.playTone(880, 1174.66, 0.16, 'sine', 0.062, 0.055, { reverb: 0.22 });
  }

  craftForge() {
    // Anvil strike + energy quench
    this.playTone(720, 420, 0.14, 'triangle', 0.07, 0);
    this.playFilteredNoise(0.11, 0.065, 'highpass', 2400, 1400, 0.01, 1.8);
    this.playTone(523.25, 1046.5, 0.18, 'sine', 0.055, 0.08, { reverb: 0.25 });
  }

  synthUnlock() {
    this.playTone(392, 587.33, 0.14, 'sine', 0.055, 0, { reverb: 0.24 });
    this.playTone(587.33, 783.99, 0.16, 'triangle', 0.052, 0.05, { reverb: 0.26 });
    this.playTone(783.99, 1174.66, 0.22, 'sine', 0.048, 0.1, { reverb: 0.3 });
  }

  rewardClaim() {
    this.playTone(523.25, 659.25, 0.11, 'triangle', 0.058, 0, { reverb: 0.2 });
    this.playTone(783.99, 1046.5, 0.18, 'sine', 0.062, 0.06, { reverb: 0.26 });
  }

  skinEquip() {
    this.playFilteredNoise(0.08, 0.045, 'bandpass', 1200, 3200, 0, 1.6);
    this.playTone(480, 960, 0.12, 'triangle', 0.055, 0.02, { reverb: 0.2 });
  }

  iskraPing(mood: 'calm' | 'alert' | 'victory' = 'calm') {
    if (!this.throttle('iskraPing', 450)) return;
    this.requestMusicDuck(0.32, 0.72);
    if (mood === 'alert') {
      this.playTone(980, 1320, 0.075, 'triangle', 0.055, 0);
      this.playTone(980, 1320, 0.085, 'triangle', 0.055, 0.09);
    } else if (mood === 'victory') {
      this.playTone(784, 1046.5, 0.1, 'sine', 0.052, 0, { reverb: 0.2 });
      this.playTone(1046.5, 1318.5, 0.14, 'sine', 0.048, 0.07, { reverb: 0.22 });
    } else {
      this.playTone(740, 880, 0.07, 'sine', 0.042, 0);
      this.playTone(880, 1046, 0.09, 'sine', 0.036, 0.06);
    }
  }

  readyChime() {
    if (!this.throttle('readyChime', 500)) return;
    this.playTone(880, 1174.66, 0.09, 'triangle', 0.042, 0, { reverb: 0.2 });
    this.playTone(1174.66, 1318.5, 0.12, 'sine', 0.04, 0.06, { reverb: 0.24 });
  }

  waveStart() {
    if (!this.throttle('waveStart', 400)) return;
    this.playTone(330, 440, 0.12, 'triangle', 0.055, 0, { lpFreq: 1400 });
    this.playTone(440, 660, 0.16, 'sine', 0.05, 0.08, { reverb: 0.2 });
  }

  enemySniperCharge() {
    if (!this.throttle('enemySniperCharge', 220)) return;
    this.playTone(620, 1480, 0.16, 'sine', 0.032, 0);
  }

  laneSwitch(deltaLane = 0) {
    if (!this.throttle('laneSwitch', 35)) return;
    const pan = deltaLane === 0 ? 0 : Math.max(-0.45, Math.min(0.45, deltaLane * 0.28));
    const fStart = deltaLane >= 0 ? 340 : 480;
    const fEnd = deltaLane >= 0 ? 540 : 320;
    this.playTone(fStart, fEnd, 0.055, 'triangle', 0.044, 0, { pan });
    this.playFilteredNoise(0.06, 0.034, 'bandpass', 900, 2200, 0, 1.4, { pan });
  }

  // ==================== ALL 40 WEAPONS (10 ARCHETYPES + 5 PREMIUM DIAMOND PRESETS) ====================

  shot(
    isCrit = false,
    weaponId?: WeaponId,
    pan = 0,
    source: 'hero' | 'turret' = 'hero'
  ) {
    const isGatling = weaponId === 'twin_gatling' || weaponId === 'omega_star_gatling';
    const isRapid =
      weaponId === 'arc_projector' ||
      weaponId === 'pulsar_storm_gun' ||
      weaponId === 'prism_laser' ||
      weaponId === 'tesla_storm_mk4';
    const minGap = source === 'turret' ? 95 : isGatling ? 34 : isRapid ? 40 : 52;
    if (!this.throttle(`shot_${source}`, minGap)) return;

    const p = 0.95 + Math.random() * 0.1; // ±5% pitch randomization without ear fatigue
    const gainScale = source === 'turret' ? 0.55 : 1.0;

    // Звонкий металлический/энергетический акцент критического попадания поверх любого оружия
    if (isCrit && source === 'hero') {
      this.critHit(pan);
    }

    // --- 5 PREMIUM DIAMOND WEAPONS (3-layer signature presets) ---
    if (weaponId === 'star_annihilator') {
      this.playTone(210 * p, 58 * p, 0.16, 'sawtooth', 0.068 * gainScale, 0, { pan, lpFreq: 1600 });
      this.playTone(120, 38, 0.14, 'sine', (isCrit ? 0.095 : 0.075) * gainScale, 0, { pan });
      this.playTone(1380 * p, 2040 * p, 0.09, 'triangle', 0.036 * gainScale, 0.015, { pan, reverb: 0.2 });
      this.playFilteredNoise(0.11, 0.05 * gainScale, 'lowpass', 1800, 320, 0, 1.1, { pan });
      return;
    }
    if (weaponId === 'tesla_storm_mk4') {
      this.playTone(1180 * p, 420 * p, 0.07, 'square', 0.04 * gainScale, 0, { pan, detune: 12 });
      this.playTone(1540 * p, 640 * p, 0.06, 'sawtooth', 0.036 * gainScale, 0.016, { pan, detune: -12 });
      this.playFilteredNoise(0.065, 0.052 * gainScale, 'bandpass', 3200, 1600, 0, 2.8, { pan });
      if (isCrit) this.playTone(135, 45, 0.09, 'sine', 0.08 * gainScale, 0, { pan });
      return;
    }
    if (weaponId === 'eclipse_prism') {
      this.playTone(1040 * p, 520 * p, 0.13, 'triangle', 0.056 * gainScale, 0, { pan, detune: 10, reverb: 0.22 });
      this.playTone(1560 * p, 780 * p, 0.11, 'sine', 0.046 * gainScale, 0.01, { pan, detune: -10, reverb: 0.22 });
      this.playFilteredNoise(0.08, 0.036 * gainScale, 'highpass', 2800, 1400, 0, 2.0, { pan });
      if (isCrit) this.playTone(145, 48, 0.1, 'sine', 0.085 * gainScale, 0, { pan });
      return;
    }
    if (weaponId === 'cryo_reaper') {
      this.playTone(1960 * p, 880 * p, 0.11, 'triangle', 0.054 * gainScale, 0, { pan, reverb: 0.18 });
      this.playTone(1320 * p, 620 * p, 0.09, 'sine', 0.044 * gainScale, 0.012, { pan });
      this.playFilteredNoise(0.09, 0.052 * gainScale, 'highpass', 3600, 1800, 0, 1.8, { pan });
      if (isCrit) this.playTone(130, 44, 0.09, 'sine', 0.08 * gainScale, 0, { pan });
      return;
    }
    if (weaponId === 'quantum_devastator') {
      this.playTone(150 * p, 36 * p, 0.2, 'sine', (isCrit ? 0.11 : 0.088) * gainScale, 0, { pan });
      this.playTone(540 * p, 125 * p, 0.15, 'sawtooth', 0.062 * gainScale, 0, { pan, detune: 16, lpFreq: 1800 });
      this.playFilteredNoise(0.14, 0.058 * gainScale, 'bandpass', 2200, 420, 0.01, 2.2, { pan, reverb: 0.26 });
      return;
    }

    // --- ARCHETYPE 1: GATLING (twin_gatling, omega_star_gatling) ---
    if (isGatling) {
      const freq = weaponId === 'omega_star_gatling' ? 760 : 580;
      this.playTone(freq * p, 180 * p, 0.045, 'sawtooth', (isCrit ? 0.056 : 0.044) * gainScale, 0, {
        pan,
        lpFreq: 2200,
      });
      this.playFilteredNoise(0.026, 0.036 * gainScale, 'highpass', 2800, 3800, 0, 1.4, { pan });
      if (weaponId === 'omega_star_gatling') {
        this.playTone(1380 * p, 920 * p, 0.04, 'sine', 0.025 * gainScale, 0, { pan });
      }
      return;
    }

    // --- ARCHETYPE 2: SHOTGUN / SCATTER (plasma_scatter, phase_shotgun) ---
    if (weaponId === 'plasma_scatter' || weaponId === 'phase_shotgun') {
      const baseF = weaponId === 'phase_shotgun' ? 520 : 420;
      this.playTone(baseF * p, 115 * p, 0.11, 'sawtooth', (isCrit ? 0.066 : 0.054) * gainScale, 0, { pan });
      this.playFilteredNoise(0.11, 0.056 * gainScale, 'lowpass', 1400, 280, 0, 1.1, { pan });
      this.playFilteredNoise(0.028, 0.032 * gainScale, 'highpass', 2600, 1800, 0.012, 1.5, { pan });
      this.playFilteredNoise(0.024, 0.028 * gainScale, 'highpass', 2400, 1600, 0.026, 1.5, { pan });
      if (isCrit) this.playTone(125, 46, 0.09, 'sine', 0.08 * gainScale, 0, { pan });
      return;
    }

    // --- ARCHETYPE 3: RAIL / SNIPER (rail_lance, abyss_disruptor, shadow_sniper, tachyon_lance, inferno_rail) ---
    if (
      weaponId === 'rail_lance' ||
      weaponId === 'abyss_disruptor' ||
      weaponId === 'shadow_sniper' ||
      weaponId === 'tachyon_lance' ||
      weaponId === 'inferno_rail'
    ) {
      const startF =
        weaponId === 'shadow_sniper'
          ? 1580
          : weaponId === 'tachyon_lance'
            ? 1480
            : weaponId === 'abyss_disruptor'
              ? 1320
              : weaponId === 'inferno_rail'
                ? 1080
                : 1180;
      this.playTone(startF * p, 190 * p, 0.14, 'sawtooth', (isCrit ? 0.072 : 0.058) * gainScale, 0, {
        pan,
        detune: weaponId === 'abyss_disruptor' ? 18 : 0,
      });
      if (weaponId === 'abyss_disruptor') {
        this.playTone(startF * 0.72 * p, 130 * p, 0.15, 'sawtooth', 0.044 * gainScale, 0, {
          pan,
          detune: -18,
        });
      }
      this.playTone(110, 40, 0.1, 'sine', (isCrit ? 0.09 : 0.062) * gainScale, 0, { pan });
      this.playFilteredNoise(
        0.065,
        0.048 * gainScale,
        weaponId === 'inferno_rail' ? 'bandpass' : 'highpass',
        weaponId === 'inferno_rail' ? 1200 : 2400,
        weaponId === 'inferno_rail' ? 360 : 1200,
        0,
        1.5,
        { pan }
      );
      return;
    }

    // --- ARCHETYPE 4: HEAVY MORTAR / SINGULARITY / DARK STAR (dark_star_cannon, grav_mortar, grav_impulsor, singularity_cannon, void_annihilator) ---
    if (
      weaponId === 'dark_star_cannon' ||
      weaponId === 'grav_mortar' ||
      weaponId === 'grav_impulsor' ||
      weaponId === 'singularity_cannon' ||
      weaponId === 'void_annihilator'
    ) {
      const isGrav = weaponId === 'grav_mortar' || weaponId === 'grav_impulsor';
      this.playTone(
        (isGrav ? 155 : 240) * p,
        (isGrav ? 42 : 66) * p,
        0.17,
        isGrav ? 'sine' : 'sawtooth',
        (isCrit ? 0.082 : 0.068) * gainScale,
        0,
        { pan, lpFreq: 1200 }
      );
      this.playFilteredNoise(0.16, 0.058 * gainScale, 'lowpass', 520, 120, 0, 1.1, { pan });
      if (weaponId === 'singularity_cannon' || weaponId === 'void_annihilator') {
        this.playTone(480 * p, 140 * p, 0.14, 'triangle', 0.042 * gainScale, 0.015, { pan, reverb: 0.2 });
      }
      if (isCrit) this.playTone(110, 36, 0.11, 'sine', 0.092 * gainScale, 0, { pan });
      return;
    }

    // --- ARCHETYPE 5: ARC / TESLA / PULSAR (arc_projector, pulsar_storm_gun) ---
    if (weaponId === 'arc_projector' || weaponId === 'pulsar_storm_gun') {
      this.playTone(
        (weaponId === 'pulsar_storm_gun' ? 1120 : 980) * p,
        480 * p,
        0.06,
        weaponId === 'pulsar_storm_gun' ? 'triangle' : 'square',
        (isCrit ? 0.046 : 0.034) * gainScale,
        0,
        { pan }
      );
      this.playFilteredNoise(0.05, 0.042 * gainScale, 'bandpass', 3200, 2400, 0, 3.0, { pan });
      this.playTone(1680 * p, 820 * p, 0.028, 'sine', 0.025 * gainScale, 0.015, { pan });
      return;
    }

    // --- ARCHETYPE 6: CRYO / CHRONO (cryo_blizzard, chrono_reaver, chrono_rifle) ---
    if (weaponId === 'cryo_blizzard' || weaponId === 'chrono_reaver' || weaponId === 'chrono_rifle') {
      const isChrono = weaponId !== 'cryo_blizzard';
      this.playTone(1850 * p, 980 * p, 0.09, 'triangle', (isCrit ? 0.055 : 0.044) * gainScale, 0, { pan });
      this.playFilteredNoise(0.065, 0.042 * gainScale, 'highpass', 3400, 2200, 0, 1.6, { pan });
      if (isChrono) {
        this.playTone(460 * p, 920 * p, 0.08, 'sine', 0.032 * gainScale, 0.01, { pan, reverb: 0.16 });
      }
      return;
    }

    // --- ARCHETYPE 7: ACID (acid_launcher, acid_sprayer) ---
    if (weaponId === 'acid_launcher' || weaponId === 'acid_sprayer') {
      this.playTone(320 * p, 540 * p, 0.1, 'triangle', (isCrit ? 0.058 : 0.046) * gainScale, 0, { pan });
      this.playFilteredNoise(0.11, 0.052 * gainScale, 'bandpass', 700, 1300, 0, 2.5, { pan });
      return;
    }

    // --- ARCHETYPE 8: MISSILES (wasp_missiles) ---
    if (weaponId === 'wasp_missiles') {
      this.playFilteredNoise(0.12, 0.055 * gainScale, 'bandpass', 900, 2600, 0, 1.4, { pan });
      this.playTone(420 * p, 220 * p, 0.11, 'triangle', (isCrit ? 0.056 : 0.044) * gainScale, 0, { pan });
      return;
    }

    // --- ARCHETYPE 9: BLADE / DISC / RESONATOR / ETERNITY (crimson_eclipse_blade, eternity_blade, void_resonator, ricochet_disc, astral_helix, eternity_sovereign) ---
    if (weaponId === 'crimson_eclipse_blade' || weaponId === 'eternity_blade') {
      this.playFilteredNoise(0.09, 0.054 * gainScale, 'highpass', 3200, 800, 0, 1.8, { pan });
      this.playTone(
        (weaponId === 'eternity_blade' ? 1240 : 880) * p,
        280 * p,
        0.1,
        'sawtooth',
        (isCrit ? 0.062 : 0.048) * gainScale,
        0,
        { pan, reverb: weaponId === 'eternity_blade' ? 0.22 : 0.1 }
      );
      return;
    }
    if (weaponId === 'void_resonator' || weaponId === 'ricochet_disc' || weaponId === 'astral_helix') {
      const f = weaponId === 'ricochet_disc' ? 920 : weaponId === 'astral_helix' ? 780 : 520;
      this.playTone(f * p, f * 0.56 * p, 0.09, 'sawtooth', 0.042 * gainScale, 0, { pan, detune: 15 });
      this.playTone(f * 1.48 * p, f * 0.8 * p, 0.08, 'sine', 0.036 * gainScale, 0, { pan, detune: -15 });
      return;
    }
    if (weaponId === 'eternity_sovereign') {
      this.playTone(150, 46, 0.12, 'sine', (isCrit ? 0.09 : 0.07) * gainScale, 0, { pan });
      this.playTone(960 * p, 340 * p, 0.12, 'triangle', 0.054 * gainScale, 0, { pan, reverb: 0.22 });
      this.playTone(1440 * p, 2160 * p, 0.09, 'sine', 0.036 * gainScale, 0.015, { pan, reverb: 0.25 });
      return;
    }

    // --- ARCHETYPE 10: LASERS / PLASMA / RIFLES (prism_laser, resonance_carbine, plasma_trident, nova_rifle, quantum_splitter, beyond_catalyst, pulse_rifle) ---
    if (weaponId === 'prism_laser' || weaponId === 'resonance_carbine' || weaponId === 'plasma_trident') {
      const f = weaponId === 'prism_laser' ? 1280 : weaponId === 'resonance_carbine' ? 840 : 660;
      this.playTone(f * p, f * 0.72 * p, 0.08, 'sawtooth', 0.042 * gainScale, 0, { pan, lpFreq: 2600 });
      this.playTone(f * 1.5 * p, f * 1.1 * p, 0.07, 'sine', 0.032 * gainScale, 0, { pan });
      return;
    }
    if (weaponId === 'nova_rifle' || weaponId === 'quantum_splitter' || weaponId === 'beyond_catalyst') {
      const f = weaponId === 'beyond_catalyst' ? 920 : weaponId === 'quantum_splitter' ? 780 : 680;
      this.playTone(f * p, 210 * p, 0.1, 'sawtooth', 0.05 * gainScale, 0, { pan, lpFreq: 2200 });
      this.playTone(160, 56, 0.08, 'sine', 0.055 * gainScale, 0, { pan });
      this.playFilteredNoise(0.035, 0.032 * gainScale, 'highpass', 2400, 1400, 0, 1.4, { pan });
      return;
    }

    // Upgraded Pulse Rifle default: crisp short attack + tight low punch (non-fatiguing)
    if (isCrit) {
      this.playTone(880 * p, 270 * p, 0.095, 'sawtooth', 0.072 * gainScale, 0, { pan, lpFreq: 2800 });
      this.playTone(1380 * p, 680 * p, 0.075, 'triangle', 0.062 * gainScale, 0, { pan });
      this.playTone(145, 46, 0.09, 'sine', 0.095 * gainScale, 0, { pan });
      this.critHit(pan);
    } else {
      this.playTone(690 * p, 195 * p, 0.062, 'triangle', 0.056 * gainScale, 0, { pan, lpFreq: 2600 });
      this.playTone(195 * p, 84 * p, 0.048, 'sine', 0.052 * gainScale, 0, { pan });
      this.playFilteredNoise(0.016, 0.032 * gainScale, 'highpass', 3000, 4200, 0, 1.3, { pan });
    }
  }

  /**
   * Звонкий металлический/энергетический акцент критического попадания поверх выстрела.
   */
  critHit(pan = 0) {
    if (!this.throttle('critHit', 38)) return;
    const j = 0.96 + Math.random() * 0.08;
    this.playTone(1680 * j, 2420 * j, 0.065, 'triangle', 0.062, 0, { pan, reverb: 0.14 });
    this.playTone(2520 * j, 1860 * j, 0.085, 'sine', 0.05, 0.01, { pan, reverb: 0.18 });
    this.playFilteredNoise(0.022, 0.04, 'highpass', 3600, 5200, 0, 1.8, { pan });
  }

  /**
   * Динамический pitch-scaling подтверждения попадания в серии комбо «Полигона» (×1 -> ×10 -> ×25+).
   */
  reflexComboHit(combo: number, pan = 0, heavy = false) {
    if (!this.throttle('reflexComboHit', 35)) return;
    // Гармоническая мажорная пентатоника (2 октавы вверх, мягкий потолок на 25+)
    const scaleSemis = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    const stepIdx = Math.min(scaleSemis.length - 1, Math.floor(Math.max(0, combo - 1) / 2));
    const semi = scaleSemis[stepIdx];
    const baseFreq = 392 * Math.pow(2, semi / 12); // G4 -> G6
    const j = 0.985 + Math.random() * 0.03;

    // Хлёсткий удар + гармонический отклик
    this.playTone(baseFreq * j, baseFreq * 1.06 * j, 0.095, 'triangle', 0.085, 0, { pan, reverb: 0.16 });
    this.playTone(baseFreq * 1.5 * j, baseFreq * 1.52 * j, 0.08, 'sine', 0.048, 0.012, { pan, reverb: 0.2 });
    if (heavy || combo >= 10) {
      const punchGain = heavy ? 0.11 : 0.075;
      this.playTone(135, 48, 0.08, 'sine', punchGain, 0, { pan });
    }
    // Веха серии (×10, ×20, ×25, ×30...) — яркий кристальный обертон
    if (combo === 10 || combo === 25 || (combo > 10 && combo % 10 === 0)) {
      this.playTone(baseFreq * 2, baseFreq * 2.5, 0.16, 'sine', 0.068, 0.02, { pan, reverb: 0.3, priority: true });
    }
  }

  /**
   * Чёткий приглушённый сброс при срыве комбо в «Полигоне».
   */
  reflexComboBreak() {
    if (!this.throttle('reflexComboBreak', 90)) return;
    this.playTone(340, 135, 0.19, 'triangle', 0.095, 0, { lpFreq: 760, priority: true });
    this.playTone(140, 62, 0.22, 'sine', 0.11, 0.02, { lpFreq: 380, priority: true });
    this.playFilteredNoise(0.11, 0.045, 'lowpass', 580, 180, 0, 1.0);
  }

  turretShot(kind: TurretSoundKind) {
    if (this.activeTurretVoices >= 3) return;
    const minGap = kind === 'laser' || kind === 'inferno' || kind === 'flame' ? 115 : 85;
    if (!this.throttle(`turret_${kind}`, minGap)) return;

    this.activeTurretVoices += 1;
    window.setTimeout(() => {
      this.activeTurretVoices = Math.max(0, this.activeTurretVoices - 1);
    }, 95);

    const j = 0.95 + Math.random() * 0.1;
    if (kind === 'mortar') {
      this.playSubPunch(155 * j, 46 * j, 0.16, 0.095, 0, { clickFreq: 1100, clickGain: 0.032 });
      this.playFilteredNoise(0.12, 0.055, 'lowpass', 620, 140);
    } else if (kind === 'laser' || kind === 'inferno') {
      // Ощутимый энергетический гул/импульс вместо тихого клика
      const f = (kind === 'inferno' ? 380 : 940) * j;
      this.playTone(f, f * 0.42, 0.13, 'sawtooth', 0.058, 0, { lpFreq: 2400, detune: 14 });
      this.playTone(f * 0.5, f * 0.28, 0.14, 'triangle', 0.062, 0, { lpFreq: 1400, detune: -14 });
      this.playFilteredNoise(0.06, 0.038, 'bandpass', 2200, 900, 0, 2.2);
    } else if (kind === 'cryo') {
      this.playTone(1580 * j, 860 * j, 0.085, 'triangle', 0.048);
      this.playFilteredNoise(0.06, 0.036, 'highpass', 3000, 1800);
    } else if (kind === 'flame') {
      this.playFilteredNoise(0.13, 0.058, 'bandpass', 720, 240, 0, 1.1);
      this.playTone(130 * j, 65 * j, 0.1, 'sine', 0.042);
    } else if (kind === 'rail') {
      this.playTone(1320 * j, 220 * j, 0.11, 'sawtooth', 0.068, 0, { lpFreq: 3200 });
      this.playTone(165 * j, 52 * j, 0.09, 'sine', 0.075);
    } else if (kind === 'tesla') {
      this.playFilteredNoise(0.07, 0.055, 'bandpass', 2900, 1600, 0, 2.6);
      this.playTone(1120 * j, 480 * j, 0.065, 'square', 0.042, 0, { lpFreq: 2600 });
    } else {
      this.playTone(620 * j, 195 * j, 0.055, 'triangle', 0.048);
      this.playTone(170 * j, 75 * j, 0.045, 'sine', 0.042);
    }
  }

  // ==================== POLISHED COMBAT SFX ====================

  hitShield() {
    if (!this.throttle('hitShield', 45)) return;
    const j = 0.9 + Math.random() * 0.2;
    this.playTone(1100 * j, 680 * j, 0.055, 'triangle', 0.038);
    this.playFilteredNoise(0.025, 0.026, 'highpass', 2600, 3800);
  }

  phaseBlink() {
    if (!this.throttle('phaseBlink', 60)) return;
    this.playFilteredNoise(0.045, 0.036, 'highpass', 1200, 3200);
    this.playTone(720, 1340, 0.09, 'sine', 0.042);
    this.playTone(980, 1620, 0.08, 'triangle', 0.03, 0.02);
  }

  medicHeal() {
    if (!this.throttle('medicHeal', 180)) return;
    const j = 0.94 + Math.random() * 0.12;
    this.playTone(440 * j, 587 * j, 0.12, 'triangle', 0.038);
    this.playTone(587 * j, 740 * j, 0.13, 'sine', 0.032, 0.035);
  }

  empBlast() {
    if (!this.throttle('empBlast', 50)) return;
    this.requestMusicDuck(0.28, 0.65);
    this.playSubPunch(155, 32, 0.34, 0.18, 0, { clickFreq: 2100, clickGain: 0.075 });
    this.playTone(960, 110, 0.3, 'sawtooth', 0.095, 0, { lpFreq: 2600, priority: true });
    this.playFilteredNoise(0.32, 0.11, 'bandpass', 2800, 280, 0, 1.8, { priority: true });
  }

  /**
   * Взрыв тактической «Бомбы» (Оборона Цитадели и тяжёлые взрывные заряды).
   */
  bombDetonate() {
    if (!this.throttle('bombDetonate', 50)) return;
    this.requestMusicDuck(0.34, 0.6);
    this.playSubPunch(165, 30, 0.42, 0.21, 0, { reverb: 0.18, clickFreq: 1900, clickGain: 0.085 });
    this.playTone(230, 44, 0.34, 'sawtooth', 0.11, 0, { lpFreq: 1200, priority: true });
    this.playFilteredNoise(0.38, 0.135, 'lowpass', 1800, 160, 0, 1.0, { reverb: 0.2, priority: true });
  }

  overdriveActivate() {
    this.requestMusicDuck(0.38, 0.62);
    this.playFilteredNoise(0.3, 0.1, 'lowpass', 260, 4600, 0, 1.2, { priority: true });
    this.playSubPunch(155, 36, 0.38, 0.19, 0.11, { reverb: 0.2, clickFreq: 2400, clickGain: 0.07 });
    this.playTone(320, 980, 0.28, 'sawtooth', 0.095, 0, { detune: 12, priority: true });
    this.playTone(640, 1320, 0.32, 'triangle', 0.09, 0.07, { detune: -12, reverb: 0.26, priority: true });
  }

  gravityShift() {
    if (!this.throttle('gravityShift', 80)) return;
    this.playTone(160, 62, 0.26, 'sine', 0.095);
    this.playTone(240, 480, 0.26, 'sine', 0.072, 0);
    this.playTone(480, 190, 0.28, 'triangle', 0.068, 0.1);
  }

  enemyExplode(heavy = false, pan = 0) {
    if (!this.throttle('enemyExplode', 40)) return;
    const p = 0.94 + Math.random() * 0.12;
    if (heavy) {
      this.playSubPunch(135 * p, 30, 0.3, 0.17, 0, { pan, clickFreq: 1650, clickGain: 0.065 });
      this.playNoise(0.28, 0.13, 360 * p, { pan, priority: true });
      this.playTone(160 * p, 40, 0.28, 'sawtooth', 0.1, 0, { pan, lpFreq: 1100 });
    } else {
      this.playNoise(0.13, 0.068, 720 * p, { pan });
      this.playTone(220 * p, 46, 0.12, 'sawtooth', 0.062, 0, { pan, lpFreq: 1400 });
      this.playTone(110, 36, 0.11, 'sine', 0.095, 0, { pan });
    }
  }

  comboReaction(kind: 'shatter' | 'detonate') {
    if (!this.throttle(`combo_${kind}`, 50)) return;
    const j = 0.95 + Math.random() * 0.1;
    if (kind === 'shatter') {
      this.playTone(1420 * j, 760 * j, 0.15, 'triangle', 0.09, 0, { reverb: 0.28 });
      this.playTone(1880 * j, 980 * j, 0.13, 'sine', 0.075, 0.025, { reverb: 0.28 });
      this.playFilteredNoise(0.11, 0.072, 'highpass', 2600, 1600);
    } else {
      // «Детонация» — мощный sub-bass punch + взрывной кранч
      this.requestMusicDuck(0.26, 0.66);
      this.playSubPunch(155 * j, 30, 0.36, 0.2, 0, { reverb: 0.18, clickFreq: 2000, clickGain: 0.08 });
      this.playTone(210 * j, 42 * j, 0.28, 'sawtooth', 0.12, 0, { lpFreq: 1400, priority: true });
      this.playNoise(0.26, 0.12, 580 * j, { priority: true });
    }
  }

  crystalShatter() {
    if (!this.throttle('crystalShatter', 60)) return;
    const j = 0.95 + Math.random() * 0.1;
    this.playTone(880 * j, 1320 * j, 0.12, 'sine', 0.065, 0, { reverb: 0.18 });
    this.playTone(1174 * j, 1760 * j, 0.15, 'triangle', 0.055, 0.04, { reverb: 0.2 });
    this.playTone(2637 * j, 2200 * j, 0.13, 'sine', 0.042, 0.055, { reverb: 0.22 });
    this.playFilteredNoise(0.06, 0.042, 'highpass', 3400, 4600);
  }

  bastionHit(shielded = false) {
    if (!this.throttle('bastionHit', 80)) return;
    if (shielded) {
      this.playTone(380, 210, 0.14, 'triangle', 0.065, 0, { lpFreq: 1400 });
      this.playFilteredNoise(0.11, 0.05, 'bandpass', 1200, 520, 0, 2.2);
    } else {
      this.playNoise(0.22, 0.11, 240);
      this.playTone(120, 44, 0.24, 'sawtooth', 0.095);
    }
  }

  // ==================== 6 BASE + 10 NEW CAMPAIGN SKILL SFX (+ TIER VI QUANTUM LAYER) ====================

  private quantumBoostLayer() {
    this.playTone(95, 32, 0.42, 'sine', 0.11, 0, { reverb: 0.35, priority: true });
    this.playTone(1174.66, 1760, 0.28, 'sine', 0.045, 0.04, { reverb: 0.42, detune: 12 });
  }

  skillPulseWave(tier6 = false) {
    this.playTone(105, 36, 0.26, 'sine', 0.1, 0);
    this.playTone(180, 620, 0.22, 'sine', 0.085, 0);
    this.playTone(420, 90, 0.32, 'triangle', 0.09, 0.05);
    this.playFilteredNoise(0.24, 0.072, 'bandpass', 900, 260, 0, 1.3);
    if (tier6) this.quantumBoostLayer();
  }

  skillOrbitalBeam(tier6 = false) {
    this.playTone(110, 38, 0.48, 'sine', 0.1, 0);
    this.playTone(980, 220, 0.45, 'sawtooth', 0.075, 0, { lpFreq: 2600 });
    this.playTone(440, 110, 0.48, 'square', 0.045, 0.03, { lpFreq: 1600 });
    this.playFilteredNoise(0.42, 0.088, 'bandpass', 1800, 420, 0, 1.3, { reverb: tier6 ? 0.3 : 0.12 });
    if (tier6) this.quantumBoostLayer();
  }

  skillStasisStorm(tier6 = false) {
    this.playTone(1680, 820, 0.26, 'triangle', 0.068, 0, { reverb: 0.22 });
    this.playTone(310, 520, 0.34, 'sine', 0.065, 0.06);
    this.playFilteredNoise(0.24, 0.058, 'highpass', 2800, 1600, 0, 1.6);
    if (tier6) this.quantumBoostLayer();
  }

  skillGravityWell(tier6 = false) {
    this.requestMusicDuck(0.32, 0.65);
    this.playSubPunch(125, 28, 0.48, 0.19, 0, { reverb: 0.24, clickFreq: 1400, clickGain: 0.055 });
    this.playTone(480, 95, 0.38, 'triangle', 0.095, 0, { priority: true });
    this.playFilteredNoise(0.38, 0.095, 'lowpass', 1400, 120, 0, 1.5, { reverb: 0.24, priority: true });
    if (tier6) this.quantumBoostLayer();
  }

  skillInterceptorDrone(tier6 = false) {
    this.playTone(260, 420, 0.16, 'sawtooth', 0.045, 0, { lpFreq: 900 });
    this.playTone(880, 1240, 0.13, 'sine', 0.055, 0.06);
    if (tier6) this.quantumBoostLayer();
  }

  skillCoreOvercharge(tier6 = false) {
    this.playTone(340, 1120, 0.25, 'sawtooth', 0.068, 0, { detune: 12, lpFreq: 2800 });
    this.playTone(340, 1120, 0.25, 'sawtooth', 0.055, 0, { detune: -12, lpFreq: 2800 });
    this.playTone(760, 1520, 0.22, 'triangle', 0.06, 0.06, { reverb: 0.2 });
    if (tier6) this.quantumBoostLayer();
  }

  shieldDeploy(tier6 = false) {
    this.playTone(240, 560, 0.22, 'triangle', 0.075, 0, { reverb: 0.24 });
    this.playTone(480, 840, 0.2, 'sine', 0.06, 0.04, { reverb: 0.24 });
    this.playFilteredNoise(0.16, 0.05, 'bandpass', 1400, 2800, 0, 1.8);
    if (tier6) this.quantumBoostLayer();
  }

  repairHum() {
    this.playTone(320, 480, 0.24, 'sine', 0.058, 0, { detune: 8, reverb: 0.2 });
    this.playTone(480, 640, 0.22, 'triangle', 0.048, 0.05, { detune: -8, reverb: 0.2 });
  }

  buffCharge() {
    this.playTone(280, 840, 0.2, 'sawtooth', 0.058, 0, { lpFreq: 2200 });
    this.playTone(560, 1120, 0.18, 'triangle', 0.052, 0.05, { reverb: 0.18 });
  }

  acidSizzle() {
    this.playFilteredNoise(0.32, 0.078, 'bandpass', 1600, 680, 0, 2.4);
    this.playTone(280, 440, 0.16, 'triangle', 0.048, 0);
    this.playTone(360, 210, 0.18, 'sine', 0.044, 0.08);
  }

  goldBurst() {
    this.playTone(1046.5, 1318.5, 0.12, 'sine', 0.058, 0, { reverb: 0.22 });
    this.playTone(1318.5, 1567.98, 0.14, 'triangle', 0.054, 0.045, { reverb: 0.24 });
    this.playTone(1567.98, 2093, 0.18, 'sine', 0.05, 0.09, { reverb: 0.28 });
  }

  rocketSalvo(count = 4) {
    const shots = Math.max(2, Math.min(6, count));
    for (let i = 0; i < shots; i++) {
      const d = i * 0.055;
      this.playFilteredNoise(0.12, 0.055, 'bandpass', 900, 2700, d, 1.5);
      this.playTone(420 + i * 35, 190, 0.1, 'triangle', 0.042, d);
    }
  }

  markLock() {
    this.playTone(1120, 1480, 0.065, 'sine', 0.052, 0);
    this.playTone(1480, 1960, 0.08, 'triangle', 0.048, 0.06);
  }

  turretDeploy() {
    this.playTone(155, 62, 0.14, 'triangle', 0.078, 0);
    this.playFilteredNoise(0.09, 0.058, 'bandpass', 950, 380, 0, 1.6);
    this.playTone(540, 820, 0.09, 'sine', 0.05, 0.07);
  }

  quantumRift() {
    this.playTone(95, 30, 0.48, 'sine', 0.12, 0, { priority: true });
    this.playTone(620, 180, 0.38, 'sawtooth', 0.075, 0, { detune: 16, lpFreq: 2400, reverb: 0.35 });
    this.playTone(930, 1860, 0.34, 'triangle', 0.055, 0.06, { detune: -16, reverb: 0.38 });
    this.playFilteredNoise(0.36, 0.085, 'bandpass', 2400, 420, 0.02, 2.0, { reverb: 0.32 });
  }

  chronoStop() {
    this.playTone(880, 220, 0.36, 'sine', 0.082, 0, { reverb: 0.34 });
    this.playTone(220, 660, 0.32, 'triangle', 0.062, 0.12, { reverb: 0.34 });
    this.playFilteredNoise(0.26, 0.06, 'highpass', 3200, 700, 0, 1.8);
  }

  heroDeployThud() {
    this.requestMusicDuck(0.3, 0.64);
    this.playSubPunch(165, 30, 0.36, 0.2, 0, { reverb: 0.16, clickFreq: 1700, clickGain: 0.08 });
    this.playTone(260, 62, 0.24, 'sawtooth', 0.085, 0, { lpFreq: 950, priority: true });
    this.playFilteredNoise(0.22, 0.11, 'lowpass', 720, 120, 0, 1.2, { priority: true });
  }

  heroSupportCast(kind: 'titan' | 'valkyrie' | 'nova') {
    if (kind === 'titan') {
      this.heroDeployThud();
      this.shieldDeploy(true);
      this.playTone(120, 42, 0.38, 'sine', 0.15, 0.08, { priority: true });
    } else if (kind === 'valkyrie') {
      this.rocketSalvo(5);
    } else {
      this.skillStasisStorm();
      this.repairHum();
    }
  }

  // ==================== ALL 10 BASE DEFENSE ULTS (charge / active / climax / vent) ====================

  ultCast(ultId: BaseDefenseUltId, phase: 'charge' | 'active' | 'climax' | 'vent') {
    if (phase === 'vent') {
      // Steam / heat vent release tail
      this.playFilteredNoise(0.34, 0.075, 'highpass', 2200, 650, 0, 1.4, { reverb: 0.2 });
      this.playTone(340, 110, 0.26, 'sine', 0.05, 0);
      return;
    }

    switch (ultId) {
      case 'circular_barrage':
        if (phase === 'charge') {
          this.playTone(240, 760, 0.24, 'sawtooth', 0.07, 0, { lpFreq: 2000 });
          this.playFilteredNoise(0.2, 0.06, 'bandpass', 800, 2400);
        } else {
          for (let i = 0; i < 4; i++) {
            this.playTone(680 + i * 70, 210, 0.065, 'sawtooth', 0.048, i * 0.055);
          }
        }
        break;

      case 'stasis_dome':
        if (phase === 'charge') {
          this.playTone(1480, 720, 0.26, 'triangle', 0.075, 0, { reverb: 0.3 });
          this.playFilteredNoise(0.22, 0.065, 'highpass', 3200, 1600);
        } else if (phase === 'climax') {
          this.comboReaction('shatter');
        } else {
          this.skillStasisStorm();
        }
        break;

      case 'aegis_ward':
        if (phase === 'charge') {
          this.heroDeployThud();
          this.shieldDeploy();
        } else {
          this.repairHum();
          this.playTone(587.33, 1174.66, 0.24, 'sine', 0.06, 0.04, { reverb: 0.28 });
        }
        break;

      case 'orbital_burn':
        if (phase === 'charge') {
          this.markLock();
          this.playTone(320, 960, 0.28, 'sawtooth', 0.065, 0.04, { lpFreq: 2200 });
        } else {
          this.skillOrbitalBeam();
        }
        break;

      case 'tesla_storm':
        if (phase === 'charge') {
          this.playFilteredNoise(0.26, 0.075, 'bandpass', 2400, 4200, 0, 2.8);
          this.playTone(880, 1680, 0.22, 'square', 0.05, 0, { lpFreq: 2800 });
        } else {
          for (let i = 0; i < 3; i++) {
            this.playFilteredNoise(0.08, 0.065, 'bandpass', 3400, 1400, i * 0.07, 2.6);
            this.playTone(1320 - i * 160, 380, 0.07, 'sawtooth', 0.052, i * 0.07);
          }
        }
        break;

      case 'carpet_salvo':
        if (phase === 'charge') {
          this.playTone(220, 520, 0.22, 'triangle', 0.07, 0);
          this.playFilteredNoise(0.18, 0.06, 'lowpass', 900, 2200);
        } else {
          this.rocketSalvo(6);
        }
        break;

      case 'gravity_singularity':
        if (phase === 'charge') {
          this.skillGravityWell(true);
        } else if (phase === 'climax') {
          this.playTone(105, 28, 0.45, 'sine', 0.13, 0, { priority: true });
          this.playFilteredNoise(0.4, 0.11, 'lowpass', 900, 120, 0, 1.0);
        } else {
          this.playTone(130, 55, 0.34, 'sine', 0.085, 0, { reverb: 0.25 });
        }
        break;

      case 'intercept_squadron':
        if (phase === 'charge') {
          this.turretDeploy();
          this.playTone(520, 1180, 0.22, 'triangle', 0.06, 0.05);
        } else {
          for (let i = 0; i < 4; i++) {
            this.playTone(640 + i * 110, 1240 + i * 80, 0.09, 'sine', 0.044, i * 0.045);
          }
        }
        break;

      case 'annihilation_beam':
        if (phase === 'charge') {
          this.playTone(180, 1480, 0.34, 'sawtooth', 0.075, 0, { lpFreq: 2800 });
          this.playTone(110, 44, 0.3, 'sine', 0.1, 0);
        } else {
          this.skillOrbitalBeam(true);
        }
        break;

      case 'supernova_collapse':
        if (phase === 'charge') {
          this.requestMusicDuck(0.42, 0.6);
          this.quantumRift();
          this.playSubPunch(120, 32, 0.44, 0.18, 0.05, { reverb: 0.26 });
        } else if (phase === 'climax') {
          this.requestMusicDuck(0.55, 0.52);
          this.playSubPunch(145, 24, 0.72, 0.24, 0, { reverb: 0.32, clickFreq: 2200, clickGain: 0.095 });
          this.playFilteredNoise(0.62, 0.155, 'lowpass', 1800, 110, 0, 0.9, { priority: true });
          this.playTone(920, 180, 0.48, 'sawtooth', 0.1, 0.08, { reverb: 0.34, priority: true });
        } else {
          this.playSubPunch(130, 36, 0.32, 0.15, 0);
          this.playTone(220, 680, 0.34, 'triangle', 0.09, 0, { reverb: 0.3 });
        }
        break;
    }
  }

  // ==================== BOSS & TELEGRAPH SFX ====================

  stasisStrike() {
    this.playTone(920, 310, 0.12, 'sawtooth', 0.048);
    this.playTone(1480, 1120, 0.11, 'sine', 0.044);
    this.playFilteredNoise(0.07, 0.04, 'highpass', 2800, 1800);
  }

  bossWarning() {
    this.playTone(220, 185, 0.22, 'sawtooth', 0.08, 0, { lpFreq: 900 });
    this.playTone(110, 92, 0.24, 'sawtooth', 0.075, 0, { lpFreq: 750, detune: 14 });
    this.playTone(220, 185, 0.26, 'sawtooth', 0.08, 0.24, { lpFreq: 900 });
    this.playTone(110, 92, 0.28, 'sawtooth', 0.075, 0.24, { lpFreq: 750, detune: -14 });
  }

  bossFastTelegraph(debuff: 'stun' | 'slow' | 'weaken' | 'skill_lock' | 'aim_glitch') {
    const spec: Record<typeof debuff, [number, number, OscillatorType]> = {
      stun: [920, 1480, 'sawtooth'],
      slow: [760, 520, 'sine'],
      weaken: [540, 360, 'triangle'],
      skill_lock: [680, 320, 'square'],
      aim_glitch: [1040, 620, 'sawtooth'],
    };
    const [f1, f2, wave] = spec[debuff];
    this.playTone(f1, f2, 0.085, wave, 0.075, 0, { lpFreq: 2400 });
    this.playTone(f2 * 1.15, f2 * 1.35, 0.085, 'sine', 0.065, 0.085);
  }

  debuffApply(debuff: 'stun' | 'slow' | 'weaken' | 'skill_lock' | 'aim_glitch') {
    if (debuff === 'stun') {
      this.playNoise(0.14, 0.095, 1400);
      this.playTone(620, 160, 0.16, 'sawtooth', 0.085, 0);
    } else if (debuff === 'slow') {
      this.playTone(880, 260, 0.18, 'sine', 0.078, 0);
      this.playNoise(0.1, 0.05, 2200);
    } else if (debuff === 'weaken') {
      this.playTone(340, 110, 0.2, 'sawtooth', 0.082, 0);
    } else if (debuff === 'skill_lock') {
      this.playTone(480, 220, 0.11, 'square', 0.068, 0, { lpFreq: 1600 });
      this.playTone(320, 140, 0.14, 'square', 0.068, 0.08, { lpFreq: 1400 });
    } else {
      this.playTone(960, 410, 0.08, 'sawtooth', 0.072, 0);
      this.playTone(510, 990, 0.09, 'triangle', 0.062, 0.06);
    }
  }

  cleanse() {
    this.playTone(587.33, 880, 0.14, 'sine', 0.075, 0, { reverb: 0.3 });
    this.playTone(880, 1174.66, 0.18, 'triangle', 0.07, 0.05, { reverb: 0.32 });
    this.playTone(1174.66, 1567.98, 0.22, 'sine', 0.06, 0.1, { reverb: 0.36 });
    this.playFilteredNoise(0.16, 0.036, 'highpass', 3200, 4800, 0.02, 1.4, { reverb: 0.28 });
  }

  bossBeam() {
    this.playTone(95, 42, 0.55, 'sine', 0.11, 0);
    this.playFilteredNoise(0.52, 0.1, 'lowpass', 1400, 280, 0, 1.2);
    this.playTone(420, 110, 0.52, 'sawtooth', 0.088, 0, { lpFreq: 2000 });
  }

  dodge() {
    if (!this.throttle('dodge', 55)) return;
    this.playFilteredNoise(0.12, 0.048, 'bandpass', 400, 2600, 0, 1.4);
    this.playTone(580, 960, 0.1, 'triangle', 0.068, 0);
    this.playTone(960, 1320, 0.11, 'sine', 0.058, 0.035);
  }

  interceptShot() {
    this.playTone(620, 1180, 0.11, 'triangle', 0.082, 0);
    this.playTone(940, 1480, 0.14, 'sine', 0.068, 0.02);
    this.playNoise(0.08, 0.055, 1800);
  }

  moduleDestroy() {
    this.playNoise(0.3, 0.12, 420);
    this.playTone(320, 75, 0.28, 'sawtooth', 0.095, 0);
    this.playTone(660, 220, 0.22, 'triangle', 0.072, 0.04);
    this.playTone(1850, 920, 0.08, 'square', 0.04, 0.02, { hpFreq: 2200 });
  }

  upgradePick() {
    this.playTone(523, 659, 0.1, 'triangle', 0.058, 0, { reverb: 0.14 });
    this.playTone(659, 784, 0.14, 'triangle', 0.058, 0.08, { reverb: 0.18 });
  }

  victory() {
    this.playTone(130.81, 130.81, 0.65, 'sine', 0.085, 0, { reverb: 0.25 });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.003, 0.34, 'triangle', 0.07, i * 0.1, { reverb: 0.32 });
    });
  }

  // ==================== ALL 20 BOSS FATALITIES (UNIQUE SUB-BLAST & CLIMAX) ====================

  bossDefeatHitStop() {
    this.playTone(170, 52, 0.2, 'sine', 0.13, 0, { priority: true });
    this.playTone(1240, 310, 0.12, 'triangle', 0.065, 0, { priority: true });
    this.playFilteredNoise(0.14, 0.1, 'bandpass', 1600, 420, 0, 1.8, { priority: true });
  }

  bossDefeatSubBlast(animType: BossDefeatAnimType, stepIndex: number, totalSteps: number) {
    const intensity = 0.55 + 0.45 * (stepIndex / Math.max(1, totalSteps - 1));
    if (animType === 'chain_detonation') {
      this.playFilteredNoise(0.24, 0.095 * intensity, 'lowpass', 420 + stepIndex * 45, 110, 0, 0.9);
      this.playTone(135 + stepIndex * 12, 38, 0.24, 'sawtooth', 0.075 * intensity, 0);
      this.playTone(92 + stepIndex * 6, 34, 0.22, 'sine', 0.09 * intensity, 0.01);
    } else if (animType === 'reactor_collapse') {
      const baseFreq = 160 + stepIndex * 58;
      this.playTone(baseFreq, baseFreq * 1.48, 0.22, 'sine', 0.072 * intensity, 0);
      this.playTone(baseFreq * 2, baseFreq * 2.4, 0.15, 'triangle', 0.044 * intensity, 0.02);
      this.playFilteredNoise(0.16, 0.062 * intensity, 'bandpass', 900 + stepIndex * 220, 1800, 0, 2.2);
    } else if (animType === 'rift_collapse') {
      const f1 = 360 + (stepIndex % 3) * 210;
      const f2 = stepIndex % 2 === 0 ? 115 : 880;
      this.playTone(f1, f2, 0.14, 'square', 0.05 * intensity, 0);
      this.playTone(120 + stepIndex * 18, 48, 0.19, 'sawtooth', 0.062 * intensity, 0.02);
      this.playFilteredNoise(0.13, 0.072 * intensity, 'bandpass', 1800, 520, 0, 3.0);
    } else if (animType === 'cryo_shatter') {
      const f = 820 + stepIndex * 155;
      this.playTone(f, f * 1.4, 0.13, 'triangle', 0.068 * intensity, 0);
      this.playTone(f * 1.5, f * 0.85, 0.15, 'sine', 0.054 * intensity, 0.02);
      this.playFilteredNoise(0.15, 0.08 * intensity, 'highpass', 2100, 3400, 0, 1.8);
    } else if (animType === 'orbital_annihilation') {
      const lockFreq = 640 + stepIndex * 260;
      this.playTone(lockFreq, lockFreq * 1.18, 0.14, 'triangle', 0.075 * intensity, 0);
      this.playTone(lockFreq * 1.5, lockFreq * 1.85, 0.12, 'sine', 0.052 * intensity, 0.03);
    } else if (animType === 'plasma_bisection') {
      const f = 920 + (stepIndex % 3) * 240;
      this.playFilteredNoise(0.12, 0.072 * intensity, 'highpass', 2200, 3400, 0, 2.0);
      this.playTone(f, f * 0.52, 0.11, 'sawtooth', 0.052 * intensity, 0);
    } else if (animType === 'singularity_implosion') {
      const startF = Math.max(70, 240 - stepIndex * 26);
      this.playTone(startF, startF * 0.54, 0.28, 'sine', 0.092 * intensity, 0);
      this.playTone(startF * 1.5, startF * 0.72, 0.24, 'triangle', 0.052 * intensity, 0.02);
      this.playFilteredNoise(0.22, 0.062 * intensity, 'lowpass', 380, 90, 0, 1.4);
    } else if (animType === 'antimatter_collapse') {
      // Dissonant ring-mod/FM crackle unique to antimatter
      const amF = 310 + stepIndex * 95;
      this.playTone(amF, amF * 0.42, 0.18, 'sawtooth', 0.065 * intensity, 0, { detune: 38 });
      this.playTone(amF * 1.414, amF * 1.85, 0.15, 'square', 0.044 * intensity, 0.015, { detune: -34, lpFreq: 2200 });
      this.playFilteredNoise(0.14, 0.075 * intensity, 'bandpass', 2100, 620, 0, 3.2);
    } else if (animType === 'emp_execution') {
      const arcFreq = 1100 + (stepIndex % 4) * 290;
      this.playFilteredNoise(0.13, 0.088 * intensity, 'bandpass', 2600, 900, 0, 2.6);
      this.playTone(arcFreq, 240, 0.1, 'sawtooth', 0.062 * intensity, 0);
      this.playTone(arcFreq * 1.35, 420, 0.09, 'square', 0.038 * intensity, 0.015);
    } else if (animType === 'solar_meltdown') {
      const turbFreq = 160 + stepIndex * 85;
      this.playTone(turbFreq, turbFreq * 1.25, 0.24, 'sawtooth', 0.07 * intensity, 0, { lpFreq: 1100 });
      this.playTone(turbFreq * 0.5, turbFreq * 0.72, 0.26, 'sine', 0.082 * intensity, 0);
      this.playFilteredNoise(0.22, 0.08 * intensity, 'lowpass', 850 + stepIndex * 180, 220, 0, 1.2);
    } else if (animType === 'fusion_corona') {
      // Resonant thermonuclear harmonic plasma ring (distinct from solar_meltdown)
      const f = 340 + stepIndex * 120;
      this.playTone(f, f * 1.5, 0.2, 'triangle', 0.068 * intensity, 0, { detune: 14, reverb: 0.2 });
      this.playTone(f * 2.0, f * 3.0, 0.18, 'sine', 0.048 * intensity, 0.02, { detune: -14, reverb: 0.22 });
      this.playFilteredNoise(0.16, 0.065 * intensity, 'bandpass', 1800, 3400, 0, 2.4);
    } else if (animType === 'gravity_crush') {
      const pressFreq = 155 - stepIndex * 14;
      this.playTone(Math.max(58, pressFreq), Math.max(42, pressFreq * 0.72), 0.26, 'sawtooth', 0.082 * intensity, 0);
      this.playTone(420 + stepIndex * 90, 260 + stepIndex * 70, 0.16, 'triangle', 0.052 * intensity, 0.02);
      this.playFilteredNoise(0.22, 0.088 * intensity, 'bandpass', 520 + stepIndex * 110, 280, 0, 2.2);
    } else if (animType === 'sonic_shatter') {
      const resFreq = 860 + stepIndex * 220;
      this.playTone(resFreq, resFreq * 1.12, 0.16, 'sine', 0.075 * intensity, 0);
      this.playTone(resFreq * 1.5, resFreq * 1.62, 0.14, 'triangle', 0.046 * intensity, 0.02);
      this.playFilteredNoise(0.12, 0.058 * intensity, 'highpass', 2400, 3600, 0, 2.4);
    } else if (animType === 'nano_swarm_consume') {
      const buzz = 540 + (stepIndex % 3) * 190 + stepIndex * 45;
      this.playTone(buzz, buzz * 1.24, 0.12, 'triangle', 0.06 * intensity, 0);
      this.playTone(buzz * 0.5, buzz * 0.68, 0.14, 'sawtooth', 0.038 * intensity, 0.015);
      this.playFilteredNoise(0.14, 0.07 * intensity, 'bandpass', 1900 + stepIndex * 160, 2800, 0, 2.8);
    } else if (animType === 'hyperdrive_overload') {
      const warpF = 240 + stepIndex * 145;
      this.playTone(warpF, warpF * 1.65, 0.22, 'sine', 0.072 * intensity, 0);
      this.playTone(warpF * 2, warpF * 2.8, 0.18, 'triangle', 0.046 * intensity, 0.02);
      this.playFilteredNoise(0.18, 0.066 * intensity, 'bandpass', 1100 + stepIndex * 320, 2400, 0, 1.9);
    } else if (animType === 'laser_grid_slice') {
      const cutF = 1650 + (stepIndex % 2) * 420;
      this.playTone(cutF, 420, 0.11, 'sawtooth', 0.07 * intensity, 0);
      this.playFilteredNoise(0.1, 0.075 * intensity, 'highpass', 2600, 1200, 0, 2.1);
    } else if (animType === 'orbital_barrage') {
      const strikeF = 780 + (stepIndex % 4) * 180;
      this.playTone(strikeF, 160, 0.13, 'sawtooth', 0.072 * intensity, 0);
      this.playFilteredNoise(0.14, 0.082 * intensity, 'bandpass', 1500, 420, 0, 1.5);
    } else if (animType === 'acid_dissolve') {
      this.playFilteredNoise(0.2, 0.08 * intensity, 'bandpass', 1400 + stepIndex * 140, 2400, 0, 2.5);
      this.playTone(260 + stepIndex * 35, 190, 0.16, 'triangle', 0.05 * intensity, 0.01);
    } else if (animType === 'chrono_fracture') {
      // Clock ticks + reverse time sweep
      this.playTone(1320, 1320, 0.035, 'triangle', 0.062 * intensity, 0);
      this.playTone(320 + stepIndex * 90, 960 + stepIndex * 110, 0.18, 'sine', 0.06 * intensity, 0.04, { reverb: 0.22 });
    } else if (animType === 'quantum_vaporize') {
      // High-frequency HP vaporization bursts
      this.playFilteredNoise(0.14, 0.078 * intensity, 'highpass', 4200, 1400, 0, 2.0);
      this.playTone(1480 + stepIndex * 180, 620, 0.12, 'sine', 0.054 * intensity, 0.01, { reverb: 0.2 });
    }
  }

  bossDefeatClimax(animType: BossDefeatAnimType) {
    this.requestMusicDuck(0.42, 0.56);

    if (animType === 'plasma_bisection') {
      this.playTone(1950, 210, 0.26, 'sawtooth', 0.105, 0, { priority: true });
      this.playTone(2600, 480, 0.18, 'triangle', 0.08, 0.01, { priority: true });
      this.playFilteredNoise(0.24, 0.13, 'highpass', 2400, 620, 0, 1.6, { priority: true });
      // Dense sub-punch at 0.08s
      this.playTone(115, 32, 0.38, 'sine', 0.14, 0.08, { priority: true });
      return;
    }

    if (animType === 'singularity_implosion') {
      // 0.12s vacuum silence before colossal rupture impact
      this.playTone(110, 24, 0.9, 'sine', 0.17, 0.12, { priority: true });
      this.playTone(540, 38, 0.82, 'sawtooth', 0.095, 0.12, { priority: true });
      this.playFilteredNoise(0.8, 0.16, 'lowpass', 680, 75, 0.12, 0.9, { priority: true });
      return;
    }

    // Core sub-bass explosion
    this.playTone(105, 24, 0.9, 'sine', 0.17, 0, { priority: true });
    this.playTone(148, 30, 0.7, 'triangle', 0.12, 0, { priority: true });
    this.playTone(76, 22, 0.82, 'sawtooth', 0.072, 0.02, { priority: true });
    this.playFilteredNoise(0.86, 0.16, 'lowpass', 620, 75, 0, 0.85, { priority: true });

    if (animType === 'chain_detonation') {
      [0.05, 0.11, 0.18].forEach((d, idx) => {
        this.playTone(210 - idx * 30, 48, 0.18, 'sawtooth', 0.08, d, { priority: true });
        this.playFilteredNoise(0.16, 0.1, 'bandpass', 1200 - idx * 200, 260, d, 1.2, { priority: true });
      });
    } else if (animType === 'reactor_collapse') {
      this.playTone(220, 980, 0.34, 'sine', 0.068, 0);
      this.playTone(880, 140, 0.65, 'triangle', 0.072, 0.08);
    } else if (animType === 'rift_collapse') {
      this.playTone(680, 58, 0.42, 'sawtooth', 0.078, 0);
      this.playTone(1320, 240, 0.3, 'sine', 0.058, 0.05);
    } else if (animType === 'cryo_shatter' || animType === 'sonic_shatter') {
      const shards =
        animType === 'sonic_shatter'
          ? [1318.5, 1760.0, 2349.3, 1567.98, 2093.0, 2637.0]
          : [1174.66, 1567.98, 2093.0, 1396.91, 1760.0];
      shards.forEach((freq, idx) => {
        this.playTone(freq, freq * 0.72, 0.28, 'triangle', 0.05, idx * 0.04, { reverb: 0.22 });
      });
    } else if (animType === 'orbital_annihilation') {
      // Long low sawtooth ground burn
      this.playTone(240, 62, 1.0, 'sawtooth', 0.095, 0, { lpFreq: 1400, priority: true });
      this.playFilteredNoise(0.95, 0.13, 'lowpass', 1200, 240, 0, 1.0);
    } else if (animType === 'orbital_barrage') {
      // 4 rapid staggered orbital strikes
      [0, 0.11, 0.22, 0.34].forEach((d, idx) => {
        this.playTone(980 - idx * 140, 140, 0.2, 'sawtooth', 0.08, d, { priority: true });
        this.playFilteredNoise(0.18, 0.1, 'bandpass', 1600, 340, d, 1.4);
      });
    } else if (animType === 'antimatter_collapse') {
      // Dissonant FM/ring-mod antimatter tear
      this.playTone(420, 54, 0.72, 'sawtooth', 0.09, 0.03, { detune: 42, priority: true });
      this.playTone(594, 78, 0.65, 'square', 0.065, 0.05, { detune: -38, lpFreq: 2000 });
      this.playFilteredNoise(0.58, 0.12, 'bandpass', 2400, 420, 0.02, 2.8);
    } else if (animType === 'emp_execution') {
      this.playTone(1680, 140, 0.65, 'square', 0.062, 0, { lpFreq: 2400 });
      this.playTone(840, 88, 0.78, 'sawtooth', 0.082, 0.03);
      this.playFilteredNoise(0.62, 0.13, 'bandpass', 2800, 480, 0, 1.8);
    } else if (animType === 'solar_meltdown') {
      // Low roaring fire wash
      this.playTone(180, 54, 0.92, 'sawtooth', 0.092, 0.02, { lpFreq: 900 });
      this.playFilteredNoise(0.95, 0.15, 'lowpass', 1100, 140, 0, 0.7);
    } else if (animType === 'fusion_corona') {
      // Ringing thermonuclear plasma harmonics
      [440, 659.25, 880, 1318.5].forEach((f, idx) => {
        this.playTone(f, f * 1.18, 0.55, 'triangle', 0.058, idx * 0.04, { detune: 12, reverb: 0.3 });
      });
      this.playFilteredNoise(0.75, 0.12, 'bandpass', 2200, 680, 0.02, 2.0);
    } else if (animType === 'gravity_crush') {
      this.playTone(880, 72, 0.55, 'sawtooth', 0.092, 0);
      this.playTone(1640, 280, 0.32, 'triangle', 0.068, 0.02);
      this.playFilteredNoise(0.65, 0.14, 'bandpass', 960, 180, 0, 1.2);
    } else if (animType === 'nano_swarm_consume') {
      [659.25, 880.0, 1174.66, 1567.98].forEach((f, idx) => {
        this.playTone(f, f * 1.18, 0.42, 'sine', 0.052, idx * 0.05, { reverb: 0.26 });
      });
    } else if (animType === 'hyperdrive_overload') {
      this.playTone(2200, 120, 0.34, 'sine', 0.105, 0);
      this.playTone(420, 1850, 0.16, 'triangle', 0.082, 0);
      this.playFilteredNoise(0.45, 0.13, 'highpass', 1800, 320, 0.02, 1.4);
    } else if (animType === 'laser_grid_slice') {
      [0, 0.09, 0.18, 0.28, 0.4].forEach((d, idx) => {
        this.playTone(320 + idx * 65, 65, 0.22, 'sawtooth', 0.072, d);
        this.playFilteredNoise(0.18, 0.095, 'bandpass', 1400 + idx * 200, 360, d, 1.4);
      });
    } else if (animType === 'acid_dissolve') {
      // Descending acid hiss 2200 -> 260 Hz + dull pop
      this.playFilteredNoise(0.75, 0.14, 'bandpass', 2200, 260, 0, 2.2);
      this.playTone(260, 82, 0.36, 'triangle', 0.075, 0.08);
    } else if (animType === 'chrono_fracture') {
      // Clock ticks + reverse time sweep
      [0, 0.08, 0.16].forEach((d) => this.playTone(1480, 1480, 0.04, 'triangle', 0.06, d));
      this.playTone(240, 1480, 0.52, 'sine', 0.08, 0.06, { reverb: 0.32 });
    } else if (animType === 'quantum_vaporize') {
      // High-frequency HP vaporization bursts
      [0, 0.09, 0.19, 0.3].forEach((d, idx) => {
        this.playFilteredNoise(0.18, 0.1, 'highpass', 4500 - idx * 450, 1200, d, 1.8, { reverb: 0.25 });
      });
    }
  }

  bossDefeatVictoryChord(sectorId?: SectorId) {
    // Transpose triumphant major 9 chord to current Sector root MIDI
    const rootMidi = sectorId ? SECTOR_ROOT_MIDI_MAP[sectorId] ?? 38 : 38;
    const transpose = Math.pow(2, (rootMidi - 38) / 12);
    const chord = [
      { freq: 293.66, type: 'triangle' as OscillatorType, gain: 0.062, delay: 0 },
      { freq: 440.0, type: 'triangle' as OscillatorType, gain: 0.056, delay: 0.04 },
      { freq: 587.33, type: 'sine' as OscillatorType, gain: 0.062, delay: 0.08 },
      { freq: 739.99, type: 'triangle' as OscillatorType, gain: 0.052, delay: 0.12 },
      { freq: 880.0, type: 'sine' as OscillatorType, gain: 0.048, delay: 0.17 },
      { freq: 1174.66, type: 'sine' as OscillatorType, gain: 0.04, delay: 0.22 },
    ];
    for (const n of chord) {
      const f = n.freq * transpose;
      this.playTone(f, f * 1.004, 0.95, n.type, n.gain, n.delay, { reverb: 0.35, priority: true });
    }
  }

  defeat() {
    this.playTone(110, 45, 0.75, 'sine', 0.09, 0);
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.94, 0.3, 'sawtooth', 0.055, i * 0.14, {
        lpFreq: 1100,
        lpEndFreq: 240,
        reverb: 0.2,
      });
    });
  }

  actUnlockRumble() {
    this.requestMusicDuck(0.55, 0.55);
    this.playTone(92, 34, 1.05, 'sawtooth', 0.1, 0, { lpFreq: 700, priority: true });
    this.playTone(62, 28, 1.15, 'triangle', 0.11, 0.04, { priority: true });
    this.playFilteredNoise(1.1, 0.15, 'lowpass', 480, 95, 0, 0.9, { priority: true });
    this.playTone(340, 48, 0.55, 'sawtooth', 0.11, 0.32, { priority: true });
    this.playFilteredNoise(0.58, 0.16, 'bandpass', 1100, 180, 0.32, 1.0, { priority: true });
  }

  actSectorBlast(sectorStepIndex: number) {
    const pitchBoost = 1 + Math.min(10, sectorStepIndex) * 0.065;
    this.playTone(170 * pitchBoost, 48, 0.24, 'sawtooth', 0.082, 0);
    this.playFilteredNoise(0.22, 0.105, 'bandpass', 950 * pitchBoost, 240, 0, 1.1);
    this.playTone(420 * pitchBoost, 680 * pitchBoost, 0.18, 'triangle', 0.058, 0.03);
  }

  actUnlockFinale() {
    const notes = [329.63, 440.0, 554.37, 659.25, 880.0];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 1.006, 0.85, idx % 2 === 0 ? 'triangle' : 'sine', 0.06, idx * 0.045, {
        reverb: 0.32,
        priority: true,
      });
    });
    this.playFilteredNoise(0.45, 0.085, 'highpass', 1400, 500, 0.05, 1.2);
  }
}

export const soundEngine = new SoundEngine();
