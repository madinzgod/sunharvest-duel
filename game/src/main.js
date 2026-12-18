// SUNHARVEST DUEL — boot, screens and input.
// A run is three wardens. Deck 10, draw 5, 3 energy a turn; the foe's
// intent is always shown, and matching suits in one turn resonates (+3).
// Mouse: click a card to play it. Keyboard: 1-9 play, Space ends turn.
import { CARDS, RELICS, SUITS, WARDENS } from './cards.js';
import {
  newRun, startBattle, playCard, endTurn, rewardChoices, relicOffer, claimReward,
  canPlay, previewCard, canMulligan, mulligan, removeFromDeck,
  canShift, shiftRow, scryBottom,
} from './engine.js';
import {
  cardElement, renderBattle, showResonance, hideResonance, setLog, showBanner,
} from './render.js';
import { initFx, burst, addTrauma, floatNumber, centerOf, sfx, setSound, soundEnabled } from './fx.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
let run = newRun(seed);
let busy = false;

initFx();
$('btn-sound').addEventListener('click', () => {
  setSound(!soundEnabled());
  $('btn-sound').textContent = soundEnabled() ? 'SOUND ON' : 'SOUND OFF';
});
$('btn-help').addEventListener('click', () => showTitle(true));
$('btn-end-turn').addEventListener('click', () => playerEndTurn());
$('btn-mulligan').addEventListener('click', () => {
  const drawn = mulligan(run);
  if (!drawn) return;
  setLog('Mulligan — opening hand redrawn. One use per battle.');
  sfx.deal();
  refresh(new Set(drawn.map((c) => c.uid)));
});
document.addEventListener('keydown', (e) => {
  if (run.phase !== 'battle' || busy) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); playerEndTurn(); }
  if (e.key === 'q' || e.key === 'Q') stepTerrace(-1);
  if (e.key === 'e' || e.key === 'E') stepTerrace(1);
  const n = Number(e.key);
  if (n >= 1 && n <= 9) {
    const instance = run.battle.hand[n - 1];
    if (instance) playFromHand(instance);
  }
});

function overlay(html) {
  $('overlay-card').innerHTML = html;
  $('overlay').classList.remove('hidden');
  document.body.classList.add('overlay-open');
}
function closeOverlay() {
  $('overlay').classList.add('hidden');
  document.body.classList.remove('overlay-open', 'title-screen');
}

function suitLegend() {
  return Object.values(SUITS).map((s) => `${s.icon} ${s.label}`).join(' &nbsp;·&nbsp; ');
}

function showTitle(helpOnly = false) {
  run.phase = 'title';
  document.body.classList.add('title-screen');
  overlay(`
    <div class="game-title">SUNHARVEST<br><span class="duel">DUEL</span></div>
    <p class="tagline">The Drought King has cracked the terraces. Win them back, one hand at a time.</p>
    <div class="how-row">
      <div class="how-box"><h3>⚔ READ THE INTENT</h3>
        <p>Every warden shows its next move — and breaks into a named PHASE 2 below half HP. Block the heavy, race the guard.</p></div>
      <div class="how-box"><h3>🔗 COMBO CHAIN</h3>
        <p>Matching suits chain: +3, then +5, then +7. A full hand of one suit is the biggest swing in the game. ${suitLegend()}</p></div>
      <div class="how-box"><h3>🌾 SEASON WHEEL</h3>
        <p>The wheel turns every round — ☀→💧→🌱→☾. Cards in season hit +2 harder. Draft cards and relics between wardens.</p></div>
      <div class="how-box"><h3>▲ TERRACE ROWS + 🔮 SCRY</h3>
        <p>Step one row a turn (Q/E): HIGH deals +2 but takes +3, LOW guards +3 and shrugs 2 off. Scry peeks at your deck — bury one card at the bottom.</p></div>
    </div>
    <button class="big-btn" id="btn-start">${helpOnly ? 'BACK TO THE DUEL' : '▶ &nbsp;BEGIN THE HARVEST'}</button>
    <p class="tagline" style="font-size:15px">Click a card or press 1–9 · Q/E step terrace · Space ends your turn · 3 energy, draw 5</p>`);
  $('btn-start').addEventListener('click', () => {
    closeOverlay();
    if (helpOnly && run.battle) { run.phase = 'battle'; refresh(); }
    else beginRun();
  });
}

