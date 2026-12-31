// 将棋（2人）。席0が先手（下側・大文字）、席1が後手（上側・小文字）
// 駒落ちのときは、上手（席1・後手側）が先に指します
import { clone } from './cards.js';

export const KANJI = { K: '玉', R: '飛', B: '角', G: '金', S: '銀', N: '桂', L: '香', P: '歩', '+R': '龍', '+B': '馬', '+S': '全', '+N': '圭', '+L': '杏', '+P': 'と' };
export const HAND_ORDER = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];
const PROMOTABLE = 'RBSNLP';
const VAL = { K: 0, R: 10, B: 8, G: 6, S: 5, N: 4, L: 3, P: 1, '+R': 12, '+B': 10, '+S': 6, '+N': 6, '+L': 6, '+P': 6 };
const HAND_VAL = { R: 11, B: 9, G: 6.5, S: 5.5, N: 4.2, L: 3.3, P: 1.1 };

export const sideOf = p => (p ? (p.replace('+', '') === p.replace('+', '').toUpperCase() ? 0 : 1) : -1);
export const baseOf = p => p.replace('+', '').toUpperCase();
export const kindOf = p => (p[0] === '+' ? '+' + p[1].toUpperCase() : p.toUpperCase());
const own = (kind, side) => (side === 0 ? kind : kind[0] === '+' ? '+' + kind[1].toLowerCase() : kind.toLowerCase());
const rc = i => [Math.floor(i / 9), i % 9];
const at = (r, c) => (r < 0 || r > 8 || c < 0 || c > 8 ? -1 : r * 9 + c);
export const SQ = i => `${9 - (i % 9)}${'一二三四五六七八九'[Math.floor(i / 9)]}`;

const GOLD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]];
const STEPS = {
  K: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]],
  G: GOLD, '+P': GOLD, '+L': GOLD, '+N': GOLD, '+S': GOLD,
  S: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]],
  N: [[-2, -1], [-2, 1]],
  P: [[-1, 0]],
  '+B': [[-1, 0], [1, 0], [0, -1], [0, 1]],
  '+R': [[-1, -1], [-1, 1], [1, -1], [1, 1]],
};
const SLIDES = { L: [[-1, 0]], B: [[-1, -1], [-1, 1], [1, -1], [1, 1]], R: [[-1, 0], [1, 0], [0, -1], [0, 1]] };
SLIDES['+B'] = SLIDES.B; SLIDES['+R'] = SLIDES.R;

const HIRATE = [
  'lnsgkgsnl', '.r.....b.', 'ppppppppp', '.........', '.........', '.........', 'PPPPPPPPP', '.B.....R.', 'LNSGKGSNL',
].join('');
// 駒落ち：上手（後手側）から外す駒の位置
const HANDICAP = { kyo: [8], kaku: [16], hisha: [10], nimai: [10, 16], yon: [10, 16, 0, 8], roku: [10, 16, 0, 8, 1, 7] };

const zone = (side, r) => (side === 0 ? r <= 2 : r >= 6);
const deadEnd = (kind, side, r) => {
  const rr = side === 0 ? r : 8 - r; // 自分から見た段（0が一番奥）
  return ((kind === 'P' || kind === 'L') && rr === 0) || (kind === 'N' && rr <= 1);
};

// 盤上の駒の利き（王手判定と指し手生成の両方で使う）
function targetsOf(b, i) {
  const p = b[i], side = sideOf(p), kind = kindOf(p), f = side === 0 ? 1 : -1;
  const [r, c] = rc(i), out = [];
  for (const [dr, dc] of STEPS[kind] || []) {
    const j = at(r + dr * f, c + dc * f);
    if (j >= 0 && sideOf(b[j]) !== side) out.push(j);
  }
  for (const [dr, dc] of SLIDES[kind] || []) {
    for (let k = 1; ; k++) {
      const j = at(r + dr * f * k, c + dc * f * k);
      if (j < 0) break;
      if (b[j]) { if (sideOf(b[j]) !== side) out.push(j); break; }
      out.push(j);
    }
  }
  return out;
}

export function attacked(b, sq, by) {
  for (let i = 0; i < 81; i++) if (b[i] && sideOf(b[i]) === by && targetsOf(b, i).includes(sq)) return true;
  return false;
}
const kingSq = (b, side) => b.indexOf(side === 0 ? 'K' : 'k');
export const inCheck = (s, side) => { const k = kingSq(s.board, side); return k >= 0 && attacked(s.board, k, 1 - side); };

