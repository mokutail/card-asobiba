// バックギャモン（2人）。席0は白（24→1へ進む）、席1は紺（1→24へ進む）
// 盤 pts[0..23]：正の数は席0のコマ、負の数は席1のコマ。pts[0] が席0のゴール側（1の点）
// 計算は「自分から見た位置 p（0〜23、24はバー）」で行う
import { clone } from './cards.js';

const idx = (seat, p) => (seat === 0 ? p : 23 - p); // 自分から見た位置 → 盤の位置
const mine = (s, seat, p) => { const v = s.pts[idx(seat, p)]; return seat === 0 ? Math.max(v, 0) : Math.max(-v, 0); };
const theirs = (s, seat, p) => { const v = s.pts[idx(seat, p)]; return seat === 0 ? Math.max(-v, 0) : Math.max(v, 0); };
const addAt = (s, seat, p, n) => { s.pts[idx(seat, p)] += seat === 0 ? n : -n; };

const allHome = (s, seat) => { if (s.bar[seat]) return false; for (let p = 6; p < 24; p++) if (mine(s, seat, p)) return false; return true; };

// 1歩（1つのサイコロ）で動かせる手
function stepMoves(s, seat, die) {
  const out = [];
  const froms = s.bar[seat] ? [24] : [...Array(24).keys()].filter(p => mine(s, seat, p));
  const home = allHome(s, seat);
  for (const from of froms) {
    const to = from - die;
    if (to >= 0) {
      if (theirs(s, seat, to) >= 2) continue;
      out.push({ from, to, die });
    } else if (home) {
      if (to === -1) out.push({ from, to: -1, die });
      else {
        // 大きい目で上がれるのは、それより奥にコマがないときだけ
        let higher = false;
        for (let p = from + 1; p < 6; p++) if (mine(s, seat, p)) { higher = true; break; }
        if (!higher) out.push({ from, to: -1, die });
      }
    }
  }
  return out;
}

function applyStep(s, seat, m) {
  const n = { pts: s.pts.slice(), bar: s.bar.slice(), off: s.off.slice() };
  if (m.from === 24) n.bar[seat]--; else addAt(n, seat, m.from, -1);
  let hit = false;
  if (m.to < 0) n.off[seat]++;
  else {
    if (theirs(n, seat, m.to) === 1) { n.pts[idx(seat, m.to)] = 0; n.bar[1 - seat]++; hit = true; }
    addAt(n, seat, m.to, 1);
  }
  return { ...n, hit };
}

// 残りのサイコロで作れる手順をすべて（最長のものだけ）
function sequences(s, seat, dice) {
  const res = [];
  const rec = (st, ds, path) => {
    let any = false;
    const tried = new Set();
    for (let k = 0; k < ds.length; k++) {
      if (tried.has(ds[k])) continue;
      tried.add(ds[k]);
      for (const m of stepMoves(st, seat, ds[k])) {
        any = true;
        rec(applyStep(st, seat, m), ds.filter((_, j) => j !== k), [...path, m]);
      }
    }
    if (!any) res.push({ path, st });
  };
  rec(s, dice, []);
  const max = Math.max(...res.map(r => r.path.length));
  let best = res.filter(r => r.path.length === max);
  // 1つしか使えず、どちらの目でも使えるなら大きい目を使う
  if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(...dice);
    if (best.some(r => r.path[0].die === big)) best = best.filter(r => r.path[0].die === big);
  }
  return best;
}

export function stepsNow(s) {
  if (s.phase !== 'move') return [];
  const seqs = sequences(s, s.turn, s.dice);
  if (!seqs[0].path.length) return [];
  const seen = new Set(), out = [];
  for (const q of seqs) { const m = q.path[0]; const k = `${m.from},${m.to},${m.die}`; if (!seen.has(k)) { seen.add(k); out.push(m); } }
  return out;
}

function pip(s, seat) { let t = s.bar[seat] * 25; for (let p = 0; p < 24; p++) t += mine(s, seat, p) * (p + 1); return t; }

// CPU用の盤面評価（自分から見て）
function evaluate(st, seat) {
  const opp = 1 - seat;
  let v = (pip(st, opp) - pip(st, seat)) * 1.0 + st.off[seat] * 4;
  v += st.bar[opp] * 12 - st.bar[seat] * 12;
  // 相手のコマ（自分から見て手前側にあるもの）に届くひとりぼっちのコマは危ない
  const oppAt = [];
  for (let p = 0; p < 24; p++) if (theirs(st, seat, p)) oppAt.push(p);
  if (st.bar[opp]) oppAt.push(-1);
  for (let p = 0; p < 24; p++) {
    const n = mine(st, seat, p);
    if (n === 1) {
      const d = oppAt.filter(x => x < p).map(x => p - x);
      if (d.length) v -= Math.min(...d) <= 6 ? 9 + (23 - p) * 0.3 : 4;
    }
    if (n >= 2) v += p < 6 ? 5 : p < 12 ? 3 : 1;
  }
  return v;
}

const rollDie = rng => 1 + Math.floor(rng() * 6);

