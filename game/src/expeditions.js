// expeditions.js — 144 expeditions, tides, achievements, daily seed.
// 12 piers × 12 nights (4 weathers × 3 tides, own moon each) generate
// 144 expeditions deterministically. Embarking restocks the pier pool,
// pins weather/tide/moon, pays a multiplier for quota incl. target.
// verifyExpeditions() proves all 144 playable; UI shows its count.
import { SPECIES, WEATHERS } from './species.js';
import { SeededRandom, hashString } from './seeded-random.js';

/** Tides move the fish layer and change how boldly fish bite. */
export const TIDES = [
  { id: 'flood', label: 'Flood tide', icon: '🌊', shift: -3, bite: 1.16, blurb: 'Fish rise 3 m, bite boldly.' },
  { id: 'slack', label: 'Slack tide', icon: '🌓', shift: 0, bite: 1.05, blurb: 'Still water; fish hold depth.' },
  { id: 'ebb', label: 'Ebb tide', icon: '⬇️', shift: 3, bite: 0.94, blurb: 'Fish sink 3 m, feed deep.' },
];
export const TIDE_BY_ID = Object.fromEntries(TIDES.map((t) => [t.id, t]));

/** 12 piers: [name, home depth m, icon]. Depth decides the species pool. */
const PIER_ROWS = [
  ['Lighthouse Pier', 18, '🏮'], ['Kelp Steps', 8, '🌿'], ['Wreck Buoy', 26, '⚓'],
  ['Coral Shelf', 14, '🪸'], ['Abyss Drop', 37, '🕳️'], ['Moon Lagoon', 4, '🌙'],
  ['Storm Breakwater', 12, '🌩️'], ['Eelgrass Flats', 6, '🌾'],
  ['Granite Point', 20, '🪨'], ['Lantern Wharf', 10, '🏮'],
  ['Sunken Chapel', 30, '⛪'], ['Starfall Cove', 16, '✨'],
];
export const PIERS = PIER_ROWS.map(([name, depth, icon], i) => ({
  id: `pier-${i}`, index: i, name, depth, icon,
}));

/** Species within 14 m of a pier's home depth. */
export function pierPool(pier) {
  return SPECIES.filter((s) => Math.abs(s.depth - pier.depth) <= 14)
    .sort((a, b) => Math.abs(a.depth - pier.depth) - Math.abs(b.depth - pier.depth));
}

/** 12 nights: every weather × tide once, own moon each. */
export const NIGHTS = Array.from({ length: 12 }, (_, i) => {
  const weather = WEATHERS[i % 4]; const tide = TIDES[Math.floor(i / 4)];
  return {
    index: i, weather, tide,
    moon: Math.round((0.18 + ((i * 37) % 80) / 100) * 100) / 100,
    label: `${weather.label} · ${tide.label}`,
  };
});

/** Build one expedition deterministically; target weighted toward rarity. */
export function buildExpedition(pierIndex, nightIndex) {
  const pier = PIERS[pierIndex]; const night = NIGHTS[nightIndex];
  const pool = pierPool(pier);
  const rng = new SeededRandom(7300 + pierIndex * 131 + nightIndex * 17);
  const target = rng.weighted(pool.map((s) => [s, Math.pow(s.rarity, 1.35)]));
  const quota = 2 + (nightIndex % 3); // 2–4 fish, one must be the target
  const multiplier = Math.round((0.92 + night.weather.bite * 0.22 +
    (night.tide.bite - 1) * 0.8 + target.rarity * 0.11 +
    night.moon * 0.12) * 100) / 100;
  return {
    id: `exp-${pierIndex}-${nightIndex}`, index: pierIndex * 12 + nightIndex,
    pier, night, pool, target, quota, casts: 9 + quota * 3, multiplier,
    bonus: 70 + target.rarity * 55 + nightIndex * 9,
    label: `${pier.name} — ${night.label}`,
  };
}

/** All 144 expeditions, pier-major order. */
export const EXPEDITIONS = PIERS.flatMap((pier) =>
  NIGHTS.map((night) => buildExpedition(pier.index, night.index)));
export const EXPEDITION_BY_ID =
  Object.fromEntries(EXPEDITIONS.map((e) => [e.id, e]));

/** Expected coins per landed fish in a pool, rarity-weighted. */
export function expectedCoins(exp) {
  let wSum = 0; let ev = 0;
  for (const s of exp.pool) {
    const w = 1 / Math.pow(s.rarity, 1.4);
    ev += w * (s.rarity * 18 + ((s.weight[0] + s.weight[1]) / 2) * s.value * 0.08);
    wSum += w;
  }
  return (ev / wSum) * exp.multiplier;
}

