// Tunable game data: weapons, enemies, upgrades, waves, modifiers.
// Distances are compressed from the tech doc so targets stay readable on a phone screen.

// vs = damage multiplier against each target class (soft = infantry, armor = vehicles/boats, air = aircraft)
export const WEAPONS = [
  { id: 'mg', name: 'Machine gun', rate: 10, damage: 10, spread: 0.7, recoil: 0.0025, shake: 0.03, vs: { soft: 1, armor: 0.15, air: 0.4, crate: 1 } },
  { id: 'cannon', name: 'Cannon', rate: 1 / 1.2, damage: 160, splash: 6, splashDmg: 80, speed: 140, spread: 0, recoil: 0.03, shake: 0.3, vs: { soft: 1, armor: 1, air: 0.6, crate: 1 } },
  { id: 'flak', name: 'Flak gun', rate: 3, damage: 45, splash: 9, speed: 260, spread: 0.8, recoil: 0.008, shake: 0.08, vs: { soft: 0.6, armor: 0.2, air: 1, crate: 1 } },
];

// spheres: [x, y, z, radius, damageMultiplier] in the model's local space (model faces +Z)
// infantry models are drawn at 1.35x scale so they read on a phone screen
const inf = { domain: 'ground', cls: 'soft', ai: 'infantry', best: 0, boundY: 2.1, boundR: 2.2, spheres: [[0, 2.0, 0, 0.84], [0, 3.17, 0, 0.49, 2]] };
export const ENEMIES = {
  rifleman: { ...inf, hp: 30, speed: 3.5, rangedDmg: 3, range: 28, interval: 2, meleeDmg: 6, meleeInterval: 2, scrap: 2 },
  runner: { ...inf, hp: 15, speed: 6, meleeDmg: 4, meleeInterval: 1, scrap: 1 },
  sapper: { ...inf, hp: 40, speed: 3, meleeDmg: 25, scrap: 3 },
  armored: { domain: 'ground', cls: 'armor', ai: 'vehicle', best: 1, hp: 250, speed: 5, stopD: 58, dmg: 4, interval: 1.5, scrap: 10, boundY: 1.3, boundR: 3.6, spheres: [[0, 1.3, 1.2, 1.7], [0, 1.3, -1.2, 1.7]] },
  tank: { domain: 'ground', cls: 'armor', ai: 'vehicle', best: 1, hp: 600, speed: 2, stopD: 80, dmg: 15, interval: 6, telegraph: 1.2, scrap: 20, boundY: 1.5, boundR: 4.8, spheres: [[0, 1.4, 1.8, 2.1], [0, 1.6, 0, 2.2], [0, 1.4, -2.3, 1.7, 1.5]] },
  boss: { domain: 'ground', cls: 'armor', ai: 'vehicle', best: 1, hp: 3000, speed: 1.2, stopD: 105, dmg: 20, interval: 7, telegraph: 1.5, scrap: 100, boundY: 2.5, boundR: 8, spheres: [[0, 2.3, 3, 3.4], [0, 2.6, 0, 3.6], [0, 3.4, -3.9, 1.5, 2.5]] },
  craft: { domain: 'sea', cls: 'armor', ai: 'craft', best: 1, hp: 400, scrap: 12, boundY: 1.2, boundR: 6, spheres: [[0, 1.2, 2.5, 2.6], [0, 1.2, -2.5, 2.6]] },
  para: { domain: 'air', cls: 'soft', ai: 'para', best: 2, hp: 20, speed: 5, scrap: 2, boundY: 3.8, boundR: 4.4, spheres: [[0, 2.0, 0, 0.84], [0, 6.2, 0, 2.6]] },
  transport: { domain: 'air', cls: 'air', ai: 'transport', best: 2, hp: 300, speed: 38, scrap: 15, boundY: 0, boundR: 12, spheres: [[0, 0, 0, 3.2], [0, 0, 5, 2.4], [0, 0, -5, 2.4], [7, 0.5, 0, 2.2], [-7, 0.5, 0, 2.2]] },
  heli: { domain: 'air', cls: 'air', ai: 'heli', best: 2, hp: 350, speed: 24, dmg: 8, interval: 4, telegraph: 0.8, scrap: 15, boundY: 0.3, boundR: 6, spheres: [[0, 0.3, 0.5, 2.4], [0, 0.4, -3.5, 1.2]] },
  bomber: { domain: 'air', cls: 'air', ai: 'bomber', best: 2, hp: 500, speed: 45, dmg: 20, scrap: 20, boundY: 0, boundR: 14, spheres: [[0, 0, 0, 3.6], [0, 0, 5.5, 2.6], [0, 0, -6, 2.6], [8, 0.5, 0, 2.6], [-8, 0.5, 0, 2.6]] },
  crate: { domain: 'air', cls: 'crate', ai: 'crate', best: -1, hp: 1, scrap: 0, boundY: 2, boundR: 4, spheres: [[0, 0.6, 0, 1.3], [0, 4, 0, 1.8]] },
};
// a paratrooper that has landed fights as a rifleman
ENEMIES.rifleman_para = { ...ENEMIES.rifleman };

