# makefun-best-fishing-game-20261213-1200

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Ldz177/makefun-best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Ldz177/makefun-best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Lantern Deep

A night-fishing game on a lighthouse pier, played in cross-section: the
whole water column is visible, from dusk sardines glittering at the surface
to the coelacanth haunting the abyss. Cast with a charged throw, choose
bait and depth, watch the fish decide — then win the tension fight without
snapping your line or letting it go slack.

![Lantern Deep cover](screenshots/1-cover.jpg)

## How to play

- **Aim & cast** — mouse or `↑`/`↓` sets the rod angle; hold `SPACE` (or
  the mouse) to sweep the power gauge, release to throw. The dotted arc
  previews the cast, and wind bends it in bad weather.
- **Bait & depth** — keys `1`–`4` rig Harbour Worm, Pink Shrimp, Squid
  Strip or the glowing Lantern Lure; `Q`/`E` winch the bait between 2 m
  and 40 m, even while it fishes. Match both to the species: shrimp in
  midwater, squid in the deep, lantern light for the abyss.
- **The bite** — nibbles ripple the float as a fish circles and interest
  builds. When it plunges and ❗ shows, strike within a second; the first
  blink is a **PERFECT** strike worth bonus coins. A gentle jiggle
  (`SPACE` while waiting) tempts the curious.
- **The fight** — hold to reel, release to ease off, and keep the tension
  needle in the **green**: red snaps the line, slack drops the hook. Fish
  telegraph a **SURGE** by shaking — stop reeling until it passes, then
  gain line while it rests. Stamina, distance-to-net and clean-fight
  percentage all feed the score.
- **Twelve species, four depth bands** — sardine to Moon Koi to
  coelacanth, each with its own depth, bait taste, night habits, weight
  range and fight. The journal (`J`) records silhouettes as rumours until
  first landed.
- **A living night** — the clock runs dusk → night → dawn over about six
  minutes; darkness wakes the deep species, a near-full moon tempts the
  Moon Koi to the surface, and weather fronts (calm, breeze, rain,
  squall) change both cast drift and bite rates. The lighthouse beam
  sweeps the whole time.
- **Harbour economy** — landed fish pay coins; spend them in the shop
  (`B`) on rod, line, reel and pier-lamp upgrades and better baits, and
  chase three rotating harbour quests. Progress saves in `localStorage`.
- `H` help, `P` pause, `M` mute. Every sound — cast whoosh, splash,
  nibble plips, bite bell, reel clicks, line creak, catch chimes, wave
  wash — is synthesized WebAudio; there are no assets and no network.

## Architecture

Static files, no build step, no network, no assets — every pixel is canvas
paths and every sound is synthesized.

| File | Job |
| --- | --- |
| `game/index.html`, `game/style.css` | Page shell and frame |
| `game/src/main.js` | Boot, game loop, button wiring, event-to-sound mapping |
| `game/src/game-state.js` | The rules: cast/wait/bite/fight loop, quests, shop, save |
| `game/src/ocean.js` | Fish population and behaviour, clock, weather, particles |
| `game/src/species.js` | Field guide data: 12 species, baits, upgrades, quests |
| `game/src/renderer.js` | The cross-section scene: sky, sea, pier, angler, line |
| `game/src/fish-art.js` | One parametric painter for all twelve species |
| `game/src/panels.js` | HUD, tension gauge, title, shop, journal, help, catch card |
| `game/src/input-controls.js` | Keyboard/mouse, one-button primary action |
| `game/src/audio-synth.js` | Synthesized splashes, bells, creaks and wave wash |
| `game/src/shot-staging.js` | Deterministic `?shot=` scenes posed from real state |
| `game/src/seeded-random.js` | Deterministic per-seed randomness |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes the dossier |

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Screenshot scenes (real game state, staged deterministically):
`?shot=cover&seed=11`, `?shot=fight&seed=11`, `?shot=caught&seed=11`,
`?shot=journal&seed=11`.

Hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=Ldz177&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
