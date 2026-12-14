// audio-synth.js — all sound synthesized live (oscillators + filtered
// noise, no files). Context starts on a user gesture.
export class AudioSynth {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false;
    this.ambientStarted = false; this.lastReelClick = 0; this.lastCreak = 0;
  }
  /** Create/resume the context. Safe on every gesture. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.startAmbient();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }
  /** Oscillator note: freq, dur, gain, slideTo, type, delay. */
  tone(freq, dur = 0.25, gain = 0.2, slideTo = null, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(); const env = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  /** Filtered noise burst: dur, gain, freq, slideTo, q, type. */
  noise(dur = 0.3, gain = 0.2, freq = 900, slideTo = null, q = 0.8, type = 'bandpass') {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource(); source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(env).connect(this.master);
    source.start(t0);
  }
  /** Slow wave wash: looping pinkish noise, breathing low-pass. */
  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.06;
      data[i] = last * 2.4;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = this.ctx.createGain(); gain.gain.value = 0.16;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain); lfo.start(); // ~11 s swell
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }
  // --- Game events ---
  castWhoosh(power) { this.noise(0.42, 0.1 + power * 0.14, 500, 1900, 1.6); }
  splash(big = false) {
    this.noise(big ? 0.55 : 0.32, big ? 0.34 : 0.2, 1100, 380, 0.6);
    this.tone(big ? 210 : 320, 0.22, 0.08, 90);
  }
  nibble() {
    this.tone(880, 0.09, 0.07, 620);
    this.noise(0.08, 0.05, 2400, null, 2);
  }
  biteBell(perfect) {
    this.tone(perfect ? 1568 : 1175, 0.5, 0.22, null, 'triangle');
    this.tone(perfect ? 2093 : 1568, 0.65, 0.16, null, 'triangle', 0.07);
    this.splash(true);
  }
  reelClick() {
    const now = performance.now();
    if (now - this.lastReelClick < 65) return;
    this.lastReelClick = now;
    this.noise(0.03, 0.06, 3200, null, 3);
  }
  lineCreak(tensionRatio) {
    const now = performance.now();
    if (now - this.lastCreak < 180) return;
    this.lastCreak = now;
    const base = 160 + tensionRatio * 260;
    this.tone(base, 0.16, 0.028, base * 1.25, 'sawtooth');
  }
  lineSnap() {
    this.noise(0.18, 0.3, 3800, 900, 1.2);
    this.tone(1400, 0.3, 0.12, 240);
  }
  escape() {
    this.tone(520, 0.4, 0.12, 240);
    this.splash(false);
  }
  catchChime(rarity) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
    for (let i = 0; i < 3 + rarity; i++) {
      this.tone(scale[Math.min(i, scale.length - 1)], 0.55, 0.16, null, 'triangle', i * 0.09);
    }
    this.splash(true);
  }
  coin() {
    this.tone(1318.5, 0.09, 0.05, null, 'square');
    this.tone(1760, 0.22, 0.05, null, 'square', 0.07);
  }
  questDone() {
    [659.25, 783.99, 1046.5].forEach((freq, i) =>
      this.tone(freq, 0.5, 0.15, null, 'triangle', i * 0.11));
  }
  uiClick() { this.tone(740, 0.07, 0.06, null, 'triangle'); }
  denied() { this.tone(196, 0.16, 0.06, null, 'square'); }
  thunder() { this.noise(1.6, 0.22, 140, null, 0.4, 'lowpass'); }
}