function beginRun() {
  run = newRun(seed);
  startBattle(run);
  hideResonance();
  setLog(`${WARDENS[0].name} rises from the dry rows…`);
  showBanner('WARDEN I');
  refresh(new Set(run.battle.hand.map((c) => c.uid)));
  sfx.deal();
}

// Terrace step (v9): one free row change per turn. Stepping is a
// decision against the shown intent — up to burst, down to weather.
function stepTerrace(dir) {
  if (busy || run.phase !== 'battle' || !canShift(run, dir)) return;
  const row = shiftRow(run, dir);
  setLog(`You step to the ${row.name} — ${row.text}.`);
  sfx.deal();
  const board = $('terrace-board').getBoundingClientRect();
  burst(board.left + board.width / 2, board.top + board.height / 2,
    ['#fbbf24', '#4ade80', '#7dd3fc'], 16, 4);
  refresh();
}

function refresh(dealtUids) {
  const hand = renderBattle(run, { dealtUids });
  $('btn-mulligan').classList.toggle('hidden', !canMulligan(run));
  document.querySelectorAll('.row-shift').forEach((btn) => {
    btn.addEventListener('click', () => stepTerrace(Number(btn.dataset.dir)));
  });
  hand.querySelectorAll('.card').forEach((el) => {
    const instance = run.battle.hand.find((c) => c.uid === Number(el.dataset.uid));
    el.addEventListener('click', () => { if (instance) playFromHand(instance, el); });
    el.addEventListener('mouseenter', () => { if (instance) showPreview(instance, el); });
    el.addEventListener('mouseleave', hidePreview);
  });
}

// Hover preview: exactly what the card does right now — damage through
// Block, the foe's HP after, Resonance and Floodgate included.
function showPreview(instance, el) {
  if (run.phase !== 'battle' || busy) return;
  const p = previewCard(run, instance);
  let preview = document.getElementById('preview');
  if (!preview) {
    preview = document.createElement('div');
    preview.id = 'preview';
    document.body.appendChild(preview);
  }
  const bits = [];
  if (p.damage) bits.push(`⚔ ${p.through} damage → foe ${p.foeAfter} HP`);
  if (p.block) bits.push(`🛡 +${p.block} Block`);
  if (p.resonance) bits.push(`🔗 CHAIN ×${p.chain + 1} +${p.bonus}`);
  else if (p.season) bits.push('🌾 IN SEASON +2');
  bits.push(`${p.row.icon} ${p.row.name}`);
  if (p.scry) bits.push('🔮 Scry: bury 1');
  if (p.floodgate) bits.push('🌊 Floodgate: Block stays');
  preview.textContent = (p.lethal ? '💀 LETHAL — ' : '') + (bits.join(' · ') || p.def.name);
  preview.className = p.lethal ? 'lethal' : '';
  // Top-right toast: the middle of the table belongs to the terrace
  // board now, and a preview must never cover the row you stand on.
  preview.style.left = 'auto';
  preview.style.right = '24px';
  preview.style.top = '58px';
}
function hidePreview() {
  const preview = document.getElementById('preview');
  if (preview) preview.remove();
}

