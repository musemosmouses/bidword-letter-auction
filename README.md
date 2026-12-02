# BIDWORD — The Letter Auction

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/musemosmouses/bidword-letter-auction/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/musemosmouses/bidword-letter-auction/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**10 auctions · 3 AI rivals · 100 coins · 1 steal · 8-letter words**

BIDWORD is a word game with an auction at its heart. You start with 100 coins and ten letter tiles go on the block, one at a time. Outbid three AI rivals — Mabel the Cautious, Rex the Aggressive, and Ivy the Vowel-Hunter — to win the letters you need, then build the best word you can from your rack. Once per game you may steal a rival's tile for twice its value. The best word, after bonuses and penalties, takes the night.

## How to play

1. **Bid.** Each lot shows one letter tile and its value. Raise **+5** (`B`) or **+10** (`N`), or **Pass** (`P`). The winner pays the final bid and takes the tile. Nobody bids, nobody pays — the tile goes unsold.
2. **Read the rivals.** Mabel bids low and folds early. Rex overbids and chases vowels and big letters. Ivy pays a premium for A, E, I, O, U. Their racks and coins are always visible, so you can see what they are building.
3. **Steal once.** In the build phase, take any one rival tile for twice its letter value. One steal per game — spend it on the letter that turns your rack into a word.
4. **Build.** Click your rack tiles to spell a word of 2–8 letters, then submit (`Enter`). Words are checked against an embedded list of common English words.

## Scoring

- Letter values add up, then a length multiplier applies: 2–3 letters ×1, 4–5 letters ×1.5, 6+ letters ×2.
- **+25 bonus** for a word of 7+ letters.
- **−2** for each tile left unused.
- **+1** for every 10 coins still in hand.
- Each rival auto-builds its best word from its own rack, and the final table ranks all four players.

## Tips

- **Vowels are cheap early, dear late.** Ivy will bid vowels up; let her have the first A, then take the second one when she is low on coins.
- **A 4-letter word beats two 2-letter hopes.** Length multipliers pay for patience — a 6-letter word pays double its letters.
- **Save the steal.** The best steal is the letter that turns a 5-letter rack into a 6-letter word, not just the most expensive tile on show.
- **Passing is free.** Let Rex burn his coins on a Q, then win the next three lots cheap.

## How to run

No install, no build step, no network. Serve the `game/` folder with any static server and open `index.html`:

```sh
cd game
python3 -m http.server 8000
```

Then open http://localhost:8000 in a desktop browser. Keyboard and mouse both work. Every game is seeded — the seed shows as `Game #<seed>` — and `?shot=start|auction|build|end&seed=N` renders a fixed seeded state for screenshots.

## Layout

- `game/index.html` — page shell, loads the scripts in order.
- `game/styles.css` — the auction-house look.
- `game/src/words.js` — letter values, the word list, the seeded PRNG and deck.
- `game/src/rivals.js` — rival personalities, bidding logic, best-word search.
- `game/src/auction.js` — the auction state machine (lots, bids, turn order, steal).
- `game/src/build.js` — word validation and scoring.
- `game/src/render.js` — DOM rendering for the title, auction, build and results screens.
- `game/src/main.js` — boot, screen flow, keyboard, `?shot=` presets.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun dossier house library, unchanged.
