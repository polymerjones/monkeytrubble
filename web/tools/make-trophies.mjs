// Draws the puzzle trophies (2026-12-15, Claude's drafts; Paul may replace any of them with his own art: keep the file name, or point
// ACHIEVEMENTS[].art at a .webp). Flat colours, a dark outline and one hard shadow (Paul's share-card rule: no glow, no gradients).
// Run from web/: node tools/make-trophies.mjs  → art/trophies/pz-{1,3,10,25,50,100}.svg
import {writeFileSync, mkdirSync} from 'node:fs';

const INK = '#1d1206';
const METAL = {
  bronze: {base: '#c9773a', light: '#eaa66c', dark: '#8a4a1c'},
  silver: {base: '#c4ccd4', light: '#f4f7fa', dark: '#76818c'},
  gold: {base: '#f2b928', light: '#ffe37c', dark: '#a8730a'},
  jade: {base: '#2fbf6a', light: '#9dffbf', dark: '#0e7136'},
  ruby: {base: '#e0344e', light: '#ff9aa8', dark: '#8c1428'},
};
// A puzzle piece, 40x40 with a knob on top and on the right.
const PIECE = 'M0 10H13a7 7 0 1 1 14 0H40V23a7 7 0 1 1 0 14V40H0Z';

function trophy({cup, trim = cup, plinth = '#5a3a1e', laurel = false, crown = false, stars = 0}) {
  const c = METAL[cup], t = METAL[trim];
  const bowl = 'M30 20H90V48C90 72 77 86 60 86C43 86 30 72 30 48Z';
  const shape = (fill, dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy})" fill="${fill}">
    <path d="${bowl}"/><rect x="25" y="14" width="70" height="10" rx="3"/>
    <path d="M54 85H66L69 99H51Z"/><rect x="44" y="97" width="32" height="7" rx="2"/>
    <path d="M36 104H84L89 124H31Z"/><rect x="27" y="122" width="66" height="10" rx="2"/></g>`;
  const handles = (col, w) => `<path d="M31 30C12 30 11 56 37 62M89 30C108 30 109 56 83 62" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
  const leaf = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.4" transform="rotate(${r} ${x} ${y})" fill="#3fae5a" stroke="${INK}" stroke-width="1.6"/>`;
  const laurels = laurel ? [[33, 78, -50], [28, 68, -70], [26, 57, -88], [87, 78, 50], [92, 68, 70], [94, 57, 88], [39, 86, -30], [81, 86, 30]].map(a => leaf(...a)).join('') : '';
  const crownSvg = crown ? `<g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M36 14L34 -2L47 8L60 -6L73 8L86 -2L84 14Z" fill="${METAL.gold.base}"/>
    <circle cx="60" cy="-6" r="3.5" fill="${METAL.ruby.base}"/><circle cx="34" cy="-2" r="3" fill="#3b7bff"/><circle cx="86" cy="-2" r="3" fill="#3b7bff"/></g>` : '';
  const starSvg = Array.from({length: stars}, (_, i) => { const x = 60 + (i - (stars - 1) / 2) * 14;
    return `<path transform="translate(${x} 114) scale(.42)" d="M0-12L3.5-3.8L12.4-3.8L5.2 1.5L7.9 10.2L0 5L-7.9 10.2L-5.2 1.5L-12.4-3.8L-3.5-3.8Z" fill="${METAL.gold.light}" stroke="${INK}" stroke-width="3"/>` }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${crown ? '0 -14 124 152' : '0 4 124 134'}">
  ${handles('#0008', 9).replace('<path', '<path transform="translate(4 4)"')}${shape('#0008', 4, 4)}
  ${handles(INK, 9)}${handles(t.base, 4.5)}
  <g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round">
    <path d="${bowl}" fill="${c.base}"/>
    <path d="M30 24H44V50C44 64 48 74 54 82C40 78 30 66 30 48Z" fill="${c.light}" stroke="none"/>
    <path d="M78 24H90V48C90 66 81 79 68 84C74 76 78 64 78 50Z" fill="${c.dark}" stroke="none"/>
    <path d="${bowl}" fill="none"/>
    <rect x="25" y="14" width="70" height="10" rx="3" fill="${t.base}"/><rect x="28" y="16" width="20" height="3" rx="1.5" fill="${t.light}" stroke="none"/>
    <path d="M54 85H66L69 99H51Z" fill="${t.dark}"/><rect x="44" y="97" width="32" height="7" rx="2" fill="${t.base}"/>
    <path d="M36 104H84L89 124H31Z" fill="${plinth}"/><rect x="27" y="122" width="66" height="10" rx="2" fill="${t.base}"/>
  </g>
  <path transform="translate(43.5 36) scale(.72)" d="${PIECE}" fill="${c.dark}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
  ${laurels}${crownSvg}${starSvg}
</svg>
`;
}

const TROPHIES = {
  1: {cup: 'bronze'},
  3: {cup: 'silver', stars: 1},
  10: {cup: 'gold', stars: 2},
  25: {cup: 'gold', laurel: true, stars: 3},
  50: {cup: 'jade', trim: 'gold', plinth: '#1f3a28', laurel: true, stars: 3},
  100: {cup: 'gold', trim: 'gold', plinth: '#4a1f7a', laurel: true, crown: true, stars: 3},
};
const out = new URL('../art/trophies/', import.meta.url);
mkdirSync(out, {recursive: true});
for (const [n, spec] of Object.entries(TROPHIES)) writeFileSync(new URL(`pz-${n}.svg`, out), trophy(spec));
console.log('wrote', Object.keys(TROPHIES).map(n => `art/trophies/pz-${n}.svg`).join(' '));
