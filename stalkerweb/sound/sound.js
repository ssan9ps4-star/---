// =========================================================
// РЕАЛИСТИЧНЫЙ ЗВУК КОСТРА И БОЕВЫЕ ЭФФЕКТЫ (sound/sound.js)
// =========================================================

const CampfireSound = {
  ctx: null,
  muted: localStorage.getItem('stalker_fire_muted') === '1',
  unlocked: false,
  crackleTimeout: null,
  humGain: null,
  lfoTimer: null,

  init() {
    this.bindButton();
    const unlock = () => {
      if (this.unlocked) return;
      this.ensureCtx();
      this.unlocked = true;
      this.startHum();
      this.scheduleNextCrackle();
      document.removeEventListener('click', unlock);
      document.removeEventListener('touchstart', unlock);
    };
    document.addEventListener('click', unlock);
    document.addEventListener('touchstart', unlock);
  },

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('stalker_fire_muted', this.muted ? '1' : '0');
    this.updateButton();
    if (!this.muted) {
      this.ensureCtx();
      if (!this.unlocked) {
        this.unlocked = true;
        this.startHum();
        this.scheduleNextCrackle();
      }
    }
    if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(this.muted ? 0 : 0.075, this.ctx.currentTime, 0.25);
    }
  },

  bindButton() {
    const btn = document.getElementById('soundToggleBtn');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMute();
      });
      this.updateButton();
    }
  },

  updateButton() {
    const btn = document.getElementById('soundToggleBtn');
    if (btn) {
      btn.textContent = this.muted ? '🔇' : '🔊';
      btn.title = this.muted ? 'Включить звук' : 'Выключить звук';
    }
  },

  startHum() {
    if (!this.ctx || this.humGain) return;
    const bufferSize = this.ctx.sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 230;

    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = this.muted ? 0 : 0.075;

    noise.connect(filter);
    filter.connect(this.humGain);
    this.humGain.connect(this.ctx.destination);
    noise.start();

    this.lfoTimer = setInterval(() => {
      if (this.muted || !this.ctx || !this.humGain || document.hidden) return;
      const targetGain = 0.055 + Math.random() * 0.04;
      const targetFreq = 190 + Math.random() * 90;
      this.humGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.6);
      filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.6);
    }, 900);
  },

  playSinglePop(delaySec = 0, intensity = 1) {
    if (this.muted || !this.ctx || document.hidden) return;
    const now = this.ctx.currentTime + delaySec;

    const dur = 0.008 + Math.random() * 0.018;
    const bufSize = Math.max(16, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    const decayPower = 2.5 + Math.random() * 2.5;

    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, decayPower);
      ch[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    const isDeepCrack = Math.random() < 0.35;
    bandpass.frequency.value = isDeepCrack
      ? (450 + Math.random() * 550)
      : (1400 + Math.random() * 2400);
    bandpass.Q.value = isDeepCrack ? 1.6 : 3.2;

    const gain = this.ctx.createGain();
    gain.gain.value = (0.06 + Math.random() * 0.14) * intensity;

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = (Math.random() - 0.5) * 0.35;
      src.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      src.connect(bandpass);
      bandpass.connect(gain);
      gain.connect(this.ctx.destination);
    }

    src.start(now);
  },

  scheduleNextCrackle() {
    const nextDelay = 120 + Math.pow(Math.random(), 1.6) * 1400;
    this.crackleTimeout = setTimeout(() => {
      if (!this.muted && this.ctx && !document.hidden) {
        const burstCount = Math.random() < 0.32 ? (2 + Math.floor(Math.random() * 3)) : 1;
        let offset = 0;
        for (let i = 0; i < burstCount; i++) {
          const strength = i === 0 ? 1 : (0.45 + Math.random() * 0.45);
          this.playSinglePop(offset, strength);
          offset += 0.025 + Math.random() * 0.065;
        }
      }
      this.scheduleNextCrackle();
    }, nextDelay);
  }
};

// Синтезатор звуков выстрелов и взрыва гранаты в бою
const RaidSound = {
  playShot(isHeavy = false) {
    if (CampfireSound.muted || document.hidden) return;
    CampfireSound.ensureCtx();
    const ctx = CampfireSound.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = isHeavy ? 0.24 : 0.14;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const ch = buf.getChannelData(0);

    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, isHeavy ? 2.2 : 3.0);
      ch[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isHeavy ? 1800 : 2600, now);
    filter.frequency.exponentialRampToValueAtTime(isHeavy ? 180 : 320, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isHeavy ? 0.24 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  },

  playExplosion() {
    if (CampfireSound.muted || document.hidden) return;
    CampfireSound.ensureCtx();
    const ctx = CampfireSound.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.65;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const ch = buf.getChannelData(0);

    for (let i = 0; i < bufSize; i++) {
      const env = Math.pow(1 - i / bufSize, 1.8);
      ch[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }
};

document.addEventListener('DOMContentLoaded', () => CampfireSound.init());
