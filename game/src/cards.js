// Card data for SUNHARVEST DUEL. Every card is plain data; engine.js
// interprets the ops list, so a card never carries its own code.
// Power budget (card-game skill): 1 energy = 6 damage or 5 block.
// Suits are told apart by colour AND shape, never by text alone:
//   sun = gold disc, rain = blue drop, seed = green sprout, scythe = red crescent.
// Playing a second card of the same suit in one turn triggers Resonance:
// that card's damage and block numbers grow by RESONANCE_BONUS.

export const RESONANCE_BONUS = 3;

export const SUITS = {
  sun:    { icon: '☀', label: 'SUN',    css: 'suit-sun' },
  rain:   { icon: '💧', label: 'RAIN',   css: 'suit-rain' },
  seed:   { icon: '🌱', label: 'SEED',   css: 'suit-seed' },
  scythe: { icon: '☾', label: 'SCYTHE', css: 'suit-scythe' },
};

// art = panel index in assets/cardart.jpg (3x3 painted sheet):
// 0 terraces  1 rain sprouts  2 glowing seed
// 3 scythe    4 water buffalo 5 river fish
// 6 rice basket 7 firefly hut 8 storm wind
export const CARDS = {
  scythe_slash: { name: 'Scythe Slash', suit: 'scythe', cost: 1, art: 3, rarity: 'starter',
    text: 'Deal <b>6</b> damage.', ops: [['dmg', 6]] },
  terrace_guard: { name: 'Terrace Guard', suit: 'seed', cost: 1, art: 0, rarity: 'starter',
    text: 'Gain <b>5</b> Block.', ops: [['block', 5]] },
  sunburst: { name: 'Sunburst', suit: 'sun', cost: 2, art: 0, rarity: 'starter',
    text: 'Deal <b>13</b> damage.', ops: [['dmg', 13]] },
  rain_blessing: { name: 'Rain Blessing', suit: 'rain', cost: 1, art: 1, rarity: 'starter',
    text: 'Draw <b>2</b> cards.', ops: [['draw', 2]] },

  golden_reap: { name: 'Golden Reap', suit: 'scythe', cost: 2, art: 3, rarity: 'common',
    text: 'Deal <b>9</b> damage. Gain <b>5</b> Block.', ops: [['dmg', 9], ['block', 5]] },
  buffalo_charge: { name: 'Buffalo Charge', suit: 'seed', cost: 2, art: 4, rarity: 'common',
    text: 'Deal <b>12</b> damage.', ops: [['dmg', 12]] },
  river_leap: { name: 'River Leap', suit: 'rain', cost: 0, art: 5, rarity: 'common',
    text: 'Deal <b>3</b> damage. Draw <b>1</b>.', ops: [['dmg', 3], ['draw', 1]] },
  seed_wall: { name: 'Seed Wall', suit: 'seed', cost: 2, art: 2, rarity: 'common',
    text: 'Gain <b>11</b> Block.', ops: [['block', 11]] },
  first_light: { name: 'First Light', suit: 'sun', cost: 1, art: 0, rarity: 'common',
    text: 'Gain <b>1</b> energy. Deal <b>4</b> damage.', ops: [['energy', 1], ['dmg', 4]] },
  monsoon: { name: 'Monsoon', suit: 'rain', cost: 2, art: 1, rarity: 'common',
    text: 'Deal <b>7</b> damage. Weaken the foe by <b>3</b>.', ops: [['dmg', 7], ['weaken', 3]] },
  harvest_feast: { name: 'Harvest Feast', suit: 'seed', cost: 1, art: 6, rarity: 'common',
    text: 'Heal <b>6</b>. Gain <b>4</b> Block.', ops: [['heal', 6], ['block', 4]] },
  twin_sickles: { name: 'Twin Sickles', suit: 'scythe', cost: 1, art: 3, rarity: 'common',
    text: 'Deal <b>3</b> damage twice.', ops: [['dmg', 3], ['dmg', 3]] },

  solar_flare: { name: 'Solar Flare', suit: 'sun', cost: 3, art: 0, rarity: 'rare',
    text: 'Deal <b>20</b> damage.', ops: [['dmg', 20]] },
  storm_dance: { name: 'Storm Dance', suit: 'rain', cost: 2, art: 8, rarity: 'rare',
    text: 'Deal <b>8</b> damage. Draw <b>2</b>.', ops: [['dmg', 8], ['draw', 2]] },
  ancient_seed: { name: 'Ancient Seed', suit: 'seed', cost: 2, art: 2, rarity: 'rare',
    text: 'Gain <b>8</b> Block. Heal <b>5</b>. Draw <b>1</b>.',
    ops: [['block', 8], ['heal', 5], ['draw', 1]] },
  firefly_swarm: { name: 'Firefly Swarm', suit: 'sun', cost: 1, art: 7, rarity: 'rare',
    text: 'Deal <b>5</b> damage. Weaken the foe by <b>4</b>.', ops: [['dmg', 5], ['weaken', 4]] },
  threshing_floor: { name: 'Threshing Floor', suit: 'scythe', cost: 3, art: 6, rarity: 'rare',
    text: 'Deal <b>11</b> damage. Gain <b>9</b> Block.', ops: [['dmg', 11], ['block', 9]] },
  sky_mirror: { name: 'Sky Mirror Paddy', suit: 'rain', cost: 1, art: 5, rarity: 'rare',
    text: 'Gain <b>6</b> Block. Gain <b>1</b> energy.', ops: [['block', 6], ['energy', 1]] },
};

