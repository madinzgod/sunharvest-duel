// SUNHARVEST DUEL rules engine: pure state, no DOM, seeded RNG.
// Zones: drawPile / hand / discardPile / limbo (the card being played).
// Every card instance has a unique id and lives in exactly one zone.
import {
  CARDS, HERO, RELICS, RESONANCE_BONUS, ROWS, SEASON_BONUS, SEASONS,
  STARTER_DECK, WARDENS, REWARD_POOL,
} from './cards.js';

// Terrace Rows (v9): battle.row is 0 high / 1 mid / 2 low. The row
// bonus folds into damage, Block and heal numbers exactly like
// Resonance and Season do, and the incoming modifier folds into the
// warden's shown intent — position is never a hidden number.
export function rowOf(battle) { return ROWS[battle.row]; }
export function rowBonus(battle, op) {
  const row = ROWS[battle.row];
  return op === 'dmg' ? row.dmg : op === 'block' ? row.block
    : op === 'heal' ? row.heal : 0;
}
export function canShift(run, dir) {
  const b = run.battle;
  return b && !b.over && !b.rowShifted
    && b.row + dir >= 0 && b.row + dir < ROWS.length;
}
export function shiftRow(run, dir) {
  if (!canShift(run, dir)) return null;
  const b = run.battle;
  b.row += dir;
  b.rowShifted = true;
  return ROWS[b.row];
}

// Combo Chain (v7): Resonance no longer pays a flat +3. The second
// matching suit pays +3, the third +5, the fourth +7 — chaining a
// whole hand of one suit is the biggest swing in the game, and the
// chain counter is shown on the banner so the player can chase it.
export function resonanceBonus(run, chain = 1) {
  const base = run.relics.includes('sun_dial') ? RESONANCE_BONUS + 2 : RESONANCE_BONUS;
  return base + Math.max(0, chain - 1) * 2;
}

// Season Wheel: turn 1 is Sun, then Rain, Seed, Scythe, repeat.
// Deterministic and visible one turn ahead (nextSeason).
export function seasonOf(battle) {
  return SEASONS[(battle.turn - 1) % SEASONS.length];
}
export function nextSeason(battle) {
  return SEASONS[battle.turn % SEASONS.length];
}
export function inSeason(battle, suit) {
  return seasonOf(battle) === suit;
}

// Boss phase 2: below half HP the warden breaks (see cards.js).
export function inPhase2(battle) {
  return battle.foeHp > 0 && battle.foeHp <= battle.foeMaxHp * 0.5;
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
    phase2: base.phase2, portrait: base.portrait,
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
    row: 1, rowShifted: false,
    attackedThisTurn: false, phase2Announced: false, mulliganUsed: false,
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
  // Phase 2 (<50% HP): blows +2. Enrage (<30%): +2 more. Both are
  // folded into the shown intent number, never hidden.
  const phaseBonus = (kind === 'attack' || kind === 'heavy') && inPhase2(battle) ? 1 : 0;
  const amount = (kind === 'attack' || kind === 'heavy') && isEnraged(battle)
    ? base + 2 + phaseBonus : base + phaseBonus;
  const weakened = kind === 'attack' || kind === 'heavy'
    ? Math.max(0, amount - battle.weaken) : amount;
  return { kind, amount, weakened, enraged: isEnraged(battle), phase2: inPhase2(battle) };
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

// Mulligan (v8): once per battle, before playing anything, shuffle
// the opening hand back and redraw — the classic fix for a dead hand
// of five Block cards against a guard intent. One use, turn 1 only.
export function canMulligan(run) {
  const b = run.battle;
  return b && !b.over && b.turn === 1 && !b.mulliganUsed
    && Object.keys(b.suitsThisTurn).length === 0;
}
export function mulligan(run) {
  if (!canMulligan(run)) return null;
  const b = run.battle;
  b.mulliganUsed = true;
  b.drawPile = shuffle([...b.drawPile, ...b.hand], run.rng);
  b.hand = [];
  return drawCards(run, HERO.draw);
}

// Bury one scried card at the bottom of the draw pile. The card
// stays in the draw zone, so the zone invariant is untouched; only
// the order the future deals in changes.
export function scryBottom(run, uid) {
  const b = run.battle;
  const i = b.drawPile.findIndex((c) => c.uid === uid);
  if (i < 0) return false;
  const [card] = b.drawPile.splice(i, 1);
  b.drawPile.unshift(card);
  return true;
}

// Deck thinning (v8): at the reward, removing a starter is often
// stronger than adding a card — every added card dilutes the deck
// (a specific card is 5/deckSize of a hand), so removal is offered
// as a first-class reward choice.
export function removeFromDeck(run, cardId) {
  const i = run.deck.findIndex((c) => c.cardId === cardId);
  if (i < 0 || run.deck.length <= 6) return false;
  run.deck.splice(i, 1);
  return true;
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
  const season = inSeason(b, def.suit);
  const bonus = (resonance ? resonanceBonus(run, b.chain) : 0)
    + (season ? SEASON_BONUS : 0);
  // Floodgate: any Rain card played this turn keeps your Block
  // standing into the next turn instead of washing away.
  if (def.suit === 'rain') b.floodgate = true;

  const events = [];
  for (const [op, base] of def.ops) {
    let amount = (op === 'dmg' || op === 'block')
      ? base + bonus + rowBonus(b, op)
      : op === 'heal' ? base + rowBonus(b, op) : base;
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
    } else if (op === 'season_draw') {
      // Season payoff op: only pays when the card's suit is in season.
      const drawn = season ? drawCards(run, amount) : [];
      events.push({ type: 'draw', amount: drawn.length, drawn, resonance, season });
    } else if (op === 'scry') {
      // Scry (v9): peek at the top of the draw pile (the end of the
      // array — drawCards pops). The renderer offers burying one of
      // them at the bottom via scryBottom; keeping all is also legal.
      const peek = b.drawPile.slice(-amount).reverse();
      events.push({ type: 'scry', amount: peek.length, peek, resonance });
    }
  }
  b.limbo = b.limbo.filter((c) => c !== instance);
  b.discardPile.push(instance);
  if (b.foeHp <= 0) { b.over = true; b.won = true; }
  return { def, resonance, season, chain: b.chain, bonus, events };
}