// Pile viewers (v9 completes the set): deck, discard and draw piles
// are all inspectable. Discard shows exact contents; draw shows the
// same counts with the order honestly hidden — counting what is left
// to draw is a real skill, peeking at the order would not be.
function openPileView(kind) {
  if (run.phase !== 'battle') return;
  const b = run.battle;
  const piles = {
    deck: { cards: run.deck, title: '🌾 YOUR DECK', note: 'Every card you own this run.' },
    discard: { cards: b.discardPile, title: '🍂 DISCARD PILE',
      note: 'Played and spent. Shuffles back in when the draw pile empties.' },
    draw: { cards: b.drawPile, title: '🎴 DRAW PILE',
      note: 'Contents shown, order hidden. Scry to look at the top.' },
  };
  const pile = piles[kind];
  const counts = {};
  for (const c of pile.cards) counts[c.cardId] = (counts[c.cardId] || 0) + 1;
  overlay(`
    <div class="overlay-head" style="font-size:40px">${pile.title} — ${pile.cards.length} CARDS</div>
    <p class="overlay-sub">${pile.cards.length ? pile.note : 'Empty — nothing here yet.'}</p>
    <div class="deck-grid" id="deck-grid"></div>
    <button class="big-btn" id="btn-close-deck">BACK TO THE DUEL</button>`);
  const grid = $('deck-grid');
  for (const [cardId, n] of Object.entries(counts)) {
    grid.appendChild(cardElement(cardId, { keyHint: `×${n}` }));
  }
  $('btn-close-deck').addEventListener('click', closeOverlay);
}
$('deck-pile').addEventListener('click', () => openPileView('deck'));
$('discard-pile').addEventListener('click', () => openPileView('discard'));
$('draw-pile').addEventListener('click', () => openPileView('draw'));

// Scry picker (v9): the top of the draw pile, leftmost drawn first.
// Click one card to bury it at the very bottom, or keep the order.
// The choice is the mechanic — bury the Guard before a charge turn,
// keep the Sunburst on top for the season already turning toward it.
function showScry(peek) {
  busy = true;
  overlay(`
    <div class="overlay-head" style="font-size:44px">🔮 SCRY — TOP OF YOUR DECK</div>
    <p class="overlay-sub">Leftmost is drawn first. Click a card to bury it at the bottom, or keep this order.</p>
    <div class="scry-row" id="scry-row"></div>
    <button class="big-btn" id="btn-scry-keep">KEEP THIS ORDER</button>`);
  const row = $('scry-row');
  peek.forEach((instance, i) => {
    const wrap = document.createElement('div');
    const el = cardElement(instance.cardId, { keyHint: i === 0 ? 'next' : `+${i}` });
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => {
      scryBottom(run, instance.uid);
      setLog(`Scry — ${CARDS[instance.cardId].name} buried at the bottom of the deck.`);
      closeOverlay();
      busy = false;
      refresh();
    });
    wrap.appendChild(el);
    const tag = document.createElement('span');
    tag.className = 'scry-bury';
    tag.textContent = '▼ BURY THIS';
    wrap.appendChild(tag);
    row.appendChild(wrap);
  });
  $('btn-scry-keep').addEventListener('click', () => {
    setLog('Scry — order kept. You know what is coming.');
    closeOverlay();
    busy = false;
    refresh();
  });
}

function playFromHand(instance, el = null) {
  if (busy || run.phase !== 'battle') return;
  if (!canPlay(run, instance)) {
    setLog(`Not enough energy for ${CARDS[instance.cardId].name}.`);
    return;
  }
  busy = true;
  const source = el || document.querySelector(`[data-uid="${instance.uid}"]`);
  flyCard(source, () => {
    const result = playCard(run, instance);
    applyEvents(result);
    busy = false;
    refresh();
    const scry = result.events.find((ev) => ev.type === 'scry' && ev.peek.length);
    if (scry && !run.battle.over) showScry(scry.peek);
    const b = run.battle;
    if (!b.over && !b.phase2Announced && b.foeHp <= b.foeMaxHp * 0.5) {
      b.phase2Announced = true;
      showBanner(`👑 ${b.warden.phase2 || 'PHASE 2'}!`, 1600);
      addTrauma(0.65);
      sfx.hurt();
    }
    if (run.battle.over && run.battle.won) onWardenDown();
  });
}

