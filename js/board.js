// The tile grid: matching groups, gravity, sliding columns and the rising rows.
// Columns are stored bottom-up: cols[x][0] is the bottom tile of column x.
// Each tile keeps a visual position (vx, vy) that eases toward its logical one, for animation.
(function () {
  "use strict";

  const C = (window.Clicko = window.Clicko || {});
  const COLS = 8;
  const ROWS = 12;
  let nextId = 1;

  function makeTile(color, kind) {
    return { id: nextId++, c: color, kind: kind || "tile", vx: 0, vy: 0 };
  }

  class Board {
    constructor() {
      this.cols = [];
      this.incoming = [];
    }

    reset(nColors, rows) {
      this.cols = [];
      for (let x = 0; x < COLS; x++) {
        const col = [];
        for (let i = 0; i < rows; i++) {
          const t = makeTile(this.pick(nColors));
          t.vx = x;
          t.vy = i;
          col.push(t);
        }
        this.cols.push(col);
      }
      this.incoming = this.makeRow(nColors);
    }

    pick(n) {
      return Math.floor(Math.random() * n);
    }

    makeRow(nColors) {
      const row = [];
      for (let x = 0; x < COLS; x++) {
        const t = makeTile(this.pick(nColors));
        t.vx = x;
        t.vy = -1;
        row.push(t);
      }
      return row;
    }

    at(x, i) {
      const col = this.cols[x];
      return (col && col[i]) || null;
    }

    // Every tile connected to (x, i) with the same colour (up/down/left/right).
    group(x, i) {
      const start = this.at(x, i);
      if (!start || start.kind !== "tile") return [];
      const seen = new Set([start.id]);
      const out = [{ x, i, t: start }];
      for (let k = 0; k < out.length; k++) {
        const p = out[k];
        for (const [dx, di] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = this.at(p.x + dx, p.i + di);
          if (n && n.kind === "tile" && n.c === start.c && !seen.has(n.id)) {
            seen.add(n.id);
            out.push({ x: p.x + dx, i: p.i + di, t: n });
          }
        }
      }
      return out;
    }

    // Removes the given tiles, lets the rest fall and slides empty columns together (to the left).
    remove(tiles) {
      const ids = new Set(tiles.map((p) => p.t.id));
      for (let x = 0; x < COLS; x++) this.cols[x] = this.cols[x].filter((t) => !ids.has(t.id));
      const full = this.cols.filter((c) => c.length);
      while (full.length < COLS) full.push([]);
      this.cols = full;
    }

    // Pushes the waiting row in from the bottom. Visual positions shift with it, so nothing jumps.
    pushRow(nColors) {
      for (let x = 0; x < COLS; x++) {
        for (const t of this.cols[x]) t.vy += 1;
        const t = this.incoming[x];
        t.vy += 1;
        this.cols[x].unshift(t);
      }
      this.incoming = this.makeRow(nColors);
    }

    maxHeight() {
      let m = 0;
      for (const c of this.cols) m = Math.max(m, c.length);
      return m;
    }

    count() {
      let n = 0;
      for (const c of this.cols) n += c.length;
      return n;
    }

    // Drops a power tile onto the lowest column; it falls in from above the board.
    dropPower(kind) {
      let best = 0;
      for (let x = 1; x < COLS; x++) if (this.cols[x].length < this.cols[best].length) best = x;
      const t = makeTile(-1, kind);
      t.vx = best;
      t.vy = ROWS + 1;
      this.cols[best].push(t);
      return t;
    }

    // Tiles in the 3x3 block around (x, i).
    around(x, i) {
      const out = [];
      for (let dx = -1; dx <= 1; dx++) for (let di = -1; di <= 1; di++) {
        const t = this.at(x + dx, i + di);
        if (t) out.push({ x: x + dx, i: i + di, t });
      }
      return out;
    }

    // All tiles of one colour, plus the tile at (x, i) itself.
    allOf(color, x, i) {
      const out = [];
      for (let cx = 0; cx < COLS; cx++) this.cols[cx].forEach((t, ci) => {
        if ((t.kind === "tile" && t.c === color) || (cx === x && ci === i)) out.push({ x: cx, i: ci, t });
      });
      return out;
    }

    // The colour with the most tiles on the board.
    commonest() {
      const n = {};
      for (const c of this.cols) for (const t of c) if (t.kind === "tile") n[t.c] = (n[t.c] || 0) + 1;
      let best = 0, bestN = -1;
      for (const k in n) if (n[k] > bestN) { best = +k; bestN = n[k]; }
      return best;
    }

    // Eases visual positions toward logical ones. Falling speeds up like gravity.
    animate(dt) {
      for (let x = 0; x < COLS; x++) {
        this.cols[x].forEach((t, i) => {
          if (t.vy > i) {
            t.fall = (t.fall || 6) + 60 * dt;
            t.vy = Math.max(i, t.vy - t.fall * dt);
          } else {
            t.vy = i;
            t.fall = 0;
          }
          if (t.vx !== x) {
            const d = x - t.vx;
            const step = 12 * dt;
            t.vx = Math.abs(d) <= step ? x : t.vx + Math.sign(d) * step;
          }
        });
      }
    }
  }

  C.COLS = COLS;
  C.ROWS = ROWS;
  C.Board = Board;
})();
