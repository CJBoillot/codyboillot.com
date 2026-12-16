// Synthesized placeholder sound effects (Web Audio). No audio files needed.
export class Audio {
  constructor(vol) { this.vol = vol; this.ctx = null; this.voices = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
    const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 1.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  ok() { return this.ctx && this.ctx.state === 'running' && this.voices < 28; }
  env(node, t, a, peak, decay) { node.gain.setValueAtTime(0.0001, t); node.gain.linearRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + decay); }
  noiseHit({ dur = 0.1, type = 'bandpass', freq = 1000, q = 1, peak = 0.5, attack = 0.002, sweepTo = 0, delay = 0, offset = Math.random() }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); this.env(g, t, attack, peak, dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, offset, dur + attack + 0.05); this.track(src);
  }
  tone({ freq = 440, to = 0, dur = 0.1, type = 'sine', peak = 0.3, delay = 0, attack = 0.002 }) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain(); this.env(g, t, attack, peak, dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + attack + 0.05); this.track(o);
  }
  track(n) { this.voices++; n.onended = () => this.voices--; }
  distGain(d) { return Math.max(0.05, Math.min(1, 25 / Math.max(25, d))); }

  mg() { const p = 0.9 + Math.random() * 0.2; this.noiseHit({ dur: 0.07, freq: 1500 * p, q: 0.8, peak: 0.42 }); this.tone({ freq: 140 * p, to: 50, dur: 0.06, type: 'triangle', peak: 0.35 }); this.noiseHit({ dur: 0.18, type: 'lowpass', freq: 600, peak: 0.08, delay: 0.05 }); }
  cannon() { this.noiseHit({ dur: 0.5, type: 'lowpass', freq: 900, sweepTo: 120, peak: 0.9 }); this.tone({ freq: 90, to: 35, dur: 0.4, type: 'sine', peak: 0.8 }); this.tone({ freq: 1200, to: 900, dur: 0.05, type: 'square', peak: 0.05, delay: 0.25 }); }
  flak() { this.noiseHit({ dur: 0.12, freq: 900, q: 0.7, peak: 0.5 }); this.tone({ freq: 110, to: 60, dur: 0.1, type: 'triangle', peak: 0.4 }); }
  flakPop(d) { const g = this.distGain(d); this.noiseHit({ dur: 0.25, freq: 500, q: 0.6, peak: 0.35 * g, delay: Math.min(0.4, d / 900) }); }
  boom(d, size = 4) { const g = this.distGain(d) * Math.min(1, size / 4); this.noiseHit({ dur: 0.9 + size * 0.05, type: 'lowpass', freq: 500, sweepTo: 60, peak: 0.9 * g, delay: Math.min(0.5, d / 700) }); this.tone({ freq: 70, to: 30, dur: 0.6, peak: 0.5 * g, delay: Math.min(0.5, d / 700) }); }
  rifle(d) { const g = this.distGain(d); this.noiseHit({ dur: 0.06, freq: 2500, q: 1.2, peak: 0.25 * g, delay: d / 900 }); }
  rocket(d) { this.noiseHit({ dur: 0.7, freq: 1800, sweepTo: 600, q: 2, peak: 0.25 * this.distGain(d) }); }
  whistle() { this.tone({ freq: 1400, to: 500, dur: 1.0, type: 'sine', peak: 0.12, attack: 0.05 }); }
  hurt() { this.tone({ freq: 120, to: 50, dur: 0.25, type: 'sine', peak: 0.6 }); this.noiseHit({ dur: 0.2, type: 'lowpass', freq: 800, peak: 0.4 }); }
  thud() { this.tone({ freq: 160, to: 70, dur: 0.12, peak: 0.25 }); }
  tick() { this.tone({ freq: 2200, dur: 0.03, type: 'square', peak: 0.04 }); }
  kill() { this.tone({ freq: 1500, dur: 0.05, type: 'square', peak: 0.06 }); this.tone({ freq: 2200, dur: 0.06, type: 'square', peak: 0.05, delay: 0.05 }); }
  click() { this.tone({ freq: 900, dur: 0.03, type: 'square', peak: 0.08 }); }
  reload() { this.tone({ freq: 400, dur: 0.05, type: 'square', peak: 0.1 }); this.tone({ freq: 300, dur: 0.06, type: 'square', peak: 0.1, delay: 1.6 }); this.tone({ freq: 600, dur: 0.05, type: 'square', peak: 0.1, delay: 1.85 }); }
  pickup() { this.tone({ freq: 660, dur: 0.08, type: 'triangle', peak: 0.2 }); this.tone({ freq: 990, dur: 0.12, type: 'triangle', peak: 0.2, delay: 0.08 }); }
  heartbeat() { this.tone({ freq: 60, to: 40, dur: 0.12, peak: 0.5 }); this.tone({ freq: 55, to: 38, dur: 0.12, peak: 0.4, delay: 0.22 }); }
  horn() { this.tone({ freq: 220, dur: 0.7, type: 'sawtooth', peak: 0.08, attack: 0.08 }); this.tone({ freq: 277, dur: 0.7, type: 'sawtooth', peak: 0.06, attack: 0.08 }); }
}
