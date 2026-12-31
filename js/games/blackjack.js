// ブラックジャック（ディーラーと勝負。チップはサイト内の点数で、お金は一切使いません）
import { makeDeck, shuffle, rankOf, clone } from './cards.js';

const START = 1000;
export const BETS = [10, 50, 100, 200, 500];

export function total(cards) {
  let t = 0, aces = 0;
  for (const c of cards) {
    const r = rankOf(c);
    if (r === 1) { aces++; t += 11; } else t += Math.min(10, r);
  }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { t, soft: aces > 0 };
}
const isBJ = cards => cards.length === 2 && total(cards).t === 21;

export default {
  id: 'blackjack',
  name: 'ブラックジャック',
  tint: '#C6F3E2',
  desc: 'ディーラーより21に近づけたら勝ち。21を超えたら負けです。チップはサイト内の点数だけで、お金は使いません。',
  minPlayers: 1,
  maxPlayers: 6,
  cpu: true,
  hidden: false,
  options: [
    { key: 'rounds', label: '回数', type: 'select', default: 5, choices: [[3, '3回'], [5, '5回'], [10, '10回']] },
  ],

  setup(players, opt, rng = Math.random) {
    const s = {
      game: 'blackjack', players: clone(players), rounds: +opt.rounds || 5, round: 0,
      chips: players.map(() => START), shoe: [], phase: 'bet', bets: players.map(() => 0),
      hands: players.map(() => []), status: players.map(() => 'wait'), dealer: [], turn: -1, deltas: null,
    };
    this._shuffle(s, rng);
    this._newRound(s);
    return s;
  },

  _shuffle(s, rng = Math.random) { s.shoe = shuffle([...makeDeck(), ...makeDeck(), ...makeDeck(), ...makeDeck()], rng); },
  _draw(s) { if (s.shoe.length < 20) this._shuffle(s); return s.shoe.shift(); },
  _newRound(s) {
    s.phase = 'bet';
    s.bets = s.players.map(() => 0);
    s.hands = s.players.map(() => []);
    s.status = s.chips.map(c => (c > 0 ? 'wait' : 'out'));
    s.dealer = [];
    s.turn = -1;
    s.deltas = null;
  },

  _deal(s) {
    s.players.forEach((_, i) => { if (s.status[i] !== 'out') s.hands[i] = [this._draw(s), this._draw(s)]; });
    s.dealer = [this._draw(s), this._draw(s)];
    s.players.forEach((_, i) => {
      if (s.status[i] === 'out') return;
      s.status[i] = isBJ(s.hands[i]) ? 'bj' : 'play';
    });
    s.phase = 'play';
    if (isBJ(s.dealer)) { s.phase = 'dealer'; return; }
    this._advance(s, -1);
  },

  _advance(s, from) {
    const n = s.players.length;
    for (let k = from + 1; k < n; k++) if (s.status[k] === 'play') { s.turn = k; return; }
    s.turn = -1;
    s.phase = 'dealer';
  },

  _settle(s) {
    const d = total(s.dealer).t, dbj = isBJ(s.dealer);
    s.deltas = s.players.map((_, i) => {
      const st = s.status[i], bet = s.bets[i];
      if (st === 'out') return 0;
      const t = total(s.hands[i]).t;
      if (st === 'bust') return -bet;
      if (st === 'bj') return dbj ? 0 : Math.floor(bet * 1.5);
      if (dbj) return -bet;
      if (d > 21 || t > d) return bet;
      if (t < d) return -bet;
      return 0;
    });
    s.deltas.forEach((x, i) => { s.chips[i] += x; });
    s.phase = 'result';
  },

  act(s, seat, a) {
    if (a.t === 'bet') {
      if (s.phase !== 'bet' || s.status[seat] === 'out') return { err: '今はかけられません' };
      const amt = Math.min(s.chips[seat], Math.max(10, a.amt | 0));
      s.bets[seat] = amt;
      s.status[seat] = 'ready';
      if (s.status.every(x => x === 'ready' || x === 'out')) this._deal(s);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'dealer') { // ディーラーの自動進行
      if (s.phase !== 'dealer') return { err: 'stale' };
      const alive = s.status.some(x => x === 'stand' || x === 'double' || x === 'bj');
      if (alive && !isBJ(s.dealer) && total(s.dealer).t < 17) { s.dealer.push(this._draw(s)); return { ok: true, sound: 'flip' }; }
      this._settle(s);
      return { ok: true };
    }
    if (a.t === 'next') {
      if (s.phase !== 'result') return { err: 'stale' };
      s.round++;
      if (s.round >= s.rounds || s.chips.every(c => c <= 0)) {
        s.phase = 'over';
        s.result = s.chips.map(c => 1 + s.chips.filter(x => x > c).length);
        return { ok: true, sound: 'win' };
      }
      this._newRound(s);
      return { ok: true };
    }
    if (s.phase !== 'play' || seat !== s.turn) return { err: 'あなたの番ではありません' };
    const h = s.hands[seat];
    if (a.t === 'hit') {
      h.push(this._draw(s));
      const t = total(h).t;
      if (t > 21) { s.status[seat] = 'bust'; this._advance(s, seat); }
      else if (t === 21) { s.status[seat] = 'stand'; this._advance(s, seat); }
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'stand') { s.status[seat] = 'stand'; this._advance(s, seat); return { ok: true, sound: 'pass' }; }
    if (a.t === 'double') {
      if (h.length !== 2 || s.chips[seat] < s.bets[seat] * 2) return { err: 'ダブルできません' };
      s.bets[seat] *= 2;
      h.push(this._draw(s));
      s.status[seat] = total(h).t > 21 ? 'bust' : 'double';
      this._advance(s, seat);
      return { ok: true, sound: 'flip' };
    }
    return { err: 'unknown action' };
  },

  auto(s) {
    if (s.phase === 'bet') {
      const i = s.players.findIndex((p, k) => p.cpu && s.status[k] === 'wait');
      return i >= 0 ? { delay: 500, seat: i, action: { t: 'bet', amt: this.cpuBet(s, i) } } : null;
    }
    if (s.phase === 'play' && s.players[s.turn]?.cpu) return { delay: 900, seat: s.turn, action: this.cpu(s, s.turn) };
    if (s.phase === 'dealer') return { delay: 850, seat: -1, action: { t: 'dealer' } };
    if (s.phase === 'result') return { delay: 4500, seat: -1, action: { t: 'next' } };
    return null;
  },

  cpuBet(s, i) { return Math.min(s.chips[i], { easy: 50, normal: 100, hard: 100 }[s.players[i].level] || 100); },

  cpu(s, seat) {
    const h = s.hands[seat], { t, soft } = total(h);
    const up = Math.min(10, rankOf(s.dealer[0])) || 11;
    const upv = rankOf(s.dealer[0]) === 1 ? 11 : up;
    if (s.players[seat].level === 'easy') return { t: t < 15 ? 'hit' : 'stand' };
    if (h.length === 2 && (t === 10 || t === 11) && upv <= 9 && s.chips[seat] >= s.bets[seat] * 2) return { t: 'double' };
    if (soft) return { t: t <= 17 ? 'hit' : 'stand' };
    if (t <= 11) return { t: 'hit' };
    if (t <= 16) return { t: upv >= 7 ? 'hit' : (t === 12 && upv <= 3 ? 'hit' : 'stand') };
    return { t: 'stand' };
  },

  view(s) {
    const v = clone(s);
    delete v.shoe;
    if (s.phase === 'play' || s.phase === 'bet') v.dealer = s.dealer.length ? [s.dealer[0], null] : [];
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.chips[i]}点`,
};
