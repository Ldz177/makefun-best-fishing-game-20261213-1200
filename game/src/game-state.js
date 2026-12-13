// game-state.js — the rules of Lantern Deep.
//
// One state machine runs the whole loop: aim → charge → cast → wait →
// bite → fight → catch, with the shop, journal, help and pause as overlays
// on top. The fight is the heart of it: reel to gain line, ease off when
// the fish surges, and keep tension in the green — too much snaps the
// line, too little lets the hook fall out. The renderer only reads this
// state; input only calls its methods; sounds leave as event strings.

import { Ocean, WORLD, depthToY, yToDepth } from './ocean.js';
import { BAITS, QUEST_TEMPLATES, SPECIES_BY_ID, UPGRADES } from './species.js';
import { SeededRandom, clamp, lerp } from './seeded-random.js';

export const SAVE_KEY = 'lantern-deep-save-v1';
export const PHASES = ['aim', 'charging', 'casting', 'waiting', 'bite', 'fight', 'caught'];

export class GameState {
  constructor(seed, { fresh = false } = {}) {
    this.rng = new SeededRandom(seed);
    this.ocean = new Ocean(this.rng);
    this.screen = 'title'; // title | play
    this.overlay = null; // null | shop | journal | help
    this.paused = false;
    this.phase = 'aim';
    this.time = 0;
    this.events = []; // sound cues drained by main.js
    this.toasts = [];
    this.hitBoxes = []; // clickable rects, rebuilt by the renderer
    this.hoverId = null;
    this.shotMode = false;

    // The angler's persistent profile (localStorage).
    this.profile = {
      coins: 60,
      score: 0,
      bestScore: 0,
      caughtTotal: 0,
      gear: { rod: 0, line: 0, reel: 0, lamp: 0 },
      baitsOwned: ['worm'],
      baitId: 'worm',
      journal: {}, // speciesId -> { count, best }
      quests: [],
      muted: false,
    };
    if (!fresh) this.load();
    if (this.profile.quests.length < 3) this.rollQuests();

    // Aim and cast.
    this.angleDeg = -38;
    this.power = 0;
    this.chargeDir = 1;
    this.targetDepthM = 14;
    this.bobber = { x: 0, y: 0, vx: 0, vy: 0, active: false, sunk: 0 };
    this.reeling = false;

    // Waiting / bite.
    this.interest = 0;
    this.interestedFish = null;
    this.nibbleCount = 0;
    this.biteTimer = 0;
    this.biteWindow = 1.15;
    this.waitHint = '';

    // Fight.
    this.fight = null;
    this.lastCatch = null;
    this.banner = null; // { text, sub, color, life, maxLife }
    this.flash = 0; // lightning / perfect-strike flash
  }

  // --- Derived stats from gear -------------------------------------------

  gearStat(trackId, stat) {
    const track = UPGRADES.find((u) => u.id === trackId);
    return track.tiers[this.profile.gear[trackId]][stat];
  }

  get castPower() { return this.gearStat('rod', 'cast'); }
  get lineStrength() { return this.gearStat('line', 'strength'); }
  get reelSpeed() { return this.gearStat('reel', 'speed'); }
  get lampLuck() { return this.gearStat('lamp', 'luck'); }

  get baitDef() {
    return BAITS.find((b) => b.id === this.profile.baitId) ?? BAITS[0];
  }

  get journalCount() {
    return Object.keys(this.profile.journal).length;
  }

  emit(event) {
    this.events.push(event);
  }