// 王手放置を気にしない指し手
function pseudo(s, side) {
  const b = s.board, out = [];
  for (let i = 0; i < 81; i++) {
    if (!b[i] || sideOf(b[i]) !== side) continue;
    const kind = kindOf(b[i]);
    const fr = rc(i)[0];
    for (const j of targetsOf(b, i)) {
      const tr = rc(j)[0];
      const canP = PROMOTABLE.includes(kind) && (zone(side, fr) || zone(side, tr));
      if (canP) out.push({ from: i, to: j, promo: true });
      if (!deadEnd(kind, side, tr)) out.push({ from: i, to: j, promo: false });
    }
  }
  const hand = s.hands[side];
  for (const k of HAND_ORDER) {
    if (!hand[k]) continue;
    let pawnFiles = null;
    if (k === 'P') {
      pawnFiles = new Set();
      for (let i = 0; i < 81; i++) if (b[i] === own('P', side)) pawnFiles.add(i % 9);
    }
    for (let j = 0; j < 81; j++) {
      if (b[j]) continue;
      if (deadEnd(k, side, rc(j)[0])) continue;
      if (pawnFiles && pawnFiles.has(j % 9)) continue; // 二歩
      out.push({ drop: k, to: j });
    }
  }
  return out;
}

export function make(s, m) {
  const side = s.side;
  const n = { board: s.board.slice(), hands: [{ ...s.hands[0] }, { ...s.hands[1] }], side: 1 - side };
  let cap = null;
  if (m.drop) {
    n.board[m.to] = own(m.drop, side);
    n.hands[side][m.drop]--;
  } else {
    cap = n.board[m.to];
    if (cap) { const k = baseOf(cap); if (k !== 'K') n.hands[side][k] = (n.hands[side][k] || 0) + 1; }
    let p = n.board[m.from];
    if (m.promo) p = '+' + p;
    n.board[m.to] = p;
    n.board[m.from] = null;
  }
  n.cap = cap;
  return n;
}

export function legal(s, { skipUchifu = false } = {}) {
  const side = s.side, out = [];
  for (const m of pseudo(s, side)) {
    const n = make(s, m);
    if (inCheck(n, side)) continue;
    // 打ち歩詰めの禁止
    if (!skipUchifu && m.drop === 'P') {
      const k = kingSq(n.board, 1 - side);
      const f = side === 0 ? -1 : 1;
      if (k === at(rc(m.to)[0] + f, m.to % 9) && !legal(n, { skipUchifu: true }).length) continue;
    }
    out.push(m);
  }
  return out;
}

const key = s => s.board.map(p => p || '.').join('') + '|' + HAND_ORDER.map(k => `${s.hands[0][k] || 0}${s.hands[1][k] || 0}`).join('') + s.side;

function evaluate(s) {
  let v = 0;
  for (let i = 0; i < 81; i++) {
    const p = s.board[i];
    if (!p) continue;
    const sign = sideOf(p) === 0 ? 1 : -1;
    const kind = kindOf(p);
    let x = VAL[kind];
    if (kind === 'P' || kind === 'S' || kind === 'G') {
      const r = rc(i)[0];
      x += 0.05 * (sideOf(p) === 0 ? 8 - r : r);
    }
    v += sign * x;
  }
  for (const k of HAND_ORDER) v += ((s.hands[0][k] || 0) - (s.hands[1][k] || 0)) * HAND_VAL[k];
  return v;
}

