// rivals.js — the three AI rivals: personalities, bidding, best-word search.
// Each rival has a name, a style blurb, and a bidding ceiling that depends
// on the tile on the block and how deep the bidding has already gone.

const RIVALS = [
  {
    id: 'mabel',
    name: 'Mabel',
    title: 'the Cautious',
    color: '#7fb069',
    blurb: 'Bids low, folds early. Never chases a tile past its worth.'
  },
  {
    id: 'rex',
    name: 'Rex',
    title: 'the Aggressive',
    color: '#e07a5f',
    blurb: 'Overbids and chases vowels and big letters. Hates losing a lot.'
  },
  {
    id: 'ivy',
    name: 'Ivy',
    title: 'the Vowel-Hunter',
    color: '#8e7cc3',
    blurb: 'Pays a premium for A, E, I, O, U. Vowels are her whole plan.'
  }
];

// How much a rival will pay for a tile, in coins, before they fold.
// Tiles usually sell for 5–15 coins: ceilings sit close to a tile's
// face value so the auction stays tense without draining every purse.
function rivalCeiling(rival, tile, coins) {
  const base = tile.value * 4;
  let ceiling;
  if (rival.id === 'mabel') {
    ceiling = base + 6;
  } else if (rival.id === 'rex') {
    ceiling = base + 12;
  } else {
    // Ivy: vowels are worth double to her, consonants barely matter.
    ceiling = VOWELS.includes(tile.letter) ? base * 2 + 6 : base + 2;
  }
  // A rival with a fat purse keeps a 20-coin reserve, so the big spenders
  // run dry late in the auction and the cheap late lots open up.
  if (coins > 30) ceiling = Math.min(ceiling, coins - 20);
  // Never bid more than the coins actually in hand.
  return Math.min(ceiling, coins);
}

// One rival's turn in an auction lot. Returns 'raise5', 'raise10' or 'pass'.
// rng is the game's seeded PRNG, so rival behaviour is reproducible.
function rivalBid(rival, tile, currentBid, coins, rng) {
  const ceiling = rivalCeiling(rival, tile, coins);
  const next5 = currentBid + 5;
  const next10 = currentBid + 10;
  if (next5 > ceiling) return 'pass';
  // Rex loves the big jump; Mabel almost never takes it; Ivy jumps for vowels.
  const jumpy = rival.id === 'rex' ? 0.4
    : (rival.id === 'ivy' && VOWELS.includes(tile.letter)) ? 0.35 : 0.1;
  if (next10 <= ceiling && rng() < jumpy) return 'raise10';
  // A rival sitting far under their ceiling sometimes hesitates and passes,
  // which keeps the auction from feeling scripted. Mabel hesitates most.
  const hesitate = rival.id === 'mabel' ? 0.18 : 0.08;
  if (currentBid > 0 && rng() < hesitate) return 'pass';
  return 'raise5';
}

// Can these rack letters spell this word? (multiset check, case-insensitive)
function rackCanSpell(rack, word) {
  const have = {};
  for (const letter of rack) have[letter] = (have[letter] || 0) + 1;
  for (const ch of word.toUpperCase()) {
    if (!have[ch]) return false;
    have[ch]--;
  }
  return true;
}

// The best word a rack can make, by raw letter-value sum. Ties break toward
// the longer word, then toward the alphabetically first one (deterministic).
function bestWordForRack(rack, wordList) {
  let best = null;
  let bestValue = -1;
  for (const word of wordList) {
    if (word.length < 2 || word.length > rack.length) continue;
    if (!rackCanSpell(rack, word)) continue;
    let value = 0;
    for (const ch of word.toUpperCase()) value += letterValue(ch);
    if (value > bestValue || (value === bestValue && best && word.length > best.length)) {
      best = word;
      bestValue = value;
    }
  }
  return best ? { word: best.toUpperCase(), value: bestValue } : null;
}
