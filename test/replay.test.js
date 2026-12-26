const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/engine.js');
const R = require('../js/replay.js');

function nextMove(s) {
  if (s.phase === 'discard') {
    const seat = s.discarded.indexOf(false);
    return { type: 'discard', seat, cards: s.hands[seat].slice(0, C.discardCount(s.players)) };
  }
  const v = C.viewFor(s, s.turn), [card] = C.legalCards(v.hand, v.count);
  return card === undefined ? { type: 'go', seat: s.turn } : { type: 'play', seat: s.turn, card };
}
const PAUSES = ['cut', 'playdone', 'show'];
/** Press Continue until there is a card to choose, or the game is over. */
const keepUp = (g, moves) => { while (PAUSES.includes(g.state.phase)) R.proceed(g, moves); };

test('a player who arrives late, or reads slowly, reaches the same game', () => {
  for (const players of [2, 3, 4]) {
    const info = { players, seed: 11 }, moves = [];
    const quick = R.start(info), slow = R.start(info);
    let again = 0;
    for (let i = 0; ; i++) {
      keepUp(quick, moves);
      if (quick.state.phase === 'over') {
        if (again++) break;
        assert.equal(R.proceed(quick, moves), false);
        moves.push({ type: 'again', seat: 0, seed: 99 });
        assert.equal(R.proceed(quick, moves), true);
        continue;
      }
      moves.push(nextMove(quick.state));
      if (i % 9 === 0) moves.push({ type: 'play', seat: 0, card: 999 }); // broken, must be skipped
      R.advance(quick, moves);
      R.advance(slow, moves);
      if (quick.state.phase === 'play') {
        const late = R.start(info);
        R.advance(late, moves, true);
        assert.deepEqual(late.state, quick.state);
      }
    }
    for (let i = 0; slow.at < moves.length; i++) { assert.ok(i < 5000); R.proceed(slow, moves); }
    keepUp(slow, moves);
    assert.deepEqual(slow.state, quick.state);
  }
});

test('new moves do not skip a hand that is being counted', () => {
  const info = { players: 2, seed: 4 }, moves = [];
  const quick = R.start(info), slow = R.start(info);
  R.proceed(slow, moves);
  while (quick.state.round < 2) {
    keepUp(quick, moves);
    moves.push(nextMove(quick.state));
    R.advance(quick, moves);
    R.advance(slow, moves);
  }
  assert.equal(slow.state.phase, 'playdone');
  R.proceed(slow, moves);
  assert.equal(slow.state.phase, 'show');
});
