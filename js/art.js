// サイト専用の絵（ゲームの絵・アバター・小さなアイコン）。絵文字は使わない
const INK = '#22344F';
const S = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const wrap = (svg, cls) => {
  const el = document.createElement('span');
  el.className = cls;
  el.innerHTML = svg;
  return el;
};

// ---------- アバター ----------
const AV = [
  ['#D9A93A', 'S'], ['#C4553B', 'H'], ['#8FA88A', 'C'], ['#7D5A86', 'D'],
  ['#D98E5F', 'H'], ['#7FA7C4', 'S'], ['#B5C48A', 'D'], ['#E3A6A1', 'C'],
  ['#FFFFFF', 'S'], ['#5E7FA8', 'H'], ['#B9853A', 'C'], ['#A9C7BE', 'D'],
];
export const AVATAR_IDS = AV.map((_, i) => 'a' + i);
const SUIT_PATH = {
  S: 'M0,-8 C4,-3 8,0 8,3.5 C8,7 3.5,7.5 1.2,5.2 L2.5,9 L-2.5,9 L-1.2,5.2 C-3.5,7.5 -8,7 -8,3.5 C-8,0 -4,-3 0,-8Z',
  H: 'M0,8 C-4,4 -8,1 -8,-3 C-8,-6 -4,-8 0,-4 C4,-8 8,-6 8,-3 C8,1 4,4 0,8Z',
  D: 'M0,-8 L6,0 L0,8 L-6,0Z',
};
// クラブは丸3つと軸で描く
const suitShape = (k, fill) => (k === 'C'
  ? `<circle cx="0" cy="-4" r="3.8" fill="${fill}"/><circle cx="-4.2" cy="2" r="3.8" fill="${fill}"/><circle cx="4.2" cy="2" r="3.8" fill="${fill}"/><path d="M0,0 L2.2,9 L-2.2,9Z" fill="${fill}"/>`
  : `<path d="${SUIT_PATH[k]}" fill="${fill}"/>`);
