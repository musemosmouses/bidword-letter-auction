// render.js — DOM rendering for all four screens of BIDWORD.
// Every screen is rebuilt from the game state, so what you see is always
// exactly what the state machine holds. Big tiles, big numbers, clear
// labels: the screens stay readable when shrunk to 768 by 480.

function tileHtml(letter, small) {
  const cls = small ? 'tile small' : 'tile';
  return '<span class="' + cls + '">' + letter +
    '<i>' + letterValue(letter) + '</i></span>';
}

function rackHtml(rack, small) {
  if (!rack || rack.length === 0) return '<span class="empty-rack">no tiles yet</span>';
  return rack.map((letter) => tileHtml(letter, small)).join('');
}

function coinsHtml(coins) {
  return '<span class="coins">' + coins + ' 🪙</span>';
}

function logHtml(game) {
  const tail = game.log.slice(-3);
  return '<div class="log">' + tail.map((line) => '<div>' + line + '</div>').join('') + '</div>';
}

// ---- Title / how-to -------------------------------------------------------

function renderTitle(game) {
  return '' +
  '<div class="screen title-screen">' +
    '<div class="title-cols">' +
      '<div class="title-left">' +
        '<h1>BIDWORD</h1>' +
        '<p class="tagline">The Letter Auction — buy the letters, spell the win.</p>' +
        '<p class="checklist">10 auctions &middot; 3 AI rivals &middot; 100 coins &middot; 1 steal &middot; 8-letter words</p>' +
        '<button class="big-btn" onclick="BW.startGame()">▶ Start the auction</button>' +
        '<p class="seed-line">Game #' + game.seed + ' — a new seed every game</p>' +
      '</div>' +
      '<div class="howto">' +
        '<h2>How to play</h2>' +
        '<ol>' +
          '<li><b>Bid.</b> Ten letter tiles go on the block, one at a time. Raise <b>+5</b> or <b>+10</b>, or <b>Pass</b>. The winner pays and takes the tile.</li>' +
          '<li><b>Outwit the rivals.</b> Mabel bids low and folds early, Rex overbids everything, Ivy pays a premium for vowels.</li>' +
          '<li><b>Steal once.</b> In the build phase, take one rival tile for twice its letter value.</li>' +
          '<li><b>Build.</b> Click your tiles to spell a word of 2–8 letters, then submit. Longer words pay more: 4–5 letters &times;1.5, 6+ letters &times;2, plus 25 for 7+ letters. Unused tiles cost 2 each; leftover coins pay 1 per 10.</li>' +
        '</ol>' +
        '<p class="controls"><b>Controls:</b> <kbd>B</kbd> raise +5 &nbsp; <kbd>N</kbd> raise +10 &nbsp; <kbd>P</kbd> pass &nbsp; <kbd>Enter</kbd> submit word &nbsp; <kbd>Backspace</kbd> undo tile &nbsp; mouse works everywhere</p>' +
        '<p class="twist">The twist: words are won at auction, not drawn. A great word costs great coins — spend smart, steal once, spell big.</p>' +
      '</div>' +
    '</div>' +
  '</div>';
}

// ---- Auction --------------------------------------------------------------

function rivalCardHtml(game, rival) {
  const rack = game.racks[rival.id];
  const isLeader = game.leader === rival.id;
  const isTurn = game.turn === rival.id && game.phase === 'auction';
  return '' +
  '<div class="rival-card' + (isLeader ? ' leader' : '') + (isTurn ? ' turn' : '') + '" style="--rival-color:' + rival.color + '">' +
    '<div class="rival-head"><b>' + rival.name + '</b> <span class="rival-title">' + rival.title + '</span></div>' +
    '<div class="rival-coins">' + coinsHtml(game.coins[rival.id]) + (game.passed[rival.id] ? ' <span class="passed">passed</span>' : '') + '</div>' +
    '<div class="rival-rack">' + rackHtml(rack, true) + '</div>' +
  '</div>';
}

