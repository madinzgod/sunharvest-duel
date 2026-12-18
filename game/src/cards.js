// Card data for SUNHARVEST DUEL. Every card is plain data; engine.js
// interprets the ops list, so a card never carries its own code.
// Power budget (card-game skill): 1 energy = 6 damage or 5 block.
// Suits are told apart by colour AND shape, never by text alone:
//   sun = gold disc, rain = blue drop, seed = green sprout, scythe = red crescent.
// Playing a second card of the same suit in one turn triggers Resonance:
// that card's damage and block numbers grow by RESONANCE_BONUS.

export const RESONANCE_BONUS = 3;

// Season Wheel (v7): the season turns every round — Sun, Rain, Seed,
// Scythe, repeat. A card whose suit matches the season is IN SEASON:
// its damage and Block grow by SEASON_BONUS, stacking with Resonance.
// The wheel is always visible, so planning a hand around next
// season is a real decision, not a dice roll.
export const SEASON_BONUS = 2;
export const SEASONS = ['sun', 'rain', 'seed', 'scythe'];

// Terrace Rows (v9): board position is a real decision. The Keeper
// stands on one of three terraces and may shift one row per turn
// (free, before or after playing cards). HIGH ground hits harder but
// the warden's blows land harder too; the LOW flooded row guards and
// heals but blunts nothing you deal; MID is the balanced step
// between them. Reading the intent and stepping to the right row —
// high to burst a guard turn, low to weather a heavy — is the
// positioning game the duel was missing.
// Sim-tuned: the first cut (high +3, mid +1/+1, low Block +4) took
// the greedy bot from 62.9% to 94.8% wins — positioning must matter
// without deciding the run by itself, so mid pays nothing and the
// high row's extra damage is bought with a real +3 taken.
export const ROWS = [
  { name: 'HIGH TERRACE', icon: '▲', dmg: 2, block: 0, heal: 0, incoming: 3,
    text: 'damage +2 · blows taken +3' },
  { name: 'MID TERRACE', icon: '◆', dmg: 0, block: 0, heal: 0, incoming: 0,
    text: 'no bonus, no risk' },
  { name: 'LOW TERRACE', icon: '▼', dmg: 0, block: 3, heal: 1, incoming: -2,
    text: 'Block +3 · heal +1 · blows taken −2' },
];

export const SUITS = {
  sun:    { icon: '☀', label: 'SUN',    css: 'suit-sun' },
  rain:   { icon: '💧', label: 'RAIN',   css: 'suit-rain' },
  seed:   { icon: '🌱', label: 'SEED',   css: 'suit-seed' },
  scythe: { icon: '☾', label: 'SCYTHE', css: 'suit-scythe' },
};

