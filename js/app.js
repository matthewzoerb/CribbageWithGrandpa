/* Draws the screens and handles clicks. The rules are in engine.js. */
{
  'use strict';
  const C = Cribbage;
  const $ = id => document.getElementById(id);
  const esc = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  const FACE = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUIT = [
    'M50 6C38 30 8 42 8 66c0 22 26 28 37 11-1 9-5 15-12 19h34c-7-4-11-10-12-19 11 17 37 11 37-11C92 42 62 30 50 6Z',
    'M50 94C40 76 6 56 6 32 6 8 38 2 50 27 62 2 94 8 94 32c0 24-34 44-44 62Z',
    'M50 4 86 50 50 96 14 50Z',
    'M50 5a21 21 0 0 0-17 33 21 21 0 1 0 12 37c-1 9-5 16-12 20h34c-7-4-11-11-12-20a21 21 0 1 0 12-37A21 21 0 0 0 50 5Z',
  ];
  const red = c => C.suit(c) === 1 || C.suit(c) === 2;
  const cardInner = c => `<b>${FACE[C.rank(c)]}</b><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT[C.suit(c)]}"/></svg>`;
  const cardClass = c => `card${red(c) ? ' red' : ''}`;
  const card = (c, extra = '') => `<div class="${cardClass(c)} ${extra}" role="img" aria-label="${C.cardName(c)}">${cardInner(c)}</div>`;

  let picked = [];
  const tableId = new URLSearchParams(location.search).get('table');
  const remember = (key, value) => { try { localStorage.setItem(`cribbage-${key}`, value); } catch {} };
  const recall = key => { try { return localStorage.getItem(`cribbage-${key}`); } catch { return null; } };
  /** Replace what is inside an element, but only if it changed. */
  const drawn = {};
  function put(id, html) {
    if (drawn[id] === html) return false;
    $(id).innerHTML = drawn[id] = html;
    return true;
  }

  /* ---------- Your picture ---------- */

  let look;
  function loadLook() {
    let saved = null;
    try { saved = JSON.parse(recall('look')); } catch {}
    look = Avatar.clean(saved);
  }

  /** Every choice, and what picking it changes. Each picture shows the result on your own face. */
  const NO_HAIR = { moustache: false, beard: false };
  const swatches = key => Avatar.COLORS[key].map(([name, color], i) => ({ name, color, set: { [key]: i } }));
  const LOOK_ROWS = [
    ['Hair', Avatar.HAIR.map((name, i) => ({ name, set: { hair: i } }))],
    ['Hair color', swatches('hairColor')],
    ['Skin', swatches('skin')],
    ['Shirt', swatches('shirt')],
    ['Hat', [{ name: 'No hat', set: { cap: false } }, { name: 'Cap', set: { cap: true } }]],
    ['Glasses', [{ name: 'No glasses', set: { glasses: false } }, { name: 'Glasses', set: { glasses: true } }]],
    ['Facial hair', [{ name: 'None', set: NO_HAIR }, { name: 'Moustache', set: { ...NO_HAIR, moustache: true } },
      { name: 'Beard', set: { ...NO_HAIR, beard: true } }]],
  ];
  $('look-options').innerHTML = LOOK_ROWS.map(([title, options], r) => `<fieldset><legend>${title}</legend><div>${
    options.map((o, i) => `<label title="${o.name}"><input type="radio" name="look-${r}" value="${i}" data-row="${r}"
      autocomplete="off" aria-label="${o.name}"><span${o.color ? ` class="swatch" style="background:${o.color}"` : ''}></span></label>`).join('')
  }</div></fieldset>`).join('');

  /** Show the current picture everywhere, and mark the choices that match it. */
  function drawLook() {
    for (const box of document.querySelectorAll('.my-look')) box.innerHTML = Avatar.draw(look);
    for (const input of $('look-options').querySelectorAll('input')) {
      const { set, color } = LOOK_ROWS[input.dataset.row][1][input.value];
      input.checked = Object.entries(set).every(([key, value]) => look[key] === value);
      if (!color) input.nextElementSibling.innerHTML = Avatar.draw({ ...look, ...set });
    }
  }
  $('look-options').addEventListener('change', ({ target }) => {
    Object.assign(look, LOOK_ROWS[target.dataset.row][1][target.value].set);
    remember('look', JSON.stringify(look));
    drawLook();
  });
  $('edit-look').addEventListener('click', () => { loadLook(); drawLook(); $('look').showModal(); });
  // Also runs when the Back button brings this page back, so it never shows an old picture.
  addEventListener('pageshow', () => { loadLook(); drawLook(); });
  loadLook();
  drawLook();

  /* ---------- Which screen is showing ---------- */

  let trouble = '', returning = false, busy = false;

  function draw() {
    const { status } = Online;
    let page = 'start';
    if (tableId && status === 'waiting') page = 'waiting';
    if (tableId && status === 'playing') page = 'table';
    for (const el of document.querySelectorAll('main')) el.hidden = el.id !== page;

    let notice = trouble;
    if (!notice && tableId && status === 'connecting') notice = 'Connecting...';
    else if (!notice && tableId && status === 'none') notice = 'That table was not found. Check the link, or open a new table.';
    else if (!notice && tableId && !Online.connected) notice = 'The internet connection was lost. Trying to reconnect...';
    $('notice').textContent = notice;
    $('notice').hidden = !notice;

    if (page === 'start') drawStart();
    if (page === 'waiting') drawWaiting();
    if (page === 'table') drawTable();
    else document.title = 'Cribbage';
  }

  function failed(error) {
    console.error(error);
    trouble = /permission.denied/i.test(`${error?.code} ${error?.message}`)
      ? 'The game database refused this. Its access rules may not be published yet.'
      : 'Something went wrong. Check the internet connection, then refresh this page.';
    draw();
  }

  const seatRow = (i, extra) => {
    const s = Online.seats[i], partners = Online.players === 4;
    const team = partners ? ` side${i % 2}` : '';
    return `<li class="seat${team}">${s ? Avatar.draw(s.look) : '<span class="empty"></span>'}
      <span><b>${s ? esc(s.name) : 'Empty seat'}</b>${partners ? `<small>${i % 2 ? 'Red' : 'Blue'} team</small>` : ''}</span>${extra}</li>`;
  };

  function drawStart() {
    const joining = Online.status === 'join', last = recall('table');
    $('back').hidden = Boolean(tableId) || !last;
    $('back').href = `?table=${encodeURIComponent(last)}`;
    $('start-form').hidden = Boolean(tableId) && Online.status === 'connecting';
    $('new-table').hidden = joining;
    $('join-table').hidden = !joining;
    $('start-title').textContent = joining ? 'Join the game' : 'Cribbage';
    if (!joining) return;
    put('join-seats', Online.seats.map((s, i) => seatRow(i,
      !s ? `<button class="main" name="seat" value="${i}">Sit here</button>`
        : returning ? `<button name="seat" value="${i}">This is me</button>` : '')).join(''));
    $('returning').hidden = returning;
  }
  $('how').addEventListener('click', () => { $('how-to').showModal(); $('how-to').querySelector('.help').scrollTop = 0; });
  $('returning').addEventListener('click', () => { returning = true; draw(); });

  $('start-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const name = $('name').value.trim();
    if (!name) return $('name').focus();
    remember('name', name);
    busy = true;
    try {
      const seat = e.submitter?.name === 'seat' ? Number(e.submitter.value)
        : Online.status === 'join' ? Online.seats.indexOf(null) : null;
      if (seat === null) {
        await ready;
        const id = await Online.create({ name, look, players: Number(new FormData(e.target).get('players')) });
        location.href = `${location.pathname}?table=${id}`;
      } else if (seat >= 0) await Online.sit(seat, { name, look }, Boolean(Online.seats[seat]));
    } catch (error) { failed(error); }
    busy = false;
  });

  function drawWaiting() {
    remember('table', tableId);
    $('invite').value = location.href;
    put('seats', Online.seats.map((s, i) => seatRow(i, i === Online.seat ? '<em>You</em>' : '')).join(''));
  }
  $('copy').addEventListener('click', async () => {
    $('invite').select();
    try { await navigator.clipboard.writeText($('invite').value); $('copy').textContent = 'Copied'; } catch {}
  });

  /* ---------- The table ---------- */

  const nameOf = seat => Online.names[seat];
  const isMe = seat => seat === Online.seat;
  const who = seat => isMe(seat) ? 'You' : nameOf(seat);
  const whose = seat => isMe(seat) ? 'Your' : `${nameOf(seat)}'s`;
  const list = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const pointsWord = n => `${n} point${n === 1 ? '' : 's'}`;

  function drawTable() {
    remember('table', tableId);
    const v = Online.view;
    picked = picked.filter(c => v.hand.includes(c));
    drawScores(v);
    drawOthers(v);
    if (v.phase === 'cut') drawCut(v);
    else if (v.show) drawCounting(v);
    else drawFelt(v);
    drawBanner(v);
    drawHand(v);
    drawChat();
    drawSkunk(v);
    document.title = myMove(v) ? 'Your turn! Cribbage' : 'Cribbage';
  }

  function drawScores(v) {
    const label = side => esc(sideName(v, side));
    put('scores', v.scores.map((n, side) =>
      `<div class="side${side}"><span>${label(side)}</span><b>${n}</b></div>`).join(''));
    put('board', board(v));
  }

  /** A wooden board: four streets of 30 holes, up, down, up and down to 121. */
  const TOP = 93, BOTTOM = 495, STREET = 72;
  const laneOffset = (lane, lanes) => (lane - (lanes - 1) / 2) * (lanes > 2 ? 19 : 28);
  function hole(n, lane, lanes) {
    const off = laneOffset(lane, lanes);
    if (n <= 0) return [46 + off, BOTTOM + 18 - n * 13];
    if (n >= 121) return [262, 544];
    const street = Math.floor((n - 1) / 30), step = (n - 1) % 30;
    const along = step * 13 + Math.floor(step / 5) * 5;
    // The lanes swap sides each time the track turns back.
    return street % 2 ? [46 + street * STREET - off, TOP + along] : [46 + street * STREET + off, BOTTOM - along];
  }
  function board(v) {
    const lanes = v.scores.length;
    let out = '';
    for (let lane = 0; lane < lanes; lane++) {
      const off = laneOffset(lane, lanes), up = STREET / 2 - off, down = STREET / 2 + off;
      const x = [1, 31, 61, 91].map(n => hole(n, lane, lanes)[0]);
      out += `<path class="track side${lane}" d="M${x[0]} 532V${TOP}A${up} ${up} 0 0 1 ${x[1]} ${TOP}V${BOTTOM}
        A${down} ${down} 0 0 0 ${x[2]} ${BOTTOM}V${TOP}A${up} ${up} 0 0 1 ${x[3]} ${TOP}V${BOTTOM + 6}"/>`;
      for (let n = -1; n <= 120; n++) {
        const [cx, cy] = hole(n, lane, lanes);
        out += `<circle class="hole" cx="${cx}" cy="${cy}" r="4.6"/>`;
      }
    }
    out += '<circle class="hole" cx="262" cy="544" r="7"/>';
    // A line across the track just past every 30th hole, as on a real board.
    [30, 60, 90, 120].forEach((n, street) => {
      const y = street % 2 ? BOTTOM + 7 : TOP - 7, x = 46 + street * STREET, half = lanes > 2 ? 27 : 22;
      out += `<path class="line" d="M${x - half} ${y}H${x + half}"/>`;
    });
    [[30, 82, TOP], [60, 154, BOTTOM], [90, 226, TOP], [120, 262, BOTTOM + 24]].forEach(([label, x, y]) => {
      out += `<text x="${x}" y="${y + 6}">${label}</text>`;
    });
    [['Start', 42, 558], ['Finish', 262, 569]].forEach(([label, x, y]) => {
      out += `<rect class="sign" x="${x - 31}" y="${y - 12}" width="62" height="24" rx="5"/><text class="sign" x="${x}" y="${y + 6}">${label}</text>`;
    });
    for (let lane = 0; lane < lanes; lane++) {
      for (const n of [v.back[lane] || -1, v.scores[lane]]) {
        const [cx, cy] = hole(n, lane, lanes);
        out += `<circle class="peg side${lane}" cx="${cx}" cy="${cy}" r="5.2"/>`;
      }
    }
    return `<svg viewBox="8 34 292 554" role="img" aria-label="Cribbage board">${out}</svg>`;
  }

  /** The other players, in the order they play after you. */
  function drawOthers(v) {
    const order = Array.from({ length: v.players - 1 }, (_, i) => (v.seat + 1 + i) % v.players);
    $('others').className = `players${v.players}`;
    put('others', order.map(seat => {
      const thinking = v.turn === seat || (v.phase === 'discard' && !v.discarded[seat]);
      return `<div class="player side${C.sideOf(v.players, seat)}${thinking ? ' turn' : ''}">
        ${Avatar.draw(Online.looks[seat], v.cardsLeft[seat])}
        <b>${esc(nameOf(seat))}</b>
        <div>
          ${v.players === 4 && seat === (v.seat + 2) % 4 ? '<span>Partner</span>' : ''}
          ${v.dealer === seat ? '<span>Dealer</span>' : ''}
          ${Online.isHere(seat) ? '' : '<span class="away">Away</span>'}
          <span class="unseen">${v.cardsLeft[seat]} cards</span>
        </div>
      </div>`;
    }).join(''));
  }

  const laid = p => `<figure>${card(p.card)}<figcaption>${esc(who(p.seat))}</figcaption></figure>`;

  function drawCut(v) {
    put('felt', `<div class="pile spread">${v.cuts.map((c, seat) => laid({ card: c, seat })).join('')}</div>`);
  }

  function drawFelt(v) {
    // When the count goes back to zero, the last cards stay in view until the next one is laid.
    const done = !v.pile.length && v.old.length > 0;
    put('felt', `
      <figure class="cut">${v.starter === null ? '<div class="card back"></div>' : card(v.starter)}<figcaption>Cut card</figcaption></figure>
      <div class="pile${done ? ' done' : ''}">${(done ? v.old : v.pile).map(laid).join('')}</div>
      <div class="count"><span>Count</span><b>${v.count}</b></div>`);
  }

  /* ---------- Saying what was scored ---------- */

  const SIZE = { 2: 'Pair', 3: 'Three', 4: 'Four' };
  function partName(p) {
    const some = p.times > 1 ? `${p.times} ` : '';
    switch (p.kind) {
      case 'fifteen': return p.times > 1 ? `${some}fifteens` : 'Fifteen';
      case 'thirtyone': return 'Thirty-one';
      case 'same': return p.size === 2 ? `Pair of ${rankWord(p.rank)}` : `${SIZE[p.size]} ${rankWord(p.rank)}`;
      case 'run': return p.times > 1 ? `${some}runs of ${p.size}` : `Run of ${p.size}`;
      case 'flush': return `Flush of ${p.size}`;
      case 'nobs': return 'Jack of the cut suit';
      case 'go': return 'Go';
      case 'last': return 'Last card';
    }
  }
  const rankWord = r => `${C.rankName(r)}${r === 6 ? 'es' : 's'}`;

  function drawCounting(v) {
    const { cards, parts, total } = v.show;
    put('felt', `<div class="counting">
      <div class="pile spread">${cards.map(c => card(c)).join('')}
        <figure class="cut">${card(v.starter)}<figcaption>Cut card</figcaption></figure></div>
      <table><tbody>${parts.map(p => `<tr><td>${partName(p)}</td><td>${p.points}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th>${total ? 'Total' : 'No points'}</th><td>${total}</td></tr></tfoot></table>
    </div>`);
  }

  /** What just happened, in one line. */
  function news(v) {
    const e = v.event;
    if (!e) return '';
    if (e.type === 'starter') {
      return e.points ? `The cut card is a jack. ${who(e.seat)} ${isMe(e.seat) ? 'get' : 'gets'} 2 points.` : `The cut card is the ${C.cardName(e.card)}.`;
    }
    if (e.type === 'go') return `${who(e.seat)} said go.`;
    const parts = v.said[e.seat].parts, last = [...v.played].reverse().find(p => p.seat === e.seat);
    const points = parts.reduce((t, p) => t + p.points, 0);
    // The card itself was already reported if others have said go since.
    if (e.type === 'point' && e.kind === 'go') return `${who(e.seat)} ${isMe(e.seat) ? 'get' : 'gets'} 1 point for the go.`;
    return `${who(e.seat)} played the ${C.cardName(last.card)}${points
      ? `: ${list(parts.map(partName)).toLowerCase()}, ${pointsWord(points)}` : ''}.`;
  }

  function need(v) { return v.phase === 'discard' ? C.discardCount(v.players) : 1; }
  function myMove(v) {
    return v.phase === 'discard' ? !v.discarded[v.seat] : v.phase === 'play' && v.turn === v.seat;
  }

  const sideName = (v, side) => v.players === 4 ? `${nameOf(side)} and ${nameOf(side + 2)}` : nameOf(side);
  const beaten = (v, limit) => v.scores.flatMap((n, side) => side !== v.winner && n < limit ? [side] : []);
  function skunkText(v) {
    const twice = beaten(v, C.DOUBLE_SKUNK), once = beaten(v, C.SKUNK).filter(side => !twice.includes(side));
    const line = (sides, what) => sides.length ? `${what} for ${list(sides.map(side => sideName(v, side)))}!` : '';
    return [line(twice, 'Double skunk'), line(once, 'Skunk')].filter(Boolean).join(' ');
  }
  let skunkShown = false;
  function drawSkunk(v) {
    if (v.phase !== 'over') { if (skunkShown) Skunk.hide(); skunkShown = false; return; }
    if (skunkShown || !beaten(v, C.SKUNK).length) return;
    skunkShown = true;
    const twice = beaten(v, C.DOUBLE_SKUNK).length > 0;
    Skunk.show(twice ? 'Double skunk!' : 'Skunk!', twice ? 2 : 1);
  }

  const others = v => list(v.discarded.flatMap((d, seat) => d ? [] : [nameOf(seat)]));

  /** The one line that says what to do now, and the button for doing it. */
  function drawBanner(v) {
    const crib = isMe(v.dealer) ? 'your' : `${nameOf(v.dealer)}'s`;
    let text = '', act = '', small = news(v);
    if (v.phase === 'cut') {
      text = `${who(v.dealer)} ${isMe(v.dealer) ? 'deal' : 'deals'} first`;
      small = 'The lowest card deals.';
      act = 'Deal the cards';
    } else if (v.phase === 'discard' && myMove(v)) {
      text = `Pick ${need(v) === 1 ? '1 card' : '2 cards'} for ${crib} crib`;
      if (picked.length === need(v)) act = 'Put in the crib';
    } else if (v.phase === 'discard') {
      text = `Waiting for ${others(v)}`;
    } else if (v.phase === 'play' && myMove(v)) {
      text = 'Your turn. Play a card';
      if (picked.length) act = 'Play this card'; // always the same length, so nothing moves
      else if (!C.legalCards(v.hand, v.count).length) { text = 'You cannot play'; act = 'Say go'; }
    } else if (v.phase === 'play') {
      text = `Waiting for ${nameOf(v.turn)}`;
    } else if (v.phase === 'playdone') {
      text = 'All the cards are played';
      act = 'Count the hands';
    } else if (v.phase === 'show') {
      text = `${whose(v.show.seat)} ${v.show.crib ? 'crib' : 'hand'}: ${pointsWord(v.show.total)}`;
      act = v.show.crib ? 'Deal the next hand' : 'Continue';
    } else if (v.phase === 'over') {
      const mine = v.winner === C.sideOf(v.players, v.seat);
      text = mine ? (v.players === 4 ? 'Your team wins!' : 'You win!') : `${sideName(v, v.winner)} ${v.players === 4 ? 'win' : 'wins'}`;
      const skunk = skunkText(v);
      small = `${v.show ? `${whose(v.show.seat)} ${v.show.crib ? 'crib' : 'hand'} scored ${v.show.total}.` : small}${skunk ? ` ${skunk}` : ''}`;
      act = 'Play again';
    }
    if (Online.sending) { act = ''; small = 'Sending...'; }
    if ($('message').textContent !== text) $('message').textContent = text;
    if ($('news').textContent !== small) $('news').textContent = small;
    $('banner').classList.toggle('mine', myMove(v) || Boolean(act));
    $('act').hidden = !act;
    $('act').textContent = act;
  }

  function drawHand(v) {
    const mine = myMove(v) && !Online.sending;
    $('hand').hidden = v.phase === 'cut' || Boolean(v.show);
    const focused = document.activeElement?.id;
    const changed = put('hand', v.hand.map(c => {
      const blocked = !mine || (v.phase === 'play' && C.value(c) + v.count > 31);
      return `<button id="card-${c}" data-card="${c}" class="${cardClass(c)}" aria-label="${C.cardName(c)}"
        aria-pressed="${picked.includes(c)}"${blocked ? ' disabled' : ''}>${cardInner(c)}</button>`;
    }).join(''));
    if (changed && focused?.startsWith('card-')) $(focused)?.focus();
  }

  // Click a card to lift it, then press the button. A wrong click costs nothing.
  $('hand').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const c = Number(button.dataset.card), v = Online.view;
    picked = picked.includes(c) ? picked.filter(x => x !== c) : [...picked, c].slice(-need(v));
    drawBanner(v);
    drawHand(v);
  });
  $('act').addEventListener('click', () => {
    const v = Online.view, cards = picked;
    picked = [];
    let done;
    if (!myMove(v)) done = Online.proceed();
    else if (v.phase === 'discard') done = Online.send({ type: 'discard', cards });
    else if (cards.length) done = Online.send({ type: 'play', card: cards[0] });
    else done = Online.send({ type: 'go' });
    done.catch(failed);
  });

  /* ---------- Chat ---------- */

  function drawChat() {
    // The name appears once above a run of messages from the same person.
    const changed = put('talk', Online.chat.map((m, i, all) => {
      const name = i && all[i - 1].seat === m.seat ? '' : `<b>${esc(nameOf(m.seat))}</b> `;
      return `<p class="side${C.sideOf(Online.players, m.seat)}">${name}${esc(m.text)}</p>`;
    }).join(''));
    if (changed) $('talk').scrollTop = $('talk').scrollHeight;
  }
  $('chat-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('say').value.trim();
    if (text) Online.say(text).catch(failed);
    $('say').value = '';
  });

  /* ---------- Begin ---------- */

  $('name').value = recall('name') || '';
  $('name').addEventListener('change', () => { if ($('name').value.trim()) remember('name', $('name').value.trim()); });
  Online.onChange = draw;
  draw();
  const ready = Online.connect();
  ready.then(() => { if (tableId) Online.watch(tableId, failed, { name: recall('name'), look }); }).catch(failed);
}
