// species.js — the Lantern Deep field guide, tackle box and harbour quests.
//
// Twelve species live in four depth bands of the water column beside the
// lighthouse pier. Where a fish swims, what it eats and when it feeds decide
// whether it ever looks at your bait; rarity, weight and fight decide what
// happens after the hook. The journal, shop and quest board all read from
// these tables, so balancing the game means editing data, not logic.

/** Depth bands of the cross-section, in metres below the surface. */
export const DEPTH_BANDS = [
  { id: 'surface', label: 'Surface 0–8 m', min: 0, max: 8, tint: '#7fd4e8' },
  { id: 'midwater', label: 'Midwater 8–20 m', min: 8, max: 20, tint: '#3f9ec4' },
  { id: 'deep', label: 'Deep 20–32 m', min: 20, max: 32, tint: '#27618f' },
  { id: 'abyss', label: 'Abyss 32 m +', min: 32, max: 44, tint: '#7a5fd0' },
];

/** Baits the angler can rig. Glow baits pull deep fish from farther away. */
export const BAITS = [
  {
    id: 'worm', name: 'Harbour Worm', icon: '🪱', cost: 0, glow: 0,
    blurb: 'Reliable. Everything small knows this smell.',
  },
  {
    id: 'shrimp', name: 'Pink Shrimp', icon: '🦐', cost: 120, glow: 0.15,
    blurb: 'Snapper and bass cannot leave it alone.',
  },
  {
    id: 'squid', name: 'Squid Strip', icon: '🦑', cost: 340, glow: 0.35,
    blurb: 'Tough, pale, and beloved by eels and worse.',
  },
  {
    id: 'lantern', name: 'Lantern Lure', icon: '🏮', cost: 850, glow: 1,
    blurb: 'A tiny caged light. The abyss comes to look.',
  },
];

/**
 * The twelve species. `depth` is the band centre in metres, `spread` how far
 * they roam from it, `night` how much likelier they bite after dark (0–1),
 * `fight` their pull strength, `value` coins per kilogram, and `pattern`
 * tells the renderer how to paint them.
 */
