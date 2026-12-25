// Procedural Web Audio API synthesizer for punchy sci-fi combat SFX

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);

      // Shared white noise buffer
      const length = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.unlocked = true;
    } catch {
      // Ignore audio errors on headless environments
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  ready() {
    return this.unlocked && !this.muted && this.ctx && this.ctx.state === 'running';
  }

  playTone(freqStart, freqEnd, duration, type = 'sawtooth', gainPeak = 0.35, delay = 0) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playNoise(duration, filterFreq = 800, gainPeak = 0.3, filterType = 'bandpass', delay = 0) {
    if (!this.ready() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(1.2, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  playTransform(isRevert = false) {
    if (isRevert) {
      this.playTone(760, 140, 0.32, 'triangle', 0.35);
      this.playTone(540, 95, 0.35, 'sawtooth', 0.18, 0.05);
      this.playNoise(0.2, 500, 0.18, 'lowpass');
    } else {
      // Omnitrix dial slam + alien surge
      this.playTone(220, 880, 0.16, 'square', 0.25);
      this.playTone(110, 55, 0.38, 'sine', 0.55, 0.05);
      this.playTone(440, 1320, 0.26, 'triangle', 0.28, 0.09);
      this.playNoise(0.32, 1400, 0.28, 'bandpass', 0.05);
    }
  }

  playWatchTick() {
    this.playTone(1040, 1480, 0.06, 'sine', 0.2);
  }

  playSwing(pitch = 1) {
    this.playNoise(0.11, 900 * pitch, 0.22, 'bandpass');
    this.playTone(260 * pitch, 110 * pitch, 0.1, 'triangle', 0.14);
  }

  playImpact(heavy = false) {
    if (heavy) {
      this.playTone(145, 36, 0.24, 'sine', 0.65);
      this.playNoise(0.22, 420, 0.48, 'lowpass');
      this.playTone(260, 62, 0.16, 'sawtooth', 0.22);
    } else {
      this.playTone(190, 58, 0.12, 'sine', 0.42);
      this.playNoise(0.1, 780, 0.32, 'bandpass');
    }
  }

  playDash(style = 'normal') {
    if (style === 'phase') {
      this.playTone(900, 260, 0.22, 'sine', 0.22);
      this.playNoise(0.18, 2200, 0.16, 'highpass');
    } else if (style === 'blink') {
      this.playTone(1300, 320, 0.16, 'triangle', 0.25);
      this.playTone(420, 1600, 0.12, 'sine', 0.18, 0.03);
    } else if (style === 'fire') {
      this.playNoise(0.2, 600, 0.32, 'bandpass');
      this.playTone(240, 90, 0.16, 'sawtooth', 0.16);
    } else {
      this.playNoise(0.16, 1200, 0.24, 'bandpass');
      this.playTone(320, 120, 0.12, 'triangle', 0.16);
    }
  }

  playJump() {
    this.playTone(180, 420, 0.14, 'sine', 0.24);
  }

  playPower(type) {
    if (type === 'slime') {
      this.playTone(480, 140, 0.18, 'sawtooth', 0.2);
      this.playNoise(0.16, 650, 0.25, 'bandpass');
    } else if (type === 'fire') {
      this.playNoise(0.22, 520, 0.35, 'lowpass');
      this.playTone(320, 80, 0.16, 'sawtooth', 0.2);
    } else if (type === 'crystal') {
      this.playTone(1200, 2100, 0.14, 'triangle', 0.2);
      this.playTone(840, 1640, 0.16, 'sine', 0.16, 0.04);
    } else if (type === 'laser') {
      this.playTone(1400, 220, 0.24, 'sawtooth', 0.26);
      this.playTone(980, 180, 0.22, 'square', 0.12);
    } else if (type === 'frost') {
      this.playNoise(0.28, 2400, 0.24, 'bandpass');
      this.playTone(680, 1420, 0.22, 'sine', 0.14);
    } else {
      this.playTone(500, 900, 0.18, 'triangle', 0.2);
    }
  }

  playSpecial() {
    this.playTone(95, 32, 0.55, 'sine', 0.7);
    this.playTone(220, 880, 0.28, 'sawtooth', 0.28);
    this.playNoise(0.55, 650, 0.52, 'lowpass');
  }

  playExplosion() {
    this.playTone(120, 28, 0.42, 'sine', 0.65);
    this.playNoise(0.42, 340, 0.55, 'lowpass');
  }

  playShatter() {
    this.playNoise(0.28, 3200, 0.4, 'highpass');
    this.playTone(1800, 620, 0.22, 'triangle', 0.24);
    this.playTone(2400, 980, 0.18, 'sine', 0.2, 0.04);
  }

  playPlayerHit() {
    this.playTone(160, 52, 0.2, 'sawtooth', 0.35);
    this.playNoise(0.14, 480, 0.32, 'lowpass');
  }
}

export const sound = new SoundEngine();
