// Pixel art: tile icons, the paperclip assistant and the screensaver floppy.
// Each sprite is a grid of letters (see PAL); "." is transparent. Sprites are drawn once per scale into
// small canvases and then copied, always at whole-number scales so the pixels stay crisp.
(function () {
  "use strict";

  const C = (window.Clicko = window.Clicko || {});

  const PAL = {
    k: "#000000", w: "#FFFFFF", g: "#1E2328", s: "#A9B4BE", d: "#2C343D",
    y: "#FFC845", u: "#3DA5F4", c: "#FF6B57", p: "#7A5CFF", l: "#80FF84", e: "#22AA3A",
    b: "#EFE7D3", t: "#8C8470",
  };

  // 12x12 tile icons (drawn on top of the tile's colour).
  const ICONS = {
    folder: [
      "............",
      ".kkkkk......",
      ".kwwwwk.....",
      ".kwkkkkkkkk.",
      ".kwk......k.",
      ".kkkkkkkkkk.",
      ".k........k.",
      ".k........k.",
      ".k........k.",
      ".k........k.",
      ".kkkkkkkkkk.",
      "............",
    ],
    floppy: [
      "kkkkkkkkkkk.",
      "k.kwwwwwk.kk",
      "k.kwwwkwk..k",
      "k.kwwwkwk..k",
      "k.kkkkkkk..k",
      "k..........k",
      "k.kkkkkkkk.k",
      "k.kwwwwwwk.k",
      "k.kwkkkkwk.k",
      "k.kwwwwwwk.k",
      "kkkkkkkkkkkk",
      "............",
    ],
    envelope: [
      "............",
      "............",
      "kkkkkkkkkkkk",
      "kkwwwwwwwwkk",
      "kwkwwwwwwkwk",
      "kwwkwwwwkwwk",
      "kwwwkkkkwwwk",
      "kwwkwwwwkwwk",
      "kwkwwwwwwkwk",
      "kkkkkkkkkkkk",
      "............",
      "............",
    ],
    cd: [
      "...kkkkkk...",
      "..kwwwwwwk..",
      ".kwwwwwwwwk.",
      "kwwwkkkkwwwk",
      "kwwk....kwwk",
      "kwwk.kk.kwwk",
      "kwwk.kk.kwwk",
      "kwwk....kwwk",
      "kwwwkkkkwwwk",
      ".kwwwwwwwwk.",
      "..kwwwwwwk..",
      "...kkkkkk...",
    ],
    plant: [
      ".....kk.....",
      "..kk.kk.kk..",
      ".kwwkkkkwwk.",
      ".kwwwkkwwwk.",
      "..kkwkkwkk..",
      "....kkkk....",
      ".....kk.....",
      "..kkkkkkkk..",
      "..kwwwwwwk..",
      "...kwwwwk...",
      "...kwwwwk...",
      "...kkkkkk...",
    ],
    bin: [
      "....kkkk....",
      ".kkkkkkkkkk.",
      ".kwwwwwwwwk.",
      ".kkkkkkkkkk.",
      "..kwkwkwkk..",
      "..kwkwkwkk..",
      "..kwkwkwkk..",
      "..kwkwkwkk..",
      "..kwkwkwkk..",
      "..kwkwkwkk..",
      "..kkkkkkkk..",
      "............",
    ],
    broom: [
      ".........kk.",
      "........kwk.",
      ".......kwk..",
      "......kwk...",
      ".....kwk....",
      "...kkkkkk...",
      "..kwwwwwwk..",
      "..kwkwkwkk..",
      ".kwkwkwkk...",
      ".kwkwkwkk...",
      "kkkkkkkk....",
      "............",
    ],
  };

  // 16x23 paperclip assistant. Eyes are drawn separately so they can blink.
  const CLIP = (function () {
    const w = 16, h = 23;
    const g = [];
    for (let y = 0; y < h; y++) g.push(new Array(w).fill("."));
    const pts = [[6, 18], [6, 5], [7, 4], [8, 4], [9, 5], [9, 20], [8, 21], [5, 21], [4, 20], [4, 3], [5, 2], [10, 2], [11, 3], [11, 15]];
    function line(x0, y0, x1, y1) {
      const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
      let x = x0, y = y0;
      for (;;) {
        g[y][x] = "g";
        if (x === x1 && y === y1) break;
        if (x !== x1) x += dx;
        if (y !== y1) y += dy;
      }
    }
    for (let i = 1; i < pts.length; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    // A shine down the outer wire.
    for (let y = 5; y < 18; y += 3) g[y][4] = "s";
    return g.map((r) => r.join(""));
  })();

  const FACE = {
    open: [
      "..kkk....kkk..",
      ".kwwwk..kwwwk.",
      ".kwkwk..kwkwk.",
      ".kwkwk..kwkwk.",
      ".kwwwk..kwwwk.",
      "..kkk....kkk..",
    ],
    blink: [
      "..............",
      "..............",
      "..............",
      ".kkkkk..kkkkk.",
      "..............",
      "..............",
    ],
  };

  const cache = new Map();

  // Returns a canvas with the sprite drawn at the given whole-number scale.
  function sprite(rows, scale, tint) {
    const key = rows.join("|") + "@" + scale + (tint || "");
    let cv = cache.get(key);
    if (cv) return cv;
    cv = document.createElement("canvas");
    cv.width = rows[0].length * scale;
    cv.height = rows.length * scale;
    const x = cv.getContext("2d");
    for (let r = 0; r < rows.length; r++) {
      for (let q = 0; q < rows[r].length; q++) {
        const ch = rows[r][q];
        if (ch === ".") continue;
        x.fillStyle = tint && ch !== "k" ? tint : PAL[ch];
        x.fillRect(q * scale, r * scale, scale, scale);
      }
    }
    cache.set(key, cv);
    return cv;
  }

  // The colours in play, in unlock order. Each has its own icon so colour is never the only clue.
  const COLORS = [
    { name: "folder", icon: "folder", fill: "#FFC845", dark: "#B8881A" },
    { name: "floppy", icon: "floppy", fill: "#3DA5F4", dark: "#1C6AA8" },
    { name: "envelope", icon: "envelope", fill: "#FF6B57", dark: "#B23A2A" },
    { name: "CD", icon: "cd", fill: "#7A5CFF", dark: "#4A31B8" },
    { name: "houseplant", icon: "plant", fill: "#80FF84", dark: "#2E9E3A" },
  ];

  C.PAL = PAL;
  C.ICONS = ICONS;
  C.CLIP = CLIP;
  C.FACE = FACE;
  C.COLORS = COLORS;
  C.sprite = sprite;
})();
