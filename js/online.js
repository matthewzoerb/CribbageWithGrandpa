/* The connection between players.
 *
 * PLACEHOLDER: everything here stays on this one page, with made-up players.
 * The rest of the site only uses open(), send(), say() and onChange, so the
 * real connection can replace this file without changing the screens.
 */
const Online = (() => {
  'use strict';
  const SAMPLE_NAMES = ['Ruth', 'Walter', 'June'];
  let state, names, chat;

  const table = {
    onChange: () => {},

    /** Open a table. The sample deals a hand in which you lead. */
    open({ name, players }) {
      names = [name, ...SAMPLE_NAMES.slice(0, players - 1)];
      chat = [{ seat: 1, text: 'Hello! Ready when you are.' }];
      state = Cribbage.newGame({ players, seed: 5 });
      state.dealer = players - 1;
      state = Cribbage.apply(state, { type: 'next' });
      for (let seat = 1; seat < players; seat++) {
        const cards = state.hands[seat].slice(0, Cribbage.discardCount(players));
        state = Cribbage.apply(state, { type: 'discard', seat, cards });
      }
      state.scores = [47, 62, 38].slice(0, state.scores.length);
      state.back = [41, 54, 36].slice(0, state.scores.length);
      table.onChange();
    },
    get isOpen() { return Boolean(state); },
    get names() { return names; },
    get chat() { return chat; },
    get view() { return Cribbage.viewFor(state, 0); },

    send(action) { state = Cribbage.apply(state, { ...action, seat: 0 }); table.onChange(); },
    say(text) { chat.push({ seat: 0, text }); table.onChange(); },
  };
  return table;
})();