export const SPECIES = [
  {
    id: 'sardine', name: 'Silver Sardine', latin: 'Sardina pilchardus',
    rarity: 1, depth: 4, spread: 3, size: 0.55, weight: [0.08, 0.35],
    fight: 0.35, value: 60, baits: ['worm', 'shrimp'], night: 0.1,
    pattern: 'plain', body: '#b9d6e2', belly: '#eef7fa', fin: '#7fa8bc',
    hint: 'Schools glitter just under the surface at dusk.',
  },
  {
    id: 'mackerel', name: 'Atlantic Mackerel', latin: 'Scomber scombrus',
    rarity: 1, depth: 7, spread: 4, size: 0.8, weight: [0.3, 1.1],
    fight: 0.6, value: 80, baits: ['worm', 'shrimp'], night: 0.2,
    pattern: 'tiger', body: '#3e7fa6', belly: '#dceef2', fin: '#2b5d7d',
    hint: 'Fast stripes in the top water; loves a moving worm.',
  },
  {
    id: 'puffer', name: 'Moon Puffer', latin: 'Lagocephalus lunaris',
    rarity: 2, depth: 10, spread: 4, size: 0.7, weight: [0.4, 1.4],
    fight: 0.55, value: 130, baits: ['shrimp', 'worm'], night: 0.35,
    pattern: 'spots', body: '#c9b458', belly: '#f2e6bd', fin: '#9a8438',
    hint: 'Round, spotted, and deeply suspicious of shrimp.',
  },
  {
    id: 'bass', name: 'Harbour Sea Bass', latin: 'Dicentrarchus labrax',
    rarity: 2, depth: 12, spread: 5, size: 1.15, weight: [0.8, 3.6],
    fight: 1.0, value: 120, baits: ['shrimp', 'squid'], night: 0.45,
    pattern: 'plain', body: '#6d8a96', belly: '#e3ecec', fin: '#47616e',
    hint: 'Patrols the pier shadow. Shrimp, midwater, patience.',
  },
  {
    id: 'snapper', name: 'Ember Snapper', latin: 'Lutjanus campechanus',
    rarity: 3, depth: 18, spread: 5, size: 1.2, weight: [1.2, 5.2],
    fight: 1.25, value: 190, baits: ['shrimp', 'squid'], night: 0.5,
    pattern: 'bands', body: '#c8543c', belly: '#f0b49a', fin: '#93392a',
    hint: 'A coal-red shadow over the reef shelf at 18 metres.',
  },
  {
    id: 'jellyfish', name: 'Glass Jelly', latin: 'Aurelia aurita',
    rarity: 2, depth: 9, spread: 6, size: 0.9, weight: [0.2, 0.9],
    fight: 0.3, value: 90, baits: ['worm', 'lantern'], night: 0.7,
    pattern: 'jelly', body: '#a8d8ea', belly: '#e6f6fb', fin: '#7fb8d4',
    hint: 'Drifts toward any light. Barely a fight, mostly a surprise.',
  },
  {
    id: 'eel', name: 'Conger Eel', latin: 'Conger conger',
    rarity: 3, depth: 24, spread: 5, size: 1.45, weight: [2.0, 9.0],
    fight: 1.6, value: 170, baits: ['squid'], night: 0.8,
    pattern: 'eel', body: '#4a5d4f', belly: '#93a58d', fin: '#33453a',
    hint: 'Lives in the wreck timbers. Squid after dark, hold on.',
  },
  {
    id: 'lanternfish', name: 'Lanternfish', latin: 'Myctophum punctatum',
    rarity: 3, depth: 28, spread: 5, size: 0.65, weight: [0.15, 0.6],
    fight: 0.7, value: 420, baits: ['lantern', 'squid'], night: 0.95,
    pattern: 'glow', body: '#2c3e63', belly: '#5d74a8', fin: '#1d2a47',
    hint: 'Rows of living lamps rise from the deep at night.',
  },
  {
    id: 'angler', name: 'Abyssal Angler', latin: 'Melanocetus johnsonii',
    rarity: 4, depth: 36, spread: 4, size: 1.1, weight: [1.5, 6.5],
    fight: 1.9, value: 520, baits: ['lantern', 'squid'], night: 1,
    pattern: 'angler', body: '#33254d', belly: '#57457a', fin: '#241838',
    hint: 'It fishes too. Out-glow it with the Lantern Lure.',
  },
  {
    id: 'oarfish', name: 'Oarfish', latin: 'Regalecus glesne',
    rarity: 4, depth: 30, spread: 6, size: 1.9, weight: [6, 28],
    fight: 2.2, value: 460, baits: ['squid', 'lantern'], night: 0.85,
    pattern: 'ribbon', body: '#c8ccd4', belly: '#eef0f4', fin: '#c0392b',
    hint: 'A silver ribbon with a red crest, deep and very rare.',
  },
  {
    id: 'moonkoi', name: 'Moon Koi', latin: 'Cyprinus lunae (legend)',
    rarity: 5, depth: 3, spread: 2, size: 1.25, weight: [2.5, 7.5],
    fight: 1.7, value: 900, baits: ['lantern', 'shrimp'], night: 1,
    pattern: 'koi', body: '#f2ede2', belly: '#ffffff', fin: '#d98a4b',
    hint: 'Only under a full moon, only at the bright surface.',
  },
  {
    id: 'coelacanth', name: 'Coelacanth', latin: 'Latimeria chalumnae',
    rarity: 5, depth: 39, spread: 3, size: 1.65, weight: [18, 55],
    fight: 2.8, value: 800, baits: ['lantern', 'squid'], night: 0.9,
    pattern: 'lobed', body: '#3d5a73', belly: '#7d99ad', fin: '#2b4256',
    hint: 'A living fossil in the coldest dark. Bring your best line.',
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/** Rarity names and star colours, indexed by rarity 1–5. */
export const RARITY = [
  null,
  { label: 'Common', color: '#b9d6e2' },
  { label: 'Uncommon', color: '#7fd48a' },
  { label: 'Rare', color: '#4db8e8' },
  { label: 'Epic', color: '#b07fe8' },
  { label: 'Legendary', color: '#ffb84d' },
];

/**
 * Upgrade tracks sold at the harbour shop. Each tier lists its price and the
 * stat it grants; the simulation reads the current tier's numbers.
 */
export const UPGRADES = [
  {
    id: 'rod', name: 'Rod', icon: '🎣',
    tiers: [
      { name: 'Bamboo Rod', cost: 0, cast: 1.0, blurb: 'Grandfather’s. It bends, mostly.' },
      { name: 'Fibreglass Rod', cost: 250, cast: 1.18, blurb: 'Casts farther, forgives more.' },
      { name: 'Carbon Rod', cost: 700, cast: 1.38, blurb: 'Feather-light, cannon-strong.' },
      { name: 'Lighthouse Rod', cost: 1600, cast: 1.6, blurb: 'Wound with brass. Reaches the drop-off.' },
    ],
  },
  {
    id: 'line', name: 'Line', icon: '🧵',
    tiers: [
      { name: 'Twine 6 lb', cost: 0, strength: 100, blurb: 'Snaps if you bully it.' },
      { name: 'Mono 14 lb', cost: 220, strength: 122, blurb: 'A wider green zone on the gauge.' },
      { name: 'Braid 30 lb', cost: 650, strength: 148, blurb: 'For eels and other arguments.' },
      { name: 'Titanium Leader', cost: 1500, strength: 180, blurb: 'The coelacanth respects this.' },
    ],
  },
  {
    id: 'reel', name: 'Reel', icon: '⚙️',
    tiers: [
      { name: 'Wooden Spool', cost: 0, speed: 1.0, blurb: 'It squeaks in B-flat.' },
      { name: 'Brass Reel', cost: 200, speed: 1.25, blurb: 'Smoother, quicker retrieves.' },
      { name: 'Harbour Winch', cost: 600, speed: 1.55, blurb: 'Gains line even mid-surge.' },
      { name: 'Clockwork Reel', cost: 1400, speed: 1.9, blurb: 'Ticks like a metronome. Never slips.' },
    ],
  },
  {
    id: 'lamp', name: 'Pier Lamp', icon: '🔦',
    tiers: [
      { name: 'Candle Jar', cost: 0, luck: 0, blurb: 'A brave little flame.' },
      { name: 'Oil Lantern', cost: 180, luck: 0.12, blurb: 'Night fish drift closer.' },
      { name: 'Gas Lamp', cost: 550, luck: 0.25, blurb: 'The whole pier glows amber.' },
      { name: 'Fresnel Lens', cost: 1300, luck: 0.45, blurb: 'A second, smaller lighthouse.' },
    ],
  },
];

/** Quest templates; the board always shows three, rolled from these. */
export const QUEST_TEMPLATES = [
  { kind: 'catch', label: 'Land {n} fish', targets: [3, 5, 8], reward: 90 },
  { kind: 'rare', label: 'Land {n} Rare-or-better fish', targets: [1, 2, 3], reward: 220 },
  { kind: 'coins', label: 'Earn {n} coins from catches', targets: [300, 700, 1500], reward: 160 },
  { kind: 'deep', label: 'Land {n} fish from below 24 m', targets: [1, 2, 4], reward: 260 },
  { kind: 'perfect', label: 'Hook {n} fish with a PERFECT strike', targets: [1, 2, 3], reward: 200 },
  { kind: 'species', label: 'Record {n} new species in the journal', targets: [1, 2], reward: 300 },
  { kind: 'weight', label: 'Land a fish over {n} kg', targets: [3, 6, 12], reward: 280 },
  { kind: 'night', label: 'Land {n} fish after dark', targets: [2, 4, 6], reward: 180 },
];

/** Weather states: wind bends casts, rain wakes the surface, squalls bite. */
export const WEATHERS = [
  { id: 'calm', label: 'Calm', icon: '🌙', wind: 0, bite: 1.0, rain: 0 },
  { id: 'breeze', label: 'Sea breeze', icon: '🍃', wind: 0.35, bite: 1.1, rain: 0 },
  { id: 'rain', label: 'Soft rain', icon: '🌧', wind: 0.15, bite: 1.3, rain: 0.55 },
  { id: 'squall', label: 'Squall', icon: '⛈', wind: 0.8, bite: 1.45, rain: 1 },
];
