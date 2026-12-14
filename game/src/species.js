// species.js — field guide and tackle box: 48 species (12 hand-written
// + 36 generated below) in 4 depth bands, 8 baits, 4 gear tracks × 6
// tiers. Balancing means editing these tables, not logic.

/** Depth bands of the cross-section, in metres below the surface. */
export const DEPTH_BANDS = [
  { id: 'surface', label: 'Surface 0–8 m', min: 0, max: 8, tint: '#7fd4e8' },
  { id: 'midwater', label: 'Midwater 8–20 m', min: 8, max: 20, tint: '#3f9ec4' },
  { id: 'deep', label: 'Deep 20–32 m', min: 20, max: 32, tint: '#27618f' },
  { id: 'abyss', label: 'Abyss 32 m +', min: 32, max: 44, tint: '#7a5fd0' },
];
/** 8 baits: [id, name, icon, cost, glow, blurb]. Glow pulls deep fish. */
export const BAITS = [
  ['worm', 'Harbour Worm', '🪱', 0, 0, 'Reliable. Everything small knows this smell.'],
  ['shrimp', 'Pink Shrimp', '🦐', 120, 0.15, 'Snapper and bass cannot leave it alone.'],
  ['squid', 'Squid Strip', '🦑', 340, 0.35, 'Tough, pale, beloved by eels and worse.'],
  ['lantern', 'Lantern Lure', '🏮', 850, 1, 'A tiny caged light. The abyss comes to look.'],
  ['crab', 'Crab Chunk', '🦀', 480, 0.18, 'Reef fish fight over the shell smell.'],
  ['mussel', 'Mussel Meat', '🐚', 700, 0.28, 'Rich, dark, irresistible below 15 m.'],
  ['plankton', 'Plankton Paste', '✨', 1150, 0.72, 'Glowing soup. Deep mouths open for it.'],
  ['roe', 'Starlight Roe', '🌟', 1650, 1.35, 'Each egg holds a spark. Legends notice.'],
].map(([id, name, icon, cost, glow, blurb]) => ({ id, name, icon, cost, glow, blurb }));

/** The 12 hand-written species, one row each:
 * [id, name, latin, rarity, depth, spread, size, wMin, wMax, fight, value,
 *  baits, night, pattern, body, belly, fin, hint] */
