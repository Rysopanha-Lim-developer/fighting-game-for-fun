# Lantern Fist 🏮👊

A 1v1, 16-bit (SNES-era) style fighting game that runs in the browser. Eight original fighters battle across three stages, best of 3 rounds, against a CPU on easy, normal or hard.

> Personal fun project, isolated from all other work and study projects.

---

## How to play

Needs **Node.js 20+** ([nodejs.org](https://nodejs.org), the LTS installer) and any modern browser, on Windows 11 or Ubuntu LTS.

**1. Get the code:** with Git, or use GitHub's green **Code → Download ZIP** button and unzip it.

```bash
git clone https://github.com/Rysopanha-Lim-developer/fighting-game-for-fun.git
cd fighting-game-for-fun
```

**2. Install and play** (in that folder):

```powershell
npm install     # first time only: installs Vite + TypeScript
npm run dev     # then open http://localhost:5173
```

On Ubuntu the same commands work in a normal terminal (install Node with `nvm` or the NodeSource package).

**LAN play without deploying:** on the host PC run `npm run host` (Vite listens on your Wi-Fi and prints a `Network:` address such as `http://192.168.1.20:5173`). The friend opens that address in their browser. Both devices need internet for the first handshake (free PeerJS server); after that, game data goes directly between the two devices. On Windows, allow Node through the firewall if asked.

Other commands: `npm run build` (production build to `dist/`), `npm run preview` (serve that build), `npm test` (headless gameplay self-check).

### Desktop app (native window, smoother)

The same game in its own full-screen window (Electron, GPU-accelerated). It plays more smoothly than a browser tab, especially Firefox on Ubuntu/Wayland.

```bash
npm run app            # build and play
npm run app:install    # Ubuntu: package it and add "Lantern Fist" to the app grid
sudo sh electron/allow-sandbox.sh   # Ubuntu 24.04+, once: lets the icon start it (AppArmor rule)
npm run app:win        # Windows installer in release/ (run on Windows)
```

F11 or Alt+Enter toggles full screen (remembered). Menu → QUIT closes it. F3 shows FPS and frame times. The desktop app keeps its own profile, separate from the browser's.

### Controls

| Key | Action |
|---|---|
| A / D | Walk back / forward |
| W | Jump (hold A/D to jump at an angle) |
| S | Crouch (light punches miss you) |
| Hold back | Block (chip damage only, no meter for the attacker) |
| U / I | Light punch / heavy punch |
| J / K | Light kick / heavy kick |
| L | Ultimate (when the meter is full) |
| Esc | Pause |

Menus: W/S or arrows to move, A/D to change, Enter to select, Esc to go back.

### Mouse / touchpad (plays P1; mix freely with the keyboard)

| Mouse | Action |
|---|---|
| Move the cursor | Your fighter walks toward it (cursor behind you = walk back / block) |
| Cursor high above your head | Jump |
| Cursor below the floor line | Crouch |
| Left click / right click | Light punch / heavy punch |
| Scroll down / scroll up | Light kick / heavy kick (one kick per swipe; side buttons work too) |
| Middle click, double right-click, or both buttons | Ultimate |
| Click the round clock | Pause |

Menus: hover and click, scroll to move, right-click to go back. Pressing a move key stops mouse steering until you move the mouse again.

**Versus mode (2 players, one keyboard):** both players share the keyboard, so P1 shifts left.

| | Move / jump / crouch | Punch (light / heavy) | Kick (light / heavy) | Ultimate |
|---|---|---|---|---|
| **P1** | WASD | R / T | F / G | H |
| **P2** | Arrow keys | O / P (or Numpad 4 / 5) | L / ; (or Numpad 1 / 2) | ' (or Numpad 6) |

Cheap keyboards can drop keys when many are held at once ("ghosting"). That's a hardware limit.

---

## Fighters

| Fighter | Style | Stats | Ultimate |
|---|---|---|---|
| **Long Wei, "Iron Dragon"** (M) | Kung fu all-rounder | balanced, 1000 HP | **Dragon Ascends**: rising flame uppercut, 3 hits |
| **Mei Lin, "Jade Viper"** (F) | Lightning-fast kicks | fastest attacks, low damage, 900 HP | **Thousand Fangs**: 6-hit kick flurry |
| **Kane Vasko, "The Breaker"** (M) | Heavy brawler | slow, 1.3x damage, 1200 HP | **Earthsplitter**: wide ground shockwave |
| **Nyx Sato, "Crimson"** (F) | Long-reach striker | 1.35x reach, 850 HP | **Crimson Eclipse**: lightning dash slash |
| **Rook Hale, "The Bouncer"** (M) | Ring giant | 1.35x power, 1300 HP, slowest | **Last Call**: unblockable grab and body slam (whiff it and you are wide open) |
| **Sable Quinn, "Neon Wraith"** (F) | Fastest striker | 2.0 walk speed, 820 HP | **Vanishing Strike**: vanishes and reappears behind the opponent, from any range |
| **Hu Shen, "Old Tiger"** (M) | Old master | balanced, 950 HP | **Tiger Roar**: palm beam that crosses most of the screen |
| **Ryn Vex, "Hellcat"** (F) | Fire dancer | quick, 880 HP | **Inferno Spiral**: spinning flame whirlwind that hits on both sides |

**Ultimate meter:** only **landed** hits charge it (light +8, heavy +14). Blocked or missed hits give nothing, and an ultimate never refunds meter. When it's full, press L. The screen freezes, the move's name appears, and the attack fires.

## Features

- **Best of 3:** 99-second rounds; a timeout goes to whoever has more HP.
- **Difficulty:** easy, normal and hard change the CPU's reaction time (16, 8 or 4 frames), block chance, aggression, whiff punishing and damage (0.7x, 0.9x or 1x).
- **LAN versus (2 devices):** Versus → Host LAN Game shows a 4-letter room code; the friend picks Join LAN Game and types it. Both pick fighters at the same time (host = P1 on the left). Each player uses the normal keys on their own device. Wins and losses go to a separate **LAN record** (Records screen). Esc twice leaves a match.
- **Versus mode (same keyboard):** local 2-player on one keyboard. P1 picks, then P2 picks; mirror matches get alternate colours. Versus results don't affect your CPU record.
- **Training mode:** pick a fighter and practice on an idle dummy. HP refills, the ultimate is always ready, and nothing is recorded.
- **Tutorial:** forced on first launch, replayable from the menu. 11 steps: walk, jump, crouch, all 4 attacks, blocking, charging and using the ultimate.
- **Controls guide:** in the menu.
- **Stages (all playable):**
  - **Chinatown Nights:** paifang gate, swaying lanterns, moonlit skyline.
  - **Underground Ring:** basement fight club; cheering crowd behind a chain-link fence, flickering lamps.
  - **Hell Gate:** horned stone portal swirling over a lava river, glowing floor cracks, rising embers.
  - Stages are visual only; they don't change gameplay. In LAN versus the host picks the stage (W/S).
- **Player profile in localStorage** (key `lantern-fist.profile`):
  - username and a unique id
  - wins and losses: total, per fighter, per difficulty
  - the last 20 matches
  - rename from the Records screen (R)
- **Sound:** chiptune effects synthesized with the Web Audio API; no audio files.
- **Game feel:**
  - hitstop (a short freeze on impact) and screen shake
  - hit sparks and per-ultimate particle effects
  - a trailing red damage bar
  - an 8-frame input buffer
  - pause menu
  - rematch from the results screen

---

## Tech decisions

| Decision | Why |
|---|---|
| **Vite + TypeScript + HTML `<canvas>`, no UI framework** | Framework speed (React, Solid, Svelte) affects DOM updates. A game draws pixels to a canvas 60 times a second, so a framework adds weight without speed. Vite is only the dev server and bundler. Production JS is about 16 KB gzipped. |
| **No backend** | A fighting game needs a decision every 16 ms; a server round trip is 30–150 ms. All logic (including the AI) runs in the browser. A backend only makes sense later for online play. |
| **localStorage for player data** | As requested. Data is per browser and per device; it doesn't sync between laptops. |
| **Fixed 60 Hz timestep** | Game logic always advances exactly 1/60 s per step, so 60 Hz and 144 Hz screens play identically. All frame data is in frames. |
| **Pixel art drawn in code** | No art assets needed to start. Fighters are joint skeletons drawn with outlined pixel limbs; real sprite sheets can replace `render.ts` later. |
| **384×224 internal resolution, integer scaling** | SNES-like resolution; `image-rendering: pixelated` keeps pixels square and crisp at any window size. |

## Project structure

```
src/
  main.ts       canvas scaling, fixed-timestep loop, first-launch flow
  game.ts       global state + scene switching
  fighter.ts    Fighter state machine (idle/walk/jump/attack/hitstun/...), physics, frame data
  roster.ts     the 8 fighters: stats, palettes, ultimates
  combat.ts     hit rules: damage, chip damage, meter gain
  ai.ts         CPU opponent and difficulty tuning
  match.ts      rounds, timer, HUD, hitstop, ultimate freeze, tutorial mode, records
  tutorial.ts   tutorial steps
  net.ts        LAN netcode: message protocol + validation, delay-based lockstep match, desync check
  peer.ts       PeerJS transport (host with room code / join)
  online.ts     Versus submenu, host/join screens, online fighter pick
  menu.ts       main menu, controls guide, records, name entry
  select.ts     character select, stage select
  stage.ts      the 3 stages: cached static layers + animated layers
  render.ts     procedural pixel-art fighters and poses
  gfx.ts        pixel drawing helpers + 3x5 bitmap font
  input.ts      keyboard state
  audio.ts      Web Audio sound effects
  profile.ts    localStorage profile and fight records
tests/sim.ts    headless self-check (npm test)
```

## Roadmap

1. **Deploy** as a static site (e.g. Vercel) so friends can play vs CPU from a link.
2. **Rollback netcode** for internet play, plus our own relay server if peer-to-peer connections fail too often.
3. Character portraits (PNG) on the select screens; in-match fighters stay code-drawn.
4. Real sprite-sheet art and music.
5. Crouching attacks, throws, and a special move per fighter.

## Known limitations

- Blocking works against every attack, crouching or standing (no high/low mixups yet).
- Records live in one browser only. Clearing site data deletes them.

---

## Original request (first prompt)

> Goal: Build a 1 v 1 16 pixels style fighting game  using street fighter as reference.
> Requirement for base game:
> 1. 4 characters 2 men 2 women
> 2. all characters can use hands, legs for combat. While each of them has one ultimate to use. To charge the ultimate they have to successfully hit there opponent.
> 3. The theme make is like china town theme for v1 and add 2 more as options in the menu but not selectable yet. The other 2 theme are underground fighting ring and hell theme.
> 4. Add 3 difficulity of easy, normal, hard.
> 5. You choose the characters name and make sure it sound cool.
> 6. Add tutorial phase for fist time play and add the option to return to tutorial in the menu.
> 7. Add controling guild so player can know how to play
> 8. The game will be best of 3 so 2 win first take the match.
> 9. Build it using the fastest frontend web framework. I don't know what the fastest framework is so show me first.
> 10. if there are to many logic for the game you can add a backend as the brain of the game. You choose the language and framework, but explain to me why you choose it.
> 11. I want the game to be playable on window 11, and also ubuntu latest LTS because I use linux on my other laptop.
> 12. For now make the local web based game first, then we can add repo and deploy it my friend want to play it to.
> 13. For players data like username, id, and there fighting record store it in local storage.
>
> Make the full game then make a summary of your build too. Again this game is for fun and not related to neither my current main project, other projects, nor my lesson. I just want to play some game. So do not make changes or use it as any reference to my projects or lesson. This is one isolated gaming project.

### How each requirement was met

| # | Requirement | Where |
|---|---|---|
| 1 | 4 fighters, 2 men 2 women (now 8: 4 men, 4 women) | `roster.ts`: Long Wei, Kane Vasko, Rook Hale, Hu Shen (M); Mei Lin, Nyx Sato, Sable Quinn, Ryn Vex (F) |
| 2 | Punches, kicks, one ultimate each, charged by landing hits | `fighter.ts`, `combat.ts`, `roster.ts` |
| 3 | Chinatown first; Underground Ring and Hell were locked in v1, now all three are playable | `stage.ts`, `select.ts` |
| 4 | Easy, normal, hard | `ai.ts` |
| 5 | Cool names | Long Wei "Iron Dragon", Mei Lin "Jade Viper", Kane Vasko "The Breaker", Nyx Sato "Crimson" |
| 6 | First-time tutorial + menu option | `tutorial.ts`, `main.ts`, Menu: TUTORIAL |
| 7 | Controls guide | Menu: CONTROLS, plus the tutorial |
| 8 | Best of 3 | `match.ts` |
| 9 | Fastest framework | Vanilla TS + canvas with Vite (see Tech decisions) |
| 10 | Backend if needed | Not needed: all logic runs in the browser (see Tech decisions) |
| 11 | Windows 11 + Ubuntu | Runs in any modern browser on both |
| 12 | Local first, repo/deploy later | `npm run dev` now; static build ready for deploy |
| 13 | Username, id, record in localStorage | `profile.ts`, Menu: RECORDS |
