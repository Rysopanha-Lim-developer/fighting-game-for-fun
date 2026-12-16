# Lantern Fist (Fun-Game): project rules

## This is an isolated FUN project
- A personal game for stress relief. It is **not** related to the user's work projects (e.g. the flash sale project), other projects, DSA or system-design lessons, or the learning hub.
- Never read, reference, copy from, or change any other project from here, and never use this game as an example in other projects or lessons.
- **Just build.** No Learn-by-Doing / `TODO(human)` tasks, no quizzes, no long pre-build interviews. Explain briefly after building.
- Ask only when a choice really changes the game (e.g. new mechanics, deploy target).

## What it is
1v1 16-bit (SNES-era) style fighting game in the browser, vs AI. Original characters and art (genre inspired by classic arcade fighters; never copy a real game's names, characters, art or music).

## Stack
- Vite + TypeScript + HTML `<canvas>` (2D API). **No UI framework, no backend, no game engine.**
- Native desktop app: Electron shell in `electron/` (`main.cjs` window + GPU flags + `app://` protocol serving `dist/`, `preload.cjs` exposes only `lanternNative.quit`). The game code stays browser code; nothing in `src/` may depend on Electron (check `lanternNative` exists before using it).
- LAN versus: `peerjs` (WebRTC; the free PeerJS cloud server only does the handshake). Only `src/peer.ts` imports it.
- Hosting (when deployed): Vercel, static site.
- Sound: synthesized with the Web Audio API (`src/audio.ts`), no audio files.
- Art: pixel art drawn in code (`src/render.ts`, `src/stage.ts`); may be swapped for sprite sheets later.
- Player data: `localStorage` key `lantern-fist.profile` (`src/profile.ts`).
- Targets: any modern browser on Windows 11 and Ubuntu LTS, plus the desktop app (Linux/Windows).
- Input: keyboard and mouse (`src/input.ts`). Mouse plays P1: walk toward cursor, high = jump, low = crouch, left/right click = LP/HP, scroll down/up = LK/HK, middle or double right-click = ult. Menus: hover + click, scroll, right-click = back.

## Commands (PowerShell)
- `npm install`: install dev dependencies
- `npm run dev`: dev server at http://localhost:5173
- `npm run host`: dev server also reachable on the Wi-Fi (for LAN play)
- `npm run build`: typecheck (`tsc`) + production build to `dist/`
- `npm run preview`: serve the built `dist/`
- `npm test`: headless gameplay self-check (`tests/sim.ts`); run it after gameplay changes
- `npm run app`: build + open the desktop app; `npm run app:dev`: desktop app on the Vite dev server (F12 devtools)
- `npm run app:install`: package to `release/linux-unpacked` + add it to the Ubuntu app grid. Ubuntu 24.04+ also needs `sudo sh electron/allow-sandbox.sh` once (AppArmor userns rule), or launching from the app grid crashes with a SUID sandbox error
- `npm run app:linux` / `npm run app:win`: AppImage + .deb / Windows installer into `release/`
- `LANTERN_GPU_REPORT=1 npm run app`: prints GPU status + frame timings, then quits. In game, F3 shows FPS / slowest frame

## Code map (`src/`)
- `main.ts`: canvas scaling (integer in device pixels) + fixed 60 Hz loop with vsync snapping + F3 stats
- `fighter.ts`: Fighter state machine, physics, shared move frame data
- `roster.ts`: the 8 fighters' stats, palettes and ultimates (ultimate kinds: uppercut, barrage, slam, dash, grab, teleport, beam, spin)
- `combat.ts`: hit rules (damage, chip damage, meter gain)
- `ai.ts`: CPU opponent; difficulty = reaction time + probabilities
- `match.ts`: rounds (best of 3), HUD, hitstop, ultimate freeze, tutorial mode
- `tutorial.ts`: step-by-step tutorial script
- `net.ts`: LAN netcode (protocol, validation, delay-based lockstep, desync check); `peer.ts`: PeerJS host/join; `online.ts`: LAN lobby screens
- Netcode rule: gameplay must stay deterministic (no `Math.random`/time in game logic; randomness only in visuals) or LAN matches desync. `npm test` checks this.
- `menu.ts`, `select.ts`: menus, controls guide, records, name entry, character/stage select
- `stage.ts`: Chinatown, Underground Ring, Hell Gate. Each = cached static `layer()` + per-frame animation; `makeStage()` derives the thumbnail. Visual only, no gameplay effect.
- `gfx.ts`: pixel helpers + 3x5 bitmap font (each label cached as an image); `input.ts`: keyboard + mouse, menu helpers, drawn pointer; `audio.ts`: sound

## Conventions
- Internal resolution 384x224, integer-scaled, `image-rendering: pixelated`.
- All game logic runs in fixed steps (1 step = 1/60 s); timings are in frames.
- Balance changes = edit data (`roster.ts`, `MOVES`, `combat.ts`), not logic.

## Roadmap (not built yet)
Deploy to Vercel (static site, GitHub repo already exists), character portraits on the select screen (sprite PNGs, in-match art stays code-drawn), rollback netcode, real sprite art.