function renderAuction(game) {
  const lot = currentLot(game);
  const yourTurn = game.turn === 'you' && !game.passed.you;
  // A raise you cannot afford is shown disabled, so a click never dies silently.
  const canRaise5 = game.currentBid + 5 <= game.coins.you;
  const canRaise10 = game.currentBid + 10 <= game.coins.you;
  const bidButtons = yourTurn
    ? '<button class="bid-btn" onclick="BW.raise(5)"' + (canRaise5 ? '' : ' disabled') + '>Raise +5 <kbd>B</kbd></button>' +
      '<button class="bid-btn" onclick="BW.raise(10)"' + (canRaise10 ? '' : ' disabled') + '>Raise +10 <kbd>N</kbd></button>' +
      '<button class="bid-btn pass" onclick="BW.pass()">Pass <kbd>P</kbd></button>'
    : '<div class="waiting">' + (game.passed.you ? 'You passed — watching the rivals…' : 'Waiting for ' + playerName(game.turn) + '…') + '</div>';
  const leaderText = game.leader
    ? playerName(game.leader) + ' leads at ' + game.currentBid
    : 'No bids yet — opening bid is yours';
  return '' +
  '<div class="screen auction-screen">' +
    '<div class="topbar">' +
      '<span><b>Lot ' + (game.lotIndex + 1) + ' / ' + LOT_COUNT + '</b></span>' +
      '<span>Game #' + game.seed + '</span>' +
      '<span>Your coins: <b>' + game.coins.you + '</b></span>' +
    '</div>' +
    '<div class="auction-main">' +
      '<div class="lot-panel">' +
        '<div class="lot-label">On the block</div>' +
        '<div class="lot-tile">' + tileHtml(lot.letter, false) + '</div>' +
        '<div class="lot-value">Letter value ' + lot.value + '</div>' +
        '<div class="current-bid">Current bid: <b>' + game.currentBid + '</b></div>' +
        '<div class="leader-line">' + leaderText + '</div>' +
        '<div class="bid-row">' + bidButtons + '</div>' +
      '</div>' +
      '<div class="rivals-panel">' +
        RIVALS.map((rival) => rivalCardHtml(game, rival)).join('') +
      '</div>' +
    '</div>' +
    '<div class="your-rack-bar"><span class="rack-label">Your rack:</span> ' + rackHtml(game.racks.you, true) + '</div>' +
    logHtml(game) +
  '</div>';
}

// ---- Build ----------------------------------------------------------------

function renderBuild(game) {
  const word = game.currentWord || '';
  const letters = word.split('');
  const slots = [];
  for (let i = 0; i < MAX_WORD_LEN; i++) {
    slots.push('<span class="slot">' + (letters[i] || '') + '</span>');
  }
  const preview = word.length >= 2 && isWord(word)
    ? 'Worth ' + scoreWord(word, game.racks.you.length - word.length, game.coins.you).total + ' points'
    : (word.length >= 2 ? '"' + word + '" is not a word yet — keep building' : 'Pick tiles to spell a word');
  const stealPanel = RIVALS.map((rival) => {
    const rack = game.racks[rival.id];
    const tiles = rack.map((letter, idx) => {
      const cost = letterValue(letter) * STEAL_COST_MULTIPLIER;
      const afford = !game.stealUsed && game.coins.you >= cost;
      return '<button class="steal-tile' + (afford ? '' : ' disabled') + '" ' +
        'onclick="BW.steal(\'' + rival.id + '\', ' + idx + ')" ' +
        (afford ? '' : 'disabled') + '>' + letter +
        '<i>' + letterValue(letter) + ' · ' + cost + '🪙</i></button>';
    }).join('');
    return '<div class="steal-rival"><b>' + rival.name + '</b> ' + (tiles || '<span class="empty-rack">no tiles</span>') + '</div>';
  }).join('');
  const rackButtons = game.racks.you.map((letter, idx) =>
    '<button class="rack-tile" onclick="BW.pickTile(' + idx + ')" ' +
    (game.usedTiles && game.usedTiles.includes(idx) ? 'disabled' : '') + '>' +
    letter + '<i>' + letterValue(letter) + '</i></button>'
  ).join('');
  return '' +
  '<div class="screen build-screen">' +
    '<div class="topbar">' +
      '<span><b>Build your word</b></span>' +
      '<span>Game #' + game.seed + '</span>' +
      '<span>Your coins: <b>' + game.coins.you + '</b></span>' +
    '</div>' +
    '<div class="build-main">' +
      '<div class="word-panel">' +
        '<div class="word-slots">' + slots.join('') + '</div>' +
        '<div class="word-preview">' + preview + '</div>' +
        '<div class="build-buttons">' +
          '<button class="big-btn" onclick="BW.submitWord()">Submit word <kbd>Enter</kbd></button>' +
          '<button class="ghost-btn" onclick="BW.clearWord()">Clear</button>' +
        '</div>' +
        '<div class="build-hint">Click tiles to spell 2–8 letters. 4–5 letters &times;1.5, 6+ &times;2, 7+ letters +25. Unused tiles −2 each, coins +1 per 10.</div>' +
        '<div class="build-hint">No word in your rack? <button class="ghost-btn" onclick="BW.skipToResults()">Skip to results — score on coins alone</button></div>' +
        '<div class="feedback" id="feedback">' + (game.feedback || '') + '</div>' +
      '</div>' +
      '<div class="steal-panel">' +
        '<h3>Steal — once per game</h3>' +
        '<p>' + (game.stealUsed ? 'Steal used. No more stealing.' : 'Take one rival tile for twice its letter value.') + '</p>' +
        stealPanel +
      '</div>' +
    '</div>' +
    '<div class="your-rack-bar"><span class="rack-label">Your rack:</span> ' + (rackButtons || '<span class="empty-rack">no tiles</span>') + '</div>' +
    logHtml(game) +
  '</div>';
}

