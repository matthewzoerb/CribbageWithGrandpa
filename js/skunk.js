/* The end of a game lost by more than 30 points: a skunk pops up, spins
 * around, braces itself and lets go. If it was more than 60, two skunks do it, one standing on the other.
 * The joke is all in the picture, with no sound. Timings are in style.css. */
const Skunk = (() => {
  'use strict';
  const leg = x => `<path d="M${x} 118v30q0 6-7 6h-6"/>`;
  const legs = (a, b) => `<g fill="none" stroke="#111" stroke-width="13" stroke-linecap="round">${leg(a)}${leg(b)}</g>`;
  // Faces left. The tail is on the right, which is where the trouble comes from.
  const drawing = `<svg viewBox="0 0 260 170" aria-hidden="true">
    ${legs(82, 150)}
    <g class="tail"><path d="M168 108C214 112 216 70 200 52 184 32 206 4 232 16 262 32 252 128 178 130Z" fill="#111"/>
      <path d="M184 116C226 114 228 74 214 52 206 36 216 24 230 28 246 42 238 112 184 122Z" fill="#fff"/></g>
    <path d="M58 100C62 62 104 58 130 66 168 72 190 92 184 118 178 140 92 140 70 128Z" fill="#111"/>
    <path d="M62 74C84 54 118 56 138 66 168 74 186 92 186 110 164 88 128 78 100 78 84 78 70 82 62 74Z" fill="#fff"/>
    <circle cx="24" cy="54" r="11" fill="#111"/><circle cx="24" cy="54" r="5.5" fill="#f2a7b0"/>
    <circle cx="80" cy="54" r="11" fill="#111"/><circle cx="80" cy="54" r="5.5" fill="#f2a7b0"/>
    <ellipse cx="52" cy="88" rx="45" ry="41" fill="#111"/>
    <path d="M44 48q8-4 16 0 2 14-3 24h-10q-5-10-3-24Z" fill="#fff"/>
    <ellipse cx="52" cy="105" rx="33" ry="22" fill="#fff"/>
    <circle cx="17" cy="98" r="7" fill="#f2a7b0"/><circle cx="87" cy="98" r="7" fill="#f2a7b0"/>
    <g class="calm"><circle cx="34" cy="78" r="13" fill="#fff"/><circle cx="70" cy="78" r="13" fill="#fff"/>
      <circle cx="37" cy="79" r="7.5" fill="#111"/><circle cx="67" cy="79" r="7.5" fill="#111"/>
      <circle cx="39.5" cy="76" r="2.6" fill="#fff"/><circle cx="69.5" cy="76" r="2.6" fill="#fff"/></g>
    <g class="strain" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M25 71l14 7-14 7M79 71l-14 7 14 7"/><g stroke="none" fill="#e8506a"><circle cx="17" cy="98" r="9"/><circle cx="87" cy="98" r="9"/></g></g>
    <path d="M30 102Q52 110 74 102 72 126 52 126 32 126 30 102Z" fill="#8f2a35"/>
    <path d="M39 118Q52 108 65 118 60 126 52 126 44 126 39 118Z" fill="#f28a96"/>
    <path d="M47 105.5h10v8q0 2-2 2h-6q-2 0-2-2Z" fill="#fff"/>
    <ellipse cx="52" cy="93" rx="8" ry="5.5" fill="#f27f93"/>
    ${legs(100, 170)}
  </svg>`;

  // Puffs of cloud: where each one drifts (in % of the screen) and how big it grows.
  const PUFFS = [[10, -5, 30], [22, 12, 34], [20, -22, 32], [38, 2, 40], [34, 28, 38], [36, -34, 38], [2, 30, 40],
    [0, -34, 42], [-20, 14, 44], [-18, -20, 44], [-40, 32, 46], [-42, -8, 48], [-38, -38, 46], [-60, 14, 50], [-62, -28, 50], [48, 36, 44], [50, -20, 44]];
  const GREENS = ['#b7d84b', '#9cc63a', '#cbe46c'];

  let timer;
  /** `text` is the headline and `count` is how many skunks. A click sends them away. */
  function show(text, count) {
    hide();
    const box = document.createElement('div');
    box.id = 'skunk';
    box.className = count > 1 ? 'two' : 'one';
    box.innerHTML = `
      <div class="cloud">${PUFFS.map(([x, y, size], i) =>
        `<i style="--x:${x}vw;--y:${y}vh;--size:${size}vmax;--wait:${(i * 0.06).toFixed(2)}s;background:${GREENS[i % 3]}"></i>`).join('')}</div>
      <div class="stage">${`<div class="turner"><div class="body">${drawing}</div></div>`.repeat(count)}</div>
      <b class="noise" aria-hidden="true">PFFFFFFT!</b>
      <p></p>`;
    box.querySelector('p').textContent = text;
    box.addEventListener('click', hide);
    document.body.append(box);
    timer = setTimeout(hide, 9500);
  }
  function hide() {
    clearTimeout(timer);
    document.getElementById('skunk')?.remove();
  }
  return { show, hide };
})();
