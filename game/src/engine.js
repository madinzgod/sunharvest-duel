// SUNHARVEST DUEL rules engine: pure state, no DOM, seeded RNG.
// Zones: drawPile / hand / discardPile / limbo (the card being played).
// Every card instance has a unique id and lives in exactly one zone.
import { CARDS, HERO, RELICS, RESONANCE_BONUS, STARTER_DECK, WARDENS, REWARD_POOL } from './cards.js';

export function resonanceBonus(run) {
  return run.relics.includes('sun_dial') ? RESONANCE_BONUS + 2 : RESONANCE_BONUS;
}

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
    battle: null, rewardChoices: [], relicOffer: null, relics: [], log: [],
  };
}

export function wardenFor(run) {
  if (run.act < WARDENS.length) return WARDENS[run.act];
  // Endless Harvest: the wardens return, stronger every cycle.
  const cycle = Math.floor(run.act / WARDENS.length);
  const base = WARDENS[run.act % WARDENS.length];
  return {
    name: `${base.name} ✦${cycle + 1}`,
    title: `endless harvest, cycle ${cycle + 1}`,
    hp: Math.round(base.hp * (1 + cycle * 0.35)),
    cycle: base.cycle.map(([kind, n]) =>
      [kind, kind === 'charge' ? n : n + cycle * 2]),
  };
}

export function startBattle(run) {
  const warden = wardenFor(run);
  const battle = {
    warden, foeHp: warden.hp, foeMaxHp: warden.hp, foeBlock: 0,
    heroBlock: 0, energy: HERO.energy, turn: 1,
    drawPile: shuffle(run.deck.map((c) => makeInstance(c.cardId)), run.rng),
    hand: [], discardPile: [], limbo: [],
    intentIndex: 0, weaken: 0, suitsThisTurn: {}, chain: 0, floodgate: false,
    attackedThisTurn: false,
    foeHandSize: 5, over: false, won: false,
  };
  run.battle = battle;
  run.phase = 'battle';
  drawCards(run, HERO.draw);
  return battle;
}

export function isEnraged(battle) {
  return battle.foeHp > 0 && battle.foeHp <= battle.foeMaxHp * 0.3;
}

export function currentIntent(battle) {
  const [kind, base] = battle.warden.cycle[battle.intentIndex % battle.warden.cycle.length];
  // Enrage: below 30% HP the warden's blows land 3 harder — shown in
  // the intent, so the player can plan the finishing turn around it.
  const amount = (kind === 'attack' || kind === 'heavy') && isEnraged(battle)
    ? base + 2 : base;
  const weakened = kind === 'attack' || kind === 'heavy'
    ? Math.max(0, amount - battle.weaken) : amount;
  return { kind, amount, weakened, enraged: isEnraged(battle) };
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
    let amount = resonance && (op === 'dmg' || op === 'block')
      ? base + resonanceBonus(run) : base;
    if (op === 'dmg' && run.relics.includes('golden_sickle') && !b.attackedThisTurn) {
      amount += 4;
      events.push({ type: 'relic', amount: 4, resonance });
    }
    if (op === 'dmg') b.attackedThisTurn = true;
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
  b.attackedThisTurn = false;
  if (run.relics.includes('rain_barrel')) {
    run.heroHp = Math.min(run.heroMaxHp, run.heroHp + 3);
  }
  if (!b.floodgate) b.heroBlock = 0;
  b.floodgate = false;
  b.suitsThisTurn = {};
  b.chain = 0;
  drawCards(run, HERO.draw);
  return action;
}

export function rewardChoices(run) {
  // From the second warden on, the draft offers upgraded (+) cards.
  const base = run.act >= 1 ? REWARD_POOL.map((id) => `${id}+`) : REWARD_POOL;
  const pool = shuffle([...base], run.rng);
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

export function relicOffer(run) {
  const pool = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  if (!pool.length) return null;
  return pool[Math.floor(run.rng() * pool.length)];
}

export function claimReward(run, cardId, relicId = null) {
  if (cardId) run.deck.push(makeInstance(cardId));
  if (relicId && !run.relics.includes(relicId)) {
    run.relics.push(relicId);
    if (relicId === 'terrace_heart') {
      run.heroMaxHp += 12;
      run.heroHp += 12;
    }
  }
  run.heroHp = Math.min(run.heroMaxHp, run.heroHp + 10);
  run.act++;
  run.felled = (run.felled || 0) + 1;
  if (run.act >= WARDENS.length && !run.endless) { run.phase = 'victory'; return; }
  startBattle(run);
}

// What a card would do right now, for the hover preview: total damage
// through the foe's Block, whether it resonates, and whether it kills.
export function previewCard(run, instance) {
  const b = run.battle;
  const def = CARDS[instance.cardId];
  const resonance = (b.suitsThisTurn[def.suit] || 0) >= 1;
  let damage = 0, block = 0, sickleLeft = run.relics.includes('golden_sickle')
    && !b.attackedThisTurn;
  for (const [op, base] of def.ops) {
    const amount = resonance && (op === 'dmg' || op === 'block')
      ? base + resonanceBonus(run) : base;
    if (op === 'dmg') {
      damage += amount + (sickleLeft ? 4 : 0);
      sickleLeft = false;
    }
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
