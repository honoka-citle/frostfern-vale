# Frostfern Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/honoka-citle/frostfern-vale/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/honoka-citle/frostfern-vale/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Frostfern Vale** is a complete, original survival game that plays offline
in a desktop browser from its own static files. You are Wren, a shore-keeper
stranded in a fern-choked valley of ponds, pine stands and boulder fields.

Gather by day, build before dusk, and hold the night off:

- **Needs** — health and hunger readouts tick down; starvation and the night
  cold wound you, berry stew and campfire warmth mend you.
- **Gathering** — chop pines for wood, chip boulders for stone, pick berry
  thickets and cut reed beds for fiber (E). Nodes regrow over time.
- **Drift** — every dawn, and often after rain, the ponds wash crates,
  barrels and corked bottles onto their shores. Open them with E: the
  contents are rolled fresh each time — timber and stone in a crate,
  berries and fiber in a barrel, and once in a while a whole sealed stew.
- **Building** — spend what you gathered on a campfire (1), a lean-to shelter
  (2), palisade fences (3) and standing torches (4), and cook berry stew at a
  fire (5). Eat with Q.
- **Day and night** — a full day/night cycle with dusk and dawn, drifting rain
  showers, and a clock that tells you how long the light will last.
- **The threat** — Gloomfangs (and, from Day 2, hulking Brutes) hunt after
  dark. They shy away from fire and torchlight, chew through fences, and flee
  at dawn. Swing your axe with Space or a click.

Survive as many days as you can. Your score grows with every day survived,
resource gathered, structure built and Gloomfang felled.

This repository is an entry to the [make.fun](https://make.fun) bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

## Play it

    node serve.ts
    # then open http://localhost:8080 in a desktop browser

No build step, no dependencies and no network: `game/index.html` and the
ES modules under `game/src/` are the whole game. Node 22 or later runs the
helper server and the hand-in program.

## Controls

- WASD / arrow keys — move
- E — gather from the nearest tree, rock, berry bush or reed bed
- Space / mouse click — swing the axe
- 1–5 — campfire, shelter, fence, torch, cook stew
- Q — eat a stew, or berries if you have no stew
- P — pause

## Hand in

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output folder and writes `dossier.json` with the vendored
`vendor/makefun-game.ts` library, exactly as the bounty kit prescribes.
The screenshots in `screenshots/` are real renders of this game's own code,
staged deterministically through its `?shot=` scenes (`shots.json`).

## Layout

- `game/index.html` — the page a browser opens
- `game/src/config.js` — tuning, items and build recipes
- `game/src/world.js` — the seeded valley: nodes, ponds, decorations
- `game/src/game.js` — the simulation: needs, gathering, building, beasts
- `game/src/render.js` — canvas drawing of the world, creatures and HUD
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`,
  `game/src/shots.js`, `game/src/main.js` — controls, synthesised sound,
  seeded randomness, screenshot scenes, and the boot/loop

## License

MIT — see [LICENSE](LICENSE).
