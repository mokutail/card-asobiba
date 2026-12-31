// 軍人将棋（2人）。審判はサイトがします。相手の駒はぶつかるまで見えません
// 盤：横6×縦8。下4段が席0、上4段が席1。真ん中の川は左右2か所の突入口（2列目・5列目）からしか渡れません（飛行機は別）
// 総司令部：いちばん奥の段の真ん中2マス（2マスで1つ）。大将〜少佐が入れば占領で勝ち
import { clone, shuffle } from './cards.js';

export const W = 6, H = 8;
export const NAME = { T1: '大将', T2: '中将', T3: '少将', S1: '大佐', S2: '中佐', S3: '少佐', I1: '大尉', I2: '中尉', I3: '少尉', HK: '飛行機', TK: 'タンク', KH: '騎兵', KO: '工兵', JR: '地雷', SP: 'スパイ', GK: '軍旗' };
export const SHORT = { T1: '大将', T2: '中将', T3: '少将', S1: '大佐', S2: '中佐', S3: '少佐', I1: '大尉', I2: '中尉', I3: '少尉', HK: '飛行', TK: '戦車', KH: '騎兵', KO: '工兵', JR: '地雷', SP: 'スパイ', GK: '軍旗' };
const SET = ['T1', 'T2', 'T3', 'S1', 'S2', 'S3', 'I1', 'I1', 'I2', 'I2', 'I3', 'I3', 'HK', 'HK', 'TK', 'TK', 'KH', 'KO', 'KO', 'JR', 'JR', 'SP', 'GK'];
const RANK = { T1: 9, T2: 8, T3: 7, S1: 6, S2: 5, S3: 4, I1: 3, I2: 2, I3: 1 };
const isOff = p => p in RANK;
const isGen = p => p === 'T1' || p === 'T2' || p === 'T3';
export const canOccupy = p => isOff(p) && RANK[p] >= 4;
const VAL = { T1: 10, T2: 9, T3: 8, S1: 7, S2: 6, S3: 5, I1: 4, I2: 3, I3: 2, HK: 7, TK: 6, KH: 3, KO: 4, SP: 3, JR: 0, GK: 0 };

const rc = i => [Math.floor(i / W), i % W];
const at = (r, c) => (r < 0 || r >= H || c < 0 || c >= W ? -1 : r * W + c);
export const HQ = [at(H - 1, 2), at(0, 2)]; // 席ごとの総司令部（左のマスで代表）
const HQR = [at(H - 1, 3), at(0, 3)];
export const canon = i => (i === HQR[0] ? HQ[0] : i === HQR[1] ? HQ[1] : i);
const halves = i => (i === HQ[0] ? [HQ[0], HQR[0]] : i === HQ[1] ? [HQ[1], HQR[1]] : [i]);
export const isHQ = i => canon(i) === HQ[0] || canon(i) === HQ[1];
const sideOfRow = r => (r >= 4 ? 0 : 1);
export const GATES = [1, 4];
export const isGate = (seat, i) => { const [r, c] = rc(i); return GATES.includes(c) && r === (seat === 0 ? 4 : 3); };
const crossOK = (r1, r2, c) => (sideOfRow(r1) === sideOfRow(r2)) || GATES.includes(c);
export const homeCells = seat => { const out = []; for (let i = 0; i < W * H; i++) if (sideOfRow(rc(i)[0]) === seat && canon(i) === i) out.push(i); return out; };

// x が y にぶつかったとき：1＝xの勝ち、-1＝yの勝ち、0＝相打ち
export function fight(x, y) {
  if (x === y) return 0;
  const one = (a, b) => {
    if (a === 'JR') return b === 'HK' || b === 'KO' ? -1 : 1;
    if (a === 'SP') return b === 'T1' ? 1 : -1;
    if (a === 'HK') return isGen(b) ? -1 : 1;
    if (a === 'TK') return isGen(b) || b === 'HK' || b === 'KO' || b === 'JR' ? -1 : 1;
    if (a === 'KO') return b === 'JR' || b === 'SP' || b === 'TK' ? 1 : -1;
    if (a === 'KH') return b === 'SP' || b === 'KO' ? 1 : -1;
    return null;
  };
  for (const [a, b, sign] of [[x, y, 1], [y, x, -1]]) { const r = one(a, b); if (r !== null) return r * sign; }
  return RANK[x] > RANK[y] ? 1 : RANK[x] < RANK[y] ? -1 : 0; // 将校どうし
}

