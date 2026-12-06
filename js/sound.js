/* UI sound: muted until the user clicks the SOUND button. Chiptune blips are synthesized live in the browser;
   coin/win use the real demo sound-effect files when they load (falling back to a synth blip). */
const BASE = './demo/meadow-ranger/assets/audio/';
export const snd = {
  on: false, ctx: null, files: {}, last: 0,
  async enable() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!this.ctx) this.ctx = new AC();
    await this.ctx.resume();
    this.on = true;
    this.load('coin_01'); this.load('win_01'); this.load('bump_01');
    return true;
  },
  disable() { this.on = false; },
  ensure() { // for explicit "play" buttons in the lab (a click is already a user gesture)
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  async load(name) {
    if (this.files[name] !== undefined) return;
    this.files[name] = null;
    try { const r = await fetch(BASE + name + '.ogg'); this.files[name] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { this.files[name] = null; }
  },
  blip(f0, f1, dur = 0.07, type = 'square', vol = 0.05, when = 0) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  hover() { const n = performance.now(); if (n - this.last < 55) return; this.last = n; this.blip(660, 880, 0.045, 'square', 0.025); },
  click() { this.blip(440, 880, 0.06, 'square', 0.05); this.blip(880, 1320, 0.08, 'square', 0.04, 0.06); },
  chime() { [523, 659, 784, 1046].forEach((f, i) => this.blip(f, f * 1.01, 0.09, 'square', 0.05, i * 0.07)); },
  bump() { if (this.files.bump_01) return this.play('bump_01'); this.blip(160, 70, 0.14, 'triangle', 0.08); },
  coin() { if (this.files.coin_01) return this.play('coin_01'); this.blip(988, 988, 0.06, 'square', 0.05); this.blip(1319, 1319, 0.25, 'square', 0.05, 0.07); },
  win() { if (this.files.win_01) return this.play('win_01'); this.chime(); },
  play(name) {
    if (!this.on || !this.ctx || !this.files[name]) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); g.gain.value = 0.8;
    s.buffer = this.files[name]; s.connect(g).connect(this.ctx.destination); s.start();
  },
};