const CORE_ROWS = [
  ['sardine', 'Silver Sardine', 'Sardina pilchardus', 1, 4, 3, 0.55, 0.08, 0.35, 0.35, 60, ['worm', 'shrimp'], 0.1, 'plain', '#b9d6e2', '#eef7fa', '#7fa8bc', 'Schools glitter just under the surface at dusk.'],
  ['mackerel', 'Atlantic Mackerel', 'Scomber scombrus', 1, 7, 4, 0.8, 0.3, 1.1, 0.6, 80, ['worm', 'shrimp'], 0.2, 'tiger', '#3e7fa6', '#dceef2', '#2b5d7d', 'Fast stripes in the top water; loves a moving worm.'],
  ['puffer', 'Moon Puffer', 'Lagocephalus lunaris', 2, 10, 4, 0.7, 0.4, 1.4, 0.55, 130, ['shrimp', 'worm'], 0.35, 'spots', '#c9b458', '#f2e6bd', '#9a8438', 'Round, spotted, and deeply suspicious of shrimp.'],
  ['bass', 'Harbour Sea Bass', 'Dicentrarchus labrax', 2, 12, 5, 1.15, 0.8, 3.6, 1, 120, ['shrimp', 'squid'], 0.45, 'plain', '#6d8a96', '#e3ecec', '#47616e', 'Patrols the pier shadow. Shrimp, midwater, patience.'],
  ['snapper', 'Ember Snapper', 'Lutjanus campechanus', 3, 18, 5, 1.2, 1.2, 5.2, 1.25, 190, ['shrimp', 'squid'], 0.5, 'bands', '#c8543c', '#f0b49a', '#93392a', 'A coal-red shadow over the reef shelf at 18 metres.'],
  ['jellyfish', 'Glass Jelly', 'Aurelia aurita', 2, 9, 6, 0.9, 0.2, 0.9, 0.3, 90, ['worm', 'lantern'], 0.7, 'jelly', '#a8d8ea', '#e6f6fb', '#7fb8d4', 'Drifts toward any light. Barely a fight, mostly a surprise.'],
  ['eel', 'Conger Eel', 'Conger conger', 3, 24, 5, 1.45, 2, 9, 1.6, 170, ['squid'], 0.8, 'eel', '#4a5d4f', '#93a58d', '#33453a', 'Lives in the wreck timbers. Squid after dark, hold on.'],
  ['lanternfish', 'Lanternfish', 'Myctophum punctatum', 3, 28, 5, 0.65, 0.15, 0.6, 0.7, 420, ['lantern', 'squid'], 0.95, 'glow', '#2c3e63', '#5d74a8', '#1d2a47', 'Rows of living lamps rise from the deep at night.'],
  ['angler', 'Abyssal Angler', 'Melanocetus johnsonii', 4, 36, 4, 1.1, 1.5, 6.5, 1.9, 520, ['lantern', 'squid'], 1, 'angler', '#33254d', '#57457a', '#241838', 'It fishes too. Out-glow it with the Lantern Lure.'],
  ['oarfish', 'Oarfish', 'Regalecus glesne', 4, 30, 6, 1.9, 6, 28, 2.2, 460, ['squid', 'lantern'], 0.85, 'ribbon', '#c8ccd4', '#eef0f4', '#c0392b', 'A silver ribbon with a red crest, deep and very rare.'],
  ['moonkoi', 'Moon Koi', 'Cyprinus lunae (legend)', 5, 3, 2, 1.25, 2.5, 7.5, 1.7, 900, ['lantern', 'shrimp'], 1, 'koi', '#f2ede2', '#ffffff', '#d98a4b', 'Only under a full moon, only at the bright surface.'],
  ['coelacanth', 'Coelacanth', 'Latimeria chalumnae', 5, 39, 3, 1.65, 18, 55, 2.8, 800, ['lantern', 'squid'], 0.9, 'lobed', '#3d5a73', '#7d99ad', '#2b4256', 'A living fossil in the coldest dark. Bring your best line.'],
];
const CORE_SPECIES = CORE_ROWS.map(([id, name, latin, rarity, depth, spread,
  size, wMin, wMax, fight, value, baits, night, pattern, body, belly, fin, hint]) => ({
  id, name, latin, rarity, depth, spread, size, weight: [wMin, wMax], fight,
  value, baits, night, pattern, body, belly, fin, hint,
}));

/** 36 more species: [name, depth m, rarity, pattern, body colour]. Weight,
 * fight, value, size, night habit, baits and hint derive deterministically
 * from those five facts. 9 per depth band; rarity totals 12/13/14/6/3. */
