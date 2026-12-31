// 大富豪（大貧民）
// 強さ：3<4<…<K<A<2<ジョーカー（革命中は逆）
import { makeDeck, shuffle, suitOf, rankOf, clone } from './cards.js';

const V = c => (c === 'JK' ? 14 : ((rankOf(c) + 10) % 13) + 1); // 3→1 … K→11, A→12, 2→13
const TITLES = { 1: '大富豪', 2: '富豪' };
export const titleOf = (rank, n) => (rank === n ? '大貧民' : rank === n - 1 && n >= 4 ? '貧民' : TITLES[rank] || '平民');

export default {
  id: 'daifugo',
  name: '大富豪',
  tint: '#FFE9A8',
  desc: '場より強いカードを同じ枚数で出していき、早く手札をなくした人から上がり。革命・8切り・11バック・階段など、ルールを選べます。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [
    { key: 'jokers', label: 'ジョーカー', type: 'select', default: 1, choices: [[0, 'なし'], [1, '1枚'], [2, '2枚']] },
    { key: 'kakumei', label: '革命（4枚出しで強さが逆転）', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'eight', label: '8切り（8で場を流す）', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'jback', label: '11バック（Jで一時的に逆転）', type: 'select', default: 0, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'kaidan', label: '階段（同じマークの3枚以上の連番）', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'spade3', label: 'スペ3返し（♠3でジョーカー1枚に勝つ）', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
  ],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(+opt.jokers || 0), rng);
    const n = players.length;
    const hands = players.map(() => []);
    deck.forEach((c, i) => hands[i % n].push(c));
    const start = hands.findIndex(h => h.includes('D3'));
    return {
      game: 'daifugo', players: clone(players), hands,
      rule: { kakumei: +opt.kakumei !== 0, eight: +opt.eight !== 0, jback: +opt.jback === 1, kaidan: +opt.kaidan !== 0, spade3: +opt.spade3 !== 0 },
      field: null, passed: [], rev: false, jb: false, turn: start >= 0 ? start : 0,
      ranks: players.map(() => 0), finished: [], phase: 'play', last: null,
    };
  },

  // 出そうとしているカードの組み合わせを判定（場に勝てる形で返す）
  combo(s, cards, field = s.field) {
    if (!cards.length) return null;
    const jokers = cards.filter(c => c === 'JK').length;
    const real = cards.filter(c => c !== 'JK');
    const n = cards.length;
    const inv = s.rev !== s.jb;
    const beats = (a, b) => (inv ? a < b : a > b);
    // 同じ数字（ジョーカーは何にでもなれる）
    if (!real.length || real.every(c => V(c) === V(real[0]))) {
      const v = real.length ? V(real[0]) : (inv ? 0 : 14);
      const c = { type: 'set', n, v, cards, jokerOnly: !real.length };
      if (!field) return c;
      if (field.type !== 'set' || field.n !== n) return null;
      // スペ3返し：ジョーカー1枚に♠3を1枚
      if (s.rule.spade3 && n === 1 && field.jokerOnly && cards[0] === 'S3') return c;
      if (field.jokerOnly && n === 1) return null;
      if (c.jokerOnly) return c.v !== field.v ? c : null;
      return beats(v, field.v) ? c : null;
    }
    // 階段
    if (!s.rule.kaidan || n < 3) return null;
    if (real.some(c => suitOf(c) !== suitOf(real[0]))) return null;
    const vs = real.map(V).sort((a, b) => a - b);
    if (new Set(vs).size !== vs.length) return null;
    const options = [];
    for (let st = 1; st + n - 1 <= 13; st++) {
      if (vs[0] >= st && vs[vs.length - 1] <= st + n - 1) options.push(st);
    }
    if (!options.length) return null;
    const mk = st => ({ type: 'seq', n, v: st, cards });
    if (!field) return mk(options[0]);
    if (field.type !== 'seq' || field.n !== n) return null;
    const ok = options.filter(st => beats(st, field.v));
    if (!ok.length) return null;
    return mk(inv ? ok[ok.length - 1] : ok[0]);
  },

  _active(s, i) { return !s.ranks[i]; },
  _next(s, i) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (this._active(s, j)) return j; }
    return i;
  },
  _clear(s, leader) {
    s.field = null;
    s.passed = [];
    s.jb = false;
    s.turn = this._active(s, leader) ? leader : this._next(s, leader);
  },
  _finish(s, i) {
    s.finished.push(i);
    s.ranks[i] = s.finished.length;
    const left = s.players.map((_, k) => k).filter(k => !s.ranks[k]);
    if (left.length <= 1) {
      for (const k of left) { s.finished.push(k); s.ranks[k] = s.finished.length; }
      s.phase = 'over';
    }
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const hand = s.hands[seat];
    if (a.t === 'pass') {
      if (!s.field) return { err: '場が空なので、何か出してください' };
      s.passed.push(seat);
      s.last = { seat, t: 'pass' };
      const others = s.players.map((_, k) => k).filter(k => this._active(s, k) && k !== s.field.by);
      if (others.every(k => s.passed.includes(k))) {
        this._clear(s, s.field.by);
        s.last.cleared = true;
      } else s.turn = this._next(s, seat);
      return { ok: true, sound: 'pass' };
    }
    if (a.t !== 'play') return { err: 'unknown action' };
    const cards = a.cards || [];
    const tmp = [...hand];
    for (const c of cards) {
      const k = tmp.indexOf(c);
      if (k < 0) return { err: 'そのカードはありません' };
      tmp.splice(k, 1);
    }
    const cb = this.combo(s, cards);
    if (!cb) return { err: s.field ? '場より強い同じ形のカードを出してください' : 'その組み合わせは出せません' };
    s.hands[seat] = tmp;
    cb.by = seat;
    s.field = cb;
    s.passed = [];
    const ev = { seat, t: 'play', cards, type: cb.type };
    if (s.rule.kakumei && cb.n >= 4) { s.rev = !s.rev; ev.kakumei = true; }
    if (s.rule.jback && cards.some(c => c !== 'JK' && rankOf(c) === 11)) { s.jb = !s.jb; ev.jback = true; }
    const eight = s.rule.eight && cards.some(c => c !== 'JK' && rankOf(c) === 8);
    s.last = ev;
    if (!tmp.length) { this._finish(s, seat); ev.out = true; }
    if (s.phase === 'over') return { ok: true, sound: 'win' };
    if (eight) {
      ev.eight = true;
      this._clear(s, seat);
    } else if (!tmp.length) {
      // 上がった人のあと、ほかの全員がパスしたら流れる
      s.turn = this._next(s, seat);
      const others = s.players.map((_, k) => k).filter(k => this._active(s, k));
      if (!others.length) this._clear(s, seat);
    } else s.turn = this._next(s, seat);
    return { ok: true, sound: 'flip' };
  },

  // 出せる手をすべて挙げる（CPU用）
  moves(s, seat) {
    const hand = s.hands[seat];
    const out = [];
    const byV = {};
    hand.filter(c => c !== 'JK').forEach(c => (byV[V(c)] = byV[V(c)] || []).push(c));
    const jk = hand.filter(c => c === 'JK');
    const sizes = s.field ? [s.field.type === 'set' ? s.field.n : 0] : [1, 2, 3, 4];
    for (const n of sizes) {
      if (!n) continue;
      for (const cs of Object.values(byV)) {
        if (cs.length >= n) out.push(cs.slice(0, n));
        else if (cs.length + jk.length >= n && cs.length >= 1 && n >= 2) out.push([...cs, ...jk.slice(0, n - cs.length)]);
      }
      if (n === 1 && jk.length) out.push(['JK']);
    }
    if (s.rule.kaidan && (!s.field || s.field.type === 'seq')) {
      for (const su of ['S', 'H', 'D', 'C']) {
        const vs = hand.filter(c => c !== 'JK' && suitOf(c) === su).sort((a, b) => V(a) - V(b));
        for (let i = 0; i < vs.length; i++) {
          const run = [vs[i]];
          for (let j = i + 1; j < vs.length && V(vs[j]) === V(run[run.length - 1]) + 1; j++) run.push(vs[j]);
          const lens = s.field ? [s.field.n] : [3];
          for (const L of lens) if (run.length >= L) out.push(run.slice(0, L));
        }
      }
    }
    return out.map(cards => ({ cards, cb: this.combo(s, cards) })).filter(m => m.cb);
  },

  auto(s, rng = Math.random) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 1000, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const p = s.players[seat];
    const ms = this.moves(s, seat);
    if (!ms.length) return { t: 'pass' };
    const inv = s.rev !== s.jb;
    const strength = m => (inv ? 14 - m.cb.v : m.cb.v) + (m.cards.includes('JK') ? 20 : 0);
    if (p.level === 'easy') {
      if (s.field && rng() < 0.25) return { t: 'pass' };
      return { t: 'play', cards: ms[Math.floor(rng() * ms.length)].cards };
    }
    if (!s.field) {
      // 自分から出すときは、弱いカードを多めの枚数でまとめて出す
      const key = m => strength(m) - m.cards.length * 0.6;
      ms.sort((a, b) => key(a) - key(b));
      return { t: 'play', cards: ms[0].cards };
    }
    ms.sort((a, b) => strength(a) - strength(b));
    const m = ms[0];
    // 強いカードは、手札が多いうちはなるべく温存する
    if (p.level === 'hard' && strength(m) >= 12 && s.hands[seat].length > 4 && rng() < 0.6) return { t: 'pass' };
    return { t: 'play', cards: m.cards };
  },

  view(s, seat) {
    const v = clone(s);
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat ? h : null));
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.ranks,
  scoreText: (s, i) => (s.ranks[i] ? titleOf(s.ranks[i], s.players.length) : `${s.counts ? s.counts[i] : s.hands[i].length}枚`),
};
