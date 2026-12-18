// DOM rendering for SUNHARVEST DUEL: card elements, life bars, intent,
// resonance banner and the run map. Pure presentation — all rules live
// in engine.js, all data in cards.js.
import { CARDS, RELICS, ROWS, SUITS, WARDENS } from './cards.js';
import {
  canShift, currentIntent, seasonOf, nextSeason, inSeason, inPhase2,
  resonanceBonus,
} from './engine.js';

const $ = (id) => document.getElementById(id);

export function artPosition(panel) {
  const col = panel % 3, row = Math.floor(panel / 3);
  return `${col * 50}% ${row * 50}%`;
}

export function cardElement(cardId, { keyHint = null, resonant = false, season = false } = {}) {
  const def = CARDS[cardId];
  const suit = SUITS[def.suit];
  const el = document.createElement('div');
  const rarityFrame = def.rarity.startsWith('rare') ? ' frame-rare'
    : def.rarity.endsWith('+') ? ' frame-upgraded' : '';
  el.className = `card frame-${def.suit}${resonant ? ' resonant' : ''}`
    + `${season ? ' in-season' : ''}${rarityFrame}`;
  el.dataset.cardId = cardId;
  el.innerHTML = `
    <div class="cost">${def.cost}</div>
    <div class="suit-badge ${suit.css}" title="${suit.label}">${suit.icon}</div>
    <div class="art" style="background-image:url('assets/cardart.jpg');
      background-position:${artPosition(def.art)}"></div>
    <div class="cname">${def.name}</div>
    <div class="ctype" style="color:${suitColor(def.suit)}">${suit.icon} ${suit.label} · ${def.rarity}</div>
    <div class="ctext">${def.text}</div>
    ${season ? '<div class="season-tag">IN SEASON +2</div>' : ''}
    ${keyHint ? `<div class="key-hint">${keyHint}</div>` : ''}`;
  return el;
}

export function suitColor(suit) {
  return { sun: '#b45309', rain: '#0369a1', seed: '#15803d', scythe: '#b91c1c' }[suit];
}

export function renderRunMap(run) {
  const map = $('run-map');
  map.innerHTML = WARDENS.map((w, i) => {
    const cls = i < run.act ? 'done' : i === run.act ? 'now' : '';
    const mark = i < run.act ? '✓ ' : '';
    return `${i ? '<span class="arrow">➜</span>' : ''}<span class="node ${cls}">${mark}${w.name.replace('The ', '')}</span>`;
  }).join('');
}

const INTENT_LABEL = {
  attack: (n) => `⚔ INTENT: strikes for ${n}`,
  heavy: (n) => `💥 INTENT: HEAVY blow for ${n} — block it!`,
  guard: (n) => `🛡 INTENT: raises ${n} Block`,
  charge: () => '🌀 INTENT: charging a heavy blow…',
};

