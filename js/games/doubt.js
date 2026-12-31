// ダウト
// 決められた数字（A→2→…→K→A…）のカードとして、1〜4枚を裏向きで出す。うそでもいい。
// 怪しいと思ったら誰でも「ダウト！」。うそなら出した人が、本当なら言った人が場のカードを全部引き取る。
import { makeDeck, shuffle, rankOf, clone, RANK_LABEL } from './cards.js';

const WINDOW_HUMAN = 5000; // ダウトを言える時間
const WINDOW_CPU = 1300;

export default {
  id: 'doubt',
  name: 'ダウト',
  tint: '#C9E7FF',
  desc: '決められた数字のカードとして裏向きで出します。うそもOK。怪しいと思ったら「ダウト！」と言って見破りましょう。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(0), rng);
    const n = players.length;
    const hands = players.map(() => []);
    deck.forEach((c, i) => hands[i % n].push(c));
    return {
      game: 'doubt', players: clone(players), hands, pile: [], num: 1,
      turn: Math.floor(rng() * n), phase: 'play', claim: null, last: null, winner: -1, seq: 0,
    };
  },

  isPublicPhase: s => s.phase === 'window' || s.phase === 'reveal',

  _continue(s) {
    const c = s.claim;
    if (c && !s.hands[c.seat].length) {
      s.phase = 'over';
      s.winner = c.seat;
      const cnt = s.hands.map(h => h.length);
      s.result = cnt.map(x => 1 + cnt.filter(y => y < x).length);
      return;
    }
    s.num = (s.num % 13) + 1;
    s.turn = (s.turn + 1) % s.players.length;
    s.claim = null;
    s.phase = 'play';
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'play') {
      if (s.phase !== 'play' || seat !== s.turn) return { err: 'あなたの番ではありません' };
      const cards = a.cards || [];
      if (cards.length < 1 || cards.length > 4) return { err: '1〜4枚選んでください' };
      const h = [...s.hands[seat]];
      for (const c of cards) { const k = h.indexOf(c); if (k < 0) return { err: 'そのカードはありません' }; h.splice(k, 1); }
      s.hands[seat] = h;
      s.pile.push(...cards);
      s.seq++;
      s.claim = { seat, n: cards.length, num: s.num, cards, id: s.seq };
      s.phase = 'window';
      s.last = { t: 'play', seat, n: cards.length, num: s.num, id: s.seq };
      s._cpuDoubt = this._cpuDecide(s, rng);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'doubt') {
      if (s.phase !== 'window') return { err: 'いまはダウトできません' };
      if (seat === s.claim.seat) return { err: '自分にはダウトできません' };
      const c = s.claim;
      const lie = c.cards.some(x => rankOf(x) !== c.num);
      const loser = lie ? c.seat : seat;
      const taken = s.pile.length;
      s.hands[loser].push(...s.pile);
      s.pile = [];
      s.last = { t: 'doubt', by: seat, seat: c.seat, cards: c.cards, num: c.num, lie, loser, taken, id: c.id };
      s.phase = 'reveal';
      return { ok: true, sound: lie ? 'match' : 'pass' };
    }
    if (a.t === 'close') { // ダウトの時間切れ（自動）
      if (s.phase !== 'window' || s.claim?.id !== a.id) return { err: 'stale' };
      s.last = { ...s.last, safe: true };
      this._continue(s);
      return { ok: true };
    }
    if (a.t === 'next') { // 答え合わせのあと（自動）
      if (s.phase !== 'reveal') return { err: 'stale' };
      this._continue(s);
      return { ok: true };
    }
    return { err: 'unknown action' };
  },

  // CPUがダウトするかどうかは、カードが出た時点で1回だけ決める
  _cpuDecide(s, rng) {
    const c = s.claim;
    let best = null;
    s.players.forEach((p, i) => {
      if (!p.cpu || i === c.seat) return;
      const mine = s.hands[i].filter(x => rankOf(x) === c.num).length;
      let prob;
      if (mine + c.n > 4) prob = p.level === 'easy' ? 0.5 : 1;
      else prob = { easy: 0.08, normal: 0.1 + 0.08 * (c.n - 1) + 0.05 * mine, hard: 0.08 + 0.12 * (c.n - 1) + 0.12 * mine }[p.level] ?? 0.12;
      if (!s.hands[c.seat].length) prob = Math.max(prob, p.level === 'easy' ? 0.3 : 0.8); // 上がられそうなときは疑う
      if (rng() < prob) {
        const delay = 500 + Math.floor(rng() * 1500);
        if (!best || delay < best.delay) best = { seat: i, delay };
      }
    });
    return best;
  },

  auto(s) {
    if (s.phase === 'window') {
      const humans = s.players.some((p, i) => !p.cpu && i !== s.claim.seat);
      const win = humans ? WINDOW_HUMAN : WINDOW_CPU;
      if (s._cpuDoubt && s._cpuDoubt.delay < win) return { delay: s._cpuDoubt.delay, seat: s._cpuDoubt.seat, action: { t: 'doubt' } };
      return { delay: win, seat: -1, action: { t: 'close', id: s.claim.id } };
    }
    if (s.phase === 'reveal') return { delay: 2600, seat: -1, action: { t: 'next' } };
    if (s.phase === 'play' && s.players[s.turn].cpu) return { delay: 900, seat: s.turn, action: this.cpu(s, s.turn) };
    return null;
  },

  cpu(s, seat, rng = Math.random) {
    const hand = s.hands[seat];
    const real = hand.filter(c => rankOf(c) === s.num);
    if (real.length) {
      const extra = s.players[seat].level === 'hard' && real.length < 3 && rng() < 0.3;
      const fake = hand.filter(c => rankOf(c) !== s.num);
      return { t: 'play', cards: extra && fake.length ? [...real, fake[0]] : real };
    }
    // 持っていないときは、しばらく回ってこない数字のカードを1枚まぜる
    const dist = c => (rankOf(c) - s.num + 13) % 13;
    const sorted = [...hand].sort((a, b) => dist(b) - dist(a));
    return { t: 'play', cards: [sorted[0]] };
  },

  view(s, seat) {
    const v = clone(s);
    delete v._cpuDoubt;
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat ? h : null));
    v.pileCount = s.pile.length;
    delete v.pile;
    if (v.claim) v.claim = { seat: v.claim.seat, n: v.claim.n, num: v.claim.num, id: v.claim.id };
    return v;
  },

  numLabel: n => RANK_LABEL[n],
  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (s.phase === 'over' ? `${s.result[i]}位` : `${s.counts ? s.counts[i] : s.hands[i].length}枚`),
};