/** Prove all 144 playable: pool, target, quota, payout, determinism. */
export function verifyExpeditions() {
  let ok = 0; let minPool = 99; let maxPool = 0;
  let minEv = Infinity; let maxEv = 0;
  for (const exp of EXPEDITIONS) {
    const ev = expectedCoins(exp);
    minPool = Math.min(minPool, exp.pool.length);
    maxPool = Math.max(maxPool, exp.pool.length);
    minEv = Math.min(minEv, ev); maxEv = Math.max(maxEv, ev);
    if (exp.pool.length >= 8 && exp.pool.includes(exp.target) &&
        exp.target.baits.length >= 1 && exp.quota >= 2 &&
        exp.quota * 3 <= exp.casts && exp.multiplier >= 1 &&
        exp.multiplier <= 2.6 && exp.target.fight <= 3.1 &&
        ev >= 14 && ev <= 600) ok += 1;
  }
  const again = buildExpedition(5, 7);
  const deterministic = again.target.id === EXPEDITION_BY_ID['exp-5-7'].target.id &&
    again.multiplier === EXPEDITION_BY_ID['exp-5-7'].multiplier;
  return {
    checked: EXPEDITIONS.length, ok, deterministic, minPool, maxPool,
    minEv: Math.round(minEv), maxEv: Math.round(maxEv),
  };
}

let verifiedCache = null;
/** Cached verification census for the title screen and boards. */
export function verified() {
  if (!verifiedCache) verifiedCache = verifyExpeditions();
  return verifiedCache;
}

/** Daily-seed expedition for a YYYY-MM-DD date: same for everyone. */
export function dailyExpedition(dateStr) {
  const seed = hashString(`lantern-deep-${dateStr}`);
  return { date: dateStr, seed, expedition: EXPEDITIONS[seed % EXPEDITIONS.length] };
}

/** Today's date string in local time, for the daily seed. */
export function todayStr(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

/** 24 achievements: [id, name, description, stat, threshold]. */
const STAT_READERS = {
  caught: (p) => p.caughtTotal,
  species: (p) => Object.keys(p.journal).length,
  expeditions: (p) => p.expeditionsDone.length,
  piers: (p) => p.stats.piers.length,
};
export const ACHIEVEMENTS = [
  ['first-fish', 'First Lantern', 'Land your first fish', 'caught', 1],
  ['ten-fish', 'Harbour Regular', 'Land 10 fish', 'caught', 10],
  ['fifty-fish', 'Night Shift', 'Land 50 fish', 'caught', 50],
  ['hundred-fish', 'Old Salt', 'Land 100 fish', 'caught', 100],
  ['species-12', 'Field Naturalist', 'Record 12 species', 'species', 12],
  ['species-24', 'Half the Deep', 'Record 24/48 species', 'species', 24],
  ['species-36', 'Deep Cartographer', 'Record 36/48 species', 'species', 36],
  ['species-48', 'Complete Journal', 'Record all 48 species', 'species', 48],
  ['perfect-1', 'First Blink', 'Hook a PERFECT strike', 'perfects', 1],
  ['perfect-10', 'Blink Master', '10 PERFECT strikes', 'perfects', 10],
  ['combo-5', 'Hot Streak', 'Combo ×5, no losses', 'bestCombo', 5],
  ['combo-10', 'Unbroken Line', 'Combo ×10, no losses', 'bestCombo', 10],
  ['deep-10', 'Below the Shelf', '10 fish from under 24 m', 'deep', 10],
  ['night-20', 'Creature of Night', '20 fish after dark', 'night', 20],
  ['epic-1', 'Epic Encounter', 'Land an Epic-or-better fish', 'epic', 1],
  ['legendary-1', 'Legend Touched', 'Land a Legendary fish', 'legendary', 1],
  ['big-10', 'Heavy Haul', 'Land a fish over 10 kg', 'biggest', 10],
  ['big-25', 'Leviathan', 'Land a fish over 25 kg', 'biggest', 25],
  ['coins-5000', 'Harbour Fortune', 'Earn 5,000 catch coins', 'coinsEarned', 5000],
  ['exp-1', 'First Expedition', 'Complete 1/144 expeditions', 'expeditions', 1],
  ['exp-12', 'Twelve Piers', 'Expedition at all 12 piers', 'piers', 12],
  ['exp-48', 'Seasoned Voyager', 'Complete 48/144 expeditions', 'expeditions', 48],
  ['exp-144', 'Every Night There Is', 'Complete all 144', 'expeditions', 144],
  ['daily-1', 'Daily Seed', 'Complete a daily-seed expedition', 'dailyDone', 1],
].map(([id, name, desc, stat, threshold]) => ({
  id, name, desc,
  test: (p) => (STAT_READERS[stat] ? STAT_READERS[stat](p) : p.stats[stat]) >= threshold,
}));

/** Unlock earned achievements (coin purse each, once); returns new ones. */
export function checkAchievements(profile) {
  const fresh = [];
  ACHIEVEMENTS.forEach((ach, i) => {
    if (!profile.achievements.includes(ach.id) && ach.test(profile)) {
      profile.achievements.push(ach.id);
      const purse = 40 + i * 6;
      profile.coins += purse;
      fresh.push({ ...ach, purse });
    }
  });
  return fresh;
}
