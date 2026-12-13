// audio-synth.js — every sound in Lantern Deep, synthesized live.
//
// No audio files, no network: WebAudio oscillators and filtered noise make
// the cast whoosh, the splash, nibble plips, the bite bell, reel clicks,
// line-creak under tension, catch chimes and a slow wave wash underneath.
// The context only starts on a user gesture, per browser rules.

export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
    this.lastReelClick = 0;
    this.lastCreak = 0;
  }

  /** Create/resume the context. Safe to call on every gesture. */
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

  /** One oscillator note with an exponential decay envelope. */
  tone(freq, { type = 'sine', dur = 0.25, gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A burst of filtered noise: splashes, whooshes, rain ticks. */
  noise({ dur = 0.3, gain = 0.2, freq = 900, q = 0.8, type = 'bandpass', delay = 0, slideTo = null } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(env).connect(this.master);
    source.start(t0);
  }

  /** Slow wave wash: looping noise through a breathing low-pass filter. */
  startAmbient() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      // Pinkish noise: integrate white noise gently.
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.06;
      data[i] = last * 2.4;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09; // one swell every ~11 seconds
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain);
    const lfo2 = this.ctx.createOscillator();
    lfo2.frequency.value = 0.061;
    const lfo2Gain = this.ctx.createGain();
    lfo2Gain.gain.value = 170;
    lfo2.connect(lfo2Gain).connect(filter.frequency);
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    lfo.start();
    lfo2.start();
  }

  // --- Game events --------------------------------------------------------

  castWhoosh(power) {
    this.noise({ dur: 0.42, gain: 0.1 + power * 0.14, freq: 500, slideTo: 1900, q: 1.6 });
  }

  splash(big = false) {
    this.noise({ dur: big ? 0.55 : 0.32, gain: big ? 0.34 : 0.2, freq: 1100, slideTo: 380, q: 0.6 });
    this.tone(big ? 210 : 320, { dur: 0.22, gain: 0.08, slideTo: 90 });
  }

  nibble() {
    this.tone(880, { dur: 0.09, gain: 0.07, slideTo: 620 });
    this.noise({ dur: 0.08, gain: 0.05, freq: 2400, q: 2 });
  }

  biteBell(perfect) {
    this.tone(perfect ? 1568 : 1175, { type: 'triangle', dur: 0.5, gain: 0.22 });
    this.tone(perfect ? 2093 : 1568, { type: 'triangle', dur: 0.65, gain: 0.16, delay: 0.07 });
    this.splash(true);
  }

  reelClick() {
    const now = performance.now();
    if (now - this.lastReelClick < 65) return;
    this.lastReelClick = now;
    this.noise({ dur: 0.03, gain: 0.06, freq: 3200, q: 3 });
  }

  lineCreak(tensionRatio) {
    const now = performance.now();
    if (now - this.lastCreak < 180) return;
    this.lastCreak = now;
    const base = 160 + tensionRatio * 260;
    this.tone(base, { type: 'sawtooth', dur: 0.16, gain: 0.028, slideTo: base * 1.25 });
  }

  lineSnap() {
    this.noise({ dur: 0.18, gain: 0.3, freq: 3800, q: 1.2, slideTo: 900 });
    this.tone(1400, { dur: 0.3, gain: 0.12, slideTo: 240 });
  }

  escape() {
    this.tone(520, { dur: 0.4, gain: 0.12, slideTo: 240 });
    this.splash(false);
  }

  catchChime(rarity) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
    const notes = 3 + rarity;
    for (let i = 0; i < notes; i++) {
      this.tone(scale[Math.min(i, scale.length - 1)], {
        type: 'triangle', dur: 0.55, gain: 0.16, delay: i * 0.09,
      });
    }
    this.splash(true);
  }

  coin() {
    this.tone(1318.5, { type: 'square', dur: 0.09, gain: 0.05 });
    this.tone(1760, { type: 'square', dur: 0.22, gain: 0.05, delay: 0.07 });
  }

  questDone() {
    for (const [i, freq] of [659.25, 783.99, 1046.5].entries()) {
      this.tone(freq, { type: 'triangle', dur: 0.5, gain: 0.15, delay: i * 0.11 });
    }
  }

  uiClick() {
    this.tone(740, { type: 'triangle', dur: 0.07, gain: 0.06 });
  }

  denied() {
    this.tone(196, { type: 'square', dur: 0.16, gain: 0.06 });
  }

  thunder() {
    this.noise({ dur: 1.6, gain: 0.22, freq: 140, q: 0.4, type: 'lowpass' });
  }
}
