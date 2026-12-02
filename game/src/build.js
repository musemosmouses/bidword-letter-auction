// build.js — the build phase: word validation and scoring.
// A word scores its letters' values times a length multiplier, plus a
// bonus for long words, minus a penalty for tiles left unused, plus a
// small bonus for coins still in hand.

const MIN_WORD_LEN = 2;
const MAX_WORD_LEN = 8;
const LONG_WORD_BONUS = 25;
const LONG_WORD_MIN = 7;
const UNUSED_TILE_PENALTY = 2;
const COINS_PER_BONUS_POINT = 10;

// Length multiplier: short words pay face value, mid words pay half again,
// long words pay double.
function lengthMultiplier(len) {
  if (len >= 6) return 2;
  if (len >= 4) return 1.5;
  return 1;
}

// Check a word against the rack and the word list. Returns a result object
// with ok true, or ok false and a human-readable reason.
function validateWord(word, rack) {
  const clean = word.toUpperCase();
  if (clean.length < MIN_WORD_LEN) {
    return { ok: false, reason: 'Too short — words need at least ' + MIN_WORD_LEN + ' letters.' };
  }
  if (clean.length > MAX_WORD_LEN) {
    return { ok: false, reason: 'Too long — words cap at ' + MAX_WORD_LEN + ' letters.' };
  }
  if (!rackCanSpell(rack, clean)) {
    return { ok: false, reason: 'You do not hold those letters.' };
  }
  if (!isWord(clean)) {
    return { ok: false, reason: '"' + clean + '" is not in the word list.' };
  }
  return { ok: true, word: clean };
}

// Score a finished word. unused is how many rack tiles were left over,
// coinsLeft is the player's remaining coins.
function scoreWord(word, unused, coinsLeft) {
  let letters = 0;
  for (const ch of word.toUpperCase()) letters += letterValue(ch);
  const mult = lengthMultiplier(word.length);
  const base = Math.round(letters * mult);
  const bonus = word.length >= LONG_WORD_MIN ? LONG_WORD_BONUS : 0;
  const unusedPenalty = unused * UNUSED_TILE_PENALTY;
  const coinBonus = Math.floor(coinsLeft / COINS_PER_BONUS_POINT);
  // A score never goes below zero: a bad rack still leaves you with nothing,
  // not a debt.
  const total = Math.max(0, base + bonus - unusedPenalty + coinBonus);
  return {
    letters, mult, base, bonus, unusedPenalty, coinBonus, total,
    unused, coinsLeft
  };
}

// Score every rival's rack by their best word, for the results table.
// A rival with no valid word scores 0 and shows a dash instead of a word.
function scoreRivals(game) {
  const list = WORD_LIST.split(',');
  const rows = [];
  for (const rival of RIVALS) {
    const rack = game.racks[rival.id];
    const found = bestWordForRack(rack, list);
    const unused = found ? rack.length - found.word.length : rack.length;
    // A rival with no word at all scores on coins alone, same as a player
    // who skips — scoreWord clamps the total at zero either way.
    const scored = found
      ? scoreWord(found.word, unused, game.coins[rival.id])
      : scoreWord('', unused, game.coins[rival.id]);
    rows.push({
      id: rival.id,
      name: rival.name,
      title: rival.title,
      word: found ? found.word : '—',
      rack: rack.slice(),
      coins: game.coins[rival.id],
      score: scored
    });
  }
  return rows;
}

// Finish the game: score your word, score the rivals, rank everyone.
function finishGame(game, word) {
  const check = validateWord(word, game.racks.you);
  if (!check.ok) return check;
  const unused = game.racks.you.length - check.word.length;
  const mine = scoreWord(check.word, unused, game.coins.you);
  const rows = scoreRivals(game);
  rows.push({
    id: 'you',
    name: 'You',
    title: 'the Bidder',
    word: check.word,
    rack: game.racks.you.slice(),
    coins: game.coins.you,
    score: mine
  });
  rows.sort((a, b) => b.score.total - a.score.total || a.name.localeCompare(b.name));
  game.builtWord = check.word;
  game.results = rows;
  game.phase = 'results';
  return { ok: true, word: check.word, score: mine, rows };
}

// A player whose rack spells no word at all still gets to the results:
// they score on coins alone, with every tile counting as unused.
function finishWithNoWord(game) {
  const unused = game.racks.you.length;
  const mine = scoreWord('', unused, game.coins.you);
  const rows = scoreRivals(game);
  rows.push({
    id: 'you',
    name: 'You',
    title: 'the Bidder',
    word: '—',
    rack: game.racks.you.slice(),
    coins: game.coins.you,
    score: mine
  });
  rows.sort((a, b) => b.score.total - a.score.total || a.name.localeCompare(b.name));
  game.builtWord = '—';
  game.results = rows;
  game.phase = 'results';
  return { ok: true, word: '—', score: mine, rows };
}
