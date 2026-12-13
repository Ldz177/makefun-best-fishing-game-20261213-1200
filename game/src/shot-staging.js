// shot-staging.js — deterministic screenshot scenes (?shot=…&seed=N).
//
// Each scene is real game state posed by an autopilot: a dusk title over a
// stocked sea, a night fight at the edge of the red, a legendary dawn
// catch, and the journal mid-completion. Nothing is faked in the renderer —
// the same state the player reaches is simply arranged, then frozen.

import { depthToY } from './ocean.js';
import { SPECIES_BY_ID } from './species.js';

/** A mid-game profile so HUD, shop tiers and journal read as earned. */
function seasonedProfile(state) {
  const p = state.profile;
  p.coins = 1240;
  p.score = 3860;
  p.bestScore = 5120;
  p.caughtTotal = 17;
  p.gear = { rod: 2, line: 2, reel: 1, lamp: 2 };
  p.baitsOwned = ['worm', 'shrimp', 'squid', 'lantern'];
  p.journal = {
    sardine: { count: 6, best: 0.31 },
    mackerel: { count: 4, best: 0.94 },
    puffer: { count: 2, best: 1.18 },
    bass: { count: 3, best: 2.87 },
    snapper: { count: 1, best: 3.42 },
    jellyfish: { count: 1, best: 0.62 },
    lanternfish: { count: 2, best: 0.44 },
    eel: { count: 1, best: 5.6 },
  };
  p.quests = [
    { kind: 'rare', label: 'Land 2 Rare-or-better fish', target: 2, progress: 1, reward: 244 },
    { kind: 'deep', label: 'Land 2 fish from below 24 m', target: 2, progress: 1, reward: 284 },
    { kind: 'coins', label: 'Earn 700 coins from catches', target: 700, progress: 465, reward: 172 },
  ];
}

/** Move the first fish of a species to an exact pose for the camera. */
function place(state, speciesId, x, depthM, dir, scale) {
  const fish = state.ocean.fish.find((f) => f.species.id === speciesId);
  if (!fish) return null;
  fish.x = x;
  fish.y = depthToY(depthM);
  fish.homeDepth = depthM;
  fish.dir = dir;
  if (scale) fish.scale = scale;
  fish.phase = 1.3;
  return fish;
}

/** A curated water column: something handsome in every band. */
function poseSea(state) {
  place(state, 'sardine', 620, 4, 1, 0.62);
  place(state, 'mackerel', 880, 7, -1, 0.92);
  place(state, 'moonkoi', 1080, 3.4, -1, 1.3);
  place(state, 'puffer', 520, 11, 1, 0.85);
  place(state, 'bass', 760, 13, -1, 1.3);
  place(state, 'jellyfish', 990, 10, 1, 1.05);
  place(state, 'snapper', 640, 19, 1, 1.35);
  place(state, 'eel', 900, 25, -1, 1.5);
  place(state, 'lanternfish', 560, 29, 1, 0.8);
  place(state, 'oarfish', 840, 32, -1, 1.7);
  place(state, 'angler', 1090, 37, -1, 1.12);
  place(state, 'coelacanth', 675, 39.5, 1, 1.65);
}

const SCENES = {
  /** 1 — Cover: amber dusk, title over the stocked cross-section. */
  cover(state) {
    seasonedProfile(state);
    state.screen = 'title';
    state.ocean.hour = 18.55;
    state.ocean.moonPhase = 0.93;
    state.profile.baitId = 'lantern';
    state.time = 4.2;
    poseSea(state);
  },

  /** 2 — Fight: rainy night, an Ember Snapper surging toward the red. */
  fight(state) {
    seasonedProfile(state);
    state.screen = 'play';
    state.phase = 'fight';
    state.ocean.hour = 22.35;
    state.ocean.moonPhase = 0.9;
    state.ocean.weather = { id: 'rain', label: 'Soft rain', icon: '🌧', wind: 0.15, bite: 1.3, rain: 0.55 };
    state.profile.baitId = 'squid';
    state.targetDepthM = 18;
    state.time = 9.6;
    poseSea(state);
    const fish = place(state, 'snapper', 852, 12.5, 1, 1.85);
    fish.setMood('hooked');
    fish.weightKg = 4.6;
    state.bobber = { x: fish.x, y: fish.y, vx: 0, vy: 0, active: true, sunk: 1 };
    state.fight = {
      fish, perfect: true,
      tension: state.lineStrength * 0.84,
      distanceM: 17.4, startDistanceM: 31,
      stamina: 58, maxStamina: 104,
      surgeState: 'telegraph', surgeTimer: 0.4,
      slackTimer: 0, overTimer: 0, greenTime: 6.2, fightTime: 11.5,
      depthM: 18,
    };
    state.reeling = true;
    state.showBanner('HOOKED!', 'Ember Snapper — ease off, it is about to surge', '#7fd4e8', 2.2);
    state.banner.life = 1.8;
    state.ocean.splash(fish.x, 252, 24, 180);
    state.ocean.splash(852, 252, 14, 120);
  },

  /** 3 — Catch: rose dawn, the Moon Koi landed under a full moon. */
  caught(state) {
    seasonedProfile(state);
    state.screen = 'play';
    state.phase = 'caught';
    state.ocean.hour = 5.72;
    state.ocean.moonPhase = 0.97;
    state.profile.baitId = 'lantern';
    state.profile.coins = 1878;
    state.profile.score = 5210;
    state.profile.caughtTotal = 18;
    state.profile.journal.moonkoi = { count: 1, best: 5.84 };
    state.targetDepthM = 4;
    state.time = 7.4;
    poseSea(state);
    state.lastCatch = {
      species: SPECIES_BY_ID.moonkoi,
      weight: 5.84, coins: 638, score: 1124,
      isNew: true, perfect: true, depthM: 4, cleanRatio: 0.82, night: true,
    };
    state.ocean.celebrate(368, 182, 70);
    state.ocean.splash(348, 252, 30, 210);
  },

  /** 4 — Journal: eight species recorded, four still rumours. */
  journal(state) {
    seasonedProfile(state);
    state.screen = 'play';
    state.phase = 'aim';
    state.overlay = 'journal';
    state.ocean.hour = 21.15;
    state.ocean.moonPhase = 0.88;
    state.profile.baitId = 'lantern';
    state.targetDepthM = 28;
    state.time = 6.1;
    poseSea(state);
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