function moves(s, seat) {
  const b = s.board, out = [];
  const own = i => b[canon(i)] && b[canon(i)].o === seat;
  for (let i = 0; i < W * H; i++) {
    const pc = b[i];
    if (!pc || pc.o !== seat || canon(i) !== i) continue;
    const p = pc.p;
    if (p === 'JR' || p === 'GK') continue;
    const dests = new Set();
    for (const o of halves(i)) {
      const [r, c] = rc(o);
      const vertMax = p === 'KH' || p === 'TK' ? 2 : p === 'KO' || p === 'HK' ? H : 1;
      const horMax = p === 'KO' ? W : 1;
      for (const [dr, dc, max] of [[-1, 0, vertMax], [1, 0, vertMax], [0, -1, horMax], [0, 1, horMax]]) {
        let pr = r;
        for (let k = 1; k <= max; k++) {
          const rr = r + dr * k, cc = c + dc * k, j = at(rr, cc);
          if (j < 0) break;
          if (p !== 'HK' && dr && !crossOK(pr, rr, cc)) break;
          pr = rr;
          const cj = canon(j);
          if (cj === i) continue; // 司令部の中
          if (b[cj]) {
            if (b[cj].o !== seat) dests.add(cj);
            if (p === 'HK' && dr) continue; // 飛行機は縦なら飛び越える
            break;
          }
          dests.add(cj);
        }
      }
    }
    for (const d of dests) if (!own(d)) out.push({ from: i, to: d });
  }
  return out;
}

// 軍旗は、すぐ後ろ（自陣の奥側）の味方の駒と同じ強さ
function flagAs(s, i) {
  const pc = s.board[i];
  const [r, c] = rc(i);
  const back = at(r + (pc.o === 0 ? 1 : -1), c);
  const bp = back >= 0 ? s.board[canon(back)] : null;
  return bp && bp.o === pc.o && bp.p !== 'GK' ? bp.p : null;
}

function randomSetup(seat, rng) {
  for (;;) {
    const cells = shuffle(homeCells(seat), rng);
    const map = {};
    SET.forEach((p, k) => (map[cells[k]] = p));
    if (validSetup(seat, map)) return map;
  }
}
function validSetup(seat, map) {
  for (const [i, p] of Object.entries(map)) {
    if ((p === 'JR' || p === 'GK') && isGate(seat, +i)) return false;
    if (p === 'GK' && rc(+i)[0] === (seat === 0 ? H - 1 : 0)) return false;
  }
  return true;
}