export function renderBattle(run, { dealtUids = new Set() } = {}) {
  const b = run.battle;
  renderRunMap(run);
  if (b.warden.portrait && !$('foe-portrait').src.endsWith(b.warden.portrait)) {
    $('foe-portrait').src = b.warden.portrait;
    $('foe-portrait').alt = b.warden.name;
  }
  $('foe-name').textContent = b.warden.name;
  $('foe-title').textContent = b.warden.title;
  $('foe-hp-fill').style.width = `${Math.max(0, (b.foeHp / b.foeMaxHp) * 100)}%`;
  $('foe-hp-text').textContent = `${Math.max(0, b.foeHp)} / ${b.foeMaxHp} HP`;
  toggleBlock($('foe-block'), b.foeBlock);
  $('hero-hp-fill').style.width = `${Math.max(0, (run.heroHp / run.heroMaxHp) * 100)}%`;
  $('hero-hp-text').textContent = `${Math.max(0, run.heroHp)} / ${run.heroMaxHp} HP`;
  toggleBlock($('hero-block'), b.heroBlock);

  const intent = currentIntent(b);
  const intentEl = $('intent');
  intentEl.className = intent.kind === 'guard' ? 'guard' : intent.kind === 'charge' ? 'charge' : '';
  intentEl.id = 'intent';
  // The shown blow already includes your terrace row: high ground
  // takes +3, the low row shrugs 2 off — labelled so it never hides.
  const rowIn = ROWS[b.row].incoming;
  const shownBlow = Math.max(0, intent.weakened + rowIn);
  $('intent-text').textContent = INTENT_LABEL[intent.kind](shownBlow)
    + (intent.enraged ? ' 🔥 ENRAGED' : '')
    + (rowIn && (intent.kind === 'attack' || intent.kind === 'heavy')
      ? ` (${rowIn > 0 ? '+' : '−'}${Math.abs(rowIn)} ${ROWS[b.row].name.toLowerCase()})` : '')
    + (b.weaken && intent.weakened !== intent.amount ? ` (weakened from ${intent.amount})` : '');
  $('intent-icon').textContent = '';
  const phase2 = inPhase2(b);
  $('phase-badge').classList.toggle('hidden', !phase2);
  if (phase2) {
    $('phase-badge').textContent =
      `👑 PHASE 2 — ${b.warden.phase2 || 'BROKEN'} · +3 Block/turn`;
  }
  $('foe-card').classList.toggle('phase2', phase2);

  // Season wheel + combo chain meter in the hero panel. The disc
  // physically turns one quadrant per round (CSS transition), so the
  // season arriving is something you watch, not just read.
  const now = SUITS[seasonOf(b)], nxt = SUITS[nextSeason(b)];
  $('season-now').textContent = `${now.icon} ${now.label} +2`;
  $('season-now').className = `season-now ${now.css}`;
  $('season-next').textContent = `next ${nxt.icon} ${nxt.label}`;
  $('wheel-disc').style.transform = `rotate(${-(b.turn - 1) * 90}deg)`;
  renderTerraces(run);
  const chainEl = $('chain-meter');
  chainEl.classList.toggle('hidden', b.chain < 1);
  if (b.chain >= 1) {
    chainEl.textContent =
      `🔗 COMBO CHAIN ×${b.chain + 1} — next match +${resonanceBonus(run, b.chain + 1)}`;
  }

  $('foe-hand').innerHTML = Array.from({ length: b.foeHandSize }, (_, i) => {
    const tilt = (i - (b.foeHandSize - 1) / 2) * 7;
    return `<div class="card-back" style="transform:rotate(${tilt}deg)">☀</div>`;
  }).join('');

  $('floodgate-badge').classList.toggle('hidden', !b.floodgate);
  const relicBar = $('relic-bar');
  relicBar.classList.toggle('hidden', run.relics.length === 0);
  relicBar.innerHTML = run.relics.map((id) =>
    `<span class="relic-chip" title="${RELICS[id].text.replace(/<[^>]+>/g, '')}">${RELICS[id].icon} ${RELICS[id].name}</span>`).join('');
  $('energy-orbs').innerHTML = Array.from({ length: Math.max(3, b.energy) }, (_, i) =>
    `<div class="orb${i < b.energy ? '' : ' spent'}"></div>`).join('');
  $('energy-text').textContent = `${b.energy} energy · turn ${b.turn}`;
  $('draw-count').textContent = b.drawPile.length;
  $('discard-count').textContent = b.discardPile.length;
  $('deck-count').textContent = run.deck.length;

  const hand = $('hand');
  hand.innerHTML = '';
  b.hand.forEach((instance, i) => {
    const def = CARDS[instance.cardId];
    const resonant = (b.suitsThisTurn[def.suit] || 0) >= 1;
    const el = cardElement(instance.cardId, {
      keyHint: i + 1, resonant, season: inSeason(b, def.suit),
    });
    if (b.energy < def.cost) el.classList.add('unplayable');
    if (dealtUids.has(instance.uid)) {
      el.classList.add('dealt');
      el.style.animationDelay = `${i * 70}ms`;
    }
    const tilt = (i - (b.hand.length - 1) / 2) * 3.4;
    const lift = Math.abs(i - (b.hand.length - 1) / 2) * 7;
    el.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    el.dataset.uid = instance.uid;
    hand.appendChild(el);
  });
  return hand;
}

// Terrace Rows board (v9): three flooded steps between the warden
// and your hand. Your Keeper token stands on the active row; the
// ▲▼ step buttons move one row per turn, free. Each row prints its
// trade in plain numbers so the step is a read, not a guess.
export function renderTerraces(run) {
  const b = run.battle;
  const board = $('terrace-board');
  board.innerHTML = ROWS.map((row, i) => `
    <div class="terrace-row row-${i}${i === b.row ? ' active' : ''}">
      <span class="row-name">${row.icon} ${row.name}</span>
      <span class="row-text">${row.text}</span>
      ${i === b.row ? '<span class="keeper-token" title="you are here">🧑‍🌾 KEEPER</span>' : ''}
    </div>`).join('')
    + `<div class="row-steps">
        <button class="row-shift" data-dir="-1" ${canShift(run, -1) ? '' : 'disabled'}
          title="step up one terrace (Q)">▲ STEP UP</button>
        <span class="row-steps-note">${b.rowShifted ? 'stepped this turn' : 'one free step / turn · Q/E'}</span>
        <button class="row-shift" data-dir="1" ${canShift(run, 1) ? '' : 'disabled'}
          title="step down one terrace (E)">▼ STEP DOWN</button>
      </div>`;
}

function toggleBlock(el, amount) {
  el.classList.toggle('hidden', amount <= 0);
  el.textContent = `🛡 ${amount} Block`;
}

export function showResonance(suit, chain, bonus = 3, season = false) {
  const box = $('resonance');
  box.classList.remove('hidden');
  $('resonance-suit').textContent = SUITS[suit].icon;
  $('resonance-text').textContent =
    `${SUITS[suit].label} ${chain > 1 ? `COMBO CHAIN ×${chain + 1}` : 'RESONANCE'}`
    + ` — damage & Block +${bonus}${season ? ' (in season!)' : ''}`;
}

export function hideResonance() { $('resonance').classList.add('hidden'); }
export function setLog(text) { $('battle-log').textContent = text; }

export function showBanner(text, ms = 1400) {
  const banner = $('banner');
  banner.textContent = text;
  banner.classList.remove('hidden');
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => banner.classList.add('hidden'), ms);
}
