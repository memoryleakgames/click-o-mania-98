// DOM wiring: screens, HUD, layout, mouse/touch/keyboard input and the main loop.
(function () {
  "use strict";

  const C = window.Clicko;
  const $ = (id) => document.getElementById(id);
  const sound = C.sound;
  const BEST_KEY = "clicko98.best";
  const touchFirst = window.matchMedia("(pointer: coarse)").matches;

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
      input.rumble(undefined, 120, 0.4);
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
        input.rumble(undefined, 400, 0.9);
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

  function toTitle() {
    game.reset();
    game.dx.reset();
    game.state = "title";
    game.cursor.show = false;
    ui.score(0, 1);
    ui.clock("9:00 AM");
    ui.statusTimer = 0.01;
    show("welcome");
    $("start-btn").focus();
  }

  // The last shift report, for the Share button.
  let lastShift = null;
  window.MLShare($("share-btn"), () => {
    const r = lastShift, score = r.score.toLocaleString("en-US");
    const line = r.won && !r.overtime ? "I clocked out at 5:00 PM in Click-o-Mania '98."
      : r.overtime ? "I worked overtime in Click-o-Mania '98 until the computer crashed at " + r.clock + "."
      : "My computer crashed at " + r.clock + " in Click-o-Mania '98.";
    return line + " Score: " + score + "\nhttps://memoryleakgames.com/click-o-mania-98/";
  });

  function report(r) {
    lastShift = r;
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
    win.style.width = "max-content"; // measure the frame on its own (on a TV the score sits beside the board)
    const availW = desk.clientWidth;
    const availH = desk.clientHeight;
    const chromeW = win.offsetWidth - wrap.offsetWidth;
    const chromeH = win.offsetHeight - wrap.offsetHeight;
    const pad = availW < 500 ? 6 : 24;
    let T = Math.floor(Math.min((availW - chromeW - pad * 2 - 5) / C.COLS, (availH - chromeH - pad * 2 - 5) / C.ROWS));
    T = Math.max(22, Math.min(64, T));
    document.documentElement.style.setProperty("--T", T + "px");
    document.documentElement.style.setProperty("--bar-zoom", Math.min(game.dx.zoom || 1, T / 34).toFixed(3));
    game.resize(T, Math.min(3, window.devicePixelRatio || 1));
    // The window hugs the board; the HUD and status bar squeeze to fit.
    win.style.width = C.COLS * T + chromeW + "px";
    game.dx.relayout();
    const side = (availW - win.offsetWidth) / 2;
    $("desk-icons").hidden = side < 120 * Math.min(1.5, game.dx.zoom || 1);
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
  $("quit-btn").addEventListener("click", toTitle);
  $("title-btn").addEventListener("click", toTitle);
  $("pause-btn").addEventListener("click", () => (game.state === "paused" ? resume() : pause()));
  $("begin-btn").addEventListener("click", () => (game.state === "paused" ? resume() : pause()));
  $("clockout-btn").addEventListener("click", () => game.clockOut());
  $("overtime-btn").addEventListener("click", () => { show(null); game.keepWorking(); });

  function showMuted(m) {
    const b = $("mute-btn");
    b.textContent = m ? "🔇" : "🔊";
    b.setAttribute("aria-pressed", String(m));
    b.setAttribute("aria-label", m ? "Sound off (M)" : "Sound on (M)");
  }
  $("mute-btn").addEventListener("click", () => { sound.unlock(); menus.mute(); });

  // The press that wakes the computer, or leaves the crash screen, does nothing else.
  function wake() {
    if (menus.top()) return false;
    if (game.dx.saverOn) { game.dx.stopSaver(); return true; }
    if (!$("crash").hidden) { dismissCrash(); return true; }
    return false;
  }
  function moveCursor(dx, up) {
    const c = game.cursor;
    if (c.show) {
      c.x = Math.max(0, Math.min(C.COLS - 1, c.x + dx));
      c.i = Math.max(0, Math.min(C.ROWS - 1, c.i + up));
    }
    c.show = true;
  }

  document.addEventListener("keydown", (e) => {
    sound.unlock();
    if (menus.top()) return;
    game.dx.activity();
    if (wake()) { e.preventDefault(); e.stopPropagation(); return; }
    if (game.state !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key; // Esc, P, M and H: js/input.js and js/menus.js
    const c = game.cursor;
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1],
      a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };
    const m = moves[k.length === 1 ? k.toLowerCase() : k];
    if (m) {
      e.preventDefault();
      moveCursor(m[0], m[1]);
    } else if (k === "x" || k === "X") {
      if (!e.repeat) game.dx.closeTop();
    } else if (k === " " || k === "Enter") {
      // Space/Enter on a focused button should press that button, not the board.
      if (document.activeElement && document.activeElement.tagName === "BUTTON" && !c.show) return;
      e.preventDefault();
      if (c.show) game.tap(c.x, c.i);
      else c.show = true;
    }
  });

  // ---------- Controllers, How to play and Settings (studio standard: js/input.js and js/menus.js) ----------
  const input = window.ML.input.create({
    actions: {
      move: { keys: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyS", "KeyA", "KeyD"], pad: [12, 13, 14, 15], label: "Move the cursor" },
      confirm: { keys: ["Space", "Enter"], pad: [0], label: "Clear a group", touch: "Tap it" },
      close: { keys: ["KeyX"], pad: [1], label: "Close the newest window", touch: "Tap its button" },
      pause: { keys: ["Escape", "KeyP"], pad: [9], label: "Pause", touch: "❚❚ or Begin" },
      help: { keys: ["KeyH", "Slash"], pad: [8], label: "How to play" },
      mute: { keys: ["KeyM"], pad: [], label: "Sound on or off", touch: "Sound button" },
    },
    // Phones fire stray blurs, so there only a hidden page or a controller pauses the game.
    onPause() { if (document.hidden || !touchFirst || input.device() === "pad") pause(); },
    onPauseKey() {
      if (menus.top() || wake()) return;
      if (game.state === "paused") resume();
      else pause();
    },
    onMenuBack() { resume(); },
  });
  const BUTTONS = ["up", "down", "left", "right", "confirm", "back", "pause", "help", "second", "prev", "next"];
  let heldDir = null, repeatAt = 0;
  const menus = window.ML.menus({
    input,
    screen: () => SCREENS.map($).find((el) => !el.hidden) || null,
    help: "<p>Your shift runs <b>9:00 to 5:00</b>. Clear groups of <b>3 or more</b> matching icons before the pile reaches the top.</p><ul>" +
      "<li>Big groups score much more, and quick clears build a combo. Seven or more drops in a power tile.</li>" +
      "<li>Tapping an icon that isn't in a group freezes the computer for a moment.</li>" +
      "<li>Every hour it gets faster, and the computer gets more “helpful”. Close its windows for a few points.</li>" +
      "<li>If the screensaver starts, any press wakes it.</li></ul>",
    table: ["move", "confirm", "close", "pause", "help", "mute"],
    oldMute: "clicko98.muted",
    beforeOpen: pause,
    apply(s, zoom) {
      sound.setVolume(s.volume);
      sound.setMuted(!s.sound);
      showMuted(!s.sound);
      game.shakeOn = s.shake && !window.ML.input.settings.reducedMotion();
      game.dx.zoom = zoom;
      layout();
    },
    frame(io) {
      if (io.hit("help")) return;
      const any = BUTTONS.some((b) => io.hit(b)), held = BUTTONS.slice(0, 4).find((b) => io.held(b)) || null;
      if (any || held) game.dx.activity();
      if (any && wake()) return;
      if (game.state !== "play") return;
      const now = performance.now();
      if (held && (held !== heldDir || now >= repeatAt)) { // a held direction repeats
        repeatAt = now + (held === heldDir ? 90 : 280);
        moveCursor(held === "left" ? -1 : held === "right" ? 1 : 0, held === "up" ? 1 : held === "down" ? -1 : 0);
      }
      heldDir = held;
      if (io.hit("confirm")) {
        if (game.cursor.show) game.tap(game.cursor.x, game.cursor.i);
        else game.cursor.show = true;
      }
      if (io.hit("close")) game.dx.closeTop();
    },
  });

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
  layout();
  // Rubik may arrive after the first layout; measure again once fonts are ready.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  requestAnimationFrame(frame);
  $("start-btn").focus();

  // Handy for testing in the browser console: Clicko.debug.skip(hours) jumps ahead in the day.
  C.debug = { game, skip(h) { game.time += h * C.HOUR; } };
})();
