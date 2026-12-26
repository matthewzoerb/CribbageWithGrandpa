const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/engine.js');

// "5H JS" -> card numbers
const cards = text => text.split(' ').map(t => {
  const r = t.slice(0, -1);
  return 'SHDC'.indexOf(t.slice(-1)) * 13 + ({ A: 1, J: 11, Q: 12, K: 13 }[r] || +r) - 1;
});
const hand = (text, cut, crib) => C.scoreHand(cards(text), cards(cut)[0], crib).total;
const play = text => C.scorePlay(cards(text)).total;

test('hands', () => {
  assert.equal(hand('5S 5H 5D JC', '5C'), 29);
  assert.equal(hand('5S 5H 5D 5C', 'JC'), 28);
  assert.equal(hand('4S 4H 5D 5C', '6C'), 24);
  assert.equal(hand('7S 7H 8D 8C', '9C'), 24);
  assert.equal(hand('3S 3H 3D 4C', '5C'), 21);
  assert.equal(hand('AS 2H 3D 4C', '5C'), 7);
  assert.equal(hand('2S 4H 6D 8C', 'KC'), 0);
  assert.equal(hand('10S JH QD KC', '2C'), 4);
});
test('flushes', () => {
  assert.equal(hand('2S 4S 6S 8S', 'KH'), 4);
  assert.equal(hand('2S 4S 6S 8S', 'KS'), 5);
  assert.equal(hand('2S 4S 6S 8S', 'KH', true), 0);
  assert.equal(hand('2S 4S 6S 8S', 'KS', true), 5);
  assert.equal(hand('2S 4S 6S 8H', 'KS'), 0);
});
test('jack of the cut suit', () => {
  assert.equal(hand('JS 2H 6D 8C', 'KS'), 1);
  assert.equal(hand('KS 2H 6D 8C', 'JS'), 0);
});
test('points while playing', () => {
  assert.equal(play('7S 8H'), 2);
  assert.equal(play('8S 8H'), 2);
  assert.equal(play('6S 6H 6D'), 6);
  assert.equal(play('6S 6H 6D 6C'), 12);
  assert.equal(play('5S 5H 5D'), 8);
  assert.equal(play('4S 6H 5D'), 5);
  assert.equal(play('2S 4H 3D 5C'), 4);
  assert.equal(play('4S 4H 5D 6C'), 3);
  assert.equal(play('4S 5H 5D 6C'), 0);
  assert.equal(play('KS QH AS 10S'), 2);
  assert.equal(play('KS KH KD AS'), 2);
});

// Any legal move, chosen by a small repeatable generator.
let dice = 1;
const pick = list => list[(dice = dice * 48271 % 2147483647) % list.length];
function anyMove(v) {
  const { seat } = v;
  if (v.phase === 'discard' && !v.discarded[seat]) {
    const first = pick(v.hand), rest = v.hand.filter(c => c !== first);
    return { type: 'discard', seat, cards: v.players === 2 ? [first, pick(rest)] : [first] };
  }
  if (v.phase === 'play' && v.turn === seat) {
    const ok = C.legalCards(v.hand, v.count);
    return ok.length ? { type: 'play', seat, card: pick(ok) } : { type: 'go', seat };
  }
  return null;
}

// Build a play position by hand.
function position(left, dealer = 1, scores) {
  const n = left.length;
  let s = C.apply(C.newGame({ players: n, seed: 1 }), { type: 'next' });
  s.phase = 'play'; s.dealer = dealer; s.turn = (dealer + 1) % n; s.starter = cards('KC')[0];
  s.left = left.map(cards); s.hands = left.map(cards);
  if (scores) s.scores = scores;
  return s;
}
const run = (s, steps) => steps.reduce((st, [seat, c]) =>
  C.apply(st, c === 'go' ? { type: 'go', seat } : { type: 'play', seat, card: cards(c)[0] }), s);

