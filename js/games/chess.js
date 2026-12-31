// チェス（2人）。席0が白、席1が黒
import { clone } from './cards.js';

const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const isW = p => p !== '.' && p === p.toUpperCase();
const colorOf = p => (p === '.' ? null : isW(p) ? 'w' : 'b');
const rowOf = i => i >> 3, colOf = i => i & 7;
const at = (r, c) => (r < 0 || r > 7 || c < 0 || c > 7 ? -1 : r * 8 + c);
export const SQ = i => 'abcdefgh'[colOf(i)] + (8 - rowOf(i));

const DIRS = { N: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], B: [[-1, -1], [-1, 1], [1, -1], [1, 1]], R: [[-1, 0], [1, 0], [0, -1], [0, 1]] };
DIRS.Q = [...DIRS.B, ...DIRS.R]; DIRS.K = DIRS.Q;

function attacked(b, sq, by) {
  const r = rowOf(sq), c = colOf(sq);
  const pr = by === 'w' ? 1 : -1; // 白のポーンは下から上へ攻める
  for (const dc of [-1, 1]) { const i = at(r + pr, c + dc); if (i >= 0 && b[i] === (by === 'w' ? 'P' : 'p')) return true; }
  for (const [dr, dc] of DIRS.N) { const i = at(r + dr, c + dc); if (i >= 0 && b[i] === (by === 'w' ? 'N' : 'n')) return true; }
  for (const [dr, dc] of DIRS.K) { const i = at(r + dr, c + dc); if (i >= 0 && b[i] === (by === 'w' ? 'K' : 'k')) return true; }
  for (const [kind, dirs] of [['B', DIRS.B], ['R', DIRS.R]]) {
    for (const [dr, dc] of dirs) {
      for (let k = 1; ; k++) {
        const i = at(r + dr * k, c + dc * k);
        if (i < 0) break;
        const p = b[i];
        if (p === '.') continue;
        if (colorOf(p) === by && (p.toUpperCase() === kind || p.toUpperCase() === 'Q')) return true;
        break;
      }
    }
  }
  return false;
}

function pseudo(s, side) {
  const b = s.board, out = [];
  const opp = side === 'w' ? 'b' : 'w';
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (colorOf(p) !== side) continue;
    const r = rowOf(i), c = colOf(i), P = p.toUpperCase();
    if (P === 'P') {
      const d = side === 'w' ? -1 : 1, start = side === 'w' ? 6 : 1, last = side === 'w' ? 0 : 7;
      const push = (to, extra = {}) => {
        if (rowOf(to) === last) for (const pr of ['q', 'r', 'b', 'n']) out.push({ from: i, to, promo: pr, ...extra });
        else out.push({ from: i, to, ...extra });
      };
      const one = at(r + d, c);
      if (one >= 0 && b[one] === '.') {
        push(one);
        const two = at(r + 2 * d, c);
        if (r === start && b[two] === '.') out.push({ from: i, to: two, double: true });
      }
      for (const dc of [-1, 1]) {
        const t = at(r + d, c + dc);
        if (t < 0) continue;
        if (colorOf(b[t]) === opp) push(t);
        else if (t === s.ep) out.push({ from: i, to: t, ep: true });
      }
    } else if (P === 'N' || P === 'K') {
      for (const [dr, dc] of DIRS[P]) {
        const t = at(r + dr, c + dc);
        if (t >= 0 && colorOf(b[t]) !== side) out.push({ from: i, to: t });
      }
      if (P === 'K') {
        const home = side === 'w' ? 60 : 4;
        if (i === home && !attacked(b, i, opp)) {
          const [kS, qS] = side === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (s.castle.includes(kS) && b[i + 1] === '.' && b[i + 2] === '.' && !attacked(b, i + 1, opp) && !attacked(b, i + 2, opp)) out.push({ from: i, to: i + 2, castle: 'K' });
          if (s.castle.includes(qS) && b[i - 1] === '.' && b[i - 2] === '.' && b[i - 3] === '.' && !attacked(b, i - 1, opp) && !attacked(b, i - 2, opp)) out.push({ from: i, to: i - 2, castle: 'Q' });
        }
      }
    } else {
      for (const [dr, dc] of DIRS[P]) {
        for (let k = 1; ; k++) {
          const t = at(r + dr * k, c + dc * k);
          if (t < 0) break;
          if (b[t] === '.') { out.push({ from: i, to: t }); continue; }
          if (colorOf(b[t]) === opp) out.push({ from: i, to: t });
          break;
        }
      }
    }
  }
  return out;
}

