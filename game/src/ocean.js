// ocean.js — the living water beside the pier.
//
// Owns everything that moves without the player: the fish population and
// their wander / investigate / flee behaviour, the dusk-to-dawn clock, the
// weather front, bubbles, plankton and splash particles. The game state
// asks the ocean who is near the bait; the renderer asks where everything
// is. Fish are plain objects so the shot-staging autopilot can pose them.

import { SPECIES, WEATHERS } from './species.js';
import { clamp, lerp } from './seeded-random.js';

/** World geometry shared by simulation and renderer (canvas pixels). */
export const WORLD = {
  width: 1280,
  height: 720,
  surfaceY: 252, // waterline
  floorY: 692, // seabed
  pierEndX: 308, // end of the wooden pier
  anglerX: 196,
  deckY: 252,
  maxDepthM: 44,
};

/** Convert metres below the surface to a canvas y. */
export function depthToY(metres) {
  const t = clamp(metres / WORLD.maxDepthM, 0, 1);
  return WORLD.surfaceY + 26 + t * (WORLD.floorY - WORLD.surfaceY - 52);
}

/** Convert a canvas y back to metres below the surface. */
export function yToDepth(y) {
  const t = (y - WORLD.surfaceY - 26) / (WORLD.floorY - WORLD.surfaceY - 52);
  return clamp(t, 0, 1) * WORLD.maxDepthM;
}

/**
 * One fish in the water column. `mood` drives its steering: wander (cruise
 * its band), curious (circle the bait), hooked (the fight owns it), flee
 * (bolt after a missed strike).
 */
export class Fish {
  constructor(species, rng) {
    this.species = species;
    this.x = rng.range(380, 1220);
    this.homeDepth = clamp(
      species.depth + rng.range(-species.spread, species.spread), 1.5, 42);
    this.y = depthToY(this.homeDepth);
    this.dir = rng.chance(0.5) ? 1 : -1;
    this.speed = rng.range(14, 30) * (1.25 - species.size * 0.18);
    this.phase = rng.range(0, Math.PI * 2); // tail-beat phase
    this.wobble = rng.range(0.6, 1.4);
    this.mood = 'wander';
    this.moodTime = 0;
    this.turnAt = rng.range(4, 12);
    this.scale = species.size * rng.range(0.85, 1.2);
    this.weightKg = rng.range(species.weight[0], species.weight[1]);
    this.seed = rng.int(1, 999999);
    this.alpha = 1;
  }

  get depthM() {
    return yToDepth(this.y);
  }

  /** Advance one tick. `bait` is {x, y, appeal} or null. */
  update(dt, bait, rng) {
    this.phase += dt * (this.mood === 'hooked' ? 13 : 6) * this.wobble;
    this.moodTime += dt;
    if (this.mood === 'hooked') return; // the fight moves hooked fish

    let targetSpeed = this.speed;
    let targetY = depthToY(this.homeDepth) + Math.sin(this.phase * 0.35) * 9;

    if (this.mood === 'curious' && bait) {
      // Circle the bait, tightening as interest grows.
      const dx = bait.x - this.x;
      const dy = bait.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const orbit = 46 + Math.sin(this.moodTime * 1.7) * 14;
      if (dist > orbit) {
        this.x += (dx / dist) * this.speed * 1.7 * dt;
        this.y += (dy / dist) * this.speed * 1.7 * dt;
      } else {
        const tangent = this.dir;
        this.x += (-dy / dist) * tangent * this.speed * 1.25 * dt;
        this.y += (dx / dist) * tangent * this.speed * 1.25 * dt;
      }
      if (Math.abs(dx) > 6) this.dir = dx > 0 ? 1 : -1;
      return;
    }

    if (this.mood === 'flee') {
      targetSpeed = this.speed * 4.2;
      if (this.moodTime > 1.6) this.setMood('wander');
    }

    this.turnAt -= dt;
    if (this.turnAt <= 0) {
      this.turnAt = rng.range(5, 14);
      if (rng.chance(0.55)) this.dir *= -1;
      this.homeDepth = clamp(
        this.species.depth + rng.range(-this.species.spread, this.species.spread),
        1.5, 42);
    }
    this.x += this.dir * targetSpeed * dt;
    this.y = lerp(this.y, targetY, clamp(dt * 0.7, 0, 1));
    if (this.x < 345) { this.x = 345; this.dir = 1; }
    if (this.x > 1245) { this.x = 1245; this.dir = -1; }
  }

  setMood(mood) {
    this.mood = mood;
    this.moodTime = 0;
  }
}

/**
 * The ocean itself: population, clock, weather and particles.
 * Time runs dusk (18:00) through night to dawn (06:00) over about six
 * minutes of play, then holds at a golden morning until the player rests.
 */
export class Ocean {
  constructor(rng) {
    this.rng = rng;
    this.fish = [];
    this.bubbles = [];
    this.particles = [];
    this.plankton = [];
    this.hour = 18.4; // 18:24, first cast at golden dusk
    this.weather = WEATHERS[0];
    this.weatherTimer = 75;
    this.windGust = 0;
    this.moonPhase = rng.range(0.72, 1); // near-full moons favour legends
    this.time = 0;
    this.stock();
    for (let i = 0; i < 90; i++) {
      this.plankton.push({
        x: rng.range(320, 1270), y: rng.range(WORLD.surfaceY + 30, 690),
        r: rng.range(0.8, 2.4), phase: rng.range(0, Math.PI * 2),
      });
    }
  }

