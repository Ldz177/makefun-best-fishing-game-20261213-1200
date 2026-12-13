// panels.js — HUD, title, shop, journal, help and celebration cards.
//
// Everything the player reads or clicks lives here: the top harbour bar,
// the tackle strip along the bottom, the tension gauge during a fight, and
// the three overlay panels. Buttons register their rectangles into
// state.hitBoxes as they draw, so input handling stays a simple lookup and
// what you see is exactly what you can click.

import { BAITS, RARITY, SPECIES, UPGRADES } from './species.js';
import { drawFish, SHAPES } from './fish-art.js';
import { clamp } from './seeded-random.js';

export const INK = '#f4e7c3';
export const DIM = 'rgba(244,231,195,0.72)';
export const BRASS = '#c9962e';
export const LANTERN = '#ffb84d';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(6,24,40,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(201,150,46,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 12);
  ctx.strokeStyle = 'rgba(244,231,195,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function text(ctx, str, x, y, {
  size = 16, color = INK, align = 'left', weight = 'normal',
  font = 'Georgia, "Times New Roman", serif', alpha = 1,
} = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** A clickable button; registers itself for the input handler. */
export function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.hoverId === id;
  const disabled = opts.disabled ?? false;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = disabled
    ? 'rgba(40,58,74,0.85)'
    : opts.primary
      ? (hover ? '#ffc46b' : LANTERN)
      : hover ? 'rgba(52,92,120,0.95)' : 'rgba(18,46,68,0.92)';
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#8a5d14' : 'rgba(201,150,46,0.75)';
  ctx.lineWidth = hover && !disabled ? 2.4 : 1.4;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size: opts.size ?? 15,
    color: disabled ? 'rgba(244,231,195,0.4)' : opts.primary ? '#3a2405' : INK,
    align: 'center',
    weight: opts.primary ? 'bold' : 'normal',
  });
  if (!disabled) state.hitBoxes.push({ id, x, y, w, h });
  return hover;
}

