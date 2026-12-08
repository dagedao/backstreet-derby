[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dagedao/backstreet-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dagedao/backstreet-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Backstreet Derby

Five-a-side street soccer under the lanterns — an original 2D canvas game
built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
Ember Rovers take on Harbour Blues on a walled street court, two 60-second
halves, most goals takes the street.

<sub>Entered on [make.fun](https://make.fun/?ref=hbm07qwe&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

## Play it

Open `game/index.html` in desktop Chrome (or serve `game/` from any static
server). No build step, no network requests — everything the game loads is a
file under `game/`.

- **Move** — WASD or arrow keys
- **Sprint** — Shift (drains stamina; tired legs are slower and shoot softer)
- **Pass** — Space, or click a teammate / a spot on the court
- **Shoot** — hold K (or X) to charge, release to strike; a charged shot rises
- **Pause** — P · **Mute** — M · **Play again** — R at full time

## What is in the game

- A marked pitch with penalty boxes, centre circle and corner arcs, two goals
  with nets and posts, two five-player teams in readable kits, a ball that
  reads at speed, and a scoreboard with the clock and the half.
- Depth: passing to a teammate's run, pressing that pokes the ball loose,
  charged shots that climb, a goalkeeper who dives and parries, and stamina
  that rewards shaping a move instead of chasing the ball.
- Feel: a pass that travels to feet, a shot that rises off the grass with its
  shadow left behind, and a crowd that jumps, roars and throws confetti when
  a goal goes in.
- Sound is synthesized live with the Web Audio API — whistle, boot, bounce
  and crowd — so the game ships no audio files.
- A match that ends: two halves, half time, then full time with the result
  and the goal feed.

## Layout

```
main.ts                  the hand-in program: copies game/ + screenshots/ to
                         /output and writes /output/dossier.json
game/index.html          the page; loads src/main.js as a module
game/src/config.js       pitch, teams, tuning constants
game/src/input.js        keyboard and mouse input
game/src/audio.js        synthesized whistle, kick, bounce, cheer
game/src/stamina.js      the energy model: sprint, pass and shot costs
game/src/players.js      the two teams, formation spots, kickoff resets
game/src/physics.js      ball movement, walls, posts, traps, tackles, saves
game/src/team-ai.js      pressing, support runs, shooting, goalkeeping
game/src/crowd.js        spectators, excitement, confetti, screen shake
game/src/match.js        the match: clock, goals, halves, pass and shoot
game/src/render.js       pitch, players, ball, scoreboard and screens
game/src/main.js         boot, game loop, play-test handle
screenshots/            four real renders of the game running in Chrome
vendor/makefun-game.ts   the kit's dossier library, unchanged
```

## Verify the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
(≤ 1.5 MiB). Run it twice: both runs must write the same bytes.

## License

MIT — see [LICENSE](LICENSE).
