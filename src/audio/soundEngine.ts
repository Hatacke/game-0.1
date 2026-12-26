import type { BossDefeatAnimType, WeaponId } from '../types/game';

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
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch (err) {
      console.error('[SoundEngine] ensureContext error:', err);
      return null;
    }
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
    if (!ctx || ctx.state === 'closed') return;
    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.08;
      const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
      const safeStartFreq = Number.isFinite(freqStart) ? Math.max(20, freqStart) : 440;
      const safeEndFreq = Number.isFinite(freqEnd) ? Math.max(20, freqEnd) : safeStartFreq;
      const scaledPeak = Math.max(0.0002, (Number.isFinite(gainPeak) ? gainPeak : 0.05) * this.sfxVolume);
      const now = ctx.currentTime + safeDelay;
      const attackTime = Math.min(0.008, safeDuration * 0.3);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeStartFreq, now);
      if (safeEndFreq !== safeStartFreq) {
        osc.frequency.exponentialRampToValueAtTime(safeEndFreq, now + safeDuration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledPeak, now + attackTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + safeDuration + 0.015);
    } catch (err) {
      console.error('[SoundEngine] playTone error:', err);
    }
  }

  private playNoise(duration: number, gainPeak = 0.08, filterFreq = 900) {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.1;
      const scaledPeak = Math.max(0.0002, (Number.isFinite(gainPeak) ? gainPeak : 0.05) * this.sfxVolume);
      const safeFilterFreq = Number.isFinite(filterFreq) ? Math.max(30, filterFreq) : 900;
      const now = ctx.currentTime;
      const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * safeDuration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(safeFilterFreq, now);
      filter.Q.setValueAtTime(1.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(scaledPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
    } catch (err) {
      console.error('[SoundEngine] playNoise error:', err);
    }
  }

  private playFilteredNoise(
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    delay = 0,
    q = 1.0
  ) {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'closed') return;
    try {
      const safeDuration = Number.isFinite(duration) ? Math.max(0.02, duration) : 0.12;
      const safeDelay = Number.isFinite(delay) ? Math.max(0, delay) : 0;
      const safeStartFreq = Number.isFinite(freqStart) ? Math.max(30, freqStart) : 600;
      const safeEndFreq = Number.isFinite(freqEnd) ? Math.max(30, freqEnd) : safeStartFreq;
      const scaledPeak = Math.max(0.0002, (Number.isFinite(gainPeak) ? gainPeak : 0.05) * this.sfxVolume);
      const now = ctx.currentTime + safeDelay;
      const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * safeDuration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(safeStartFreq, now);
      if (safeEndFreq !== safeStartFreq) {
        filter.frequency.exponentialRampToValueAtTime(safeEndFreq, now + safeDuration);
      }
      filter.Q.setValueAtTime(Number.isFinite(q) ? Math.max(0.1, q) : 1.0, now);

      const gain = ctx.createGain();
      const attackTime = Math.min(0.025, safeDuration * 0.15);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledPeak, now + attackTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDuration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(now);
    } catch (err) {
      console.error('[SoundEngine] playFilteredNoise error:', err);
    }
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

    // Subtle ±8% pitch variation so rapid-fire never sounds robotic
    const p = 0.92 + Math.random() * 0.16;

    if (weaponId === 'rail_lance' || weaponId === 'abyss_disruptor') {
      this.playTone(
        (weaponId === 'abyss_disruptor' ? 1320 : 1180) * p,
        (weaponId === 'abyss_disruptor' ? 240 : 190) * p,
        0.14,
        'sawtooth',
        isCrit ? 0.075 : 0.062
      );
      if (isCrit) this.playTone(135, 48, 0.09, 'sine', 0.085);
      this.playNoise(0.06, 0.045, 2200);
      return;
    }
    if (weaponId === 'plasma_scatter') {
      this.playTone(420 * p, 120 * p, 0.1, 'sawtooth', isCrit ? 0.065 : 0.052);
      if (isCrit) this.playTone(125, 46, 0.08, 'sine', 0.08);
      this.playNoise(0.05, 0.04, 1100);
      return;
    }
    if (weaponId === 'dark_star_cannon') {
      this.playTone(260 * p, 72 * p, 0.16, 'sawtooth', isCrit ? 0.08 : 0.068);
      this.playTone(510 * p, 150 * p, 0.11, 'sine', 0.045);
      this.playNoise(0.08, 0.055, 800);
      return;
    }
    if (weaponId === 'arc_projector' || weaponId === 'pulsar_storm_gun') {
      this.playTone(
        (weaponId === 'pulsar_storm_gun' ? 1080 : 980) * p,
        520 * p,
        0.055,
        weaponId === 'pulsar_storm_gun' ? 'triangle' : 'square',
        isCrit ? 0.045 : 0.032
      );
      return;
    }
    if (weaponId === 'void_resonator' || weaponId === 'crimson_eclipse_blade') {
      this.playTone(
        (weaponId === 'crimson_eclipse_blade' ? 640 : 480) * p,
        290 * p,
        0.09,
        'sawtooth',
        isCrit ? 0.058 : 0.045
      );
      this.playTone(860 * p, 440 * p, 0.07, 'sine', 0.032);
      return;
    }
    if (weaponId === 'eternity_sovereign') {
      this.playTone(960 * p, 320 * p, 0.12, 'triangle', isCrit ? 0.072 : 0.056);
      this.playTone(1440 * p, 720 * p, 0.08, 'sine', 0.038);
      return;
    }

    if (isCrit) {
      this.playTone(860 * p, 260 * p, 0.11, 'sawtooth', 0.06);
      this.playTone(1240 * p, 620 * p, 0.08, 'triangle', 0.05);
      this.playTone(130, 46, 0.085, 'sine', 0.08);
    } else {
      this.playTone(620 * p, 210 * p, 0.07, 'triangle', 0.042);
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
    const p = 0.92 + Math.random() * 0.16;
    this.playNoise(heavy ? 0.28 : 0.14, heavy ? 0.12 : 0.06, (heavy ? 320 : 680) * p);
    this.playTone((heavy ? 140 : 210) * p, 42, heavy ? 0.28 : 0.14, 'sawtooth', heavy ? 0.09 : 0.05);
    // Low-end sub-bass punch for meaty impact
    this.playTone(heavy ? 105 : 90, 32, heavy ? 0.22 : 0.1, 'sine', heavy ? 0.12 : 0.075);
  }

  comboReaction(kind: 'shatter' | 'detonate') {
    if (kind === 'shatter') {
      this.playTone(1380, 720, 0.14, 'triangle', 0.08, 0);
      this.playTone(1820, 960, 0.12, 'sine', 0.065, 0.03);
      this.playNoise(0.1, 0.06, 2600);
    } else {
      this.playTone(180, 44, 0.24, 'sawtooth', 0.1, 0);
      this.playTone(110, 34, 0.26, 'sine', 0.12, 0);
      this.playNoise(0.2, 0.09, 520);
    }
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

  bossDefeatHitStop() {
    try {
      // Sharp metallic freeze impact + sub-thud
      this.playTone(170, 52, 0.2, 'sine', 0.14, 0);
      this.playTone(1240, 310, 0.12, 'triangle', 0.065, 0);
      this.playFilteredNoise(0.14, 0.11, 'bandpass', 1600, 420, 0, 1.8);
    } catch {
      // ignore Web Audio failures on constrained mobile browsers
    }
  }

  bossDefeatSubBlast(animType: BossDefeatAnimType, stepIndex: number, totalSteps: number) {
    try {
      const intensity = 0.55 + 0.45 * (stepIndex / Math.max(1, totalSteps - 1));
      if (animType === 'chain_detonation') {
        this.playFilteredNoise(
          0.24,
          0.1 * intensity,
          'lowpass',
          420 + stepIndex * 45,
          110,
          0,
          0.9
        );
        this.playTone(135 + stepIndex * 12, 38, 0.24, 'sawtooth', 0.08 * intensity, 0);
        this.playTone(92 + stepIndex * 6, 34, 0.22, 'sine', 0.095 * intensity, 0.01);
      } else if (animType === 'reactor_collapse') {
        const baseFreq = 160 + stepIndex * 58;
        this.playTone(baseFreq, baseFreq * 1.48, 0.22, 'sine', 0.075 * intensity, 0);
        this.playTone(baseFreq * 2, baseFreq * 2.4, 0.15, 'triangle', 0.045 * intensity, 0.02);
        this.playFilteredNoise(0.16, 0.065 * intensity, 'bandpass', 900 + stepIndex * 220, 1800, 0, 2.2);
      } else if (animType === 'rift_collapse') {
        const f1 = 360 + (stepIndex % 3) * 210;
        const f2 = stepIndex % 2 === 0 ? 115 : 880;
        this.playTone(f1, f2, 0.14, 'square', 0.052 * intensity, 0);
        this.playTone(120 + stepIndex * 18, 48, 0.19, 'sawtooth', 0.065 * intensity, 0.02);
        this.playFilteredNoise(0.13, 0.075 * intensity, 'bandpass', 1800, 520, 0, 3.0);
      } else if (animType === 'orbital_annihilation') {
        // Ascending tactical satellite targeting lock beeps + orbital charge whine
        const lockFreq = 640 + stepIndex * 260;
        this.playTone(lockFreq, lockFreq * 1.18, 0.14, 'triangle', 0.078 * intensity, 0);
        this.playTone(lockFreq * 1.5, lockFreq * 1.85, 0.12, 'sine', 0.055 * intensity, 0.03);
      } else if (animType === 'plasma_bisection') {
        // High-voltage plasma sparks crackling along the seared diagonal seam
        const f = 920 + (stepIndex % 3) * 240;
        this.playFilteredNoise(0.12, 0.075 * intensity, 'highpass', 2200, 3400, 0, 2.0);
        this.playTone(f, f * 0.52, 0.11, 'sawtooth', 0.055 * intensity, 0);
      } else if (animType === 'singularity_implosion') {
        // Deep descending gravitational hum pulling inward
        const startF = Math.max(70, 240 - stepIndex * 26);
        this.playTone(startF, startF * 0.54, 0.28, 'sine', 0.095 * intensity, 0);
        this.playTone(startF * 1.5, startF * 0.72, 0.24, 'triangle', 0.055 * intensity, 0.02);
        this.playFilteredNoise(0.22, 0.065 * intensity, 'lowpass', 380, 90, 0, 1.4);
      } else if (animType === 'emp_execution') {
        // Crisp snapping electric Tesla lightning arcs
        const arcFreq = 1100 + (stepIndex % 4) * 290;
        this.playFilteredNoise(0.13, 0.09 * intensity, 'bandpass', 2600, 900, 0, 2.6);
        this.playTone(arcFreq, 240, 0.1, 'sawtooth', 0.065 * intensity, 0);
        this.playTone(arcFreq * 1.35, 420, 0.09, 'square', 0.04 * intensity, 0.015);
      } else if (animType === 'solar_meltdown' || animType === 'fusion_corona') {
        // Accelerating solar plasma turbine / fusion corona roar rising in pitch
        const turbFreq = 180 + stepIndex * 95;
        this.playTone(turbFreq, turbFreq * 1.35, 0.24, 'sawtooth', 0.072 * intensity, 0);
        this.playTone(turbFreq * 0.5, turbFreq * 0.75, 0.26, 'sine', 0.08 * intensity, 0);
        this.playFilteredNoise(0.22, 0.08 * intensity, 'bandpass', 700 + stepIndex * 260, 1600, 0, 1.4);
      } else if (animType === 'gravity_crush') {
        // Heavy metallic hydraulic grind & pressure stress groans
        const pressFreq = 155 - stepIndex * 14;
        this.playTone(Math.max(58, pressFreq), Math.max(42, pressFreq * 0.72), 0.26, 'sawtooth', 0.085 * intensity, 0);
        this.playTone(420 + stepIndex * 90, 260 + stepIndex * 70, 0.16, 'triangle', 0.055 * intensity, 0.02);
        this.playFilteredNoise(0.22, 0.09 * intensity, 'bandpass', 520 + stepIndex * 110, 280, 0, 2.2);
      } else if (animType === 'sonic_shatter') {
        // Rapidly pulsing high-Q ultrasonic resonance rings
        const resFreq = 860 + stepIndex * 220;
        this.playTone(resFreq, resFreq * 1.12, 0.16, 'sine', 0.078 * intensity, 0);
        this.playTone(resFreq * 1.5, resFreq * 1.62, 0.14, 'triangle', 0.048 * intensity, 0.02);
        this.playFilteredNoise(0.12, 0.06 * intensity, 'highpass', 2400, 3600, 0, 2.4);
      } else if (animType === 'nano_swarm_consume') {
        // Crystalline buzzing swarm ticks eating hull edges
        const buzz = 540 + (stepIndex % 3) * 190 + stepIndex * 45;
        this.playTone(buzz, buzz * 1.24, 0.12, 'triangle', 0.062 * intensity, 0);
        this.playTone(buzz * 0.5, buzz * 0.68, 0.14, 'sawtooth', 0.04 * intensity, 0.015);
        this.playFilteredNoise(0.14, 0.072 * intensity, 'bandpass', 1900 + stepIndex * 160, 2800, 0, 2.8);
      } else if (animType === 'hyperdrive_overload') {
        // Rising FTL turbine spool-up whine
        const warpF = 240 + stepIndex * 145;
        this.playTone(warpF, warpF * 1.65, 0.22, 'sine', 0.075 * intensity, 0);
        this.playTone(warpF * 2, warpF * 2.8, 0.18, 'triangle', 0.048 * intensity, 0.02);
        this.playFilteredNoise(0.18, 0.068 * intensity, 'bandpass', 1100 + stepIndex * 320, 2400, 0, 1.9);
      } else if (animType === 'laser_grid_slice') {
        // Crisp rapid laser-cutter zip slashes
        const cutF = 1650 + (stepIndex % 2) * 420;
        this.playTone(cutF, 420, 0.11, 'sawtooth', 0.072 * intensity, 0);
        this.playFilteredNoise(0.1, 0.078 * intensity, 'highpass', 2600, 1200, 0, 2.1);
      } else if (animType === 'orbital_barrage') {
        // Fast staccato sky-strike beam hits
        const strikeF = 780 + (stepIndex % 4) * 180;
        this.playTone(strikeF, 160, 0.13, 'sawtooth', 0.075 * intensity, 0);
        this.playFilteredNoise(0.14, 0.085 * intensity, 'bandpass', 1500, 420, 0, 1.5);
      } else if (animType === 'acid_dissolve') {
        // Bubbling corrosive sizzle
        this.playFilteredNoise(0.2, 0.082 * intensity, 'bandpass', 1400 + stepIndex * 140, 2400, 0, 2.5);
        this.playTone(260 + stepIndex * 35, 190, 0.16, 'triangle', 0.052 * intensity, 0.01);
      } else if (animType === 'chrono_fracture' || animType === 'quantum_vaporize' || animType === 'antimatter_collapse') {
        // Phase-shifted crystalline echo / quantum scan hum
        const qFreq = 520 + stepIndex * 130;
        this.playTone(qFreq, qFreq * 1.32, 0.16, 'sine', 0.068 * intensity, 0);
        this.playTone(qFreq * 1.5, qFreq * 0.85, 0.14, 'triangle', 0.05 * intensity, 0.02);
      } else {
        // Cryo / armor overload crystalline cracking snaps
        const f = 780 + stepIndex * 145;
        this.playTone(f, f * 1.38, 0.13, 'triangle', 0.068 * intensity, 0);
        this.playTone(f * 1.5, f * 0.82, 0.16, 'sine', 0.055 * intensity, 0.02);
        this.playFilteredNoise(0.15, 0.08 * intensity, 'highpass', 1700, 2900, 0, 1.5);
      }
    } catch {
      // ignore Web Audio failures
    }
  }

  bossDefeatClimax(animType: BossDefeatAnimType) {
    try {
      if (animType === 'plasma_bisection') {
        // Razor-sharp blinding diagonal plasma sword slice
        this.playTone(1950, 210, 0.26, 'sawtooth', 0.11, 0);
        this.playTone(2600, 480, 0.18, 'triangle', 0.085, 0.01);
        this.playFilteredNoise(0.24, 0.14, 'highpass', 2400, 620, 0, 1.6);
        this.playTone(140, 42, 0.3, 'sine', 0.12, 0.02);
        return;
      }

      // Deep low-frequency sub-bass final explosion core
      this.playTone(105, 24, 0.92, 'sine', 0.18, 0);
      this.playTone(148, 30, 0.72, 'triangle', 0.125, 0);
      this.playTone(76, 22, 0.85, 'sawtooth', 0.075, 0.02);
      this.playFilteredNoise(0.88, 0.17, 'lowpass', 620, 75, 0, 0.85);
      this.playFilteredNoise(0.45, 0.11, 'bandpass', 1350, 240, 0.03, 1.2);

      if (animType === 'reactor_collapse') {
        this.playTone(220, 980, 0.34, 'sine', 0.07, 0);
        this.playTone(880, 140, 0.65, 'triangle', 0.075, 0.08);
      } else if (animType === 'rift_collapse') {
        this.playTone(680, 58, 0.42, 'sawtooth', 0.08, 0);
        this.playTone(1320, 240, 0.3, 'sine', 0.06, 0.05);
      } else if (animType === 'cryo_shatter' || animType === 'sonic_shatter') {
        const shards = animType === 'sonic_shatter'
          ? [1318.5, 1760.0, 2349.3, 1567.98, 2093.0, 2637.0]
          : [1174.66, 1567.98, 2093.0, 1396.91, 1760.0];
        shards.forEach((freq, idx) => {
          this.playTone(freq, freq * 0.72, 0.28, 'triangle', 0.052, idx * 0.04);
        });
      } else if (animType === 'orbital_annihilation' || animType === 'orbital_barrage') {
        // Colossal orbital laser beam discharge & ground impact hum
        this.playTone(1480, 190, 0.85, 'sawtooth', 0.095, 0);
        this.playTone(740, 95, 0.95, 'triangle', 0.1, 0.02);
        this.playFilteredNoise(0.95, 0.14, 'bandpass', 1200, 320, 0, 1.1);
      } else if (animType === 'singularity_implosion' || animType === 'antimatter_collapse') {
        // Vacuum snap followed by resonant gravitational rupture wave
        this.playTone(95, 360, 0.16, 'sine', 0.09, 0);
        this.playTone(540, 38, 0.88, 'sawtooth', 0.095, 0.06);
        this.playTone(1180, 220, 0.55, 'sine', 0.065, 0.08);
      } else if (animType === 'emp_execution') {
        // Resonant expanding EMP dome surge + high-voltage crackle cascade
        this.playTone(1680, 140, 0.65, 'square', 0.065, 0);
        this.playTone(840, 88, 0.78, 'sawtooth', 0.085, 0.03);
        this.playFilteredNoise(0.62, 0.14, 'bandpass', 2800, 480, 0, 1.8);
      } else if (animType === 'solar_meltdown' || animType === 'fusion_corona') {
        // Roaring incandescent solar flare & double supernova harmonic wash
        this.playTone(320, 740, 0.25, 'triangle', 0.08, 0);
        this.playTone(640, 92, 0.9, 'sawtooth', 0.095, 0.06);
        this.playFilteredNoise(0.95, 0.15, 'lowpass', 1500, 160, 0, 0.7);
      } else if (animType === 'gravity_crush') {
        // High-tension horizontal filament snap & crushing shockwave
        this.playTone(880, 72, 0.55, 'sawtooth', 0.095, 0);
        this.playTone(1640, 280, 0.32, 'triangle', 0.07, 0.02);
        this.playFilteredNoise(0.65, 0.15, 'bandpass', 960, 180, 0, 1.2);
      } else if (animType === 'nano_swarm_consume') {
        // Shimmering ascending emerald nanite release chord
        const swarmNotes = [659.25, 880.0, 1174.66, 1567.98];
        swarmNotes.forEach((f, idx) => {
          this.playTone(f, f * 1.18, 0.42, 'sine', 0.055, idx * 0.05);
        });
      } else if (animType === 'hyperdrive_overload') {
        // Iconic spatial jump BOOM-SNAP into hyperspace
        this.playTone(2200, 120, 0.34, 'sine', 0.11, 0);
        this.playTone(420, 1850, 0.16, 'triangle', 0.085, 0);
        this.playFilteredNoise(0.45, 0.14, 'highpass', 1800, 320, 0.02, 1.4);
      } else if (animType === 'laser_grid_slice') {
        // Rapid staccato cascade of micro-detonations
        [0, 0.09, 0.18, 0.28, 0.4].forEach((d, idx) => {
          this.playTone(320 + idx * 65, 65, 0.22, 'sawtooth', 0.075, d);
          this.playFilteredNoise(0.18, 0.1, 'bandpass', 1400 + idx * 200, 360, d, 1.4);
        });
      } else if (animType === 'chrono_fracture' || animType === 'quantum_vaporize' || animType === 'acid_dissolve') {
        this.playTone(980, 180, 0.55, 'triangle', 0.08, 0);
        this.playFilteredNoise(0.6, 0.12, 'bandpass', 1600, 380, 0.02, 1.5);
      }
    } catch {
      // ignore Web Audio failures
    }
  }

  bossDefeatVictoryChord() {
    try {
      // Triumphant warm sci-fi synth chord (D major 9 shimmer)
      const chord = [
        { freq: 293.66, type: 'triangle' as OscillatorType, gain: 0.068, delay: 0 },
        { freq: 440.0, type: 'triangle' as OscillatorType, gain: 0.062, delay: 0.04 },
        { freq: 587.33, type: 'sine' as OscillatorType, gain: 0.068, delay: 0.08 },
        { freq: 739.99, type: 'triangle' as OscillatorType, gain: 0.058, delay: 0.12 },
        { freq: 880.0, type: 'sine' as OscillatorType, gain: 0.052, delay: 0.17 },
        { freq: 1174.66, type: 'sine' as OscillatorType, gain: 0.042, delay: 0.22 },
      ];
      for (const n of chord) {
        this.playTone(n.freq, n.freq * 1.004, 0.95, n.type, n.gain, n.delay);
      }
    } catch {
      // ignore Web Audio failures
    }
  }

  defeat() {
    const notes = [330, 293.66, 246.94, 196];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.94, 0.28, 'sawtooth', 0.055, i * 0.14);
    });
  }

  /** Deep seismic rumble + energy breach explosion when a new Campaign Act unlocks */
  actUnlockRumble() {
    try {
      this.playTone(92, 34, 1.05, 'sawtooth', 0.11, 0);
      this.playTone(62, 28, 1.15, 'triangle', 0.12, 0.04);
      this.playFilteredNoise(1.1, 0.16, 'lowpass', 480, 95, 0, 0.9);
      // Breach impact blast at 0.32s
      this.playTone(340, 48, 0.55, 'sawtooth', 0.12, 0.32);
      this.playFilteredNoise(0.58, 0.18, 'bandpass', 1100, 180, 0.32, 1.0);
    } catch {
      // ignore Web Audio failures
    }
  }

  /** Punchy rising explosion + lock-break ping as each Sector cascades open */
  actSectorBlast(sectorStepIndex: number) {
    try {
      const pitchBoost = 1 + Math.min(10, sectorStepIndex) * 0.065;
      this.playTone(170 * pitchBoost, 48, 0.24, 'sawtooth', 0.085, 0);
      this.playFilteredNoise(0.22, 0.11, 'bandpass', 950 * pitchBoost, 240, 0, 1.1);
      this.playTone(420 * pitchBoost, 680 * pitchBoost, 0.18, 'triangle', 0.06, 0.03);
    } catch {
      // ignore Web Audio failures
    }
  }

  /** Triumphant resonant finale chord once all Sectors of the Act finish cascading */
  actUnlockFinale() {
    try {
      const notes = [329.63, 440.0, 554.37, 659.25, 880.0];
      notes.forEach((f, idx) => {
        this.playTone(f, f * 1.006, 0.85, idx % 2 === 0 ? 'triangle' : 'sine', 0.062, idx * 0.045);
      });
      this.playFilteredNoise(0.45, 0.09, 'highpass', 1400, 500, 0.05, 1.2);
    } catch {
      // ignore Web Audio failures
    }
  }
}

export const soundEngine = new SoundEngine();
