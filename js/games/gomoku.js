// 五目並べ（2人・15路）。席0が黒（先手）。盤の値：0=空、1=黒、2=白
// 連珠ルールでは黒だけ「三三・四四・長連（6つ以上）」が禁じ手になります
import { clone } from './cards.js';

export const N = 15;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const inb = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

// i に置いたとき、その方向に連続する数
function runLen(b, i, color, dr, dc) {
  const r = Math.floor(i / N), c = i % N;
  let n = 1;
  for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (inb(rr, cc) && b[rr * N + cc] === color) { n++; rr += dr * s; cc += dc * s; } }
  return n;
}
const maxRun = (b, i, color) => Math.max(...DIRS.map(([dr, dc]) => runLen(b, i, color, dr, dc)));

// ある方向の「五」になれる空点（この方向に1手足すとちょうど五になる点）
function fivePoints(b, i, color, dr, dc, exact) {
  const r = Math.floor(i / N), c = i % N, pts = [];
  for (let k = -5; k <= 5; k++) {
    if (!k) continue;
    const rr = r + dr * k, cc = c + dc * k;
    if (!inb(rr, cc) || b[rr * N + cc]) continue;
    // その点が i と同じ並びの上にあり、置くとちょうど5（自由ルールなら5以上）
    const j = rr * N + cc;
    b[j] = color;
    const len = runLen(b, j, color, dr, dc);
    const onLine = len >= 5 && lineContains(b, j, i, color, dr, dc);
    b[j] = 0;
    if (onLine && (exact ? len === 5 : len >= 5)) pts.push(j);
  }
  return pts;
}
function lineContains(b, j, i, color, dr, dc) {
  const r = Math.floor(j / N), c = j % N;
  for (const s of [1, -1]) { let rr = r + dr * s, cc = c + dc * s; while (inb(rr, cc) && b[rr * N + cc] === color) { if (rr * N + cc === i) return true; rr += dr * s; cc += dc * s; } }
  return false;
}

// 黒が i に置いたときの禁じ手判定（置いたあとの盤で調べる）
export function forbidden(board, i) {
  if (board[i]) return false;
  const b = board.slice();
  b[i] = 1;
  if (DIRS.some(([dr, dc]) => runLen(b, i, 1, dr, dc) === 5)) return false; // 五ができれば勝ち
  if (maxRun(b, i, 1) >= 6) return '長連';
  let fours = 0, threes = 0;
  for (const [dr, dc] of DIRS) {
    const fp = fivePoints(b, i, 1, dr, dc, true);
    if (fp.length) { fours += fp.length >= 2 && isStraight(fp, dr, dc) ? 1 : fp.length >= 2 ? 2 : 1; continue; }
    // 三：もう1手で「達四」（両側が五になれる四）になる
    const r = Math.floor(i / N), c = i % N;
    for (let k = -4; k <= 4; k++) {
      const rr = r + dr * k, cc = c + dc * k;
      if (!k || !inb(rr, cc) || b[rr * N + cc]) continue;
      const j = rr * N + cc;
      b[j] = 1;
      const fp2 = runLen(b, j, 1, dr, dc) < 6 ? fivePoints(b, i, 1, dr, dc, true) : [];
      b[j] = 0;
      if (fp2.length >= 2 && isStraight(fp2, dr, dc)) { threes++; break; }
    }
  }
  if (fours >= 2) return '四四';
  if (threes >= 2) return '三三';
  return false;
}
// 2つの五の点が同じ四の両端（達四）か
function isStraight(pts, dr, dc) {
  if (pts.length !== 2) return false;
  const [a, b] = pts.map(p => [Math.floor(p / N), p % N]);
  const k = dr ? (b[0] - a[0]) / dr : (b[1] - a[1]) / dc;
  return Math.abs(k) === 5;
}

