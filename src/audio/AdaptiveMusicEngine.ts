import { MusicThemeId, SectorId } from '../types/game';
import { SECTOR_ROOT_MIDI_MAP, soundEngine } from './soundEngine';

export type AdaptiveMusicMode = 'combat' | 'base' | 'reflex' | 'siege';

export interface AdaptiveMusicState {
  hpRatio: number; // 0..1
  enemyCount: number;
  closestEnemyProgress: number; // 0..1
  bossActive: boolean;
  bossPhase: 1 | 2 | 3;
  overdriveActive: boolean;
  stasisActive: boolean;
  paused: boolean;
  speedMultiplier: 1 | 2;
  isDeepRaid?: boolean;
  mode?: AdaptiveMusicMode;
  combo?: number;
  modalOpen?: boolean;
}

const DEFAULT_STATE: AdaptiveMusicState = {
  hpRatio: 1,
  enemyCount: 0,
  closestEnemyProgress: 0,
  bossActive: false,
  bossPhase: 1,
  overdriveActive: false,
  stasisActive: false,
  paused: false,
  speedMultiplier: 1,
  isDeepRaid: false,
  mode: 'combat',
  combo: 0,
  modalOpen: false,
};

const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10, 12];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11, 12];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10, 12];

// 3 chord progressions across Acts
const PROGRESSION_STD = [0, 8, 10, 7, 0, 5, 10, 7];
const PROGRESSION_ACT3 = [0, 5, 8, 11, 0, 3, 8, 7];
const PROGRESSION_ACT7 = [0, 7, 8, 10, 0, 1, 5, 7];
const PROGRESSION_BASE = [0, 5, 8, 10, 0, 7, 5, 3];

const BASS_CALM = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0];
const BASS_MID = [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 3, 0, 2, 0];
const BASS_HIGH = [1, 1, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 3, 1, 2, 3];
const BASS_REFLEX = [1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 2, 3, 0];

const ARP_STD = [0, 2, 4, 7, 4, 2, 5, 4, 0, 2, 4, 7, 6, 4, 2, 4];
const ARP_QUANTUM = [0, 4, 7, 11, 7, 4, 3, 7, 0, 4, 7, 12, 8, 7, 4, 2];
const ARP_ACT7 = [0, 1, 4, 7, 8, 7, 4, 1, 0, 3, 7, 10, 8, 7, 5, 3];

