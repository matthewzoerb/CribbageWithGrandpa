/* The drawn players. A look is a few small numbers and yes/no values, so it
 * is easy to save and to send to the other players. */
const Avatar = (() => {
  'use strict';

  const COLORS = {
    skin: [['Light', '#f6d3b5'], ['Fair', '#e8b48a'], ['Tan', '#c98d5e'], ['Brown', '#96603a'], ['Dark', '#5f3a24']],
    hairColor: [['Gray', '#c9ccd1'], ['Black', '#26211f'], ['Brown', '#6d4527'], ['Blond', '#e2b955'], ['Red', '#b4502a']],
    shirt: [['Teal', '#2f9c95'], ['Orange', '#e07b39'], ['Purple', '#8a63c9'], ['Pink', '#d6628f'], ['Cream', '#e9dcc0']],
  };
  const HAIR = ['Short', 'Long', 'Curly', 'Bun', 'None'];
  const EXTRAS = { glasses: 'Glasses', moustache: 'Moustache', beard: 'Beard', cap: 'Cap' };
  const DEFAULT = { skin: 1, hair: 0, hairColor: 2, shirt: 0, glasses: false, moustache: false, beard: false, cap: false };

  /** Fill in anything missing or unknown, so a bad saved look still draws. */
  function clean(look) {
    const out = { ...DEFAULT };
    for (const key of ['skin', 'hairColor', 'shirt']) if (COLORS[key][look?.[key]]) out[key] = Number(look[key]);
    if (HAIR[look?.hair]) out.hair = Number(look.hair);
    for (const key in EXTRAS) out[key] = look?.[key] === true;
    return out;
  }

  const HAIR_BACK = [
    '',
    '<path d="M31 42C29 12 91 12 89 42L92 76H28Z"/>',
    '<g><circle cx="35" cy="42" r="11"/><circle cx="85" cy="42" r="11"/><circle cx="36" cy="28" r="12"/><circle cx="84" cy="28" r="12"/></g>',
    '<circle cx="60" cy="9" r="10"/>',
    '',
  ];
  const TOP = '<path d="M35 40C31 8 89 8 85 40 81 29 73 25 60 25S39 29 35 40Z"/>';
  const HAIR_FRONT = [
    TOP, TOP,
    '<g><circle cx="46" cy="20" r="12"/><circle cx="60" cy="16" r="12"/><circle cx="74" cy="20" r="12"/></g>',
    TOP, '',
  ];

  /** `cards` is how many cards to draw in the player's hands. */
  function draw(look, cards = 0) {
    const a = clean(look);
    const skin = COLORS.skin[a.skin][1], hair = COLORS.hairColor[a.hairColor][1], shirt = COLORS.shirt[a.shirt][1];
    let fan = '';
    for (let i = 0; i < cards; i++) {
      const turn = (i - (cards - 1) / 2) * 15;
      fan += `<g transform="rotate(${turn} 60 128)"><rect x="47" y="70" width="26" height="37" rx="3" fill="#fffdf7" stroke="#16130f" stroke-width="1"/>
        <rect x="50" y="73" width="20" height="31" rx="1.5" fill="#1553b5"/><path d="M50 88.5 60 73 70 88.5 60 104Z" fill="#7fa6e6"/></g>`;
    }
    return `<svg class="avatar" viewBox="0 0 120 122" aria-hidden="true">
      <g fill="${hair}">${HAIR_BACK[a.hair]}</g>
      <path d="M8 122C8 88 32 76 60 76s52 12 52 46Z" fill="${shirt}"/>
      <path d="M50 60h20v14c0 12-20 12-20 0Z" fill="${skin}"/><path d="M50 66c6 6 14 6 20 0v5c-6 6-14 6-20 0Z" fill="#0002"/>
      <circle cx="35" cy="44" r="5" fill="${skin}"/><circle cx="85" cy="44" r="5" fill="${skin}"/>
      <path d="M35 38C35 12 85 12 85 38 85 58 74 69 60 69S35 58 35 38Z" fill="${skin}"/>
      ${a.beard ? `<path d="M35 44C36 62 46 74 60 74S84 62 85 44C80 52 74 53 60 53S40 52 35 44Z" fill="${hair}"/>` : ''}
      <path d="M52 58c5 4 11 4 16 0" fill="none" stroke="${a.beard ? '#fff' : '#7a2e24'}" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="50" cy="41" r="3" fill="#16130f"/><circle cx="70" cy="41" r="3" fill="#16130f"/>
      ${a.moustache ? `<path d="M60 51c-5-3-12-1-14 5 6 1 11 0 14-2 3 2 8 3 14 2-2-6-9-8-14-5Z" fill="${hair}" stroke="#0003"/>` : ''}
      <g fill="${hair}">${HAIR_FRONT[a.hair]}</g>
      ${a.cap ? '<path d="M34 31C33 6 87 6 86 31Z" fill="#b3201f"/><path d="M33 30h55c10 0 14 3 14 6H33Z" fill="#7f1413"/>' : ''}
      ${a.glasses ? '<g fill="#ffffff40" stroke="#16130f" stroke-width="2.5"><circle cx="50" cy="41" r="8.5"/><circle cx="70" cy="41" r="8.5"/><path d="M58.5 40h3M41.5 40 35 38M78.5 40 85 38"/></g>' : ''}
      ${fan}
      ${cards ? `<g fill="${skin}" stroke="#0004"><ellipse cx="45" cy="112" rx="10" ry="8"/><ellipse cx="75" cy="112" rx="10" ry="8"/></g>` : ''}
    </svg>`;
  }

  return { COLORS, HAIR, EXTRAS, DEFAULT, clean, draw };
})();
