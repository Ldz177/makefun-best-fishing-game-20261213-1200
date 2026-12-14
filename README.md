# makefun-best-fishing-game-20261213-1200

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Ldz177/makefun-best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Ldz177/makefun-best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Lantern Deep: 144 Night Expeditions, 48 Species, 12 Piers, 8 Baits, Tides & Daily Seeds

A night-fishing game on a lighthouse pier, played in cross-section: the
whole water column is visible, from dusk sardines glittering at the surface
to the Aurora Leviathan haunting the abyss. Pick one of **144 night
expeditions** — **12 piers × 12 nights** of weather, tide and moon — then
cast with a charged throw, choose from **8 baits**, strike on the bite,
and win the tension fight without snapping your line or letting it go
slack. **48 species**, **24 achievements**, a **daily-seed challenge**,
gear in **4 tracks × 6 tiers**, and a journal that fills as you land them.

![Lantern Deep cover](screenshots/1-cover.jpg)

## The numbers (all real, all playable)

- **144 expeditions** = 12 piers (Lighthouse Pier to Abyss Drop, each with
  its own home depth and species pool of 21–36) × 12 nights (4 weathers ×
  3 tides, each under its own moon phase). Every expedition has a target
  species, a quota of 2–4 fish including the target, a cast limit, a pay
  multiplier and a completion bonus. Embarking genuinely restocks the
  water from the pier's pool (target guaranteed present), pins the
  weather, tide and moon, and completion is checkmarked and saved.
- **48 species** across 4 depth bands (12 hand-written classics + 36
  generated from a compact table): each with depth, spread, weight range,
  rarity (12 common / 13 uncommon / 14 rare / 6 epic / 3 legendary),
  fight strength, coin value, preferred baits, night habit, journal hint
  and a parametric-painter body (11 patterns: tiger, bands, spots, glow,
  eel, ribbon, koi, angler, jelly, lobed, plain).
- **8 baits** (keys `1`–`8`): Harbour Worm, Pink Shrimp, Squid Strip,
  Lantern Lure, Crab Chunk, Mussel Meat, Plankton Paste, Starlight Roe —
  glow baits pull deep fish from farther away.
- **3 tides**: flood lifts the whole fish layer 3 m and fish bite boldly
  (×1.16), slack holds depth (×1.05), ebb sinks fish 3 m (×0.94).
- **4 weathers** (calm, sea breeze, soft rain, squall) bend casts and
  change bite rates; moon phase wakes the legends.
- **24 achievements** with real checks and coin purses (`T` panel).
- **Daily seed**: the date hashes to one expedition, same for everyone,
  paying ×1.5 bonus on completion. Every night starts on it.
- **Gear**: rod / line / reel / pier lamp, **6 tiers each** in the shop.
- **Combo & PERFECT strikes**: consecutive landings build a combo score
  bonus; striking on the first blink is a PERFECT strike (+25% coins).

## How to play

- **Expeditions (`X`)** — the board shows all 12 piers and the selected
  pier's 12 nights as cards (weather, tide, moon, pool size, target,
  quota, casts, multiplier, bonus, DONE/ACTIVE marks). Arrow keys move,
  `ENTER` embarks, or click. The daily-seed button embarks today's seed.
- **Aim & cast** — mouse or `↑`/`↓` sets the rod angle; hold `SPACE` (or
  the mouse) to sweep the power gauge, release to throw. The dotted arc
  previews the cast, and wind bends it in bad weather.
- **Bait & depth** — keys `1`–`8` rig a bait; `Q`/`E` winch the bait
  between 2 m and 40 m, even while it fishes. Match both to the species
  and the tide: shrimp in midwater, squid and mussel in the deep, glowing
  baits for the abyss.
- **The bite** — nibbles ripple the float as a fish circles and interest
  builds. When it plunges and ❗ shows, strike within a second; the first
  blink is a **PERFECT** strike. A gentle jiggle (`SPACE` while waiting)
  tempts the curious.
- **The fight** — hold to reel, release to ease off, and keep the tension
  needle in the **green**: red snaps the line, slack drops the hook. Fish
  telegraph a **SURGE** by shaking — stop reeling until it passes, then
  gain line while it rests. Stamina, distance-to-net and clean-fight
  percentage all feed the score.
- **Journal (`J`)** — all 48 species as cards, silhouettes until first
  landed, with rarity, depth, count and best weight.
- **Shop (`B`)**, **trophies (`T`)**, `H` help, `P` pause, `M` mute.
  Progress saves in `localStorage`. Every sound — cast whoosh, splash,
  nibble plips, bite bell, reel clicks, line creak, catch chimes, wave
  wash — is synthesized WebAudio; there are no assets and no network.

## Verification

`verifyExpeditions()` runs in-game (the title screen and expedition board
show its real count: **✓ 144/144 expeditions verified playable**) and in
Node via the selftest at the repo root:

```sh
node selftest.js
# selftest OK: 677 checks · 144/144 expeditions verified · pools 21–36
# species · expected pay 44–542 coins/fish · 48 species · 8 baits ·
# 24 achievements · deterministic
```

The selftest asserts the census (48 species with unique ids, 8 baits each
preferred by 4+ species, 12 piers × 12 nights = 144 expeditions, 24
achievements, 3 tides × 4 weathers, gear tracks with 6 rising-cost tiers),
that every expedition's pool holds 8+ species including a catchable
target, that quotas are reachable inside the cast limit, that expected
pay stays in the 44–542 coins/fish band, that rebuilding expeditions from
their seeds is byte-identical, that the daily seed is stable per date and
varies across a fortnight, and that a maxed profile earns all 24
achievements exactly once.

## Architecture

Static files, no build step, no network, no assets — every pixel is canvas
paths and every sound is synthesized.

| File | Job |
| --- | --- |
| `game/index.html`, `game/style.css` | Page shell and frame |
| `game/src/main.js` | Boot, game loop, button wiring, event-to-sound mapping |
| `game/src/game-state.js` | The rules: cast/wait/bite/fight, expeditions, shop, save |
| `game/src/expeditions.js` | 144 expeditions, tides, 24 achievements, daily seed, verifier |
| `game/src/ocean.js` | Fish population and behaviour, clock, weather, tide, particles |
| `game/src/species.js` | Field guide: 48 species, 8 baits, gear 4 tracks × 6 tiers |
| `game/src/renderer.js` | The cross-section scene: sky, sea, pier, angler, line |
| `game/src/fish-art.js` | One parametric painter for all 48 species |
| `game/src/panels.js` | HUD, title census, expedition board, journal, shop, trophies |
| `game/src/input-controls.js` | Keyboard/mouse/touch, one-button primary action |
| `game/src/audio-synth.js` | Synthesized splashes, bells, creaks and wave wash |
| `game/src/shot-staging.js` | Deterministic `?shot=` scenes posed from real state |
| `game/src/seeded-random.js` | Deterministic per-seed randomness |
| `selftest.js` | Node verification of all 144 expeditions (677 checks) |
| `main.ts` | Hand-in program: copies `game/` + `screenshots/`, writes the dossier |

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Screenshot scenes (real game state, staged deterministically):
`?shot=cover&seed=11`, `?shot=expedition&seed=11`, `?shot=fight&seed=11`,
`?shot=journal&seed=11`.

Hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=Ldz177&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
