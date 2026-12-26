# Cribbage

Large-text cribbage for two to four people in a web browser, with chat.
Four players sit as partners.

Everyone plays in their own browser. One person opens a table and sends its link to the others.
There are no accounts. Anyone who has a table's link can join it.

## Files

- `index.html`: the screens (start, waiting for players, table) and the how-to-play text
- `css/style.css`: how it looks
- `js/engine.js`: the rules and scoring
- `js/replay.js`: turns the list of moves at a table into a game
- `js/online.js`: sends moves and chat between players through Firebase
- `js/app.js`: draws the screens and handles clicks
- `js/avatar.js`, `js/skunk.js`: drawings
- `js/config.js`: which Firebase project to use
- `js/vendor/`: Firebase's own code, unchanged except for removed source map links
- `database.rules.json`: who may read and write what. After changing it, paste it into the
  Firebase console under Realtime Database, Rules, and press Publish.
- `test/`: tests for the rules; run `npm test` (needs Node.js, nothing to install)

There is no build step. When you change a file, raise the `?v=` number in `index.html`
so that browsers fetch the new one.

Every browser holds the whole deck, so someone who knows how could look at other hands.
Changing the rules in `js/engine.js` can change games that are already under way.

The typeface is Atkinson Hyperlegible, made for readers with low vision. Its license is in `fonts/`.