/** Wrap a string to a pixel width; returns the lines. */
export function wrapText(ctx, str, maxWidth, size = 14) {
  ctx.save();
  ctx.font = `${size}px Georgia, "Times New Roman", serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

/** Scale that fits a species' silhouette into a card box. */
export function fitScale(species, maxW, maxH) {
  const shape = SHAPES[species.pattern] ?? SHAPES.plain;
  let scale = Math.min(maxW / (66 * shape.len), maxH / (66 * shape.hgt));
  if (species.pattern === 'jelly') scale *= 0.62; // tentacles hang below
  return clamp(scale, 0.35, 2.6);
}

// --- HUD -------------------------------------------------------------------

export function drawHud(ctx, state) {
  const p = state.profile;
  const ocean = state.ocean;
  // Top harbour bar.
  ctx.fillStyle = 'rgba(4,18,32,0.82)';
  ctx.fillRect(0, 0, 1280, 52);
  ctx.fillStyle = 'rgba(201,150,46,0.9)';
  ctx.fillRect(0, 52, 1280, 2);
  text(ctx, '🏮 Lantern Deep', 18, 27, { size: 21, weight: 'bold', color: LANTERN });
  const stats = [
    [`🪙 ${p.coins}`, 'coins'],
    [`★ ${p.score}`, 'score'],
    [`🐟 ${p.caughtTotal} landed`, ''],
    [`📖 ${state.journalCount}/12 species`, ''],
    [`🕰 ${ocean.clockLabel}`, ocean.isNight ? 'night' : 'dusk'],
    [`${ocean.weather.icon} ${ocean.weather.label}`, ''],
    [`🌕 ${Math.round(ocean.moonPhase * 100)}% moon`, ''],
  ];
  let x = 238;
  for (const [label] of stats) {
    text(ctx, label, x, 27, { size: 16.5 });
    ctx.font = '16.5px Georgia, serif';
    x += ctx.measureText(label).width + 30;
  }
  if (p.bestScore > 0) {
    text(ctx, `best ★ ${Math.max(p.bestScore, p.score)}`, 1262, 27,
      { size: 14, color: DIM, align: 'right' });
  }

  drawQuestCard(ctx, state);
  drawBottomStrip(ctx, state);
  if (state.phase === 'fight' && state.fight) drawTensionGauge(ctx, state);
  if (state.phase === 'caught' && state.lastCatch) drawCatchCard(ctx, state);
  drawBannerAndToasts(ctx, state);
}

/** The three harbour quests, top-right under the bar. */
function drawQuestCard(ctx, state) {
  if (state.phase === 'fight') return; // the gauge owns that corner
  const x = 958; const y = 64; const w = 306; const h = 104;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = 'rgba(4,18,32,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,150,46,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, '⚓ Harbour quests', x + 14, y + 17, { size: 14.5, weight: 'bold', color: LANTERN });
  state.profile.quests.forEach((quest, i) => {
    const qy = y + 42 + i * 21;
    const shown = quest.kind === 'weight'
      ? `${quest.progress.toFixed(1)}/${quest.target} kg`
      : `${Math.min(quest.progress, quest.target)}/${quest.target}`;
    text(ctx, `• ${quest.label}`, x + 14, qy, { size: 13.5 });
    text(ctx, `${shown} · ${quest.reward}🪙`, x + w - 12, qy,
      { size: 13, color: DIM, align: 'right' });
  });
}

/** Bait slots, depth winch, phase hint and panel buttons along the bottom. */
function drawBottomStrip(ctx, state) {
  const p = state.profile;
  ctx.fillStyle = 'rgba(4,18,32,0.86)';
  ctx.fillRect(0, 664, 1280, 56);
  ctx.fillStyle = 'rgba(201,150,46,0.9)';
  ctx.fillRect(0, 664, 1280, 2);

  // Bait slots (keys 1–4).
  BAITS.forEach((bait, i) => {
    const x = 14 + i * 118;
    const owned = p.baitsOwned.includes(bait.id);
    const selected = p.baitId === bait.id;
    roundRect(ctx, x, 672, 110, 40, 9);
    ctx.fillStyle = selected ? 'rgba(255,184,77,0.24)' : 'rgba(18,46,68,0.9)';
    ctx.fill();
    ctx.strokeStyle = selected ? LANTERN : 'rgba(201,150,46,0.55)';
    ctx.lineWidth = selected ? 2.4 : 1.2;
    ctx.stroke();
    text(ctx, `${bait.icon} ${bait.name.split(' ')[0]}`, x + 55, 686,
      { size: 13.5, align: 'center', weight: selected ? 'bold' : 'normal' });
    text(ctx, owned ? (selected ? 'rigged' : `key ${i + 1}`) : `${bait.cost} 🪙`,
      x + 55, 702, { size: 11.5, align: 'center', color: owned ? DIM : LANTERN });
    state.hitBoxes.push({ id: `bait-${i}`, x, y: 672, w: 110, h: 40 });
  });

  // Depth winch.
  const dx = 548;
  text(ctx, 'Depth', dx, 681, { size: 12.5, color: DIM, align: 'center' });
  button(ctx, state, 'depth-', dx - 52, 690, 34, 24, '−', { size: 16 });
  text(ctx, `${Math.round(state.targetDepthM)} m`, dx, 703,
    { size: 16, weight: 'bold', align: 'center', color: '#7fd4e8' });
  button(ctx, state, 'depth+', dx + 18, 690, 34, 24, '+', { size: 16 });

  // Phase hint, centre.
  text(ctx, phaseHint(state), 724, 692, { size: 14.5, align: 'center', color: INK });

  // Panel buttons.
  const buttons = [
    ['shop', '🛒 Shop'], ['journal', '📖 Journal'], ['help', '❓ Help'],
    ['pause', state.paused ? '▶ Resume' : '⏸ Pause'],
    ['mute', p.muted ? '🔇' : '🔊'],
  ];
  let bx = 1280 - 14;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const [id, label] = buttons[i];
    const w = id === 'mute' ? 44 : 96;
    bx -= w;
    button(ctx, state, id, bx, 674, w, 36, label, { size: 14.5 });
    bx -= 8;
  }
}

/** One plain instruction for whatever the angler should do next. */
export function phaseHint(state) {
  switch (state.phase) {
    case 'aim': return 'Aim ↑↓ · hold SPACE to charge';
    case 'charging': return 'Release SPACE to cast!';
    case 'casting': return 'Away she goes…';
    case 'waiting': return state.waitHint || 'Something is circling the bait…';
    case 'bite': return '❗ BITE — strike with SPACE!';
    case 'fight': return state.fight?.surgeState === 'surge'
      ? '⚠ SURGE — ease off!'
      : state.fight?.surgeState === 'telegraph'
        ? 'It is gathering itself…'
        : 'Pulse SPACE — keep tension in the green';
    case 'caught': return 'SPACE to cast again';
    default: return '';
  }
}

/**
 * The fight gauge: a vertical tension bar with slack / green / snap zones,
 * the fish's stamina, and the metres left to the net.
 */
function drawTensionGauge(ctx, state) {
  const fight = state.fight;
  const strength = state.lineStrength;
  const ratio = clamp(fight.tension / strength, 0, 1.18);
  const x = 1186; const y = 128; const w = 34; const h = 392;

  roundRect(ctx, x - 52, y - 58, 138, h + 118, 14);
  ctx.fillStyle = 'rgba(4,18,32,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,150,46,0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, 'TENSION', x + w / 2, y - 40,
    { size: 14, weight: 'bold', align: 'center', color: LANTERN });
  text(ctx, fight.fish.species.name, x + w / 2, y - 19,
    { size: 12.5, align: 'center', color: DIM });

  // Zones: slack (bottom), green (middle), danger, snap (top).
  const zones = [
    [0, 0.13, '#5d74a8'], [0.13, 0.32, '#c9b458'], [0.32, 0.8, '#57b96a'],
    [0.8, 1.0, '#e08a3c'], [1.0, 1.18, '#c0392b'],
  ];
  for (const [from, to, color] of zones) {
    const zy = y + h - (to / 1.18) * h;
    const zh = ((to - from) / 1.18) * h;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x, zy, w, zh);
    ctx.globalAlpha = 1;
  }
  // Fill up to the current tension.
  const fillH = (ratio / 1.18) * h;
  const fillColor = ratio >= 1 ? '#ff5a3c' : ratio >= 0.8 ? '#ffb84d'
    : ratio >= 0.32 ? '#8fe8a0' : ratio >= 0.13 ? '#ffe3a3' : '#9fc4e8';
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#3f9ec4');
  grad.addColorStop(1, fillColor);
  ctx.fillStyle = grad;
  ctx.fillRect(x + 3, y + h - fillH, w - 6, fillH);
  // Needle.
  const needleY = y + h - fillH;
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.moveTo(x - 8, needleY);
  ctx.lineTo(x - 1, needleY - 6);
  ctx.lineTo(x - 1, needleY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 1, needleY - 1.5, w + 8, 3);

  text(ctx, 'SNAP', x - 12, y + 8, { size: 11.5, align: 'right', color: '#ff8a76', weight: 'bold' });
  text(ctx, 'GREEN', x - 12, y + h * 0.52, { size: 11.5, align: 'right', color: '#8fe8a0', weight: 'bold' });
  text(ctx, 'SLACK', x - 12, y + h - 8, { size: 11.5, align: 'right', color: '#9fc4e8', weight: 'bold' });

  // Warnings that pulse as the grace timers run down.
  if (fight.overTimer > 0.05) {
    text(ctx, '⚠ LINE!', x + w / 2, y + h + 22,
      { size: 16, weight: 'bold', align: 'center', color: '#ff5a3c' });
  } else if (fight.slackTimer > 0.05) {
    text(ctx, '⚠ SLACK!', x + w / 2, y + h + 22,
      { size: 16, weight: 'bold', align: 'center', color: '#9fc4e8' });
  } else if (fight.surgeState === 'telegraph') {
    text(ctx, 'SURGE…', x + w / 2, y + h + 22,
      { size: 15, weight: 'bold', align: 'center', color: LANTERN });
  }

  // Stamina and distance under the gauge.
  const sy = y + h + 42;
  text(ctx, 'Fish stamina', x - 40, sy, { size: 12, color: INK });
  roundRect(ctx, x - 40, sy + 9, 116, 10, 5);
  ctx.fillStyle = 'rgba(244,231,195,0.18)';
  ctx.fill();
  roundRect(ctx, x - 40, sy + 9, 116 * clamp(fight.stamina / fight.maxStamina, 0, 1), 10, 5);
  ctx.fillStyle = '#e88ab0';
  ctx.fill();
  text(ctx, `${fight.distanceM.toFixed(1)} m to the net`, x + w / 2, sy + 34,
    { size: 13.5, align: 'center', weight: 'bold' });
}

/** The landed-fish celebration card. */
function drawCatchCard(ctx, state) {
  const caught = state.lastCatch;
  const s = caught.species;
  const rarity = RARITY[s.rarity];
  const x = 402; const y = 148; const w = 476; const h = 336;
  panel(ctx, x, y, w, h, 'rgba(8,30,48,0.95)');
  // Rarity ribbon.
  roundRect(ctx, x + w / 2 - 105, y + 18, 210, 34, 17);
  ctx.fillStyle = rarity.color;
  ctx.fill();
  text(ctx, `${'★'.repeat(s.rarity)} ${rarity.label.toUpperCase()} ${'★'.repeat(s.rarity)}`,
    x + w / 2, y + 36, { size: 16, weight: 'bold', align: 'center', color: '#14283c' });
  if (caught.isNew) {
    text(ctx, '✦ NEW SPECIES ✦', x + w - 20, y + 36,
      { size: 11.5, weight: 'bold', align: 'right', color: LANTERN });
  }
  if (caught.perfect) {
    text(ctx, 'PERFECT STRIKE', x + 20, y + 36,
      { size: 11.5, weight: 'bold', color: '#ffe3a3' });
  }
  // The fish itself, large and proud.
  const bob = Math.sin(state.time * 2.4) * 5;
  drawFish(ctx, {
    species: s, x: x + w / 2, y: y + 138 + bob, dir: 1,
    scale: fitScale(s, 230, 104),
    phase: state.time * 5, seed: 42, alpha: 1,
  }, { glow: s.rarity >= 4 });
  text(ctx, s.name, x + w / 2, y + 216, { size: 30, weight: 'bold', align: 'center' });
  text(ctx, s.latin, x + w / 2, y + 242,
    { size: 15, align: 'center', color: DIM, font: 'italic Georgia, serif' });
  const facts = [
    `${caught.weight.toFixed(2)} kg`,
    `🪙 +${caught.coins}`,
    `★ +${caught.score}`,
    `🌊 ${caught.depthM} m`,
    `🎯 ${Math.round(caught.cleanRatio * 100)}% clean fight`,
  ];
  text(ctx, facts.join('   '), x + w / 2, y + 272, { size: 16.5, align: 'center', color: '#ffe3a3' });
  button(ctx, state, 'dismiss', x + w / 2 - 130, y + h - 52, 260, 38,
    'Cast again  (SPACE)', { primary: true, size: 16 });
}

function drawBannerAndToasts(ctx, state) {
  if (state.banner) {
    const b = state.banner;
    const alpha = clamp(Math.min(b.life, b.maxLife - b.life + 0.25) / 0.25, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 16;
    text(ctx, b.text, 640, 118, { size: 44, weight: 'bold', align: 'center', color: b.color });
    text(ctx, b.sub, 640, 152, { size: 17, align: 'center', color: INK });
    ctx.restore();
  }
  state.toasts.forEach((toast, i) => {
    const alpha = clamp(toast.life / 0.6, 0, 1);
    ctx.font = '15px Georgia, serif';
    const w = ctx.measureText(toast.text).width + 36;
    const x = 640 - w / 2;
    const y = 176 + i * 36;
    ctx.save();
    ctx.globalAlpha = alpha;
    roundRect(ctx, x, y, w, 30, 15);
    ctx.fillStyle = 'rgba(4,18,32,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,150,46,0.6)';
    ctx.stroke();
    text(ctx, toast.text, 640, y + 16, { size: 15, align: 'center', color: toast.color });
    ctx.restore();
  });
}

// --- Title -------------------------------------------------------------------

export function drawTitle(ctx, state) {
  const p = state.profile;
  // Soft vignette so the title reads over the living scene.
  const grad = ctx.createLinearGradient(0, 0, 760, 0);
  grad.addColorStop(0, 'rgba(3,14,26,0.6)');
  grad.addColorStop(1, 'rgba(3,14,26,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);

  text(ctx, '🏮', 92, 128, { size: 54, align: 'center' });
  ctx.save();
  ctx.shadowColor = 'rgba(255,150,50,0.55)';
  ctx.shadowBlur = 34;
  text(ctx, 'LANTERN DEEP', 64, 196, { size: 76, weight: 'bold', color: '#ffe3a3' });
  ctx.restore();
  text(ctx, 'Night fishing off the lighthouse pier', 68, 240,
    { size: 24, color: '#bfe6f2', font: 'italic Georgia, serif' });
  const lines = [
    'Cast into the cross-section of the sea. Choose your bait and depth,',
    'watch the fish decide, strike on the bite — then win the tension',
    'fight: reel in the calm, ease off in the surge, never let it slack.',
    'Twelve species haunt four depth bands, from dusk sardines to the',
    'glowing abyss. Fill the journal. Mind the moon.',
  ];
  lines.forEach((line, i) => text(ctx, line, 68, 282 + i * 26, { size: 17, color: INK }));

  button(ctx, state, 'start', 68, 442, 300, 56, '▶  Start fishing', { primary: true, size: 21 });
  button(ctx, state, 'help', 384, 442, 170, 56, '❓ How to play', { size: 17 });
  text(ctx, 'Aim ↑↓ / mouse · hold SPACE to charge, release to cast · SPACE on the bite · pulse SPACE to reel',
    68, 532, { size: 15, color: DIM });
  text(ctx, '1–4 bait · Q/E depth · B shop · J journal · H help · P pause · M mute',
    68, 558, { size: 15, color: DIM });
  if (p.caughtTotal > 0 || p.bestScore > 0) {
    text(ctx, `Logbook: ${p.caughtTotal} landed · ${state.journalCount}/12 species · best ★ ${Math.max(p.bestScore, p.score)} · 🪙 ${p.coins}`,
      68, 596, { size: 16, color: LANTERN });
  }
}

// --- Overlay panels ------------------------------------------------------------

export function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(2,10,20,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  if (state.overlay === 'shop') drawShop(ctx, state);
  else if (state.overlay === 'journal') drawJournal(ctx, state);
  else if (state.overlay === 'help') drawHelp(ctx, state);
}

function panelHeader(ctx, state, title, subtitle) {
  text(ctx, title, 640, 92, { size: 32, weight: 'bold', align: 'center', color: '#ffe3a3' });
  text(ctx, subtitle, 640, 122, { size: 15.5, align: 'center', color: DIM });
  button(ctx, state, 'close', 1116, 72, 96, 38, '✕ Close', { size: 15 });
}

function drawShop(ctx, state) {
  const p = state.profile;
  panel(ctx, 96, 58, 1088, 584);
  panelHeader(ctx, state, '🛒 The Harbour Shop',
    `Coins in purse: 🪙 ${p.coins} — better gear, bolder fish`);
  // Upgrade tracks, left.
  UPGRADES.forEach((track, i) => {
    const y = 152 + i * 104;
    const tier = p.gear[track.id];
    const current = track.tiers[tier];
    const next = track.tiers[tier + 1];
    roundRect(ctx, 128, y, 560, 92, 12);
    ctx.fillStyle = 'rgba(18,46,68,0.75)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,150,46,0.4)';
    ctx.stroke();
    text(ctx, `${track.icon} ${track.name}`, 148, y + 24, { size: 19, weight: 'bold' });
    // Tier pips.
    track.tiers.forEach((_, t) => {
      ctx.beginPath();
      ctx.arc(300 + t * 22, y + 24, 7, 0, Math.PI * 2);
      ctx.fillStyle = t <= tier ? LANTERN : 'rgba(244,231,195,0.22)';
      ctx.fill();
    });
    text(ctx, current.name, 148, y + 52, { size: 15.5, color: '#bfe6f2' });
    text(ctx, current.blurb, 148, y + 74, { size: 13.5, color: DIM });
    if (next) {
      button(ctx, state, `buy-${track.id}`, 500, y + 22, 168, 48,
        `⬆ ${next.name.split(' ')[0]} · ${next.cost}🪙`,
        { size: 14.5, disabled: p.coins < next.cost, primary: p.coins >= next.cost });
      text(ctx, next.blurb, 584, y + 82, { size: 12, color: DIM, align: 'center' });
    } else {
      text(ctx, '★ finest in the harbour', 584, y + 46,
        { size: 14.5, align: 'center', color: LANTERN });
    }
  });
  // Baits, right.
  text(ctx, 'Tackle box', 724, 168, { size: 19, weight: 'bold' });
  BAITS.forEach((bait, i) => {
    const y = 188 + i * 104;
    const owned = p.baitsOwned.includes(bait.id);
    const selected = p.baitId === bait.id;
    roundRect(ctx, 724, y, 428, 92, 12);
    ctx.fillStyle = selected ? 'rgba(255,184,77,0.16)' : 'rgba(18,46,68,0.75)';
    ctx.fill();
    ctx.strokeStyle = selected ? LANTERN : 'rgba(201,150,46,0.4)';
    ctx.lineWidth = selected ? 2.2 : 1.2;
    ctx.stroke();
    text(ctx, `${bait.icon} ${bait.name}`, 744, y + 26, { size: 18, weight: 'bold' });
    if (bait.glow > 0) {
      text(ctx, `glow ${'●'.repeat(Math.ceil(bait.glow * 3))}`, 992, y + 26,
        { size: 13, align: 'right', color: '#7fd4e8' });
    }
    wrapText(ctx, bait.blurb, 250, 13.5).forEach((line, li) => {
      text(ctx, line, 744, y + 54 + li * 18, { size: 13.5, color: DIM });
    });
    button(ctx, state, `buybait-${bait.id}`, 1006, y + 26, 126, 42,
      owned ? (selected ? 'Rigged ✓' : 'Rig it') : `Buy ${bait.cost}🪙`,
      { size: 14.5, disabled: !owned && p.coins < bait.cost, primary: !owned && p.coins >= bait.cost });
  });
  text(ctx, 'Sell nothing — the harbour pays on the pier, the moment you land a fish.',
    640, 622, { size: 14, align: 'center', color: DIM });
}

function drawJournal(ctx, state) {
  const p = state.profile;
  panel(ctx, 64, 58, 1152, 584);
  panelHeader(ctx, state, '📖 The Night Journal',
    `${state.journalCount} of 12 species recorded — silhouettes are still rumours`);
  SPECIES.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 92 + col * 278;
    const y = 146 + row * 158;
    const entry = p.journal[s.id];
    const rarity = RARITY[s.rarity];
    roundRect(ctx, x, y, 262, 144, 12);
    ctx.fillStyle = entry ? 'rgba(16,52,78,0.9)' : 'rgba(10,28,44,0.9)';
    ctx.fill();
    ctx.strokeStyle = entry ? rarity.color : 'rgba(244,231,195,0.22)';
    ctx.lineWidth = entry ? 1.8 : 1.1;
    ctx.stroke();
    drawFish(ctx, {
      species: s, x: x + 131, y: y + 46, dir: 1,
      scale: fitScale(s, 168, 62),
      phase: state.time * 4 + i, seed: 11 + i * 7, alpha: 1,
    }, { silhouette: !entry });
    text(ctx, entry ? s.name : '???', x + 131, y + 92,
      { size: 16.5, weight: 'bold', align: 'center', color: entry ? INK : DIM });
    text(ctx, `${'★'.repeat(s.rarity)} ${rarity.label} · ~${s.depth} m`,
      x + 131, y + 112, { size: 12.5, align: 'center', color: rarity.color });
    if (entry) {
      text(ctx, `landed ×${entry.count} · best ${entry.best.toFixed(2)} kg`,
        x + 131, y + 130, { size: 12, align: 'center', color: DIM });
    } else {
      wrapText(ctx, s.hint, 238, 11).slice(0, 2).forEach((line, li) => {
        text(ctx, line, x + 131, y + 124 + li * 14,
          { size: 11, align: 'center', color: DIM });
      });
    }
  });
}

function drawHelp(ctx, state) {
  panel(ctx, 150, 58, 980, 584);
  panelHeader(ctx, state, '❓ How to fish the Lantern Deep',
    'Dusk to dawn, one pier, twelve species, one very patient lighthouse');
  const left = [
    ['🎯 Aim & cast', 'Mouse or ↑↓ sets the angle. Hold SPACE (or mouse) to charge — the power needle sweeps — release to throw. Wind bends the cast; the dotted arc shows where she will land.'],
    ['🪱 Bait & depth', 'Keys 1–4 rig a bait; Q/E (or the winch) set depth, even while waiting. Match both to the fish: shrimp midwater, squid deep, the Lantern Lure for the abyss.'],
    ['❗ The bite', 'Nibbles ripple the bobber as interest builds. When it plunges and ❗ shows, strike with SPACE inside a second — the first blink is a PERFECT strike, worth bonus coins.'],
  ];
  const right = [
    ['🧵 The fight', 'Hold SPACE to reel, release to ease off. Keep tension in the GREEN: red snaps the line, slack drops the hook. Fish telegraph a SURGE by shaking — stop reeling until it passes, then gain line while it rests.'],
    ['🌙 Night & weather', 'Darkness wakes the deep species; a near-full moon tempts the Moon Koi to the surface. Rain and squalls make fish bold but bend your cast.'],
    ['🛒 Coins & quests', 'Every landed fish pays coins and score. Spend them in the shop (B) on rod, line, reel and lamp; harbour quests pay extra. Your logbook saves itself.'],
  ];
  const drawColumn = (items, x) => {
    let y = 162;
    for (const [title, body] of items) {
      text(ctx, title, x, y, { size: 18, weight: 'bold', color: LANTERN });
      y += 26;
      for (const line of wrapText(ctx, body, 428, 14.5)) {
        text(ctx, line, x, y, { size: 14.5, color: INK });
        y += 21;
      }
      y += 18;
    }
  };
  drawColumn(left, 190);
  drawColumn(right, 662);
  text(ctx, 'P pause · M mute · B shop · J journal · H help · progress saves in your browser',
    640, 592, { size: 14.5, align: 'center', color: DIM });
  button(ctx, state, 'reset-profile', 640 - 110, 606, 220, 30,
    'Start a fresh logbook', { size: 13 });
}

export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(2,10,20,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 232, 400, 256);
  text(ctx, '⏸ Paused', 640, 292, { size: 34, weight: 'bold', align: 'center', color: '#ffe3a3' });
  text(ctx, 'The tide waits for no one. Well — just this once.', 640, 330,
    { size: 14.5, align: 'center', color: DIM });
  button(ctx, state, 'resume', 520, 362, 240, 48, '▶ Back to the pier', { primary: true, size: 17 });
  button(ctx, state, 'help', 520, 422, 240, 42, '❓ How to play', { size: 15.5 });
}
