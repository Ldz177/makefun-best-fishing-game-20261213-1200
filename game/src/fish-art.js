// fish-art.js — painting twelve species with canvas paths.
//
// One parametric fish painter serves the whole catalogue: body proportions,
// tail, fins and markings come from the species' pattern tag, so a sardine
// and a coelacanth share a skeleton but never a silhouette. The same
// painter draws the journal cards (silhouetted until first caught) and the
// catch celebration, which keeps the field guide honest.

import { clamp } from './seeded-random.js';

/** Body proportions per pattern: length/height multipliers and tail size. */
export const SHAPES = {
  plain: { len: 1, hgt: 0.42, tail: 0.34 },
  tiger: { len: 1.08, hgt: 0.4, tail: 0.36 },
  spots: { len: 0.82, hgt: 0.78, tail: 0.24 }, // puffer: nearly round
  bands: { len: 1, hgt: 0.48, tail: 0.34 },
  jelly: { len: 0.8, hgt: 0.8, tail: 0 },
  eel: { len: 2.1, hgt: 0.3, tail: 0.2 },
  glow: { len: 0.95, hgt: 0.46, tail: 0.32 },
  angler: { len: 0.95, hgt: 0.72, tail: 0.26 },
  ribbon: { len: 2.05, hgt: 0.34, tail: 0.12 },
  koi: { len: 1.1, hgt: 0.5, tail: 0.44 },
  lobed: { len: 1.25, hgt: 0.52, tail: 0.3 },
};

/**
 * Draw one fish centred at (x, y), facing `dir` (1 right, -1 left).
 * `fish` needs species, scale, phase and seed; `opts.silhouette` paints a
 * journal mystery, `opts.glow` forces the bioluminescent halo.
 */