export const RARITY = { common: 60, rare: 30, epic: 9, legendary: 1 };

// mods: stat -> { flat, pct }. Stats are computed as (base + sum(flat)) * product(1 + pct).
export const UPGRADES = {
  heavy: { name: 'Heavy rounds', rarity: 'common', cat: 'Damage', desc: 'All damage +15%.', mods: { dmg: { pct: 0.15 } } },
  hair: { name: 'Hair trigger', rarity: 'common', cat: 'Fire rate', desc: 'Fire rate +15% on every gun.', mods: { fireRate: { pct: 0.15 } } },
  steady: { name: 'Steady hands', rarity: 'common', cat: 'Handling', desc: 'Recoil and spread -30%.', mods: { spread: { pct: -0.3 } } },
  dressing: { name: 'Field dressing', rarity: 'common', cat: 'Defense', desc: 'Heal 15 HP after each wave.', mods: { heal: { flat: 15 } } },
  belt: { name: 'Long belt', rarity: 'common', cat: 'Ammo', desc: 'MG belt +50 rounds.', mods: { belt: { flat: 50 } } },
  rack: { name: 'Shell rack', rarity: 'common', cat: 'Ammo', desc: '+4 cannon shells per wave.', mods: { shells: { flat: 4 } } },
  flakbox: { name: 'Flak crates', rarity: 'common', cat: 'Ammo', desc: '+30 flak rounds per wave.', mods: { flak: { flat: 30 } } },
  quick: { name: 'Quick hands', rarity: 'common', cat: 'Handling', desc: 'Weapon switch 50% faster.', mods: { switchTime: { pct: -0.5 } } },
  sandbag: { name: 'Sandbag wall', rarity: 'rare', cat: 'Defense', desc: 'Max HP +25 (and heal 25 now).', mods: { maxHp: { flat: 25 } } },
  pierce: { name: 'Piercing rounds', rarity: 'rare', cat: 'Damage', desc: 'MG rounds pass through 1 extra enemy.', mods: { pierce: { flat: 1 } } },
  incendiary: { name: 'Incendiary rounds', rarity: 'rare', cat: 'Status', unique: true, desc: 'Hits set targets burning: 6 dmg/s for 3 s.', mods: { burn: { flat: 1 } } },
  bigboom: { name: 'Big bangs', rarity: 'rare', cat: 'Damage', desc: 'Cannon and flak blast radius +30%.', mods: { splash: { pct: 0.3 } } },
  scav: { name: 'Scavenger', rarity: 'rare', cat: 'Economy', desc: 'Scrap from kills +50%.', mods: { scrapMul: { pct: 0.5 } } },
  explosive: { name: 'Explosive rounds', rarity: 'epic', cat: 'Damage', unique: true, desc: 'Every 5th MG round explodes.', mods: { explosive: { flat: 1 } } },
  mortar: { name: 'Mortar support', rarity: 'epic', cat: 'Special', unique: true, desc: '3-shell strike where you aim. 25 s cooldown. (R, right click, or MORTAR button)', mods: { mortar: { flat: 1 } } },
  laststand: { name: 'Last stand', rarity: 'epic', cat: 'Defense', unique: true, desc: 'Below 25% HP, damage +50%.', mods: { lastStand: { flat: 1 } } },
  wildfire: { name: 'Wildfire', rarity: 'legendary', cat: 'Status', unique: true, requires: 'incendiary', desc: 'Burning enemies spread fire when they die.', mods: { wildfire: { flat: 1 } } },
};