// 盤面に手を反映した新しい局面（s は変更しない）
function make(s, m) {
  const b = s.board.slice();
  const p = b[m.from];
  const side = colorOf(p);
  const cap = m.ep ? b[m.to + (side === 'w' ? 8 : -8)] : b[m.to];
  b[m.to] = m.promo ? (side === 'w' ? m.promo.toUpperCase() : m.promo) : p;
  b[m.from] = '.';
  if (m.ep) b[m.to + (side === 'w' ? 8 : -8)] = '.';
  if (m.castle === 'K') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = '.'; }
  if (m.castle === 'Q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = '.'; }
  let castle = s.castle;
  const drop = ch => { castle = castle.replace(ch, ''); };
  if (p === 'K') { drop('K'); drop('Q'); }
  if (p === 'k') { drop('k'); drop('q'); }
  for (const [sq, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) drop(ch);
  return {
    board: b, castle, ep: m.double ? (m.from + m.to) / 2 : -1,
    side: side === 'w' ? 'b' : 'w',
    half: p.toUpperCase() === 'P' || cap !== '.' ? 0 : s.half + 1,
    cap,
  };
}

export function legal(s, side = s.side) {
  const opp = side === 'w' ? 'b' : 'w';
  return pseudo(s, side).filter(m => {
    const n = make(s, m);
    const k = n.board.indexOf(side === 'w' ? 'K' : 'k');
    return !attacked(n.board, k, opp);
  });
}
const inCheck = (s, side) => attacked(s.board, s.board.indexOf(side === 'w' ? 'K' : 'k'), side === 'w' ? 'b' : 'w');
const key = s => s.board.join('') + s.side + s.castle + s.ep;

// ---------- CPU：評価関数と探索 ----------
const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
const PST_P = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0];
const PST_N = [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50];
const PST_C = [-10, -5, 0, 0, 0, 0, -5, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 5, 10, 10, 10, 10, 5, 0, 0, 5, 10, 15, 15, 10, 5, 0, 0, 5, 10, 15, 15, 10, 5, 0, 0, 5, 10, 10, 10, 10, 5, 0, -5, 0, 5, 5, 5, 5, 0, -5, -10, -5, 0, 0, 0, 0, -5, -10];
const PST_K = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
function evaluate(b) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (p === '.') continue;
    const P = p.toUpperCase(), w = isW(p), idx = w ? i : (7 - rowOf(i)) * 8 + colOf(i);
    const pst = P === 'P' ? PST_P[idx] : P === 'N' ? PST_N[idx] : P === 'K' ? PST_K[idx] : PST_C[idx] / 2;
    v += (w ? 1 : -1) * (VAL[P] + pst);
  }
  return v; // 白から見た点
}
function search(s, depth, alpha, beta, color) {
  const moves = legal(s);
  if (!moves.length) return inCheck(s, s.side) ? -100000 - depth : 0;
  if (depth === 0) return color * evaluate(s.board);
  moves.sort((a, b) => (VAL[(s.board[b.to] || '.').toUpperCase()] || 0) - (VAL[(s.board[a.to] || '.').toUpperCase()] || 0));
  let best = -Infinity;
  for (const m of moves) {
    const v = -search(make(s, m), depth - 1, -beta, -alpha, -color);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

export default {
  id: 'chess',
  name: 'チェス',
  tint: '#D6DCE4',
  board: true,
  desc: '2人で遊ぶ盤上ゲーム。キングを追い詰めて「チェックメイト」したら勝ち。CPUは強さを選べます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [],

  setup(players) {
    const s = {
      game: 'chess', players: clone(players), board: START.split(''), side: 'w', castle: 'KQkq', ep: -1, half: 0,
      moves: [], reps: {}, phase: 'play', winner: -1, reason: '', last: null,
    };
    s.reps[key(s)] = 1;
    return s;
  },

  seatOf: side => (side === 'w' ? 0 : 1),

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (a.t === 'resign') {
      s.phase = 'over'; s.winner = 1 - seat; s.reason = '投了';
      s.result = [s.winner === 0 ? 1 : 2, s.winner === 1 ? 1 : 2];
      return { ok: true, sound: 'pass' };
    }
    if (seat !== this.seatOf(s.side)) return { err: 'あなたの番ではありません' };
    if (a.t !== 'move') return { err: 'unknown action' };
    const m = legal(s).find(x => x.from === a.from && x.to === a.to && (x.promo || null) === (a.promo || (x.promo ? 'q' : null)));
    if (!m) return { err: 'そこには動かせません' };
    const n = make(s, m);
    const sideMoved = s.side;
    s.board = n.board; s.castle = n.castle; s.ep = n.ep; s.side = n.side; s.half = n.half;
    s.last = { from: m.from, to: m.to, cap: n.cap !== '.', castle: m.castle || null, promo: m.promo || null };
    s.moves.push(SQ(m.from) + SQ(m.to) + (m.promo || ''));
    const k = key(s);
    s.reps[k] = (s.reps[k] || 0) + 1;
    const replies = legal(s);
    s.check = inCheck(s, s.side);
    let end = null;
    if (!replies.length) end = s.check ? ['mate', this.seatOf(sideMoved)] : ['ステイルメイトで引き分け', -1];
    else if (s.half >= 100) end = ['50手ルールで引き分け', -1];
    else if (s.reps[k] >= 3) end = ['同じ局面3回で引き分け', -1];
    else {
      const rest = s.board.filter(p => p !== '.' && p.toUpperCase() !== 'K');
      if (!rest.length || (rest.length === 1 && 'NBnb'.includes(rest[0]))) end = ['駒不足で引き分け', -1];
    }
    if (end) {
      s.phase = 'over';
      s.winner = end[1];
      s.reason = end[0] === 'mate' ? 'チェックメイト' : end[0];
      s.result = s.winner < 0 ? [1, 1] : [s.winner === 0 ? 1 : 2, s.winner === 1 ? 1 : 2];
      return { ok: true, sound: 'win' };
    }
    return { ok: true, sound: n.cap !== '.' ? 'match' : 'flip' };
  },

  auto(s) {
    if (s.phase !== 'play') return null;
    const seat = this.seatOf(s.side);
    return s.players[seat].cpu ? { delay: 500, seat, action: this.cpu(s, seat) } : null;
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const depth = { easy: 1, normal: 2, hard: 3 }[lv];
    const color = s.side === 'w' ? 1 : -1;
    const moves = legal(s);
    let scored = moves.map(m => ({ m, v: -search(make(s, m), depth - 1, -Infinity, Infinity, -color) + rng() * (lv === 'easy' ? 120 : 8) }));
    scored.sort((a, b) => b.v - a.v);
    const m = scored[0].m;
    return { t: 'move', from: m.from, to: m.to, promo: m.promo };
  },

  view(s) {
    const v = clone(s);
    delete v.reps;
    v.legal = s.phase === 'play' ? legal(s).map(m => [m.from, m.to, m.promo || '']) : [];
    return v;
  },

  turnSeat(s) { return s.phase === 'play' ? this.seatOf(s.side) : -1; },
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (i === 0 ? '白' : '黒') + (s.phase === 'over' ? (s.winner === i ? '・勝ち' : s.winner < 0 ? '・引き分け' : '') : (s.check && s.side === (i === 0 ? 'w' : 'b') ? '・チェック' : '')),
};