const EXTRA_SPECIES = [
  ['Brass Anchovy', 3, 1, 'plain', '#c9a86a'], ['Glass Minnow', 2, 1, 'plain', '#bfe0ea'],
  ['Dusk Sprat', 5, 1, 'tiger', '#7fa8c9'], ['Pearl Mullet', 4, 1, 'plain', '#d8cfb8'],
  ['Copper Herring', 6, 1, 'bands', '#b87355'], ['Lantern Smelt', 7, 2, 'glow', '#5d8fc4'],
  ['Ribbon Goby', 5, 2, 'ribbon', '#8ac9a8'], ['Silver Garfish', 3, 2, 'eel', '#c8d4da'],
  ['Moon Needlefish', 4, 3, 'eel', '#a8c4e8'],
  ['Velvet Wrasse', 11, 1, 'bands', '#7a5fa8'], ['Coral Bream', 13, 1, 'spots', '#e08a7f'],
  ['Indigo Fusilier', 10, 1, 'tiger', '#4d6fc4'], ['Golden Trevally', 15, 2, 'plain', '#d9b84d'],
  ['Spotted Grunt', 12, 2, 'spots', '#9a8a6a'], ['Blue Runner', 9, 2, 'plain', '#3f8ec4'],
  ['Reef Triggerfish', 16, 2, 'bands', '#5fa88a'], ['Dusky Chromis', 14, 1, 'plain', '#5d6b8a'],
  ['Amberjack', 18, 3, 'tiger', '#c9853c'],
  ['Violet Hake', 22, 2, 'plain', '#8a6fc4'], ['Obsidian Cod', 26, 2, 'spots', '#3c4450'],
  ['Ruby Alfonsino', 24, 3, 'bands', '#c43c4d'], ['Ghost Grenadier', 29, 2, 'eel', '#b8c4cc'],
  ['Sapphire Ling', 27, 3, 'eel', '#3c5fc4'], ['Ironjaw Moray', 23, 3, 'eel', '#4f6b4a'],
  ['Pearlside', 21, 1, 'glow', '#d4e2ea'], ['Brotula', 30, 3, 'plain', '#a88a7a'],
  ['Lantern Shark', 31, 4, 'glow', '#2c4a63'],
  ['Tripod Fish', 38, 3, 'lobed', '#8a97a3'], ['Gulper Eel', 40, 4, 'eel', '#33254d'],
  ['Fangtooth', 36, 3, 'angler', '#4a3a5d'], ['Viperfish', 34, 3, 'glow', '#274b63'],
  ['Hadal Snailfish', 42, 3, 'plain', '#e8c4d4'], ['Black Dragonfish', 37, 4, 'eel', '#1d2438'],
  ['Stoplight Loosejaw', 35, 3, 'glow', '#5d2c3c'], ['Frilled Shark', 39, 4, 'eel', '#6b5d4f'],
  ['Aurora Leviathan', 41, 5, 'ribbon', '#3fae9c'],
];
/** Shade a #rrggbb colour: f<1 darkens (fin), f>1 mixes to white (belly). */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((v) => Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/** Preferred-bait pairs per depth band, rotated so every bait has fans. */
const BAND_BAITS = [
  [['worm', 'shrimp'], ['shrimp', 'crab'], ['worm', 'crab']],
  [['shrimp', 'crab'], ['crab', 'mussel'], ['shrimp', 'mussel']],
  [['squid', 'mussel'], ['mussel', 'plankton'], ['squid', 'plankton']],
  [['lantern', 'plankton'], ['plankton', 'roe'], ['lantern', 'roe']],
];
const BAND_GENUS = ['Noctiluca', 'Pelagia', 'Bathya', 'Hadalia'];
const EPITHETS = ['noctis', 'lunae', 'profunda', 'argentea', 'velox', 'umbrae', 'stellata', 'marina'];
const BAND_FLAVOUR = ['the bright surface', 'the pier shadow', 'the reef shelf', 'the coldest dark'];
/** Expand one compact row into a full species record. */
function expandSpecies([name, depth, rarity, pattern, body], i) {
  const band = depth <= 8 ? 0 : depth <= 20 ? 1 : depth <= 32 ? 2 : 3;
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const j = ((h >>> 0) % 1000) / 1000; // deterministic per-name jitter
  const long = pattern === 'eel' || pattern === 'ribbon';
  const size = Math.round((long ? 1.45 + j * 0.45
    : Math.min(1.65, 0.55 + rarity * 0.17 + j * 0.28)) * 100) / 100;
  const wMin = [0.08, 0.45, 1.1, 2.8, 6][rarity - 1] * (0.7 + size * 0.45);
  const baits = BAND_BAITS[band][i % 3];
  const baitNames = baits.map((id) => BAITS.find((b) => b.id === id).name).join(' or ');
  return {
    id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name,
    latin: `${BAND_GENUS[band]} ${EPITHETS[i % EPITHETS.length]}`,
    rarity, depth, spread: 3 + (i % 4), size,
    weight: [Math.round(wMin * 100) / 100, Math.round(wMin * (3.2 + j * 2.6) * 100) / 100],
    fight: Math.round((0.32 + rarity * 0.42 + j * 0.3) * 100) / 100,
    value: Math.round([55, 120, 240, 460, 850][rarity - 1] * (0.85 + j * 0.4)),
    baits,
    night: Math.round(Math.min(1, Math.max(0.08, depth / 42 + (rarity - 1) * 0.06)) * 100) / 100,
    pattern, body, belly: shade(body, 1.55), fin: shade(body, 0.62),
    hint: `Haunts ${BAND_FLAVOUR[band]} near ${depth} m. Try ${baitNames}.`,
  };
}
/** All 48 species: the 12 classics first, then the generated 36. */
export const SPECIES = [...CORE_SPECIES, ...EXTRA_SPECIES.map(expandSpecies)];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
/** Rarity names and star colours, indexed by rarity 1–5. */
export const RARITY = [null,
  { label: 'Common', color: '#b9d6e2' }, { label: 'Uncommon', color: '#7fd48a' },
  { label: 'Rare', color: '#4db8e8' }, { label: 'Epic', color: '#b07fe8' },
  { label: 'Legendary', color: '#ffb84d' }];

/** Gear: 4 tracks × 6 tiers. Rows [name, cost, stat, blurb] per track. */
const GEAR_ROWS = {
  rod: [['Bamboo Rod', 0, 1, 'Grandfather’s. It bends.'],
    ['Fibreglass Rod', 250, 1.18, 'Casts farther, forgives more.'],
    ['Carbon Rod', 700, 1.38, 'Feather-light, cannon-strong.'],
    ['Lighthouse Rod', 1600, 1.6, 'Brass-wound. Reaches the drop.'],
    ['Stormglass Rod', 3000, 1.85, 'Casts past the wreck buoy.'],
    ['Aurora Rod', 5500, 2.12, 'Throws to the chart’s edge.']],
  line: [['Twine 6 lb', 0, 100, 'Snaps if you bully it.'],
    ['Mono 14 lb', 220, 122, 'Wider green zone.'],
    ['Braid 30 lb', 650, 148, 'For eels and arguments.'],
    ['Titanium Leader', 1500, 180, 'Coelacanths respect this.'],
    ['Kevlar Deep Line', 2900, 214, 'Rated for leviathans.'],
    ['Starforge Cable', 5400, 250, 'The pier winch envies it.']],
  reel: [['Wooden Spool', 0, 1, 'Squeaks in B-flat.'],
    ['Brass Reel', 200, 1.25, 'Smoother, quicker retrieves.'],
    ['Harbour Winch', 600, 1.55, 'Gains line mid-surge.'],
    ['Clockwork Reel', 1400, 1.9, 'Ticks like a metronome.'],
    ['Turbine Reel', 2800, 2.32, 'Gains line through surges.'],
    ['Lighthouse Winch', 5200, 2.78, 'Hauls like the harbour crane.']],
  lamp: [['Candle Jar', 0, 0, 'A brave little flame.'],
    ['Oil Lantern', 180, 0.12, 'Night fish drift closer.'],
    ['Gas Lamp', 550, 0.25, 'The pier glows amber.'],
    ['Fresnel Lens', 1300, 0.45, 'A second, smaller lighthouse.'],
    ['Moonmirror Lamp', 2700, 0.64, 'Borrows the moon itself.'],
    ['Aurora Beacon', 5000, 0.88, 'The deep rises to look.']],
};
const GEAR_META = {
  rod: ['Rod', '🎣', 'cast'], line: ['Line', '🧵', 'strength'],
  reel: ['Reel', '⚙️', 'speed'], lamp: ['Pier Lamp', '🔦', 'luck'],
};
export const UPGRADES = Object.entries(GEAR_ROWS).map(([id, rows]) => ({
  id, name: GEAR_META[id][0], icon: GEAR_META[id][1],
  tiers: rows.map(([name, cost, stat, blurb]) =>
    ({ name, cost, [GEAR_META[id][2]]: stat, blurb })),
}));
/** Weather states: wind bends casts, rain wakes the surface, squalls bite. */
export const WEATHERS = [
  { id: 'calm', label: 'Calm', icon: '🌙', wind: 0, bite: 1, rain: 0 },
  { id: 'breeze', label: 'Sea breeze', icon: '🍃', wind: 0.35, bite: 1.1, rain: 0 },
  { id: 'rain', label: 'Soft rain', icon: '🌧', wind: 0.15, bite: 1.3, rain: 0.55 },
  { id: 'squall', label: 'Squall', icon: '⛈', wind: 0.8, bite: 1.45, rain: 1 },
];