// CPU用：その点の価値
function pointScore(b, i, color) {
  let total = 0;
  const r = Math.floor(i / N), c = i % N;
  for (const [dr, dc] of DIRS) {
    let n = 1, open = 0;
    for (const s of [1, -1]) {
      let rr = r + dr * s, cc = c + dc * s;
      while (inb(rr, cc) && b[rr * N + cc] === color) { n++; rr += dr * s; cc += dc * s; }
      if (inb(rr, cc) && !b[rr * N + cc]) open++;
    }
    if (n >= 5) total += 100000;
    else if (n === 4) total += open === 2 ? 20000 : open ? 3000 : 0;
    else if (n === 3) total += open === 2 ? 2500 : open ? 300 : 0;
    else if (n === 2) total += open === 2 ? 200 : open ? 30 : 0;
    else total += open * 5;
  }
  return total;
}

export default {
  id: 'gomoku',
  name: '五目並べ',
  tint: '#F0DFAE',
  board: true,
  desc: '黒と白を交互に置き、縦・横・ななめに5つ並べたら勝ち。連珠ルールにすると黒に禁じ手がつきます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [
    { key: 'rule', label: 'ルール', type: 'select', default: 'free', choices: [['free', '自由（5つ以上で勝ち）'], ['renju', '連珠（黒に禁じ手）']] },
  ],

  setup(players, opt) {
    return { game: 'gomoku', players: clone(players), rule: opt.rule === 'renju' ? 'renju' : 'free', board: Array(N * N).fill(0), turn: 0, phase: 'play', last: null, winner: -1, line: null, moves: 0 };
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (a.t === 'resign') return this._end(s, 1 - seat, '投了');
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    if (a.t !== 'move' || s.board[a.i] !== 0 || a.i < 0 || a.i >= N * N) return { err: 'そこには置けません' };
    const color = seat + 1;
    if (s.rule === 'renju' && color === 1) { const f = forbidden(s.board, a.i); if (f) return { err: `禁じ手（${f}）です` }; }
    s.board[a.i] = color;
    s.last = { i: a.i, seat };
    s.moves++;
    for (const [dr, dc] of DIRS) {
      const n = runLen(s.board, a.i, color, dr, dc);
      if (n === 5 || (n > 5 && (s.rule === 'free' || color === 2))) return this._end(s, seat, '5つ並びました');
    }
    if (s.moves >= N * N) return this._end(s, -1, '盤が埋まって引き分け');
    s.turn = 1 - seat;
    return { ok: true, sound: 'flip' };
  },

  _end(s, w, reason) {
    s.phase = 'over'; s.winner = w; s.reason = reason;
    s.result = w < 0 ? [1, 1] : [w === 0 ? 1 : 2, w === 1 ? 1 : 2];
    return { ok: true, sound: 'win' };
  },

  auto(s) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 500, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const me = seat + 1, op = 2 - seat;
    if (!s.moves) return { t: 'move', i: 7 * N + 7 };
    const cand = [];
    for (let i = 0; i < N * N; i++) {
      if (s.board[i]) continue;
      const r = Math.floor(i / N), c = i % N;
      let near = false;
      for (let dr = -2; dr <= 2 && !near; dr++) for (let dc = -2; dc <= 2; dc++) if (inb(r + dr, c + dc) && s.board[(r + dr) * N + c + dc]) { near = true; break; }
      if (!near) continue;
      if (s.rule === 'renju' && me === 1 && forbidden(s.board, i)) continue;
      const atk = pointScore(s.board, i, me), def = pointScore(s.board, i, op);
      const w = lv === 'easy' ? 0.5 : lv === 'hard' ? 0.95 : 0.8;
      cand.push({ i, v: atk + def * w + rng() * (lv === 'easy' ? 400 : 20) });
    }
    if (!cand.length) { for (let i = 0; i < N * N; i++) if (!s.board[i]) return { t: 'move', i }; }
    cand.sort((a, b) => b.v - a.v);
    return { t: 'move', i: cand[0].i };
  },

  view(s) { return clone(s); },
  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (i === 0 ? '黒' : '白') + (s.phase === 'over' ? (s.winner === i ? '・勝ち' : s.winner < 0 ? '・引き分け' : '') : ''),
};
