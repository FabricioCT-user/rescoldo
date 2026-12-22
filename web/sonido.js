// Todo el sonido se sintetiza: crepitar al quemar y una nota suave al transformar.
export class Sonido {
  constructor() { this.si = false; }
  poner(si) {
    this.si = si; if (!si) { this.ctx?.suspend(); return true; }
    if (this.ctx) { this.ctx.resume(); return true; }
    let c; try { c = this.ctx = new AudioContext(); } catch { this.si = false; return false; }
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0);
    // ruido grave de hoguera con chasquidos sueltos
    let g = 0; for (let i = 0; i < d.length; i++) { g = g * .985 + (Math.random() * 2 - 1) * .05; d[i] = g; }
    for (let k = 0; k < 46; k++) { const i = Math.random() * (d.length - 900) | 0, f = .15 + Math.random() * .7; for (let j = 0; j < 700; j++) d[i + j] += (Math.random() * 2 - 1) * f * Math.exp(-j / (30 + 90 * f)); }
    const s = c.createBufferSource(); s.buffer = n; s.loop = true; this.g = c.createGain(); this.g.gain.value = 0; s.connect(this.g).connect(c.destination); s.start(); return true;
  }
  pausa(p) { if (this.si) p ? this.ctx.suspend() : this.ctx.resume(); }
  /** n: células en llamas ahora mismo. */
  fuego(n) { this.g.gain.setTargetAtTime(Math.min(.6, Math.sqrt(n) / 40), this.ctx.currentTime, .3); }
  nota(k) {
    if (!this.si) return; const c = this.ctx, t = c.currentTime;
    [0, .09, .2].forEach((r, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 196 * 2 ** (([0, 3, 5, 7, 10, 12, 15, 17][k] + i * 7) / 12);
      g.gain.setValueAtTime(0, t + r); g.gain.linearRampToValueAtTime(.12, t + r + .02); g.gain.exponentialRampToValueAtTime(.001, t + r + 1.1); o.connect(g).connect(c.destination); o.start(t + r); o.stop(t + r + 1.2); });
  }
}
