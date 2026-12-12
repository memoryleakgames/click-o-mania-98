// Everything the computer does to stop you working: pop-ups, the paperclip assistant, the toolbar,
// the screensaver, the low-memory glitch, the dial-up disconnect and the 4 PM pop-up storm.
// One more kind of trouble switches on each in-game hour (see UNLOCKS).
(function () {
  "use strict";

  const C = (window.Clicko = window.Clicko || {});
  const S = () => C.sound;

  // Hour index (0 = 9 AM) at which each distraction starts, and the status-bar tip shown then.
  const UNLOCKS = [
    { h: 1, key: "popup", tip: "10 AM: pop-ups. Tap OK or ✕ to close them." },
    { h: 2, key: "clip", tip: "11 AM: the assistant would like to help. It will not help." },
    { h: 3, key: "toolbar", tip: "Noon: a toolbar installed itself. It lowers the ceiling. Uninstall it!" },
    { h: 4, key: "saver", tip: "1 PM: stop clicking for 4 seconds and the screensaver kicks in." },
    { h: 5, key: "glitch", tip: "2 PM: low memory. Some tiles lose their color. Read the icons." },
    { h: 6, key: "dialup", tip: "3 PM: the dial-up keeps dropping. You score half while offline." },
    { h: 7, key: "storm", tip: "4 PM: pop-up storm. Closing one can open two more." },
  ];

  const POPUPS = [
    { title: "New message", icon: "envelope", text: "You have 1 new message. It's from you, in 1998.", buttons: ["OK"] },
    { title: "Free trial", icon: "cd", text: "Your free trial of Free Trial has expired.", buttons: ["OK"] },
    { title: "System", icon: "floppy", text: "Download more RAM?", buttons: ["Yes", "Yes"] },
    { title: "Group chat", icon: "envelope", text: "214 unread messages in “Fam 🎉”.", buttons: ["Mark read"] },
    { title: "Reminder", icon: "folder", text: "Rent is due. This one isn't a pop-up, it's real.", buttons: ["OK"] },
    { title: "Printer", icon: "floppy", text: "Out of magenta. Your black-and-white page has been canceled.", buttons: ["OK"] },
    { title: "Update available", icon: "cd", text: "Click-o-Mania '99 is out! Restart now?", buttons: ["Later", "Later"] },
    { title: "Houseplant", icon: "plant", text: "Your houseplant has entered its dramatic era.", buttons: ["Water it"] },
    { title: "Confirm", icon: "folder", text: "Are you sure you want to be sure?", buttons: ["Yes", "Sure"] },
    { title: "Student loans", icon: "envelope", text: "Good news! Your balance is now old enough to rent a car.", buttons: ["Cool"] },
    { title: "Inbox", icon: "envelope", text: "Re: Re: Re: Fwd: Re: lunch?", buttons: ["OK"] },
    { title: "Scan complete", icon: "cd", text: "0 viruses found. 3 feelings detected.", buttons: ["Ignore"] },
  ];
  const STORM = [
    "Congratulations! You are the 1,000,000th visitor!",
    "You won a FREE cruise* (*cruise not included)",
    "Punch the monkey! Win a prize!",
    "Your computer is running slow. Click here to make it slower.",
    "HOT new screensavers in your area!",
    "Make $$$ from home! (Your home is the problem.)",
  ];
  const CLIP_LINES = [
    "It looks like you're trying to match tiles! Would you like help?",
    "It looks like you're trying to work. Would you like to stop?",
    "It looks like you're writing a resignation letter. Want me to make it angrier?",
    "Tip: tiles are easier to match if you match them.",
    "I'm back! Did you miss me? You can't uninstall me.",
    "It looks like you're trying to clock out early.",
  ];

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function iconImg(name) {
    const cv = C.sprite(C.ICONS[name], 3);
    const c2 = document.createElement("canvas");
    c2.width = cv.width;
    c2.height = cv.height;
    c2.className = "pop-icon";
    c2.getContext("2d").drawImage(cv, 0, 0);
    return c2;
  }

  class Distractions {
    constructor(game, wrap, saver) {
      this.game = game;
      this.wrap = wrap;
      this.saverCv = saver;
      this.saverCtx = saver.getContext("2d");
      this.reset();
    }

    reset() {
      this.wrap.querySelectorAll(".dx").forEach((e) => e.remove());
      this.on = {};
      this.timers = { popup: 0, clip: 0, toolbar: 0, glitch: 0, dialup: 0 };
      this.popups = [];
      this.clip = null;
      this.toolbar = null;
      this.dial = null;
      this.idle = 0;
      this.saverOn = false;
      this.saverCv.hidden = true;
      this.floppies = [];
      this.wrap.classList.remove("glitching");
    }

    // Any tap, click or key counts as activity (for the screensaver).
    activity() {
      this.idle = 0;
    }

    update(dt, hour) {
      for (const u of UNLOCKS) {
        if (hour >= u.h && !this.on[u.key]) {
          this.on[u.key] = true;
          this.game.status(u.tip, 6);
          if (u.key in this.timers) this.timers[u.key] = u.key === "popup" ? 1.5 : 3;
        }
      }
      const late = Math.max(0, hour - 1);

      if (this.on.popup && this.windowCount() < (this.on.storm ? 5 : 3)) {
        if ((this.timers.popup -= dt) <= 0) {
          this.popup();
          this.timers.popup = rand(8, 13) * Math.pow(0.9, late) * (this.on.storm ? 0.7 : 1);
        }
      }
      if (this.on.clip && !this.clip && (this.timers.clip -= dt) <= 0) this.showClip();
      if (this.clip) this.animateClip(dt);
      if (this.on.toolbar) {
        if (!this.toolbar && (this.timers.toolbar -= dt) <= 0) this.installToolbar();
        if (this.toolbar) {
          this.toolbar.age += dt;
          if (this.toolbar.age > 9 && this.game.ceiling < 2) this.setCeiling(2);
        }
      }
      if (this.on.saver && !this.saverOn) {
        this.idle += dt;
        if (this.idle > 4) this.startSaver();
      }
      if (this.saverOn) this.drawSaver(dt);
      if (this.on.glitch && (this.timers.glitch -= dt) <= 0) {
        this.glitch();
        this.timers.glitch = rand(10, 16);
      }
      if (this.on.dialup && !this.dial && (this.timers.dialup -= dt) <= 0) this.dropLine();
    }

    // Keyboard X and the controller's right button close whatever opened last, one press at a time.
    closeTop() {
      const all = [...this.wrap.querySelectorAll(".dx")].reverse();
      for (const w of all) {
        const b = w.querySelector(".btn98:not(:disabled)");
        if (b) { b.click(); return true; }
      }
      return false;
    }

    windowCount() {
      return this.popups.length + (this.dial ? 1 : 0);
    }

    size() {
      return { W: this.wrap.clientWidth, H: this.wrap.clientHeight, T: this.game.T };
    }

    // A generic window. buttons: [label, handler]; the ✕ runs onClose.
    makeWindow(cls, title, onClose) {
      const w = el("div", "dx win " + cls);
      w.setAttribute("role", "alertdialog");
      w.setAttribute("aria-label", title);
      const bar = el("div", "win-title");
      bar.appendChild(el("span", "", title));
      const x = el("button", "win-x", "✕");
      x.type = "button";
      x.setAttribute("aria-label", "Close " + title);
      x.addEventListener("click", (e) => { e.stopPropagation(); onClose(); });
      bar.appendChild(x);
      w.appendChild(bar);
      // Taps on a window never fall through to the board.
      w.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.activity(); });
      return w;
    }

    place(w, opts) {
      const { W, H } = this.size(), z = this.zoom || 1; // windows are zoomed for Large and TV text
      this.wrap.appendChild(w);
      const ww = w.offsetWidth * z, wh = w.offsetHeight * z;
      let left, top;
      if (opts && opts.center) {
        left = (W - ww) / 2;
        top = (H - wh) / 2;
      } else {
        left = rand(0, Math.max(0, W - ww));
        top = rand(H * 0.05, Math.max(H * 0.05, H - wh - H * 0.05));
      }
      w.style.left = Math.round(left) / z + "px";
      w.style.top = Math.round(top) / z + "px";
    }

    popup(stormChild) {
      const storm = stormChild || (this.on.storm && Math.random() < 0.6);
      const p = storm
        ? { title: "Congratulations!!", icon: "cd", text: STORM[Math.floor(Math.random() * STORM.length)], buttons: ["Claim prize"] }
        : POPUPS[Math.floor(Math.random() * POPUPS.length)];
      const close = (byButton) => {
        if (!w.isConnected) return;
        w.remove();
        this.popups = this.popups.filter((q) => q !== w);
        S().click();
        this.game.popupClosed(w);
        // Storm pop-ups (not their children) breed when closed.
        if (storm && !stormChild && byButton !== "child") {
          const room = 5 - this.windowCount();
          for (let i = 0; i < Math.min(2, room); i++) this.popup(true);
        }
      };
      const w = this.makeWindow("popup" + (storm ? " storm" : "") + (stormChild ? " small" : ""), p.title, () => close());
      const body = el("div", "win-body");
      body.appendChild(iconImg(p.icon));
      body.appendChild(el("p", "", p.text));
      w.appendChild(body);
      const row = el("div", "win-buttons");
      for (const label of p.buttons) {
        const b = el("button", "btn98", label);
        b.type = "button";
        b.addEventListener("click", (e) => { e.stopPropagation(); close(); });
        row.appendChild(b);
      }
      w.appendChild(row);
      this.place(w);
      this.popups.push(w);
      S().popupOpen();
    }

    // The paperclip assistant: sits on the bottom-right of the board, comes back after you dismiss it.
    showClip() {
      const box = el("div", "dx clip");
      const bubble = el("div", "clip-bubble");
      bubble.appendChild(el("p", "", CLIP_LINES[Math.floor(Math.random() * CLIP_LINES.length)]));
      const b = el("button", "btn98", "Don't show me this again");
      b.type = "button";
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        S().click();
        box.remove();
        this.clip = null;
        this.timers.clip = rand(12, 20);
        this.game.popupClosed(box);
      });
      bubble.appendChild(b);
      box.appendChild(bubble);
      const cv = el("canvas", "clip-art");
      box.appendChild(cv);
      box.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.activity(); });
      this.wrap.appendChild(box);
      this.clip = { box, cv, t: 0, blink: 2 };
      this.drawClip(false);
      S().boing();
    }

    drawClip(blink) {
      const scale = Math.max(2, Math.floor(this.game.T / 12));
      const cv = this.clip.cv;
      const body = C.sprite(C.CLIP, scale);
      const face = C.sprite(blink ? C.FACE.blink : C.FACE.open, scale);
      cv.width = body.width + scale * 2;
      cv.height = body.height;
      const x = cv.getContext("2d");
      x.clearRect(0, 0, cv.width, cv.height);
      x.drawImage(body, scale, 0);
      x.drawImage(face, scale, 6 * scale);
    }

    animateClip(dt) {
      const c = this.clip;
      c.t += dt;
      c.blink -= dt;
      if (c.blink <= 0) {
        this.drawClip(true);
        c.blink = rand(1.5, 4);
        setTimeout(() => this.clip === c && this.drawClip(false), 130);
      }
      c.cv.style.transform = "translateY(" + Math.round(Math.sin(c.t * 3) * 3) + "px)";
    }

    // The toolbar: grows down from the top of the board and lowers the ceiling until uninstalled.
    installToolbar() {
      const bar = el("div", "dx toolbar");
      const logo = el("span", "tb-name", "🔍 Search Buddy Toolbar");
      const field = el("span", "tb-field", "Search the information superhighway…");
      const b = el("button", "btn98 tb-x", "✕ Uninstall");
      b.type = "button";
      let asked = false;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        S().click();
        if (!asked) {
          asked = true;
          b.textContent = "Really uninstall?";
          return;
        }
        bar.remove();
        this.toolbar = null;
        this.setCeiling(0);
        this.timers.toolbar = rand(18, 28);
        this.game.popupClosed(bar);
      });
      bar.append(logo, field, b);
      bar.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.activity(); });
      this.wrap.appendChild(bar);
      this.toolbar = { bar, age: 0 };
      this.setCeiling(1);
      S().install();
    }

    setCeiling(n) {
      this.game.ceiling = n;
      if (this.toolbar) this.toolbar.bar.style.height = "calc(var(--T) * " + n + " / var(--bar-zoom, 1))";
      this.toolbar && this.toolbar.bar.classList.toggle("tall", n > 1);
    }

    relayout() {
      if (this.toolbar) this.setCeiling(this.game.ceiling);
      if (this.clip) this.drawClip(false);
      this.saverCv.width = window.innerWidth;
      this.saverCv.height = window.innerHeight;
    }

    startSaver() {
      this.saverOn = true;
      this.saverCv.hidden = false;
      this.saverCv.width = window.innerWidth;
      this.saverCv.height = window.innerHeight;
      this.floppies = [];
      this.game.status("Screensaver. Tap to wake up.", 3);
    }

    // Tapping the screensaver only wakes the computer up; the tap does nothing else.
    stopSaver() {
      if (!this.saverOn) return;
      this.saverOn = false;
      this.saverCv.hidden = true;
      this.idle = 0;
      S().click();
    }

    drawSaver(dt) {
      const cv = this.saverCv, x = this.saverCtx;
      const W = cv.width, H = cv.height;
      x.fillStyle = "#000";
      x.fillRect(0, 0, W, H);
      if (this.floppies.length < 14 && Math.random() < dt * 6) {
        const s = 2 + Math.floor(Math.random() * 4);
        this.floppies.push({ x: rand(W * 0.2, W + 100), y: -60, s, v: 40 + s * 30, spin: Math.random() < 0.5 });
      }
      x.imageSmoothingEnabled = false;
      for (const f of this.floppies) {
        f.x -= f.v * dt;
        f.y += f.v * dt * 0.75;
        x.drawImage(C.sprite(C.ICONS.floppy, f.s, f.spin ? "#3DA5F4" : "#FFC845"), Math.round(f.x), Math.round(f.y));
      }
      this.floppies = this.floppies.filter((f) => f.y < H + 60 && f.x > -80);
    }

    glitch() {
      this.game.glitchUntil = this.game.time + 4;
      this.game.glitchSeed = Math.floor(Math.random() * 1000);
      this.wrap.classList.add("glitching");
      setTimeout(() => this.wrap.classList.remove("glitching"), 500);
      this.game.status("Low memory. Some tiles have lost their color.", 3);
      S().glitch();
    }

    // Dial-up drops: a big dialog in the middle of the board; clears score half until you reconnect.
    dropLine() {
      this.game.offline = true;
      const w = this.makeWindow("popup dial", "Dial-up networking", () => reconnect());
      const body = el("div", "win-body");
      body.appendChild(iconImg("cd"));
      const p = el("p", "", "Connection lost. You score half points until you reconnect.");
      body.appendChild(p);
      w.appendChild(body);
      const row = el("div", "win-buttons");
      const b = el("button", "btn98", "Reconnect");
      b.type = "button";
      row.appendChild(b);
      w.appendChild(row);
      let dialing = false;
      const reconnect = () => {
        if (dialing) return;
        dialing = true;
        S().modem();
        p.textContent = "Dialing… please don't pick up the phone.";
        b.disabled = true;
        b.textContent = "Connecting…";
        setTimeout(() => {
          if (!w.isConnected) return;
          w.remove();
          if (this.dial === w) this.dial = null;
          this.game.offline = false;
          this.timers.dialup = rand(18, 26);
          this.game.popupClosed(w);
        }, 1800);
      };
      b.addEventListener("click", (e) => { e.stopPropagation(); reconnect(); });
      this.dial = w;
      this.place(w, { center: true });
      S().ding();
      this.game.status("Connection lost: half points until you reconnect.", 3);
    }
  }

  C.Distractions = Distractions;
})();
