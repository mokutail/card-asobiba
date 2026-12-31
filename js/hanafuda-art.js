// 花札48枚の絵（北欧テキスタイル風のオリジナル図案）
import { CARDS, MONTHS, KIND_LABEL } from './games/hanafuda.js';

const P = {
  navy: '#22344F', brick: '#C4553B', mustard: '#D9A93A', sage: '#8FA88A', pink: '#E3A6A1',
  plum: '#7D5A86', sky: '#9DBBD1', paper: '#FBF8F2', green: '#2F5D4E', ochre: '#B9853A', red: '#B8322A', white: '#FFFFFF',
};
// 月ごとの地の色
const BG = { 1: '#E4ECE7', 2: '#F3E2E0', 3: '#F7E6EA', 4: '#E8E2EF', 5: '#E2E8F1', 6: '#F2E1DC', 7: '#EFE6DA', 8: '#E9E3D3', 9: '#F2EAD3', 10: '#F3E0D6', 11: '#E1EAE2', 12: '#E7E2EC' };

const flower5 = (x, y, r, fill, center = P.mustard) => {
  let s = '';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    s += `<circle cx="${(x + Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.62).toFixed(1)}" r="${(r * 0.5).toFixed(1)}" fill="${fill}"/>`;
  }
  return s + `<circle cx="${x}" cy="${y}" r="${(r * 0.32).toFixed(1)}" fill="${center}"/>`;
};
const leaf = (x, y, len, ang, fill) => `<path d="M0 0 Q${len * 0.5} ${-len * 0.28} ${len} 0 Q${len * 0.5} ${len * 0.28} 0 0Z" fill="${fill}" transform="translate(${x} ${y}) rotate(${ang})"/>`;
const star = (x, y, r, fill) => { // もみじ
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r;
    d += `${k ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${fill}"/><line x1="${x}" y1="${y}" x2="${x}" y2="${y + r * 1.3}" stroke="${fill}" stroke-width="1.4"/>`;
};
const radial = (x, y, r, n, fill, center) => { // 菊
  let s = '';
  for (let k = 0; k < n; k++) s += `<ellipse cx="${x}" cy="${y - r * 0.55}" rx="${r * 0.16}" ry="${r * 0.5}" fill="${fill}" transform="rotate(${(360 / n) * k} ${x} ${y})"/>`;
  return s + `<circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="${center}"/>`;
};

// 月ごとの草花（カスにも共通で描く）
const MOTIF = {
  1: () => `<path d="M6 70 Q25 60 44 70" stroke="${P.ochre}" stroke-width="3" fill="none"/>
    <ellipse cx="18" cy="56" rx="13" ry="7" fill="${P.green}"/><ellipse cx="33" cy="48" rx="13" ry="7" fill="${P.green}"/><ellipse cx="20" cy="40" rx="10" ry="6" fill="${P.sage}"/>
    <path d="M25 70 L25 44" stroke="${P.ochre}" stroke-width="2.5"/>`,
  2: () => `<path d="M8 72 Q20 50 40 34" stroke="${P.navy}" stroke-width="2.4" fill="none"/>${flower5(18, 56, 7, P.brick)}${flower5(31, 42, 6, P.brick)}${flower5(38, 58, 5, P.pink)}`,
  3: () => `${flower5(15, 26, 8, P.pink, P.brick)}${flower5(34, 20, 7, P.pink, P.brick)}${flower5(28, 38, 6, '#F1C4CC', P.brick)}${flower5(12, 44, 5, '#F1C4CC', P.brick)}`,
  4: () => `<path d="M4 6 Q25 14 46 6" stroke="${P.ochre}" stroke-width="2.5" fill="none"/>
    ${[12, 25, 38].map((x, k) => [0, 1, 2, 3, 4].map(j => `<circle cx="${x + (j % 2 ? 2 : -2)}" cy="${12 + j * 6 + k * 3}" r="${4 - j * 0.5}" fill="${j % 2 ? P.plum : '#A98BB4'}"/>`).join('')).join('')}`,
  5: () => `${[14, 30].map(x => `<path d="M${x} 72 L${x} 40" stroke="${P.green}" stroke-width="2"/>${leaf(x, 72, 30, -80, P.sage)}
    <path d="M${x} 40 q-8 -6 -6 -14 q6 2 6 10 q0 -10 6 -14 q2 8 -6 18" fill="${P.plum}"/>`).join('')}`,
  6: () => `<circle cx="25" cy="44" r="14" fill="${P.brick}"/><circle cx="25" cy="44" r="9" fill="#D97A63"/><circle cx="25" cy="44" r="4" fill="${P.mustard}"/>
    ${leaf(10, 62, 14, -40, P.green)}${leaf(40, 62, 14, 220, P.green)}`,
  7: () => `<path d="M10 74 Q16 46 36 28" stroke="${P.green}" stroke-width="1.6" fill="none"/>
    ${[[16, 60], [20, 50], [26, 42], [32, 34], [12, 66]].map(([x, y], k) => `${leaf(x, y, 8, -20 - k * 10, P.sage)}<circle cx="${x + 6}" cy="${y - 4}" r="2.2" fill="${k % 2 ? P.brick : P.plum}"/>`).join('')}`,
  8: () => `<path d="M0 80 L0 56 Q25 40 50 56 L50 80Z" fill="${P.navy}"/>
    ${[8, 16, 24, 32, 40].map(x => `<path d="M${x} 58 Q${x + 2} 46 ${x + 6} 40" stroke="${P.paper}" stroke-width="1.2" fill="none" opacity=".75"/>`).join('')}`,
  9: () => `${radial(25, 46, 15, 14, P.mustard, P.brick)}${leaf(10, 70, 12, -60, P.green)}${leaf(40, 70, 12, 240, P.green)}`,
  10: () => `${star(14, 22, 7, P.brick)}${star(34, 30, 8, P.brick)}${star(22, 44, 6, P.ochre)}${star(38, 52, 5, P.mustard)}`,
  11: () => `${[10, 20, 30, 40].map((x, k) => `<path d="M${x} 0 Q${x - 4} 30 ${x + 2} ${54 + k * 4}" stroke="${P.green}" stroke-width="1.6" fill="none"/>${leaf(x - 2, 22 + k * 4, 7, 100, P.sage)}${leaf(x, 40 + k * 3, 7, 80, P.sage)}`).join('')}`,
  12: () => `<path d="M25 74 L25 46" stroke="${P.green}" stroke-width="2"/>${leaf(25, 60, 16, 200, P.green)}${leaf(25, 60, 16, -20, P.green)}
    ${[0, 1, 2].map(k => `<circle cx="${17 + k * 8}" cy="${30 - (k % 2) * 4}" r="3.4" fill="${P.plum}"/><circle cx="${17 + k * 8}" cy="${22 - (k % 2) * 4}" r="2.6" fill="#A98BB4"/>`).join('')}`,
};

