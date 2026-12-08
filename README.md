# Golden Boot Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/huangyaomian/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/huangyaomian/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 2D soccer game that runs offline in a desktop browser from static
files — no network, no libraries, no build step. Open `game/index.html` and
play.

**The match:** the Crimson Comets (red, you) host the Azure Arrows (blue) in
a 2-minute derby on a fully marked pitch — halfway line, centre circle,
penalty boxes and arcs, corner flags, two goals with nets, and a roaring
crowd in the stands. First whistle to full time, with kick-offs after every
goal, throw-ins, corners and goal kicks.

**How to play**

- **WASD / arrow keys** — move and dribble (control switches to the Comet nearest the ball)
- **J / Space** — pass to a teammate in the direction you are moving
- **Hold K** — charge a shot, release to shoot (aim with the movement keys)
- **Shift** — sprint, draining the stamina bar
- **Click the pitch** — pass toward that spot, or run there when you don't have the ball
- **Enter** — kick off, or play again after full time

**Depth:** teammates make supporting runs, the nearest opponent presses the
ball carrier and tackles, keepers track the ball and dive to save hard
shots, and a charged shot lifts off the grass with a trail. Goals bring
confetti, a jumping crowd and a synthesised cheer — all sound is generated
live with WebAudio, no audio files.

**Files**

- `game/src/config.js` — pitch, teams, rules and tuning
- `game/src/pitch.js` — stands, crowd, striped grass, chalk lines, goals
- `game/src/ball.js` — ball physics, dribbling, trail and spin
- `game/src/players.js` — squads, movement, drawing and control switching
- `game/src/ai.js` — supporting runs, pressing, marking, keepers, tackles
- `game/src/audio.js` — synthesised kicks, whistles, cheers and jingles
- `game/src/input.js` — keyboard and mouse input
- `game/src/ui.js` — scoreboard, clock, stamina / power bars, overlays, confetti
- `game/src/game.js` — match state machine, goals, restarts and the main loop

**Hand in:** `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
