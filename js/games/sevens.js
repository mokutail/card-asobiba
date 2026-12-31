// 七並べ
import { makeDeck, shuffle, suitOf, rankOf, SUITS, clone } from './cards.js';

export default {
  id: 'sevens',
  name: '七並べ',
  tint: '#F0CFC2',
  desc: '7を中心に、となりの数字を順番に出していきます。出せないときはパス。パスを使い切ると脱落です。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [
    { key: 'passes', label: 'パスできる回数', type: 'select', default: 3,
      choices: [[1, '1回'], [2, '2回'], [3, '3回'], [5, '5回']] },
  ],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(0), rng);
    const n = players.length;
    const hands = players.map(() => []);
    deck.forEach((c, i) => hands[i % n].push(c));
    const table = {};
    for (const su of SUITS) table[su] = Array(14).fill(false);
    let start = 0;
    hands.forEach((h, i) => {
      if (h.includes('D7')) start = i;
      for (const su of SUITS) {
        const k = h.indexOf(su + 7);
        if (k >= 0) { h.splice(k, 1); table[su][7] = true; }
      }
    });
    const s = {
      game: 'sevens',
      players: clone(players),
      hands,
      table,
      passes: players.map(() => +opt.passes || 3),
      out: players.map(() => false),
      finished: [],
      busted: [],
      ranks: players.map(() => 0),
      turn: start,
      phase: 'play',
      last: null,
    };
    hands.forEach((h, i) => { if (!h.length) this._done(s, i); });
    this._checkOver(s);
    return s;
  },

  canPlay(s, c) {
    const su = suitOf(c), r = rankOf(c), row = s.table[su];
    return !row[r] && ((r > 1 && row[r - 1]) || (r < 13 && row[r + 1]));
  },
  playable(s, seat) { return s.hands[seat].filter(c => this.canPlay(s, c)); },
  _active: (s, i) => !s.ranks[i],
  _next(s, i) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (s.ranks[j] === 0) return j;
    }
    return i;
  },
  _done(s, i) {
    if (s.ranks[i]) return;
    s.finished.push(i);
    s.ranks[i] = s.finished.length;
  },
  _checkOver(s) {
    const n = s.players.length;
    const left = s.players.map((_, i) => i).filter(i => !s.ranks[i]);
    if (left.length <= 1) {
      for (const i of left) this._done(s, i);
      // 脱落した人は、後から脱落した人ほど上の順位
      const bust = [...s.busted].reverse();
      bust.forEach((i, k) => { s.ranks[i] = n - bust.length + 1 + k; });
      s.phase = 'over';
    }
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const hand = s.hands[seat];
    if (a.t === 'play') {
      const k = hand.indexOf(a.c);
      if (k < 0 || !this.canPlay(s, a.c)) return { err: 'そのカードは出せません' };
      hand.splice(k, 1);
      s.table[suitOf(a.c)][rankOf(a.c)] = true;
      s.last = { seat, t: 'play', c: a.c };
      if (!hand.length) this._done(s, seat);
    } else if (a.t === 'pass') {
      const can = this.playable(s, seat).length > 0;
      if (s.passes[seat] > 0) {
        s.passes[seat]--;
        s.last = { seat, t: 'pass' };
      } else if (can) {
        return { err: 'もうパスできません。カードを出してください' };
      } else {
        // パスを使い切って出せない → 脱落。手札は場に置く
        for (const c of hand) s.table[suitOf(c)][rankOf(c)] = true;
        s.hands[seat] = [];
        s.out[seat] = true;
        s.busted.push(seat);
        s.ranks[seat] = -1; // 仮（終了時に確定）
        s.last = { seat, t: 'bust' };
      }
    } else return { err: 'unknown action' };
    this._checkOver(s);
    if (s.phase === 'play') s.turn = this._next(s, seat);
    return { ok: true, sound: a.t === 'play' ? 'flip' : 'pass' };
  },

  auto(s, rng = Math.random) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 900, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const p = s.players[seat];
    const opts = this.playable(s, seat);
    if (!opts.length) return { t: 'pass' };
    if (p.level === 'easy') return { t: 'play', c: opts[Math.floor(rng() * opts.length)] };
    const hand = s.hands[seat];
    // 出した先に自分のカードが多い向きを優先し、他人を助けるだけの手は後回し
    const value = c => {
      const su = suitOf(c), r = rankOf(c);
      const dir = r < 7 ? -1 : 1;
      let mine = 0;
      for (let x = r + dir; x >= 1 && x <= 13; x += dir) if (hand.includes(su + x)) mine++;
      const edge = (r === 1 || r === 13) ? 1 : 0;
      return mine * 2 + edge + rng() * 0.5;
    };
    opts.sort((a, b) => value(b) - value(a));
    // 強いCPUは、自分に得がない手しかなくパスが残っていればパスでしのぐ
    if (p.level === 'hard' && value(opts[0]) < 1 && s.passes[seat] > 1) return { t: 'pass' };
    return { t: 'play', c: opts[0] };
  },

  view(s, seat) {
    const v = clone(s);
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat ? h : null));
    v.playable = seat >= 0 && s.hands[seat] ? this.playable(s, seat) : [];
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.ranks,
  scoreText: (s, i) => (s.out[i] ? '脱落' : s.ranks[i] > 0 && s.phase !== 'over' ? `${s.ranks[i]}位` :
    s.phase === 'over' ? `${s.ranks[i]}位` : `残り${s.counts ? s.counts[i] : s.hands[i].length}枚・パス${s.passes[i]}`),
};
