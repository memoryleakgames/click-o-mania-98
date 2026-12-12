// Game rules, timing, scoring and drawing the board.
// Tuning constants are at the top. The workday runs 9:00 to 5:00; each in-game hour is HOUR seconds.
(function () {
  "use strict";

  const C = (window.Clicko = window.Clicko || {});
  const S = () => C.sound;

  const HOUR = 40;            // seconds per in-game hour (8 hours ≈ 5⅓ minutes)
  const START_ROWS = 5;       // rows on the board at 9 AM
  const ROW_TIME = 6.5;       // seconds between new rows at 9 AM
  const ROW_SPEEDUP = 0.86;   // each hour multiplies the row time by this
  const MIN_ROW_TIME = 1.2;   // fastest it ever gets (deep overtime)
  const MIN_GROUP = 3;        // smallest group you can clear
  const COMBO_WINDOW = 1.5;   // seconds between clears to keep a combo going
  const MAX_COMBO = 8;
  const FREEZE = 0.4;         // hourglass freeze after tapping a tile that isn't in a group
  const POWER_GROUP = 7;      // a group this big drops a power tile
  const HOUR_BONUS = 250;
  const CLOCK_OUT_BONUS = 1000;
  const POPUP_POINTS = 10;

  class Game {
    constructor(canvas, ui) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d");
      this.ui = ui;
      this.board = new C.Board();
      this.T = 40;
      this.dpr = 1;
      this.state = "title";
      this.hover = null;
      this.cursor = { x: 3, i: 2, show: false };
      this.reset();
    }

    reset() {
      this.time = 0;
      this.score = 0;
      this.combo = 1;
      this.lastClear = -99;
      this.hour = 0;
      this.progress = 0;
      this.ceiling = 0;
      this.offline = false;
      this.glitchUntil = -1;
      this.glitchSeed = 0;
      this.frozenUntil = -1;
      this.overtime = false;
      this.particles = [];
      this.floaters = [];
      this.shake = 0;
      this.dangerBeep = 0;
      this.stats = { cleared: 0, biggest: 0, closed: 0, powers: 0 };
      this.board.reset(this.colors(), START_ROWS);
    }

    start() {
      this.reset();
      if (this.dx) this.dx.reset();
      this.state = "play";
      this.ui.score(this.score, this.combo);
      this.ui.clock(this.clockText());
    }

    colors() {
      return this.hour < 2 ? 4 : 5;
    }

    rowTime() {
      return Math.max(MIN_ROW_TIME, ROW_TIME * Math.pow(ROW_SPEEDUP, this.hour));
    }

    cap() {
      return C.ROWS - this.ceiling;
    }

    clockText() {
      const mins = 9 * 60 + Math.floor((this.time / HOUR) * 60);
      let h = Math.floor(mins / 60) % 24;
      const m = mins % 60;
      const pm = h >= 12;
      h = h % 12 || 12;
      return h + ":" + String(m).padStart(2, "0") + (pm ? " PM" : " AM");
    }

    status(text, secs) {
      this.ui.status(text, secs);
    }

    update(dt) {
      if (this.state === "play") {
        this.time += dt;
        const h = Math.floor(this.time / HOUR);
        if (h > this.hour) {
          this.hour = h;
          this.addScore(HOUR_BONUS, null);
          S().hour();
          if (h === 8 && !this.overtime) {
            this.addScore(CLOCK_OUT_BONUS, null);
            this.state = "clockout";
            S().clockOut();
            this.ui.clockOut();
          } else if (h > 8) {
            this.status("Overtime hour " + (h - 8) + ". It only gets faster.", 3);
          }
        }
        this.ui.clock(this.clockText());

        this.progress += dt / this.rowTime();
        if (this.progress >= 1) {
          if (this.board.maxHeight() >= this.cap()) return this.crash();
          this.progress -= 1;
          this.board.pushRow(this.colors());
          if (this.cursor.show) this.cursor.i = Math.min(this.cursor.i + 1, C.ROWS - 1);
          S().rowTick();
        }
        if (this.time - this.lastClear > COMBO_WINDOW && this.combo > 1) {
          this.combo = 1;
          this.ui.score(this.score, this.combo);
        }
        if (this.danger()) {
          this.dangerBeep -= dt;
          if (this.dangerBeep <= 0) { S().danger(); this.dangerBeep = 0.6; }
        }
        if (this.dx) this.dx.update(dt, this.hour);
      }
      this.board.animate(dt);
      for (const p of this.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 2200 * dt;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const f of this.floaters) { f.y -= 50 * dt; f.life -= dt; }
      this.floaters = this.floaters.filter((f) => f.life > 0);
      this.shake = Math.max(0, this.shake - dt * 30);
    }

    danger() {
      return this.board.maxHeight() >= this.cap() - 1;
    }

    // Converts a point on the canvas (CSS px) into a column and row.
    pick(px, py) {
      const T = this.T;
      const H = C.ROWS * T;
      const x = Math.floor(px / T);
      const i = Math.floor((H - this.progress * T - py) / T);
      return { x, i };
    }

    frozen() {
      return this.time < this.frozenUntil;
    }

    tap(x, i) {
      if (this.state !== "play" || this.frozen()) return;
      const t = this.board.at(x, i);
      if (!t) return;
      if (t.kind === "bin") return this.clear(this.board.around(x, i), "Recycle bin");
      if (t.kind === "broom") return this.clear(this.board.allOf(this.board.commonest(), x, i), "Disk cleanup");
      const g = this.board.group(x, i);
      if (g.length < MIN_GROUP) {
        this.frozenUntil = this.time + FREEZE;
        this.combo = 1;
        this.ui.score(this.score, this.combo);
        this.ui.freeze(FREEZE);
        S().ding();
        return;
      }
      this.clear(g, null);
    }

    clear(group, power) {
      if (this.time - this.lastClear <= COMBO_WINDOW) this.combo = Math.min(MAX_COMBO, this.combo + 1);
      else this.combo = 1;
      this.lastClear = this.time;
      const n = group.length;
      let pts = power ? n * 10 : n * (n - 1) * 5;
      pts *= this.combo;
      if (this.offline) pts = Math.ceil(pts / 2);

      // Effects at the group's middle.
      const T = this.T, H = C.ROWS * T;
      let cx = 0, cy = 0;
      for (const p of group) {
        const px = (p.t.vx + 0.5) * T;
        const py = H - (p.t.vy + 0.5 + this.progress) * T;
        cx += px;
        cy += py;
        const col = p.t.kind === "tile" ? C.COLORS[p.t.c].fill : "#FAF7F0";
        for (let k = 0; k < 3; k++) {
          this.particles.push({ x: px, y: py, vx: (Math.random() - 0.5) * 500, vy: -200 - Math.random() * 450,
            life: 0.6 + Math.random() * 0.3, c: col, s: T * (0.12 + Math.random() * 0.1) });
        }
      }
      cx /= n;
      cy /= n;
      const label = (power ? power + " +" : "+") + pts + (this.combo > 1 ? "  ×" + this.combo : "") + (this.offline ? " (offline)" : "");
      this.floaters.push({ x: cx, y: cy, text: label, life: 1.1, big: n >= POWER_GROUP || !!power });

      this.board.remove(group);
      this.stats.cleared += n;
      if (!power) this.stats.biggest = Math.max(this.stats.biggest, n);
      this.addScore(pts, null);
      if (power) {
        this.stats.powers++;
        this.shake = 6;
        S().power();
      } else {
        S().pop(n, this.combo);
      }
      if (!power && n >= POWER_GROUP) {
        const kind = Math.random() < 0.5 ? "bin" : "broom";
        this.board.dropPower(kind);
        this.status(kind === "bin" ? "Recycle bin dropped in: tap it to clear the tiles around it." :
          "Disk cleanup dropped in: tap it to clear the most common color.", 3);
      }
    }

    addScore(n) {
      this.score += n;
      this.ui.score(this.score, this.combo);
    }

    popupClosed() {
      this.stats.closed++;
      this.addScore(POPUP_POINTS);
    }

    keepWorking() {
      this.overtime = true;
      this.state = "play";
      this.status("Overtime! Everything stays switched on and keeps speeding up.", 4);
    }

    crash() {
      this.state = "over";
      this.shake = 10;
      S().crash();
      this.ui.over(this.results(false));
    }

    clockOut() {
      this.state = "over";
      this.ui.over(this.results(true));
    }

    results(won) {
      return {
        won,
        score: this.score,
        clock: this.clockText(),
        minutes: Math.floor((this.time / HOUR) * 60),
        overtime: this.overtime,
        ...this.stats,
      };
    }

    // ---------- Drawing ----------

    resize(T, dpr) {
      this.T = T;
      this.dpr = dpr;
      this.cv.style.width = C.COLS * T + "px";
      this.cv.style.height = C.ROWS * T + "px";
      this.cv.width = Math.round(C.COLS * T * dpr);
      this.cv.height = Math.round(C.ROWS * T * dpr);
    }

    render() {
      const x = this.ctx;
      const s = this.T * this.dpr;
      const W = this.cv.width, H = this.cv.height;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.imageSmoothingEnabled = false;
      x.fillStyle = "#FAF7F0";
      x.fillRect(0, 0, W, H);
      if (this.shake > 0 && this.shakeOn !== false) x.translate(Math.round((Math.random() - 0.5) * this.shake * this.dpr), Math.round((Math.random() - 0.5) * this.shake * this.dpr));

      // Faint grid.
      x.fillStyle = "#EFE7D3";
      const lw = Math.max(1, Math.round(this.dpr));
      for (let c = 1; c < C.COLS; c++) x.fillRect(Math.round(c * s), 0, lw, H);
      for (let r = 1; r < C.ROWS; r++) x.fillRect(0, Math.round(r * s), W, lw);

      // Danger: the top of the board flashes when a column is one row from the ceiling.
      if (this.state === "play" && this.danger()) {
        const a = 0.18 + 0.14 * Math.sin(this.time * 12);
        x.fillStyle = "rgba(255,107,87," + a.toFixed(3) + ")";
        x.fillRect(0, this.ceiling * s, W, s * 2);
      }

      const off = this.progress;
      const glitch = this.time < this.glitchUntil;
      const group = this.hoverGroup();
      const hi = new Set(group.map((p) => p.t.id));

      for (let cx = 0; cx < C.COLS; cx++) {
        for (const t of this.board.cols[cx]) this.drawTile(t, off, s, glitch, hi.has(t.id));
      }
      x.globalAlpha = 0.45;
      for (const t of this.board.incoming) this.drawTile(t, off, s, false, false);
      x.globalAlpha = 1;
      x.fillStyle = "rgba(30,35,40,0.25)";
      x.fillRect(0, H - off * s, W, off * s + 1);

      // Keyboard cursor.
      if (this.cursor.show && this.state === "play") {
        const cxp = Math.round(this.cursor.x * s), cyp = Math.round(H - (this.cursor.i + 1 + off) * s);
        const b = Math.max(3, Math.round(s * 0.08));
        x.strokeStyle = "#000";
        x.lineWidth = b * 2;
        x.strokeRect(cxp + b, cyp + b, Math.round(s) - b * 2, Math.round(s) - b * 2);
        x.strokeStyle = "#FFF";
        x.lineWidth = b;
        x.strokeRect(cxp + b, cyp + b, Math.round(s) - b * 2, Math.round(s) - b * 2);
      }

      // Bits flying off cleared tiles.
      const d = this.dpr;
      for (const p of this.particles) {
        x.fillStyle = "#000";
        const sz = Math.round(p.s * d);
        x.fillRect(Math.round(p.x * d) - 1, Math.round(p.y * d) - 1, sz + 2, sz + 2);
        x.fillStyle = p.c;
        x.fillRect(Math.round(p.x * d), Math.round(p.y * d), sz, sz);
      }
      // Points.
      x.textAlign = "center";
      x.textBaseline = "middle";
      for (const f of this.floaters) {
        const size = Math.round((f.big ? 0.55 : 0.42) * s);
        x.font = "800 " + size + "px Rubik, system-ui, sans-serif";
        x.globalAlpha = Math.min(1, f.life * 2);
        x.lineWidth = Math.max(3, size * 0.18);
        x.strokeStyle = "#000";
        x.lineJoin = "round";
        const fx = Math.min(Math.max(f.x * d, W * 0.25), W * 0.75);
        x.strokeText(f.text, fx, f.y * d);
        x.fillStyle = f.big ? "#FFC845" : "#FFF";
        x.fillText(f.text, fx, f.y * d);
      }
      x.globalAlpha = 1;
    }

    drawTile(t, off, s, glitch, lit) {
      const x = this.ctx;
      const H = this.cv.height;
      const px = Math.round(t.vx * s);
      const py = Math.round(H - (t.vy + 1 + off) * s);
      const size = Math.round((t.vx + 1) * s) - px;
      if (py > H || py + size < 0) return;
      const gap = Math.max(1, Math.round(s * 0.04));
      const b = Math.max(2, Math.round(s * 0.07));
      let fill, icon;
      if (t.kind === "tile") {
        const col = C.COLORS[t.c];
        fill = col.fill;
        icon = col.icon;
        if (glitch && (t.id * 7 + this.glitchSeed) % 5 < 2) fill = "#A7A39A";
      } else {
        fill = Math.sin(this.time * 10) > 0 ? "#FAF7F0" : "#22AA3A";
        icon = t.kind;
      }
      x.fillStyle = "#000";
      x.fillRect(px + gap, py + gap, size - gap * 2, size - gap * 2);
      x.fillStyle = fill;
      x.fillRect(px + gap + b, py + gap + b, size - (gap + b) * 2, size - (gap + b) * 2);
      if (lit) {
        x.fillStyle = "rgba(255,255,255,0.45)";
        x.fillRect(px + gap + b, py + gap + b, size - (gap + b) * 2, size - (gap + b) * 2);
      }
      const k = Math.max(1, Math.floor((s * 0.62) / 12));
      const spr = C.sprite(C.ICONS[icon], k);
      x.drawImage(spr, px + Math.round((size - spr.width) / 2), py + Math.round((size - spr.height) / 2));
    }

    // The group under the mouse (desktop only), so players can see what a click will clear.
    hoverGroup() {
      if (this.state !== "play") return [];
      const h = this.cursor.show ? this.cursor : this.hover;
      if (!h) return [];
      const g = this.board.group(h.x, h.i);
      return g.length >= MIN_GROUP ? g : [];
    }
  }

  C.Game = Game;
  C.HOUR = HOUR;
})();