// Ends the player turn: discard hand, foe acts on its shown intent,
// then a fresh turn begins. Returns the foe's action event.
export function endTurn(run) {
  const b = run.battle;
  if (!b || b.over) return null;
  b.discardPile.push(...b.hand);
  b.hand = [];
  // Phase 2 rooting: the broken warden braces for 5 Block each turn
  // before it acts — chip damage stops working, burst or weaken wins.
  const rooted = inPhase2(b) ? 3 : 0;
  if (rooted) b.foeBlock += rooted;
  const intent = currentIntent(b);
  // Terrace position cuts both ways: high ground takes +3 on every
  // blow, the low flooded row shrugs 2 off. Applied before Block,
  // and the intent label already showed the modified number.
  const rowIncoming = ROWS[b.row].incoming;
  const blow = Math.max(0, intent.weakened + rowIncoming);
  let dealt = 0;
  if (intent.kind === 'attack' || intent.kind === 'heavy') {
    dealt = Math.max(0, blow - b.heroBlock);
    b.heroBlock = Math.max(0, b.heroBlock - blow);
    run.heroHp -= dealt;
  } else if (intent.kind === 'guard') {
    b.foeBlock += intent.amount;
  }
  const action = { ...intent, blow, rowIncoming, dealt, rooted, season: seasonOf(b) };
  b.intentIndex++;
  b.weaken = 0;
  if (run.heroHp <= 0) { b.over = true; b.won = false; run.phase = 'defeat'; return action; }
  b.turn++;
  b.energy = HERO.energy;
  b.rowShifted = false;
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
  const season = inSeason(b, def.suit);
  const chain = resonance ? b.chain + 1 : 0;
  const bonus = (resonance ? resonanceBonus(run, chain) : 0)
    + (season ? SEASON_BONUS : 0);
  let damage = 0, block = 0, sickleLeft = run.relics.includes('golden_sickle')
    && !b.attackedThisTurn;
  for (const [op, base] of def.ops) {
    const amount = (op === 'dmg' || op === 'block')
      ? base + bonus + rowBonus(b, op) : base;
    if (op === 'dmg') {
      damage += amount + (sickleLeft ? 4 : 0);
      sickleLeft = false;
    }
    if (op === 'block') block += amount;
  }
  const through = Math.max(0, damage - b.foeBlock);
  return {
    def, resonance, season, chain, bonus, damage, block, through,
    row: ROWS[b.row], scry: def.ops.some(([op]) => op === 'scry'),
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
