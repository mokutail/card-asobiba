// 囲碁（2人）。席0が黒（先手）、席1が白。中国ルール式の地合計算（石＋地）＋コミ
import { clone } from './cards.js';

const nbrs = (N, i) => {
  const r = Math.floor(i / N), c = i % N, out = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
};
function group(N, b, i) {
  const color = b[i], stones = [i], libs = new Set(), seen = new Set([i]);
  for (let k = 0; k < stones.length; k++) {
    for (const j of nbrs(N, stones[k])) {
      if (b[j] === 0) libs.add(j);
      else if (b[j] === color && !seen.has(j)) { seen.add(j); stones.push(j); }
    }
  }
  return { stones, libs };
}
// 石を置いた結果（違法なら null）
function tryMove(N, b, i, color, ko) {
  if (b[i] !== 0 || i === ko) return null;
  const nb = b.slice();
  nb[i] = color;
  const opp = 3 - color;
  let captured = [];
  for (const j of nbrs(N, i)) {
    if (nb[j] === opp) {
      const g = group(N, nb, j);
      if (!g.libs.size) { for (const s of g.stones) nb[s] = 0; captured = captured.concat(g.stones); }
    }
  }
  const me = group(N, nb, i);
  if (!me.libs.size) return null; // 自殺手は禁止
  // コウ：1子を取って、置いた石が1子・呼吸点1なら、すぐ取り返せない点
  const newKo = captured.length === 1 && me.stones.length === 1 && me.libs.size === 1 ? captured[0] : -1;
  return { b: nb, captured, ko: newKo, libs: me.libs.size, size: me.stones.length };
}

// 地を数える（dead：死に石として外す石の位置の集合）
export function score(N, b, dead = []) {
  const bb = b.slice();
  const deadSet = new Set(dead);
  const prisoners = [0, 0, 0];
  for (const i of deadSet) { if (bb[i]) { prisoners[3 - bb[i]]++; bb[i] = 0; } }
  const area = [0, 0, 0], terr = new Array(N * N).fill(0), seen = new Set();
  for (let i = 0; i < N * N; i++) {
    if (bb[i]) { area[bb[i]]++; continue; }
    if (seen.has(i)) continue;
    const region = [i], borders = new Set();
    seen.add(i);
    for (let k = 0; k < region.length; k++) {
      for (const j of nbrs(N, region[k])) {
        if (bb[j]) borders.add(bb[j]);
        else if (!seen.has(j)) { seen.add(j); region.push(j); }
      }
    }
    if (borders.size === 1) {
      const owner = [...borders][0];
      area[owner] += region.length;
      for (const r of region) terr[r] = owner;
    }
  }
  return { black: area[1], white: area[2], terr };
}