function avatarIndex(id) {
  if (typeof id === 'string' && /^a\d+$/.test(id)) return +id.slice(1) % AV.length;
  let h = 0;
  for (const ch of String(id || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % AV.length;
}
export function avatar(id, size = 32) {
  if (id === 'cpu') {
    return wrap(`<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
      <line x1="24" y1="4" x2="24" y2="11" ${S}/><circle cx="24" cy="4" r="3" fill="#C4553B" ${S}/>
      <rect x="7" y="11" width="34" height="30" rx="9" fill="#C9D3DE" ${S}/>
      <rect x="12" y="18" width="24" height="12" rx="6" fill="${INK}"/>
      <circle cx="19" cy="24" r="2.6" fill="#D9A93A"/><circle cx="29" cy="24" r="2.6" fill="#D9A93A"/>
      <line x1="19" y1="35" x2="29" y2="35" ${S}/></svg>`, 'av');
  }
  const [bg, suit] = AV[avatarIndex(id)];
  const red = suit === 'H' || suit === 'D';
  return wrap(`<svg viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
    <rect x="4" y="5" width="40" height="38" rx="15" fill="${bg}" ${S}/>
    <circle cx="17.5" cy="22" r="3.2" fill="${INK}"/><circle cx="30.5" cy="22" r="3.2" fill="${INK}"/>
    <circle cx="18.6" cy="20.9" r="1" fill="#fff"/><circle cx="31.6" cy="20.9" r="1" fill="#fff"/>
    <path d="M19 30 Q24 34.5 29 30" fill="none" ${S}/>
    <g transform="translate(37 11) scale(.62)">${suitShape(suit, red ? '#B8322A' : INK)}</g>
  </svg>`, 'av');
}

// ---------- ゲームの絵 ----------
const card = (x, y, w, h, r, fill = '#fff', rot = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${S} transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"/>`;
const suit = (k, x, y, s = 1, fill) => `<g transform="translate(${x} ${y}) scale(${s})">${suitShape(k, fill || (k === 'H' || k === 'D' ? '#B8322A' : INK))}</g>`;
const ART = {
  memory: `${card(8, 14, 26, 36, 5, '#5E7FA8', -10)}
    <path d="M14 24 l14 0 M14 31 l14 0 M14 38 l14 0" stroke="#9DB4CF" stroke-width="2" transform="rotate(-10 21 32)"/>
    ${card(30, 12, 26, 36, 5, '#fff', 8)}${suit('H', 43, 30, 1.2)}`,
  lastcall: `${card(6, 16, 24, 34, 5, '#3F5F8A', -18)}${card(20, 12, 24, 34, 5, '#D9A93A', -4)}${card(34, 14, 24, 34, 5, '#B8322A', 12)}
    <text x="46" y="37" font-family="Dela Gothic One, sans-serif" font-size="13" fill="#fff" text-anchor="middle" transform="rotate(12 46 31)">+2</text>`,
  daifugo: `<path d="M10 46 L8 18 L21 30 L32 12 L43 30 L56 18 L54 46 Z" fill="#D9A93A" ${S}/>
    <rect x="10" y="46" width="44" height="8" rx="3" fill="#B9853A" ${S}/>
    <circle cx="32" cy="34" r="4" fill="#C4553B" ${S}/><circle cx="20" cy="38" r="2.6" fill="#8FA88A" ${S}/><circle cx="44" cy="38" r="2.6" fill="#8FA88A" ${S}/>`,
  oldmaid: `${card(16, 8, 32, 46, 6, '#fff')}
    <path d="M22 26 L26 15 L32 22 L38 15 L42 26 Z" fill="#C4553B" ${S}/><circle cx="26" cy="15" r="2" fill="#D9A93A" ${S}/><circle cx="38" cy="15" r="2" fill="#D9A93A" ${S}/>
    <circle cx="27" cy="33" r="2.2" fill="${INK}"/><circle cx="37" cy="33" r="2.2" fill="${INK}"/>
    <path d="M25 40 Q32 47 39 40" fill="none" ${S}/>`,
  sevens: `${card(14, 8, 36, 48, 6, '#fff', 6)}
    <text x="32" y="44" font-family="Dela Gothic One, sans-serif" font-size="30" fill="#B8322A" text-anchor="middle" transform="rotate(6 32 32)">7</text>`,
  doubt: `${card(8, 16, 28, 38, 5, '#5E7FA8', -8)}
    <path d="M30 8 h24 a6 6 0 0 1 6 6 v14 a6 6 0 0 1 -6 6 h-12 l-7 7 v-7 h-5 a6 6 0 0 1 -6 -6 v-14 a6 6 0 0 1 6 -6z" fill="#fff" ${S}/>
    <text x="42" y="29" font-family="Dela Gothic One, sans-serif" font-size="16" fill="#B8322A" text-anchor="middle">?!</text>`,
  speed: `${card(6, 14, 26, 36, 5, '#fff', -8)}${suit('S', 19, 32, 1.1)}${card(32, 14, 26, 36, 5, '#fff', 8)}${suit('D', 45, 32, 1.1)}
    <path d="M35 4 L24 30 L33 30 L27 58 L44 24 L34 24 L40 4 Z" fill="#D9A93A" ${S}/>`,
  blackjack: `${card(6, 12, 26, 36, 5, '#fff', -10)}<text x="19" y="36" font-family="Georgia, serif" font-weight="700" font-size="15" fill="${INK}" text-anchor="middle" transform="rotate(-10 19 30)">A</text>
    ${card(22, 10, 26, 36, 5, '#fff', 6)}<text x="35" y="34" font-family="Georgia, serif" font-weight="700" font-size="15" fill="#B8322A" text-anchor="middle" transform="rotate(6 35 28)">K</text>
    <circle cx="46" cy="46" r="12" fill="#C4553B" ${S}/><circle cx="46" cy="46" r="6" fill="#fff" ${S}/>`,
  highlow: `${card(16, 10, 32, 44, 6, '#fff')}
    <path d="M32 14 L41 25 H35 V30 H29 V25 H23 Z" fill="#8FA88A" ${S}/>
    <path d="M32 50 L41 39 H35 V34 H29 V39 H23 Z" fill="#C4553B" ${S}/>`,
  koikoi: `${card(10, 12, 24, 38, 3, '#F3E2E0', -10)}<circle cx="22" cy="24" r="7" fill="#C4553B" transform="rotate(-10 22 31)"/>
    ${card(30, 12, 24, 38, 3, '#E4ECE7', 8)}<ellipse cx="42" cy="34" rx="8" ry="5" fill="#2F5D4E" transform="rotate(8 42 31)"/><rect x="30" y="42" width="24" height="7" fill="#22344F" transform="rotate(8 42 31)"/>`,
  bakappana: `${card(6, 16, 22, 34, 3, '#F7E6EA', -16)}${card(21, 12, 22, 34, 3, '#E9E3D3', 0)}${card(36, 16, 22, 34, 3, '#F2EAD3', 16)}
    <circle cx="32" cy="24" r="6" fill="#FBF8F2"/><path d="M21 38 q11 -8 22 0 v8 h-22z" fill="#22344F"/>
    <rect x="44" y="22" width="6" height="18" fill="#B8322A" transform="rotate(16 47 31)"/>`,
  chess: `<path d="M20 52 q0 -18 8 -26 l-8 -3 l5 -8 q16 -3 21 10 q5 13 0 27 z" fill="#FBF8F2" ${S}/><circle cx="33" cy="22" r="2" fill="#22344F"/><rect x="14" y="50" width="36" height="7" rx="2" fill="#22344F"/>`,
  go: `<rect x="6" y="6" width="52" height="52" rx="4" fill="#E3C892" ${S}/>${[18, 32, 46].map(a => `<line x1="${a}" y1="10" x2="${a}" y2="54" stroke="#5A4524" stroke-width="1.2"/><line x1="10" y1="${a}" x2="54" y2="${a}" stroke="#5A4524" stroke-width="1.2"/>`).join('')}
    <circle cx="18" cy="32" r="6" fill="#22344F"/><circle cx="32" cy="18" r="6" fill="#FBF8F2" stroke="#9C9483"/><circle cx="32" cy="32" r="6" fill="#22344F"/><circle cx="46" cy="32" r="6" fill="#FBF8F2" stroke="#9C9483"/>`,
  shogi: `<path d="M32 6 L48 14 L52 56 H12 L16 14 Z" fill="#F3E2B8" ${S}/><text x="32" y="44" font-family="Kaisei Decol, serif" font-size="22" font-weight="700" fill="${INK}" text-anchor="middle">王</text>`,
  othello: `<rect x="6" y="6" width="52" height="52" rx="6" fill="#3E6B63" ${S}/><circle cx="23" cy="23" r="9" fill="#FBF8F2" ${S}/><circle cx="41" cy="23" r="9" fill="${INK}" ${S}/><circle cx="23" cy="41" r="9" fill="${INK}" ${S}/><circle cx="41" cy="41" r="9" fill="#FBF8F2" ${S}/>`,
  gomoku: `<rect x="6" y="6" width="52" height="52" rx="4" fill="#E9D3A4" ${S}/>${[16, 26, 36, 46].map(a => `<line x1="${a}" y1="10" x2="${a}" y2="54" stroke="#6A5430" stroke-width="1"/><line x1="10" y1="${a}" x2="54" y2="${a}" stroke="#6A5430" stroke-width="1"/>`).join('')}${[16, 26, 36, 46].map(a => `<circle cx="${a}" cy="${a}" r="4.6" fill="${INK}"/>`).join('')}<circle cx="46" cy="16" r="4.6" fill="#FBF8F2" stroke="#9C9483"/>`,
  backgammon: `<rect x="6" y="10" width="52" height="44" rx="4" fill="#EFE3CC" ${S}/><path d="M10 12 l5 18 l5 -18z M22 12 l5 18 l5 -18z" fill="#C4553B"/><path d="M34 52 l5 -18 l5 18z M46 52 l5 -18 l5 18z" fill="#8FA88A"/><rect x="22" y="34" width="13" height="13" rx="3" fill="#fff" ${S}/><circle cx="26" cy="38" r="1.5" fill="${INK}"/><circle cx="31" cy="43" r="1.5" fill="${INK}"/>`,
  poker: `${card(8, 14, 26, 36, 5, '#fff', -10)}${suit('S', 21, 32, 1.1)}${card(26, 12, 26, 36, 5, '#fff', 8)}${suit('H', 39, 30, 1.1)}<ellipse cx="46" cy="52" rx="12" ry="5" fill="#D9A93A" ${S}/><ellipse cx="46" cy="47" rx="12" ry="5" fill="#C4553B" ${S}/>`,
  sevenbridge: `${card(6, 16, 22, 32, 4, '#fff', -12)}${card(20, 12, 22, 32, 4, '#fff', 0)}${card(34, 16, 22, 32, 4, '#fff', 12)}<text x="31" y="34" font-family="Georgia, serif" font-weight="700" font-size="16" fill="#B8322A" text-anchor="middle">7</text>`,
  pageone: `${card(14, 10, 32, 44, 6, '#fff', -6)}<text x="30" y="40" font-family="Kaisei Decol, serif" font-weight="700" font-size="20" fill="${INK}" text-anchor="middle" transform="rotate(-6 30 32)">1</text><path d="M44 8 h14 a4 4 0 0 1 4 4 v8 a4 4 0 0 1 -4 4 h-6 l-4 4 v-4 h-4 a4 4 0 0 1 -4 -4 v-8 a4 4 0 0 1 4 -4z" fill="#D9A93A" ${S}/>`,
  solitaire: `${card(8, 8, 20, 28, 4, '#fff')}${card(12, 18, 20, 28, 4, '#fff')}${card(16, 28, 20, 28, 4, '#fff')}${suit('H', 26, 44, .8)}${card(40, 10, 18, 26, 4, '#5E7FA8')}`,
  oichokabu: `${card(8, 14, 22, 34, 3, '#F3E2E0', -10)}${card(22, 12, 22, 34, 3, '#E4ECE7', 0)}${card(36, 14, 22, 34, 3, '#F2EAD3', 10)}<text x="33" y="35" font-family="Kaisei Decol, serif" font-size="16" font-weight="700" fill="${INK}" text-anchor="middle">九</text>`,
  bozu: `${card(14, 8, 36, 48, 5, '#E9E1EF')}<circle cx="32" cy="26" r="8" fill="#F3DCC4" ${S}/><path d="M18 52 q2 -16 14 -17 q12 1 14 17z" fill="#8A5A9E" ${S}/>`,
  gunjin: `<rect x="8" y="8" width="48" height="48" rx="4" fill="#CFDCCB" ${S}/><rect x="16" y="16" width="14" height="12" rx="2" fill="${INK}"/><rect x="34" y="16" width="14" height="12" rx="2" fill="${INK}"/><rect x="16" y="36" width="14" height="12" rx="2" fill="#FBF8F2" ${S}/><path d="M38 48 V34 l10 4 l-10 4" fill="#C4553B" ${S}/>`,
  naruki: `<path d="M8 12 h40 a8 8 0 0 1 8 8 v16 a8 8 0 0 1 -8 8 h-18 l-10 9 v-9 h-4 a8 8 0 0 1 -8 -8 v-16 a8 8 0 0 1 8 -8z" fill="#fff" ${S}/>
    <text x="28" y="35" font-family="Dela Gothic One, sans-serif" font-size="15" fill="${INK}" text-anchor="middle">はぁ</text>
    <path d="M50 6 l3 5 M56 12 l5 -2 M44 6 l-1 -4" ${S}/>`,
};
export function gameArt(id, size = 56) {
  return wrap(`<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${ART[id] || ART.memory}</svg>`, 'art');
}

// ---------- 小さなアイコン ----------
const ICON = {
  trophy: `<path d="M8 4 H24 V10 A8 8 0 0 1 8 10 Z" fill="#D9A93A" ${S}/><path d="M8 7 H4 A4 4 0 0 0 9 13 M24 7 H28 A4 4 0 0 1 23 13" fill="none" ${S}/><path d="M16 18 V23 M10 27 H22 L20 23 H12 Z" fill="#B9853A" ${S}/>`,
  sound: `<path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" fill="#fff" ${S}/><path d="M21 11 Q25 16 21 21 M24 8 Q31 16 24 24" fill="none" ${S}/>`,
  mute: `<path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" fill="#fff" ${S}/><path d="M21 12 L28 20 M28 12 L21 20" ${S}/>`,
  crown: `<path d="M5 24 L4 9 L11 15 L16 6 L21 15 L28 9 L27 24 Z" fill="#D9A93A" ${S}/>`,
  check: `<path d="M6 17 L13 24 L26 9" fill="none" ${S} stroke-width="3"/>`,
  cross: `<path d="M8 8 L24 24 M24 8 L8 24" ${S} stroke-width="3"/>`,
  hat: `<path d="M9 22 V9 a3 3 0 0 1 3 -3 h8 a3 3 0 0 1 3 3 V22" fill="${INK}" ${S}/><path d="M4 22 H28 V26 H4 Z" fill="${INK}" ${S}/><rect x="9" y="17" width="14" height="3" fill="#C4553B"/>`,
  mega: `<path d="M5 13 H10 L24 5 V27 L10 19 H5 Z" fill="#D9A93A" ${S}/><path d="M10 19 L12 27 H16 L14 20" fill="#fff" ${S}/>`,
  mask: `<path d="M5 8 Q16 4 27 8 Q27 24 16 27 Q5 24 5 8 Z" fill="#fff" ${S}/><circle cx="11.5" cy="14" r="2" fill="${INK}"/><circle cx="20.5" cy="14" r="2" fill="${INK}"/><path d="M11 20 Q16 24 21 20" fill="none" ${S}/>`,
};
export function icon(name, size = 22) {
  return wrap(`<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${ICON[name] || ''}</svg>`, 'ico');
}
export function medal(rank, size = 26) {
  const fill = ['#D9A93A', '#CBD3DC', '#C98B5E'][rank - 1] || '#fff';
  return wrap(`<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">
    <path d="M10 2 L14 12 M22 2 L18 12" ${S}/><circle cx="16" cy="20" r="9" fill="${fill}" ${S}/>
    <text x="16" y="24.5" font-family="Dela Gothic One, sans-serif" font-size="12" fill="${INK}" text-anchor="middle">${rank}</text></svg>`, 'ico');
}
