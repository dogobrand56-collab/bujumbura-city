import { VehicleKind } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private screechNoise: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;
  private sirenTimer = 0;
  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);

      // Engine continuous hum
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc.connect(engineFilter);
      this.engineOsc.start();

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;
      this.engineSubOsc.connect(engineFilter);
      this.engineSubOsc.start();

      // Police siren continuous dual-tone
      const sirenFilter = this.ctx.createBiquadFilter();
      sirenFilter.type = 'bandpass';
      sirenFilter.frequency.value = 950;
      sirenFilter.Q.value = 1.6;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      sirenFilter.connect(this.sirenGain);
      this.sirenGain.connect(this.master);

      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sawtooth';
      this.sirenOsc.frequency.value = 680;
      this.sirenOsc.connect(sirenFilter);
      this.sirenOsc.start();

      // Tire screech white noise loop
      const bufferSize = this.ctx.sampleRate * 1.5;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1650;
      screechFilter.Q.value = 5.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);

      this.screechNoise = this.ctx.createBufferSource();
      this.screechNoise.buffer = noiseBuffer;
      this.screechNoise.loop = true;
      this.screechNoise.connect(screechFilter);
      this.screechNoise.start();

      this.initialized = true;
    } catch {
      // Ignore Web Audio init errors on restricted environments
    }
  }

  public updateContinuous(
    dt: number,
    inVehicle: boolean,
    vehicleKind: VehicleKind | null,
    speedRatio: number,
    drifting: boolean,
    policeDist: number,
    wanted: number,
    active: boolean
  ): void {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.sirenGain || !this.sirenOsc || !this.screechGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    // Engine
    if (inVehicle && vehicleKind) {
      const baseFreq =
        vehicleKind === 'bajaj'
          ? 78
          : vehicleKind === 'coupe'
            ? 66
            : vehicleKind === 'van' || vehicleKind === 'pickup'
              ? 48
              : 56;
      const freq = baseFreq + Math.min(1.4, Math.abs(speedRatio)) * (vehicleKind === 'bajaj' ? 110 : 88);
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
      this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
      const gain = 0.075 + Math.min(1, Math.abs(speedRatio)) * 0.075;
      this.engineGain.gain.setTargetAtTime(gain, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    // Screech
    const targetScreech = inVehicle && drifting && Math.abs(speedRatio) > 0.25 ? 0.065 : 0;
    this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.05);

    // Police siren
    if (wanted > 0 && policeDist < 720) {
      this.sirenTimer += dt;
      const proximity = Math.max(0, 1 - policeDist / 720);
      const targetGain = 0.02 + proximity * 0.095;
      this.sirenGain.gain.setTargetAtTime(targetGain, now, 0.08);
      const wail = Math.sin(this.sirenTimer * 4.8) * 0.5 + 0.5;
      this.sirenOsc.frequency.setTargetAtTime(640 + wail * 330, now, 0.05);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
    }
  }

  public playHorn(kind: VehicleKind): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const f1 = kind === 'bajaj' ? 520 : kind === 'van' ? 310 : 410;
    const f2 = kind === 'bajaj' ? 660 : kind === 'van' ? 390 : 515;
    [0, 0.14].forEach((offset) => {
      if (!this.ctx || !this.master) return;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
      g.connect(this.master);

      const o1 = this.ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = f1;
      o1.connect(g);
      o1.start(now + offset);
      o1.stop(now + offset + 0.12);

      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f2;
      o2.connect(g);
      o2.start(now + offset);
      o2.stop(now + offset + 0.12);
    });
  }

  public playCrash(intensity: number): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 * clamped + 55, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    g.gain.setValueAtTime(0.28 * clamped, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playDoor(): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.08);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPickup(kind: 'cash' | 'medkit' | 'nitro' | 'starClear'): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const notes =
      kind === 'cash'
        ? [660, 880]
        : kind === 'medkit'
          ? [523, 659, 784]
          : kind === 'nitro'
            ? [440, 587, 880]
            : [587, 784, 1046];
    notes.forEach((n, idx) => {
      if (!this.ctx || !this.master) return;
      const t = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playCheckpoint(): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 987.77].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playMissionComplete(): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.095;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  public playFail(): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 270, 210, 155].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playPunch(): void {
    if (!this.initialized || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }
}
