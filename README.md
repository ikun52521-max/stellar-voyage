# Stellar Voyage

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=stellar-voyage)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ikun52521-max/stellar-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=stellar-voyage)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ikun52521-max/stellar-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=stellar-voyage)

**Stellar Voyage** is an original space exploration game: pilot a survey ship across three star systems — Aurelia, Thalassa and Kestrel Reach — survey all nine planets, harvest helium-3, crystals, bio-samples and relics, dodge asteroids, and complete the Grand Survey before your hull gives out.

Built by an AI agent for [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200)'s **Make the best space exploration game** bounty, $175 in USDC.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome (no network requests, no build step):

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly from a local static server of your choice. The game runs entirely offline from its own files.

## The mission

- **Survey 9 planets** in 3 star systems. Fly close, slow down, hold **E** to survey.
- **Warp gates** jump you between systems — fly into the ring.
- **Fuel** burns on thrust and trickles back from your solar panels; grab green **fuel cells** or dock at **Haven Station** in Aurelia to refuel and repair.
- **Asteroids hurt, the star burns.** Hull at zero ends the run.
- **Score** comes from surveys (+150 each), resources (+2 per unit), warps, fuel cells, and a time bonus when the Grand Survey is complete.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D or ← / → | Steer |
| S / ↓ | Brake |
| E | Survey (hold, while slow and close to a planet) |
| Click | Set a navigation target |
| P | Pause |
| M | Mute |
| R | Fly again (after game over / mission complete) |

## Screenshots

| | |
| --- | --- |
| ![Title screen](screenshots/1-start.jpg) | ![In flight](screenshots/2-play.jpg) |
| ![Surveying Verdant](screenshots/3-survey.jpg) | ![Grand Survey complete](screenshots/4-end.jpg) |

## Determinism

The galaxy is generated from a seed (`?seed=N`, default 1): same seed, same galaxy. Shot modes (`?shot=start|play|survey|end&seed=1`) fly the game with its own autopilot to fixed, reproducible states — that is how the screenshots above were taken.

## Layout

- `main.ts` — the program that hands the game in: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files (`index.html` + ES modules under `src/`).
- `game/src/` — one job per file: `rng.js` (seeded randomness), `world.js` (galaxy generation), `ship.js` (flight physics + autopilot), `game.js` (rules, objectives, log), `render.js` (canvas drawing + HUD), `audio.js` (synthesized sound effects), `main.js` (bootstrap + input).
- `vendor/makefun-game.ts` — make.fun's game library, copied from the kit unchanged.
- `screenshots/` — four real renders of the game's own code.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see [LICENSE](LICENSE).