export default {
  id: 'gunjin',
  name: '軍人将棋',
  tint: '#CFDCCB',
  board: true,
  desc: '駒を伏せて並べ、ぶつかったら審判（サイト）が強さで勝ち負けを決めます。大将〜少佐で相手の総司令部を占領したら勝ち。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: true,
  options: [],
  note: '飛行機は縦にいくつでも飛び越えて進めます（川も越えられる）。工兵は縦横にいくつでも、タンク・騎兵は縦に2マスまで。地雷と軍旗は動けません。',

  setup(players, opt, rng = Math.random) {
    const board = Array(W * H).fill(null);
    for (const seat of [0, 1]) for (const [i, p] of Object.entries(randomSetup(seat, rng))) board[i] = { o: seat, p };
    return {
      game: 'gunjin', players: clone(players), board, phase: 'setup', ready: [false, false], turn: Math.floor(rng() * 2),
      last: null, quiet: 0, lost: [[], []], winner: -1, reason: '', plies: 0,
    };
  },

  act(s, seat, a, rng = Math.random) {
    if (s.phase === 'setup') {
      if (a.t === 'shuffle') {
        if (s.ready[seat]) return { err: '準備ずみです' };
        for (const i of homeCells(seat)) s.board[i] = null;
        for (const [i, p] of Object.entries(randomSetup(seat, rng))) s.board[i] = { o: seat, p };
        return { ok: true, sound: 'deal' };
      }
      if (a.t === 'swap') {
        if (s.ready[seat]) return { err: '準備ずみです' };
        const x = canon(a.a), y = canon(a.b);
        if (!s.board[x] || !s.board[y] || s.board[x].o !== seat || s.board[y].o !== seat || x === y) return { err: '自分の駒を2つ選んでください' };
        const map = {};
        homeCells(seat).forEach(i => (map[i] = s.board[i].p));
        [map[x], map[y]] = [map[y], map[x]];
        if (!validSetup(seat, map)) return { err: '地雷・軍旗は突入口に置けず、軍旗はいちばん奥の段に置けません' };
        [s.board[x], s.board[y]] = [s.board[y], s.board[x]];
        return { ok: true, sound: 'flip' };
      }
      if (a.t === 'ready') {
        s.ready[seat] = true;
        if (s.ready.every(Boolean)) s.phase = 'play';
        return { ok: true, sound: 'match' };
      }
      return { err: '今は並べる時間です' };
    }
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (a.t === 'resign') return this._end(s, 1 - seat, '降参');
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const to = canon(a.to);
    const m = moves(s, seat).find(x => x.from === a.from && x.to === to);
    if (!m) return { err: 'そこには動かせません' };
    const me = s.board[m.from];
    const tgt = s.board[to];
    let battle = null;
    s.board[m.from] = null;
    if (tgt) {
      const defP = tgt.p === 'GK' ? flagAs(s, to) : tgt.p;
      const r = defP ? fight(me.p, defP) : 1;
      battle = r > 0 ? 'win' : r < 0 ? 'lose' : 'draw';
      if (r > 0) { s.lost[tgt.o].push(tgt.p); s.board[to] = me; }
      else if (r < 0) { s.lost[seat].push(me.p); }
      else { s.lost[tgt.o].push(tgt.p); s.lost[seat].push(me.p); s.board[to] = null; }
      s.quiet = 0;
    } else { s.board[to] = me; s.quiet++; }
    s.plies++;
    s.last = { seat, from: m.from, to, battle, attacker: me.p, defender: tgt ? tgt.p : null };
    // 占領
    if (to === HQ[1 - seat] && s.board[to] && s.board[to].o === seat && canOccupy(s.board[to].p)) return this._end(s, seat, '総司令部を占領');
    s.turn = 1 - seat;
    if (!moves(s, s.turn).length) return this._end(s, seat, '相手の動ける駒がなくなりました');
    if (s.quiet >= 80) return this._end(s, -1, '80手ぶつからずに引き分け');
    return { ok: true, sound: battle ? 'match' : 'flip' };
  },

  _end(s, w, reason) {
    s.phase = 'over'; s.winner = w; s.reason = reason;
    s.result = w < 0 ? [1, 1] : [w === 0 ? 1 : 2, w === 1 ? 1 : 2];
    return { ok: true, sound: 'win' };
  },

  auto(s) {
    if (s.phase === 'setup') {
      const i = [0, 1].find(k => s.players[k].cpu && !s.ready[k]);
      return i != null ? { delay: 400, seat: i, action: { t: 'ready' } } : null;
    }
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 700, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const ms = moves(s, seat);
    const enemyHQ = HQ[1 - seat];
    const [hr] = rc(enemyHQ);
    let best = ms[0], bv = -Infinity;
    for (const m of ms) {
      const p = s.board[m.from].p;
      const tgt = s.board[m.to];
      let v = rng() * (lv === 'easy' ? 6 : 2);
      const [r1] = rc(m.from), [r2] = rc(m.to);
      v += (Math.abs(r1 - hr) - Math.abs(r2 - hr)) * (lv === 'easy' ? 0.3 : 0.8);
      if (m.to === enemyHQ && !tgt && canOccupy(p)) v += 1000;
      if (tgt) {
        v += 4 - VAL[p] * 0.45;
        if (p === 'T1') v -= 3; // スパイが怖い
        if (lv === 'hard' && p === 'HK') v += 2;
        if (m.to === enemyHQ && canOccupy(p)) v += 30;
      }
      // 自分の総司令部を空けすぎない
      if (m.from === HQ[seat]) v -= 2;
      if (v > bv) { bv = v; best = m; }
    }
    return { t: 'move', from: best.from, to: best.to };
  },

  view(s, seat) {
    const v = clone(s);
    const open = s.phase === 'over';
    v.board = s.board.map(pc => (pc && (pc.o === seat || open) ? pc : pc ? { o: pc.o, p: null } : null));
    v.lost = s.lost.map((l, i) => (i === seat || open ? l : l.length));
    if (v.last && !open) {
      // 審判は勝ち負けだけ伝える（相手の駒の名前は言わない）
      if (v.last.seat === seat) v.last.defender = null; else v.last.attacker = null;
    }
    v.myMoves = s.phase === 'play' && s.turn === seat ? moves(s, seat) : [];
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : s.phase === 'setup' ? s.ready.indexOf(false) : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (s.phase === 'setup' ? (s.ready[i] ? '準備OK' : '並べ中') : `残り${23 - (Array.isArray(s.lost[i]) ? s.lost[i].length : s.lost[i])}`),
};
