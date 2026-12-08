[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/madstiro/soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/madstiro/soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Kampung Kickoff

A 5-a-side sunset soccer game in the village field: the **Sunset Strikers** (orange) take on the **Harbour Blues** (blue) in a 2-minute derby while the whole kampung watches from the stands.

Play it: open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No network, no build step — plain static files.

## How to play

- **Move** — WASD or arrow keys (you control the Striker nearest the ball, ringed in gold)
- **Pass** — SPACE, or click a teammate to pass straight to them
- **Through-ball** — SPACE + SHIFT: leads your best forward runner toward goal, faster than a normal pass
- **Switch player** — Q or TAB cycles the controlled Striker among the outfielders
- **Shoot** — X (aims at the goal; the keeper dives for it)
- **Sprint** — SHIFT (drains stamina, shown under your player)

Passing, pressing, shooting and stamina reward shaping a move rather than chasing the ball. Goals bring a GOAL banner, confetti and a roaring crowd; after 2 minutes the full-time screen shows the final score and match stats (shots, passes, saves). Press R for a rematch.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  - `seed.js` — seeded RNG and maths helpers
  - `squads.js` — the two teams, formations and kickoff spots
  - `sim.js` — the match engine (players, ball, tackles, shots, saves, goals)
  - `draw.js` — the canvas renderer (sunset sky, stands, pitch, HUD, screens)
  - `sound.js` — synthesised WebAudio sounds (kick, whistle, goal cheer)
  - `kickoff.js` — input, game loop and screenshot poses
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `screenshots/` — four renders of the game itself (live play, goal moment, title, full time)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Entry

Built for the [best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600) on make.fun. Run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`, then check it with the kit CLI.

## License

MIT — see [LICENSE](LICENSE).
