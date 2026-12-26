/* The connection between players, through Firebase Realtime Database.
 *
 * tables/<id>/info    number of players and the seed for the shuffle
 *            /seats   who sits where: s0 to s3
 *            /here    which seats are connected now
 *            /moves   every move in order: m000000, m000001, ...
 *            /chat    messages
 *
 * Knowing a table's link is what lets someone in, so the id is long and random.
 */
const Online = (() => {
  'use strict';
  let db, uid, table, tableId, game, moves = [], sending = false, connected = false, hereAs = null;

  const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0];
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 32).toString(32)).join('');
  const ref = path => db.ref(`tables/${tableId}/${path}`);
  const seatAt = i => table?.seats?.[`s${i}`];
  const mySeat = () => {
    for (let i = 0; i < (table?.info.players || 0); i++) if (seatAt(i)?.uid === uid) return i;
    return null;
  };

  const online = {
    onChange: () => {},
    /** 'connecting', 'none' (no such table), 'join', 'waiting' or 'playing' */
    status: 'connecting',
    get connected() { return connected; },
    get sending() { return sending; },
    get players() { return table.info.players; },
    get seats() { return Array.from({ length: table.info.players }, (_, i) => seatAt(i) || null); },
    get names() { return online.seats.map(s => s ? String(s.name) : ''); },
    get looks() { return online.seats.map(s => s?.look); },
    get seat() { return mySeat(); },
    isHere: i => Boolean(table?.here?.[`s${i}`]),
    get chat() { return Object.values(table?.chat || {}).slice(-100); },
    get view() { return Cribbage.viewFor(game.state, mySeat()); },

    /** Sign in without an account. The browser remembers who it is. */
    async connect() {
      const app = firebase.initializeApp(firebaseConfig);
      const { user } = await app.auth().signInAnonymously();
      uid = user.uid;
      db = app.database();
      db.ref('.info/connected').on('value', snap => {
        connected = snap.val() === true;
        hereAs = null;
        sayHere();
        online.onChange();
      });
    },

    /** Open a new table and sit in the first seat. Returns the table's id. */
    async create({ name, look, players }) {
      tableId = newId();
      await ref('info').set({ players, seed: newSeed(), created: firebase.database.ServerValue.TIMESTAMP });
      await ref('seats/s0').set({ uid, name, look });
      return tableId;
    },

    /** Follow a table and call onChange whenever anything there changes. */
    watch(id, onFail, me) {
      tableId = id;
      let checked = false;
      db.ref(`tables/${id}`).on('value', snap => {
        table = snap.val();
        update();
        // If you changed your name or picture since you sat down, bring your seat up to date.
        const seat = mySeat(), now = seat === null ? null : seatAt(seat);
        if (checked || !now) return;
        checked = true;
        const name = me.name || now.name;
        const same = name === now.name && Object.keys(me.look).every(key => now.look?.[key] === me.look[key]);
        if (!same) ref(`seats/s${seat}`).set({ uid, name, look: me.look }).catch(onFail);
      }, onFail);
    },

    /** Sit down. Taking a seat that is in use is for someone who changed computers. */
    async sit(i, { name, look }, inUse = false) {
      const mine = { uid, name, look };
      if (inUse) return ref(`seats/s${i}`).set(mine);
      await ref(`seats/s${i}`).transaction(now => now === null ? mine : undefined, undefined, false);
    },
    /** Add a move to the end of the list. If someone else got there first, try the next place. */
    async send(move) {
      if (sending) return;
      sending = true;
      online.onChange();
      try {
        for (let n = moves.length; ; n = Math.max(n + 1, moves.length)) {
          const place = ref(`moves/m${String(n).padStart(6, '0')}`);
          const { committed } = await place.transaction(
            now => now === null ? { ...move, seat: mySeat() } : undefined, undefined, false);
          if (committed || move.type === 'again') break;
        }
      } finally {
        sending = false;
        online.onChange();
      }
    },
    say(text) { return ref('chat').push({ seat: mySeat(), text }); },

    /** Go past a pause: the next hand to count, the next deal, or a new game. */
    async proceed() {
      if (Replay.proceed(game, moves)) return online.onChange();
      await online.send({ type: 'again', seed: newSeed() });
      Replay.proceed(game, moves);
      online.onChange();
    },
  };

  function sayHere() {
    const seat = mySeat();
    if (!connected || seat === null || hereAs === seat) return;
    hereAs = seat;
    const here = ref(`here/s${seat}`);
    here.onDisconnect().remove();
    here.set(true);
  }

  function update() {
    if (!table?.info) online.status = 'none';
    else {
      moves = [];
      for (const key of Object.keys(table.moves || {}).sort()) {
        if (key !== `m${String(moves.length).padStart(6, '0')}`) break;
        const move = table.moves[key];
        moves.push(move.cards ? { ...move, cards: Object.values(move.cards) } : move);
      }
      const first = !game;
      if (first) game = Replay.start(table.info);
      Replay.advance(game, moves, first);
      sayHere();
      online.status = mySeat() === null ? 'join' : online.seats.every(Boolean) ? 'playing' : 'waiting';
    }
    online.onChange();
  }

  return online;
})();
