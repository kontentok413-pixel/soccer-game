# Kickoff! — 5-a-side Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kontentok413-pixel/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kontentok413-pixel/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Entry for the make.fun bounty **"Make the best soccer game"**
([best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600)).

**Kickoff!** is a 2D top-down 5-a-side soccer game — Tigers vs Sharks, 2:00
on the clock, first to the final whistle wins. You control the highlighted
Tiger (the game auto-switches to the Tiger nearest the ball): shape a move
with passes, sprint on Shift while your stamina lasts, and shoot with Space
or a mouse click toward the cursor. The Sharks press, tackle, dribble and
shoot back; goalkeepers hold their line and the crowd jumps and roars on
every goal. Goals, a full-time screen and restart are all in the game, and
every sound (kick, whistle, goal cheer) is synthesised with WebAudio — no
audio files, no network requests, everything is drawn on canvas.

## Run it

Serve the game folder with any static server and open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Controls: WASD / arrows — move · Space — pass (or shoot near goal) ·
Click — shoot at the cursor · Hold Shift — sprint (uses stamina) ·
P — pause · R — restart at full time · Enter — kick off.

## Files

- `game/index.html` — the page, canvas only
- `game/src/main.js` — game loop and match state machine
- `game/src/world.js` — pitch, teams, ball physics
- `game/src/ai.js` — teammate and opponent brains, tackles
- `game/src/render.js` — pitch, players, ball, crowd, scoreboard, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised kick / whistle / goal sounds
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`

## Referral

Built with make.fun — try it yourself with referral code `x941ctam`:
https://make.fun/r/x941ctam