// art = panel index in assets/cardart.jpg (3x3 painted sheet, v7:
// every panel a different dominant colour so suits read at a glance):
// 0 gold sunrise terraces  1 turquoise monsoon  2 night glowing seed
// 3 crimson sickle         4 white buffalo      5 red koi rapids
// 6 rice basket hut        7 purple firefly hut 8 teal storm wind
// Starters each own a panel: scythe=3 crimson, guard=2 night seed,
// sunburst=0 gold, rain=1 turquoise — no two starter arts alike.
export const CARDS = {
  scythe_slash: { name: 'Scythe Slash', suit: 'scythe', cost: 1, art: 3, rarity: 'starter',
    text: 'Deal <b>6</b> damage.', ops: [['dmg', 6]] },
  terrace_guard: { name: 'Terrace Guard', suit: 'seed', cost: 1, art: 2, rarity: 'starter',
    text: 'Gain <b>5</b> Block.', ops: [['block', 5]] },
  sunburst: { name: 'Sunburst', suit: 'sun', cost: 2, art: 0, rarity: 'starter',
    text: 'Deal <b>13</b> damage.', ops: [['dmg', 13]] },
  rain_blessing: { name: 'Rain Blessing', suit: 'rain', cost: 1, art: 1, rarity: 'starter',
    text: 'Draw <b>2</b> cards. <b>Scry 2</b>.', ops: [['draw', 2], ['scry', 2]] },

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

  // v7 season payoffs: one per suit, priced for the turn their season
  // lands — hold them for the wheel or spend them plain.
  solstice_blade: { name: 'Solstice Blade', suit: 'sun', cost: 2, art: 7, rarity: 'rare',
    text: 'Deal <b>10</b> damage. If in season, draw <b>1</b>.',
    ops: [['dmg', 10], ['season_draw', 1]] },
  deluge_gate: { name: 'Deluge Gate', suit: 'rain', cost: 2, art: 8, rarity: 'rare',
    text: 'Gain <b>9</b> Block. Weaken the foe by <b>2</b>.',
    ops: [['block', 9], ['weaken', 2]] },
  root_bastion: { name: 'Root Bastion', suit: 'seed', cost: 1, art: 4, rarity: 'common',
    text: 'Gain <b>4</b> Block. Heal <b>3</b>.', ops: [['block', 4], ['heal', 3]] },
  crimson_reap: { name: 'Crimson Reap', suit: 'scythe', cost: 2, art: 6, rarity: 'rare',
    text: 'Deal <b>8</b> damage. Heal <b>4</b>.', ops: [['dmg', 8], ['heal', 4]] },

  // v9 scry cards, one per suit: look at the top cards of the draw
  // pile and bury one at the bottom. Scry turns the next draw from
  // luck into a plan — bury the Guard before a charge turn, keep the
  // Sunburst on top for the season you can see coming.
  terrace_oracle: { name: 'Terrace Oracle', suit: 'rain', cost: 1, art: 5, rarity: 'common',
    text: '<b>Scry 3</b>. Draw <b>1</b>.', ops: [['scry', 3], ['draw', 1]] },
  high_sun_spear: { name: 'High Sun Spear', suit: 'sun', cost: 2, art: 7, rarity: 'rare',
    text: 'Deal <b>10</b> damage. <b>Scry 2</b>.', ops: [['dmg', 10], ['scry', 2]] },
  lowland_roots: { name: 'Lowland Roots', suit: 'seed', cost: 1, art: 4, rarity: 'common',
    text: 'Gain <b>5</b> Block. <b>Scry 2</b>.', ops: [['block', 5], ['scry', 2]] },
  moonlit_reaping: { name: 'Moonlit Reaping', suit: 'scythe', cost: 2, art: 6, rarity: 'rare',
    text: 'Deal <b>8</b> damage. Heal <b>3</b>. <b>Scry 2</b>.',
    ops: [['dmg', 8], ['heal', 3], ['scry', 2]] },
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
// phase2 (v7): below half HP each warden breaks into a second phase —
// named on screen, blows land +1 harder and it roots itself for
// 3 Block every turn (sim-tuned: 5 Block/turn crashed the greedy bot
// from 73% to 23% wins; 3 lands at 63%, hard but fair). The intent
// shows the numbers, so the phase is a planning problem, never a surprise.
export const WARDENS = [
  { name: 'The Cracked Scarecrow', title: 'first warden of the dry rows', hp: 52,
    portrait: 'assets/warden-scarecrow.jpg', phase2: 'STRAW UNBOUND',
    cycle: [['attack', 9], ['attack', 11], ['guard', 9], ['heavy', 16]] },
  { name: 'The Sun-Eater', title: 'second warden, drinker of noon', hp: 72,
    portrait: 'assets/warden-suneater.jpg', phase2: 'ECLIPSE HUNGER',
    cycle: [['attack', 11], ['charge', 0], ['heavy', 20], ['guard', 11], ['attack', 13]] },
  { name: 'The Drought King', title: 'last warden of the cracked fields', hp: 96,
    portrait: 'assets/warden-king.jpg', phase2: 'THE CRACKED CROWN',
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
