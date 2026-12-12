// Retro sound effects, synthesized live with the Web Audio API (no sound files).
(function () {
  "use strict";

  const C = (window.Clicko = window.Clicko || {});
  const VOLUME = 0.4;

  class Sound {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.level = 1; // the shared Volume setting; 1 is the default
    }

    // Browsers only allow audio after a user action, so call this from a tap/click/keypress.
    // iPhone needs extra care: the context must be created and resumed inside the tap, a short
    // silent sound "wakes" the speaker, and it can drop back to "suspended"/"interrupted" later
    // (calls, app switching), so this runs on every tap.
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        // Safari 16.4+: play as media, so the ring/silent switch doesn't mute the game.
        try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* older browsers */ }
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : VOLUME * this.level;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
        const src = this.ctx.createBufferSource();
        src.buffer = this.ctx.createBuffer(1, 1, 22050);
        src.connect(this.ctx.destination);
        src.start(0);
      }
    }

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.setTargetAtTime(m ? 0 : VOLUME * this.level, this.ctx.currentTime, 0.01);
    }

    setVolume(v) { // 0 to 1; the default 0.8 plays as designed
      this.level = v / 0.8;
      this.setMuted(this.muted);
    }

    get ready() {
      return this.ctx && !this.muted;
    }

    tone({ freq, to, dur = 0.1, type = "square", vol = 0.12, delay = 0 }) {
      if (!this.ready) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.05);
    }

    noise({ dur = 0.3, vol = 0.2, filter = "lowpass", from = 2000, to = 200, delay = 0 }) {
      if (!this.ready) return;
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = filter;
      f.frequency.setValueAtTime(from, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t, Math.random());
      src.stop(t + dur + 0.05);
    }

    // A group cleared: pitch climbs with group size and combo.
    pop(size, combo) {
      const base = 330 * Math.pow(1.06, Math.min(size, 20) + (combo - 1) * 3);
      this.tone({ freq: base, to: base * 1.5, dur: 0.08, type: "square", vol: 0.1 });
      this.tone({ freq: base * 1.5, to: base * 2, dur: 0.1, type: "triangle", vol: 0.1, delay: 0.05 });
      this.noise({ dur: 0.12, vol: 0.08, filter: "highpass", from: 3000, to: 1500 });
    }
    // The "you can't do that" ding.
    ding() {
      this.tone({ freq: 880, dur: 0.35, type: "sine", vol: 0.18 });
      this.tone({ freq: 1320, dur: 0.25, type: "sine", vol: 0.06 });
    }
    click() {
      this.tone({ freq: 1800, dur: 0.02, type: "square", vol: 0.06 });
    }
    rowTick() {
      this.tone({ freq: 140, dur: 0.05, type: "triangle", vol: 0.08 });
    }
    danger() {
      this.tone({ freq: 620, to: 520, dur: 0.12, type: "square", vol: 0.07 });
    }
    popupOpen() {
      this.tone({ freq: 660, dur: 0.09, type: "triangle", vol: 0.12 });
      this.tone({ freq: 990, dur: 0.14, type: "triangle", vol: 0.12, delay: 0.08 });
    }
    boing() {
      this.tone({ freq: 220, to: 660, dur: 0.18, type: "sine", vol: 0.16 });
      this.tone({ freq: 660, to: 330, dur: 0.2, type: "sine", vol: 0.1, delay: 0.17 });
    }
    install() {
      [784, 659, 523, 392].forEach((f, i) => this.tone({ freq: f, dur: 0.1, type: "square", vol: 0.07, delay: i * 0.08 }));
    }
    glitch() {
      this.noise({ dur: 0.35, vol: 0.18, filter: "bandpass", from: 4000, to: 300 });
      this.tone({ freq: 90, to: 60, dur: 0.3, type: "sawtooth", vol: 0.08 });
    }
    // A short, affectionate impression of a 56k handshake.
    modem() {
      const seq = [[1300, 0.18], [2100, 0.12], [1650, 0.12], [980, 0.2], [2250, 0.1], [1200, 0.15]];
      let d = 0;
      seq.forEach(([f, l]) => { this.tone({ freq: f, dur: l, type: "square", vol: 0.05, delay: d }); d += l * 0.9; });
      this.noise({ dur: 1.2, vol: 0.12, filter: "bandpass", from: 2400, to: 1800, delay: d });
      this.tone({ freq: 1200, to: 2400, dur: 0.6, type: "sawtooth", vol: 0.03, delay: d + 0.3 });
    }
    power() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ freq: f, dur: 0.12, type: "square", vol: 0.08, delay: i * 0.05 }));
      this.noise({ dur: 0.4, vol: 0.12, filter: "lowpass", from: 3000, to: 200, delay: 0.1 });
    }
    hour() {
      this.tone({ freq: 1046, dur: 0.12, type: "triangle", vol: 0.12 });
      this.tone({ freq: 1046, dur: 0.16, type: "triangle", vol: 0.12, delay: 0.18 });
    }
    startup() {
      [392, 523, 659, 784].forEach((f, i) => this.tone({ freq: f, dur: 0.9 - i * 0.12, type: "triangle", vol: 0.09, delay: i * 0.14 }));
      this.tone({ freq: 1046, dur: 1.0, type: "sine", vol: 0.07, delay: 0.56 });
    }
    crash() {
      this.tone({ freq: 110, dur: 0.7, type: "sawtooth", vol: 0.14 });
      this.tone({ freq: 116, dur: 0.7, type: "square", vol: 0.08 });
      this.noise({ dur: 0.5, vol: 0.2, filter: "lowpass", from: 1500, to: 100 });
    }
    clockOut() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.16, type: "square", vol: 0.08, delay: i * 0.11 }));
    }
  }

  C.sound = new Sound();
})();
