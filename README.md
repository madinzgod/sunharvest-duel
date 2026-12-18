# SUNHARVEST DUEL

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/madinzgod/sunharvest-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/madinzgod/sunharvest-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entry for the make.fun bounty **Make the best card game**:
https://make.fun/bounty/best-card-game-20261218-0000

A terraced-fields card battler. Three drought wardens have cracked the
rice terraces; win them back one hand at a time.

- **Read the intent** — every warden shows its next move (strike, heavy
  blow, guard, charge). Block the heavy, race the guard, weaken the charge.
- **Combo Chain** — matching suits (☀ Sun, 💧 Rain, 🌱 Seed, ☾ Scythe)
  chain in one turn: the second card's damage and Block grow by +3,
  the third by +5, the fourth by +7. Suits differ by colour, shape and
  card-frame, never text alone.
- **Season Wheel** — the season turns every round (☀→💧→🌱→☾, next
  season always shown). Cards in season hit +2 harder, stacking with
  the chain; four season-payoff cards reward holding for the wheel.
- **Boss Phase 2** — below half HP each warden breaks into a named
  phase (Straw Unbound, Eclipse Hunger, The Cracked Crown): blows +1,
  roots for 3 Block a turn, enrage below 30% on top.
- **Grow your deck** — deck 10, draw 5, 3 energy a turn. Beat a warden,
  draft 1 of 3 cards (upgraded `+` cards from the second warden) or take
  a relic (Sun Dial, Rain Barrel, Golden Sickle, Terrace Heart), heal 10.
- **Floodgate** — play a Rain card and your Block stays standing next turn.
- **Mulligan + deck thinning** — redraw a dead opening hand once per
  battle; at the reward, remove a card instead of drafting to keep the
  deck lean. Each warden has its own painted portrait.
- **Enrage** — below 30% HP a warden's blows land harder, shown in its intent.
- **Hover preview** — exact damage through Block and the foe's HP after,
  Resonance and Floodgate included; lethal is called out.
- **Endless Harvest** — after victory, the wardens return stronger every cycle.

Painted key art (keeper vs the Drought King across the cracked chasm),
a 3×3 card-art sheet with a different dominant colour per panel,
synthesized WebAudio sound, particle bursts, floating damage numbers,
screen shake and card-fly animation. Keyboard: 1–9 play a card, Space
ends the turn. Mouse: click a card.

## Layout

- `game/` — the playable game, static files, no network requests
  (`game/index.html`, `game/styles.css`, `game/src/{cards,engine,render,fx,main}.js`,
  `game/assets/*.jpg`)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (battle cover, title,
  reward draft, victory)

## Run locally

Serve `game/` with any static server and open `index.html`, or:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Original idea, art, names and sounds.