export default {
  id: 'backgammon',
  name: 'バックギャモン',
  tint: '#EFC4BB',
  board: true,
  desc: 'サイコロの目だけコマを進め、15個全部を先にゴールさせたら勝ち。相手のひとりぼっちのコマに止まると、ふりだしに戻せます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  options: [
    { key: 'match', label: '勝負', type: 'select', default: 1, choices: [[1, '1ゲーム'], [3, '3点先取'], [5, '5点先取']] },
  ],
  note: '相手のコマを1つもゴールさせずに勝つと2点（ギャモン）、さらに相手のコマがバーかこちらの陣地に残っていると3点（バックギャモン）です。',

  setup(players, opt, rng = Math.random) {
    const s = { game: 'backgammon', players: clone(players), match: +opt.match || 1, score: [0, 0], game_no: 0, phase: 'roll', history: [] };
    this._newGame(s, rng);
    return s;
  },

  _newGame(s, rng = Math.random) {
    s.pts = Array(24).fill(0);
    const put = (seat, point, n) => { s.pts[idx(seat, point - 1)] += seat === 0 ? n : -n; };
    for (const seat of [0, 1]) { put(seat, 24, 2); put(seat, 13, 5); put(seat, 8, 3); put(seat, 6, 5); }
    s.bar = [0, 0]; s.off = [0, 0];
    // 最初はお互いに1つずつ振り、大きい方がその2つの目で始める
    let a, b;
    do { a = rollDie(rng); b = rollDie(rng); } while (a === b);
    s.opening = [a, b];
    s.turn = a > b ? 0 : 1;
    s.dice = [a, b];
    s.rolled = [a, b];
    s.phase = 'move';
    s.game_no++;
    s.last = null;
    s.gameResult = null;
    this._checkStuck(s);
  },

  _checkStuck(s) {
    if (s.phase === 'move' && !stepsNow(s).length) {
      s.last = { seat: s.turn, stuck: true, dice: s.rolled };
      s.turn = 1 - s.turn; s.phase = 'roll'; s.dice = [];
    }
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'next' && s.phase === 'gameEnd') {
      if (s.score.some(x => x >= s.match)) return { err: '終わっています' };
      this._newGame(s, rng);
      return { ok: true, sound: 'deal' };
    }
    if (s.phase === 'over' || s.phase === 'gameEnd') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    if (a.t === 'roll') {
      if (s.phase !== 'roll') return { err: 'もう振りました' };
      const d1 = rollDie(rng), d2 = rollDie(rng);
      s.rolled = [d1, d2];
      s.dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
      s.phase = 'move';
      s.last = { seat, roll: s.rolled };
      this._checkStuck(s);
      return { ok: true, sound: 'deal' };
    }
    if (a.t === 'step') {
      if (s.phase !== 'move') return { err: '先にサイコロを振ってください' };
      const m = stepsNow(s).find(x => x.from === a.from && x.to === a.to && (a.die == null || x.die === a.die));
      if (!m) return { err: 'そこには動かせません' };
      const n = applyStep(s, seat, m);
      s.pts = n.pts; s.bar = n.bar; s.off = n.off;
      s.dice.splice(s.dice.indexOf(m.die), 1);
      s.last = { seat, from: m.from === 24 ? 24 : idx(seat, m.from), to: m.to < 0 ? -1 : idx(seat, m.to), hit: n.hit };
      if (s.off[seat] === 15) return this._win(s, seat);
      if (!s.dice.length || !stepsNow(s).length) { s.turn = 1 - seat; s.phase = 'roll'; s.dice = []; }
      return { ok: true, sound: n.hit ? 'match' : 'flip' };
    }
    return { err: 'unknown action' };
  },

  _win(s, seat) {
    const opp = 1 - seat;
    let pts = 1, kind = '';
    if (s.off[opp] === 0) {
      pts = 2; kind = 'ギャモン';
      let back = s.bar[opp] > 0;
      for (let p = 18; p < 24; p++) if (mine(s, opp, p)) back = true; // 相手から見て奥＝こちらの陣地
      if (back) { pts = 3; kind = 'バックギャモン'; }
    }
    s.score[seat] += pts;
    s.gameResult = { winner: seat, pts, kind };
    s.history.push(s.gameResult);
    if (s.score[seat] >= s.match) {
      s.phase = 'over';
      s.winner = seat;
      s.result = [seat === 0 ? 1 : 2, seat === 1 ? 1 : 2];
    } else s.phase = 'gameEnd';
    return { ok: true, sound: 'win' };
  },

  auto(s) {
    if (s.phase === 'gameEnd') return { delay: 3500, seat: s.gameResult.winner, action: { t: 'next' } };
    if (s.phase === 'over' || !s.players[s.turn].cpu) return null;
    return { delay: s.phase === 'roll' ? 700 : 650, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    if (s.phase === 'roll') return { t: 'roll' };
    const lv = s.players[seat].level || 'normal';
    const seqs = sequences(s, seat, s.dice);
    let best = seqs[0];
    if (lv === 'easy') best = seqs[Math.floor(rng() * seqs.length)];
    else {
      let bv = -Infinity;
      for (const q of seqs) {
        const v = evaluate(q.st, seat) + rng() * (lv === 'hard' ? 0.2 : 3);
        if (v > bv) { bv = v; best = q; }
      }
    }
    const m = best.path[0];
    return { t: 'step', from: m.from, to: m.to, die: m.die };
  },

  view(s) { return clone(s); },
  turnSeat: s => (s.phase === 'roll' || s.phase === 'move' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${i === 0 ? '白' : '紺'} ${s.match > 1 ? s.score[i] + '点・' : ''}ゴール${s.off[i]}`,
  pip,
  idx,
};
