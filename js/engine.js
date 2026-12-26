/* Cribbage rules. No page code in here.
 *
 * The whole game is one plain JSON object, and it changes only through
 * apply(state, action). The same actions can later be sent between players
 * online. viewFor(state, seat) is what one player is allowed to see.
 *
 * A card is a number from 0 to 51: suit = card / 13, rank = card % 13 + 1.
 */
const Cribbage = (() => {
  'use strict';

  const TARGET = 121;
  const SKUNK = 91;        // a loser below this is skunked
  const DOUBLE_SKUNK = 61; // and below this, doubly so
  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
  const RANKS = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];

  const rank = c => c % 13 + 1;
  const suit = c => Math.floor(c / 13);
  const value = c => Math.min(rank(c), 10);
  const cardName = c => `${RANKS[rank(c)]} of ${SUITS[suit(c)]}`;
  const rankName = r => RANKS[r];
  const byRank = (a, b) => rank(a) - rank(b) || a - b;

  /* ---------- Scoring ---------- */

  /** Count a four-card hand (or the crib) with the cut card. */
  function scoreHand(hand, starter, isCrib = false) {
    const all = [...hand, starter];
    const parts = [];

    let fifteens = 0;
    for (let mask = 1; mask < 32; mask++) {
      let sum = 0;
      for (let i = 0; i < 5; i++) if (mask >> i & 1) sum += value(all[i]);
      if (sum === 15) fifteens++;
    }
    if (fifteens) parts.push({ kind: 'fifteen', times: fifteens, points: fifteens * 2 });

    const counts = new Array(15).fill(0);
    for (const c of all) counts[rank(c)]++;
    for (let r = 1; r <= 13; r++) {
      if (counts[r] > 1) parts.push({ kind: 'same', rank: r, size: counts[r], points: counts[r] * (counts[r] - 1) });
    }

    for (let r = 1; r <= 13; r++) {
      let length = 0, times = 1;
      while (counts[r + length]) times *= counts[r + length++];
      if (length >= 3) parts.push({ kind: 'run', size: length, times, points: length * times });
      r += length;
    }

    if (hand.every(c => suit(c) === suit(hand[0]))) {
      if (suit(starter) === suit(hand[0])) parts.push({ kind: 'flush', size: 5, points: 5 });
      else if (!isCrib) parts.push({ kind: 'flush', size: 4, points: 4 });
    }

    if (hand.some(c => rank(c) === 11 && suit(c) === suit(starter))) parts.push({ kind: 'nobs', points: 1 });

    return { parts, total: parts.reduce((t, p) => t + p.points, 0) };
  }

  /** Points for the last card laid in `cards`, the run of play since the count was last zero. */
  function scorePlay(cards) {
    const parts = [];
    const count = cards.reduce((t, c) => t + value(c), 0);
    if (count === 15) parts.push({ kind: 'fifteen', times: 1, points: 2 });
    if (count === 31) parts.push({ kind: 'thirtyone', points: 2 });

    const last = rank(cards[cards.length - 1]);
    let same = 1;
    while (same < cards.length && rank(cards[cards.length - 1 - same]) === last) same++;
    if (same > 1) parts.push({ kind: 'same', rank: last, size: same, points: same * (same - 1) });

    for (let n = cards.length; n >= 3; n--) {
      const ranks = cards.slice(-n).map(rank).sort((a, b) => a - b);
      if (ranks.every((r, i) => !i || r === ranks[i - 1] + 1)) {
        parts.push({ kind: 'run', size: n, times: 1, points: n });
        break;
      }
    }
    return { parts, count, total: parts.reduce((t, p) => t + p.points, 0) };
  }

  /* ---------- Seats ---------- */

  // Four players sit as partners: seats 0 and 2 against seats 1 and 3.
  const sideOf = (n, seat) => n === 4 ? seat % 2 : seat;
  const sideCount = n => n === 4 ? 2 : n;
  const discardCount = n => n === 2 ? 2 : 1;
  const legalCards = (cards, count) => cards.filter(c => value(c) + count <= 31);

  /* ---------- Shuffling: seeded, so a game can be replayed exactly ---------- */

  function random(s) {
    s.rng = s.rng + 0x6D2B79F5 | 0;
    let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  function shuffled(s) {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  /* ---------- Game flow ---------- */

  /** Phases: cut, discard, play, playdone, show, over. */
  function newGame({ players, seed }) {
    if (![2, 3, 4].includes(players)) throw new Error('Cribbage needs 2, 3 or 4 players');
    const s = {
      version: 1, players, rng: seed | 0, phase: 'cut', dealer: 0, round: 0,
      scores: new Array(sideCount(players)).fill(0),
      back: new Array(sideCount(players)).fill(0),
      winner: null, event: null,
    };
    // Lowest card deals. Cut again if the lowest rank is tied.
    for (;;) {
      s.cuts = shuffled(s).slice(0, players);
      const low = Math.min(...s.cuts.map(rank));
      if (s.cuts.filter(c => rank(c) === low).length === 1) {
        s.dealer = s.cuts.findIndex(c => rank(c) === low);
        return s;
      }
    }
  }

  function deal(s) {
    const n = s.players, deck = shuffled(s);
    s.round++;
    s.phase = 'discard';
    s.hands = Array.from({ length: n }, () => deck.splice(0, n === 2 ? 6 : 5).sort(byRank));
    s.crib = n === 3 ? deck.splice(0, 1) : [];
    s.deck = deck;
    s.left = null;
    s.discarded = new Array(n).fill(false);
    s.starter = null;
    s.pile = [];
    s.old = [];
    s.played = [];
    s.gone = new Array(n).fill(false);
    s.said = new Array(n).fill(null);
    s.turn = null;
    s.show = null;
    s.event = null;
  }

  /** Returns true if this ends the game. */
  function addPoints(s, seat, points) {
    if (!points) return false;
    const side = sideOf(s.players, seat);
    s.back[side] = s.scores[side];
    s.scores[side] = Math.min(TARGET, s.scores[side] + points);
    if (s.scores[side] < TARGET) return false;
    s.phase = 'over';
    s.winner = side;
    s.turn = null;
    return true;
  }

  const countOf = pile => pile.reduce((t, p) => t + value(p.card), 0);

  function nextSeat(s, from, ok) {
    for (let i = 1; i <= s.players; i++) {
      const seat = (from + i) % s.players;
      if (ok(seat)) return seat;
    }
    return null;
  }

  function resetCount(s, last) {
    s.old = s.pile;
    s.pile = [];
    s.gone.fill(false);
    s.turn = nextSeat(s, last, seat => s.left[seat].length > 0);
  }

  function lastCardPoint(s, seat, kind) {
    const said = s.said[seat] || (s.said[seat] = { parts: [] });
    said.parts = [...said.parts, { kind, points: 1 }];
    s.event = { type: 'point', kind, seat, points: 1 };
    return addPoints(s, seat, 1);
  }

  function moveOn(s, from) {
    const last = s.pile[s.pile.length - 1].seat;
    const count = countOf(s.pile);
    if (s.left.every(h => !h.length)) {
      if (count !== 31 && lastCardPoint(s, last, 'last')) return;
      s.phase = 'playdone';
      s.turn = null;
      return;
    }
    if (count === 31) return resetCount(s, last);
    const next = nextSeat(s, from, seat => s.left[seat].length > 0 && !s.gone[seat]);
    // Nobody else can add to the count, so the last player to lay a card takes the go.
    if (next === null || (next === last && !legalCards(s.left[last], count).length)) {
      if (!lastCardPoint(s, last, 'go')) resetCount(s, last);
      return;
    }
    s.turn = next;
  }

  function startShow(s, index) {
    const n = s.players, isCrib = index === n;
    const seat = isCrib ? s.dealer : (s.dealer + 1 + index) % n;
    const cards = [...(isCrib ? s.crib : s.hands[seat])].sort(byRank);
    const { parts, total } = scoreHand(cards, s.starter, isCrib);
    s.phase = 'show';
    s.show = { index, seat, crib: isCrib, cards, parts, total };
    s.event = null;
    addPoints(s, seat, total);
  }

  /** Returns the new state. Throws if the action is against the rules. */
  function apply(state, action) {
    const s = JSON.parse(JSON.stringify(state));
    const { seat } = action;
    const must = (ok, why) => { if (!ok) throw new Error(why); };

    switch (action.type) {
      case 'discard': {
        must(s.phase === 'discard' && !s.discarded[seat], 'Not discarding now');
        const cards = action.cards;
        must(cards.length === discardCount(s.players) && new Set(cards).size === cards.length
          && cards.every(c => s.hands[seat].includes(c)), 'Wrong cards for the crib');
        s.hands[seat] = s.hands[seat].filter(c => !cards.includes(c));
        s.crib.push(...cards);
        s.discarded[seat] = true;
        if (s.discarded.every(Boolean)) {
          s.starter = s.deck[Math.floor(random(s) * s.deck.length)];
          s.left = s.hands.map(h => [...h]);
          s.phase = 'play';
          s.turn = (s.dealer + 1) % s.players;
          s.event = { type: 'starter', card: s.starter, seat: s.dealer, points: rank(s.starter) === 11 ? 2 : 0 };
          addPoints(s, s.dealer, s.event.points);
        }
        return s;
      }
      case 'play': {
        must(s.phase === 'play' && s.turn === seat, 'Not your turn');
        must(s.left[seat].includes(action.card), 'You do not hold that card');
        must(value(action.card) + countOf(s.pile) <= 31, 'That card goes past 31');
        s.left[seat] = s.left[seat].filter(c => c !== action.card);
        s.pile.push({ seat, card: action.card });
        s.played.push({ seat, card: action.card });
        const { parts, count, total } = scorePlay(s.pile.map(p => p.card));
        s.said[seat] = { count, parts };
        s.event = { type: 'play', seat, card: action.card, count, parts, points: total };
        if (!addPoints(s, seat, total)) moveOn(s, seat);
        return s;
      }
      case 'go': {
        must(s.phase === 'play' && s.turn === seat, 'Not your turn');
        must(!legalCards(s.left[seat], countOf(s.pile)).length, 'You still have a card to play');
        s.gone[seat] = true;
        s.said[seat] = { go: true, parts: [] };
        s.event = { type: 'go', seat };
        moveOn(s, seat);
        return s;
      }
      case 'next': {
        if (s.phase === 'cut') deal(s);
        else if (s.phase === 'playdone') startShow(s, 0);
        else if (s.phase === 'show') {
          if (s.show.index < s.players) startShow(s, s.show.index + 1);
          else { s.dealer = (s.dealer + 1) % s.players; deal(s); }
        } else must(false, 'Nothing to continue');
        return s;
      }
      default: throw new Error(`Unknown action ${action.type}`);
    }
  }

  /** Everything one player may see. Other hands become a number of cards. */
  function viewFor(s, seat) {
    const { rng, deck, crib, hands, left, ...open } = JSON.parse(JSON.stringify(s));
    const mine = left || hands;
    return {
      ...open, seat,
      hand: mine ? mine[seat] : [],
      cardsLeft: mine ? mine.map(h => h.length) : new Array(s.players).fill(0),
      count: s.pile ? countOf(s.pile) : 0,
    };
  }

  return {
    TARGET, SKUNK, DOUBLE_SKUNK, rank, suit, value, byRank, cardName, rankName, scoreHand, scorePlay,
    sideOf, sideCount, discardCount, legalCards, newGame, apply, viewFor,
  };
})();
if (typeof module !== 'undefined') module.exports = Cribbage;