// ---- Results ---------------------------------------------------------------

function renderResults(game) {
  const rows = game.results || [];
  const winner = rows[0];
  const tableRows = rows.map((row, idx) => {
    const s = row.score;
    return '<tr class="' + (row.id === 'you' ? 'you-row' : '') + '">' +
      '<td>#' + (idx + 1) + '</td>' +
      '<td><b>' + row.name + '</b> <span class="rival-title">' + row.title + '</span></td>' +
      '<td class="word-cell">' + row.word + '</td>' +
      '<td>' + s.letters + ' &times; ' + s.mult + ' = ' + s.base + '</td>' +
      '<td>' + (s.bonus ? '+' + s.bonus : '—') + '</td>' +
      '<td>' + (s.unusedPenalty ? '−' + s.unusedPenalty : '—') + '</td>' +
      '<td>+' + s.coinBonus + '</td>' +
      '<td class="total-cell"><b>' + s.total + '</b></td>' +
      '<td>' + row.coins + '🪙</td>' +
    '</tr>';
  }).join('');
  return '' +
  '<div class="screen results-screen">' +
    '<h1>' + (winner && winner.id === 'you' ? '🏆 You win the auction house!' : '🏆 ' + (winner ? winner.name : '—') + ' takes the night!') + '</h1>' +
    '<p class="tagline">Game #' + game.seed + ' — final standings</p>' +
    '<table class="results-table">' +
      '<thead><tr><th>Rank</th><th>Player</th><th>Word</th><th>Letters</th><th>Bonus</th><th>Unused</th><th>Coins</th><th>Total</th><th>Left</th></tr></thead>' +
      '<tbody>' + tableRows + '</tbody>' +
    '</table>' +
    '<p class="results-note">Your word: <b>' + (game.builtWord || '—') + '</b> — ' +
      'long words pay double, leftovers cost 2 a tile, spare coins pay 1 per 10.</p>' +
    '<button class="big-btn" onclick="BW.playAgain()">▶ Play again — new seed</button>' +
  '</div>';
}

// ---- Dispatcher ------------------------------------------------------------

function render(game) {
  const app = document.getElementById('app');
  if (!app) return;
  if (game.phase === 'title') app.innerHTML = renderTitle(game);
  else if (game.phase === 'auction') app.innerHTML = renderAuction(game);
  else if (game.phase === 'build') app.innerHTML = renderBuild(game);
  else if (game.phase === 'results') app.innerHTML = renderResults(game);
}
