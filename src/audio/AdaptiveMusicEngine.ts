import { MusicThemeId, SectorId } from '../types/game';
import { soundEngine } from './soundEngine';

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
};

// Minor root MIDI notes across all 48 sectors (Acts I, II, III)
const SECTOR_ROOT_MIDI: Record<SectorId, number> = {
  1: 38, 2: 36, 3: 40, 4: 37, 5: 41, 6: 39, 7: 43, 8: 35,
  9: 42, 10: 38, 11: 44, 12: 34, 13: 45, 14: 36, 15: 38, 16: 35, 17: 41, 18: 33,
  19: 39, 20: 36, 21: 42, 22: 40, 23: 34, 24: 37, 25: 43, 26: 41, 27: 35, 28: 38,
  29: 44, 30: 36, 31: 45, 32: 40, 33: 41, 34: 34, 35: 37, 36: 35, 37: 42, 38: 33,
  // Act III (XXXIX–XLVIII): darker cosmic & harmonic minor tonalities
  39: 38, 40: 35, 41: 40, 42: 42, 43: 37, 44: 34, 45: 41, 46: 36, 47: 43, 48: 33,
  // Act IV (XLIX–LVIII): abyssal harmonic minor tonalities
  49: 37, 50: 40, 51: 34, 52: 42, 53: 39, 54: 35, 55: 43, 56: 36, 57: 41, 58: 33,
};

const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10, 12];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11, 12];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10, 12];

const PROGRESSION_STD = [0, 8, 10, 7];
const PROGRESSION_ACT3 = [0, 5, 8, 11]; // Dramatic cosmic harmonic cadence

const BASS_CALM = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0];
const BASS_MID = [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 3, 0, 2, 0];
const BASS_HIGH = [1, 1, 2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 3, 1, 2, 3];

const ARP_STD = [0, 2, 4, 7, 4, 2, 5, 4, 0, 2, 4, 7, 6, 4, 2, 4];
const ARP_QUANTUM = [0, 4, 7, 11, 7, 4, 3, 7, 0, 4, 7, 12, 8, 7, 4, 2];

