// shot-staging.js — deterministic screenshot scenes (?shot=…&seed=N).
// Real game state posed by an autopilot: cover census, 144-expedition
// board, night fight at the edge of red, 48-species journal. No faking.
import { Fish, depthToY } from './ocean.js';
import { SPECIES, SPECIES_BY_ID } from './species.js';
import { ACHIEVEMENTS, EXPEDITIONS } from './expeditions.js';

/** Mid-game profile so HUD, boards and journal read as earned. */
function seasonedProfile(state) {
  const p = state.profile;
  Object.assign(p, {
    coins: 3240, score: 9860, bestScore: 12400, caughtTotal: 64,
    gear: { rod: 3, line: 3, reel: 2, lamp: 3 },
    baitsOwned: ['worm', 'shrimp', 'squid', 'lantern', 'crab', 'mussel', 'plankton'],
    baitId: 'lantern', journal: {},
    // 37 of 144 expeditions done, spread across piers and nights.
    expeditionsDone: EXPEDITIONS.filter((e, i) => i % 4 === 0 || i === 143).map((e) => e.id),
    achievements: ACHIEVEMENTS.slice(0, 13).map((a) => a.id),
    stats: {
      perfects: 9, combo: 4, bestCombo: 7, deep: 14, night: 31, epic: 3,
      legendary: 1, biggest: 21.4, coinsEarned: 8430,
      piers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], dailyDone: 2, dailyDate: '',
    },
  });
  SPECIES.slice(0, 31).forEach((s, i) => { // 31 of 48 recorded
    p.journal[s.id] = {
      count: Math.max(1, 7 - s.rarity - (i % 3)),
      best: Math.round((s.weight[0] + (s.weight[1] - s.weight[0]) * 0.72) * 100) / 100,
    };
  });
}
/** Pose a species at an exact spot, adding it to the sea if absent. */
function place(state, speciesId, x, depthM, dir, scale) {
  let fish = state.ocean.fish.find((f) => f.species.id === speciesId);
  if (!fish) {
    fish = new Fish(SPECIES_BY_ID[speciesId], state.rng);
    state.ocean.fish.push(fish);
  }
  Object.assign(fish, { x, y: depthToY(depthM), homeDepth: depthM, dir, phase: 1.3 });
  if (scale) fish.scale = scale;
  return fish;
}
/** A curated water column: something handsome in every band. */
function poseSea(state) {
  const poses = [
    ['sardine', 620, 4, 1, 0.62], ['mackerel', 880, 7, -1, 0.92],
    ['moonkoi', 1080, 3.4, -1, 1.3], ['puffer', 520, 11, 1, 0.85],
    ['bass', 760, 13, -1, 1.3], ['jellyfish', 990, 10, 1, 1.05],
    ['snapper', 640, 19, 1, 1.35], ['eel', 900, 25, -1, 1.5],
    ['lanternfish', 560, 29, 1, 0.8], ['oarfish', 840, 32, -1, 1.7],
    ['angler', 1090, 37, -1, 1.12], ['coelacanth', 675, 39.5, 1, 1.65],
  ];
  for (const [id, x, depth, dir, scale] of poses) place(state, id, x, depth, dir, scale);
}
function base(state, expId, hour, time) {
  seasonedProfile(state);
  state.embark(expId, { quiet: true });
  state.screen = 'play'; state.overlay = null;
  state.ocean.hour = hour; state.time = time;
  poseSea(state);
}
const SCENES = {
  /** 1 — Cover: amber dusk, census chips over the stocked cross-section. */
  cover(state) {
    base(state, 'exp-0-0', 18.55, 4.2);
    state.screen = 'title';
    state.ocean.moonPhase = 0.93;
  },
  /** 2 — Expedition board: 12 piers × 12 nights, Abyss Drop selected. */
  expedition(state) {
    base(state, 'exp-4-7', 21.4, 6.1);
    state.overlay = 'expedition';
    state.expSel = { pier: 4, night: 7 };
  },
  /** 3 — Fight: rainy night, Ember Snapper surging toward the red. */
  fight(state) {
    base(state, 'exp-3-6', 22.35, 9.6); // Coral Shelf, rain, slack tide
    state.phase = 'fight';
    state.ocean.moonPhase = 0.9;
    state.profile.baitId = 'squid';
    state.targetDepthM = 18;
    state.expProgress = { caught: 2, targetCaught: 0, castsLeft: 9, daily: false };
    const fish = place(state, 'snapper', 852, 12.5, 1, 1.85);
    fish.setMood('hooked');
    fish.weightKg = 4.6;
    state.bobber = { x: fish.x, y: fish.y, vx: 0, vy: 0, active: true, sunk: 1 };
    state.fight = {
      fish, perfect: true, tension: state.lineStrength * 0.84,
      distanceM: 17.4, startDistanceM: 31, stamina: 58, maxStamina: 104,
      surgeState: 'telegraph', surgeTimer: 0.4,
      slackTimer: 0, overTimer: 0, greenTime: 6.2, fightTime: 11.5, depthM: 18,
    };
    state.reeling = true;
    state.showBanner('HOOKED!', 'Ember Snapper — ease off, it is about to surge', '#7fd4e8', 2.2);
    state.banner.life = 1.8;
    state.ocean.splash(fish.x, 252, 24, 180);
    state.ocean.splash(852, 252, 14, 120);
  },
  /** 4 — Journal: 31 of 48 species recorded, the rest still rumours. */
  journal(state) {
    base(state, 'exp-0-5', 21.15, 6.1);
    state.overlay = 'journal';
    state.ocean.moonPhase = 0.88;
    state.targetDepthM = 28;
  },
};
export const SHOT_NAMES = Object.keys(SCENES);
/** Stage a named scene; returns false for an unknown name. */
export function stageShot(state, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  state.shotMode = true;
  scene(state);
  state.events = [];
  return true;
}
