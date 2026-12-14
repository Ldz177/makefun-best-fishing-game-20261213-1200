// selftest.js — Node verification: node selftest.js (exit 0 = pass)
// Proves the headline numbers real: 48 species, 144 expeditions
// (12 piers × 12 nights), 8 baits, 24 achievements, 6 gear tiers — every
// expedition playable, balanced and deterministically generated.
// Lives at repo root so game/ stays inside its byte budget; the same
// verifyExpeditions() runs in-game and its count shows on the title.
import { BAITS, SPECIES, UPGRADES, WEATHERS } from './game/src/species.js';
import {
  ACHIEVEMENTS, EXPEDITIONS, NIGHTS, PIERS, TIDES,
  buildExpedition, checkAchievements, dailyExpedition, verifyExpeditions,
} from './game/src/expeditions.js';

let checks = 0;
function assert(cond, label) {
  checks += 1;
  if (!cond) throw new Error(`selftest failed: ${label}`);
}
// Census: cover numbers are table numbers.
assert(SPECIES.length === 48, '48 species');
assert(new Set(SPECIES.map((s) => s.id)).size === 48, 'species ids unique');
assert(BAITS.length === 8, '8 baits');
assert(PIERS.length === 12 && NIGHTS.length === 12, '12 piers × 12 nights');
assert(EXPEDITIONS.length === 144, '144 expeditions');
assert(ACHIEVEMENTS.length === 24, '24 achievements');
assert(TIDES.length === 3 && WEATHERS.length === 4, '3 tides × 4 weathers');
for (const track of UPGRADES) {
  assert(track.tiers.length >= 5, `${track.id} has 5+ tiers`);
  for (let i = 1; i < track.tiers.length; i++) {
    assert(track.tiers[i].cost > track.tiers[i - 1].cost, `${track.id} costs rise`);
  }
}
for (const bait of BAITS) {
  assert(SPECIES.filter((s) => s.baits.includes(bait.id)).length >= 4,
    `${bait.id} preferred by 4+ species`);
}
for (const s of SPECIES) {
  assert(s.weight[0] > 0 && s.weight[1] > s.weight[0], `${s.id} weight range`);
  assert(s.fight > 0 && s.fight <= 3.1, `${s.id} fight in band`);
  assert(s.depth >= 2 && s.depth <= 42, `${s.id} depth in column`);
  assert(s.baits.length >= 1 && s.hint.length > 10, `${s.id} bait + hint`);
}
for (const band of [[0, 8], [8, 20], [20, 32], [32, 44]]) {
  const n = SPECIES.filter((s) => s.depth > band[0] && s.depth <= band[1]).length;
  assert(n >= 9, `depth band ${band} holds 9+ species (has ${n})`);
}
// Every expedition: pool, target, quota, payout, difficulty, determinism.
const census = verifyExpeditions();
assert(census.checked === 144 && census.ok === 144,
  `144/144 expeditions verified (got ${census.ok})`);
assert(census.deterministic, 'expedition generation deterministic');
for (const exp of EXPEDITIONS) {
  assert(exp.pool.length >= 8, `${exp.id} pool 8+`);
  assert(exp.pool.includes(exp.target), `${exp.id} target in pool`);
  assert(exp.quota * 3 <= exp.casts, `${exp.id} quota reachable`);
}
for (const [pier, night] of [[0, 0], [4, 7], [11, 11], [7, 3]]) {
  const a = buildExpedition(pier, night);
  const b = buildExpedition(pier, night);
  assert(a.target.id === b.target.id && a.quota === b.quota &&
    a.multiplier === b.multiplier, `exp-${pier}-${night} rebuild identical`);
}
// Daily seed: same date same expedition; different dates vary.
assert(dailyExpedition('2026-12-14').expedition.id ===
  dailyExpedition('2026-12-14').expedition.id, 'daily seed stable');
const week = new Set(Array.from({ length: 14 }, (_, i) =>
  dailyExpedition(`2026-12-${String(i + 1).padStart(2, '0')}`).expedition.id));
assert(week.size >= 8, 'daily seed varies across a fortnight');
// Achievements: maxed profile earns all 24, exactly once.
const maxed = {
  caughtTotal: 200, journal: Object.fromEntries(SPECIES.map((s) => [s.id, {}])),
  expeditionsDone: EXPEDITIONS.map((e) => e.id), achievements: [], coins: 0,
  stats: {
    perfects: 20, bestCombo: 15, deep: 30, night: 40, epic: 5,
    legendary: 2, biggest: 40, coinsEarned: 20000,
    piers: PIERS.map((p) => p.index), dailyDone: 3,
  },
};
assert(checkAchievements(maxed).length === 24, 'all 24 achievements earnable');
assert(checkAchievements(maxed).length === 0, 'achievements pay once only');

console.log(
  `selftest OK: ${checks} checks · ${census.ok}/${census.checked} expeditions ` +
  `verified · pools ${census.minPool}–${census.maxPool} species · ` +
  `expected pay ${census.minEv}–${census.maxEv} coins/fish · ` +
  `${SPECIES.length} species · ${BAITS.length} baits · ` +
  `${ACHIEVEMENTS.length} achievements · deterministic`);
