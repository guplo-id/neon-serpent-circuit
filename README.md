# neon-serpent-circuit

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/guplo-id/neon-serpent-circuit/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/guplo-id/neon-serpent-circuit/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Neon Serpent Circuit — pilot the light-serpent, run the circuit deep.** A complete arcade game that plays offline in a desktop browser from static files: eat energy orbs to grow and score, chain them inside four seconds to raise the combo to ×5, grab a hexagon shield that eats one crash, ride the amber speed zones for overdrive ×2 scoring, and clear each wave's orb quota before the arena walls close in and the circuit speeds up — gently, +5% a wave, never a jump. Three lives, exact grid collision, queued turns that can never reverse you into your own neck, a local top-5 leaderboard, synthesized sound effects, and a breather banner between waves.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or open `game/index.html` directly — the game is plain static files with no network requests. Hand the entry in with `node main.ts` (writes `game/`, `screenshots/` and `dossier.json` to the output directory).

**Controls:** Arrows / WASD — steer (turns queue, up to 2 deep) · Enter / Space or click START — start · R — play again · P / Esc — pause · M — mute. Menus are fully mouse-clickable; gameplay needs no mouse.

## Layout

- `game/` — the playable game: `index.html` plus ES modules under `game/src/` (`config` tuning, `random` seeded RNG, `world` pure game logic, `render` canvas drawing, `input`, `audio` WebAudio synth, `shots` deterministic screenshot scenes, `main` flow).
- `screenshots/` — four real renders of the game at 1280×720: mid-gameplay cover, title menu, wave 3, game over.
- `main.ts` — the hand-in program (Node 22, standard library only) · `serve.ts` — local static server · `shots.json` — the screenshot scenes · `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rpe8rzs9&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