test('go gives one point and the next player leads', () => {
  let s = position([['KS', '9S'].join(' '), 'KH QD']);
  s = run(s, [[0, 'KS'], [1, 'KH'], [0, '9S']]);
  assert.deepEqual(s.scores, [0, 2]);
  assert.throws(() => run(s, [[1, 'QD']]), /past 31/);
  s = run(s, [[1, 'go']]);
  assert.deepEqual(s.scores, [1, 2]);
  assert.equal(s.turn, 1);
  assert.equal(C.viewFor(s, 0).count, 0);
  s = run(s, [[1, 'QD']]);
  assert.deepEqual(s.scores, [1, 3]);
  assert.equal(s.phase, 'playdone');
});
test('after a go the other player keeps playing while able', () => {
  let s = position(['KS 5S AS', 'KH QD 9C']);
  s = run(s, [[0, 'KS'], [1, 'KH'], [0, '5S'], [1, 'go'], [0, 'AS']]);
  assert.deepEqual(s.scores, [1, 2]);
  assert.equal(s.turn, 1);
});
test('31 gives two points and no extra point', () => {
  let s = position(['KS AS', 'KH QD']);
  s = run(s, [[0, 'KS'], [1, 'KH'], [0, 'AS'], [1, 'QD']]);
  assert.deepEqual(s.scores, [0, 4]);
  assert.equal(s.phase, 'playdone');
});
test('three players: everyone gets a chance after a go', () => {
  let s = position(['KS KD', '10H QD', '9C 2D'], 2);
  s = run(s, [[0, 'KS'], [1, '10H'], [2, '9C'], [0, 'go'], [1, 'go']]);
  assert.equal(s.turn, 2);
  s = run(s, [[2, '2D']]);
  assert.deepEqual(s.scores, [0, 0, 2]);
  assert.equal(s.turn, 0);
});
test('four players score as partners', () => {
  const s = run(position(['7S', '9H', 'QD', '2C'], 3), [[0, '7S'], [1, '9H']]);
  assert.equal(s.scores.length, 2);
  const t = run(position(['7S', '8H', 'QD', '2C'], 3), [[0, '7S'], [1, '8H']]);
  assert.deepEqual(t.scores, [0, 2]);
});
test('the game stops the moment someone reaches 121', () => {
  const s = run(position(['7S 2S', '8H 3S'], 1, [120, 119]), [[0, '7S'], [1, '8H']]);
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 1);
  assert.deepEqual(s.scores, [120, 121]);
});
test('hands are counted from the dealer\'s left, then the crib', () => {
  for (const n of [2, 3, 4]) {
    let s = C.newGame({ players: n, seed: 7 }), order = [];
    while (s.round < 2) {
      if (s.phase === 'show') order.push(s.show.crib ? 'crib' : s.show.seat);
      const a = s.phase === 'discard' || s.phase === 'play'
        ? [...Array(n).keys()].map(i => anyMove(C.viewFor(s, i))).find(Boolean) : { type: 'next' };
      const dealer = s.dealer;
      s = C.apply(s, a);
      if (s.round === 2) {
        assert.deepEqual(order, [...Array.from({ length: n }, (_, i) => (dealer + 1 + i) % n), 'crib']);
        assert.equal(s.dealer, (dealer + 1) % n);
      }
    }
  }
});

function playGame(n, seed) {
  let s = C.newGame({ players: n, seed }), steps = 0;
  while (s.phase !== 'over') {
    assert.ok(++steps < 5000);
    let a = { type: 'next' };
    if (s.phase === 'discard' || s.phase === 'play') {
      const seat = s.phase === 'play' ? s.turn : s.discarded.indexOf(false);
      a = anyMove(C.viewFor(s, seat));
    }
    s = C.apply(s, a);
    if (s.round) {
      if (s.phase !== 'discard') {
        const seen = [...s.hands.flat(), ...s.crib, s.starter];
        assert.equal(s.crib.length, 4);
        assert.ok(s.hands.every(h => h.length === 4));
        assert.equal(new Set(seen).size, 4 * n + 5);
        assert.ok(C.viewFor(s, 0).count <= 31);
      }
    }
  }
  assert.equal(s.scores[s.winner], 121);
  assert.equal(s.scores.filter(x => x === 121).length, 1);
  return s;
}
test('whole games finish properly with 2, 3 and 4 players', () => {
  for (const n of [2, 3, 4]) for (let seed = 1; seed <= 200; seed++) playGame(n, seed);
});
test('a player\'s view holds no hidden cards', () => {
  const s = C.apply(C.newGame({ players: 3, seed: 3 }), { type: 'next' });
  const v = C.viewFor(s, 0);
  for (const key of ['deck', 'crib', 'hands', 'left', 'rng']) assert.ok(!(key in v), key);
  assert.deepEqual(v.cardsLeft, [5, 5, 5]);
});
