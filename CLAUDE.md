# Click-o-Mania '98

Studio-wide rules (stack, look, palette, tone, git) are in `../CLAUDE.md`. This file adds game-specific detail.
Repo `memoryleakgames/click-o-mania-98`, served by GitHub Pages at https://memoryleakgames.com/click-o-mania-98/.
`DESIGN.md` holds the design the owner approved on 4 Dec 2026; change it when the rules change.

## Layout
Classic scripts sharing `window.Clicko`; load order audio, sprites, board, distractions, game, input, menus, main.
- `js/audio.js` – synthesized sound effects (`Clicko.sound`).
- `js/sprites.js` – pixel-art grids (tile icons, paperclip, faces), `COLORS`, `sprite()` cache (whole-number scales only).
- `js/board.js` – 8×12 grid stored bottom-up per column, flood-fill groups, gravity, columns slide left, rising rows,
  power tiles, visual easing (`vx`, `vy`).
- `js/distractions.js` – DOM pop-ups, paperclip, toolbar (sets `game.ceiling`), screensaver canvas, glitch,
  dial-up (sets `game.offline`). `UNLOCKS` says which hour turns each on.
- `js/game.js` – rules, timing, scoring, rendering. Tuning constants at the top (`HOUR`, `ROW_TIME`, `ROW_SPEEDUP` …).
- `js/main.js` – screens, HUD, layout (tile size `T` = biggest whole px that fits; sets CSS `--T`), input, loop.
  `Clicko.debug.skip(hours)` in the console jumps ahead for testing.
- `js/input.js` (copy of `site/brand/input.js`) and `js/menus.js` (shared How to play and Settings dialogs): the same
  files in every game, so never edit them here alone.
- `js/share.js` (copy of `site/brand/share.js`): the end-of-run "Share score" button. Same file in every game that has it.
- `tools/icon.html` → `icons/`, `social/card.html` → `images/social-card.png` (render with headless Edge; see
  each file's header). Edge may write the PNG a few seconds after it returns; pass a fresh
  `--user-data-dir` if nothing appears. `social/card.html?shot` at 1200x675 = the home page picture.

## Notes
- Phones play portrait; the arcade bar (`data-mode` bar) sits above the desktop.
- Distraction windows stop pointer events so taps never fall through to the board.
- Saved data: `localStorage` key `clicko98.best`, plus the studio-wide `ml.settings`. The old `clicko98.muted` is read
  once and carried over.
- Controller: the D-pad or stick moves the tile cursor, the bottom button clears, the right button (or X on a keyboard)
  closes the newest window. Any press wakes the screensaver or leaves the crash screen, and does nothing else.
