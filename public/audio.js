// Зимние фоновые звуки на Web Audio API (камин, ветер за окном, колокольчики, винил)
// Внимание: строго запрещены длинные тире (em-dash / en-dash).

class WinterAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.currentPreset = null;
    this.volume = 0.24;
    this.masterGain = null;
    this.activeNodes = [];
    this.timers = [];
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.08);
    }
  }

  stopAll() {
    this.timers.forEach((id) => {
      clearInterval(id);
      clearTimeout(id);
    });
    this.timers = [];

    this.activeNodes.forEach((node) => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (e) {
        // Узел уже остановлен
      }
    });
    this.activeNodes = [];
  }

  stop() {
    this.stopAll();
    this.isPlaying = false;
    this.currentPreset = null;
  }

  play(presetName) {
    if (!presetName || presetName === 'off') {
      this.stop();
      return false;
    }
    this.initContext();
    if (!this.ctx) return false;

    this.stopAll();
    this.currentPreset = presetName;
    this.isPlaying = true;

    switch (presetName) {
      case 'fireplace':
        this.playFireplace();
        break;
      case 'snowwind':
        this.playSnowWind();
        break;
      case 'chimes':
        this.playWinterChimes();
        break;
      case 'vinyl':
        this.playCozyVinyl();
        break;
      default:
        this.stop();
        return false;
    }
    return true;
  }

  createPinkNoiseBuffer(seconds = 4) {
    const bufferSize = this.ctx.sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      output[i] = (b0 + b1 + b2 + white * 0.5362) * 0.09;
    }
    return buffer;
  }

  // Пресет 1: Тёплый камин (низкое пламя + потрескивание поленьев)
  playFireplace() {
    const flameBuffer = this.createPinkNoiseBuffer(5);
    const flame = this.ctx.createBufferSource();
    flame.buffer = flameBuffer;
    flame.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, this.ctx.currentTime);

    const flameGain = this.ctx.createGain();
    flameGain.gain.setValueAtTime(0.45, this.ctx.currentTime);

    flame.connect(lp);
    lp.connect(flameGain);
    flameGain.connect(this.masterGain);
    flame.start();

    this.activeNodes.push(flame, lp, flameGain);

    const crackle = () => {
      if (!this.isPlaying || this.currentPreset !== 'fireplace') return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.045);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 3.2);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 + Math.random() * 2600, now);
      bp.Q.setValueAtTime(2.5, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.08 + Math.random() * 0.14, now);

      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    };

    const scheduleCrackle = () => {
      if (!this.isPlaying || this.currentPreset !== 'fireplace') return;
      crackle();
      if (Math.random() > 0.55) {
        const t2 = setTimeout(crackle, 40 + Math.random() * 90);
        this.timers.push(t2);
      }
      const next = setTimeout(scheduleCrackle, 190 + Math.random() * 520);
      this.timers.push(next);
    };
    scheduleCrackle();
  }

  // Пресет 2: Тихий зимний ветер за окном
  playSnowWind() {
    const windBuffer = this.createPinkNoiseBuffer(6);
    const wind = this.ctx.createBufferSource();
    wind.buffer = windBuffer;
    wind.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, this.ctx.currentTime);
    filter.Q.setValueAtTime(1.4, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.09, this.ctx.currentTime);
    lfoGain.gain.setValueAtTime(150, this.ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, this.ctx.currentTime);

    wind.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    wind.start();

    this.activeNodes.push(wind, filter, lfo, lfoGain, g);
  }

  // Пресет 3: Мягкие зимние колокольчики (челеста)
  playWinterChimes() {
    const padOsc = this.ctx.createOscillator();
    const padGain = this.ctx.createGain();
    padOsc.type = 'sine';
    padOsc.frequency.setValueAtTime(146.83, this.ctx.currentTime);
    padGain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    padOsc.connect(padGain);
    padGain.connect(this.masterGain);
    padOsc.start();
    this.activeNodes.push(padOsc, padGain);

    // Пентатоника D major для тёплого рождественского звучания
    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    const strike = () => {
      if (!this.isPlaying || this.currentPreset !== 'chimes') return;
      const now = this.ctx.currentTime;
      const root = scale[Math.floor(Math.random() * scale.length)];

      [1, 2.0].forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(root * mult, now);

        const amp = (0.068 / (idx + 1)) * (0.75 + Math.random() * 0.3);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 3.5);
      });
    };

    strike();
    const iv = setInterval(() => {
      strike();
      if (Math.random() > 0.5) {
        const t2 = setTimeout(strike, 380);
        this.timers.push(t2);
      }
    }, 2900);
    this.timers.push(iv);
  }

  // Пресет 4: Тёплый винил
  playCozyVinyl() {
    const tapeBuffer = this.createPinkNoiseBuffer(4);
    const tape = this.ctx.createBufferSource();
    tape.buffer = tapeBuffer;
    tape.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1850, this.ctx.currentTime);
    bp.Q.setValueAtTime(0.6, this.ctx.currentTime);

    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.08, this.ctx.currentTime);

    tape.connect(bp);
    bp.connect(tg);
    tg.connect(this.masterGain);
    tape.start();

    this.activeNodes.push(tape, bp, tg);

    const tick = () => {
      if (!this.isPlaying || this.currentPreset !== 'vinyl') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200 + Math.random() * 1400, now);
      g.gain.setValueAtTime(0.025, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.015);
    };

    const iv = setInterval(() => {
      if (Math.random() > 0.4) tick();
    }, 240);
    this.timers.push(iv);
  }
}

window.MorningAudio = new WinterAudioEngine();
