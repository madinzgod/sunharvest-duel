// SUNHARVEST DUEL rules engine: pure state, no DOM, seeded RNG.
// Zones: drawPile / hand / discardPile / limbo (the card being played).
// Every card instance has a unique id and lives in exactly one zone.
import { CARDS, HERO, RESONANCE_BONUS, STARTER_DECK, WARDENS, REWARD_POOL } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

let nextInstanceId = 1;
export function makeInstance(cardId) {
  return { uid: nextInstanceId++, cardId };
}

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    rng, seed,
    heroHp: HERO.hp, heroMaxHp: HERO.hp,
    deck: STARTER_DECK.map(makeInstance),
    act: 0, phase: 'title', // title | battle | reward | victory | defeat
    battle: null, rewardChoices: [], log: [],
  };
}

export function startBattle(run) {
  const warden = WARDENS[run.act];
  const battle = {
    warden, foeHp: warden.hp, foeMaxHp: warden.hp, foeBlock: 0,
    heroBlock: 0, energy: HERO.energy, turn: 1,
    drawPile: shuffle(run.deck.map((c) => makeInstance(c.cardId)), run.rng),
    hand: [], discardPile: [], limbo: [],
    intentIndex: 0, weaken: 0, suitsThisTurn: {}, chain: 0, floodgate: false,
    foeHandSize: 5, over: false, won: false,
  };
  run.battle = battle;
  run.phase = 'battle';
  drawCards(run, HERO.draw);
  return battle;
}

export function currentIntent(battle) {
  const [kind, amount] = battle.warden.cycle[battle.intentIndex % battle.warden.cycle.length];
  const weakened = kind === 'attack' || kind === 'heavy'
    ? Math.max(0, amount - battle.weaken) : amount;
  return { kind, amount, weakened };
}

export function drawCards(run, n) {
  const b = run.battle;
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (b.drawPile.length === 0) {
      if (b.discardPile.length === 0) break;
      b.drawPile = shuffle(b.discardPile, run.rng);
      b.discardPile = [];
    }
    const card = b.drawPile.pop();
    b.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function canPlay(run, instance) {
  const b = run.battle;
  return b && !b.over && b.hand.includes(instance)
    && b.energy >= CARDS[instance.cardId].cost;
}

// Plays a card, returns a list of effect events for the renderer:
// {type:'dmg'|'block'|'heal'|'draw'|'energy'|'weaken', amount, resonance}
export function playCard(run, instance) {
  const b = run.battle;
  if (!canPlay(run, instance)) return null;
  const def = CARDS[instance.cardId];
  b.energy -= def.cost;
  b.hand = b.hand.filter((c) => c !== instance);
  b.limbo.push(instance);

  const seen = b.suitsThisTurn[def.suit] || 0;
  const resonance = seen >= 1;
  b.suitsThisTurn[def.suit] = seen + 1;
  b.chain = resonance ? b.chain + 1 : 0;
  // Floodgate: any Rain card played this turn keeps your Block
  // standing into the next turn instead of washing away.
  if (def.suit === 'rain') b.floodgate = true;

  const events = [];
  for (const [op, base] of def.ops) {
    const amount = resonance && (op === 'dmg' || op === 'block')
      ? base + RESONANCE_BONUS : base;
    if (op === 'dmg') {
      const through = Math.max(0, amount - b.foeBlock);
      b.foeBlock = Math.max(0, b.foeBlock - amount);
      b.foeHp -= through;
      events.push({ type: 'dmg', amount, through, resonance });
    } else if (op === 'block') {
      b.heroBlock += amount;
      events.push({ type: 'block', amount, resonance });
    } else if (op === 'heal') {
      run.heroHp = Math.min(run.heroMaxHp, run.heroHp + amount);
      events.push({ type: 'heal', amount, resonance });
    } else if (op === 'draw') {
      const drawn = drawCards(run, amount);
      events.push({ type: 'draw', amount: drawn.length, drawn, resonance });
    } else if (op === 'energy') {
      b.energy += amount;
      events.push({ type: 'energy', amount, resonance });
    } else if (op === 'weaken') {
      b.weaken += amount;
      events.push({ type: 'weaken', amount, resonance });
    }
  }
  b.limbo = b.limbo.filter((c) => c !== instance);
  b.discardPile.push(instance);
  if (b.foeHp <= 0) { b.over = true; b.won = true; }
  return { def, resonance, events };
}

// Ends the player turn: discard hand, foe acts on its shown intent,
// then a fresh turn begins. Returns the foe's action event.
export function endTurn(run) {
  const b = run.battle;
  if (!b || b.over) return null;
  b.discardPile.push(...b.hand);
  b.hand = [];
  const intent = currentIntent(b);
  let dealt = 0;
  if (intent.kind === 'attack' || intent.kind === 'heavy') {
    dealt = Math.max(0, intent.weakened - b.heroBlock);
    b.heroBlock = Math.max(0, b.heroBlock - intent.weakened);
    run.heroHp -= dealt;
  } else if (intent.kind === 'guard') {
    b.foeBlock += intent.amount;
  }
  const action = { ...intent, dealt };
  b.intentIndex++;
  b.weaken = 0;
  if (run.heroHp <= 0) { b.over = true; b.won = false; run.phase = 'defeat'; return action; }
  b.turn++;
  b.energy = HERO.energy;
  if (!b.floodgate) b.heroBlock = 0;
  b.floodgate = false;
  b.suitsThisTurn = {};
  b.chain = 0;
  drawCards(run, HERO.draw);
  return action;
}

export function rewardChoices(run) {
  const pool = shuffle([...REWARD_POOL], run.rng);
  const picks = [];
  const suitsSeen = new Set();
  for (const id of pool) {
    if (picks.length >= 3) break;
    if (suitsSeen.has(CARDS[id].suit) && picks.length < 2) continue;
    suitsSeen.add(CARDS[id].suit);
    picks.push(id);
  }
  while (picks.length < 3) picks.push(pool[picks.length]);
  return picks;
}

export function claimReward(run, cardId) {
  if (cardId) run.deck.push(makeInstance(cardId));
  run.heroHp = Math.min(run.heroMaxHp, run.heroHp + 10);
  run.act++;
  if (run.act >= WARDENS.length) { run.phase = 'victory'; return; }
  startBattle(run);
}

// What a card would do right now, for the hover preview: total damage
// through the foe's Block, whether it resonates, and whether it kills.
export function previewCard(run, instance) {
  const b = run.battle;
  const def = CARDS[instance.cardId];
  const resonance = (b.suitsThisTurn[def.suit] || 0) >= 1;
  let damage = 0, block = 0;
  for (const [op, base] of def.ops) {
    const amount = resonance && (op === 'dmg' || op === 'block')
      ? base + RESONANCE_BONUS : base;
    if (op === 'dmg') damage += amount;
    if (op === 'block') block += amount;
  }
  const through = Math.max(0, damage - b.foeBlock);
  return {
    def, resonance, damage, block, through,
    foeAfter: Math.max(0, b.foeHp - through),
    lethal: through >= b.foeHp && damage > 0,
    floodgate: def.suit === 'rain',
  };
}

export function zoneInvariant(run) {
  const b = run.battle;
  if (!b) return true;
  const ids = [...b.drawPile, ...b.hand, ...b.discardPile, ...b.limbo].map((c) => c.uid);
  return new Set(ids).size === ids.length && ids.length === run.deck.length;
}