function flyCard(el, done) {
  if (!el) { done(); return; }
  const r = el.getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.classList.add('fly');
  clone.style.left = `${r.left}px`;
  clone.style.top = `${r.top}px`;
  clone.style.width = `${r.width}px`;
  clone.style.height = `${r.height}px`;
  document.body.appendChild(clone);
  el.style.visibility = 'hidden';
  sfx.play();
  requestAnimationFrame(() => {
    clone.style.transform =
      `translate(${innerWidth / 2 - r.left - r.width / 2}px, ${innerHeight * 0.34 - r.top}px) scale(1.18) rotate(-4deg)`;
    clone.style.opacity = '0';
  });
  setTimeout(() => { clone.remove(); done(); }, 430);
}

function applyEvents({ def, resonance, season, chain, bonus, events }) {
  const foe = centerOf($('foe-card'));
  const hero = centerOf($('hero-panel'));
  if (resonance) {
    showResonance(def.suit, chain, bonus, season);
    sfx.resonance();
    burst(innerWidth / 2, innerHeight * 0.42, ['#fbbf24', '#fff7cc', '#f59e0b'], 30, 6);
  }
  const parts = [];
  for (const ev of events) {
    if (ev.type === 'dmg') {
      floatNumber(foe.x - 30, foe.y - 90, `-${ev.through}`, ev.through ? '#fecaca' : '#cbd5e1');
      burst(foe.x, foe.y, ['#f97316', '#ef4444', '#fbbf24'], ev.amount >= 13 ? 34 : 18, 6);
      addTrauma(ev.amount >= 13 ? 0.55 : 0.3);
      $('foe-card').classList.remove('flash-hit');
      void $('foe-card').offsetWidth;
      $('foe-card').classList.add('flash-hit');
      sfx.hit(ev.amount >= 13);
      parts.push(`${def.name} deals ${ev.amount}${resonance ? ' (resonance!)' : ''}`);
    } else if (ev.type === 'block') {
      floatNumber(hero.x, hero.y - 70, `🛡 +${ev.amount}`, '#93c5fd');
      burst(hero.x, hero.y, ['#60a5fa', '#bfdbfe'], 14, 4);
      sfx.block();
      parts.push(`+${ev.amount} Block`);
    } else if (ev.type === 'heal') {
      floatNumber(hero.x, hero.y - 70, `+${ev.amount} HP`, '#86efac');
      sfx.heal();
      parts.push(`heal ${ev.amount}`);
    } else if (ev.type === 'draw') parts.push(`draw ${ev.amount}`);
    else if (ev.type === 'scry') parts.push(`scry ${ev.amount}`);
    else if (ev.type === 'energy') parts.push(`+${ev.amount} energy`);
    else if (ev.type === 'weaken') {
      floatNumber(foe.x - 40, foe.y - 130, `weakened -${ev.amount}`, '#c4b5fd');
      parts.push(`foe weakened by ${ev.amount}`);
    }
  }
  setLog(parts.join(' · '));
}

function playerEndTurn() {
  if (busy || run.phase !== 'battle' || run.battle.over) return;
  busy = true;
  $('btn-end-turn').disabled = true;
  hideResonance();
  const action = endTurn(run);
  const hero = centerOf($('hero-panel'));
  if (action.dealt > 0) {
    floatNumber(hero.x - 20, hero.y - 90, `-${action.dealt}`, '#fecaca');
    burst(hero.x, hero.y, ['#ef4444', '#f97316'], action.kind === 'heavy' ? 36 : 20, 6);
    addTrauma(action.kind === 'heavy' ? 0.7 : 0.4);
    sfx.hurt();
    setLog(`${run.battle.warden.name} ${action.kind === 'heavy' ? 'lands a HEAVY blow' : 'strikes'} for ${action.blow} — you take ${action.dealt}.`);
  } else if (action.kind === 'guard') {
    setLog(`${run.battle.warden.name} raises ${action.amount} Block.`);
    sfx.block();
  } else if (action.kind === 'charge') {
    setLog(`${run.battle.warden.name} is charging… the next blow will be heavy.`);
  } else {
    setLog(`Your Block holds. No damage taken.`);
    sfx.block();
  }
  setTimeout(() => {
    busy = false;
    $('btn-end-turn').disabled = false;
    if (run.phase === 'defeat') return showDefeat();
    refresh(new Set(run.battle.hand.map((c) => c.uid)));
    sfx.deal();
  }, 650);
}