export function drawFish(ctx, fish, opts = {}) {
  const s = fish.species;
  const shape = SHAPES[s.pattern] ?? SHAPES.plain;
  const len = 66 * fish.scale * shape.len;
  const hgt = 66 * fish.scale * shape.hgt;
  const wag = Math.sin(fish.phase) * 0.16;
  const body = opts.silhouette ? '#16324a' : s.body;
  const belly = opts.silhouette ? '#1d405c' : s.belly;
  const fin = opts.silhouette ? '#122a3f' : s.fin;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(fish.dir, 1);
  if (fish.alpha !== undefined) ctx.globalAlpha = clamp(fish.alpha, 0, 1);
  if (opts.tilt) ctx.rotate(opts.tilt);

  // Bioluminescent halo for the deep species (and the Moon Koi).
  const glowing = !opts.silhouette &&
    (opts.glow || s.pattern === 'glow' || s.pattern === 'angler' || s.pattern === 'koi');
  if (glowing) {
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.95);
    const tint = s.pattern === 'koi' ? '255,214,140' : '110,220,255';
    halo.addColorStop(0, `rgba(${tint},0.34)`);
    halo.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  if (s.pattern === 'jelly') {
    drawJelly(ctx, len, hgt, body, belly, fish.phase, opts.silhouette);
    ctx.restore();
    return;
  }

  // Tail fin, wagging with the swim phase.
  const tailX = -len / 2;
  const tailLen = len * shape.tail;
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(tailX + 4, 0);
  ctx.quadraticCurveTo(
    tailX - tailLen * 0.6, -hgt * 0.62 + wag * hgt,
    tailX - tailLen, -hgt * (s.pattern === 'koi' ? 0.95 : 0.72) + wag * hgt * 1.6);
  ctx.quadraticCurveTo(tailX - tailLen * 0.55, wag * hgt * 1.2, tailX - tailLen,
    hgt * (s.pattern === 'koi' ? 0.95 : 0.72) + wag * hgt * 1.6);
  ctx.quadraticCurveTo(tailX - tailLen * 0.6, hgt * 0.62 + wag * hgt, tailX + 4, 0);
  ctx.fill();

  // Dorsal fin (the oarfish wears a red crest instead).
  ctx.beginPath();
  if (s.pattern === 'ribbon') {
    ctx.fillStyle = opts.silhouette ? fin : '#c0392b';
    for (let i = 0; i < 5; i++) {
      const fx = len * 0.32 - i * len * 0.11;
      ctx.moveTo(fx, -hgt * 0.42);
      ctx.quadraticCurveTo(fx - 3, -hgt * (1.15 - i * 0.13), fx - len * 0.07, -hgt * 0.4);
    }
  } else if (s.pattern !== 'eel') {
    ctx.moveTo(len * 0.16, -hgt * 0.46);
    ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.95, -len * 0.3, -hgt * 0.42);
    ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.34, len * 0.16, -hgt * 0.46);
  }
  ctx.fill();

  // Body: a tapered almond, fuller at the head.
  const gradient = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  gradient.addColorStop(0, body);
  gradient.addColorStop(0.62, body);
  gradient.addColorStop(1, belly);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.bezierCurveTo(len * 0.3, -hgt * 0.58, -len * 0.18, -hgt * 0.52, tailX, -hgt * 0.14);
  ctx.quadraticCurveTo(tailX - 3, 0, tailX, hgt * 0.14);
  ctx.bezierCurveTo(-len * 0.18, hgt * 0.52, len * 0.3, hgt * 0.58, len / 2, 0);
  ctx.fill();

  // Markings, clipped to the body.
  ctx.save();
  ctx.clip();
  if (!opts.silhouette) drawMarkings(ctx, s, len, hgt, fish.seed ?? 7, fish.phase);
  // Sheen along the flank.
  const sheen = ctx.createLinearGradient(0, -hgt / 2, 0, hgt * 0.1);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-len / 2, -hgt / 2, len, hgt * 0.62);
  ctx.restore();

  // Pectoral fin, rowing.
  ctx.fillStyle = fin;
  ctx.globalAlpha *= 0.92;
  ctx.beginPath();
  const finSwing = Math.sin(fish.phase * 1.4) * hgt * 0.16;
  ctx.moveTo(len * 0.18, hgt * 0.12);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.62 + finSwing, -len * 0.14, hgt * 0.5 + finSwing);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.2, len * 0.18, hgt * 0.12);
  ctx.fill();
  if (s.pattern === 'lobed') {
    // The coelacanth's famous fleshy lobed fins.
    ctx.beginPath();
    ctx.ellipse(-len * 0.08, hgt * 0.52, len * 0.13, hgt * 0.2, 0.7, 0, Math.PI * 2);
    ctx.ellipse(len * 0.05, -hgt * 0.52, len * 0.12, hgt * 0.18, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = clamp(fish.alpha ?? 1, 0, 1);

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(10,30,45,0.35)';
  ctx.lineWidth = Math.max(1.2, hgt * 0.045);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, hgt * 0.4, -1.1, 1.1);
  ctx.stroke();
  const eyeX = len * 0.36;
  const eyeY = -hgt * 0.14;
  const eyeR = Math.max(2, hgt * (s.pattern === 'angler' ? 0.09 : 0.11));
  ctx.fillStyle = '#f7f3e2';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10222f';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.3, eyeY, eyeR * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.5, eyeY - eyeR * 0.35, eyeR * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Mouth; the angler gets a grin of needle teeth and its own lantern.
  ctx.strokeStyle = 'rgba(10,30,45,0.55)';
  ctx.lineWidth = Math.max(1.2, hgt * 0.05);
  ctx.beginPath();
  if (s.pattern === 'angler') {
    ctx.arc(len * 0.34, hgt * 0.08, hgt * 0.3, -0.5, 1.25);
    ctx.stroke();
    if (!opts.silhouette) {
      ctx.fillStyle = '#e8f4f8';
      for (let i = 0; i < 6; i++) {
        const tx = len * 0.5 - i * len * 0.045;
        ctx.beginPath();
        ctx.moveTo(tx, hgt * (0.16 + i * 0.045));
        ctx.lineTo(tx - 2.5, hgt * (0.3 + i * 0.04));
        ctx.lineTo(tx - 5, hgt * (0.15 + i * 0.045));
        ctx.fill();
      }
      drawAnglerLure(ctx, len, hgt, fish.phase);
    }
  } else if (s.pattern === 'spots') {
    ctx.arc(len * 0.44, hgt * 0.06, hgt * 0.09, 0, Math.PI * 2); // puffer pout
    ctx.stroke();
  } else {
    ctx.moveTo(len / 2, hgt * 0.04);
    ctx.quadraticCurveTo(len * 0.4, hgt * 0.14, len * 0.33, hgt * 0.1);
    ctx.stroke();
  }

  ctx.restore();
}

