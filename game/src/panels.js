// panels.js — HUD, title, shop, journal, expedition board, trophies, help.
// Buttons register hit rects as they draw: what you see is what you click.
import { BAITS, RARITY, SPECIES, UPGRADES } from './species.js';
import {
  ACHIEVEMENTS, EXPEDITIONS, NIGHTS, PIERS, buildExpedition,
  dailyExpedition, todayStr, verified,
} from './expeditions.js';
import { drawFish, SHAPES } from './fish-art.js';
import { clamp } from './seeded-random.js';

export const INK = '#f4e7c3';
export const DIM = 'rgba(244,231,195,0.72)';
export const LANTERN = '#ffb84d';
const CARD = 'rgba(18,46,68,0.85)';
const EDGE = 'rgba(201,150,46,0.55)';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
/** Rounded card with fill and edge in one call. */
function card(ctx, x, y, w, h, r, fill, edge, width = 1.2) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(6,24,40,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(201,150,46,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 12);
  ctx.strokeStyle = 'rgba(244,231,195,0.16)'; ctx.lineWidth = 1; ctx.stroke();
}
export function text(ctx, str, x, y, {
  size = 16, color = INK, align = 'left', weight = 'normal',
  font = 'Georgia, "Times New Roman", serif', alpha = 1,
} = {}) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y); ctx.restore();
}
/** A clickable button; registers itself for the input handler. */
export function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.hoverId === id;
  const disabled = opts.disabled ?? false;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = disabled ? 'rgba(40,58,74,0.85)'
    : opts.primary ? (hover ? '#ffc46b' : LANTERN)
      : hover ? 'rgba(52,92,120,0.95)' : 'rgba(18,46,68,0.92)';
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#8a5d14' : 'rgba(201,150,46,0.75)';
  ctx.lineWidth = hover && !disabled ? 2.4 : 1.4; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size: opts.size ?? 15, align: 'center',
    color: disabled ? 'rgba(244,231,195,0.4)' : opts.primary ? '#3a2405' : INK,
    weight: opts.primary ? 'bold' : 'normal',
  });
  if (!disabled) state.hitBoxes.push({ id, x, y, w, h });
  return hover;
}
/** Wrap a string to a pixel width; returns the lines. */
export function wrapText(ctx, str, maxWidth, size = 14) {
  ctx.save(); ctx.font = `${size}px Georgia, "Times New Roman", serif`;
  const lines = []; let line = '';
  for (const word of str.split(' ')) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line); line = word;
    } else line = trial;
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
// --- HUD ---
export function drawHud(ctx, state) {
  const p = state.profile; const ocean = state.ocean;
  ctx.fillStyle = 'rgba(4,18,32,0.82)'; ctx.fillRect(0, 0, 1280, 52);
  ctx.fillStyle = 'rgba(201,150,46,0.9)'; ctx.fillRect(0, 52, 1280, 2);
  text(ctx, '🏮 Lantern Deep', 18, 27, { size: 21, weight: 'bold', color: LANTERN });
  const exp = state.expedition; const prog = state.expProgress;
  const stats = [
    `🪙 ${p.coins}`, `★ ${p.score}`, `📖 ${state.journalCount}/${SPECIES.length}`,
    exp ? `🧭 ${prog.caught}/${exp.quota} · ${prog.castsLeft} casts` : '',
    `${ocean.tide.icon} ${ocean.tide.label}`,
    `${ocean.weather.icon} ${ocean.weather.label}`,
    `🕰 ${ocean.clockLabel}`, `🌕 ${Math.round(ocean.moonPhase * 100)}%`,
  ];
  if (p.stats.combo >= 2) stats.push(`🔥 combo ×${p.stats.combo}`);
  let x = 232;
  for (const label of stats) {
    if (!label) continue;
    text(ctx, label, x, 27, { size: 15.5 });
    ctx.font = '15.5px Georgia, serif';
    x += ctx.measureText(label).width + 24;
  }
  drawQuestCard(ctx, state); drawBottomStrip(ctx, state);
  if (state.phase === 'fight' && state.fight) drawTensionGauge(ctx, state);
  if (state.phase === 'caught' && state.lastCatch) drawCatchCard(ctx, state);
  drawBannerAndToasts(ctx, state);
}
/** Active expedition card, top-right under the bar. */
function drawQuestCard(ctx, state) {
  if (state.phase === 'fight') return; // the gauge owns that corner
  const x = 928; const y = 64; const w = 336;
  card(ctx, x, y, w, 118, 12, 'rgba(4,18,32,0.72)', 'rgba(201,150,46,0.5)');
  const exp = state.expedition; const prog = state.expProgress;
  if (!exp || !prog) return;
  text(ctx, `🧭 ${exp.pier.icon} ${exp.pier.name}${prog.daily ? ' · DAILY SEED' : ''}`,
    x + 14, y + 18, { size: 15, weight: 'bold', color: LANTERN });
  text(ctx, `${exp.night.label} · 🌕 ${Math.round(exp.night.moon * 100)}% · ×${exp.multiplier} pay`,
    x + 14, y + 39, { size: 12.5, color: DIM });
  text(ctx, `Land ${exp.quota} incl. ${exp.target.name}: ` +
    `${prog.caught}/${exp.quota} · target ${prog.targetCaught}/1 · ${prog.castsLeft} casts left`,
    x + 14, y + 59, { size: 12.5 });
  text(ctx, `Expeditions done ${state.profile.expeditionsDone.length}/${EXPEDITIONS.length} · X for map`,
    x + 14, y + 78, { size: 12, color: '#7fd4e8' });
  text(ctx, `🏆 ${state.profile.achievements.length}/${ACHIEVEMENTS.length} · ` +
    `📖 ${state.journalCount}/${SPECIES.length} · ` +
    `best combo ×${state.profile.stats.bestCombo}`,
    x + 14, y + 98, { size: 12, color: DIM });
}
/** Bait slots, depth winch, phase hint and panel buttons along the bottom. */
function drawBottomStrip(ctx, state) {
  const p = state.profile;
  ctx.fillStyle = 'rgba(4,18,32,0.86)'; ctx.fillRect(0, 664, 1280, 56);
  ctx.fillStyle = 'rgba(201,150,46,0.9)'; ctx.fillRect(0, 664, 1280, 2);
  BAITS.forEach((bait, i) => { // bait slots, keys 1–8
    const x = 12 + i * 70;
    const owned = p.baitsOwned.includes(bait.id);
    const selected = p.baitId === bait.id;
    card(ctx, x, 672, 64, 40, 9,
      selected ? 'rgba(255,184,77,0.24)' : 'rgba(18,46,68,0.9)',
      selected ? LANTERN : EDGE, selected ? 2.4 : 1.2);
    text(ctx, `${bait.icon} ${bait.name.split(' ')[0]}`, x + 32, 686,
      { size: 11.5, align: 'center', weight: selected ? 'bold' : 'normal' });
    text(ctx, owned ? (selected ? 'rigged' : `key ${i + 1}`) : `${bait.cost} 🪙`,
      x + 32, 702, { size: 11, align: 'center', color: owned ? DIM : LANTERN });
    state.hitBoxes.push({ id: `bait-${i}`, x, y: 672, w: 64, h: 40 });
  });
  const dx = 612; // depth winch
  text(ctx, 'Depth', dx, 681, { size: 12.5, color: DIM, align: 'center' });
  button(ctx, state, 'depth-', dx - 52, 690, 34, 24, '−', { size: 16 });
  text(ctx, `${Math.round(state.targetDepthM)} m`, dx, 703,
    { size: 16, weight: 'bold', align: 'center', color: '#7fd4e8' });
  button(ctx, state, 'depth+', dx + 18, 690, 34, 24, '+', { size: 16 });
  const buttons = [
    ['expedition', '🧭 144 Map', 92], ['shop', '🛒 Shop', 84],
    ['journal', '📖 Journal', 92], ['trophies', '🏆 24', 72],
    ['help', '❓ Help', 80], ['pause', state.paused ? '▶' : '⏸', 44],
    ['mute', p.muted ? '🔇' : '🔊', 44],
  ];
  let bx = 1280 - 12;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const [id, label, w] = buttons[i];
    bx -= w;
    button(ctx, state, id, bx, 674, w, 36, label, { size: 14 });
    bx -= 7;
  }
  if (!state.overlay) { // phase hint as a floating pill above the strip
    const hint = phaseHint(state);
    ctx.font = '14.5px Georgia, serif';
    const w = ctx.measureText(hint).width + 40;
    card(ctx, 640 - w / 2, 626, w, 30, 15, 'rgba(4,18,32,0.78)', EDGE, 1);
    text(ctx, hint, 640, 642, { size: 14.5, align: 'center' });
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
        ? 'It is gathering itself…' : 'Pulse SPACE — keep tension in the green';
    case 'caught': return 'SPACE to cast again';
    default: return '';
  }
}
/** Fight gauge: slack/green/snap zones, stamina, metres to the net. */
function drawTensionGauge(ctx, state) {
  const fight = state.fight; const strength = state.lineStrength;
  const ratio = clamp(fight.tension / strength, 0, 1.18);
  const x = 1186; const y = 128; const w = 34; const h = 392;
  card(ctx, x - 52, y - 58, 138, h + 118, 14,
    'rgba(4,18,32,0.9)', 'rgba(201,150,46,0.65)', 1.4);
  text(ctx, 'TENSION', x + w / 2, y - 40,
    { size: 14, weight: 'bold', align: 'center', color: LANTERN });
  text(ctx, fight.fish.species.name, x + w / 2, y - 19,
    { size: 12.5, align: 'center', color: DIM });
  const zones = [
    [0, 0.13, '#5d74a8'], [0.13, 0.32, '#c9b458'], [0.32, 0.8, '#57b96a'],
    [0.8, 1.0, '#e08a3c'], [1.0, 1.18, '#c0392b'],
  ];
  for (const [from, to, color] of zones) {
    ctx.fillStyle = color; ctx.globalAlpha = 0.5;
    ctx.fillRect(x, y + h - (to / 1.18) * h, w, ((to - from) / 1.18) * h);
    ctx.globalAlpha = 1;
  }
  const fillH = (ratio / 1.18) * h;
  const fillColor = ratio >= 1 ? '#ff5a3c' : ratio >= 0.8 ? '#ffb84d'
    : ratio >= 0.32 ? '#8fe8a0' : ratio >= 0.13 ? '#ffe3a3' : '#9fc4e8';
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, '#3f9ec4'); grad.addColorStop(1, fillColor);
  ctx.fillStyle = grad; ctx.fillRect(x + 3, y + h - fillH, w - 6, fillH);
  const needleY = y + h - fillH;
  ctx.fillStyle = '#fff7e0'; ctx.beginPath();
  ctx.moveTo(x - 8, needleY); ctx.lineTo(x - 1, needleY - 6);
  ctx.lineTo(x - 1, needleY + 6); ctx.closePath(); ctx.fill();
  ctx.fillRect(x - 1, needleY - 1.5, w + 8, 3);
  const zoneLabel = (label, yy, color) => text(ctx, label, x - 12, yy,
    { size: 11.5, align: 'right', color, weight: 'bold' });
  zoneLabel('SNAP', y + 8, '#ff8a76');
  zoneLabel('GREEN', y + h * 0.52, '#8fe8a0');
  zoneLabel('SLACK', y + h - 8, '#9fc4e8');
  const warn = fight.overTimer > 0.05 ? ['⚠ LINE!', '#ff5a3c']
    : fight.slackTimer > 0.05 ? ['⚠ SLACK!', '#9fc4e8']
      : fight.surgeState === 'telegraph' ? ['SURGE…', LANTERN] : null;
  if (warn) {
    text(ctx, warn[0], x + w / 2, y + h + 22,
      { size: 15.5, weight: 'bold', align: 'center', color: warn[1] });
  }
  const sy = y + h + 42; // stamina and distance under the gauge
  text(ctx, 'Fish stamina', x - 40, sy, { size: 12 });
  roundRect(ctx, x - 40, sy + 9, 116, 10, 5);
  ctx.fillStyle = 'rgba(244,231,195,0.18)'; ctx.fill();
  roundRect(ctx, x - 40, sy + 9,
    116 * clamp(fight.stamina / fight.maxStamina, 0, 1), 10, 5);
  ctx.fillStyle = '#e88ab0'; ctx.fill();
  text(ctx, `${fight.distanceM.toFixed(1)} m to the net`, x + w / 2, sy + 34,
    { size: 13.5, align: 'center', weight: 'bold' });
}
/** The landed-fish celebration card. */
function drawCatchCard(ctx, state) {
  const caught = state.lastCatch; const s = caught.species;
  const rarity = RARITY[s.rarity];
  const x = 402; const y = 148; const w = 476; const h = 336;
  panel(ctx, x, y, w, h, 'rgba(8,30,48,0.95)');
  roundRect(ctx, x + w / 2 - 105, y + 18, 210, 34, 17); // rarity ribbon
  ctx.fillStyle = rarity.color; ctx.fill();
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
  drawFish(ctx, { // the fish, large and proud
    species: s, x: x + w / 2, y: y + 138 + Math.sin(state.time * 2.4) * 5,
    dir: 1, scale: fitScale(s, 230, 104), phase: state.time * 5, seed: 42, alpha: 1,
  }, { glow: s.rarity >= 4 });
  text(ctx, s.name, x + w / 2, y + 216, { size: 30, weight: 'bold', align: 'center' });
  text(ctx, s.latin, x + w / 2, y + 242,
    { size: 15, align: 'center', color: DIM, font: 'italic Georgia, serif' });
  const facts = [
    `${caught.weight.toFixed(2)} kg`, `🪙 +${caught.coins}`, `★ +${caught.score}`,
    `🌊 ${caught.depthM} m`, `🎯 ${Math.round(caught.cleanRatio * 100)}% clean fight`,
  ];
  text(ctx, facts.join('   '), x + w / 2, y + 272,
    { size: 16.5, align: 'center', color: '#ffe3a3' });
  button(ctx, state, 'dismiss', x + w / 2 - 130, y + h - 52, 260, 38,
    'Cast again  (SPACE)', { primary: true, size: 16 });
}
function drawBannerAndToasts(ctx, state) {
  if (state.banner) {
    const b = state.banner;
    const alpha = clamp(Math.min(b.life, b.maxLife - b.life + 0.25) / 0.25, 0, 1);
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 16;
    text(ctx, b.text, 640, 118, { size: 44, weight: 'bold', align: 'center', color: b.color });
    text(ctx, b.sub, 640, 152, { size: 17, align: 'center' });
    ctx.restore();
  }
  state.toasts.forEach((toast, i) => {
    ctx.font = '15px Georgia, serif';
    const w = ctx.measureText(toast.text).width + 36;
    ctx.save(); ctx.globalAlpha = clamp(toast.life / 0.6, 0, 1);
    card(ctx, 640 - w / 2, 176 + i * 36, w, 30, 15,
      'rgba(4,18,32,0.85)', 'rgba(201,150,46,0.6)', 1);
    text(ctx, toast.text, 640, 192 + i * 36,
      { size: 15, align: 'center', color: toast.color });
    ctx.restore();
  });
}
// --- Title ---
export function drawTitle(ctx, state) {
  const p = state.profile;
  const grad = ctx.createLinearGradient(0, 0, 760, 0); // vignette for legibility
  grad.addColorStop(0, 'rgba(3,14,26,0.6)');
  grad.addColorStop(1, 'rgba(3,14,26,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, '🏮', 92, 104, { size: 48, align: 'center' });
  ctx.save();
  ctx.shadowColor = 'rgba(255,150,50,0.55)'; ctx.shadowBlur = 34;
  text(ctx, 'LANTERN DEEP', 64, 168, { size: 74, weight: 'bold', color: '#ffe3a3' });
  ctx.restore();
  text(ctx, `${EXPEDITIONS.length} night expeditions · ${SPECIES.length} species · ${PIERS.length} piers`,
    68, 210, { size: 25, weight: 'bold', color: '#bfe6f2' });
  text(ctx, 'Cast into the cross-section sea, strike on the bite,',
    68, 242, { size: 16.5 });
  text(ctx, 'then win the tension fight — reel calm, ease off surging.',
    68, 266, { size: 16.5 });
  const chips = [ // the census, counted from the live tables
    [SPECIES.length, 'SPECIES'], [EXPEDITIONS.length, 'EXPEDITIONS'],
    [PIERS.length, 'PIERS'], [BAITS.length, 'BAITS'],
    [ACHIEVEMENTS.length, 'ACHIEVEMENTS'], ['DAILY', 'SEED CHALLENGE'],
  ];
  chips.forEach(([value, label], i) => {
    const cx = 68 + (i % 3) * 208; const cy = 292 + Math.floor(i / 3) * 66;
    card(ctx, cx, cy, 196, 56, 12, 'rgba(4,18,32,0.82)',
      'rgba(201,150,46,0.8)', 1.6);
    text(ctx, String(value), cx + 98, cy + 21,
      { size: 27, weight: 'bold', align: 'center', color: LANTERN });
    text(ctx, label, cx + 98, cy + 44, { size: 12.5, align: 'center', color: DIM });
  });
  button(ctx, state, 'start', 68, 442, 244, 56, '▶  Start fishing', { primary: true, size: 20 });
  button(ctx, state, 'expedition', 326, 442, 196, 56, '🧭 144 Map', { size: 18 });
  button(ctx, state, 'help', 536, 442, 156, 56, '❓ How to play', { size: 16 });
  text(ctx, 'Aim ↑↓/mouse · hold SPACE, release to cast · SPACE on bite · pulse to reel',
    68, 530, { size: 15, color: DIM });
  text(ctx, '1–8 bait · Q/E depth · X map · B shop · J journal · T trophies · H help',
    68, 556, { size: 15, color: DIM });
  const v = verified(); const daily = dailyExpedition(todayStr());
  text(ctx, `✓ ${v.ok}/${v.checked} expeditions verified playable · pools ${v.minPool}–${v.maxPool} species · ` +
    `today's seed: ${daily.expedition.pier.name}, target ${daily.expedition.target.name}`,
    68, 588, { size: 15, color: '#8fe8a0' });
  if (p.caughtTotal > 0 || p.expeditionsDone.length > 0) {
    text(ctx, `Logbook: ${p.caughtTotal} landed · ${state.journalCount}/${SPECIES.length} species · ` +
      `${p.expeditionsDone.length}/${EXPEDITIONS.length} expeditions · ` +
      `${p.achievements.length}/${ACHIEVEMENTS.length} trophies · 🪙 ${p.coins}`,
      68, 618, { size: 15.5, color: LANTERN });
  }
}
// --- Overlay panels ---
export function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(2,10,20,0.62)'; ctx.fillRect(0, 0, 1280, 720);
  if (state.overlay === 'shop') drawShop(ctx, state);
  else if (state.overlay === 'journal') drawJournal(ctx, state);
  else if (state.overlay === 'expedition') drawExpeditions(ctx, state);
  else if (state.overlay === 'trophies') drawTrophies(ctx, state);
  else if (state.overlay === 'help') drawHelp(ctx, state);
}
function panelHeader(ctx, state, title, subtitle) {
  text(ctx, title, 640, 92, { size: 32, weight: 'bold', align: 'center', color: '#ffe3a3' });
  text(ctx, subtitle, 640, 122, { size: 15.5, align: 'center', color: DIM });
  button(ctx, state, 'close', 1116, 72, 96, 38, '✕ Close', { size: 15 });
}
/** Expedition board: 12 piers left, selected pier's 12 nights as cards.
 * Every card is a real embarkation — weather, tide, moon, target, quota,
 * casts and payout all take effect on the water. */