function onWardenDown() {
  const last = run.act >= WARDENS.length - 1 && !run.endless;
  showBanner(last ? 'THE RAIN RETURNS!' : 'WARDEN FELLED!');
  burst(innerWidth / 2, innerHeight * 0.3,
    ['#fbbf24', '#4ade80', '#38bdf8', '#f472b6'], 70, 8);
  sfx.victory();
  setTimeout(() => (last ? showVictory() : showReward()), 1500);
}

function showReward() {
  run.phase = 'reward';
  run.rewardChoices = rewardChoices(run);
  run.relicOffer = relicOffer(run);
  const relic = run.relicOffer ? RELICS[run.relicOffer] : null;
  overlay(`
    <div class="overlay-head">🌾 ${run.battle.warden.name} is felled!</div>
    <p class="overlay-sub">The terraces breathe again. Draft one card — or take the relic — and heal 10 HP.</p>
    <div class="reward-row" id="reward-row"></div>
    ${relic ? `<button class="relic-btn" id="btn-relic">${relic.icon} TAKE THE RELIC: ${relic.name} — ${relic.text}</button>` : ''}
    <br><button class="skip-link" id="btn-remove">✂ Or thin the deck — remove a card instead</button>
    <br><button class="skip-link" id="btn-skip">Skip the draft (heal 10 only)</button>`);
  const row = $('reward-row');
  run.rewardChoices.forEach((cardId) => {
    const el = cardElement(cardId);
    el.addEventListener('click', () => { closeOverlay(); nextWarden(cardId); });
    row.appendChild(el);
  });
  if (relic) {
    $('btn-relic').addEventListener('click', () => {
      closeOverlay();
      nextWarden(null, run.relicOffer);
    });
  }
  $('btn-skip').addEventListener('click', () => { closeOverlay(); nextWarden(null); });
  $('btn-remove').addEventListener('click', showRemovePicker);
}

// Deck thinning picker: click a card to remove it from the deck for
// the rest of the run (heal 10 still applies), then the next warden.
function showRemovePicker() {
  const counts = {};
  for (const c of run.deck) counts[c.cardId] = (counts[c.cardId] || 0) + 1;
  overlay(`
    <div class="overlay-head" style="font-size:40px">✂ THIN THE DECK — ${run.deck.length} CARDS</div>
    <p class="overlay-sub">Remove one card for the rest of the run. A leaner deck draws its best cards more often.</p>
    <div class="deck-grid" id="remove-grid"></div>
    <button class="skip-link" id="btn-remove-back">← back to the draft</button>`);
  const grid = $('remove-grid');
  for (const [cardId, n] of Object.entries(counts)) {
    const el = cardElement(cardId, { keyHint: `×${n}` });
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => {
      if (removeFromDeck(run, cardId)) {
        closeOverlay();
        nextWarden(null);
        setLog(`Removed ${CARDS[cardId].name} — deck thinned to ${run.deck.length}.`);
      }
    });
    grid.appendChild(el);
  }
  $('btn-remove-back').addEventListener('click', showReward);
}

function nextWarden(cardId, relicId = null) {
  claimReward(run, cardId, relicId);
  hideResonance();
  showBanner(run.endless ? `WARDEN ${run.felled + 1}` : `WARDEN ${['I', 'II', 'III'][run.act]}`);
  setLog(`${run.battle.warden.name} awaits — intent shown above.`);
  refresh(new Set(run.battle.hand.map((c) => c.uid)));
  sfx.deal();
}