  toast(text, color = '#f4e7c3') {
    this.toasts.push({ text, color, life: 3.4 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  showBanner(text, sub, color = '#ffb84d', life = 2.2) {
    this.banner = { text, sub, color, life, maxLife: life };
  }

  // --- Persistence ---------------------------------------------------------

  save() {
    if (this.shotMode) return;
    try {
      this.profile.bestScore = Math.max(this.profile.bestScore, this.profile.score);
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.profile));
    } catch {
      // Private browsing: the harbour forgets. Play on.
    }
  }

  load() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved === 'object') {
        this.profile = { ...this.profile, ...saved };
        this.profile.gear = { rod: 0, line: 0, reel: 0, lamp: 0, ...(saved.gear ?? {}) };
      }
    } catch {
      // Corrupt save: start fresh rather than crash the pier.
    }
  }

  resetProfile() {
    const muted = this.profile.muted;
    this.profile = {
      coins: 60, score: 0, bestScore: 0, caughtTotal: 0,
      gear: { rod: 0, line: 0, reel: 0, lamp: 0 },
      baitsOwned: ['worm'], baitId: 'worm', journal: {}, quests: [], muted,
    };
    this.rollQuests();
    this.save();
    this.toast('A fresh logbook. The sea forgives.', '#7fd4e8');
  }

  // --- Quests --------------------------------------------------------------

  rollQuests() {
    const kinds = this.rng.shuffled(QUEST_TEMPLATES.map((q) => q.kind));
    this.profile.quests = kinds.slice(0, 3).map((kind) => this.makeQuest(kind));
  }

  makeQuest(kind) {
    const template = QUEST_TEMPLATES.find((q) => q.kind === kind);
    const target = this.rng.pick(template.targets);
    return {
      kind,
      label: template.label.replace('{n}', String(target)),
      target,
      progress: 0,
      reward: template.reward + target * 12,
    };
  }

  /** Feed an achievement into the quest board; completed quests pay out. */
  questProgress(kind, amount = 1) {
    for (let i = 0; i < this.profile.quests.length; i++) {
      const quest = this.profile.quests[i];
      if (quest.kind !== kind) continue;
      quest.progress = kind === 'weight'
        ? Math.max(quest.progress, amount)
        : quest.progress + amount;
      if (quest.progress >= quest.target) {
        this.profile.coins += quest.reward;
        this.toast(`Quest done: ${quest.label}  +${quest.reward} coins`, '#ffb84d');
        this.emit('questDone');
        this.ocean.celebrate(640, 150, 30);
        const used = new Set(this.profile.quests.map((q) => q.kind));
        const fresh = QUEST_TEMPLATES.filter((q) => !used.has(q.kind));
        this.profile.quests[i] = this.makeQuest(this.rng.pick(fresh).kind);
      }
    }
  }

  // --- Shop ------------------------------------------------------------------

  buyUpgrade(trackId) {
    const track = UPGRADES.find((u) => u.id === trackId);
    const tier = this.profile.gear[trackId];
    if (tier >= track.tiers.length - 1) { this.emit('denied'); return false; }
    const next = track.tiers[tier + 1];
    if (this.profile.coins < next.cost) {
      this.emit('denied');
      this.toast(`Need ${next.cost} coins for the ${next.name}.`, '#e88a7f');
      return false;
    }
    this.profile.coins -= next.cost;
    this.profile.gear[trackId] += 1;
    this.emit('coin');
    this.toast(`${next.name} rigged and ready.`, '#7fd48a');
    this.save();
    return true;
  }

  buyOrSelectBait(baitId) {
    const bait = BAITS.find((b) => b.id === baitId);
    if (!bait) return false;
    if (!this.profile.baitsOwned.includes(baitId)) {
      if (this.profile.coins < bait.cost) {
        this.emit('denied');
        this.toast(`Need ${bait.cost} coins for ${bait.name}.`, '#e88a7f');
        return false;
      }
      this.profile.coins -= bait.cost;
      this.profile.baitsOwned.push(baitId);
      this.emit('coin');
      this.toast(`${bait.name} added to the tackle box.`, '#7fd48a');
    } else {
      this.emit('uiClick');
    }
    this.profile.baitId = baitId;
    this.save();
    return true;
  }

  selectBaitByIndex(index) {
    const bait = BAITS[index];
    if (bait) this.buyOrSelectBait(bait.id);
  }

  // --- Casting ---------------------------------------------------------------

  get rodTip() {
    // The rod bends back while charging and bows under fight tension.
    let bend = 0;
    if (this.phase === 'charging') bend = this.power * 26;
    if (this.phase === 'fight' && this.fight) {
      bend = clamp(this.fight.tension / this.lineStrength, 0, 1.2) * 34;
    }
    const angle = (this.angleDeg * Math.PI) / 180;
    const handX = WORLD.anglerX + 26;
    const handY = WORLD.deckY - 62;
    return {
      handX, handY, bend,
      x: handX + Math.cos(angle) * 148 - bend * 0.55,
      y: handY + Math.sin(angle) * 148 + bend * 0.75,
    };
  }

  beginCharge() {
    if (this.screen !== 'play' || this.overlay || this.paused) return;
    if (this.phase !== 'aim') return;
    this.phase = 'charging';
    this.power = 0.08;
    this.chargeDir = 1;
  }

  releaseCast() {
    if (this.phase !== 'charging') return;
    const tip = this.rodTip;
    const angle = (this.angleDeg * Math.PI) / 180;
    const speed = (330 + this.power * 560) * this.castPower;
    this.bobber = {
      x: tip.x, y: tip.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      active: true, sunk: 0,
    };
    this.phase = 'casting';
    this.emit(`cast:${this.power.toFixed(2)}`);
    this.power = 0;
  }

  /** Predicted landing x for the current aim, for the dotted arc. */
  predictedLanding(power) {
    const tip = this.rodTip;
    const angle = (this.angleDeg * Math.PI) / 180;
    const speed = (330 + power * 560) * this.castPower;
    let x = tip.x; let y = tip.y;
    let vx = Math.cos(angle) * speed;
    let vy = Math.sin(angle) * speed;
    const points = [];
    for (let i = 0; i < 90; i++) {
      const dt = 1 / 30;
      vy += 640 * dt;
      vx += this.ocean.windGust * 46 * dt;
      x += vx * dt; y += vy * dt;
      if (i % 3 === 0) points.push({ x, y });
      if (y >= WORLD.surfaceY) break;
    }
    return { points, landingX: clamp(x, 360, 1240) };
  }

  adjustDepth(deltaM) {
    this.targetDepthM = clamp(this.targetDepthM + deltaM, 2, 40);
    if (this.phase === 'waiting' || this.phase === 'bite') {
      // Winch the bait up or let it sink while it fishes.
      this.emit('uiClick');
    }
  }

  adjustAngle(deltaDeg) {
    this.angleDeg = clamp(this.angleDeg + deltaDeg, -56, -12);
  }

  // --- Strike and fight -------------------------------------------------------

  strike() {
    if (this.phase !== 'bite' || !this.interestedFish) return;
    const elapsed = this.biteWindow - this.biteTimer;
    const perfect = elapsed <= 0.38;
    const fish = this.interestedFish;
    fish.setMood('hooked');
    const distanceM = clamp((this.bobber.x - WORLD.pierEndX) / 19, 6, 48);
    this.fight = {
      fish,
      perfect,
      tension: 34,
      distanceM,
      startDistanceM: distanceM,
      stamina: 40 + fish.species.fight * 30 + fish.weightKg * 2,
      maxStamina: 40 + fish.species.fight * 30 + fish.weightKg * 2,
      surgeState: 'calm', // calm | telegraph | surge
      surgeTimer: this.rng.range(1.6, 2.8),
      slackTimer: 0,
      overTimer: 0,
      greenTime: 0,
      fightTime: 0,
      depthM: yToDepth(this.bobber.y),
    };
    this.phase = 'fight';
    this.flash = perfect ? 0.35 : 0.12;
    this.emit(perfect ? 'bitePerfect' : 'bite');
    this.showBanner(
      perfect ? 'PERFECT STRIKE!' : 'HOOKED!',
      `${fish.species.name} — keep the needle in the green`,
      perfect ? '#ffe3a3' : '#7fd4e8', 1.6);
    this.ocean.splash(this.bobber.x, WORLD.surfaceY, 26, 190);
  }

  setReeling(held) {
    this.reeling = held;
  }

  updateFight(dt) {
    const fight = this.fight;
    const fish = fight.fish;
    const s = fish.species;
    fight.fightTime += dt;

    // Surge cycle: calm, a telegraphed shake, then the run.
    fight.surgeTimer -= dt;
    if (fight.surgeTimer <= 0) {
      if (fight.surgeState === 'calm') {
        fight.surgeState = 'telegraph';
        fight.surgeTimer = 0.65;
        this.emit('nibble');
      } else if (fight.surgeState === 'telegraph') {
        fight.surgeState = 'surge';
        fight.surgeTimer = this.rng.range(0.85, 1.35) * (0.7 + s.fight * 0.3);
        this.ocean.splash(fish.x, WORLD.surfaceY, 18, 160);
        this.emit('splash');
      } else {
        fight.surgeState = 'calm';
        fight.surgeTimer = this.rng.range(1.7, 3.1) / (0.6 + s.fight * 0.35);
      }
    }
    const surging = fight.surgeState === 'surge';
    const tired = 1 - (fight.stamina / fight.maxStamina) * 0.45;

    // Tension: reeling loads the line, the fish loads it harder in a surge,
    // and easing off lets it breathe. The green zone is 32–80% of strength.
    const strength = this.lineStrength;
    if (this.reeling) {
      fight.tension += (26 + s.fight * 11) * dt * (surging ? 1.85 : 1);
      const gain = this.reelSpeed * (surging ? 1.3 : 4.6) * (1.15 - s.fight * 0.22);
      fight.distanceM -= Math.max(0.25, gain) * dt;
      const inGreen = fight.tension > strength * 0.32 && fight.tension < strength * 0.8;
      fight.stamina -= (inGreen ? 11 : 6) * dt * (0.8 + this.reelSpeed * 0.25);
      if (inGreen) fight.greenTime += dt;
      this.emit('reel');
      if (fight.tension > strength * 0.78) this.emit(`creak:${(fight.tension / strength).toFixed(2)}`);
    } else {
      fight.tension -= 46 * dt;
      fight.tension += (surging ? 26 * s.fight * tired : 5.5 * s.fight) * dt;
      fight.distanceM += (surging ? 2.2 * s.fight * tired : 0.3) * dt;
      fight.stamina -= 1.7 * dt; // even resting, the hook works
    }
    fight.tension = clamp(fight.tension, 0, strength * 1.25);
    fight.distanceM = clamp(fight.distanceM, 0, 56);

    // Failure edges, with a grace beat so one mistake is a warning.
    if (fight.tension >= strength) {
      fight.overTimer += dt;
      if (fight.overTimer > 0.55) return this.endFight('snap');
    } else {
      fight.overTimer = Math.max(0, fight.overTimer - dt * 2);
    }
    if (fight.tension < strength * 0.13) {
      fight.slackTimer += dt;
      if (fight.slackTimer > 1.25) return this.endFight('slack');
    } else {
      fight.slackTimer = Math.max(0, fight.slackTimer - dt * 2);
    }

    // Pose the fish: closer and higher as you win, thrashing as it tires.
    const targetX = WORLD.pierEndX + fight.distanceM * 19;
    const depthNow = lerp(3.2, fight.depthM, clamp(fight.distanceM / fight.startDistanceM, 0, 1));
    fish.x = lerp(fish.x, clamp(targetX, 330, 1245), clamp(dt * 3.2, 0, 1));
    fish.y = lerp(fish.y, depthToY(depthNow), clamp(dt * 2.4, 0, 1));
    fish.dir = surging ? 1 : (this.reeling ? -1 : fish.dir);
    this.bobber.x = fish.x;
    this.bobber.y = fish.y;
    if (fish.y < WORLD.surfaceY + 46 && this.rng.chance(dt * 1.6)) {
      this.ocean.splash(fish.x, WORLD.surfaceY, 12, 130);
    }

    if (fight.distanceM <= 2.1 || fight.stamina <= 0) {
      // A spent fish still has to be led the last metres to the net.
      if (fight.stamina <= 0) fight.distanceM -= 4.5 * dt;
      if (fight.distanceM <= 2.1) return this.landFish();
    }
  }

  endFight(reason) {
    const fish = this.fight.fish;
    fish.setMood('flee');
    fish.dir = 1;
    if (reason === 'snap') {
      this.emit('snap');
      this.showBanner('LINE SNAPPED!', 'Ease off when it surges — watch the red', '#e88a7f', 2.4);
    } else {
      this.emit('escape');
      this.showBanner('IT SLIPPED THE HOOK', 'Keep some tension on, always', '#e8c87f', 2.4);
    }
    this.ocean.splash(fish.x, WORLD.surfaceY, 22, 170);
    this.fight = null;
    this.interestedFish = null;
    this.bobber.active = false;
    this.phase = 'aim';
    this.interest = 0;
  }

  landFish() {
    const fight = this.fight;
    const fish = fight.fish;
    const s = fish.species;
    const weight = Math.round(fish.weightKg * 100) / 100;
    const coins = Math.max(6, Math.round(
      (s.rarity * 18 + weight * s.value * 0.08) * (fight.perfect ? 1.25 : 1)));
    const cleanRatio = fight.fightTime > 0 ? fight.greenTime / fight.fightTime : 0;
    const score = Math.round(
      s.rarity * 120 + weight * 26 + fight.depthM * 4 +
      (fight.perfect ? 180 : 0) + cleanRatio * 160);
    const entry = this.profile.journal[s.id];
    const isNew = !entry;
    this.profile.journal[s.id] = {
      count: (entry?.count ?? 0) + 1,
      best: Math.max(entry?.best ?? 0, weight),
    };
    this.profile.coins += coins;
    this.profile.score += score;
    this.profile.caughtTotal += 1;
    this.lastCatch = {
      species: s, weight, coins, score, isNew,
      perfect: fight.perfect, depthM: Math.round(fight.depthM),
      cleanRatio, night: this.ocean.isNight,
    };
    this.phase = 'caught';
    this.emit(`catch:${s.rarity}`);
    this.ocean.celebrate(WORLD.pierEndX + 60, WORLD.surfaceY - 70, 26 + s.rarity * 12);
    this.ocean.splash(WORLD.pierEndX + 40, WORLD.surfaceY, 30, 210);

    this.questProgress('catch');
    if (s.rarity >= 3) this.questProgress('rare');
    this.questProgress('coins', coins);
    if (fight.depthM >= 24) this.questProgress('deep');
    if (fight.perfect) this.questProgress('perfect');
    if (isNew) this.questProgress('species');
    this.questProgress('weight', weight);
    if (this.ocean.isNight) this.questProgress('night');

    this.ocean.replace(fish);
    this.fight = null;
    this.interestedFish = null;
    this.bobber.active = false;
    this.interest = 0;
    this.save();
  }

  dismissCatch() {
    if (this.phase !== 'caught') return;
    this.phase = 'aim';
    this.lastCatch = null;
    this.emit('uiClick');
  }

  // --- Main tick ---------------------------------------------------------------

  update(dt) {
    if (this.paused) return;
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
    for (const toast of this.toasts) toast.life -= dt;
    this.toasts = this.toasts.filter((t) => t.life > 0);

    const baitPoint = (this.phase === 'waiting' || this.phase === 'bite')
      ? { x: this.bobber.x, y: this.bobber.y, depthM: yToDepth(this.bobber.y) }
      : null;
    this.ocean.update(dt, baitPoint);
    if (this.ocean.weather.id === 'squall' && this.rng.chance(dt * 0.05)) {
      this.flash = Math.max(this.flash, 0.16);
      this.emit('thunder');
    }
    if (this.screen !== 'play' || this.overlay) return;

    switch (this.phase) {
      case 'charging': {
        this.power += this.chargeDir * dt * 0.85;
        if (this.power >= 1) { this.power = 1; this.chargeDir = -1; }
        if (this.power <= 0.05 && this.chargeDir < 0) { this.power = 0.05; this.chargeDir = 1; }
        break;
      }
      case 'casting': {
        const b = this.bobber;
        b.vy += 640 * dt;
        b.vx += this.ocean.windGust * 46 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= WORLD.surfaceY) {
          b.y = WORLD.surfaceY + 4;
          b.x = clamp(b.x, 362, 1238);
          b.sunk = 0;
          this.phase = 'waiting';
          this.interest = 0;
          this.nibbleCount = 0;
          this.emit('splash');
          this.ocean.splash(b.x, WORLD.surfaceY, 20, 150);
        }
        break;
      }
      case 'waiting': {
        const b = this.bobber;
        const targetY = depthToY(this.targetDepthM);
        b.y = lerp(b.y, targetY, clamp(dt * 1.15, 0, 1));
        b.x += Math.sin(this.time * 0.9) * 3.2 * dt + this.ocean.windGust * 4 * dt;
        b.sunk = clamp(b.sunk + dt, 0, 1);
        this.updateWaiting(dt);
        break;
      }
      case 'bite': {
        this.biteTimer -= dt;
        this.bobber.y += 26 * dt; // the bobber plunges
        if (this.biteTimer <= 0) {
          const fish = this.interestedFish;
          if (fish) { fish.setMood('flee'); fish.dir = 1; }
          this.interestedFish = null;
          this.interest = 0;
          this.phase = 'waiting';
          this.emit('escape');
          this.toast('Too slow — it felt the hook and bolted.', '#e8c87f');
        }
        break;
      }
      case 'fight': {
        this.updateFight(dt);
        break;
      }
      default:
        break;
    }
  }

  updateWaiting(dt) {
    const baitPoint = {
      x: this.bobber.x, y: this.bobber.y, depthM: yToDepth(this.bobber.y),
    };
    const keen = this.ocean.keenestFish(baitPoint, this.baitDef, this.lampLuck);
    if (!keen || keen.appeal < 0.16) {
      this.interest = Math.max(0, this.interest - dt * 0.25);
      if (this.interestedFish && this.interestedFish.mood === 'curious') {
        this.interestedFish.setMood('wander');
      }
      this.interestedFish = null;
      this.waitHint = this.hintForWater(baitPoint.depthM);
      return;
    }
    const fish = keen.fish;
    if (this.interestedFish !== fish) {
      if (this.interestedFish?.mood === 'curious') this.interestedFish.setMood('wander');
      this.interestedFish = fish;
      fish.setMood('curious');
      this.nibbleCount = 0;
    }
    this.waitHint = '';
    const before = this.interest;
    this.interest += dt * (0.07 + keen.appeal * 0.17);
    // Nibbles at rising thresholds telegraph the real bite.
    for (const mark of [0.34, 0.58, 0.8]) {
      if (before < mark && this.interest >= mark) {
        this.nibbleCount += 1;
        this.emit('nibble');
        this.ocean.splash(this.bobber.x, WORLD.surfaceY, 5, 60);
        this.bobber.y += 5;
      }
    }
    if (this.interest >= 1) {
      this.phase = 'bite';
      this.biteTimer = this.biteWindow;
      this.emit('nibble');
      this.ocean.splash(this.bobber.x, WORLD.surfaceY, 16, 140);
    }
  }

  /** A plain-language read of why nothing is biting. */
  hintForWater(depthM) {
    const bait = this.baitDef;
    const matches = Object.values(SPECIES_BY_ID)
      .filter((s) => s.baits.includes(bait.id));
    const nearest = matches.reduce((best, s) =>
      Math.abs(s.depth - depthM) < Math.abs(best.depth - depthM) ? s : best, matches[0]);
    if (!nearest) return 'Nothing down there wants this bait.';
    if (Math.abs(nearest.depth - depthM) > 9) {
      return nearest.depth > depthM
        ? `Too shallow for ${bait.name} — sink toward ${nearest.depth} m.`
        : `Too deep for ${bait.name} — rise toward ${nearest.depth} m.`;
    }
    return this.ocean.isNight
      ? 'The deep is awake. Give it a moment…'
      : 'Quiet water. Dusk and dark bring the bold ones.';
  }

  // --- Screen flow -------------------------------------------------------------

  startGame() {
    this.screen = 'play';
    this.overlay = null;
    this.emit('uiClick');
  }

  toggleOverlay(name) {
    this.overlay = this.overlay === name ? null : name;
    this.emit('uiClick');
    if (this.overlay) this.reeling = false;
  }

  togglePause() {
    if (this.screen !== 'play') return;
    this.paused = !this.paused;
    this.emit('uiClick');
  }
}