  /** Fill the water column: commons in schools, legends as rumours. */
  stock() {
    this.fish.length = 0;
    const counts = { 1: 5, 2: 3, 3: 2, 4: 1, 5: 1 };
    for (const species of SPECIES) {
      const n = counts[species.rarity];
      for (let i = 0; i < n; i++) {
        if (species.rarity >= 4 && !this.rng.chance(0.75)) continue;
        this.fish.push(new Fish(species, this.rng));
      }
    }
  }

  /** 0 at dusk/dawn, 1 in the deep of night. Drives palette and bites. */
  get darkness() {
    const h = this.hour;
    if (h >= 18 && h < 20) return (h - 18) / 2; // dusk falls
    if (h >= 20 || h < 4.5) return 1;
    if (h >= 4.5 && h < 6.5) return 1 - (h - 4.5) / 2; // dawn lifts
    return 0.25;
  }

  get isNight() {
    return this.darkness > 0.65;
  }

  /** Clock label like "21:47". */
  get clockLabel() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  update(dt, bait) {
    this.time += dt;
    // One game hour ≈ 30 real seconds; the night is the main event.
    this.hour += dt / 30;
    if (this.hour >= 24) this.hour -= 24;
    if (this.hour > 6.6 && this.hour < 17.5) this.hour = 18.2; // rest to dusk

    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = this.rng.range(70, 130);
      const next = this.rng.weighted(
        WEATHERS.map((w) => [w, w.id === 'calm' ? 5 : w.id === 'squall' ? 1.2 : 2.6]));
      this.weather = next;
    }
    this.windGust = this.weather.wind *
      (0.6 + 0.4 * Math.sin(this.time * 0.7) + 0.25 * Math.sin(this.time * 2.3));

    for (const fish of this.fish) fish.update(dt, bait, this.rng);
    this.updateParticles(dt);
    // Ambient bubbles from the reef and the wreck.
    if (this.rng.chance(dt * 2.2)) {
      this.bubbles.push({
        x: this.rng.range(420, 1230), y: this.rng.range(600, 688),
        r: this.rng.range(1.5, 4), speed: this.rng.range(16, 34),
        wobble: this.rng.range(0, 6),
      });
    }
    for (const b of this.bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(this.time * 3 + b.wobble) * 9 * dt;
    }
    this.bubbles = this.bubbles.filter((b) => b.y > WORLD.surfaceY + 8);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += (p.gravity ?? 320) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** A burst of spray where something breaks the surface. */
  splash(x, y, count, power, color = '#dff4fb') {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(-Math.PI * 0.85, -Math.PI * 0.15);
      const speed = this.rng.range(0.35, 1) * power;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: this.rng.range(0.35, 0.9), maxLife: 0.9,
        r: this.rng.range(1.2, 3.4), color, gravity: 520,
      });
    }
    // Expanding ripple rings ride along as flat particles.
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x, y: WORLD.surfaceY + 3, vx: 0, vy: 0, life: 0.9 + i * 0.25,
        maxLife: 1.4, r: 6 + i * 4, color, ring: true, gravity: 0,
      });
    }
  }

  /** Golden sparks for a landed catch or a completed quest. */
  celebrate(x, y, count = 42) {
    const colors = ['#ffb84d', '#ffe3a3', '#7fd4e8', '#f4e7c3', '#b07fe8'];
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(40, 230);
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 70,
        life: this.rng.range(0.6, 1.5), maxLife: 1.5,
        r: this.rng.range(1.6, 3.8), color: this.rng.pick(colors),
        gravity: 190, drag: 1.4, spark: true,
      });
    }
  }

  /**
   * Which fish could bite this bait right now? Appeal blends bait match,
   * depth match, darkness, weather, lamp luck and rarity shyness. Returns
   * the keenest fish plus its appeal, or null when the water is indifferent.
   */
  keenestFish(bait, baitDef, lampLuck) {
    let best = null;
    let bestAppeal = 0;
    for (const fish of this.fish) {
      if (fish.mood === 'hooked' || fish.mood === 'flee') continue;
      const s = fish.species;
      const dist = Math.hypot(fish.x - bait.x, fish.y - bait.y);
      const reach = 300 + baitDef.glow * 260 + lampLuck * 220;
      if (dist > reach) continue;
      let appeal = 1 - dist / reach;
      appeal *= s.baits.includes(baitDef.id) ? 1.5 : 0.32;
      const depthGap = Math.abs(fish.depthM - bait.depthM);
      appeal *= clamp(1.25 - depthGap / 16, 0.12, 1.25);
      appeal *= 0.55 + s.night * this.darkness * 1.15;
      appeal *= this.weather.bite;
      appeal *= 1 + lampLuck;
      appeal /= 1 + (s.rarity - 1) * 0.85; // legends make you wait
      if (s.id === 'moonkoi') appeal *= this.moonPhase > 0.85 ? 1.6 : 0.25;
      if (appeal > bestAppeal) { bestAppeal = appeal; best = fish; }
    }
    return best ? { fish: best, appeal: bestAppeal } : null;
  }

  /** Restock a species after one is landed, so the sea never empties. */
  replace(fish) {
    const index = this.fish.indexOf(fish);
    if (index >= 0) this.fish.splice(index, 1);
    const fresh = new Fish(fish.species, this.rng);
    fresh.x = this.rng.chance(0.5) ? 360 : 1230;
    this.fish.push(fresh);
  }
}