// 探索は速さのため、王を取ったら勝ちとして扱う（王手放置も読む）
function search(s, depth, alpha, beta, color) {
  if (depth === 0) return color * evaluate(s);
  let moves = pseudo(s, s.side);
  // 取る手を先に読む
  moves = moves.map(m => ({ m, o: m.drop ? 0 : (s.board[m.to] ? 10 + VAL[kindOf(s.board[m.to])] : 0) + (m.promo ? 3 : 0) })).sort((a, b) => b.o - a.o).map(x => x.m);
  if (depth === 1) moves = moves.filter((m, i) => !m.drop || i < 60);
  let best = -Infinity;
  for (const m of moves) {
    if (!m.drop && s.board[m.to] && baseOf(s.board[m.to]) === 'K') return 9999;
    const v = -search(make(s, m), depth - 1, -beta, -alpha, -color);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

export default {
  id: 'shogi',
  name: '将棋',
  tint: '#E6D6BE',
  board: true,
  desc: '2人で指す日本の将棋。取った駒は自分の駒として打てます。駒落ちも選べ、CPUは強さを3段階から選べます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [
    { key: 'handicap', label: '手合い', type: 'select', default: 'none', choices: [['none', '平手'], ['kyo', '香落ち'], ['kaku', '角落ち'], ['hisha', '飛車落ち'], ['nimai', '二枚落ち'], ['yon', '四枚落ち'], ['roku', '六枚落ち']] },
  ],
  note: '駒落ちでは、2人目（後手側）が上手になって駒を外し、先に指します。',

  setup(players, opt) {
    const board = HIRATE.split('').map(ch => (ch === '.' ? null : ch));
    const hc = opt.handicap && opt.handicap !== 'none' ? opt.handicap : null;
    if (hc) for (const i of HANDICAP[hc]) board[i] = null;
    const s = {
      game: 'shogi', players: clone(players), board, hands: [{}, {}], side: hc ? 1 : 0, handicap: hc,
      moves: 0, reps: {}, phase: 'play', winner: -1, reason: '', last: null, check: false, kifu: [],
    };
    s.reps[key(s)] = 1;
    return s;
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (a.t === 'resign') return this._end(s, 1 - seat, '投了');
    if (seat !== s.side) return { err: 'あなたの番ではありません' };
    if (a.t !== 'move') return { err: 'unknown action' };
    const m = legal(s).find(x => (a.drop ? x.drop === a.drop : x.from === a.from && !!x.promo === !!a.promo) && x.to === a.to);
    if (!m) return { err: 'そこには指せません' };
    const mover = s.side;
    const n = make(s, m);
    const label = (mover === 0 ? '☗' : '☖') + SQ(m.to) + KANJI[m.drop || kindOf(s.board[m.from])] + (m.drop ? '打' : m.promo ? '成' : '');
    s.board = n.board; s.hands = n.hands; s.side = n.side;
    s.moves++;
    s.last = { from: m.drop ? -1 : m.from, to: m.to, cap: !!n.cap, label };
    s.kifu.push(label);
    if (s.kifu.length > 12) s.kifu.shift();
    s.check = inCheck(s, s.side);
    const k = key(s);
    s.reps[k] = (s.reps[k] || 0) + 1;
    if (!legal(s).length) return this._end(s, mover, '詰み');
    if (s.reps[k] >= 4) return this._end(s, -1, '千日手で引き分け');
    if (s.moves >= 400) return this._end(s, -1, '400手で引き分け');
    return { ok: true, sound: n.cap ? 'match' : 'flip' };
  },

  _end(s, winner, reason) {
    s.phase = 'over'; s.winner = winner; s.reason = reason;
    s.result = winner < 0 ? [1, 1] : [winner === 0 ? 1 : 2, winner === 1 ? 1 : 2];
    return { ok: true, sound: 'win' };
  },

  auto(s) {
    if (s.phase !== 'play') return null;
    return s.players[s.side].cpu ? { delay: 500, seat: s.side, action: this.cpu(s, s.side) } : null;
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const depth = { easy: 1, normal: 2, hard: 3 }[lv];
    const color = s.side === 0 ? 1 : -1;
    const moves = legal(s);
    let best = null, bv = -Infinity;
    for (const m of moves) {
      const n = make(s, m);
      let v = -search({ ...n, side: n.side }, depth - 1, -Infinity, Infinity, -color);
      if (inCheck(n, n.side) && !legal(n).length) v = 99999; // 詰ませられるなら指す
      v += rng() * (lv === 'easy' ? 3 : 0.3);
      if (v > bv) { bv = v; best = m; }
    }
    return best.drop ? { t: 'move', drop: best.drop, to: best.to } : { t: 'move', from: best.from, to: best.to, promo: !!best.promo };
  },

  view(s) { const v = clone(s); delete v.reps; return v; },

  turnSeat(s) { return s.phase === 'play' ? s.side : -1; },
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (s.handicap ? (i === 0 ? '下手' : '上手') : i === 0 ? '先手' : '後手') + (s.phase === 'over' ? (s.winner === i ? '・勝ち' : s.winner < 0 ? '・引き分け' : '') : s.check && s.side === i ? '・王手' : ''),
};
