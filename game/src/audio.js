// Backstreet Derby — synthesized sound, no audio files.
// One job: whistle, kick thump, bounce and crowd cheer, all made with the
// Web Audio API so the game loads nothing over the network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Browsers only allow audio after a gesture; call from a key/click handler. */
  unlock() {
    if (!this.ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freqStart, freqEnd, seconds, type, volume) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  _noise(seconds, volume, filterFreq) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + seconds + 0.02);
  }

  /** A boot hitting the ball. */
  kick(power = 1) {
    this._tone(150 + 60 * power, 55, 0.12, 'sine', 0.5);
    this._noise(0.06, 0.18, 900);
  }

  /** The ball tapping a wall or a post. */
  bounce() {
    this._tone(220, 140, 0.07, 'triangle', 0.22);
  }

  /** A referee whistle: one blast, or two short blasts for full time. */
  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < blasts; i++) {
      const delay = i * 0.35;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, now);
      osc.frequency.setValueAtTime(2150, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.03);
      gain.gain.setValueAtTime(0.12, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  }

  /** The crowd roaring after a goal, then settling. */
  cheer() {
    this._noise(1.6, 0.5, 1100);
    this._noise(1.1, 0.3, 2400);
  }

  /** A short crowd "ooh" when a shot flies close. */
  ooh() {
    this._noise(0.5, 0.22, 700);
  }

  /** A soft click for menu movement. */
  click() {
    this._tone(660, 520, 0.06, 'triangle', 0.15);
  }
}
