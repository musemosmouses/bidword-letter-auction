// main.js — boot, screen flow, keyboard handling, and ?shot= presets.
// The presets render fixed, seeded, REAL game states through the same
// code path as live play, so the screenshots agree with the code.

let game = null;

function newGame(seed) {
  game = createGame(seed);
  game.currentWord = '';
  game.usedTiles = [];
  game.feedback = '';
  return game;
}

function randomSeed() {
  return 10000 + Math.floor(Math.random() * 90000);
}

// Auto-play one lot with a scripted player: keep raising while the price
// stays under a sensible cap for the tile, then fold. Vowels and big
// letters are worth the +10 jump; cheap consonants only get +5. This is
// deterministic for a given seed — used by the ?shot= presets and by the
// balance tests — and it plays the way a sensible human would.
function autoPlayLot(g) {
  const lot = g.lotIndex;
  const tile = currentLot(g);
  const cap = tile.value * 4 + 20;
  let guard = 0;
  while (g.phase === 'auction' && g.lotIndex === lot && guard < 60) {
    guard++;
    if (g.turn === 'you') {
      const bigJump = VOWELS.includes(tile.letter) || tile.value >= 4;
      const step = bigJump ? 10 : 5;
      if (g.currentBid + step <= cap && g.currentBid + step <= g.coins.you) {
        playerBid(g, bigJump ? 'raise10' : 'raise5');
      } else if (g.currentBid + 5 <= g.coins.you && g.currentBid + 5 <= cap) {
        playerBid(g, 'raise5');
      } else {
        playerBid(g, 'pass');
      }
    } else {
      runRivalTurns(g);
    }
  }
}

function autoPlayAuction(g) {
  let guard = 0;
  while (g.phase === 'auction' && guard < 200) {
    guard++;
    autoPlayLot(g);
  }
}

// Find the indices of rack tiles spelling the first n letters of a word.
function indicesForWord(rack, word) {
  const used = [];
  const taken = new Set();
  for (const ch of word.toUpperCase()) {
    let found = -1;
    for (let i = 0; i < rack.length; i++) {
      if (!taken.has(i) && rack[i] === ch) { found = i; break; }
    }
    if (found < 0) return null;
    taken.add(found);
    used.push(found);
  }
  return used;
}

// Build the fixed state for a screenshot preset, through live code paths.
function buildShotState(shot, seed) {
  const g = newGame(seed);
  if (shot === 'start') {
    g.phase = 'title';
    return g;
  }
  beginAuction(g);
  if (shot === 'auction') {
    // Pass the first lot so the rivals win something and their racks
    // show tiles, contest the next two, then open the fourth with a
    // bid already on it.
    playerBid(g, 'pass');
    autoPlayLot(g);
    autoPlayLot(g);
    playerBid(g, 'raise5');
    return g;
  }
  autoPlayAuction(g);
  if (shot === 'build') {
    // Pre-spell the first three letters of our best word, mid-build.
    const list = WORD_LIST.split(',');
    const found = bestWordForRack(g.racks.you, list);
    if (found) {
      const prefix = found.word.slice(0, Math.min(3, found.word.length));
      const idxs = indicesForWord(g.racks.you, prefix);
      if (idxs) {
        g.currentWord = prefix;
        g.usedTiles = idxs;
      }
    }
    return g;
  }
  if (shot === 'end') {
    // Play our best word; if we hold no word at all, steal the tile that
    // completes one, then finish. The results table is fully computed.
    const list = WORD_LIST.split(',');
    let found = bestWordForRack(g.racks.you, list);
    if (!found) {
      // Try every rival tile: steal only the one that actually completes
      // a word, and only count it if the steal itself succeeded.
      for (const rival of RIVALS) {
        for (let i = 0; i < g.racks[rival.id].length; i++) {
          const trial = g.racks.you.concat(g.racks[rival.id][i]);
          const attempt = bestWordForRack(trial, list);
          if (attempt && stealTile(g, rival.id, i)) {
            found = attempt;
            break;
          }
        }
        if (found) break;
      }
    }
    if (found) finishGame(g, found.word);
    else finishWithNoWord(g);
    return g;
  }
  return g;
}

// ---- Player actions (called from the rendered buttons) ---------------------

const BW = {
  startGame() {
    beginAuction(game);
    render(game);
  },
  raise(amount) {
    playerBid(game, amount === 10 ? 'raise10' : 'raise5');
    render(game);
  },
  pass() {
    playerBid(game, 'pass');
    render(game);
  },
  pickTile(idx) {
    if (game.phase !== 'build' || game.usedTiles.includes(idx)) return;
    if (game.currentWord.length >= MAX_WORD_LEN) return;
    game.usedTiles.push(idx);
    game.currentWord += game.racks.you[idx];
    game.feedback = '';
    render(game);
  },
  pickLetter(letter) {
    if (game.phase !== 'build') return;
    for (let i = 0; i < game.racks.you.length; i++) {
      if (!game.usedTiles.includes(i) && game.racks.you[i] === letter) {
        BW.pickTile(i);
        return;
      }
    }
  },
  clearWord() {
    game.currentWord = '';
    game.usedTiles = [];
    game.feedback = '';
    render(game);
  },
  submitWord() {
    if (game.phase !== 'build') return;
    const result = finishGame(game, game.currentWord);
    if (!result.ok) {
      game.feedback = result.reason;
      game.currentWord = '';
      game.usedTiles = [];
    }
    render(game);
  },
  // For a rack that spells no word at all: score on coins alone and see
  // the final table instead of being stuck on the build screen.
  skipToResults() {
    if (game.phase !== 'build') return;
    finishWithNoWord(game);
    render(game);
  },
  steal(rivalId, idx) {
    const stolen = stealTile(game, rivalId, idx);
    game.feedback = stolen
      ? 'Stole ' + stolen + ' — it is yours now.'
      : 'Steal failed — not enough coins, or already used.';
    render(game);
  },
  playAgain() {
    newGame(randomSeed());
    render(game);
  }
};
window.BW = BW;

// ---- Keyboard ---------------------------------------------------------------

document.addEventListener('keydown', (event) => {
  if (!game) return;
  const key = event.key.toLowerCase();
  if (game.phase === 'auction') {
    if (key === 'b') BW.raise(5);
    else if (key === 'n') BW.raise(10);
    else if (key === 'p') BW.pass();
  } else if (game.phase === 'build') {
    if (event.key === 'Enter') BW.submitWord();
    else if (event.key === 'Backspace') {
      event.preventDefault();
      if (game.usedTiles.length > 0) {
        game.usedTiles.pop();
        game.currentWord = game.currentWord.slice(0, -1);
        render(game);
      }
    } else if (event.key === 'Escape') BW.clearWord();
    else if (/^[a-z]$/.test(key)) BW.pickLetter(key.toUpperCase());
  } else if (game.phase === 'title' && event.key === 'Enter') {
    BW.startGame();
  } else if (game.phase === 'results' && event.key === 'Enter') {
    BW.playAgain();
  }
});

// ---- Boot -------------------------------------------------------------------

(function boot() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = parseInt(params.get('seed') || '', 10);
  const seed = Number.isFinite(seedParam) ? seedParam : randomSeed();
  const shot = params.get('shot');
  if (shot) {
    game = buildShotState(shot, seed);
  } else {
    game = newGame(seed);
  }
  render(game);
})();
