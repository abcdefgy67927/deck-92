export class ShipAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private heartbeatTimer = 0;
  private creakTimer = 4;
  private skitterTimer = 0;
  private muted = false;
  private started = false;

  public start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.65;
      this.master.connect(this.ctx.destination);

      // Distant ship engine hum / machinery drone
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.14;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc1.frequency.value = 43;

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = 64.5;

      // Slow LFO modulating mechanical hum
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.28;
      lfoGain.gain.value = 25;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      this.droneOsc1.connect(filter);
      this.droneOsc2.connect(filter);
      filter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      this.droneOsc1.start();
      this.droneOsc2.start();
      lfo.start();
      this.started = true;
    } catch {
      // Ignore Web Audio blocks in restricted headless browsers
    }
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(mute ? 0 : 0.65, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playFootstep(isMetalStair: boolean, sprinting: boolean) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isMetalStair ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isMetalStair ? 155 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(isMetalStair ? 48 : 34, now + 0.09);

    gain.gain.setValueAtTime(sprinting ? 0.16 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playPickup() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    [520, 780].forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      g.gain.setValueAtTime(0.14, now + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.2);
    });
  }

  public playFlashlightToggle() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playMonsterReveal() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    // Dissonant horror brass + screech
    [72, 108, 390, 412].forEach((f, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i >= 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(i >= 2 ? f * 0.68 : f * 0.85, now + 1.3);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i >= 2 ? 0.08 : 0.18, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.45);
    });
  }

  public playCollapseCrash() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    // White noise burst filtered for heavy steel/floor crack & crash
    const bufferSize = this.ctx.sampleRate * 1.4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.42));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 1.2);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);

    noise.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    noise.start(now);

    // Sub impact thud
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.65);
    sg.gain.setValueAtTime(0.45, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.72);
  }

  public playFloorCrack() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (this.ctx.sampleRate * 0.14));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    noise.start(now);
  }

  public playLandingThud() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(88, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.52);
    sg.gain.setValueAtTime(0.6, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.56);

    const clatterLen = Math.floor(this.ctx.sampleRate * 0.65);
    const buffer = this.ctx.createBuffer(1, clatterLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < clatterLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.22));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.master);
    noise.start(now);
  }

  public playDamageHit() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playEscapeSuccess() {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    [261.6, 329.6, 392.0, 523.2].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      g.gain.setValueAtTime(0.14, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.9);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.95);
    });
  }

  public update(dt: number, monsterDist: number, monsterSpawned: boolean) {
    if (!this.ctx || !this.master || this.muted) return;

    // Distant hull creaks
    this.creakTimer -= dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 5 + Math.random() * 6;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const base = 75 + Math.random() * 45;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base * 0.72, now + 1.1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.05, now + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.25);
    }

    // Proximity heartbeat & spider skitter clicks
    if (monsterSpawned && monsterDist < 18) {
      const closeness = Math.max(0, 1 - monsterDist / 18);
      const beatInterval = 0.95 - closeness * 0.55;
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = beatInterval;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(58, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.14);
        g.gain.setValueAtTime(0.08 + closeness * 0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + 0.17);
      }

      if (monsterDist < 14) {
        this.skitterTimer -= dt;
        if (this.skitterTimer <= 0) {
          this.skitterTimer = 0.14 + (1 - closeness) * 0.18;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(420 + Math.random() * 280, now);
          osc.frequency.exponentialRampToValueAtTime(120, now + 0.025);
          g.gain.setValueAtTime(0.02 + closeness * 0.05, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
          osc.connect(g);
          g.connect(this.master);
          osc.start(now);
          osc.stop(now + 0.035);
        }
      }
    }
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
