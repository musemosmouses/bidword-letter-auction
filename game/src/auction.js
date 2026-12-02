// auction.js — the auction state machine: lots, bids, turn order, the steal.
// One game = 10 lots, then the build phase, then results. All randomness
// flows from the seeded PRNG created in createGame, so a seed replays.

const START_COINS = 100;
const LOT_COUNT = 10;
const STEAL_COST_MULTIPLIER = 2;

// A fresh game state for a seed. Racks start empty, everyone holds 100 coins.
function createGame(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    lots: buildDeck(rng),
    lotIndex: 0,
    phase: 'title',
    coins: { you: START_COINS, mabel: START_COINS, rex: START_COINS, ivy: START_COINS },
    racks: { you: [], mabel: [], rex: [], ivy: [] },
    currentBid: 0,
    leader: null,
    passed: { you: false, mabel: false, rex: false, ivy: false },
    turn: 'you',
    log: [],
    stealUsed: false,
    builtWord: null,
    results: null
  };
}

function currentLot(game) {
  return game.lots[game.lotIndex] || null;
}

function playerName(id) {
  if (id === 'you') return 'You';
  const rival = RIVALS.find((r) => r.id === id);
  return rival ? rival.name : id;
}

// Open the next lot: bids reset, everyone is back in, you lead off.
function openLot(game) {
  game.currentBid = 0;
  game.leader = null;
  game.passed = { you: false, mabel: false, rex: false, ivy: false };
  game.turn = 'you';
  const lot = currentLot(game);
  if (lot) game.log.push('Lot ' + (game.lotIndex + 1) + ' of ' + LOT_COUNT + ': the tile ' + lot.letter + ' (worth ' + lot.value + ') is on the block.');
}

function beginAuction(game) {
  game.phase = 'auction';
  game.lotIndex = 0;
  game.log.push('Welcome to the auction house — 10 lots, 100 coins each. Bid well.');
  openLot(game);
}

// Everyone still in the running who has not passed yet, in turn order.
function activeBidders(game) {
  return ['you', 'mabel', 'rex', 'ivy'].filter((id) => !game.passed[id]);
}

// The lot is over when nobody is left to bid, or only the leader remains.
function lotIsOver(game) {
  const active = activeBidders(game);
  if (active.length === 0) return true;
  if (game.leader && active.length === 1 && active[0] === game.leader) return true;
  return false;
}

// Settle a lot: the leader pays the final bid and takes the tile. If nobody
// bid at all, the tile goes unsold and nobody pays anything.
function settleLot(game) {
  const lot = currentLot(game);
  const winner = game.leader;
  if (winner && game.currentBid > 0) {
    game.coins[winner] -= game.currentBid;
    game.racks[winner].push(lot.letter);
    game.log.push(playerName(winner) + ' wins ' + lot.letter + ' for ' + game.currentBid + ' coins (' + game.coins[winner] + ' left).');
  } else {
    game.log.push('Nobody wanted ' + lot.letter + ' — the tile goes unsold.');
  }
  game.lotIndex++;
  if (game.lotIndex >= LOT_COUNT) {
    game.phase = 'build';
    game.log.push('The auction is over. Build your best word — and you may steal once.');
  } else {
    openLot(game);
  }
}

// Advance the turn to the next bidder who has not passed.
function advanceTurn(game) {
  const order = ['you', 'mabel', 'rex', 'ivy'];
  let idx = order.indexOf(game.turn);
  for (let step = 1; step <= 4; step++) {
    const next = order[(idx + step) % 4];
    if (!game.passed[next]) {
      game.turn = next;
      return;
    }
  }
}

// Run the rivals' turns until it is your turn again or the lot settles.
// Returns true when the lot settled during the rivals' turns.
function runRivalTurns(game) {
  let guard = 0;
  while (game.turn !== 'you' && !lotIsOver(game) && guard < 40) {
    guard++;
    const id = game.turn;
    const rival = RIVALS.find((r) => r.id === id);
    const tile = currentLot(game);
    const choice = rivalBid(rival, tile, game.currentBid, game.coins[id], game.rng);
    if (choice === 'pass') {
      game.passed[id] = true;
      game.log.push(rival.name + ' passes.');
    } else {
      const raise = choice === 'raise10' ? 10 : 5;
      game.currentBid += raise;
      game.leader = id;
      game.log.push(rival.name + ' raises to ' + game.currentBid + '.');
    }
    if (lotIsOver(game)) {
      settleLot(game);
      return true;
    }
    advanceTurn(game);
  }
  return lotIsOver(game);
}

// Your bid: raise the price by 5 or 10, or pass. A raise you cannot
// afford is refused and leaves the state untouched — the buttons in the
// auction screen are disabled in that case, so this is only a backstop.
function playerBid(game, action) {
  if (game.phase !== 'auction' || game.turn !== 'you' || game.passed.you) return false;
  if (action === 'pass') {
    game.passed.you = true;
    game.log.push('You pass.');
  } else if (action === 'raise5' || action === 'raise10') {
    const raise = action === 'raise10' ? 10 : 5;
    if (game.currentBid + raise > game.coins.you) return false;
    game.currentBid += raise;
    game.leader = 'you';
    game.log.push('You raise to ' + game.currentBid + '.');
  } else {
    return false;
  }
  if (lotIsOver(game)) {
    settleLot(game);
    return true;
  }
  advanceTurn(game);
  runRivalTurns(game);
  return true;
}

// The steal: once per game, in the build phase, take one rival tile for
// twice its letter value. Returns the stolen letter, or null if refused.
function stealTile(game, rivalId, tileIndex) {
  if (game.phase !== 'build' || game.stealUsed) return null;
  const rivalRack = game.racks[rivalId];
  if (!rivalRack || tileIndex < 0 || tileIndex >= rivalRack.length) return null;
  const letter = rivalRack[tileIndex];
  const cost = letterValue(letter) * STEAL_COST_MULTIPLIER;
  if (game.coins.you < cost) return null;
  rivalRack.splice(tileIndex, 1);
  game.racks.you.push(letter);
  game.coins.you -= cost;
  game.stealUsed = true;
  game.log.push('You steal ' + letter + ' from ' + playerName(rivalId) + ' for ' + cost + ' coins!');
  return letter;
}