export default {
  id: 'go',
  name: '囲碁',
  tint: '#E6D6BE',
  board: true,
  desc: '黒と白で交互に石を置き、囲んだ陣地の広さを競います。9路・13路・19路から選べます。CPUは初心者向けです。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [
    { key: 'size', label: '盤の大きさ', type: 'select', default: 9, choices: [[9, '9路（はじめての人向け）'], [13, '13路'], [19, '19路']] },
    { key: 'komi', label: 'コミ（白へのハンデ）', type: 'select', default: 6.5, choices: [[6.5, '6目半'], [0.5, '半目'], [0, 'なし']] },
  ],

  setup(players, opt) {
    const N = +opt.size || 9;
    return {
      game: 'go', players: clone(players), N, komi: +opt.komi, board: new Array(N * N).fill(0),
      turn: 0, ko: -1, passes: 0, caps: [0, 0], moves: 0, phase: 'play', last: null, dead: [], agree: [false, false],
      winner: -1, reason: '',
    };
  },

  colorOf: seat => seat + 1,

  _score(s) {
    const sc = score(s.N, s.board, s.dead);
    const w = sc.white + s.komi;
    return { black: sc.black, white: w, terr: sc.terr };
  },

  _finish(s, winner, reason) {
    s.phase = 'over';
    s.winner = winner;
    s.reason = reason;
    s.result = winner < 0 ? [1, 1] : [winner === 0 ? 1 : 2, winner === 1 ? 1 : 2];
  },

  act(s, seat, a) {
    if (s.phase === 'over') return { err: 'ゲームは終わっています' };
    if (a.t === 'resign') { this._finish(s, 1 - seat, '投了'); return { ok: true, sound: 'pass' }; }
    if (s.phase === 'score') {
      if (a.t === 'toggle') {
        const b = s.board;
        if (!b[a.i]) return { err: '石のある場所を押してください' };
        const g = group(s.N, b, a.i).stones;
        const isDead = s.dead.includes(a.i);
        s.dead = isDead ? s.dead.filter(x => !g.includes(x)) : [...new Set([...s.dead, ...g])];
        s.agree = [false, false];
        return { ok: true, sound: 'flip' };
      }
      if (a.t === 'agree') {
        s.agree[seat] = true;
        if (s.agree.every(Boolean)) {
          const sc = this._score(s);
          s.final = { black: sc.black, white: sc.white };
          const diff = sc.black - sc.white;
          this._finish(s, diff > 0 ? 0 : diff < 0 ? 1 : -1, diff === 0 ? '持碁（引き分け）' : `${Math.abs(diff)}目差`);
          return { ok: true, sound: 'win' };
        }
        return { ok: true };
      }
      if (a.t === 'resume') {
        s.phase = 'play'; s.passes = 0; s.dead = []; s.agree = [false, false];
        return { ok: true };
      }
      return { err: '終局の確認中です' };
    }
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    if (a.t === 'pass') {
      s.passes++;
      s.last = { pass: true, seat };
      s.ko = -1;
      s.turn = 1 - s.turn;
      s.moves++;
      if (s.passes >= 2) {
        s.phase = 'score';
        s.dead = this._guessDead(s);
        s.agree = [false, false];
      }
      return { ok: true, sound: 'pass' };
    }
    if (a.t !== 'move') return { err: 'unknown action' };
    const r = tryMove(s.N, s.board, a.i, this.colorOf(seat), s.ko);
    if (!r) return { err: a.i === s.ko ? 'コウなので、すぐには取り返せません' : 'そこには置けません' };
    s.board = r.b;
    s.ko = r.ko;
    s.caps[seat] += r.captured.length;
    s.passes = 0;
    s.last = { i: a.i, seat, captured: r.captured.length };
    s.turn = 1 - s.turn;
    s.moves++;
    return { ok: true, sound: r.captured.length ? 'match' : 'flip' };
  },

  // 終局時に、呼吸点が1つしかない小さな石は死に石と見なしておく（あとで押して直せる）
  _guessDead(s) {
    const dead = new Set(), seen = new Set();
    for (let i = 0; i < s.N * s.N; i++) {
      if (!s.board[i] || seen.has(i)) continue;
      const g = group(s.N, s.board, i);
      g.stones.forEach(x => seen.add(x));
      if (g.libs.size <= 1 && g.stones.length <= 4) g.stones.forEach(x => dead.add(x));
    }
    return [...dead];
  },

  auto(s, rng = Math.random) {
    if (s.phase === 'score') {
      const i = s.players.findIndex((p, k) => p.cpu && !s.agree[k]);
      return i >= 0 ? { delay: 900, seat: i, action: { t: 'agree' } } : null;
    }
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 600, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const N = s.N, b = s.board, me = this.colorOf(seat), opp = 3 - me;
    const lv = s.players[seat].level || 'normal';
    let best = null;
    const stones = b.filter(Boolean).length;
    for (let i = 0; i < N * N; i++) {
      if (b[i]) continue;
      // 自分の眼はつぶさない
      const ns = nbrs(N, i);
      if (ns.every(j => b[j] === me) && ns.every(j => group(N, b, j).libs.size > 1)) continue;
      const r = tryMove(N, b, i, me, s.ko);
      if (!r) continue;
      let v = r.captured.length * 12;
      for (const j of ns) {
        if (b[j] === me) { const g = group(N, b, j); if (g.libs.size === 1 && r.libs > 1) v += 9 * g.stones.length; }
        if (b[j] === opp) { const g = group(N, r.b, j); if (r.b[j] === opp && g.libs.size === 1) v += 5; }
      }
      if (r.libs === 1 && !r.captured.length) v -= 18;
      if (r.libs === 2) v -= 2;
      const rr = Math.floor(i / N), cc = i % N, edge = Math.min(rr, cc, N - 1 - rr, N - 1 - cc);
      if (stones < N * N * 0.25) v += edge === 2 || edge === 3 ? 3 : edge === 0 ? -4 : edge === 1 ? -1 : 1;
      else if (edge === 0) v -= 1;
      if (s.last && s.last.i >= 0) {
        const lr = Math.floor(s.last.i / N), lc = s.last.i % N;
        if (Math.abs(lr - rr) + Math.abs(lc - cc) <= 2) v += 1.5;
      }
      // 相手の地の中ほど価値が低い（打っても取られやすい）
      const own = ns.filter(j => b[j] === me).length, theirs = ns.filter(j => b[j] === opp).length;
      if (theirs >= 3 && !r.captured.length) v -= 6;
      if (own >= 3 && !ns.some(j => b[j] === me && group(N, b, j).libs.size === 1)) v -= 4; // 自分の地を埋める手
      v += rng() * (lv === 'easy' ? 8 : lv === 'normal' ? 3 : 1);
      if (!best || v > best.v) best = { i, v };
    }
    const late = stones > N * N * 0.55;
    if (!best || (late && best.v < 1) || (s.last?.pass && best.v < 2)) return { t: 'pass' };
    return { t: 'move', i: best.i };
  },

  view(s) {
    const v = clone(s);
    if (s.phase === 'score' || s.phase === 'over') {
      const sc = this._score(s);
      v.terr = sc.terr;
      v.est = { black: sc.black, white: sc.white };
    }
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (i === 0 ? '黒' : '白') + `・アゲハマ${s.caps[i]}` + (s.phase === 'over' ? (s.winner === i ? '・勝ち' : s.winner < 0 ? '・持碁' : '') : ''),
};