// 光・種の主役
const HERO = {
  '1-0': `<circle cx="34" cy="20" r="11" fill="${P.brick}"/><path d="M8 40 q8 -14 18 -10 q-4 -10 8 -18 q-2 12 4 20 q-6 10 -20 10 q-8 0 -10 -2z" fill="${P.white}" stroke="${P.navy}" stroke-width="1"/><circle cx="31" cy="13" r="2" fill="${P.red}"/>`,
  '2-0': `<ellipse cx="30" cy="20" rx="9" ry="6" fill="${P.sage}"/><circle cx="37" cy="17" r="4.5" fill="${P.sage}"/><path d="M41 17 l4 1 l-4 1z" fill="${P.navy}"/><circle cx="38" cy="16" r="1" fill="${P.navy}"/><path d="M21 20 l-6 -3 l2 5z" fill="${P.green}"/>`,
  '3-0': `<rect x="3" y="54" width="44" height="18" fill="${P.white}"/>${[0, 1, 2, 3, 4, 5].map(k => `<rect x="${3 + k * 7.4}" y="54" width="3.7" height="18" fill="${P.brick}"/>`).join('')}<path d="M3 54 Q25 60 47 54" stroke="${P.navy}" stroke-width="2" fill="none"/>`,
  '4-0': `<circle cx="38" cy="58" r="8" fill="${P.mustard}"/><path d="M14 60 q10 -8 20 -4 l6 -2 l-4 4 q-8 8 -22 2z" fill="${P.navy}"/>`,
  '5-0': `${[0, 1, 2].map(k => `<rect x="${4 + k * 15}" y="${58 - k * 6}" width="14" height="5" fill="${P.ochre}" stroke="${P.navy}" stroke-width=".8"/>`).join('')}`,
  '6-0': `${[[14, 18], [36, 24]].map(([x, y]) => `<ellipse cx="${x - 4}" cy="${y}" rx="5" ry="7" fill="${P.mustard}" transform="rotate(-20 ${x} ${y})"/><ellipse cx="${x + 4}" cy="${y}" rx="5" ry="7" fill="${P.mustard}" transform="rotate(20 ${x} ${y})"/><rect x="${x - 1}" y="${y - 6}" width="2" height="12" fill="${P.navy}"/>`).join('')}`,
  '7-0': `<path d="M8 66 q2 -12 16 -12 q14 0 18 8 l4 2 l-4 2 q-4 6 -18 6 q-14 0 -16 -6z" fill="${P.ochre}"/><circle cx="40" cy="60" r="1.4" fill="${P.navy}"/><path d="M14 70 v6 M36 70 v6" stroke="${P.navy}" stroke-width="2.5"/>`,
  '8-0': `<rect x="0" y="0" width="50" height="56" fill="${P.brick}"/><circle cx="25" cy="26" r="15" fill="${P.paper}"/>`,
  '8-1': `${[[14, 16], [28, 24], [38, 14]].map(([x, y]) => `<path d="M${x - 8} ${y} q4 -4 8 0 q4 -4 8 0" stroke="${P.navy}" stroke-width="2.4" fill="none"/>`).join('')}`,
  '9-0': `<path d="M14 58 h22 l-3 8 h-16z" fill="${P.brick}"/><rect x="21" y="66" width="8" height="4" fill="${P.brick}"/><text x="25" y="64" font-size="6" text-anchor="middle" fill="${P.mustard}" font-family="serif">寿</text>`,
  '10-0': `<path d="M12 64 q2 -10 16 -10 q8 0 12 -6 l2 -6 l2 6 q0 8 -6 12 l-2 10 M18 64 v10 M34 64 v10" fill="${P.ochre}" stroke="${P.ochre}" stroke-width="2.5"/><circle cx="41" cy="46" r="1.2" fill="${P.navy}"/>`,
  '11-0': `<path d="M8 42 Q25 22 42 42 Z" fill="${P.brick}"/><path d="M25 42 V62 q0 4 -4 4" stroke="${P.navy}" stroke-width="2" fill="none"/><circle cx="36" cy="66" r="4" fill="${P.sage}"/>
    ${[12, 20, 30, 38].map(x => `<line x1="${x}" y1="48" x2="${x - 3}" y2="56" stroke="${P.sky}" stroke-width="1.4"/>`).join('')}`,
  '11-1': `<path d="M10 56 l14 -6 l14 6 l-14 -2z M24 50 l6 -10 l2 6z" fill="${P.navy}"/><circle cx="24" cy="51" r="2" fill="${P.brick}"/>`,
  '11-3': `<rect x="0" y="54" width="50" height="26" fill="${P.navy}"/><path d="M30 56 l-8 10 h6 l-6 12 l12 -14 h-6 l6 -8z" fill="${P.mustard}"/>`,
  '12-0': `<path d="M6 30 q10 -16 24 -10 q8 -10 14 -2 q-6 2 -8 8 q10 4 8 16 q-10 -8 -16 -2 q-6 6 -18 -4 q4 -4 -4 -6z" fill="${P.brick}"/><path d="M24 26 q-6 14 4 26 M30 26 q4 16 -2 30" stroke="${P.mustard}" stroke-width="2" fill="none"/><circle cx="37" cy="17" r="1.4" fill="${P.navy}"/>`,
};