const BOSS_LEAD_A = [7, -1, 6, -1, 4, -1, 5, 4, 2, -1, -1, 4, 3, -1, 2, -1];
const BOSS_LEAD_B = [7, -1, 9, -1, 7, 6, 4, -1, 5, -1, 4, 2, 0, -1, -1, -1];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AdaptiveMusicEngine {
  private running = false;
  private schedulerId: number | null = null;
  private stopTimeoutId: number | null = null;

  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sectorId: SectorId = 1;
  private theme: MusicThemeId = 'adaptive';
  private state: AdaptiveMusicState = { ...DEFAULT_STATE };

  private currentBpm = 106;
  private targetBpm = 106;
  private intensity = 0.22;
  private musicVolume = 0.75;
  private nextStepTime = 0;
  private stepIndex = 0;
  private barIndex = 0;

  constructor() {
    soundEngine.onMuteChange((muted) => {
      if (muted) {
        this.applyMasterGain(0, 0.08);
      } else if (this.running) {
        this.ensureBus();
        this.syncAudioParameters();
      }
    });
  }

  setTheme(theme: MusicThemeId) {
    this.theme = theme;
    if (this.running) {
      this.recomputeTargets();
      this.syncAudioParameters();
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
      this.syncAudioParameters();
    }
  }

  getVolume(): number {
    return this.musicVolume;
  }

  start(sectorId: SectorId, isDeepRaid = false) {
    if (this.stopTimeoutId !== null) {
      window.clearTimeout(this.stopTimeoutId);
      this.stopTimeoutId = null;
    }

    this.sectorId = sectorId;
    this.state = { ...DEFAULT_STATE, isDeepRaid };
    const startBpm = this.theme === 'ambient' ? 92 : this.theme === 'synthwave' ? 114 : 106;
    this.currentBpm = startBpm;
    this.targetBpm = startBpm;
    this.intensity = isDeepRaid ? 0.42 : 0.22;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.running = true;

    const ctx = this.ensureBus();
    if (ctx) {
      this.nextStepTime = ctx.currentTime + 0.06;
      this.syncAudioParameters();
    }

    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.tick(), 25);
    }
  }

  setSector(sectorId: SectorId) {
    this.sectorId = sectorId;
  }

  update(nextState: Partial<AdaptiveMusicState>) {
    this.state = { ...this.state, ...nextState };
    this.recomputeTargets();
    if (this.running) {
      this.syncAudioParameters();
    }
  }

  stop(fadeSeconds = 0.35) {
    this.running = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }

    this.applyMasterGain(0, fadeSeconds);

    if (this.stopTimeoutId !== null) {
      window.clearTimeout(this.stopTimeoutId);
    }
    this.stopTimeoutId = window.setTimeout(() => {
      this.stopTimeoutId = null;
    }, Math.max(50, fadeSeconds * 1000 + 40));
  }

  private ensureBus(): AudioContext | null {
    if (soundEngine.isMuted()) return null;
    const ctx = soundEngine.getContext();
    if (!ctx) return null;

    if (!this.masterGain || this.masterGain.context !== ctx) {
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

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      this.masterFilter.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }

    return ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private applyMasterGain(target: number, timeConstant: number) {
    if (!this.masterGain) return;
    const ctx = this.masterGain.context;
    const now = ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.0001, target),
        now,
        Math.max(0.02, timeConstant)
      );
    } catch {
      // Ignore audio param timing errors if context is closing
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
      speedMultiplier,
      isDeepRaid,
    } = this.state;

    const criticalHp = hpRatio <= 0.35;
    const lowHp = hpRatio <= 0.55;

    let rawIntensity = isDeepRaid ? 0.32 : 0.18;
    rawIntensity += Math.min(0.32, enemyCount * 0.028);
    rawIntensity += Math.max(0, closestEnemyProgress - 0.35) * 0.32;
    if (lowHp) rawIntensity += 0.12;
    if (criticalHp) rawIntensity += 0.28;
    if (bossActive) rawIntensity = Math.max(rawIntensity, bossPhase === 3 ? 1.0 : bossPhase === 2 ? 0.96 : 0.8);
    if (overdriveActive) rawIntensity += 0.14;
    if (this.theme === 'ambient') rawIntensity *= 0.65;
    rawIntensity = Math.max(0.15, Math.min(1, rawIntensity));

    this.intensity += (rawIntensity - this.intensity) * 0.18;

    const baseBpm =
      this.theme === 'ambient' ? 92 : this.theme === 'synthwave' ? 114 : 104;
    let bpm = baseBpm + this.intensity * (this.theme === 'ambient' ? 10 : 16);
    if (bossActive) {
      bpm = Math.max(bpm, bossPhase === 3 ? 144 : bossPhase === 2 ? 138 : 128);
    }
    if (criticalHp) {
      bpm += 10 + (0.35 - Math.max(0, hpRatio)) * 20;
    }
    if (overdriveActive) bpm += 5;
    if (speedMultiplier === 2) bpm += 6;

    this.targetBpm = Math.max(88, Math.min(150, bpm));
  }

  private syncAudioParameters() {
    if (!this.masterGain || !this.masterFilter) return;
    if (soundEngine.isMuted() || !this.running || this.musicVolume <= 0.001) {
      this.applyMasterGain(0, 0.08);
      return;
    }

    const ctx = this.masterGain.context;
    const now = ctx.currentTime;
    const { paused, stasisActive, bossActive, hpRatio, overdriveActive } = this.state;
    const criticalHp = hpRatio <= 0.35;

    const baseGain = paused
      ? 0.06
      : bossActive || criticalHp
        ? 0.21
        : 0.14 + this.intensity * 0.05;
    this.applyMasterGain(baseGain * this.musicVolume, paused ? 0.12 : 0.22);

    let cutoff = (this.theme === 'ambient' ? 980 : 1280) + this.intensity * 2650;
    if (bossActive || criticalHp) cutoff = Math.max(cutoff, 3900);
    if (overdriveActive) cutoff = 5200;
    if (stasisActive) cutoff = 740;
    if (paused) cutoff = 560;

    try {
      this.masterFilter.frequency.cancelScheduledValues(now);
      this.masterFilter.frequency.setTargetAtTime(cutoff, now, 0.18);
    } catch {
      // Ignore timing edge cases
    }
  }

  private tick() {
    if (!this.running || soundEngine.isMuted() || this.musicVolume <= 0.001) return;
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
        this.barIndex = (this.barIndex + 1) % 8;
      }
    }
  }

  private scheduleStep(ctx: AudioContext, step: number, bar: number, time: number) {
    if (!this.masterFilter) return;

    const isAct3 = this.sectorId >= 39 || Boolean(this.state.isDeepRaid);
    const rootMidi = SECTOR_ROOT_MIDI[this.sectorId] ?? 38;
    const progression = isAct3 ? PROGRESSION_ACT3 : PROGRESSION_STD;
    const scale = isAct3
      ? HARMONIC_MINOR
      : this.sectorId >= 19
        ? PHRYGIAN
        : NATURAL_MINOR;

    const chordOffset = progression[Math.floor(bar / 2) % progression.length];
    const chordRoot = rootMidi + chordOffset;

    const { bossActive, bossPhase, hpRatio, overdriveActive, paused } = this.state;
    const criticalHp = hpRatio <= 0.35;
    const highIntensity = this.intensity >= 0.64 || bossActive || criticalHp;
    const midIntensity = this.intensity >= 0.34 || highIntensity;
    const stepDur = 60 / this.currentBpm / 4;

    // 1. Atmospheric Minor/Cosmic Pad on bar downbeats
    if (step === 0 && bar % 2 === 0) {
      const padDur = stepDur * 32;
      const padVol = this.theme === 'ambient' ? 0.12 : bossActive ? 0.11 : 0.085;
      this.triggerPad(ctx, chordRoot + 12, padDur, time, padVol);
      this.triggerPad(ctx, chordRoot + 15, padDur, time, padVol * 0.72);
      this.triggerPad(ctx, chordRoot + 19, padDur, time, padVol * 0.76);
      if (isAct3) {
        // High cosmic shimmer fifth for Act III & Deep Raid
        this.triggerPad(ctx, chordRoot + 31, padDur, time, padVol * 0.42);
      }
    }

    if (paused) {
      if (step === 0 || step === 8) {
        this.triggerBass(ctx, chordRoot, stepDur * 3.2, time, 0.14);
      }
      return;
    }

    // 2. Dynamic Synth Bassline
    const bassPattern =
      this.theme === 'ambient'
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
      this.triggerBass(ctx, noteMidi, stepDur * (highIntensity ? 0.85 : 1.5), time, bassGain);
    }

    // 3. Percussion (softer in Ambient theme)
    const drumScale = this.theme === 'ambient' ? 0.45 : 1.0;
    const isKickStep =
      step === 0 ||
      step === 8 ||
      (midIntensity && (step === 4 || step === 12)) ||
      (highIntensity && (step === 10 || (bossActive && step === 14)));
    if (isKickStep) {
      this.triggerKick(ctx, time, (highIntensity ? 0.32 : 0.22) * drumScale);
    }

    const isSnareStep = midIntensity && (step === 4 || step === 12);
    if (isSnareStep) {
      this.triggerSnare(ctx, time, (highIntensity ? 0.16 : 0.1) * drumScale);
    }

    const isHatStep =
      highIntensity || criticalHp
        ? this.theme !== 'ambient' || step % 2 === 0
        : midIntensity
          ? step % 2 === 0
          : step % 4 === 2;
    if (isHatStep) {
      const accent = step % 4 === 2 ? 1.0 : step % 2 === 0 ? 0.65 : 0.4;
      this.triggerHat(ctx, time, (highIntensity ? 0.085 : 0.055) * accent * drumScale);
    }

    // 4. Tactical / Quantum Arpeggiator
    if (midIntensity || overdriveActive || this.theme === 'synthwave') {
      const playArp = highIntensity || overdriveActive || step % 2 === 0;
      if (playArp) {
        const pattern = isAct3 ? ARP_QUANTUM : ARP_STD;
        const deg = pattern[step % pattern.length];
        const octaveLift = overdriveActive ? 24 : 12;
        const semitone =
          scale[deg % scale.length] + Math.floor(deg / scale.length) * 12;
        const arpMidi = chordRoot + octaveLift + semitone;
        const arpVol = overdriveActive ? 0.11 : highIntensity ? 0.095 : 0.065;
        this.triggerArp(
          ctx,
          arpMidi,
          stepDur * 0.9,
          time,
          arpVol,
          overdriveActive || this.theme === 'ambient' ? 'triangle' : 'sawtooth'
        );
      }
    }

    // 5. Boss Lead Motif
    if (bossActive) {
      const motif = bar % 2 === 0 ? BOSS_LEAD_A : BOSS_LEAD_B;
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
          bossPhase >= 2 ? 0.12 : 0.095
        );
      }
    }

    // 6. Critical HP Urgent Tension Pulse
    if (criticalHp && (step === 0 || step === 3 || step === 8 || step === 11)) {
      const tensionMidi = rootMidi + (step === 3 || step === 11 ? 25 : 24);
      this.triggerTensionPulse(ctx, tensionMidi, stepDur * 0.75, time, 0.075);
    }
  }

  private triggerPad(ctx: AudioContext, midi: number, duration: number, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.35);
    gain.gain.setValueAtTime(peak * 0.85, time + Math.max(0.4, duration - 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private triggerBass(ctx: AudioContext, midi: number, duration: number, time: number, peak: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620 + this.intensity * 680, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + duration);
    filter.Q.setValueAtTime(2.0, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerArp(
    ctx: AudioContext,
    midi: number,
    duration: number,
    time: number,
    peak: number,
    wave: OscillatorType
  ) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(600, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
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
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + duration + 0.02);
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
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private triggerSnare(ctx: AudioContext, time: number, peak: number) {
    if (!this.masterFilter || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, time);
    filter.Q.setValueAtTime(0.9, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterFilter);
    src.start(time);
    src.stop(time + 0.13);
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
    src.start(time);
    src.stop(time + 0.05);
  }
}

export const adaptiveMusicEngine = new AdaptiveMusicEngine();
