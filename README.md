# Tideglass Keeper

A flooded clockwork observatory maze game, built for the make.fun bounty
"Make the best maze game":
https://make.fun/bounty/best-maze-game-20261212-1200

You are the keeper of a drowned observatory, carrying a glowing tideglass
orb. Three depths of braided maze stand between you and the lit dome.
Each depth hides tide keys: collect them all to unlock the golden EXIT
beacon, then reach it before par time and par steps run away from you.

## What is in the maze

- Three growing depths (19x13, 23x15, 27x17), seeded, so `?seed=` runs
  are reproducible. Loops in the maze mean wrong turns cost time and
  steps, not pure dead-end frustration.
- A map that fills as you go: lit corridors stay bright, the minimap
  tracks explored cells, keys, bells and the exit star.
- Sluice gates that cycle open and shut on countdown pips, rerouting you.
- Tide pools that slow your stride, sentry crabs that pinch you back to
  your last rung checkpoint bell for +10 seconds, and star charts hidden
  in risky dead ends for bonus score.
- A compass pulse (Space, +3 seconds) that points at the nearest key or
  the exit, and chalk marks (C or right-click) for dead ends you have
  already tried.
- A timed, counted run: timer, step counter, keys, charts, score and
  par, ending in a rank from Damp Apprentice to Grand Keeper.

## Controls

- WASD or arrow keys: walk
- Click a lit cell: auto-walk there; any movement key takes over
- Space: compass pulse (+3s, 8s cooldown)
- C or right-click a cell: chalk mark
- P: pause, R: restart depth, M: sound on or off
- Enter or click: start, descend, run again

## Run it

The game is static files with no network requests, no libraries and
synthesized WebAudio sound. Open `game/index.html` in a desktop browser,
or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshot presets are deterministic: append `?seed=7&shot=cover` (also
`start`, `deep`, `win`) to stage the exact states in `screenshots/`.

`main.ts` is the make.fun entry point: it copies `game/` and
`screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`, default
`/output`) and writes `dossier.json` with the kit's `buildDossier`.

## Source layout

- `game/src/config.js`: depths, palette, layout, tuning
- `game/src/random.js`: seeded RNG
- `game/src/maze.js`: braided maze generation, BFS paths
- `game/src/world.js`: depth building, placement, sluice timing, reveal
- `game/src/input.js`: keyboard and mouse intents
- `game/src/audio.js`: synthesized sound effects and ambient pad
- `game/src/render.js`: maze, creatures, HUD, minimap, overlays
- `game/src/shots.js`: deterministic screenshot presets
- `game/src/main.js`: game loop, movement, scoring, state changes

License: MIT.