// 短冊の文字（赤短の2種類と、青短は無地）
const TAN_TEXT = { '1-1': 'あかよろし', '2-1': 'あかよろし', '3-1': 'みよしの' };
const tanColor = id => (['6-1', '9-1', '10-1'].includes(id) ? P.navy : P.red);
const tanSvg = id => {
  const t = TAN_TEXT[id];
  return `<g transform="rotate(-8 25 40)"><rect x="18" y="10" width="13" height="48" rx="1.5" fill="${tanColor(id)}"/>${t ? [...t].map((ch, k) => `<text x="24.5" y="${20 + k * 8}" font-size="6.4" text-anchor="middle" fill="${P.paper}" font-family="serif">${ch}</text>`).join('') : ''}</g>`;
};

export function hanaSvg(id) {
  const c = CARDS[id];
  if (!c) return '';
  const hero = c.kind === 'tan' ? tanSvg(id) : HERO[id] || '';
  const under = c.kind === 'hikari' && c.m === 8 ? HERO['8-0'] : ''; // 芒に月は空を先に塗る
  const label = `${MONTHS[c.m]}・${KIND_LABEL[c.kind]}`;
  return `<svg viewBox="0 0 50 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="50" height="80" fill="${BG[c.m]}"/>${under}${MOTIF[c.m]()}${id === '8-0' ? '' : hero}
    ${c.kind === 'hikari' ? `<circle cx="7" cy="7" r="5" fill="${P.mustard}" stroke="${P.navy}" stroke-width=".8"/><text x="7" y="9.2" font-size="5.6" text-anchor="middle" fill="${P.navy}" font-weight="700">光</text>` : ''}
    <rect x="0" y="71" width="50" height="9" fill="rgba(34,52,79,.82)"/>
    <text x="25" y="77.6" font-size="5.6" text-anchor="middle" fill="${P.paper}" font-weight="700" font-family="sans-serif">${label}</text></svg>`;
}

export function hanaEl(id, opt = {}) {
  const el = document.createElement('div');
  el.className = 'hf' + (id ? '' : ' back') + (opt.onclick ? ' click' : '') + (opt.cls ? ' ' + opt.cls : '');
  if (id) { el.innerHTML = hanaSvg(id); el.title = CARDS[id].name; }
  if (opt.onclick) el.addEventListener('click', opt.onclick);
  return el;
}
