# Click-o-Mania '98: design (approved 4 Dec 2026)

*A totally legitimate puzzle game from 1998. Survive one office workday on a haunted desktop.*

## The pitch
You're at your desk in 1998 and the screen is full of coloured desktop icons. Tap groups of matching
icons to clear them before the pile reaches the top of the screen. The computer does not want you to
succeed: pop-ups, a paperclip assistant, a toolbar you never installed and a screensaver all get in the way.
Your shift runs 9:00 to 5:00. Clock out and you win; let the pile hit the top and the PC crashes.

## Core loop
- **Board:** 8 columns × 12 rows of tiles in a desktop window. 5 colours, each also with its own pixel
  icon so it works for colour-blind players: yellow folder, blue floppy, red envelope, purple CD, green
  houseplant (more icons later).
- **Clear:** tap (or click) any tile that touches **2 or more** of the same colour, so a group of **3+**.
  The whole connected group disappears (up/down/left/right, not diagonal). Tiles above fall down; empty
  columns slide together. No swapping or dragging: one tap does everything, so it's the same on a phone.
- **Pressure:** a new row of tiles pushes up from the bottom every few seconds (you can see it filling
  in underneath). If any column reaches the top, game over.
- **Speed-up:** early on rows come slowly, so you can look for big groups (big groups score much more).
  Each in-game hour the rows come faster and new distractions turn on, until 4 PM is chaos.
- **Tapping a lone tile or a pair:** an error "ding" and a short hourglass freeze (0.4 s). That stops
  mindless mashing without punishing a real miss too hard.

## Run length: one workday (lunch-break sized)
- The taskbar clock runs 9:00 AM → 5:00 PM. One in-game hour ≈ 40 seconds, so a full day is about
  **5½ minutes**. Most players will crash somewhere in the afternoon at first.
- **Run ends** when the pile reaches the top (fake crash screen: *"This desktop has performed an illegal
  operation and will be shut down."*) or when you reach 5:00 PM (*"You may now turn off your computer."*).
- Clocking out unlocks **Overtime**: keep going for a bonus score, the speed keeps rising until you crash.

## Distractions (what turns on each hour)
| Time | New thing | How you deal with it |
|---|---|---|
| 9 AM | Nothing. Slow rows, learn the game | |
| 10 AM | **Pop-up windows** ("You have 1 new message", "Your free trial of Free Trial has expired") cover part of the board | Tap OK or ✕ |
| 11 AM | **The paperclip assistant** slides in over a corner: *"It looks like you're trying to match tiles!"* | Tap "Don't show me this again" (it comes back anyway) |
| 12 PM | **Toolbar install**: a "Search Buddy Toolbar" bar grows down from the top, lowering the ceiling | Tap Uninstall (takes 2 taps: "Are you sure?") |
| 1 PM | **Screensaver**: stop tapping for 4 s and flying floppy disks fill the screen | Tap anywhere to wake (costs a moment) |
| 2 PM | **Low memory glitch**: some tiles lose their colour and show only grey for a few seconds | Their icons still show what they are |
| 3 PM | **Dial-up drops**: "Connection lost. Reconnect?" plus the modem screech | Tap Reconnect, wait the handshake out |
| 4 PM | **Pop-up storm**: closing one pop-up can spawn two smaller ones (*"Congratulations, you are the 1,000,000th visitor!"*) | Close them fast |

Distractions never cover the whole board, and at most 3 are open at once, so it's hectic, not unfair.

## Scoring
- Group of *n* tiles = **n × (n − 1) × 5** points (3 = 30, 5 = 100, 10 = 450). Patience pays.
- **Combo:** clears within 1.5 s of each other build a ×2, ×3, ×4 multiplier, so the late game rewards fast play.
- **Power tiles** (drop in after a group of 7+): *Recycle bin* clears its 3×3 area, *Disk cleanup* clears
  every tile of one colour. Tap them like any tile.
- Closing a pop-up: +10. Each hour survived: +250. Clocking out: +1,000.
- High score and best "clock-out time" saved in the browser (localStorage); no accounts or online leaderboard.

## Look and feel
- The game screen is a fake late-90s desktop, our own version, no real brands: a teal desktop, grey
  bevelled windows with flat slate title bars, a taskbar with a "Begin" button and the clock.
- Tiles are 16 px pixel-art icons drawn at 2× or 3×, studio accents: sunny, sky, coral, grape, glow.
- Menus outside the desktop use the studio look (Rubik, black outlines, hard shadows) and the arcade link
  in the corner.
- Sound: synthesized clicks, a "ding", start-up chime, modem screech, crash buzz, all Web Audio. M = mute.
- Works portrait on phones (board fills the width, taskbar at the bottom) and on desktop as a monitor
  in the middle of the page. Mouse, touch and keyboard (Space/P pause, M mute).

## Out of scope for the first version
Online leaderboards, levels/story, extra game modes, unlockable themes.
