/**
 * monsters.js — draws a monster as an SVG string from a seed.
 * The same seed always gives the same monster. tier 1–3 is its evolution:
 * 2 grows horns and brows, 3 grows wings. A boss wears a crown.
 * Browser: window.Monsters. Node: module.exports. No `??` / `?.`.
 */
(function () {
  'use strict';
  const E = (typeof window !== 'undefined' && window.WM) ? window.WM : require('./engine.js');

  const NAMES = ['גרגרן', 'בלבולון', 'זללן', 'קשקשן', 'פטפטון', 'נמנמן', 'גמגמון', 'שכחן', 'חטפן', 'לעסן', 'מלמלן', 'בולען',
    'נשנשן', 'רטנן', 'צחקקן', 'שרבטן', 'מצמצן', 'נחרן', 'פהקן', 'קפצן', 'גלגלון', 'זמזמן', 'לחשן', 'כרסמן', 'שורקן', 'טרטרן',
    'צפצפן', 'דגדגן', 'בעבעון', 'נהמן', 'חרחרן', 'פרפרון', 'גרבצן', 'מקשקש', 'רעשן', 'זחלן', 'טפטפן', 'שקשקן', 'גהקן', 'ליקקן',
    'קרקרן', 'מהמהמן', 'נקשן', 'בזבזן', 'צבטן', 'חרטטן', 'גררן', 'פזלן'];
  const BOSSES = ['המלך בולבול', 'המלכה שכחנית', 'הקיסר גרגר', 'הדוכסית פטפוטה', 'הקוסם ערפל', 'המורה בלגן', 'הפרופסור שכחון'];

  let uid = 0;
  const f = n => Math.round(n * 10) / 10;

  function svg(seed, opts) {
    const o = opts || {};
    const tier = o.tier || 1;
    const r = E.rng(E.hash('m:' + seed));
    const hue = Math.floor(r() * 360);
    const sil = !!o.silhouette;
    const INK = sil ? '#b9b1a0' : '#17141f';
    const body = sil ? '#e4dccb' : 'hsl(' + hue + ',72%,58%)';
    const dark = sil ? '#d6cdb9' : 'hsl(' + hue + ',68%,40%)';
    const light = 'hsl(' + hue + ',90%,80%)';
    const belly = 'hsl(' + ((hue + 40) % 360) + ',90%,88%)';
    const shape = Math.floor(r() * 5);
    const eyeY = [102, 92, 114, 108, 100][shape];
    const topY = [56, 46, 76, 42, 60][shape];
    const topW = [34, 28, 44, 20, 38][shape];
    const sideX = [62, 46, 78, 62, 56][shape];
    const id = 'mc' + (++uid);
    const shapes = [
      '<ellipse cx="100" cy="116" rx="62" ry="60"/>',
      '<rect x="54" y="46" width="92" height="132" rx="46"/>',
      '<ellipse cx="100" cy="126" rx="78" ry="50"/>',
      '<path d="M100 42 C142 42 148 100 164 138 C178 184 22 184 36 138 C52 100 58 42 100 42Z"/>',
      '<rect x="44" y="60" width="112" height="114" rx="30"/>',
    ];
    const out = [];
    const nEyes = [1, 2, 2, 2, 3][Math.floor(r() * 5)];
    const mouth = Math.floor(r() * 4);
    const top = Math.floor(r() * 3);
    const spots = [0, 1, 2].map(() => ({ x: 62 + r() * 76, y: eyeY + 22 + r() * 44, s: 5 + r() * 9 }));
    const eyeR = 12 + r() * 5;

    // wings (tier 3) go behind the body
    if (tier >= 3 && !o.boss) {
      out.push('<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" fill="' + dark + '"><path d="M' + (100 - sideX + 8) + ' 110 C10 70 4 120 14 150 C26 132 40 138 ' + (100 - sideX + 10) + ' 146Z"/>' +
        '<path d="M' + (100 + sideX - 8) + ' 110 C190 70 196 120 186 150 C174 132 160 138 ' + (100 + sideX - 10) + ' 146Z"/></g>');
    }
    if (o.boss) {
      out.push('<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" fill="' + dark + '"><path d="M' + (100 - sideX + 8) + ' 100 C0 50 -4 130 10 160 C24 136 42 144 ' + (100 - sideX + 10) + ' 150Z"/>' +
        '<path d="M' + (100 + sideX - 8) + ' 100 C200 50 204 130 190 160 C176 136 158 144 ' + (100 + sideX - 10) + ' 150Z"/></g>');
    }
    // arms and feet
    out.push('<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" fill="' + dark + '"><ellipse cx="' + (100 - sideX) + '" cy="134" rx="10" ry="22" transform="rotate(28 ' + (100 - sideX) + ' 134)"/>' +
      '<ellipse cx="' + (100 + sideX) + '" cy="134" rx="10" ry="22" transform="rotate(-28 ' + (100 + sideX) + ' 134)"/>' +
      '<ellipse cx="76" cy="180" rx="17" ry="9"/><ellipse cx="124" cy="180" rx="17" ry="9"/></g>');
    // top: antennae / ears / tuft, or horns from tier 2
    if (tier >= 2 || o.boss) {
      const hc = sil ? dark : '#fff3d6';
      out.push('<g fill="' + hc + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"><path d="M' + (100 - topW) + ' ' + (topY + 16) + ' Q' + (100 - topW - 22) + ' ' + (topY - 6) + ' ' + (100 - topW - 6) + ' ' + (topY - 30) + ' Q' + (100 - topW + 6) + ' ' + (topY - 6) + ' ' + (100 - topW + 16) + ' ' + (topY + 8) + 'Z"/>' +
        '<path d="M' + (100 + topW) + ' ' + (topY + 16) + ' Q' + (100 + topW + 22) + ' ' + (topY - 6) + ' ' + (100 + topW + 6) + ' ' + (topY - 30) + ' Q' + (100 + topW - 6) + ' ' + (topY - 6) + ' ' + (100 + topW - 16) + ' ' + (topY + 8) + 'Z"/></g>');
    } else if (top === 0) {
      out.push('<g stroke="' + INK + '" stroke-width="4" fill="none" stroke-linecap="round"><path d="M88 ' + (topY + 8) + ' Q80 ' + (topY - 14) + ' 72 ' + (topY - 22) + '"/><path d="M112 ' + (topY + 8) + ' Q120 ' + (topY - 14) + ' 128 ' + (topY - 22) + '"/></g>' +
        '<circle cx="72" cy="' + (topY - 24) + '" r="7" stroke="' + INK + '" stroke-width="3.5" fill="' + (sil ? dark : light) + '"/><circle cx="128" cy="' + (topY - 24) + '" r="7" stroke="' + INK + '" stroke-width="3.5" fill="' + (sil ? dark : light) + '"/>');
    } else if (top === 1) {
      out.push('<g stroke="' + INK + '" stroke-width="4" fill="' + body + '"><circle cx="' + (100 - topW) + '" cy="' + (topY + 6) + '" r="15"/><circle cx="' + (100 + topW) + '" cy="' + (topY + 6) + '" r="15"/></g>');
    } else {
      out.push('<g stroke="' + INK + '" stroke-width="4" stroke-linejoin="round" fill="' + dark + '"><path d="M86 ' + (topY + 8) + ' L80 ' + (topY - 16) + ' L96 ' + (topY + 2) + ' L100 ' + (topY - 24) + ' L104 ' + (topY + 2) + ' L120 ' + (topY - 16) + ' L114 ' + (topY + 8) + 'Z"/></g>');
    }
    // body
    out.push('<clipPath id="' + id + '">' + shapes[shape] + '</clipPath>');
    out.push('<g fill="' + body + '" stroke="' + INK + '" stroke-width="4.5" stroke-linejoin="round">' + shapes[shape] + '</g>');
    if (!sil) {
      out.push('<g clip-path="url(#' + id + ')">' +
        '<ellipse cx="100" cy="' + (eyeY + 52) + '" rx="34" ry="26" fill="' + belly + '" opacity=".75"/>' +
        spots.map(s => '<circle cx="' + f(s.x) + '" cy="' + f(s.y) + '" r="' + f(s.s) + '" fill="' + light + '" opacity=".45"/>').join('') +
        '</g>');
      // eyes
      const xs = nEyes === 1 ? [100] : nEyes === 2 ? [78, 122] : [68, 100, 132];
      const mood = o.mood || 'idle';
      xs.forEach((x, i) => {
        const rr = nEyes === 1 ? eyeR + 8 : nEyes === 3 ? eyeR - 3 : eyeR;
        const y = eyeY - (nEyes === 3 && i === 1 ? 10 : 0);
        if (mood === 'hurt') {
          const d = i < xs.length / 2 ? 1 : -1;
          out.push('<path d="M' + (x - 9 * d) + ' ' + (y - 8) + ' L' + (x + 7 * d) + ' ' + y + ' L' + (x - 9 * d) + ' ' + (y + 8) + '" stroke="#17141f" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
        } else if (mood === 'happy') {
          out.push('<path d="M' + (x - rr * 0.8) + ' ' + (y + 3) + ' Q' + x + ' ' + (y - rr) + ' ' + (x + rr * 0.8) + ' ' + (y + 3) + '" stroke="#17141f" stroke-width="5" fill="none" stroke-linecap="round"/>');
        } else {
          out.push('<circle cx="' + x + '" cy="' + y + '" r="' + f(rr) + '" fill="#fff" stroke="#17141f" stroke-width="3.5"/><circle cx="' + x + '" cy="' + f(y + 2) + '" r="' + f(rr * 0.5) + '" fill="#17141f"/><circle cx="' + f(x + rr * 0.2) + '" cy="' + f(y - rr * 0.15) + '" r="' + f(rr * 0.18) + '" fill="#fff"/>');
          if (tier >= 2 || o.boss) {
            const d = x < 100 ? 1 : (x > 100 ? -1 : 0);
            out.push('<path d="M' + (x - rr) + ' ' + f(y - rr - 4 - 5 * d) + ' L' + (x + rr) + ' ' + f(y - rr - 4 + 5 * d) + '" stroke="#17141f" stroke-width="5" stroke-linecap="round"/>');
          }
        }
      });
      // mouth
      const my = eyeY + 30;
      if (mood === 'hurt') {
        out.push('<ellipse cx="100" cy="' + (my + 4) + '" rx="10" ry="12" fill="#3a1030"/>');
      } else if (mouth === 0) {
        out.push('<path d="M80 ' + my + ' Q100 ' + (my + 20) + ' 120 ' + my + '" stroke="#17141f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M92 ' + (my + 7) + ' l5 9 l5 -8Z" fill="#fff"/>');
      } else if (mouth === 1) {
        out.push('<path d="M74 ' + my + ' Q100 ' + (my + 30) + ' 126 ' + my + 'Z" fill="#3a1030"/><path d="M80 ' + my + ' l6 9 l6 -9 l6 9 l6 -9 l6 9 l6 -9 l4 6" fill="#fff"/><ellipse cx="100" cy="' + (my + 13) + '" rx="9" ry="5" fill="#ff7a9a"/>');
      } else if (mouth === 2) {
        out.push('<ellipse cx="100" cy="' + (my + 5) + '" rx="9" ry="7" fill="#3a1030"/>');
      } else {
        out.push('<path d="M76 ' + (my + 2) + ' Q100 ' + (my + 14) + ' 124 ' + (my + 2) + '" stroke="#17141f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M84 ' + (my + 6) + ' l4 10 l5 -8Z M116 ' + (my + 6) + ' l-4 10 l-5 -8Z" fill="#fff"/>');
      }
      if (o.boss) {
        out.push('<path d="M70 ' + (topY + 6) + ' L64 ' + (topY - 28) + ' L84 ' + (topY - 10) + ' L100 ' + (topY - 36) + ' L116 ' + (topY - 10) + ' L136 ' + (topY - 28) + ' L130 ' + (topY + 6) + 'Z" fill="#ffd84d" stroke="#17141f" stroke-width="4" stroke-linejoin="round"/>' +
          '<circle cx="100" cy="' + (topY - 8) + '" r="5" fill="#ff6b5e" stroke="#17141f" stroke-width="2.5"/>');
      }
      if (tier >= 3) out.push('<g fill="#ffd84d" stroke="#17141f" stroke-width="2.5" stroke-linejoin="round"><path d="M30 60 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4Z"/><path d="M172 36 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3Z"/></g>');
    } else {
      out.push('<text x="100" y="138" text-anchor="middle" font-size="64" font-weight="700" fill="#b9b1a0">?</text>');
    }
    return '<svg class="monster-svg" viewBox="-6 0 212 196" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + out.join('') + '</svg>';
  }

  const api = { svg, NAMES, BOSSES };
  if (typeof window !== 'undefined') window.Monsters = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
