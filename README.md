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
- **Suit Resonance** — play two cards of one suit (☀ Sun, 💧 Rain,
  🌱 Seed, ☾ Scythe) in a turn and the second card's damage and Block
  grow by +3. Suits differ by colour and shape, never text alone.
- **Grow your deck** — deck 10, draw 5, 3 energy a turn. Beat a warden,
  draft 1 of 3 cards (upgraded `+` cards from the second warden) or take
  a relic (Sun Dial, Rain Barrel, Golden Sickle, Terrace Heart), heal 10.
- **Floodgate** — play a Rain card and your Block stays standing next turn.
- **Enrage** — below 30% HP a warden's blows land harder, shown in its intent.
- **Hover preview** — exact damage through Block and the foe's HP after,
  Resonance and Floodgate included; lethal is called out.
- **Endless Harvest** — after victory, the wardens return stronger every cycle.

Painted gouache art (terraces, the Drought King, a 3×3 card-art sheet),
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
