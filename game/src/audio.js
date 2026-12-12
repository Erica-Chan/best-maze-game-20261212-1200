// Tiny WebAudio bleeps, synthesised on the fly — no audio files, so the
// game stays a handful of static files that work offline.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur = 0.12, type = 'sine', gain = 0.06, when = 0) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  step() { this.tone(220, 0.04, 'triangle', 0.015); }
  bump() { this.tone(110, 0.08, 'square', 0.03); }
  key() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.07, i * 0.07)); }
  tideWarn() { this.tone(520, 0.18, 'sine', 0.05); }
  tideFlip() { this.tone(392, 0.25, 'sine', 0.07); this.tone(587, 0.3, 'sine', 0.07, 0.1); }
  pinch() { this.tone(180, 0.2, 'sawtooth', 0.06); this.tone(140, 0.25, 'sawtooth', 0.06, 0.08); }
  unlock() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.08, i * 0.09)); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.09, i * 0.12)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.08, i * 0.16)); }
}
