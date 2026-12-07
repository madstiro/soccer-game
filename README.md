# Kampung Kickoff

A 5-a-side sunset soccer game that plays offline in a desktop browser from
static files — no build step, no network requests, no libraries.

**Sunset Strikers (red) vs Harbour Blues (blue), 2-minute match.** You control
the Striker nearest the ball (gold ring + arrow). Chase the ball, pass to
shape a move, sprint past defenders, and shoot before the clock runs out.

## Controls

- **WASD / Arrow keys** — move
- **SHIFT** — sprint (drains stamina; the green bar under your player)
- **SPACE** — pass to the best-placed teammate
- **Hold K or CLICK** — charge a shot, release to shoot (aim with the mouse)
- **R** — play again after full time

## What's in the game

- A full pitch with marked lines, penalty boxes, corner arcs and two goals
  with nets; a ball that lifts on shots and leaves a trail at speed
- Passing, pressing, charged shooting, stamina, tackles and goalkeeper dives
  that track where a shot will cross the line
- AI teammates who hold shape and support, opponents who press, mark, and
  track back harder when the ball nears their own goal
- A cheering crowd, confetti on goals, and synthesised sounds (kick, whistle,
  crowd cheer) made with the Web Audio API — no audio files
- Scoreboard with team names, score and a countdown clock; the match ends at
  full time with a result screen and a restart

## Play it

Serve `game/` with any static server and open `game/index.html`, for example:

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

Screenshots are staged from the real game with `?shot=start|play|goal|end`
(see `shots.json`); the same seed always gives the same frame.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — every tunable number
- `game/src/match.js` — clock, score, kick-offs, goals, restarts, full time
- `game/src/players.js` — players, AI, passing, shooting, tackling, stamina
- `game/src/ball.js` — ball physics and height
- `game/src/pitch.js` — pitch geometry and markings
- `game/src/crowd.js` — supporters and confetti
- `game/src/render.js` — all drawing, scoreboard, HUD and screens
- `game/src/audio.js` — synthesised sounds
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — the fixed-step game loop
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the kit's copy

## License

MIT — see `LICENSE`.
