// 神経衰弱（ふつう／ダブル）
// ふつう：数字が同じならペア
// ダブル：トランプ2組を使い、数字と絵柄（マーク）がまったく同じカードだけがペア
import { SUITS, shuffle, rankOf, rankByScore, clone } from './cards.js';

const MEMORY_RATE = { easy: 0.3, normal: 0.65, hard: 0.95 };

export default {
  id: 'memory',
  name: '神経衰弱',
  tint: '#FFE27A',
  desc: '2枚めくって同じならペア。「ダブル」は数字と絵柄の両方がそろわないとペアになりません。',
  minPlayers: 1,
  maxPlayers: 4,
  cpu: true,
  hidden: false, // 手札がないので、1台で遊ぶときも画面を隠す必要なし
  options: [
    { key: 'mode', label: 'ルール', type: 'select', default: 'double',
      choices: [['normal', 'ふつう（数字だけ）'], ['double', 'ダブル（数字＋絵柄）']] },
    { key: 'count', label: '枚数', type: 'select', default: 24,
      choices: [[12, '12枚'], [16, '16枚'], [24, '24枚'], [36, '36枚'], [52, '52枚']],
      // ダブルはトランプ2組なので、全部使うと104枚
      choicesFor: o => (o.mode === 'double'
        ? [[16, '16枚'], [24, '24枚'], [36, '36枚'], [52, '52枚'], [104, '104枚（2組ぜんぶ）']]
        : [[12, '12枚'], [16, '16枚'], [24, '24枚'], [36, '36枚'], [52, '52枚（1組ぜんぶ）']]) },
  ],

  setup(players, opt, rng = Math.random) {
    const double = opt.mode === 'double';
    const pairs = Math.max(2, Math.min(double ? 52 : 26, Math.floor((+opt.count || 24) / 2)));
    const ranks = shuffle([...Array(13)].map((_, i) => i + 1), rng);
    const cards = [];
    if (double) {
      // トランプ2組。同じ数字の別の絵柄がまぎれるよう、数字ごとに絵柄の順番を決めて
      // 1周目は各数字から2つの絵柄、2周目で残り2つの絵柄を、それぞれ2枚ずつ入れる
      const suitOrder = ranks.map(() => shuffle([...SUITS], rng));
      for (let i = 0; cards.length < pairs * 2 && i < 26; i++) {
        const r = ranks[i % 13];
        const k = Math.floor(i / 13) * 2;
        for (const su of suitOrder[i % 13].slice(k, k + 2)) {
          if (cards.length < pairs * 2) cards.push(su + r, su + r);
        }
      }
    } else {
      // ふつう：数字ごとに「2枚組」を最大2組（4枚）まで作る
      const units = [];
      for (const r of ranks) {
        const s = shuffle([...SUITS], rng);
        units.push([s[0] + r, s[1] + r], [s[2] + r, s[3] + r]);
      }
      // 数字がなるべくばらけるよう、1周目は各数字1組ずつ
      const first = units.filter((_, i) => i % 2 === 0);
      const second = units.filter((_, i) => i % 2 === 1);
      for (const u of [...first, ...second].slice(0, pairs)) cards.push(...u);
    }
    shuffle(cards, rng);
    return {
      game: 'memory',
      players: clone(players),
      mode: opt.mode === 'double' ? 'double' : 'normal',
      board: cards.map(c => ({ c, open: false, by: -1 })),
      flipped: [],
      scores: players.map(() => 0),
      turn: Math.floor(rng() * players.length),
      phase: 'play',
      last: null,
      _mem: players.map(() => ({})), // CPUの記憶（ホストだけが持つ）
    };
  },

  isMatch(s, a, b) {
    const x = s.board[a].c, y = s.board[b].c;
    return s.mode === 'double' ? x === y : rankOf(x) === rankOf(y);
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'resolve') {
      if (s.phase !== 'show') return { err: 'not showing' };
      for (const i of s.flipped) s.board[i].open = false;
      s.flipped = [];
      s.turn = (s.turn + 1) % s.players.length;
      s.phase = 'play';
      return { ok: true };
    }
    if (a.t !== 'flip') return { err: 'unknown action' };
    if (s.phase !== 'play') return { err: 'まだめくれません' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const cell = s.board[a.i];
    if (!cell || cell.open || cell.by >= 0) return { err: 'そのカードはめくれません' };
    cell.open = true;
    s.flipped.push(a.i);
    // CPUが見たカードを覚える
    s.players.forEach((p, k) => {
      if (p.cpu && rng() < (MEMORY_RATE[p.level] ?? 0.65)) s._mem[k][a.i] = cell.c;
    });
    if (s.flipped.length < 2) return { ok: true, sound: 'flip' };
    const [x, y] = s.flipped;
    if (this.isMatch(s, x, y)) {
      s.board[x].by = s.board[y].by = seat;
      s.scores[seat]++;
      s.last = { seat, pair: true, cards: [x, y] };
      s.flipped = [];
      s._mem.forEach(m => { delete m[x]; delete m[y]; });
      if (s.board.every(b => b.by >= 0)) {
        s.phase = 'over';
        s.result = rankByScore(s.scores);
      }
      return { ok: true, sound: 'match' };
    }
    s.last = { seat, pair: false, cards: [x, y] };
    s.phase = 'show';
    return { ok: true, sound: 'flip' };
  },

  // 自動で進める処理（めくったカードを戻す、CPUの手番）
  auto(s, rng = Math.random) {
    if (s.phase === 'show') return { delay: 1400, seat: -1, action: { t: 'resolve' } };
    if (s.phase === 'play' && s.players[s.turn].cpu) {
      return { delay: s.flipped.length ? 700 : 900, seat: s.turn, action: this.cpu(s, s.turn, rng) };
    }
    return null;
  },

  cpu(s, seat, rng = Math.random) {
    const mem = s._mem[seat] || {};
    const live = s.board.map((b, i) => i).filter(i => !s.board[i].open && s.board[i].by < 0);
    const same = (c1, c2) => (s.mode === 'double' ? c1 === c2 : rankOf(c1) === rankOf(c2));
    const known = Object.entries(mem).map(([i, c]) => [+i, c]).filter(([i]) => live.includes(i));
    if (s.flipped.length === 1) {
      const c0 = s.board[s.flipped[0]].c;
      const hit = known.find(([i, c]) => same(c, c0));
      if (hit) return { t: 'flip', i: hit[0] };
      const unknown = live.filter(i => !(i in mem));
      return { t: 'flip', i: (unknown.length ? unknown : live)[Math.floor(rng() * (unknown.length || live.length))] };
    }
    for (let a = 0; a < known.length; a++) {
      for (let b = a + 1; b < known.length; b++) {
        if (same(known[a][1], known[b][1])) return { t: 'flip', i: known[a][0] };
      }
    }
    const unknown = live.filter(i => !(i in mem));
    const pool = unknown.length ? unknown : live;
    return { t: 'flip', i: pool[Math.floor(rng() * pool.length)] };
  },

  view(s) {
    const v = clone(s);
    delete v._mem;
    v.board = v.board.map(b => (b.open || b.by >= 0 ? b : { c: null, open: false, by: -1 }));
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.scores[i]}ペア`,
};
