// Fully procedural Web Audio: no samples.
type Vol = { master: number; sfx: number; music: number; mute: boolean };
export class Sound {
  private ctx?: AudioContext;
  private master!: GainNode; private sfx!: GainNode; private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  private charge?: { o: OscillatorNode; g: GainNode; f: BiquadFilterNode };
  private drone!: GainNode;
  private last: Record<string, number> = {};
  private step = 0;
  constructor(private vol: Vol) {}
  /** must be called from a user gesture */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.sfx = c.createGain(); this.music = c.createGain();
    const comp = c.createDynamicsCompressor();
    this.sfx.connect(this.master); this.music.connect(this.master); this.master.connect(comp); comp.connect(c.destination);
    this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ambient pad
    for (const f of [55, 82.5, 110.3, 164.6]) {
      const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      o.frequency.value = f; g.gain.value = 0.035; l.frequency.value = 0.04 + f / 4000; lg.gain.value = 0.025;
      l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(this.music); o.start(); l.start();
    }
    // black hole rumble
    this.drone = c.createGain(); this.drone.gain.value = 0;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 90;
    for (const f of [31, 33.5, 47]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
    lp.connect(this.drone); this.drone.connect(this.sfx);
    this.apply();
  }
  apply() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.mute ? 0 : this.vol.master;
    this.sfx.gain.value = this.vol.sfx;
    this.music.gain.value = this.vol.music;
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { void this.ctx?.resume(); }
  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(f0: number, f1: number, dur: number, vol: number, q = 1) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t); s.stop(t + dur);
  }
  private gate(k: string, ms: number) { const n = performance.now(); if (n - (this.last[k] || 0) < ms) return false; this.last[k] = n; return true; }
  absorb(combo: number) {
    if (!this.gate('a', 45)) return;
    const scale = [0, 2, 4, 7, 9];
    const i = (this.step++ % 5), oct = Math.min(2, Math.floor(combo / 15));
    const f = 523 * Math.pow(2, (scale[i] + oct * 12) / 12);
    this.tone(f, f * 1.01, 0.16, 0.06);
  }
  chargeSet(level: number) {
    const c = this.ctx; if (!c) return;
    if (level <= 0) {
      if (this.charge) { const { o, g } = this.charge; g.gain.setTargetAtTime(0, c.currentTime, 0.04); o.stop(c.currentTime + 0.25); this.charge = undefined; }
      return;
    }
    if (!this.charge) {
      const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.Q.value = 6; g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(this.sfx); o.start(); this.charge = { o, g, f };
    }
    this.charge.o.frequency.setTargetAtTime(60 + level * 90, c.currentTime, 0.05);
    this.charge.f.frequency.setTargetAtTime(180 + level * 1300, c.currentTime, 0.05);
    this.charge.g.gain.setTargetAtTime(0.02 + level * 0.05, c.currentTime, 0.05);
  }
  release(p: number) { this.tone(180 + p * 80, 38, 0.6, 0.25 * (0.4 + p)); this.noise(2600, 200, 0.45, 0.18 * p, 0.7); }
  dash() { this.noise(400, 5000, 0.25, 0.25, 2); this.tone(700, 160, 0.2, 0.08, 'triangle'); }
  skill() { for (let i = 0; i < 4; i++) this.tone(220 * (1 + i * 0.5), 440 * (1 + i * 0.5), 0.5, 0.08, 'triangle', i * 0.06); this.noise(200, 3000, 0.8, 0.15); }
  /** charge: rising chords and wind that stop just before the burst */
  evolve() { this.tone(40, 520, 1.5, 0.16, 'sawtooth'); this.tone(80, 1040, 1.5, 0.07, 'triangle'); this.noise(150, 7000, 1.5, 0.12, 1.5); for (let i = 0; i < 9; i++) this.tone(220 * Math.pow(1.19, i), 225 * Math.pow(1.19, i), 0.25, 0.05, 'sine', i * 0.15); }
  burst() { this.tone(130, 24, 2.2, 0.55); this.tone(65, 30, 2.6, 0.3, 'square'); this.noise(8000, 60, 2.2, 0.4, 0.4); [262, 392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f * 1.003, 2.6, 0.06, 'triangle', 0.08 + i * 0.07)); }
  hurt() { if (this.gate('h', 150)) { this.tone(160, 50, 0.3, 0.25, 'square'); this.noise(900, 120, 0.25, 0.2); } }
  boom(size = 1) { if (this.gate('b', 70)) { this.tone(110, 30, 0.35 + size * 0.2, Math.min(0.35, 0.12 * size)); this.noise(1500, 90, 0.3 + size * 0.2, Math.min(0.25, 0.08 * size), 0.6); } }
  zap() { if (this.gate('z', 90)) this.tone(1800, 300, 0.12, 0.05, 'sawtooth'); }
  warn() { if (this.gate('w', 400)) { this.tone(880, 880, 0.09, 0.05, 'triangle'); this.tone(880, 880, 0.09, 0.05, 'triangle', 0.14); } }
  ui() { this.tone(1200, 900, 0.07, 0.06); }
  setDrone(v: number) { if (this.ctx) this.drone.gain.setTargetAtTime(Math.min(0.14, v), this.ctx.currentTime, 0.2); }
}