// Wave tables. Each group: type, count, lane (L/C/R or * for random), start time (s), interval (s).
const G = (type, count, lane, start, interval) => ({ type, count, lane, start, interval });
export function buildWaves() {
  return [
    { groups: [G('rifleman', 8, 'C', 0, 2.5), G('rifleman', 6, 'L', 9, 2.5), G('craft', 1, 'R', 14, 0)] },
    { groups: [G('rifleman', 8, 'C', 0, 2.2), G('runner', 6, 'R', 10, 0.4), G('rifleman', 6, 'L', 6, 2.5), G('transport', 1, '*', 16, 0)] },
    { groups: [G('rifleman', 10, '*', 0, 2), G('runner', 8, 'L', 9, 0.4), G('sapper', 2, 'C', 15, 5), G('armored', 1, 'R', 12, 0), G('craft', 1, 'L', 5, 0)] },
    { groups: [G('rifleman', 12, '*', 0, 1.8), G('runner', 8, 'C', 12, 0.35), G('sapper', 2, 'R', 18, 4), G('heli', 1, '*', 10, 0), G('transport', 1, '*', 20, 0), G('armored', 1, 'L', 6, 0)] },
    { groups: [G('rifleman', 12, '*', 0, 1.8), G('runner', 10, 'R', 8, 0.3), G('sapper', 3, '*', 14, 4), G('tank', 1, 'C', 6, 0), G('armored', 2, '*', 12, 8), G('transport', 1, '*', 18, 0), G('craft', 2, '*', 3, 10)] },
    { groups: [G('rifleman', 14, '*', 0, 1.6), G('runner', 12, 'L', 6, 0.3), G('sapper', 4, '*', 10, 4), G('tank', 1, 'R', 4, 0), G('armored', 2, '*', 14, 6), G('heli', 2, '*', 8, 12), G('transport', 2, '*', 12, 10)] },
    { groups: [G('rifleman', 14, '*', 0, 1.5), G('runner', 14, '*', 5, 0.3), G('sapper', 4, '*', 10, 3.5), G('tank', 2, '*', 3, 12), G('heli', 2, '*', 6, 10), G('craft', 2, '*', 2, 8), G('transport', 1, '*', 16, 0)] },
    { groups: [G('rifleman', 16, '*', 0, 1.4), G('runner', 16, '*', 4, 0.25), G('sapper', 5, '*', 8, 3), G('armored', 3, '*', 4, 6), G('tank', 2, '*', 8, 10), G('heli', 2, '*', 5, 9), G('transport', 2, '*', 10, 10)] },
    { groups: [G('rifleman', 18, '*', 0, 1.3), G('runner', 18, '*', 4, 0.25), G('sapper', 5, '*', 8, 3), G('tank', 3, '*', 2, 8), G('heli', 3, '*', 4, 8), G('transport', 2, '*', 9, 9), G('craft', 3, '*', 1, 7)] },
    { groups: [G('rifleman', 20, '*', 0, 1.2), G('runner', 20, '*', 3, 0.2), G('sapper', 6, '*', 6, 3), G('tank', 3, '*', 2, 7), G('armored', 3, '*', 6, 5), G('heli', 3, '*', 3, 7), G('transport', 3, '*', 7, 7), G('craft', 3, '*', 1, 6)] },
    // boss wave: the heavy tank, bomber runs, and escorts
    { groups: [G('boss', 1, 'C', 1, 0), G('bomber', 4, '*', 12, 18), G('rifleman', 14, '*', 4, 4), G('runner', 12, '*', 15, 1.5), G('heli', 2, '*', 25, 25)] },
  ];
}

// From wave 4, each wave has a 30% chance of one modifier (also raises scrap from kills by 50%).
export const MODIFIERS = [
  { id: 'airraid', name: 'Air raid', desc: 'double aircraft', apply: gs => gs.map(g => (g.type === 'heli' || g.type === 'transport') ? { ...g, count: g.count * 2 || 1 } : g).concat(gs.some(g => g.type === 'heli') ? [] : [G('heli', 1, '*', 8, 0)]) },
  { id: 'armored', name: 'Armored push', desc: 'extra vehicles', apply: gs => gs.concat([G('armored', 1, '*', 5, 0), G('tank', 1, '*', 10, 0)]) },
  { id: 'fog', name: 'Fog', desc: 'short view distance', apply: gs => gs },
  { id: 'night', name: 'Night', desc: 'dark beach', apply: gs => gs },
  { id: 'massdrop', name: 'Mass drop', desc: 'paratroopers incoming', apply: gs => gs.map(g => g.type === 'rifleman' ? { ...g, count: Math.ceil(g.count / 2) } : g).concat([G('transport', 3, '*', 4, 8)]) },
];
