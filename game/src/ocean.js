// ocean.js — the living water: fish population and behaviour, dusk-to-dawn
// clock, weather front, tide, plankton, splash particles.
import { SPECIES, WEATHERS } from './species.js';
import { TIDE_BY_ID } from './expeditions.js';
import { clamp, lerp } from './seeded-random.js';

/** World geometry (canvas pixels). */
export const WORLD = {
  width: 1280, height: 720, surfaceY: 252, floorY: 692,
  pierEndX: 308, anglerX: 196, deckY: 252, maxDepthM: 44,
};

const DEPTH_SPAN = WORLD.floorY - WORLD.surfaceY - 52;
export function depthToY(metres) {
  return WORLD.surfaceY + 26 + clamp(metres / WORLD.maxDepthM, 0, 1) * DEPTH_SPAN;
}
export function yToDepth(y) {
  return clamp((y - WORLD.surfaceY - 26) / DEPTH_SPAN, 0, 1) * WORLD.maxDepthM;
}

/** One fish; mood: wander, curious, hooked, flee. */
export class Fish {
  constructor(species, rng) {
    this.species = species;
    this.x = rng.range(380, 1220);
    this.homeDepth = clamp(
      species.depth + rng.range(-species.spread, species.spread), 1.5, 42);
    this.y = depthToY(this.homeDepth);
    this.dir = rng.chance(0.5) ? 1 : -1;
    this.speed = rng.range(14, 30) * (1.25 - species.size * 0.18);
    this.phase = rng.range(0, Math.PI * 2);
    this.wobble = rng.range(0.6, 1.4);
    this.mood = 'wander'; this.moodTime = 0;
    this.turnAt = rng.range(4, 12);
    this.scale = species.size * rng.range(0.85, 1.2);
    this.weightKg = rng.range(species.weight[0], species.weight[1]);
    this.seed = rng.int(1, 999999);
    this.alpha = 1;
  }

  get depthM() { return yToDepth(this.y); }

  /** Advance one tick; tideShift moves the whole layer up or down. */
  update(dt, bait, rng, tideShift = 0) {
    this.phase += dt * (this.mood === 'hooked' ? 13 : 6) * this.wobble;
    this.moodTime += dt;
    if (this.mood === 'hooked') return; // the fight moves hooked fish
    let targetSpeed = this.speed;
    const layerDepth = clamp(this.homeDepth + tideShift, 1.5, 42);
    const targetY = depthToY(layerDepth) + Math.sin(this.phase * 0.35) * 9;
    if (this.mood === 'curious' && bait) { // circle the bait, tightening
      const dx = bait.x - this.x; const dy = bait.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      const orbit = 46 + Math.sin(this.moodTime * 1.7) * 14;
      if (dist > orbit) {
        this.x += (dx / dist) * this.speed * 1.7 * dt;
        this.y += (dy / dist) * this.speed * 1.7 * dt;
      } else {
        this.x += (-dy / dist) * this.dir * this.speed * 1.25 * dt;
        this.y += (dx / dist) * this.dir * this.speed * 1.25 * dt;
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

  setMood(mood) { this.mood = mood; this.moodTime = 0; }
}

/** Population, clock (dusk→dawn ≈ 6 min), weather, tide, particles. */
export class Ocean {
  constructor(rng) {
    this.rng = rng;
    this.fish = []; this.particles = []; this.plankton = [];
    this.hour = 18.4; // 18:24, first cast at golden dusk
    this.weather = WEATHERS[0]; this.weatherTimer = 75;
    this.weatherLocked = false; // expeditions pin their weather
    this.tide = TIDE_BY_ID.slack;
    this.targetId = null; // expedition target species, if any
    this.windGust = 0;
    this.moonPhase = rng.range(0.72, 1);
    this.time = 0;
    this.stock();
    for (let i = 0; i < 90; i++) {
      this.plankton.push({
        x: rng.range(320, 1270), y: rng.range(WORLD.surfaceY + 30, 690),
        r: rng.range(0.8, 2.4), phase: rng.range(0, Math.PI * 2),
      });
    }
  }

  /** Fill the column from a pool (all 48 free, a pier's pool on expedition):
   * 26 fish, commons in schools, target guaranteed present threefold. */
  stock(pool = SPECIES, targetId = null) {
    this.fish.length = 0;
    this.targetId = targetId;
    const counts = new Map();
    const add = (species) => {
      this.fish.push(new Fish(species, this.rng));
      counts.set(species.id, (counts.get(species.id) ?? 0) + 1);
    };
    const target = pool.find((s) => s.id === targetId);
    if (target) { add(target); add(target); add(target); }
    while (this.fish.length < 26) {
      const species = this.rng.weighted(
        pool.map((s) => [s, 1 / Math.pow(s.rarity, 1.7)]));
      if ((counts.get(species.id) ?? 0) >= 4) continue;
      add(species);
    }
  }

  /** 0 at dusk/dawn, 1 in the deep of night. */
  get darkness() {
    const h = this.hour;
    if (h >= 18 && h < 20) return (h - 18) / 2;
    if (h >= 20 || h < 4.5) return 1;
    if (h >= 4.5 && h < 6.5) return 1 - (h - 4.5) / 2;
    return 0.25;
  }
  get isNight() { return this.darkness > 0.65; }
  get clockLabel() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  update(dt, bait) {
    this.time += dt;
    this.hour += dt / 30; // one game hour ≈ 30 real seconds
    if (this.hour >= 24) this.hour -= 24;
    if (this.hour > 6.6 && this.hour < 17.5) this.hour = 18.2; // rest to dusk
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0 && !this.weatherLocked) {
      this.weatherTimer = this.rng.range(70, 130);
      this.weather = this.rng.weighted(
        WEATHERS.map((w) => [w, w.id === 'calm' ? 5 : w.id === 'squall' ? 1.2 : 2.6]));
    }
    this.windGust = this.weather.wind *
      (0.6 + 0.4 * Math.sin(this.time * 0.7) + 0.25 * Math.sin(this.time * 2.3));
    for (const fish of this.fish) fish.update(dt, bait, this.rng, this.tide.shift);
    this.updateParticles(dt);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += (p.gravity ?? 320) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** Spray burst + ripple rings where something breaks the surface. */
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
    for (let i = 0; i < 3; i++) {
      this.particles.push({
        x, y: WORLD.surfaceY + 3, vx: 0, vy: 0, life: 0.9 + i * 0.25,
        maxLife: 1.4, r: 6 + i * 4, color, ring: true, gravity: 0,
      });
    }
  }
  /** Golden sparks for a landed catch or completed expedition. */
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

  /** Keenest fish for this bait: bait/depth/dark/weather/tide/lamp blend. */
  keenestFish(bait, baitDef, lampLuck) {
    let best = null; let bestAppeal = 0;
    for (const fish of this.fish) {
      if (fish.mood === 'hooked' || fish.mood === 'flee') continue;
      const s = fish.species;
      const dist = Math.hypot(fish.x - bait.x, fish.y - bait.y);
      const reach = 300 + baitDef.glow * 260 + lampLuck * 220;
      if (dist > reach) continue;
      let appeal = 1 - dist / reach;
      appeal *= s.baits.includes(baitDef.id) ? 1.5 : 0.32;
      appeal *= clamp(1.25 - Math.abs(fish.depthM - bait.depthM) / 16, 0.12, 1.25);
      appeal *= 0.55 + s.night * this.darkness * 1.15;
      appeal *= this.weather.bite * this.tide.bite;
      if (s.id === this.targetId) appeal *= 1.9; // the expedition quarry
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
