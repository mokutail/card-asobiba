// スピード（2人・早い者勝ち）
// 場の2つの山のどちらかに、数字が1つとなり（KとAもつながる）のカードをどんどん出す。
// 2人とも出せなくなったら、同時に自分の山から1枚ずつめくって再開。先に全部出した人の勝ち。
import { makeDeck, shuffle, rankOf, suitOf, clone } from './cards.js';

const SPEED = { easy: 1900, normal: 1150, hard: 700 };

export default {
  id: 'speed',
  name: 'スピード',
  tint: '#FFF3A6',
  desc: '2人で同時にカードを出し合う早い者勝ちのゲーム。場の山と数字がとなりのカードを、どんどん出していきます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: false,
  realtime: true,
  options: [],

  setup(players, opt, rng = Math.random) {
    const all = makeDeck(0);
    const decks = [
      shuffle(all.filter(c => ['H', 'D'].includes(suitOf(c))), rng),
      shuffle(all.filter(c => ['S', 'C'].includes(suitOf(c))), rng),
    ];
    const s = {
      game: 'speed', players: clone(players), decks, fields: decks.map(d => d.splice(0, 4)),
      piles: [[], []], phase: 'stuck', ready: [false, false], winner: -1, last: null, cpuNext: [0, 0], seq: 0,
    };
    return s;
  },

  fits(a, b) {
    if (!a || !b) return false;
    const d = Math.abs(rankOf(a) - rankOf(b));
    return d === 1 || d === 12;
  },
  top: (s, p) => s.piles[p][s.piles[p].length - 1],
  canAny(s, seat) {
    return s.fields[seat].some(c => c && (this.fits(c, this.top(s, 0)) || this.fits(c, this.top(s, 1))));
  },
  left: (s, seat) => s.decks[seat].length + s.fields[seat].filter(Boolean).length,

  _flip(s) {
    for (const seat of [0, 1]) {
      let c = s.decks[seat].shift();
      if (!c) {
        const k = s.fields[seat].findIndex(Boolean);
        if (k >= 0) { c = s.fields[seat][k]; s.fields[seat][k] = null; }
      }
      if (c) s.piles[seat].push(c);
    }
    s.ready = [false, false];
    s.phase = 'play';
    const now = Date.now();
    s.players.forEach((p, i) => { if (p.cpu) s.cpuNext[i] = now + SPEED[p.level || 'normal'] * 1.2; });
    this._check(s);
  },

  _check(s) {
    for (const seat of [0, 1]) {
      if (!this.left(s, seat)) {
        s.phase = 'over';
        s.winner = seat;
        s.result = [seat === 0 ? 1 : 2, seat === 1 ? 1 : 2];
        return;
      }
    }
    if (s.phase === 'play' && !this.canAny(s, 0) && !this.canAny(s, 1)) {
      s.phase = 'stuck';
      s.ready = [false, false];
    }
  },

  act(s, seat, a) {
    if (s.phase === 'over') return { err: 'ゲームは終わっています' };
    if (a.t === 'flip') {
      if (s.phase !== 'stuck') return { err: 'まだ出せるカードがあります' };
      s.ready[seat] = true;
      if (s.ready.every(Boolean)) this._flip(s);
      return { ok: true, sound: s.phase === 'play' ? 'flip' : null };
    }
    if (a.t !== 'play') return { err: 'unknown action' };
    if (s.phase !== 'play') return { err: '山をめくってください' };
    const c = s.fields[seat][a.i];
    if (!c || !this.fits(c, this.top(s, a.p))) return { err: 'そのカードは出せません', quiet: true };
    s.piles[a.p].push(c);
    s.fields[seat][a.i] = s.decks[seat].shift() || null;
    s.seq++;
    s.last = { seat, c, p: a.p, id: s.seq };
    if (s.players[seat].cpu) s.cpuNext[seat] = Date.now() + SPEED[s.players[seat].level || 'normal'];
    this._check(s);
    return { ok: true, sound: 'flip' };
  },

  auto(s, rng = Math.random) {
    if (s.phase === 'over') return null;
    const cpus = s.players.map((p, i) => (p.cpu ? i : -1)).filter(i => i >= 0);
    if (!cpus.length) return null;
    if (s.phase === 'stuck') {
      const i = cpus.find(k => !s.ready[k]);
      return i === undefined ? null : { delay: 700, seat: i, action: { t: 'flip' } };
    }
    const now = Date.now();
    let best = null;
    for (const i of cpus) {
      const act = this.cpu(s, i, rng);
      if (!act) continue;
      const delay = Math.max(60, (s.cpuNext[i] || 0) - now);
      if (!best || delay < best.delay) best = { delay, seat: i, action: act };
    }
    return best;
  },

  cpu(s, seat) {
    for (let i = 0; i < 4; i++) {
      const c = s.fields[seat][i];
      for (const p of [0, 1]) if (c && this.fits(c, this.top(s, p))) return { t: 'play', i, p };
    }
    return null;
  },

  view(s) {
    const v = clone(s);
    v.deckCounts = s.decks.map(d => d.length);
    delete v.decks;
    v.tops = [this.top(s, 0) || null, this.top(s, 1) || null];
    v.pileCounts = s.piles.map(p => p.length);
    delete v.piles;
    return v;
  },

  turnSeat: () => -1,
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `残り${(s.deckCounts ? s.deckCounts[i] : s.decks[i].length) + s.fields[i].filter(Boolean).length}枚`,
};
