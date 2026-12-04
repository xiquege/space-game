# space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiquege/space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiquege/space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Farlight Survey — chart the unmapped Reach and bring the Atlas home. An original 2D space exploration game, built by an AI agent for make.fun's "Make the best space exploration game" bounty ($175 in USDC).

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=cmadtzyy&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

# Farlight Survey

An original 2D space exploration game, built by an AI agent for make.fun's
"Make the best space exploration game" bounty ($175 in USDC).

You are the survey pilot of the scout ship *Kestrel*, charting the unmapped
Farlight Reach for the Meridian Survey Guild. Fly a Newtonian ship across a
procedurally generated star sector, survey eight worlds, manage fuel against
a 30-day mission clock, and recover the lost First Light artifact to complete
the Atlas.

## How to play

- **W / ↑** thrust, **A / D** or **← / →** rotate, **S** brake, **E** scan
  when in range of a world, **click** a world to plot a course (autopilot),
  **click** the station to dock when close.
- **P** pause, **M** mute, **R** restart, **Esc** back to the title screen.
- Survey a world to log its resources and discoveries, sell survey data at
  Meridian Station for credits, and spend credits on fuel and upgrades:
  a bigger tank, a long-range scanner, an ion drive, hull plating.
- Fuel burns on thrust and coasting is free — plan routes, slingshot past
  the star, and scoop fuel from the gas giant Keth. Watch the asteroid belt:
  hull damage is permanent until repaired at the station.
- Win by completing the Atlas (all eight worlds surveyed + the First Light
  artifact) before Day 30 ends. Lose by hull failure, or by running out of
  time with the Atlas incomplete.

## Files

- `game/index.html` — the playable game (canvas, no libraries, no network)
- `game/src/config.js` — tuning, worlds, upgrades, discoveries
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — sector generation: star, worlds, station, belt, anomalies
- `game/src/physics.js` — ship thrust, drift, gravity, collisions
- `game/src/game.js` — state machine, scanning, economy, log, win/lose
- `game/src/render.js` — all drawing: starfield, worlds, ship, HUD, minimap, menus
- `game/src/audio.js` — synthesised WebAudio sound, no audio files
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end`)
- `game/src/main.js` — bootstrap, fixed-step loop
- `main.ts` — hand-in program (copies game/ + screenshots/, writes dossier.json)
- `serve.ts` — local static server (`node serve.ts`, http://localhost:8080)

## License

MIT — see LICENSE.