// Upgraded (+) versions: every draftable card, damage and Block +3,
// offered from the second warden on. Generated from the base data so
// the two can never drift apart.
for (const [id, def] of Object.entries(CARDS)) {
  if (def.rarity === 'starter') continue;
  CARDS[`${id}+`] = {
    ...def,
    name: `${def.name}+`,
    rarity: `${def.rarity}+`,
    ops: def.ops.map(([op, n]) => [op, op === 'dmg' || op === 'block' ? n + 3 : n]),
    text: `${def.text} <i>Upgraded: damage &amp; Block +3.</i>`,
  };
}

export const STARTER_DECK = [
  'scythe_slash', 'scythe_slash', 'scythe_slash', 'scythe_slash',
  'terrace_guard', 'terrace_guard', 'terrace_guard', 'terrace_guard',
  'sunburst', 'rain_blessing',
];

export const REWARD_POOL = Object.keys(CARDS)
  .filter((id) => CARDS[id].rarity !== 'starter' && !id.endsWith('+'));

// The three wardens of the run. Intent cycles are fixed and readable:
// the player always sees the next move and can counter it (block the
// heavy, race the guard, weaken the charge). Damage grows each act.
export const WARDENS = [
  { name: 'The Cracked Scarecrow', title: 'first warden of the dry rows', hp: 52,
    cycle: [['attack', 9], ['attack', 11], ['guard', 9], ['heavy', 16]] },
  { name: 'The Sun-Eater', title: 'second warden, drinker of noon', hp: 72,
    cycle: [['attack', 11], ['charge', 0], ['heavy', 20], ['guard', 11], ['attack', 13]] },
  { name: 'The Drought King', title: 'last warden of the cracked fields', hp: 96,
    cycle: [['attack', 12], ['attack', 14], ['guard', 13], ['charge', 0], ['heavy', 23]] },
];

export const HERO = { name: 'Keeper of the Terraces', hp: 62, energy: 3, draw: 5 };

// Relics: after each warden, draft a card OR take the offered relic.
// Each one bends a rule the player already understands.
export const RELICS = {
  sun_dial: { icon: '☀', name: 'Sun Dial',
    text: 'Resonance grows to <b>+5</b> instead of +3.' },
  rain_barrel: { icon: '🌧', name: 'Rain Barrel',
    text: 'Heal <b>3 HP</b> at the start of every turn.' },
  golden_sickle: { icon: '☾', name: 'Golden Sickle',
    text: 'Your first attack each turn deals <b>+4</b> damage.' },
  terrace_heart: { icon: '🌱', name: 'Terrace Heart',
    text: '<b>+12</b> max HP, and heal 12 now.' },
};
