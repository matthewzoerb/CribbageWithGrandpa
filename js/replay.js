/* Turns the list of moves at a table into a game.
 *
 * Every player's browser works through the same list from the same seed, so
 * all of them arrive at the same game without a server. Changing the rules in
 * engine.js can therefore change games that are already under way.
 *
 * Some moments wait for the person at this screen, not for the other players:
 * the cut for deal, each hand as it is counted, and the end of a game. The
 * replay stops there until proceed() is called, so nobody is hurried along.
 */
const Replay = (() => {
  'use strict';
  const C = typeof Cribbage !== 'undefined' ? Cribbage : require('./engine.js');

  const start = info => ({ info, state: C.newGame({ players: info.players, seed: info.seed }), at: 0 });
  const pauses = phase => phase === 'cut' || phase === 'playdone' || phase === 'show';

  function playAgain(game, move) {
    game.state = C.newGame({ players: game.info.players, seed: move.seed });
  }

  /** Work through new moves. With catchUp, skip the pauses that others have already passed. */
  function advance(game, moves, catchUp = false) {
    while (game.at < moves.length) {
      const move = moves[game.at];
      if (pauses(game.state.phase)) {
        if (!catchUp) return;
        game.state = C.apply(game.state, { type: 'next' });
        continue;
      }
      if (game.state.phase === 'over') {
        if (move.type === 'again') {
          if (!catchUp) return;
          playAgain(game, move);
        }
      } else {
        // Everyone skips a move that breaks the rules, so the games still agree.
        try { if (move.type !== 'next') game.state = C.apply(game.state, move); } catch {}
      }
      game.at++;
    }
  }

  /** The person pressed the button at a pause. Returns false if a new game must be asked for first. */
  function proceed(game, moves) {
    if (pauses(game.state.phase)) game.state = C.apply(game.state, { type: 'next' });
    else if (game.state.phase === 'over') {
      while (moves[game.at] && moves[game.at].type !== 'again') game.at++;
      if (!moves[game.at]) return false;
      playAgain(game, moves[game.at++]);
    }
    advance(game, moves);
    return true;
  }

  return { start, advance, proceed };
})();
if (typeof module !== 'undefined') module.exports = Replay;
