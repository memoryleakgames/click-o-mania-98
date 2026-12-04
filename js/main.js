// DOM wiring: screens, HUD, layout, mouse/touch/keyboard input and the main loop.
(function () {
  "use strict";

  const C = window.Clicko;
  const $ = (id) => document.getElementById(id);
  const sound = C.sound;
  const BEST_KEY = "clicko98.best";
  const MUTE_KEY = "clicko98.muted";

  const ui = {
    statusTimer: 0,
    score(score, combo) {
      $("score").textContent = score.toLocaleString("en-US");
      $("combo").textContent = "×" + combo;
      $("combo").classList.toggle("hot", combo > 1);
    },
    clock(text) {
      $("clock").textContent = text;
    },
    status(text, secs) {
      const s = $("status");
      s.textContent = text;
      s.classList.add("flash");
      ui.statusTimer = secs || 3;
    },
    freeze(secs) {
      const w = $("board-wrap");
      w.classList.add("frozen");
      $("status").textContent = "Not responding…";
      ui.statusTimer = secs + 0.6;
      setTimeout(() => w.classList.remove("frozen"), secs * 1000);
    },
    clockOut() {
      $("clockout-score").textContent = game.score.toLocaleString("en-US");
      show("clockout");
      $("clockout-btn").focus();
    },
    over(r) {
      game.dx.reset();
      const best = loadBest();
      r.newBest = r.score > best.score;
      if (r.newBest) saveBest({ score: r.score, clock: r.clock });
      if (r.won) report(r);
      else {
        $("crash-time").textContent = r.clock;
        $("crash").hidden = false;
        crashShownAt = performance.now();
        pending = r;
      }
    },
  };

  const canvas = $("board");
  const game = new C.Game(canvas, ui);
  game.dx = new C.Distractions(game, $("board-wrap"), $("saver"));
  let pending = null;
  let crashShownAt = 0;

  // ---------- Saved data (this browser only) ----------
  function loadBest() {
    try {
      return JSON.parse(localStorage.getItem(BEST_KEY)) || { score: 0, clock: "" };
    } catch (e) {
      return { score: 0, clock: "" };
    }
  }
  function saveBest(b) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) { /* private mode */ }
    showBest();
  }
  function showBest() {
    const b = loadBest();
    $("best").textContent = b.score.toLocaleString("en-US");
    const line = $("best-line");
    line.hidden = !b.score;
    if (b.score) line.textContent = "Your best: " + b.score.toLocaleString("en-US") + " points, made it to " + b.clock + ".";
  }

  // ---------- Screens ----------
  const SCREENS = ["welcome", "pause", "clockout", "report"];
  function show(id) {
    for (const s of SCREENS) $(s).hidden = s !== id;
  }

  function startGame() {
    sound.unlock();
    show(null);
    $("crash").hidden = true;
    pending = null;
    game.start();
    ui.status("9:00 AM. Coffee's on. Tap groups of 3 or more.", 4);
    sound.startup();
  }

  function pause() {
    if (game.state !== "play") return;
    game.state = "paused";
    game.dx.stopSaver();
    show("pause");
    $("resume-btn").focus();
  }
  function resume() {
    if (game.state !== "paused") return;
    show(null);
    game.state = "play";
  }

  function report(r) {
    $("crash").hidden = true;
    pending = null;
    let lead;
    if (r.won && !r.overtime) lead = "You clocked out at 5:00 PM. Go home. Water your plants.";
    else if (r.overtime) lead = "Overtime ended in a crash at " + r.clock + ". Worth it?";
    else lead = "The computer crashed at " + r.clock + ". It happens to the best of us, usually on a deadline.";
    $("report-lead").textContent = lead;
    $("report-score").textContent = r.score.toLocaleString("en-US");
    $("report-best").hidden = !r.newBest;
    const facts = [
      ["Made it to", r.clock],
      ["Tiles cleared", r.cleared],
      ["Biggest group", r.biggest],
      ["Things closed", r.closed],
      ["Power tiles used", r.powers],
    ];
    const dl = $("report-facts");
    dl.textContent = "";
    for (const [k, v] of facts) {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      dl.append(dt, dd);
    }
    show("report");
    $("again-btn").focus();
  }

  function dismissCrash() {
    if (!pending || performance.now() - crashShownAt < 600) return;
    report(pending);
  }

  // ---------- Layout: the biggest whole-pixel tile size that fits ----------
  function layout() {
    const desk = $("desktop");
    const win = $("game-win");
    const wrap = $("board-wrap");
    const availW = desk.clientWidth;
    const availH = desk.clientHeight;
    const chromeW = win.offsetWidth - wrap.offsetWidth;
    const chromeH = win.offsetHeight - wrap.offsetHeight;
    const pad = availW < 500 ? 6 : 24;
    let T = Math.floor(Math.min((availW - chromeW - pad * 2 - 5) / C.COLS, (availH - chromeH - pad * 2 - 5) / C.ROWS));
    T = Math.max(22, Math.min(64, T));
    document.documentElement.style.setProperty("--T", T + "px");
    game.resize(T, Math.min(3, window.devicePixelRatio || 1));
    // The window hugs the board; the HUD and status bar squeeze to fit.
    win.style.width = C.COLS * T + chromeW + "px";
    game.dx.relayout();
    const side = (availW - win.offsetWidth) / 2;
    $("desk-icons").hidden = side < 120;
  }

  // ---------- Pixel icons in the HTML ----------
  function paint(cv, icon, bg, size) {
    const spr = C.sprite(C.ICONS[icon], 2);
    cv.width = size || 28;
    cv.height = size || 28;
    const x = cv.getContext("2d");
    x.imageSmoothingEnabled = false;
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height); }
    x.drawImage(spr, Math.round((cv.width - spr.width) / 2), Math.round((cv.height - spr.height) / 2));
  }
  function decorate() {
    paint($("title-icon"), "floppy", "#3DA5F4");
    paint($("begin-icon"), "folder", "#FFC845");
    const legend = $("legend");
    for (const col of C.COLORS) {
      const li = document.createElement("li");
      const cv = document.createElement("canvas");
      paint(cv, col.icon, col.fill);
      li.append(cv, document.createTextNode(col.name[0].toUpperCase() + col.name.slice(1)));
      legend.appendChild(li);
    }
    const desk = [["bin", "Recycle bin"], ["envelope", "Rent.doc"], ["folder", "Homework_FINAL_v3"], ["cd", "Mixtape.cda"], ["plant", "Plant care.txt"]];
    for (const [icon, label] of desk) {
      const li = document.createElement("li");
      const cv = document.createElement("canvas");
      const spr = C.sprite(C.ICONS[icon], 3);
      cv.width = spr.width + 6;
      cv.height = spr.height + 6;
      const x = cv.getContext("2d");
      x.fillStyle = "#FAF7F0";
      x.fillRect(0, 0, cv.width, cv.height);
      x.drawImage(spr, 3, 3);
      li.append(cv, document.createTextNode(label));
      $("desk-icons").appendChild(li);
    }
  }

  // ---------- Input ----------
  function boardPoint(e) {
    const r = canvas.getBoundingClientRect();
    return game.pick(e.clientX - r.left, e.clientY - r.top);
  }
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    game.dx.activity();
    game.cursor.show = false;
    const p = boardPoint(e);
    game.tap(p.x, p.i);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    game.cursor.show = false;
    game.hover = boardPoint(e);
  });
  canvas.addEventListener("pointerleave", () => { game.hover = null; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("pointerdown", () => game.dx.activity(), true);
  // iPhone only counts some events as a "user gesture" for audio (touchend and click, not touchstart),
  // so unlock sound on all of them; it's cheap once the sound is running.
  for (const ev of ["touchend", "click", "pointerup"]) document.addEventListener(ev, () => sound.unlock(), true);

  $("saver").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    game.dx.stopSaver();
  });
  $("crash").addEventListener("pointerdown", (e) => { e.preventDefault(); dismissCrash(); });

  $("start-btn").addEventListener("click", startGame);
  $("again-btn").addEventListener("click", startGame);
  $("restart-btn").addEventListener("click", startGame);
  $("resume-btn").addEventListener("click", resume);
  $("pause-btn").addEventListener("click", () => (game.state === "paused" ? resume() : pause()));
  $("begin-btn").addEventListener("click", () => (game.state === "paused" ? resume() : pause()));
  $("clockout-btn").addEventListener("click", () => game.clockOut());
  $("overtime-btn").addEventListener("click", () => { show(null); game.keepWorking(); });

  function setMuted(m) {
    sound.setMuted(m);
    const b = $("mute-btn");
    b.textContent = m ? "🔇" : "🔊";
    b.setAttribute("aria-pressed", String(m));
    b.setAttribute("aria-label", m ? "Sound off (M)" : "Sound on (M)");
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch (e) { /* ignore */ }
  }
  $("mute-btn").addEventListener("click", () => { sound.unlock(); setMuted(!sound.muted); });

  document.addEventListener("keydown", (e) => {
    sound.unlock();
    game.dx.activity();
    if (game.dx.saverOn) { game.dx.stopSaver(); e.preventDefault(); return; }
    if (!$("crash").hidden) { dismissCrash(); e.preventDefault(); return; }
    const k = e.key;
    if (k === "m" || k === "M") return setMuted(!sound.muted);
    if (k === "p" || k === "P" || k === "Escape") {
      if (game.state === "play") pause();
      else if (game.state === "paused") resume();
      return;
    }
    if (game.state !== "play") return;
    const c = game.cursor;
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (moves[k]) {
      e.preventDefault();
      if (c.show) {
        c.x = Math.max(0, Math.min(C.COLS - 1, c.x + moves[k][0]));
        c.i = Math.max(0, Math.min(C.ROWS - 1, c.i + moves[k][1]));
      }
      c.show = true;
    } else if (k === " " || k === "Enter") {
      // Space/Enter on a focused button should press that button, not the board.
      if (document.activeElement && document.activeElement.tagName === "BUTTON" && !c.show) return;
      e.preventDefault();
      if (c.show) game.tap(c.x, c.i);
      else c.show = true;
    }
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("resize", layout);
  window.addEventListener("orientationchange", () => setTimeout(layout, 200));

  // ---------- Main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.render();
    $("next-fill").style.width = (game.state === "title" ? 0 : Math.min(100, game.progress * 100)).toFixed(1) + "%";
    if (ui.statusTimer > 0) {
      ui.statusTimer -= dt;
      if (ui.statusTimer <= 0) {
        $("status").classList.remove("flash");
        $("status").textContent = game.offline ? "Offline: half points." : game.state === "play" ? "Working…" : "Ready.";
      }
    }
    requestAnimationFrame(frame);
  }

  decorate();
  showBest();
  try { setMuted(localStorage.getItem(MUTE_KEY) === "1"); } catch (e) { /* ignore */ }
  layout();
  // Rubik may arrive after the first layout; measure again once fonts are ready.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  requestAnimationFrame(frame);
  $("start-btn").focus();

  // Handy for testing in the browser console: Clicko.debug.skip(hours) jumps ahead in the day.
  C.debug = { game, skip(h) { game.time += h * C.HOUR; } };
})();
