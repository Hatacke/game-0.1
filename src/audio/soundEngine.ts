import type { WeaponId } from '../types/game';

// Lightweight synthesized sound engine using Web Audio API

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxVolume = 0.85;
  private lastShotTime = 0;
  private muteListeners = new Set<(muted: boolean) => void>();

  setMuted(muted: boolean) {
    this.muted = muted;
    for (const listener of this.muteListeners) {
      listener(muted);
    }
  }

  setSfxVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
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

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delay = 0
  ) {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scaledPeak = Math.max(0.0002, gainPeak * this.sfxVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(duration: number, gainPeak = 0.08, filterFreq = 900) {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scaledPeak = Math.max(0.0002, gainPeak * this.sfxVolume);
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(scaledPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  uiClick() {
    this.playTone(540, 740, 0.055, 'sine', 0.05);
  }

  laneSwitch() {
    this.playTone(340, 520, 0.05, 'triangle', 0.045);
  }

  shot(isCrit = false, weaponId?: WeaponId) {
    const now = performance.now();
    const minGap =
      weaponId === 'arc_projector' || weaponId === 'pulsar_storm_gun' ? 40 : 55;
    if (now - this.lastShotTime < minGap) return;
    this.lastShotTime = now;

    if (weaponId === 'rail_lance' || weaponId === 'abyss_disruptor') {
      this.playTone(
        weaponId === 'abyss_disruptor' ? 1320 : 1180,
        weaponId === 'abyss_disruptor' ? 240 : 190,
        0.14,
        'sawtooth',
        isCrit ? 0.075 : 0.062
      );
      this.playNoise(0.06, 0.045, 2200);
      return;
    }
    if (weaponId === 'plasma_scatter') {
      this.playTone(420, 120, 0.1, 'sawtooth', isCrit ? 0.065 : 0.052);
      this.playNoise(0.05, 0.04, 1100);
      return;
    }
    if (weaponId === 'dark_star_cannon') {
      this.playTone(260, 72, 0.16, 'sawtooth', isCrit ? 0.08 : 0.068);
      this.playTone(510, 150, 0.11, 'sine', 0.045);
      this.playNoise(0.08, 0.055, 800);
      return;
    }
    if (weaponId === 'arc_projector' || weaponId === 'pulsar_storm_gun') {
      this.playTone(
        weaponId === 'pulsar_storm_gun' ? 1080 : 980,
        520,
        0.055,
        weaponId === 'pulsar_storm_gun' ? 'triangle' : 'square',
        isCrit ? 0.045 : 0.032
      );
      return;
    }
    if (weaponId === 'void_resonator' || weaponId === 'crimson_eclipse_blade') {
      this.playTone(
        weaponId === 'crimson_eclipse_blade' ? 640 : 480,
        290,
        0.09,
        'sawtooth',
        isCrit ? 0.058 : 0.045
      );
      this.playTone(860, 440, 0.07, 'sine', 0.032);
      return;
    }
    if (weaponId === 'eternity_sovereign') {
      this.playTone(960, 320, 0.12, 'triangle', isCrit ? 0.072 : 0.056);
      this.playTone(1440, 720, 0.08, 'sine', 0.038);
      return;
    }

    if (isCrit) {
      this.playTone(860, 260, 0.11, 'sawtooth', 0.06);
      this.playTone(1240, 620, 0.08, 'triangle', 0.05);
    } else {
      this.playTone(620, 210, 0.07, 'triangle', 0.042);
    }
  }

  hitShield() {
    this.playTone(260, 180, 0.07, 'square', 0.03);
  }

  phaseBlink() {
    this.playTone(720, 1340, 0.09, 'sine', 0.045);
  }

  medicHeal() {
    this.playTone(440, 660, 0.14, 'sine', 0.045);
  }

  empBlast() {
    this.playTone(960, 120, 0.3, 'sawtooth', 0.085);
    this.playNoise(0.28, 0.09, 1200);
  }

  overdriveActivate() {
    this.playTone(320, 960, 0.25, 'sawtooth', 0.08, 0);
    this.playTone(640, 1280, 0.28, 'triangle', 0.075, 0.08);
  }

  gravityShift() {
    this.playTone(240, 480, 0.28, 'sine', 0.07, 0);
    this.playTone(480, 190, 0.3, 'triangle', 0.06, 0.12);
  }

  enemyExplode(heavy = false) {
    this.playNoise(heavy ? 0.28 : 0.14, heavy ? 0.12 : 0.06, heavy ? 320 : 680);
    this.playTone(heavy ? 140 : 210, 42, heavy ? 0.28 : 0.14, 'sawtooth', heavy ? 0.09 : 0.05);
  }

  crystalShatter() {
    this.playTone(880, 1320, 0.12, 'sine', 0.07, 0);
    this.playTone(1174, 1760, 0.16, 'triangle', 0.06, 0.05);
  }

  bastionHit(shielded = false) {
    if (shielded) {
      this.playTone(480, 720, 0.12, 'sine', 0.06);
    } else {
      this.playNoise(0.22, 0.12, 240);
      this.playTone(120, 48, 0.24, 'sawtooth', 0.1);
    }
  }

  skillPulseWave() {
    this.playTone(180, 620, 0.22, 'sine', 0.09, 0);
    this.playTone(420, 90, 0.34, 'triangle', 0.1, 0.05);
    this.playNoise(0.25, 0.07, 520);
  }

  skillOrbitalBeam() {
    this.playTone(980, 220, 0.45, 'sawtooth', 0.08, 0);
    this.playTone(440, 110, 0.5, 'square', 0.05, 0.03);
    this.playNoise(0.4, 0.09, 1400);
  }

  skillStasisStorm() {
    this.playTone(620, 240, 0.32, 'sine', 0.08, 0);
    this.playTone(310, 520, 0.36, 'triangle', 0.075, 0.07);
    this.playNoise(0.22, 0.05, 1600);
  }

  skillGravityWell() {
    this.playTone(460, 120, 0.34, 'sine', 0.09, 0);
    this.playTone(220, 580, 0.28, 'triangle', 0.065, 0.08);
    this.playNoise(0.2, 0.055, 650);
  }

  skillInterceptorDrone() {
    this.playTone(540, 920, 0.16, 'triangle', 0.07, 0);
    this.playTone(880, 1240, 0.14, 'sine', 0.06, 0.08);
  }

  skillCoreOvercharge() {
    this.playTone(380, 1080, 0.24, 'sawtooth', 0.075, 0);
    this.playTone(760, 1520, 0.22, 'triangle', 0.065, 0.06);
  }

  stasisStrike() {
    this.playTone(920, 310, 0.12, 'sawtooth', 0.05);
  }

  bossWarning() {
    this.playTone(220, 185, 0.2, 'sawtooth', 0.08, 0);
    this.playTone(220, 185, 0.24, 'sawtooth', 0.08, 0.24);
  }

  bossFastTelegraph(debuff: 'stun' | 'slow' | 'weaken' | 'skill_lock' | 'aim_glitch') {
    const freqMap: Record<typeof debuff, [number, number]> = {
      stun: [920, 1480],
      slow: [760, 520],
      weaken: [540, 360],
      skill_lock: [680, 320],
      aim_glitch: [1040, 620],
    };
    const [f1, f2] = freqMap[debuff];
    this.playTone(f1, f2, 0.09, 'triangle', 0.085, 0);
    this.playTone(f2 * 1.15, f2 * 1.35, 0.09, 'sine', 0.07, 0.08);
  }

  debuffApply(debuff: 'stun' | 'slow' | 'weaken' | 'skill_lock' | 'aim_glitch') {
    if (debuff === 'stun') {
      this.playNoise(0.14, 0.1, 1400);
      this.playTone(620, 160, 0.16, 'sawtooth', 0.09, 0);
    } else if (debuff === 'slow') {
      this.playTone(880, 260, 0.18, 'sine', 0.08, 0);
      this.playNoise(0.1, 0.05, 2200);
    } else if (debuff === 'weaken') {
      this.playTone(340, 110, 0.2, 'sawtooth', 0.085, 0);
    } else if (debuff === 'skill_lock') {
      this.playTone(480, 220, 0.11, 'square', 0.07, 0);
      this.playTone(320, 140, 0.14, 'square', 0.07, 0.08);
    } else {
      this.playTone(960, 410, 0.08, 'sawtooth', 0.075, 0);
      this.playTone(510, 990, 0.09, 'triangle', 0.065, 0.06);
    }
  }

  cleanse() {
    this.playTone(587.33, 880, 0.14, 'sine', 0.08, 0);
    this.playTone(880, 1174.66, 0.18, 'triangle', 0.075, 0.05);
    this.playTone(1174.66, 1567.98, 0.2, 'sine', 0.06, 0.1);
  }

  bossBeam() {
    this.playNoise(0.26, 0.11, 900);
    this.playTone(420, 110, 0.32, 'sawtooth', 0.095, 0);
  }

  dodge() {
    this.playTone(580, 960, 0.11, 'triangle', 0.075, 0);
    this.playTone(960, 1320, 0.12, 'sine', 0.065, 0.04);
  }

  interceptShot() {
    this.playTone(620, 1180, 0.11, 'triangle', 0.085, 0);
    this.playTone(940, 1480, 0.14, 'sine', 0.07, 0.02);
    this.playNoise(0.08, 0.055, 1800);
  }

  moduleDestroy() {
    this.playNoise(0.32, 0.13, 420);
    this.playTone(320, 75, 0.3, 'sawtooth', 0.1, 0);
    this.playTone(660, 220, 0.22, 'triangle', 0.075, 0.04);
  }

  upgradePick() {
    this.playTone(523, 659, 0.1, 'triangle', 0.06, 0);
    this.playTone(659, 784, 0.14, 'triangle', 0.06, 0.08);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.24, 'triangle', 0.075, i * 0.11);
    });
  }

  defeat() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.94, 0.28, 'sawtooth', 0.055, i * 0.14);
    });
  }
}

export const soundEngine = new SoundEngine();