// 4 Boss Lead motifs by Act
const BOSS_LEADS: Array<[number[], number[]]> = [
  [
    [7, -1, 6, -1, 4, -1, 5, 4, 2, -1, -1, 4, 3, -1, 2, -1],
    [7, -1, 9, -1, 7, 6, 4, -1, 5, -1, 4, 2, 0, -1, -1, -1],
  ],
  [
    [0, -1, 3, 4, 7, -1, 6, 4, 3, -1, 1, -1, 0, -1, 4, 3],
    [7, 8, 7, -1, 5, 4, 3, -1, 4, -1, 3, 1, 0, -1, -1, -1],
  ],
  [
    [7, -1, 10, -1, 11, 10, 7, -1, 8, 7, 5, -1, 4, -1, 2, -1],
    [12, -1, 11, 8, 7, -1, 5, 4, 7, -1, 4, 2, 0, -1, -1, -1],
  ],
  [
    [0, 7, 8, -1, 7, 5, 3, -1, 1, 3, 5, -1, 7, -1, 8, 7],
    [10, -1, 8, 7, 5, -1, 3, 1, 0, -1, 3, 5, 7, -1, -1, -1],
  ],
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getActIndex(sectorId: SectorId): number {
  return Math.max(0, Math.min(9, Math.floor((sectorId - 1) / 10)));
}

export class AdaptiveMusicEngine {
  private running = false;
  private schedulerId: number | null = null;
  private stopTimeoutId: number | null = null;
  private duckTimeoutId: number | null = null;
  private hiddenPaused = false;

  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sectorId: SectorId = 1;
  private theme: MusicThemeId = 'adaptive';
  private mode: AdaptiveMusicMode = 'combat';
  private state: AdaptiveMusicState = { ...DEFAULT_STATE };

  private currentBpm = 106;
  private targetBpm = 106;
  private intensity = 0.22;
  private musicVolume = 0.75;
  private nextStepTime = 0;
  private stepIndex = 0;
  private barIndex = 0;

  // Cached AudioParam targets to prevent 60fps AudioParam spam
  private lastGainTarget = -1;
  private lastCutoffTarget = -1;
  private lastParamSignature = '';

  constructor() {
    soundEngine.onMuteChange((muted) => {
      if (muted) {
        this.applyMasterGain(0, 0.06, true);
      } else if (this.running) {
        this.ensureBus();
        this.syncAudioParameters(true);
      }
    });

    soundEngine.onUnlock(() => {
      if (this.running && !soundEngine.isMuted() && this.musicVolume > 0.001) {
        const ctx = this.ensureBus();
        if (ctx) {
          this.nextStepTime = ctx.currentTime + 0.06;
          this.syncAudioParameters(true);
        }
      }
    });

    soundEngine.onMusicDuck((durationSec, duckFactor) => {
      this.duck(durationSec, duckFactor);
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.running) return;
        if (document.hidden) {
          this.hiddenPaused = true;
          if (this.schedulerId !== null) {
            window.clearInterval(this.schedulerId);
            this.schedulerId = null;
          }
          this.applyMasterGain(0, 0.08, true);
        } else if (this.hiddenPaused) {
          this.hiddenPaused = false;
          const ctx = this.ensureBus();
          if (ctx) {
            this.nextStepTime = ctx.currentTime + 0.08;
            this.syncAudioParameters(true);
          }
          if (this.running && this.schedulerId === null) {
            this.schedulerId = window.setInterval(() => this.tick(), 25);
          }
        }
      });
    }
  }

  getDebugStats() {
    return {
      running: this.running,
      mode: this.mode,
      theme: this.theme,
      currentBpm: Math.round(this.currentBpm),
      sectorId: this.sectorId,
      volume: this.musicVolume,
      hasBus: Boolean(this.masterGain && this.masterFilter && this.compressor),
    };
  }

  setTheme(theme: MusicThemeId) {
    if (this.theme === theme) return;
    this.theme = theme;
    if (this.running) {
      this.recomputeTargets();
      this.syncAudioParameters(true);
    }
  }

  getTheme(): MusicThemeId {
    return this.theme;
  }

  setVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.running) {
      if (this.musicVolume > 0.001) {
        this.ensureBus();
      }
      this.syncAudioParameters(true);
    }
  }

  getVolume(): number {
    return this.musicVolume;
  }

  getMode(): AdaptiveMusicMode {
    return this.mode;
  }

  isRunning(): boolean {
    return this.running;
  }

  duck(durationSec = 0.35, factor = 0.63) {
    if (!this.duckGain || !this.running) return;
    const ctx = this.duckGain.context;
    const now = ctx.currentTime;
    try {
      this.duckGain.gain.cancelScheduledValues(now);
      this.duckGain.gain.setTargetAtTime(Math.max(0.2, Math.min(1, factor)), now, 0.03);
      if (this.duckTimeoutId !== null) {
        window.clearTimeout(this.duckTimeoutId);
      }
      this.duckTimeoutId = window.setTimeout(() => {
        this.duckTimeoutId = null;
        if (!this.duckGain) return;
        try {
          const t = this.duckGain.context.currentTime;
          this.duckGain.gain.cancelScheduledValues(t);
          this.duckGain.gain.setTargetAtTime(1.0, t, 0.14);
        } catch {
          // ignore
        }
      }, Math.max(80, durationSec * 1000));
    } catch {
      // ignore
    }
  }

  start(sectorId: SectorId | number, isDeepRaid = false, mode: AdaptiveMusicMode = 'combat') {
    if (this.stopTimeoutId !== null) {
      window.clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }

    this.sectorId = Math.max(1, Math.min(100, Math.round(sectorId))) as SectorId;
    this.mode = mode;
    this.state = { ...DEFAULT_STATE, isDeepRaid, mode };
    this.hiddenPaused = false;

    const startBpm = this.getInitialBpm(mode);
    this.currentBpm = startBpm;
    this.targetBpm = startBpm;
    this.intensity =
      mode === 'base'
        ? 0.14
        : mode === 'reflex'
          ? 0.62
          : mode === 'siege'
            ? 0.4
            : isDeepRaid
              ? 0.42
              : 0.22;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.running = true;

    const ctx = this.ensureBus();
    if (ctx) {
      this.nextStepTime = ctx.currentTime + 0.06;
      this.syncAudioParameters(true);
    }

    if (this.schedulerId === null && (typeof document === 'undefined' || !document.hidden)) {
      this.schedulerId = window.setInterval(() => this.tick(), 25);
    }
  }

  private getInitialBpm(mode: AdaptiveMusicMode): number {
    if (mode === 'base') return this.theme === 'synthwave' ? 82 : 76;
    if (mode === 'reflex') return this.theme === 'ambient' ? 116 : 124;
    if (mode === 'siege') return this.theme === 'ambient' ? 96 : this.theme === 'synthwave' ? 116 : 110;
    return this.theme === 'ambient' ? 92 : this.theme === 'synthwave' ? 114 : 106;
  }

  setSector(sectorId: SectorId) {
    this.sectorId = sectorId;
  }

  update(nextState: Partial<AdaptiveMusicState>) {
    const prevBossActive = this.state.bossActive;
    const prevBossPhase = this.state.bossPhase;

    if (nextState.mode && nextState.mode !== this.mode) {
      this.mode = nextState.mode;
    }
    this.state = { ...this.state, ...nextState, mode: this.mode };
    this.recomputeTargets();

    if (this.running) {
      this.syncAudioParameters(false);

      // Boss entry or phase transition stinger
      if (this.mode !== 'base') {
        if (!prevBossActive && this.state.bossActive) {
          this.triggerBossStinger(false);
        } else if (this.state.bossActive && this.state.bossPhase > prevBossPhase) {
          this.triggerBossStinger(true);
        }
      }
    }
  }

  stop(fadeSeconds = 0.32) {
    this.running = false;
    this.hiddenPaused = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.duckTimeoutId !== null) {
      window.clearTimeout(this.duckTimeoutId);
      this.duckTimeoutId = null;
    }

    this.applyMasterGain(0, fadeSeconds, true);

    if (this.stopTimeoutId !== null) {
      window.clearTimeout(this.stopTimeoutId);
    }
    this.stopTimeoutId = window.setTimeout(() => {
      this.stopTimeoutId = null;
      if (!this.running) {
        this.lastGainTarget = -1;
        this.lastCutoffTarget = -1;
        this.lastParamSignature = '';
      }
    }, Math.max(50, fadeSeconds * 1000 + 40));
  }

  private ensureBus(): AudioContext | null {
    if (soundEngine.isMuted()) return null;
    const ctx = soundEngine.getContext();
    if (!ctx) return null;

    if (!this.masterGain || this.masterGain.context !== ctx) {
      try {
        this.masterFilter = ctx.createBiquadFilter();
        this.masterFilter.type = 'lowpass';
        this.masterFilter.frequency.setValueAtTime(1600, ctx.currentTime);
        this.masterFilter.Q.setValueAtTime(0.95, ctx.currentTime);

        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
        this.compressor.knee.setValueAtTime(14, ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4, ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.008, ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, ctx.currentTime);

        this.duckGain = ctx.createGain();
        this.duckGain.gain.setValueAtTime(1.0, ctx.currentTime);

        this.masterGain = ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

        this.masterFilter.connect(this.compressor);
        this.compressor.connect(this.duckGain);
        this.duckGain.connect(this.masterGain);
        this.masterGain.connect(ctx.destination);

        this.noiseBuffer = this.createNoiseBuffer(ctx);
        this.lastGainTarget = -1;
        this.lastCutoffTarget = -1;
      } catch {
        return null;
      }
    }

    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyMasterGain(target: number, timeConstant: number, force = false) {
    if (!this.masterGain) return;
    const clamped = Math.max(0.0001, target);
    if (!force && Math.abs(clamped - this.lastGainTarget) < 0.004) return;
    this.lastGainTarget = clamped;

    const ctx = this.masterGain.context;
    const now = ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(clamped, now, Math.max(0.02, timeConstant));
    } catch {
      // ignore
    }
  }

  private recomputeTargets() {
    const {
      hpRatio,
      enemyCount,
      closestEnemyProgress,
      bossActive,
      bossPhase,
      overdriveActive,
      stasisActive,
      speedMultiplier,
      isDeepRaid,
      combo = 0,
    } = this.state;

    if (this.mode === 'base') {
      this.intensity = 0.15;
      this.targetBpm = this.theme === 'synthwave' ? 82 : this.theme === 'ambient' ? 74 : 78;
      return;
    }

    if (this.mode === 'reflex') {
      const comboBoost = Math.min(1, combo / 30);
      let raw = 0.52 + comboBoost * 0.35 + (bossActive ? 0.15 : 0);
      if (this.theme === 'ambient') raw *= 0.72;
      this.intensity += (Math.min(1, raw) - this.intensity) * 0.22;
      let bpm = (this.theme === 'ambient' ? 116 : 122) + comboBoost * 12 + (bossActive ? 6 : 0);
      if (stasisActive) bpm *= 0.82;
      this.targetBpm = Math.max(100, Math.min(142, bpm));
      return;
    }

    const criticalHp = hpRatio <= 0.35;
    const lowHp = hpRatio <= 0.55;

    let rawIntensity = isDeepRaid || this.mode === 'siege' ? 0.34 : 0.18;
    rawIntensity += Math.min(0.32, enemyCount * 0.028);
    rawIntensity += Math.max(0, closestEnemyProgress - 0.35) * 0.32;
    if (lowHp) rawIntensity += 0.12;
    if (criticalHp) rawIntensity += 0.26;
    if (bossActive) {
      rawIntensity = Math.max(rawIntensity, bossPhase === 3 ? 1.0 : bossPhase === 2 ? 0.94 : 0.82);
    }
    if (overdriveActive) rawIntensity += 0.14;
    if (this.theme === 'ambient') rawIntensity *= 0.65;
    rawIntensity = Math.max(0.15, Math.min(1, rawIntensity));

    this.intensity += (rawIntensity - this.intensity) * 0.18;

    const baseBpm =
      this.mode === 'siege'
        ? this.theme === 'ambient'
          ? 96
          : this.theme === 'synthwave'
            ? 116
            : 110
        : this.theme === 'ambient'
          ? 92
          : this.theme === 'synthwave'
            ? 114
            : 104;

    let bpm = baseBpm + this.intensity * (this.theme === 'ambient' ? 10 : 16);
    if (bossActive) {
      bpm = Math.max(bpm, bossPhase === 3 ? 142 : bossPhase === 2 ? 136 : 128);
    }
    if (criticalHp) {
      bpm += 8 + (0.35 - Math.max(0, hpRatio)) * 18;
    }
    if (overdriveActive) bpm += 5;
    if (speedMultiplier === 2) bpm += 6;
    if (stasisActive) bpm *= 0.82; // Slow time feel during Stasis

    this.targetBpm = Math.max(76, Math.min(148, bpm));
  }

  private syncAudioParameters(force = false) {
    if (!this.masterGain || !this.masterFilter) return;
    if (soundEngine.isMuted() || !this.running || this.musicVolume <= 0.001 || this.hiddenPaused) {
      this.applyMasterGain(0, 0.08, force);
      return;
    }

    const { paused, stasisActive, bossActive, hpRatio, overdriveActive, modalOpen } = this.state;
    const criticalHp = this.mode !== 'base' && hpRatio <= 0.35;

    const sig = `${this.mode}|${this.theme}|${paused}|${stasisActive}|${bossActive}|${criticalHp}|${overdriveActive}|${modalOpen}`;
    const stateChanged = sig !== this.lastParamSignature;
    if (stateChanged) {
      this.lastParamSignature = sig;
    }

    let baseGain: number;
    if (this.mode === 'base') {
      baseGain = modalOpen ? 0.065 : 0.105;
    } else if (paused) {
      baseGain = 0.055;
    } else if (bossActive || criticalHp) {
      baseGain = 0.2;
    } else if (this.mode === 'reflex') {
      baseGain = 0.165 + this.intensity * 0.035;
    } else {
      baseGain = 0.135 + this.intensity * 0.05;
    }
    this.applyMasterGain(baseGain * this.musicVolume, paused ? 0.12 : 0.22, force || stateChanged);

    let cutoff: number;
    if (this.mode === 'base') {
      cutoff = modalOpen ? 760 : this.theme === 'synthwave' ? 1350 : 1080;
    } else {
      cutoff = (this.theme === 'ambient' ? 980 : 1320) + this.intensity * 2600;
      if (bossActive || criticalHp) cutoff = Math.max(cutoff, 3850);
      if (overdriveActive) cutoff = 5200;
      if (stasisActive) cutoff = 740;
      if (paused) cutoff = 520;
    }

    if (force || stateChanged || Math.abs(cutoff - this.lastCutoffTarget) > 25) {
      this.lastCutoffTarget = cutoff;
      const ctx = this.masterFilter.context;
      const now = ctx.currentTime;
      try {
        this.masterFilter.frequency.cancelScheduledValues(now);
        this.masterFilter.frequency.setTargetAtTime(cutoff, now, 0.18);
      } catch {
        // ignore
      }
    }
  }

  private tick() {
    if (!this.running || this.hiddenPaused || soundEngine.isMuted() || this.musicVolume <= 0.001) return;
    const ctx = this.ensureBus();
    if (!ctx || ctx.state !== 'running') return;

    this.currentBpm += (this.targetBpm - this.currentBpm) * 0.08;

    const scheduleAhead = 0.11;
    if (this.nextStepTime < ctx.currentTime - 0.15) {
      this.nextStepTime = ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < ctx.currentTime + scheduleAhead) {
      this.scheduleStep(ctx, this.stepIndex, this.barIndex, this.nextStepTime);
      const sixteenthDuration = 60 / this.currentBpm / 4;
      this.nextStepTime += sixteenthDuration;

      this.stepIndex += 1;
      if (this.stepIndex >= 16) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % 16; // 16-bar cycle
      }
    }
  }

  private triggerBossStinger(isPhaseChange: boolean) {
    const ctx = this.ensureBus();
    if (!ctx || !this.masterFilter) return;
    try {
      const now = ctx.currentTime + 0.01;
      const rootMidi = SECTOR_ROOT_MIDI_MAP[this.sectorId] ?? 38;
      const baseFreq = midiToFreq(rootMidi - 12);

      // Sub drop
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(baseFreq * 2, now);
      sub.frequency.exponentialRampToValueAtTime(Math.max(32, baseFreq * 0.85), now + 0.42);
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.linearRampToValueAtTime(0.28, now + 0.02);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      sub.connect(subGain);
      subGain.connect(this.masterFilter);
      sub.onended = () => {
        try {
          sub.disconnect();
          subGain.disconnect();
        } catch {
          // ignore
        }
      };
      sub.start(now);
      sub.stop(now + 0.48);

      // Brass/fifth hit
      const intervals = isPhaseChange ? [0, 7, 15] : [0, 7, 12];
      intervals.forEach((semi) => {
        const osc = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(rootMidi + 12 + semi), now);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(1800, now);
        f.frequency.exponentialRampToValueAtTime(420, now + 0.44);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.075, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
        osc.connect(f);
        f.connect(g);
        g.connect(this.masterFilter!);
        osc.onended = () => {
          try {
            osc.disconnect();
            f.disconnect();
            g.disconnect();
          } catch {
            // ignore
          }
        };
        osc.start(now);
        osc.stop(now + 0.48);
      });
    } catch {
      // ignore
    }
  }

  private scheduleStep(ctx: AudioContext, step: number, bar: number, time: number) {
    if (!this.masterFilter) return;

    const actIdx = getActIndex(this.sectorId);
    const isAct3Plus = this.sectorId >= 21 || Boolean(this.state.isDeepRaid);
    const isAct7Plus = this.sectorId >= 61;
    const rootMidi = SECTOR_ROOT_MIDI_MAP[this.sectorId] ?? 38;
    const stepDur = 60 / this.currentBpm / 4;

    // ─── BASE / MENU AMBIENT MODE ───
    if (this.mode === 'base') {
      const chordOffset = PROGRESSION_BASE[Math.floor(bar / 2) % PROGRESSION_BASE.length];
      const chordRoot = 38 + chordOffset;
      if (step === 0 && bar % 2 === 0) {
        const padDur = stepDur * 32;
        this.triggerPad(ctx, chordRoot + 12, padDur, time, 0.09, true);
        this.triggerPad(ctx, chordRoot + 15, padDur, time, 0.062, true);
        this.triggerPad(ctx, chordRoot + 19, padDur, time, 0.066, true);
      }
      // Subtle gentle ping on bars 1, 3, 5, 7
      if ((step === 6 || step === 12) && bar % 2 === 1) {
        const deg = NATURAL_MINOR[(bar + step) % NATURAL_MINOR.length];
        this.triggerBasePing(ctx, chordRoot + 24 + deg, stepDur * 3.5, time, 0.042);
      }
      // Soft sub pulse on downbeat
      if (step === 0 && bar % 2 === 0) {
        this.triggerSoftSubBass(ctx, chordRoot, stepDur * 6, time, 0.11);
      }
      return;
    }

    const progression = isAct7Plus
      ? PROGRESSION_ACT7
      : isAct3Plus
        ? PROGRESSION_ACT3
        : PROGRESSION_STD;
    const scale = isAct7Plus
      ? PHRYGIAN
      : isAct3Plus
        ? HARMONIC_MINOR
        : this.sectorId >= 11
          ? PHRYGIAN
          : NATURAL_MINOR;

    const chordOffset = progression[Math.floor(bar / 2) % progression.length];
    const chordRoot = rootMidi + chordOffset;

    const { bossActive, bossPhase, hpRatio, overdriveActive, paused } = this.state;
    const criticalHp = hpRatio <= 0.35;
    const highIntensity = this.intensity >= 0.64 || bossActive || criticalHp || this.mode === 'reflex';
    const midIntensity = this.intensity >= 0.34 || highIntensity;
    const isTurnaroundBar = bar === 7 || bar === 15;

    // 1. Atmospheric Minor/Cosmic Pad on bar downbeats (minimal in reflex)
    if (step === 0 && bar % 2 === 0) {
      const padDur = stepDur * 32;
      const padVol =
        this.mode === 'reflex'
          ? 0.045
          : this.theme === 'ambient'
            ? 0.125
            : bossActive
              ? 0.11
              : 0.082;
      const evolving = this.theme === 'ambient';
      this.triggerPad(ctx, chordRoot + 12, padDur, time, padVol, evolving);
      this.triggerPad(ctx, chordRoot + 15, padDur, time, padVol * 0.72, evolving);
      this.triggerPad(ctx, chordRoot + 19, padDur, time, padVol * 0.76, evolving);
      if (isAct3Plus && this.mode !== 'reflex') {
        this.triggerPad(ctx, chordRoot + 31, padDur, time, padVol * 0.38, evolving);
      }
    }

    // PAUSED: soft low-pass pad + gentle triangle sub-pulse (no raw sawtooth)
    if (paused) {
      if (step === 0 || step === 8) {
        this.triggerSoftSubBass(ctx, chordRoot, stepDur * 3.5, time, 0.12);
      }
      return;
    }

    // 2. Dynamic Synth Bassline
    const bassPattern =
      this.mode === 'reflex'
        ? BASS_REFLEX
        : this.theme === 'ambient'
          ? BASS_CALM
          : highIntensity || this.theme === 'synthwave'
            ? BASS_HIGH
            : midIntensity
              ? BASS_MID
              : BASS_CALM;
    const bassCode = bassPattern[step];
    if (bassCode > 0) {
      const noteMidi =
        bassCode === 2 ? chordRoot + 12 : bassCode === 3 ? chordRoot + 7 : chordRoot;
      const bassGain =
        this.theme === 'ambient'
          ? 0.14
          : highIntensity
            ? 0.24
            : midIntensity
              ? 0.2
              : 0.16;
      if (this.theme === 'ambient') {
        this.triggerSoftSubBass(ctx, noteMidi, stepDur * 1.8, time, bassGain);
      } else {
        this.triggerBass(
          ctx,
          noteMidi,
          stepDur * (highIntensity ? 0.85 : 1.5),
          time,
          bassGain,
          this.theme === 'synthwave'
        );
      }
    }

    // 3. Percussion
    const drumScale = this.theme === 'ambient' ? 0.42 : 1.0;
    const odDrumBonus = overdriveActive ? 0.03 : 0;
    const isKickStep =
      step === 0 ||
      step === 8 ||
      (this.mode === 'reflex' && (step === 4 || step === 12)) ||
      (midIntensity && (step === 4 || step === 12)) ||
      (highIntensity && (step === 10 || (bossActive && step === 14))) ||
      (isTurnaroundBar && step === 14);
    if (isKickStep) {
      this.triggerKick(ctx, time, ((highIntensity ? 0.32 : 0.22) + odDrumBonus) * drumScale);
    }

    const isSnareStep =
      (midIntensity || this.mode === 'reflex') &&
      (step === 4 || step === 12 || (isTurnaroundBar && step === 15));
    if (isSnareStep) {
      this.triggerSnare(
        ctx,
        time,
        ((highIntensity ? 0.16 : 0.1) + odDrumBonus * 0.5) * drumScale,
        this.theme === 'synthwave'
      );
    }

    const isHatStep =
      this.mode === 'reflex'
        ? step % 2 === 0
        : highIntensity || criticalHp
          ? this.theme !== 'ambient' || step % 2 === 0
          : midIntensity
            ? step % 2 === 0
            : step % 4 === 2;
    if (isHatStep) {
      const accent = step % 4 === 2 ? 1.0 : step % 2 === 0 ? 0.65 : 0.4;
      this.triggerHat(ctx, time, (highIntensity ? 0.085 : 0.055) * accent * drumScale);
    }

    // 4. Tactical / Quantum Arpeggiator
    if (midIntensity || overdriveActive || this.theme === 'synthwave' || this.mode === 'reflex') {
      const playArp = highIntensity || overdriveActive || step % 2 === 0;
      if (playArp) {
        const pattern = isAct7Plus ? ARP_ACT7 : isAct3Plus ? ARP_QUANTUM : ARP_STD;
        const deg = pattern[(step + (isTurnaroundBar ? 2 : 0)) % pattern.length];
        const octaveLift = overdriveActive ? 24 : 12;
        const semitone =
          scale[deg % scale.length] + Math.floor(deg / scale.length) * 12;
        const arpMidi = chordRoot + octaveLift + semitone;
        const arpVol = overdriveActive ? 0.115 : highIntensity ? 0.092 : 0.065;
        // Overdrive stays aggressive sawtooth (not soft triangle) + sub-octave layer
        const arpWave: OscillatorType =
          overdriveActive
            ? 'sawtooth'
            : this.theme === 'ambient'
              ? 'triangle'
              : 'sawtooth';
        this.triggerArp(ctx, arpMidi, stepDur * 0.9, time, arpVol, arpWave, this.theme === 'synthwave');
        if (overdriveActive && step % 2 === 0) {
          this.triggerArp(ctx, arpMidi - 12, stepDur * 0.85, time, arpVol * 0.55, 'square', false);
        }
      }
    }

    // 5. Boss Lead Motif (4 Act variations)
    if (bossActive) {
      const leadPair = BOSS_LEADS[actIdx % BOSS_LEADS.length];
      const motif = bar % 2 === 0 ? leadPair[0] : leadPair[1];
      const deg = motif[step];
      if (deg >= 0) {
        const semitone =
          scale[deg % scale.length] + Math.floor(deg / scale.length) * 12;
        const leadMidi = rootMidi + 24 + semitone;
        this.triggerLead(
          ctx,
          leadMidi,
          stepDur * (bossPhase >= 2 ? 1.5 : 1.9),
          time,
          bossPhase >= 2 ? 0.115 : 0.09
        );
      }
    }

    // 6. Critical HP Urgent Tension Pulse — limited to steps 0, 8 with 1200Hz LP (not piercing)
    if (criticalHp && (step === 0 || step === 8)) {
      const tensionMidi = rootMidi + (step === 8 ? 19 : 12);
      this.triggerTensionPulse(ctx, tensionMidi, stepDur * 1.4, time, 0.065);
    }
  }

  private triggerPad(
    ctx: AudioContext,
    midi: number,
    duration: number,
    time: number,
    peak: number,
    evolving = false
  ) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    const attack = evolving ? Math.min(1.2, duration * 0.35) : 0.35;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + attack);
    gain.gain.setValueAtTime(peak * 0.85, time + Math.max(attack + 0.05, duration - 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + duration + 0.04);

    // Evolving detuned chorus pair for Ambient / Base
    if (evolving) {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(midiToFreq(midi), time);
      osc2.detune.setValueAtTime(6, time);
      osc2.detune.linearRampToValueAtTime(-6, time + duration);
      gain2.gain.setValueAtTime(0.0001, time);
      gain2.gain.linearRampToValueAtTime(peak * 0.6, time + attack);
      gain2.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc2.connect(gain2);
      gain2.connect(this.masterFilter);
      osc2.onended = () => {
        try {
          osc2.disconnect();
          gain2.disconnect();
        } catch {
          // ignore
        }
      };
      osc2.start(time);
      osc2.stop(time + duration + 0.04);
    }
  }

  private triggerBasePing(ctx: AudioContext, midi: number, duration: number, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerSoftSubBass(ctx: AudioContext, midi: number, duration: number, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    sub.type = 'sine';
    const freq = midiToFreq(midi);
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq * 0.5, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        sub.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    sub.start(time);
    osc.stop(time + duration + 0.03);
    sub.stop(time + duration + 0.03);
  }

  private triggerBass(
    ctx: AudioContext,
    midi: number,
    duration: number,
    time: number,
    peak: number,
    chorus = false
  ) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const freq = midiToFreq(midi);
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620 + this.intensity * 680, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + duration);
    filter.Q.setValueAtTime(2.0, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    let osc2: OscillatorNode | null = null;
    if (chorus) {
      osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, time);
      osc2.detune.setValueAtTime(8, time);
      osc2.connect(filter);
      osc2.start(time);
      osc2.stop(time + duration + 0.02);
    }

    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        osc2?.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerArp(
    ctx: AudioContext,
    midi: number,
    duration: number,
    time: number,
    peak: number,
    wave: OscillatorType,
    chorus = false
  ) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    const freq = midiToFreq(midi);
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(600, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    let osc2: OscillatorNode | null = null;
    if (chorus) {
      osc2 = ctx.createOscillator();
      osc2.type = wave;
      osc2.frequency.setValueAtTime(freq, time);
      osc2.detune.setValueAtTime(-8, time);
      osc2.connect(filter);
      osc2.start(time);
      osc2.stop(time + duration + 0.02);
    }

    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        osc2?.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerLead(ctx: AudioContext, midi: number, duration: number, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const freq = midiToFreq(midi);
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.004, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, time);
    filter.frequency.exponentialRampToValueAtTime(950, time + duration);
    filter.Q.setValueAtTime(2.6, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc1.onended = () => {
      try {
        osc1.disconnect();
        osc2.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.02);
    osc2.stop(time + duration + 0.02);
  }

  private triggerTensionPulse(
    ctx: AudioContext,
    midi: number,
    duration: number,
    time: number,
    peak: number
  ) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerKick(ctx: AudioContext, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.11);

    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private triggerSnare(ctx: AudioContext, time: number, peak: number, gated = false) {
    if (!this.masterFilter || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(gated ? 1450 : 1750, time);
    filter.Q.setValueAtTime(gated ? 0.7 : 0.9, time);

    const gain = ctx.createGain();
    const dur = gated ? 0.2 : 0.12;
    gain.gain.setValueAtTime(peak, time);
    if (gated) {
      gain.gain.setValueAtTime(peak * 0.72, time + 0.12);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  private triggerHat(ctx: AudioContext, time: number, peak: number) {
    if (!this.masterFilter || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6800, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(time);
    src.stop(time + 0.05);
  }
}

export const adaptiveMusicEngine = new AdaptiveMusicEngine();