function showVictory() {
  run.phase = 'victory';
  overlay(`
    <div class="overlay-head">☀ VICTORY — THE RAIN RETURNS</div>
    <p class="overlay-sub">All three wardens are felled. Water mirrors the sky on every terrace,
    and the harvest festival begins at dawn.<br>
    You finished with ${Math.max(0, run.heroHp)} HP and a deck of ${run.deck.length} cards.</p>
    <div class="how-row">
      <div class="how-box"><h3>🏆 RUN COMPLETE</h3><p>Scarecrow, Sun-Eater and Drought King — beaten in one run.</p></div>
      <div class="how-box"><h3>☀ BEST TRICK</h3><p>Suit Resonance: two matching suits in a turn, +3 on the second.</p></div>
    </div>
    <button class="big-btn" id="btn-endless">∞ &nbsp;ENDLESS HARVEST</button>
    <br><button class="skip-link" id="btn-again">or start a fresh run</button>`);
  $('btn-again').addEventListener('click', () => { closeOverlay(); beginRun(); });
  $('btn-endless').addEventListener('click', () => {
    closeOverlay();
    run.endless = true;
    run.act = WARDENS.length;
    run.felled = WARDENS.length;
    startBattle(run);
    showBanner('ENDLESS HARVEST');
    setLog('The wardens return, stronger. How many can you fell?');
    refresh(new Set(run.battle.hand.map((c) => c.uid)));
  });
}

function showDefeat() {
  overlay(`
    <div class="overlay-head">☾ DEFEAT — THE FIELDS CRACK</div>
    <p class="overlay-sub">${run.battle.warden.name} keeps the terraces dry… this time.
    ${run.endless ? `You felled ${run.felled || 0} wardens in the Endless Harvest.` : ''}<br>
    Tip: save Block for the HEAVY intent, and chain one suit for Resonance.</p>
    <button class="big-btn" id="btn-retry">↻ &nbsp;TRY THE HARVEST AGAIN</button>`);
  sfx.defeat();
  $('btn-retry').addEventListener('click', () => { closeOverlay(); beginRun(); });
}

// ---- screenshot staging: ?shot=title|battle|reward|victory&seed=N ----
// Real renders of the game's own code in a deterministic mid-game state.
function stageShot(kind) {
  if (kind === 'title') { startBattle(run); refresh(); showTitle(); return; }
  run.act = kind === 'battle' ? 2 : 0;
  startBattle(run);
  if (kind === 'battle') {
    run.heroHp = 47;
    run.battle.foeHp = 26;
    run.relics = ['sun_dial', 'rain_barrel'];
    run.battle.heroBlock = 8;
    run.battle.floodgate = true;
    run.battle.suitsThisTurn = { sun: 2 };
    run.battle.chain = 2;
    run.battle.turn = 5; // wheel has turned a full cycle back to Sun
    run.battle.row = 0; // standing on the HIGH TERRACE, damage +2
    run.battle.discardPile.push(...run.battle.drawPile.splice(0, 4));
    run.battle.phase2Announced = true;
    showResonance('sun', 2, 11, true);
    setLog('Sunburst deals 26 (chain ×3, in season, HIGH TERRACE +2!) · Floodgate open');
    refresh();
    const sunCard = run.battle.hand.find((c) => CARDS[c.cardId].suit === 'sun')
      || run.battle.hand[0];
    if (sunCard) showPreview(sunCard, null);
    const foe = centerOf($('foe-card'));
    floatNumber(foe.x - 30, foe.y - 90, '-16', '#fecaca');
    burst(foe.x, foe.y, ['#f97316', '#fbbf24', '#fff7cc'], 26, 6);
  } else if (kind === 'reward') {
    run.battle.foeHp = 0;
    refresh();
    showReward();
  } else if (kind === 'victory') {
    run.heroHp = 38;
    run.act = 2;
    startBattle(run);
    run.battle.foeHp = 0;
    refresh();
    showVictory();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else { startBattle(run); refresh(); showTitle(); }
