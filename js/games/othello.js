// オセロ（リバーシ・2人）。席0が黒（先手）、席1が白。盤の値：0=空、1=黒、2=白
import { clone } from './cards.js';

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const W = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

export function flips(b, i, color) {
  if (b[i]) return [];
  const r = i >> 3, c = i & 7, out = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === 3 - color) { line.push(rr * 8 + cc); rr += dr; cc += dc; }
    if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === color) out.push(...line);
  }
  return out;
}
export const movesOf = (b, color) => { const m = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, color).length) m.push(i); return m; };
const put = (b, i, color) => { const n = b.slice(); for (const j of flips(b, i, color)) n[j] = color; n[i] = color; return n; };
const count = (b, color) => b.filter(x => x === color).length;

function evalBoard(b, color) {
  const empty = b.filter(x => !x).length;
  if (empty === 0) return (count(b, color) - count(b, 3 - color)) * 1000;
  let v = 0;
  for (let i = 0; i < 64; i++) if (b[i]) v += (b[i] === color ? 1 : -1) * W[i];
  v += 8 * (movesOf(b, color).length - movesOf(b, 3 - color).length);
  if (empty < 12) v += 6 * (count(b, color) - count(b, 3 - color));
  return v;
}
function search(b, color, depth, alpha, beta, passed = false) {
  const ms = movesOf(b, color);
  if (depth === 0) return evalBoard(b, color);
  if (!ms.length) {
    if (passed) return (count(b, color) - count(b, 3 - color)) * 1000;
    return -search(b, 3 - color, depth - 1, -beta, -alpha, true);
  }
  let best = -Infinity;
  for (const i of ms.sort((x, y) => W[y] - W[x])) {
    const v = -search(put(b, i, color), 3 - color, depth - 1, -beta, -alpha);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

export default {
  id: 'othello',
  name: 'オセロ',
  tint: '#C9DDD3',
  board: true,
  desc: '相手の石を自分の石ではさんで裏返します。置けるところがないときは自動でパス。最後に石が多い方の勝ち。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [],

  setup(players) {
    const board = Array(64).fill(0);
    board[27] = board[36] = 2; board[28] = board[35] = 1;
    return { game: 'othello', players: clone(players), board, turn: 0, phase: 'play', last: null, passed: -1, winner: -1 };
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const color = seat + 1;
    if (a.t !== 'move' || !flips(s.board, a.i, color).length) return { err: 'そこには置けません' };
    const f = flips(s.board, a.i, color);
    s.board = put(s.board, a.i, color);
    s.last = { i: a.i, flips: f, seat };
    s.passed = -1;
    const next = 1 - seat;
    if (movesOf(s.board, next + 1).length) s.turn = next;
    else if (movesOf(s.board, color).length) s.passed = next; // 相手はパス
    else {
      const b = count(s.board, 1), w = count(s.board, 2);
      s.phase = 'over';
      s.winner = b === w ? -1 : b > w ? 0 : 1;
      s.result = s.winner < 0 ? [1, 1] : [s.winner === 0 ? 1 : 2, s.winner === 1 ? 1 : 2];
      return { ok: true, sound: 'win' };
    }
    return { ok: true, sound: 'flip' };
  },

  auto(s) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 600, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const color = seat + 1;
    const ms = movesOf(s.board, color);
    if (lv === 'easy') {
      const sc = ms.map(i => ({ i, v: flips(s.board, i, color).length + rng() * 6 + (W[i] > 50 ? 4 : 0) }));
      return { t: 'move', i: sc.sort((a, b) => b.v - a.v)[0].i };
    }
    const empty = s.board.filter(x => !x).length;
    const depth = lv === 'hard' ? (empty <= 10 ? 10 : 5) : 2;
    let best = ms[0], bv = -Infinity;
    for (const i of ms) {
      const v = -search(put(s.board, i, color), 3 - color, depth - 1, -Infinity, Infinity) + rng() * 0.5;
      if (v > bv) { bv = v; best = i; }
    }
    return { t: 'move', i: best };
  },

  view(s) { return clone(s); },
  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${i === 0 ? '黒' : '白'} ${count(s.board, i + 1)}`,
};
