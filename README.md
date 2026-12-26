# Cribbage

Large-text cribbage for two to four people in a web browser, with chat.
Four players sit as partners.

**This is an early skeleton.** The screens are laid out and the rules are written and tested,
but players are not connected to each other yet. The table shows one sample hand.

## Files

- `index.html`: the three screens (start, waiting for players, table)
- `css/style.css`: how it looks
- `js/engine.js`: the rules and scoring
- `js/avatar.js`: draws the players and the choices for changing your picture
- `js/online.js`: a placeholder for the connection between players
- `js/app.js`: draws the screens and handles clicks
- `test/`: tests for the rules; run `npm test` (needs Node.js, nothing to install)

## Try it

Open `index.html` in a browser. There is no build step.

The typeface is Atkinson Hyperlegible, made for readers with low vision. Its license is in `fonts/`.
