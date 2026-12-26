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

  /* ---------- Your picture ---------- */

  let look;
  try { look = JSON.parse(localStorage.getItem('cribbage-look')); } catch {}
  look = Avatar.clean(look);

  function drawLook() {
    for (const box of document.querySelectorAll('.my-look')) box.innerHTML = Avatar.draw(look);
    // The small pictures show each choice on your own face.
    for (const box of $('look-options').querySelectorAll('[data-try]')) {
      box.innerHTML = Avatar.draw({ ...look, ...JSON.parse(box.dataset.try) });
    }
  }
  function buildLookOptions() {
    const choice = (key, i, name, inner) => `<label title="${name}"><input type="radio" name="${key}" value="${i}"
      aria-label="${name}"${look[key] === i ? ' checked' : ''}>${inner}</label>`;
    const row = (title, inner) => `<fieldset><legend>${title}</legend><div>${inner}</div></fieldset>`;
    const swatches = (title, key) => row(title, Avatar.COLORS[key].map(([name, color], i) =>
      choice(key, i, name, `<span class="swatch" style="background:${color}"></span>`)).join(''));
    const face = change => `<span class="face" data-try='${JSON.stringify(change)}'></span>`;
    $('look-options').innerHTML =
      row('Hair', Avatar.HAIR.map((name, i) => choice('hair', i, name, face({ hair: i, cap: false }))).join(''))
      + swatches('Hair color', 'hairColor') + swatches('Skin', 'skin') + swatches('Shirt', 'shirt')
      + row('Extras', Object.entries(Avatar.EXTRAS).map(([key, name]) => `<label title="${name}"><input type="checkbox"
        name="${key}" aria-label="${name}"${look[key] ? ' checked' : ''}>${face({ [key]: true })}</label>`).join(''));
  }
  $('look-options').addEventListener('change', ({ target }) => {
    look[target.name] = target.type === 'checkbox' ? target.checked : Number(target.value);
    try { localStorage.setItem('cribbage-look', JSON.stringify(look)); } catch {}
    drawLook();
  });
  $('edit-look').addEventListener('click', () => $('look').showModal());
  buildLookOptions();
  drawLook();

  /* ---------- Which screen is showing ---------- */

  function show(name) {
    for (const page of document.querySelectorAll('main')) page.hidden = page.id !== name;
    if (name === 'table') drawTable();
  }
  function route() {
    const name = location.hash.slice(1);
    show(Online.isOpen && ['waiting', 'table'].includes(name) ? name : 'start');
  }

  $('start-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('name').value.trim() || 'You';
    try { localStorage.setItem('cribbage-name', name); } catch {}
    picked = [];
    Online.open({ name, look, players: Number(new FormData(e.target).get('players')) });
    drawWaiting();
    location.hash = 'waiting';
  });

  function drawWaiting() {
    const { names } = Online;
    $('seats').innerHTML = names.map((n, i) =>
      `<li>${Avatar.draw(Online.looks[i])}<span><b>${esc(n)}</b> ${i ? 'sample player' : 'you'}${names.length === 4 && i === 2 ? ', your partner' : ''}</span></li>`).join('');
    $('invite').value = 'The link will appear here';
  }
  $('copy').addEventListener('click', async () => {
    $('invite').select();
    try { await navigator.clipboard.writeText($('invite').value); $('copy').textContent = 'Copied'; } catch {}
  });
  $('begin').addEventListener('click', () => { location.hash = 'table'; });

  /* ---------- The table ---------- */

  const nameOf = seat => Online.names[seat];

  function drawTable() {
    const v = Online.view;
    drawScores(v);
    drawOthers(v);
    drawFelt(v);
    drawBanner(v);
    drawHand(v);
    drawChat();
  }

  function drawScores(v) {
    const label = side => v.players === 4
      ? `${esc(nameOf(side))} and ${esc(nameOf(side + 2))}` : esc(nameOf(side));
    $('scores').innerHTML = v.scores.map((n, side) =>
      `<div class="side${side}"><span>${label(side)}</span><b>${n}</b></div>`).join('');
    $('board').innerHTML = board(v);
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

  function drawOthers(v) {
    $('others').className = `players${v.players}`;
    $('others').innerHTML = Online.names.map((n, seat) => seat === v.seat ? '' : `
      <div class="player side${C.sideOf(v.players, seat)}${v.turn === seat ? ' turn' : ''}">
        ${Avatar.draw(Online.looks[seat], v.cardsLeft[seat])}
        <b>${esc(n)}</b>
        <div>
          ${v.players === 4 && seat === 2 ? '<span>Partner</span>' : ''}
          ${v.dealer === seat ? '<span>Dealer</span>' : ''}
          <span class="unseen">${v.cardsLeft[seat]} cards</span>
        </div>
      </div>`).join('');
  }

  function drawFelt(v) {
    const pile = v.pile.map(p => `<figure>${card(p.card)}<figcaption>${esc(nameOf(p.seat))}</figcaption></figure>`).join('');
    $('felt').innerHTML = `
      <figure class="cut">${v.starter === null ? '<div class="card back"></div>' : card(v.starter)}<figcaption>Cut card</figcaption></figure>
      <div class="pile">${pile}</div>
      <div class="count"><span>Count</span><b>${v.count}</b></div>`;
  }

  function need(v) { return v.phase === 'discard' ? C.discardCount(v.players) : 1; }
  function myMove(v) {
    return v.phase === 'discard' ? !v.discarded[v.seat] : v.phase === 'play' && v.turn === v.seat;
  }

  function drawBanner(v) {
    const crib = v.dealer === v.seat ? 'your' : `${nameOf(v.dealer)}'s`;
    let text = '', act = '';
    if (v.phase === 'discard' && myMove(v)) {
      text = `Pick ${need(v) === 1 ? '1 card' : '2 cards'} for ${crib} crib`;
      if (picked.length === need(v)) act = 'Put in the crib';
    } else if (v.phase === 'play' && myMove(v)) {
      text = 'Your turn. Play a card';
      if (picked.length) act = `Play the ${C.cardName(picked[0])}`;
      else if (!C.legalCards(v.hand, v.count).length) { text = 'You cannot play'; act = 'Say go'; }
    } else if (v.phase === 'play') {
      text = `Waiting for ${nameOf(v.turn)}`;
    }
    $('message').textContent = text;
    $('banner').classList.toggle('mine', myMove(v));
    $('act').hidden = !act;
    $('act').textContent = act;
  }

  function drawHand(v) {
    const mine = myMove(v);
    $('hand').innerHTML = v.hand.map(c => {
      const blocked = !mine || (v.phase === 'play' && C.value(c) + v.count > 31);
      return `<button id="card-${c}" data-card="${c}" class="${cardClass(c)}" aria-label="${C.cardName(c)}"
        aria-pressed="${picked.includes(c)}"${blocked ? ' disabled' : ''}>${cardInner(c)}</button>`;
    }).join('');
  }

  // Click a card to lift it, then press the button. A wrong click costs nothing.
  $('hand').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const c = Number(button.dataset.card), v = Online.view;
    picked = picked.includes(c) ? picked.filter(x => x !== c) : [...picked, c].slice(-need(v));
    drawBanner(v);
    drawHand(v);
    $(`card-${c}`).focus();
  });
  $('act').addEventListener('click', () => {
    const v = Online.view, cards = picked;
    picked = [];
    if (v.phase === 'discard') Online.send({ type: 'discard', cards });
    else if (cards.length) Online.send({ type: 'play', card: cards[0] });
    else Online.send({ type: 'go' });
  });

  /* ---------- Chat ---------- */

  function drawChat() {
    // The name appears once above a run of messages from the same person.
    $('talk').innerHTML = Online.chat.map((m, i, all) => {
      const name = i && all[i - 1].seat === m.seat ? '' : `<b>${esc(nameOf(m.seat))}</b> `;
      return `<p class="${m.seat === 0 ? 'me' : ''}">${name}${esc(m.text)}</p>`;
    }).join('');
    $('talk').scrollTop = $('talk').scrollHeight;
  }
  $('chat-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('say').value.trim();
    if (text) Online.say(text);
    $('say').value = '';
  });

  /* ---------- Begin ---------- */

  try { $('name').value = localStorage.getItem('cribbage-name') || ''; } catch {}
  Online.onChange = () => { if (!$('table').hidden) drawTable(); };
  addEventListener('hashchange', route);
  route();
}