function drawExpeditions(ctx, state) {
  const p = state.profile; const v = verified(); const sel = state.expSel;
  panel(ctx, 40, 44, 1200, 616);
  panelHeader(ctx, state, `🧭 ${EXPEDITIONS.length} Night Expeditions`,
    `${PIERS.length} piers × ${NIGHTS.length} nights · ✓ ${v.ok}/${v.checked} verified playable · ` +
    `done ${p.expeditionsDone.length}/${EXPEDITIONS.length} · ←→ pier · ↑↓ night · ENTER embark`);
  PIERS.forEach((pier, i) => {
    const y = 146 + i * 36;
    const done = EXPEDITIONS.filter((e) =>
      e.pier.index === i && p.expeditionsDone.includes(e.id)).length;
    card(ctx, 64, y, 304, 31, 9,
      i === sel.pier ? 'rgba(255,184,77,0.22)' : 'rgba(18,46,68,0.8)',
      i === sel.pier ? LANTERN : 'rgba(201,150,46,0.4)',
      i === sel.pier ? 2.2 : 1.1);
    text(ctx, `${pier.icon} ${pier.name}`, 78, y + 16,
      { size: 15, weight: i === sel.pier ? 'bold' : 'normal' });
    text(ctx, `${pier.depth} m · ${done}/12 ✓`, 354, y + 16,
      { size: 12.5, align: 'right', color: done === 12 ? '#8fe8a0' : DIM });
    state.hitBoxes.push({ id: `pier-${i}`, x: 64, y, w: 304, h: 31 });
  });
  NIGHTS.forEach((night, i) => {
    const exp = buildExpedition(sel.pier, i);
    const x = 388 + (i % 3) * 276; const y = 146 + Math.floor(i / 3) * 104;
    const done = p.expeditionsDone.includes(exp.id);
    const active = state.expedition?.id === exp.id;
    card(ctx, x, y, 264, 96, 11,
      i === sel.night ? 'rgba(255,184,77,0.2)' : 'rgba(16,52,78,0.88)',
      i === sel.night ? LANTERN : done ? '#57b96a' : 'rgba(201,150,46,0.45)',
      i === sel.night ? 2.4 : 1.3);
    text(ctx, `${night.weather.icon} ${night.weather.label} · ${night.tide.icon} ${night.tide.label}`,
      x + 14, y + 19, { size: 14.5, weight: 'bold' });
    text(ctx, `🌕 ${Math.round(night.moon * 100)}% moon · pool ${exp.pool.length} species`,
      x + 14, y + 40, { size: 12.5, color: DIM });
    text(ctx, `🎯 ${exp.target.name} ${'★'.repeat(exp.target.rarity)}`,
      x + 14, y + 60, { size: 13.5, color: RARITY[exp.target.rarity].color });
    text(ctx, `land ${exp.quota} in ${exp.casts} casts · ×${exp.multiplier} pay · +${exp.bonus}🪙`,
      x + 14, y + 80, { size: 12.5, color: '#ffe3a3' });
    if (done) text(ctx, '✓ DONE', x + 250, y + 19,
      { size: 12.5, weight: 'bold', align: 'right', color: '#8fe8a0' });
    if (active) text(ctx, '● ACTIVE', x + 250, y + 40,
      { size: 12, weight: 'bold', align: 'right', color: LANTERN });
    state.hitBoxes.push({ id: `night-${i}`, x, y, w: 264, h: 96 });
  });
  const chosen = buildExpedition(sel.pier, sel.night);
  const daily = dailyExpedition(todayStr());
  text(ctx, `${chosen.pier.icon} ${chosen.label} — ${chosen.night.tide.blurb} ` +
    `Target ${chosen.target.name} near ${chosen.target.depth} m, loves ${chosen.target.baits.join(' / ')}.`,
    64, 590, { size: 14.5 });
  button(ctx, state, 'embark', 64, 606, 300, 42,
    `▶ Embark: ${chosen.pier.name}`, { primary: true, size: 16 });
  button(ctx, state, 'embark-daily', 380, 606, 430, 42,
    `📅 Daily seed ${daily.date}: ${daily.expedition.pier.name} · ${daily.expedition.target.name} · ×1.5 bonus`,
    { size: 14.5 });
  text(ctx, 'Tides shift fish ±3 m · moon wakes legends',
    1216, 628, { size: 13, align: 'right', color: DIM });
}
/** The 24 achievements, earned ones lit. */
function drawTrophies(ctx, state) {
  const p = state.profile;
  panel(ctx, 90, 44, 1100, 616);
  panelHeader(ctx, state, `🏆 ${ACHIEVEMENTS.length} Achievements`,
    `${p.achievements.length}/${ACHIEVEMENTS.length} earned · each pays a purse`);
  ACHIEVEMENTS.forEach((ach, i) => {
    const x = 126 + (i % 2) * 540; const y = 146 + Math.floor(i / 2) * 40;
    const got = p.achievements.includes(ach.id);
    card(ctx, x, y, 524, 34, 9,
      got ? 'rgba(255,184,77,0.16)' : 'rgba(18,46,68,0.75)',
      got ? LANTERN : 'rgba(244,231,195,0.18)', got ? 1.8 : 1);
    text(ctx, `${got ? '🏆' : '🔒'} ${ach.name}`, x + 14, y + 18,
      { size: 15, weight: 'bold', color: got ? INK : DIM });
    text(ctx, ach.desc, x + 510, y + 18,
      { size: 13, align: 'right', color: got ? '#ffe3a3' : DIM });
  });
}
function drawShop(ctx, state) {
  const p = state.profile;
  panel(ctx, 96, 58, 1088, 584);
  panelHeader(ctx, state, '🛒 The Harbour Shop',
    `🪙 ${p.coins} · ${UPGRADES.length} gear tracks × ${UPGRADES[0].tiers.length} tiers · ${BAITS.length} baits`);
  UPGRADES.forEach((track, i) => { // upgrade tracks, left
    const y = 152 + i * 104;
    const tier = p.gear[track.id];
    const current = track.tiers[tier]; const next = track.tiers[tier + 1];
    card(ctx, 128, y, 560, 92, 12, 'rgba(18,46,68,0.75)', 'rgba(201,150,46,0.4)');
    text(ctx, `${track.icon} ${track.name}`, 148, y + 24, { size: 19, weight: 'bold' });
    track.tiers.forEach((_, t) => { // tier pips
      ctx.beginPath(); ctx.arc(300 + t * 22, y + 24, 7, 0, Math.PI * 2);
      ctx.fillStyle = t <= tier ? LANTERN : 'rgba(244,231,195,0.22)'; ctx.fill();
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
  text(ctx, `Tackle box — ${BAITS.length} baits (keys 1–8)`, 724, 160,
    { size: 18, weight: 'bold' });
  BAITS.forEach((bait, i) => { // all 8 baits, compact rows
    const y = 176 + i * 56;
    const owned = p.baitsOwned.includes(bait.id);
    const selected = p.baitId === bait.id;
    card(ctx, 724, y, 428, 50, 10,
      selected ? 'rgba(255,184,77,0.16)' : 'rgba(18,46,68,0.75)',
      selected ? LANTERN : 'rgba(201,150,46,0.4)', selected ? 2.2 : 1.2);
    text(ctx, `${i + 1}. ${bait.icon} ${bait.name}`, 740, y + 17,
      { size: 15.5, weight: 'bold' });
    if (bait.glow > 0) {
      text(ctx, `glow ${'●'.repeat(Math.ceil(bait.glow * 3))}`, 1000, y + 17,
        { size: 12, align: 'right', color: '#7fd4e8' });
    }
    text(ctx, bait.blurb, 740, y + 37, { size: 12, color: DIM });
    button(ctx, state, `buybait-${bait.id}`, 1016, y + 8, 122, 34,
      owned ? (selected ? 'Rigged ✓' : 'Rig it') : `Buy ${bait.cost}🪙`,
      { size: 13.5, disabled: !owned && p.coins < bait.cost,
        primary: !owned && p.coins >= bait.cost });
  });
}
function drawJournal(ctx, state) {
  const p = state.profile;
  panel(ctx, 40, 44, 1200, 616);
  panelHeader(ctx, state, `📖 The Night Journal — ${SPECIES.length} Species`,
    `${state.journalCount}/${SPECIES.length} recorded · 4 depth bands · silhouettes are rumours`);
  SPECIES.forEach((s, i) => { // 48 cards, 8 × 6
    const x = 62 + (i % 8) * 147; const y = 140 + Math.floor(i / 8) * 79;
    const entry = p.journal[s.id]; const rarity = RARITY[s.rarity];
    card(ctx, x, y, 141, 74, 10,
      entry ? 'rgba(16,52,78,0.92)' : 'rgba(10,28,44,0.92)',
      entry ? rarity.color : 'rgba(244,231,195,0.2)', entry ? 1.7 : 1);
    drawFish(ctx, {
      species: s, x: x + 70, y: y + 25, dir: 1, scale: fitScale(s, 104, 36),
      phase: state.time * 4 + i, seed: 11 + i * 7, alpha: 1,
    }, { silhouette: !entry });
    text(ctx, entry ? s.name : '???', x + 70, y + 52,
      { size: 11.5, weight: 'bold', align: 'center', color: entry ? INK : DIM });
    text(ctx, entry
      ? `${'★'.repeat(s.rarity)} ~${s.depth} m · ×${entry.count} · ${entry.best.toFixed(1)} kg`
      : `${'★'.repeat(s.rarity)} ~${s.depth} m · ${s.baits[0]}`,
    x + 70, y + 66, { size: 10.5, align: 'center', color: rarity.color });
  });
  text(ctx, `🏆 ${p.achievements.length}/${ACHIEVEMENTS.length} achievements (T) · ` +
    `🧭 ${p.expeditionsDone.length}/${EXPEDITIONS.length} expeditions (X) · ` +
    `${BAITS.length} baits · gear ${UPGRADES.length} tracks × ${UPGRADES[0].tiers.length} tiers`,
  640, 636, { size: 14.5, align: 'center', color: '#ffe3a3' });
}
function drawHelp(ctx, state) {
  panel(ctx, 150, 58, 980, 584);
  panelHeader(ctx, state, '❓ How to fish the Lantern Deep',
    `${EXPEDITIONS.length} expeditions · ${SPECIES.length} species · ${PIERS.length} piers · ${BAITS.length} baits · ${ACHIEVEMENTS.length} achievements · daily seed`);
  const left = [
    ['🧭 Expeditions (X)', `${EXPEDITIONS.length} night expeditions — ${PIERS.length} piers × 12 nights of weather, tide and moon. Land the quota incl. the target inside the cast limit for payout + bonus. Daily seed: same for everyone.`],
    ['🎯 Aim & cast', 'Mouse or ↑↓ aims. Hold SPACE to charge, release to throw. Wind bends the cast; the dotted arc shows the landing.'],
    ['🪱 Bait & depth', 'Keys 1–8 rig bait; Q/E set depth, even while waiting. Shrimp midwater, squid/mussel deep, glowing baits for the abyss. Flood tide lifts fish 3 m, ebb sinks them.'],
  ];
  const right = [
    ['❗ The bite', 'Nibbles ripple the bobber as interest builds. When ❗ shows, strike inside a second — first blink is a PERFECT strike. Landings build a combo; a lost fish breaks it.'],
    ['🧵 The fight', 'Hold SPACE to reel, release to ease off. Keep tension GREEN: red snaps, slack drops the hook. A shaking fish telegraphs a SURGE — stop reeling till it passes.'],
    ['🛒 Coins, gear, trophies', `Shop (B): rod, line, reel, lamp — ${UPGRADES[0].tiers.length} tiers each. Journal (J): ${SPECIES.length} species. Trophies (T): ${ACHIEVEMENTS.length} achievements. Logbook saves itself.`],
  ];
  const drawColumn = (items, x) => {
    let y = 162;
    for (const [title, body] of items) {
      text(ctx, title, x, y, { size: 18, weight: 'bold', color: LANTERN });
      y += 26;
      for (const line of wrapText(ctx, body, 428, 14.5)) {
        text(ctx, line, x, y, { size: 14.5 }); y += 21;
      }
      y += 18;
    }
  };
  drawColumn(left, 190); drawColumn(right, 662);
  text(ctx, 'X map · B shop · J journal · T trophies · H help · P pause · M mute',
    640, 592, { size: 14.5, align: 'center', color: DIM });
  button(ctx, state, 'reset-profile', 640 - 110, 606, 220, 30,
    'Start a fresh logbook', { size: 13 });
}
export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(2,10,20,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 232, 400, 256);
  text(ctx, '⏸ Paused', 640, 292,
    { size: 34, weight: 'bold', align: 'center', color: '#ffe3a3' });
  text(ctx, 'The tide waits. Just this once.', 640, 330,
    { size: 14.5, align: 'center', color: DIM });
  button(ctx, state, 'resume', 520, 362, 240, 48, '▶ Back to the pier',
    { primary: true, size: 17 });
  button(ctx, state, 'help', 520, 422, 240, 42, '❓ How to play', { size: 15.5 });
}