/** Pattern paint: stripes, spots, bands, koi patches, glow rows, scales. */
function drawMarkings(ctx, s, len, hgt, seed, phase) {
  let state = seed >>> 0 || 1;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  switch (s.pattern) {
    case 'tiger': {
      ctx.fillStyle = 'rgba(18,52,74,0.55)';
      for (let i = 0; i < 7; i++) {
        const x = len * 0.34 - i * len * 0.13;
        ctx.beginPath();
        ctx.moveTo(x, -hgt * 0.55);
        ctx.quadraticCurveTo(x - len * 0.05, 0, x, hgt * 0.3);
        ctx.lineTo(x - len * 0.055, hgt * 0.3);
        ctx.quadraticCurveTo(x - len * 0.1, 0, x - len * 0.055, -hgt * 0.55);
        ctx.fill();
      }
      break;
    }
    case 'bands': {
      ctx.fillStyle = 'rgba(255,214,170,0.5)';
      for (let i = 0; i < 4; i++) {
        const x = len * 0.22 - i * len * 0.19;
        ctx.fillRect(x, -hgt * 0.6, len * 0.07, hgt * 1.2);
      }
      break;
    }
    case 'spots': {
      ctx.fillStyle = 'rgba(90,70,20,0.55)';
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc((rand() - 0.5) * len * 0.92, (rand() - 0.5) * hgt * 0.9,
          1.6 + rand() * hgt * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'koi': {
      const patches = ['#d98a4b', '#c0392b', '#e8b04b'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = patches[i % patches.length];
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse((rand() - 0.42) * len * 0.9, (rand() - 0.5) * hgt * 0.72,
          len * (0.08 + rand() * 0.1), hgt * (0.16 + rand() * 0.2),
          rand() * 0.8 - 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'glow': {
      // Two rows of photophores pulsing like harbour lights.
      const pulse = 0.65 + 0.35 * Math.sin(phase * 2.2);
      for (let i = 0; i < 9; i++) {
        const x = len * 0.36 - i * len * 0.1;
        for (const rowY of [hgt * 0.2, -hgt * 0.05]) {
          const glow = ctx.createRadialGradient(x, rowY, 0, x, rowY, hgt * 0.3);
          glow.addColorStop(0, `rgba(150,240,255,${0.95 * pulse})`);
          glow.addColorStop(1, 'rgba(150,240,255,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(x, rowY, hgt * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'eel': {
      ctx.strokeStyle = 'rgba(220,235,210,0.35)';
      ctx.lineWidth = Math.max(1.4, hgt * 0.09);
      ctx.beginPath();
      ctx.moveTo(len * 0.42, hgt * 0.18);
      ctx.quadraticCurveTo(0, hgt * 0.34, -len * 0.48, hgt * 0.1);
      ctx.stroke();
      break;
    }
    case 'lobed': {
      ctx.fillStyle = 'rgba(220,238,248,0.5)';
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc((rand() - 0.5) * len * 0.94, (rand() - 0.5) * hgt * 0.85,
          1.4 + rand() * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'ribbon': {
      ctx.strokeStyle = 'rgba(120,130,145,0.6)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 10; i++) {
        const x = len * 0.4 - i * len * 0.09;
        ctx.beginPath();
        ctx.moveTo(x, -hgt * 0.45);
        ctx.lineTo(x - len * 0.03, hgt * 0.45);
        ctx.stroke();
      }
      break;
    }
    default: {
      // Faint scale arcs for the plain species.
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.2;
      for (let row = -1; row <= 1; row++) {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.arc(len * 0.28 - i * len * 0.11, row * hgt * 0.24,
            hgt * 0.17, -0.9, 0.9);
          ctx.stroke();
        }
      }
    }
  }
}

/** The angler's own fishing rod: a stalk and a glowing lure. */
function drawAnglerLure(ctx, len, hgt, phase) {
  const sway = Math.sin(phase * 1.3) * len * 0.05;
  const tipX = len * 0.62 + sway;
  const tipY = -hgt * 0.72;
  ctx.strokeStyle = 'rgba(20,14,36,0.9)';
  ctx.lineWidth = Math.max(1.6, hgt * 0.06);
  ctx.beginPath();
  ctx.moveTo(len * 0.18, -hgt * 0.48);
  ctx.quadraticCurveTo(len * 0.42, -hgt * 1.05, tipX, tipY);
  ctx.stroke();
  const pulse = 0.7 + 0.3 * Math.sin(phase * 3);
  const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, hgt * 0.55);
  glow.addColorStop(0, `rgba(190,250,255,${0.95 * pulse})`);
  glow.addColorStop(0.35, `rgba(110,220,255,${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(110,220,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(tipX, tipY, hgt * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafcff';
  ctx.beginPath();
  ctx.arc(tipX, tipY, Math.max(2.2, hgt * 0.09), 0, Math.PI * 2);
  ctx.fill();
}

/** Glass jelly: a translucent bell and drifting tentacles. */
function drawJelly(ctx, len, hgt, body, belly, phase, silhouette) {
  const pulse = 1 + Math.sin(phase * 1.8) * 0.07;
  ctx.save();
  ctx.scale(pulse, 2 - pulse);
  const bell = ctx.createRadialGradient(0, -hgt * 0.2, 2, 0, 0, len * 0.62);
  bell.addColorStop(0, silhouette ? body : 'rgba(220,246,255,0.92)');
  bell.addColorStop(0.7, silhouette ? body : 'rgba(150,210,240,0.55)');
  bell.addColorStop(1, silhouette ? body : 'rgba(120,190,230,0.18)');
  ctx.fillStyle = bell;
  ctx.beginPath();
  ctx.arc(0, 0, len * 0.52, Math.PI, 0);
  ctx.quadraticCurveTo(len * 0.3, hgt * 0.22, 0, hgt * 0.12);
  ctx.quadraticCurveTo(-len * 0.3, hgt * 0.22, -len * 0.52, 0);
  ctx.fill();
  if (!silhouette) {
    ctx.fillStyle = 'rgba(255,170,200,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, -hgt * 0.16, len * 0.2, hgt * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = silhouette ? body : 'rgba(190,230,250,0.75)';
  ctx.lineWidth = Math.max(1.4, len * 0.035);
  for (let i = -3; i <= 3; i++) {
    const x = i * len * 0.13;
    const sway = Math.sin(phase * 1.8 + i) * len * 0.09;
    ctx.beginPath();
    ctx.moveTo(x, hgt * 0.1);
    ctx.bezierCurveTo(x + sway, hgt * 0.5, x - sway, hgt * 0.85, x + sway * 1.4, hgt * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  void belly;
}
