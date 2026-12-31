// ハイ＆ロー：次のカードが今より大きいか小さいかを、みんな同時に予想する
import { makeDeck, shuffle, rankOf, clone } from './cards.js';

export const GUESS = { hi: 'ハイ（大きい）', lo: 'ロー（小さい）', same: 'おなじ' };
const PTS = { hi: 1, lo: 1, same: 4 };

export default {
  id: 'highlow',
  name: 'ハイ＆ロー',
  tint: '#D3E0C8',
  desc: '次にめくるカードが、今のカードより大きいか小さいかを当てます。みんな同時に予想して、当たった数を競います（A=1、K=13）。',
  minPlayers: 1,
  maxPlayers: 8,
  cpu: true,
  hidden: false,
  options: [
    { key: 'rounds', label: '回数', type: 'select', default: 10, choices: [[5, '5回'], [10, '10回'], [15, '15回']] },
  ],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(0), rng);
    return {
      game: 'highlow', players: clone(players), deck, cur: deck.shift(), nextCard: null,
      rounds: +opt.rounds || 10, round: 0, phase: 'guess', guesses: {}, scores: players.map(() => 0),
      streak: players.map(() => 0), last: null,
    };
  },

  act(s, seat, a) {
    if (a.t === 'guess') {
      if (s.phase !== 'guess') return { err: '今は予想できません' };
      if (!PTS[a.g]) return { err: 'bad' };
      s.guesses[seat] = a.g;
      if (Object.keys(s.guesses).length >= s.players.length) this._reveal(s);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'next') {
      if (s.phase !== 'reveal') return { err: 'stale' };
      s.round++;
      if (s.round >= s.rounds) {
        s.phase = 'over';
        s.result = s.scores.map(x => 1 + s.scores.filter(y => y > x).length);
        return { ok: true, sound: 'win' };
      }
      s.cur = s.nextCard;
      s.nextCard = null;
      s.guesses = {};
      s.phase = 'guess';
      return { ok: true };
    }
    return { err: 'unknown action' };
  },

  _reveal(s) {
    const nx = s.deck.shift();
    const a = rankOf(s.cur), b = rankOf(nx);
    const ans = b > a ? 'hi' : b < a ? 'lo' : 'same';
    const gained = s.players.map((_, i) => (s.guesses[i] === ans ? PTS[ans] : 0));
    gained.forEach((g, i) => { s.scores[i] += g; s.streak[i] = g ? s.streak[i] + 1 : 0; });
    s.nextCard = nx;
    s.last = { prev: s.cur, card: nx, ans, gained, guesses: { ...s.guesses } };
    s.phase = 'reveal';
  },

  auto(s, rng = Math.random) {
    if (s.phase === 'guess') {
      const i = s.players.findIndex((p, k) => p.cpu && !(k in s.guesses));
      if (i < 0) return null;
      return { delay: 600, seat: i, action: { t: 'guess', g: this.cpu(s, i, rng) } };
    }
    if (s.phase === 'reveal') return { delay: 2400, seat: -1, action: { t: 'next' } };
    return null;
  },

  cpu(s, seat, rng = Math.random) {
    const r = rankOf(s.cur);
    if (s.players[seat].level === 'easy') return rng() < 0.5 ? 'hi' : 'lo';
    if (r === 7) return rng() < 0.5 ? 'hi' : 'lo';
    return r < 7 ? 'hi' : 'lo';
  },

  view(s, seat) {
    const v = clone(s);
    delete v.deck;
    v.left = s.deck.length;
    if (s.phase === 'guess') {
      v.guesses = Object.fromEntries(Object.keys(s.guesses).map(k => [k, +k === seat ? s.guesses[k] : '?']));
    }
    return v;
  },

  turnSeat: () => -1,
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.scores[i]}点${s.phase === 'guess' && i in s.guesses ? ' ✓' : ''}`,
};
