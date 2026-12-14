// renderer.js — the cross-section sea: lighthouse/pier above, four depth
// bands below, palette keyframed by the clock, beam, lamp, moon glitter.
import { WORLD, depthToY } from './ocean.js';
import { DEPTH_BANDS } from './species.js';
import { drawFish } from './fish-art.js';
import {
  drawHud, drawOverlay, drawPause, drawTitle, roundRect, text, INK, LANTERN,
} from './panels.js';
import { SeededRandom, clamp, lerp } from './seeded-random.js';

/** Sky/water keyframes by hour: [hour, skyTop, skyLow, seaTop, seaDeep]. */
const PALETTES = [
  [17.5, '#2c4a7c', '#f2a65a', '#2e7fa8', '#0b2c4a'],
  [19.2, '#1b2f5e', '#c65d7b', '#22618c', '#082238'],
  [21.0, '#060f2e', '#1d3a63', '#14486e', '#04182c'],
  [4.5, '#060f2e', '#1d3a63', '#14486e', '#04182c'],
  [6.0, '#33507e', '#e88ca0', '#2e7fa8', '#0b2c4a'],
  [7.5, '#5d8fc4', '#f2d8a0', '#3f9ec4', '#103a5c'],
];
function hexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
function mixHex(a, b, t) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(lerp(v, cb[i], t)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** Interpolated palette for a fractional hour (wraps past midnight). */
export function paletteAt(hour) {
  const sorted = [...PALETTES].sort((a, b) => a[0] - b[0]);
  const extended = [...sorted, [sorted[0][0] + 24, ...sorted[0].slice(1)]];
  const h = hour < sorted[0][0] ? hour + 24 : hour;
  let prev = extended[0]; let next = extended[extended.length - 1];
  for (let i = 0; i < extended.length - 1; i++) {
    if (h >= extended[i][0] && h < extended[i + 1][0]) {
      prev = extended[i]; next = extended[i + 1]; break;
    }
  }
  const t = clamp((h - prev[0]) / (next[0] - prev[0]), 0, 1);
  return {
    skyTop: mixHex(prev[1], next[1], t), skyLow: mixHex(prev[2], next[2], t),
    seaTop: mixHex(prev[3], next[3], t), seaDeep: mixHex(prev[4], next[4], t),
  };
}
/** Filled circle / ellipse in one call each. */
function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ell(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    const rng = new SeededRandom(20261213);
    const scatter = (n, make) => Array.from({ length: n }, (_, i) => make(i));
    this.stars = scatter(170, () => ({
      x: rng.range(0, 1280), y: rng.range(4, 238),
      r: rng.range(0.6, 1.9), twinkle: rng.range(0, Math.PI * 2),
    }));
    this.clouds = scatter(7, () => ({
      x: rng.range(0, 1400), y: rng.range(26, 150),
      scale: rng.range(0.7, 1.7), speed: rng.range(2.5, 7),
    }));
    this.kelp = scatter(26, (i) => ({
      x: 350 + i * 36 + rng.range(-12, 12), h: rng.range(46, 128),
      phase: rng.range(0, Math.PI * 2),
      hue: rng.pick(['#1e6b52', '#27805f', '#17573f']),
    }));
    this.rocks = scatter(22, () => ({
      x: rng.range(330, 1270), w: rng.range(26, 92), h: rng.range(12, 38),
    }));
  }
  draw(state) {
    const { ctx } = this;
    state.hitBoxes = [];
    const palette = paletteAt(state.ocean.hour);
    this.drawSky(state, palette); this.drawSea(state, palette);
    this.drawPierAndAngler(state); this.drawLineAndBobber(state);
    this.drawWeather(state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(240,248,255,${clamp(state.flash, 0, 0.5)})`;
      ctx.fillRect(0, 0, 1280, 720);
    }
    const grad = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720); // vignette
    if (state.screen === 'title') {
      drawTitle(ctx, state);
      if (state.overlay) drawOverlay(ctx, state);
    } else {
      drawHud(ctx, state);
      if (state.overlay) drawOverlay(ctx, state);
      if (state.paused && !state.overlay) drawPause(ctx, state);
    }
  }
  // --- Sky ---
  drawSky(state, palette) {
    const { ctx } = this; const ocean = state.ocean;
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD.surfaceY);
    sky.addColorStop(0, palette.skyTop); sky.addColorStop(1, palette.skyLow);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, WORLD.surfaceY + 2);
    if (ocean.darkness > 0.15) { // stars fade in with darkness
      for (const star of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(state.time * 2.2 + star.twinkle);
        ctx.globalAlpha = ocean.darkness * tw;
        disc(ctx, star.x, star.y, star.r, '#eaf4ff');
      }
      ctx.globalAlpha = 1;
    }
    this.drawMoon(state);
    const hour = ocean.hour; // sunset / sunrise warmth on the horizon
    const warmth = hour > 17 && hour < 20 ? 1 - (hour - 17) / 3
      : hour > 5 && hour < 8 ? (hour - 5) / 3 : 0;
    if (warmth > 0) {
      const sx = hour < 12 ? 1120 : 760;
      const glow = ctx.createRadialGradient(sx, WORLD.surfaceY, 10, sx, WORLD.surfaceY, 430);
      glow.addColorStop(0, `rgba(255,170,80,${0.55 * warmth})`);
      glow.addColorStop(0.4, `rgba(255,120,90,${0.22 * warmth})`);
      glow.addColorStop(1, 'rgba(255,120,90,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 1280, WORLD.surfaceY + 60);
    }
    const cloudColor = ocean.darkness > 0.6
      ? 'rgba(24,38,66,0.38)' : 'rgba(255,214,190,0.42)';
    for (const cloud of this.clouds) { // drifting clouds, lit from below
      const cx = ((cloud.x + state.time * cloud.speed *
        (1 + ocean.windGust)) % 1500) - 110;
      const s = cloud.scale;
      ell(ctx, cx, cloud.y, 58 * s, 15 * s, cloudColor);
      ell(ctx, cx + 36 * s, cloud.y + 4, 42 * s, 12 * s, cloudColor);
      ell(ctx, cx - 30 * s, cloud.y - 6 * s, 36 * s, 12 * s, cloudColor);
    }
    ctx.fillStyle = ocean.darkness > 0.6 ? '#0a1e38' : '#33506e'; // headland
    ctx.beginPath(); ctx.moveTo(880, WORLD.surfaceY);
    ctx.quadraticCurveTo(1010, 178, 1120, 214);
    ctx.quadraticCurveTo(1210, 238, 1280, 228);
    ctx.lineTo(1280, WORLD.surfaceY); ctx.closePath(); ctx.fill();
    this.drawBoat(state, 1086, WORLD.surfaceY - 4);
    this.drawLighthouse(state);
  }
  drawMoon(state) {
    const { ctx } = this; const ocean = state.ocean;
    if (ocean.darkness < 0.25) return;
    const mx = 1052; const my = 92; const r = 34;
    const halo = ctx.createRadialGradient(mx, my, r * 0.5, mx, my, r * 3.4);
    halo.addColorStop(0, `rgba(240,246,255,${0.4 * ocean.darkness})`);
    halo.addColorStop(1, 'rgba(240,246,255,0)');
    disc(ctx, mx, my, r * 3.4, halo);
    disc(ctx, mx, my, r, '#f2f0e2');
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.clip();
    for (const [cx, cy, cr] of [[-12, -8, 7], [10, 12, 5], [16, -16, 4], [-4, 18, 4]]) {
      disc(ctx, mx + cx, my + cy, cr, 'rgba(160,170,190,0.5)');
    }
    disc(ctx, mx - ocean.moonPhase * r * 2, my - 4, r * 0.96, 'rgba(10,22,48,0.88)');
    ctx.restore();
  }
  drawBoat(state, x, y) {
    const { ctx } = this;
    ctx.save(); ctx.translate(x, y + Math.sin(state.time * 1.1) * 2.4);
    ctx.rotate(Math.sin(state.time * 0.9) * 0.03);
    ctx.fillStyle = '#1c2f47'; ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.lineTo(36, 0); ctx.lineTo(24, 11); ctx.lineTo(-22, 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1c2f47'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52); ctx.stroke();
    ctx.fillStyle = state.ocean.darkness > 0.6 ? '#8fa8c4' : '#f4e7c3';
    ctx.beginPath(); // two sails
    ctx.moveTo(3, -50); ctx.lineTo(3, -6); ctx.lineTo(30, -6);
    ctx.moveTo(-3, -44); ctx.lineTo(-3, -6); ctx.lineTo(-24, -6);
    ctx.closePath(); ctx.fill();
    const lamp = ctx.createRadialGradient(12, -4, 0, 12, -4, 26);
    lamp.addColorStop(0, 'rgba(255,190,90,0.9)');
    lamp.addColorStop(1, 'rgba(255,190,90,0)');
    disc(ctx, 12, -4, 26, lamp);
    ctx.restore();
  }
  drawLighthouse(state) {
    const { ctx } = this; const ocean = state.ocean;
    const x = 78; const baseY = WORLD.surfaceY + 6; const topY = 66;
    ctx.fillStyle = '#22364e'; ctx.beginPath(); // rocky islet
    ctx.moveTo(6, baseY + 16);
    ctx.quadraticCurveTo(50, baseY - 14, 96, baseY - 4);
    ctx.quadraticCurveTo(138, baseY + 4, 150, baseY + 18);
    ctx.closePath(); ctx.fill();
    const tower = (y0, y1, w0, w1, color) => { // tapered, harbour-red bands
      ctx.fillStyle = color; ctx.beginPath();
      ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0);
      ctx.lineTo(x + w1, y1); ctx.lineTo(x - w1, y1);
      ctx.closePath(); ctx.fill();
    };
    tower(baseY, topY + 44, 27, 19, '#e8e2d2');
    tower(baseY - 34, baseY - 72, 25, 23, '#b8433a');
    tower(baseY - 104, baseY - 140, 22, 20.5, '#b8433a');
    ctx.fillStyle = '#1c2f47'; // gallery and lamp room
    ctx.fillRect(x - 24, topY + 34, 48, 8);
    ctx.fillRect(x - 15, topY + 6, 30, 30);
    ctx.beginPath();
    ctx.moveTo(x - 19, topY + 8); ctx.lineTo(x, topY - 14); ctx.lineTo(x + 19, topY + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a'; // windows
    ctx.fillRect(x - 4, baseY - 92, 8, 12);
    ctx.fillRect(x - 4, baseY - 160, 8, 12);
    const beamAngle = Math.sin(state.time * 0.32) * 0.5 + 0.12; // sweeping beam
    const lampY = topY + 21;
    const ex = x + Math.cos(beamAngle) * 980;
    const ey = lampY + Math.sin(beamAngle) * 980 * 0.42;
    const beam = ctx.createLinearGradient(x, lampY, ex, ey);
    beam.addColorStop(0, `rgba(255,224,150,${0.1 + ocean.darkness * 0.3})`);
    beam.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = beam; ctx.beginPath();
    ctx.moveTo(x, lampY); ctx.lineTo(ex, ey - 56); ctx.lineTo(ex, ey + 56);
    ctx.closePath(); ctx.fill();
    const lampGlow = ctx.createRadialGradient(x, lampY, 0, x, lampY, 54);
    lampGlow.addColorStop(0, 'rgba(255,230,160,0.95)');
    lampGlow.addColorStop(1, 'rgba(255,230,160,0)');
    disc(ctx, x, lampY, 54, lampGlow);
    disc(ctx, x, lampY, 8, '#fff3c8');
  }
  // --- Sea ---
  drawSea(state, palette) {
    const { ctx } = this; const ocean = state.ocean;
    const sea = ctx.createLinearGradient(0, WORLD.surfaceY, 0, 720);
    sea.addColorStop(0, palette.seaTop);
    sea.addColorStop(0.45, mixHex(palette.seaTop, palette.seaDeep, 0.55));
    sea.addColorStop(1, palette.seaDeep);
    ctx.fillStyle = sea;
    ctx.fillRect(0, WORLD.surfaceY, 1280, 720 - WORLD.surfaceY);
    ctx.save(); // god-rays slanting from the bright surface
    ctx.globalAlpha = 0.06 + (1 - ocean.darkness) * 0.08;
    ctx.fillStyle = '#cfeeff';
    for (let i = 0; i < 6; i++) {
      const rx = 420 + i * 150 + Math.sin(state.time * 0.24 + i) * 22;
      ctx.beginPath();
      ctx.moveTo(rx, WORLD.surfaceY); ctx.lineTo(rx + 54, WORLD.surfaceY);
      ctx.lineTo(rx + 150, 660); ctx.lineTo(rx + 40, 660);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (ocean.darkness > 0.3) { // moon glitter column
      ctx.save(); ctx.fillStyle = '#e8f2ff';
      for (let i = 0; i < 42; i++) {
        const gy = WORLD.surfaceY + 8 + i * 9;
        const gx = 1052 + Math.sin(i * 12.9898 + Math.floor(state.time * 2)) * (14 + i * 2.6);
        ctx.globalAlpha = ocean.darkness * 0.5 * (1 - i / 46);
        ctx.fillRect(gx - 9, gy, 18, 2.2);
      }
      ctx.restore();
    }
    this.drawDepthBands(state); this.drawSeabed(state);
    for (const mote of ocean.plankton) { // bioluminescent plankton
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 1.7 + mote.phase);
      ctx.globalAlpha = (0.16 + ocean.darkness * 0.6) * pulse;
      disc(ctx, mote.x + Math.sin(state.time * 0.5 + mote.phase) * 7,
        mote.y + Math.cos(state.time * 0.4 + mote.phase) * 5, mote.r, '#8fe8ff');
    }
    ctx.globalAlpha = 1;
    const sorted = [...ocean.fish].sort((a, b) => a.y - b.y); // deepest first
    for (const fish of sorted) {
      const depthFade = clamp(1.08 - (fish.depthM / 46) * 0.42, 0.62, 1);
      drawFish(ctx, { ...fish, alpha: depthFade });
    }
    this.drawParticles(state); this.drawSurface(state);
  }
  drawDepthBands(state) {
    const { ctx } = this;
    ctx.save(); ctx.setLineDash([7, 9]);
    ctx.strokeStyle = 'rgba(190,230,248,0.22)'; ctx.lineWidth = 1.2;
    for (const band of DEPTH_BANDS.slice(1)) {
      const y = depthToY(band.min);
      ctx.beginPath(); ctx.moveTo(318, y); ctx.lineTo(1272, y); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const band of DEPTH_BANDS) {
      const y = depthToY((band.min + Math.min(band.max, 42)) / 2);
      text(ctx, band.label, 1268, y,
        { size: 12, align: 'right', color: band.tint, alpha: 0.85 });
    }
    if (state.screen === 'play' &&
        ['aim', 'charging', 'waiting', 'bite'].includes(state.phase)) {
      const y = depthToY(state.targetDepthM); // target-depth marker
      ctx.setLineDash([3, 7]); ctx.strokeStyle = 'rgba(255,184,77,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(318, y); ctx.lineTo(1120, y); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `🎯 ${Math.round(state.targetDepthM)} m`, 330, y - 12,
        { size: 13, color: LANTERN, weight: 'bold' });
    }
    ctx.restore();
  }
  drawSeabed(state) {
    const { ctx } = this; const dark = state.ocean.darkness > 0.6;
    ctx.fillStyle = dark ? '#14304a' : '#8a7a58';
    ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(0, WORLD.floorY + 8);
    for (let x = 0; x <= 1280; x += 80) {
      ctx.quadraticCurveTo(x + 40, WORLD.floorY - 6 + Math.sin(x * 0.05) * 7,
        x + 80, WORLD.floorY + 4);
    }
    ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
    for (const rock of this.rocks) {
      ctx.fillStyle = dark ? '#1d405c' : '#5d6b74';
      ctx.beginPath();
      ctx.ellipse(rock.x, WORLD.floorY + 8, rock.w / 2, rock.h / 2, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(52,38,26,0.9)'; ctx.lineWidth = 7; // wreck ribcage
    for (let i = 0; i < 5; i++) {
      const x = 760 + i * 44;
      ctx.beginPath(); ctx.moveTo(x, WORLD.floorY + 10);
      ctx.quadraticCurveTo(x + 8, WORLD.floorY - 74 + i * 6,
        x + 34, WORLD.floorY - 58 + i * 8);
      ctx.stroke();
    }
    ctx.lineWidth = 9; ctx.beginPath();
    ctx.moveTo(742, WORLD.floorY + 12);
    ctx.quadraticCurveTo(850, WORLD.floorY - 26, 972, WORLD.floorY + 8);
    ctx.stroke();
    for (const strand of this.kelp) { // kelp forest swaying in the current
      const sway = Math.sin(state.time * 0.9 + strand.phase) * 13;
      ctx.strokeStyle = strand.hue; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(strand.x, WORLD.floorY + 10);
      ctx.bezierCurveTo(strand.x + sway * 0.4, WORLD.floorY - strand.h * 0.4,
        strand.x - sway * 0.6, WORLD.floorY - strand.h * 0.75,
        strand.x + sway, WORLD.floorY - strand.h);
      ctx.stroke();
      for (let i = 1; i <= 3; i++) { // kelp leaves
        ell(ctx, strand.x + sway * (i / 4) + (i % 2 ? 9 : -9),
          WORLD.floorY - (strand.h * i) / 3.4, 10, 4.5, strand.hue);
      }
    }
    for (const [cx, color] of [[520, '#e88a7f'], [1160, '#e8a0c0'], [430, '#f0b49a']]) {
      ctx.strokeStyle = color; ctx.lineWidth = 3.4; // coral fans
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(cx, WORLD.floorY + 8);
        ctx.quadraticCurveTo(cx + i * 9, WORLD.floorY - 26, cx + i * 15,
          WORLD.floorY - 40 - Math.abs(3 - Math.abs(i)) * 6);
        ctx.stroke();
      }
    }
  }
  drawSurface(state) {
    const { ctx } = this; const ocean = state.ocean;
    const chop = 1 + ocean.weather.wind * 2.4;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const y = WORLD.surfaceY +
        Math.sin(x * 0.045 + state.time * 2.1) * 2.2 * chop +
        Math.sin(x * 0.013 - state.time * 1.2) * 2.6;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(220,246,255,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.lineTo(1280, WORLD.surfaceY + 14); ctx.lineTo(0, WORLD.surfaceY + 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(190,235,255,0.16)'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; // foam sparkles
    for (let i = 0; i < 26; i++) {
      const x = (i * 173 + Math.floor(state.time * 1.4) * 61) % 1280;
      const y = WORLD.surfaceY + Math.sin(x * 0.045 + state.time * 2.1) * 2.2 * chop;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(i * 7 + state.time * 2));
      ctx.fillRect(x, y - 1, 7, 1.8);
    }
    ctx.globalAlpha = 1;
  }
  drawParticles(state) {
    const { ctx } = this;
    for (const p of state.ocean.particles) {
      const alpha = clamp(p.life / (p.maxLife ?? 1), 0, 1);
      ctx.save(); ctx.globalAlpha = alpha;
      if (p.ring) {
        const grow = (1 - alpha) * 46;
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r + grow, (p.r + grow) * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        if (p.spark) { ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
        disc(ctx, p.x, p.y, p.r, p.color);
      }
      ctx.restore();
    }
  }
  // --- Pier, angler, line ---
  drawPierAndAngler(state) {
    const { ctx } = this; const deckY = WORLD.deckY;
    for (const px of [36, 128, 220, 296]) { // posts down into the water
      ctx.fillStyle = '#3a2a1c'; ctx.fillRect(px, deckY, 15, 190);
      ctx.fillStyle = 'rgba(30,90,80,0.55)'; ctx.fillRect(px, deckY + 120, 15, 70);
    }
    ctx.strokeStyle = '#2e2115'; ctx.lineWidth = 8; // cross braces
    ctx.beginPath();
    ctx.moveTo(44, deckY + 130); ctx.lineTo(220, deckY + 24);
    ctx.moveTo(228, deckY + 130); ctx.lineTo(300, deckY + 30);
    ctx.stroke();
    ctx.fillStyle = '#6b4a2c'; // deck planks
    ctx.fillRect(0, deckY - 12, WORLD.pierEndX + 14, 14);
    ctx.fillStyle = '#7d5836';
    for (let x = 2; x < WORLD.pierEndX + 10; x += 34) ctx.fillRect(x, deckY - 12, 30, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, deckY + 2, WORLD.pierEndX + 14, 4);
    ctx.strokeStyle = '#4c3620'; ctx.lineWidth = 5; // railing
    ctx.beginPath(); ctx.moveTo(8, deckY - 58); ctx.lineTo(150, deckY - 58); ctx.stroke();
    for (const px of [14, 62, 110, 146]) {
      ctx.beginPath(); ctx.moveTo(px, deckY - 12); ctx.lineTo(px, deckY - 58); ctx.stroke();
    }
    ctx.fillStyle = '#7d5836'; ctx.fillRect(24, deckY - 44, 44, 32); // crate
    ctx.strokeStyle = '#54391e'; ctx.lineWidth = 2.4;
    ctx.strokeRect(24, deckY - 44, 44, 32);
    ctx.beginPath();
    ctx.moveTo(24, deckY - 44); ctx.lineTo(68, deckY - 12);
    ctx.moveTo(68, deckY - 44); ctx.lineTo(24, deckY - 12);
    ctx.stroke();
    ctx.fillStyle = '#8a94a0'; ctx.beginPath(); // bucket
    ctx.moveTo(252, deckY - 34); ctx.lineTo(286, deckY - 34);
    ctx.lineTo(281, deckY - 12); ctx.lineTo(257, deckY - 12);
    ctx.closePath(); ctx.fill();
    const lampTier = state.profile.gear.lamp; // pier lamp, halo grows per tier
    const lampX = 300; const lampY = deckY - 118;
    ctx.strokeStyle = '#22303e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(lampX, deckY - 12); ctx.lineTo(lampX, lampY); ctx.stroke();
    const haloR = 86 + lampTier * 52;
    const halo = ctx.createRadialGradient(lampX, lampY, 4, lampX, lampY, haloR);
    halo.addColorStop(0, `rgba(255,190,90,${0.5 + lampTier * 0.1})`);
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    disc(ctx, lampX, lampY, haloR, halo);
    ctx.fillStyle = '#22303e'; ctx.beginPath();
    ctx.moveTo(lampX - 13, lampY - 12); ctx.lineTo(lampX, lampY - 26);
    ctx.lineTo(lampX + 13, lampY - 12);
    ctx.closePath(); ctx.fill();
    roundRect(ctx, lampX - 10, lampY - 12, 20, 24, 4);
    ctx.fillStyle = '#ffd98a'; ctx.fill();
    ctx.strokeStyle = '#22303e'; ctx.lineWidth = 2.4; ctx.stroke();
    this.drawAngler(state);
  }
  drawAngler(state) {
    const { ctx } = this;
    const x = WORLD.anglerX; const deckY = WORLD.deckY - 12;
    const lean = state.phase === 'charging' ? -state.power * 7
      : state.phase === 'fight' ? clamp(state.fight.tension / 14, 0, 9) : 0;
    const bob = Math.sin(state.time * 1.6) * 1.6;
    ctx.save(); ctx.translate(x + lean, deckY + bob);
    ctx.fillStyle = '#26313c'; // legs and boots
    ctx.fillRect(-13, -44, 11, 44); ctx.fillRect(4, -44, 11, 44);
    ctx.fillStyle = '#141c24';
    ctx.fillRect(-16, -7, 17, 7); ctx.fillRect(2, -7, 19, 7);
    const coat = ctx.createLinearGradient(0, -112, 0, -36); // yellow raincoat
    coat.addColorStop(0, '#f2b63c'); coat.addColorStop(1, '#d98a24');
    ctx.fillStyle = coat; ctx.beginPath();
    ctx.moveTo(-17, -36);
    ctx.quadraticCurveTo(-20, -84, -12, -108);
    ctx.lineTo(14, -108);
    ctx.quadraticCurveTo(21, -80, 18, -36);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5d14'; ctx.fillRect(-17, -58, 35, 6); // belt
    ctx.strokeStyle = 'rgba(120,74,10,0.7)'; ctx.lineWidth = 2;
    ctx.strokeRect(4, -48, 11, 10); // pocket
    const flutter = Math.sin(state.time * 6) * 4 - state.ocean.windGust * 12;
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); // red scarf in the sea wind
    ctx.moveTo(-6, -106);
    ctx.quadraticCurveTo(-30, -100 + flutter, -40, -84 + flutter * 1.6);
    ctx.quadraticCurveTo(-24, -86, -8, -94);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-11, -112, 24, 10);
    disc(ctx, 2, -122, 13, '#e8b48c'); // head
    ctx.fillStyle = '#e8e2d2'; ctx.beginPath(); // beard
    ctx.arc(6, -113, 10, 0.15, Math.PI - 0.4);
    ctx.quadraticCurveTo(2, -100, -4, -112); ctx.fill();
    disc(ctx, 8, -124, 2.1, '#10222f'); // eye
    ell(ctx, 0, -133, 21, 6, '#d98a24'); // sou'wester hat
    ctx.beginPath(); ctx.arc(0, -134, 13, Math.PI, 0); ctx.fill();
    const tip = state.rodTip; // arms to the rod grip
    const handLocalX = tip.handX - x - lean;
    const handLocalY = tip.handY - deckY - bob;
    ctx.strokeStyle = '#e8a52c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -98);
    ctx.quadraticCurveTo(24, -84, handLocalX, handLocalY); ctx.stroke();
    ctx.strokeStyle = '#c9851f';
    ctx.beginPath(); ctx.moveTo(4, -88);
    ctx.quadraticCurveTo(18, -72, handLocalX - 8, handLocalY + 9); ctx.stroke();
    disc(ctx, handLocalX, handLocalY, 6, '#e8b48c');
    ctx.restore();
    const midX = (tip.handX + tip.x) / 2; // rod: bent curve grip to tip
    const midY = (tip.handY + tip.y) / 2 - 9 + tip.bend * 0.35;
    ctx.strokeStyle = '#4c3620'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tip.handX - 26, tip.handY + 13);
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(244,231,195,0.5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tip.handX - 26, tip.handY + 11);
    ctx.quadraticCurveTo(midX, midY - 2, tip.x, tip.y - 1); ctx.stroke();
    for (const t of [0.35, 0.6, 0.85]) { // brass rod guides
      const gx = (1 - t) * (1 - t) * (tip.handX - 26) + 2 * (1 - t) * t * midX + t * t * tip.x;
      const gy = (1 - t) * (1 - t) * (tip.handY + 13) + 2 * (1 - t) * t * midY + t * t * tip.y;
      disc(ctx, gx, gy + 4, 3, '#c9962e');
    }
    disc(ctx, tip.handX - 4, tip.handY + 12, 9, '#8a94a0'); // reel
    ctx.strokeStyle = '#4c5866'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tip.handX - 4, tip.handY + 12, 9, 0, Math.PI * 2); ctx.stroke();
    const crank = state.phase === 'fight' && state.reeling ? state.time * 14 : 0.8;
    ctx.beginPath();
    ctx.moveTo(tip.handX - 4, tip.handY + 12);
    ctx.lineTo(tip.handX - 4 + Math.cos(crank) * 13, tip.handY + 12 + Math.sin(crank) * 13);
    ctx.stroke();
  }
  drawLineAndBobber(state) {
    const { ctx } = this;
    if (state.screen !== 'play') return;
    const tip = state.rodTip; const b = state.bobber;
    const line = (x0, y0, cx, cy, x1, y1, style, width) => {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
    };
    if (state.phase === 'aim' || state.phase === 'charging') {
      const sway = Math.sin(state.time * 2.3) * 7; // bait dangles, swaying
      const bx = tip.x + sway; const by = tip.y + 42;
      line(tip.x, tip.y, tip.x + sway * 0.4, tip.y + 26, bx, by,
        'rgba(240,248,255,0.75)', 1.4);
      this.drawBait(state, bx, by); this.drawAimGuide(state);
      return;
    }
    if (!b.active && state.phase !== 'fight') return;
    if (state.phase === 'casting') {
      line(tip.x, tip.y, (tip.x + b.x) / 2, Math.min(tip.y, b.y) - 26, b.x, b.y,
        'rgba(240,248,255,0.8)', 1.4);
      this.drawBait(state, b.x, b.y);
      return;
    }
    if (state.phase === 'waiting' || state.phase === 'bite') {
      const floatY = WORLD.surfaceY + Math.sin(state.time * 2.6) * 2.4 -
        (state.phase === 'bite' ? 9 : state.interest * 4);
      line(tip.x, tip.y, (tip.x + b.x) / 2, Math.max(tip.y, floatY) + 34,
        b.x, floatY, 'rgba(240,248,255,0.85)', 1.5);
      ctx.strokeStyle = 'rgba(200,238,255,0.55)';
      ctx.beginPath(); ctx.moveTo(b.x, floatY); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (state.interest > 0.04) { // interest ring tightening round the float
        ctx.strokeStyle = state.phase === 'bite' ? '#ff5a3c' : 'rgba(255,184,77,0.85)';
        ctx.lineWidth = 3; ctx.beginPath();
        ctx.arc(b.x, floatY, 17, -Math.PI / 2,
          -Math.PI / 2 + Math.min(1, state.interest) * Math.PI * 2);
        ctx.stroke();
      }
      disc(ctx, b.x, floatY, 8, '#e8e2d2'); // red-and-white float
      ctx.fillStyle = '#c0392b';
      ctx.beginPath(); ctx.arc(b.x, floatY, 8, Math.PI, 0); ctx.fill();
      ctx.fillRect(b.x - 1.6, floatY - 17, 3.2, 10);
      disc(ctx, b.x, floatY - 18, 3.6, '#c0392b');
      this.drawBait(state, b.x, b.y);
      if (state.phase === 'bite') {
        const pulse = 1 + Math.sin(state.time * 18) * 0.14;
        ctx.save(); ctx.translate(b.x, floatY - 58); ctx.scale(pulse, pulse);
        ctx.shadowColor = 'rgba(255,90,60,0.9)'; ctx.shadowBlur = 18;
        text(ctx, '❗', 0, 0, { size: 46, align: 'center' });
        ctx.restore();
        const frac = clamp(state.biteTimer / state.biteWindow, 0, 1);
        roundRect(ctx, b.x - 44, floatY - 96, 88, 10, 5);
        ctx.fillStyle = 'rgba(4,18,32,0.8)'; ctx.fill();
        roundRect(ctx, b.x - 44, floatY - 96, 88 * frac, 10, 5);
        ctx.fillStyle = frac > 0.66 ? '#ffe3a3' : '#ff8a5a'; ctx.fill();
      } else if (state.nibbleCount > 0 && state.interest > 0.3) {
        text(ctx, '· · ·', b.x, floatY - 40,
          { size: 22, align: 'center', color: 'rgba(255,227,163,0.9)' });
      }
      return;
    }
    if (state.phase === 'fight' && state.fight) {
      const fish = state.fight.fish;
      const ratio = clamp(state.fight.tension / state.lineStrength, 0, 1.2);
      const jitter = ratio > 0.8 ? (Math.random() - 0.5) * 3.4 : 0;
      const mouthX = fish.x + fish.dir * 30 * fish.scale;
      line(tip.x, tip.y, (tip.x + mouthX) / 2,
        (tip.y + fish.y) / 2 + (1 - ratio) * 42 + jitter, mouthX, fish.y,
        ratio >= 1 ? 'rgba(255,110,80,0.95)' : 'rgba(240,248,255,0.92)', 1.8);
      if (state.fight.surgeState === 'telegraph') {
        text(ctx, '💢', fish.x, fish.y - 52 * fish.scale, { size: 30, align: 'center' });
      }
    }
  }
  /** The rigged bait: hook, morsel, and its glow if it has one. */
  drawBait(state, x, y) {
    const { ctx } = this; const bait = state.baitDef;
    if (bait.glow > 0) {
      const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 30 + bait.glow * 46);
      glow.addColorStop(0, `rgba(255,214,140,${0.75 * pulse})`);
      glow.addColorStop(1, 'rgba(255,214,140,0)');
      disc(ctx, x, y, 30 + bait.glow * 46, glow);
    }
    text(ctx, bait.icon, x, y + 1, { size: 19, align: 'center' });
    ctx.strokeStyle = 'rgba(220,232,240,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 5, y + 9, 5.5, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
  }
  /** Dotted cast arc, landing ring and the sweeping power gauge. */
  drawAimGuide(state) {
    const { ctx } = this;
    const previewPower = state.phase === 'charging' ? state.power : 0.62;
    const { points, landingX } = state.predictedLanding(previewPower);
    ctx.save();
    points.forEach((p, i) => {
      ctx.globalAlpha = 0.25 + (i / points.length) * 0.6;
      disc(ctx, p.x, p.y, 3, '#ffe3a3');
    });
    ctx.globalAlpha = 0.9; ctx.strokeStyle = LANTERN; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(landingX, WORLD.surfaceY + 4,
      22 + Math.sin(state.time * 5) * 3, 6, 0, 0, Math.PI * 2);
    ctx.stroke(); ctx.restore();
    text(ctx, `${Math.max(0, Math.round((landingX - WORLD.pierEndX) / 19))} m out`,
      landingX, WORLD.surfaceY - 22,
      { size: 13.5, align: 'center', color: LANTERN, weight: 'bold' });
    if (state.phase === 'charging') { // power gauge; gold is the sweet spot
      const cx = WORLD.anglerX + 164; const cy = WORLD.deckY - 128; const r = 47;
      ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(4,18,32,0.75)';
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
      const zones = [[0, 0.45, '#3f9ec4'], [0.45, 0.78, '#57b96a'], [0.78, 1, '#e08a3c']];
      for (const [from, to, color] of zones) {
        ctx.strokeStyle = color; ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI * (0.95 + from * 1.1), Math.PI * (0.95 + to * 1.1));
        ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * (0.95 + state.power * 1.1));
      ctx.stroke();
      text(ctx, 'POWER', cx, cy + 16,
        { size: 13, weight: 'bold', align: 'center', color: INK });
      text(ctx, `${Math.round(state.power * 100)}%`, cx, cy + 36,
        { size: 17, weight: 'bold', align: 'center', color: LANTERN });
    }
  }
  drawWeather(state) {
    const { ctx } = this; const rain = state.ocean.weather.rain;
    if (rain <= 0) return;
    ctx.strokeStyle = `rgba(190,225,250,${0.28 + rain * 0.3})`;
    ctx.lineWidth = 1.6;
    const count = Math.floor(rain * 130);
    const slant = state.ocean.windGust * 14;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i * 197.3;
      const x = (seed + state.time * (60 + slant * 6)) % 1320 - 20;
      const y = (seed * 1.7 + state.time * 560) % (WORLD.surfaceY + 30);
      ctx.moveTo(x, y); ctx.lineTo(x - slant, y + 17);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,246,255,0.4)'; ctx.lineWidth = 1.2; // rain rings
    for (let i = 0; i < count / 3; i++) {
      const x = (i * 311 + Math.floor(state.time * 3) * 97) % 1280;
      ctx.beginPath();
      ctx.ellipse(x, WORLD.surfaceY + 4, 7, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
