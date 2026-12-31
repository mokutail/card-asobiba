// ババ抜き
import { makeDeck, shuffle, rankOf, clone } from './cards.js';

function removePairs(hand) {
  const byRank = {};
  const out = [], discarded = [];
  for (const c of hand) {
    const r = rankOf(c);
    if (r && byRank[r] !== undefined) {
      discarded.push(out[byRank[r]], c);
      out[byRank[r]] = null;
      delete byRank[r];
    } else {
      if (r) byRank[r] = out.length;
      out.push(c);
    }
  }
  return { hand: out.filter(Boolean), discarded };
}

export default {
  id: 'oldmaid',
  name: 'ババ抜き',
  tint: '#E2D9FF',
  desc: '隣の人からカードを1枚引き、同じ数字がそろったら捨てます。最後にジョーカーを持っていた人の負け。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(1), rng);
    const n = players.length;
    const start = Math.floor(rng() * n);
    const hands = players.map(() => []);
    deck.forEach((c, i) => hands[(start + i) % n].push(c));
    const s = {
      game: 'oldmaid',
      players: clone(players),
      hands: [],
      discards: [],
      finished: [], // 上がった順
      ranks: players.map(() => 0),
      turn: start,
      phase: 'play',
      last: null,
    };
    hands.forEach((h, i) => {
      const r = removePairs(h);
      s.hands[i] = shuffle(r.hand, rng);
      s.discards.push(...r.discarded);
    });
    players.forEach((_, i) => { if (!s.hands[i].length) this._finish(s, i); });
    this._checkOver(s);
    if (s.phase === 'play' && !this._active(s, s.turn)) s.turn = this._next(s, s.turn);
    return s;
  },

  _active: (s, i) => s.hands[i].length > 0 && !s.ranks[i],
  _next(s, i) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (this._active(s, j)) return j;
    }
    return i;
  },
  _finish(s, i) {
    if (s.ranks[i]) return;
    s.finished.push(i);
    s.ranks[i] = s.finished.length;
  },
  _checkOver(s) {
    const left = s.players.map((_, i) => i).filter(i => this._active(s, i));
    if (left.length <= 1) {
      for (const i of left) this._finish(s, i);
      s.players.forEach((_, i) => { if (!s.ranks[i]) this._finish(s, i); });
      s.phase = 'over';
      s.loser = left[0] ?? -1;
    }
  },
  target(s) { return this._next(s, s.turn); },

  act(s, seat, a, rng = Math.random) {
    if (a.t !== 'draw') return { err: 'unknown action' };
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const from = this.target(s);
    const th = s.hands[from];
    const k = Math.max(0, Math.min(th.length - 1, a.k | 0));
    const card = th.splice(k, 1)[0];
    const me = s.hands[seat];
    const r = rankOf(card);
    const j = r ? me.findIndex(c => rankOf(c) === r) : -1;
    let pair = null;
    if (j >= 0) {
      pair = [me.splice(j, 1)[0], card];
      s.discards.push(...pair);
    } else {
      me.push(card);
      shuffle(me, rng);
    }
    s.last = { seat, from, card, pair, id: (s.last?.id || 0) + 1 };
    if (!me.length) this._finish(s, seat);
    if (!th.length) this._finish(s, from);
    this._checkOver(s);
    if (s.phase === 'play') s.turn = this._next(s, seat);
    return { ok: true, sound: pair ? 'match' : 'flip' };
  },

  auto(s, rng = Math.random) {
    if (s.phase === 'play' && s.players[s.turn].cpu) {
      const n = s.hands[this.target(s)].length;
      return { delay: 1000, seat: s.turn, action: { t: 'draw', k: Math.floor(rng() * n) } };
    }
    return null;
  },

  view(s, seat) {
    const v = clone(s);
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat ? h : null));
    v.target = s.phase === 'play' ? this.target(s) : -1;
    // 引いたカードが見えるのは、引いた人と引かれた人だけ（ペアで捨てたときは全員に見える）
    if (v.last && !v.last.pair && seat !== v.last.seat && seat !== v.last.from) v.last.card = null;
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.ranks,
  scoreText: (s, i) => (s.ranks[i] ? `${s.ranks[i]}位` : `残り${s.counts ? s.counts[i] : s.hands[i].length}枚`),
};
