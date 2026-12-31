// おいちょかぶ（花札の1〜10月の40枚）。親はサイト（胴元）。合計の一の位が9（カブ）に近いほど強い
// チップはサイト内の点数だけで、お金は使いません
import { clone, shuffle } from './cards.js';
import { ALL, monthOf } from './hanafuda.js';

const START = 1000;
export const BETS = [10, 50, 100, 200];
export const NAMES = ['ブタ', 'ピン', 'ニゾウ', 'サンタ', 'ヨツヤ', 'ゴケ', 'ロッポウ', 'ナキ', 'オイチョ', 'カブ'];
const DECK = ALL.filter(id => monthOf(id) <= 10);
export const valueOf = cs => cs.reduce((a, c) => a + monthOf(c), 0) % 10;

// 役：アラシ（3枚同じ月）> シッピン（子：最初の2枚が1と4）/ クッピン（親：最初の2枚が1と9）> 数字
export function handOf(cs, dealer) {
  const ms = cs.map(monthOf);
  if (cs.length === 3 && ms[0] === ms[1] && ms[1] === ms[2]) return { name: 'アラシ', rank: 30, mult: 3 };
  if (cs.length === 2) {
    const k = ms.slice().sort((a, b) => a - b).join();
    if (!dealer && k === '1,4') return { name: 'シッピン', rank: 20, mult: 2 };
    if (dealer && k === '1,9') return { name: 'クッピン', rank: 20, mult: 2 };
  }
  const v = valueOf(cs);
  return { name: NAMES[v], rank: v, mult: 1 };
}
// 3枚目：3以下は必ず引く、4〜6は選べる、7以上は引けない
export const drawRule = cs => { const v = valueOf(cs); return v <= 3 ? 'must' : v <= 6 ? 'may' : 'no'; };

export default {
  id: 'oichokabu',
  name: 'おいちょかぶ',
  tint: '#E6D6BE',
  hanafuda: true,
  desc: '花札で、合計の一の位が9（カブ）に近いほど強い勝負。親（胴元）と1人ずつ比べます。チップはサイト内の点数です。',
  minPlayers: 1,
  maxPlayers: 6,
  cpu: true,
  hidden: false,
  options: [
    { key: 'rounds', label: '回数', type: 'select', default: 5, choices: [[3, '3回'], [5, '5回'], [10, '10回']] },
  ],
  note: '3枚目は「3以下は必ず引く・4〜6は選べる・7以上は引けない」。同じ数なら親の勝ち。アラシは3倍、シッピンは2倍です。',

  setup(players, opt, rng = Math.random) {
    const s = { game: 'oichokabu', players: clone(players), rounds: +opt.rounds || 5, round: 0, chips: players.map(() => START), phase: 'bet' };
    this._newRound(s, rng);
    return s;
  },

  _newRound(s, rng = Math.random) {
    s.round++;
    s.deck = shuffle([...DECK], rng);
    s.bets = s.players.map(() => 0);
    s.hands = s.players.map(() => []);
    s.status = s.chips.map(c => (c > 0 ? 'bet' : 'out'));
    s.dealer = [];
    s.turn = -1;
    s.deltas = null;
    s.phase = 'bet';
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'next') {
      if (s.phase !== 'roundEnd') return { err: 'まだです' };
      this._newRound(s, rng);
      return { ok: true, sound: 'deal' };
    }
    if (s.phase === 'bet') {
      if (a.t !== 'bet' || s.status[seat] !== 'bet') return { err: '今は賭けられません' };
      const amt = Math.min(+a.amount || 0, s.chips[seat]);
      if (amt <= 0) return { err: '賭ける点を選んでください' };
      s.bets[seat] = amt;
      s.status[seat] = 'ready';
      if (s.status.every(x => x !== 'bet')) this._deal(s);
      return { ok: true, sound: 'flip' };
    }
    if (s.phase === 'play') {
      if (seat !== s.turn) return { err: 'あなたの番ではありません' };
      const rule = drawRule(s.hands[seat]);
      if (a.t === 'draw') { if (rule === 'no') return { err: '7以上は引けません' }; s.hands[seat].push(s.deck.pop()); }
      else if (a.t === 'stand') { if (rule === 'must') return { err: '3以下はもう1枚引きます' }; }
      else return { err: 'unknown action' };
      s.status[seat] = 'done';
      this._nextTurn(s);
      return { ok: true, sound: a.t === 'draw' ? 'deal' : 'flip' };
    }
    return { err: '今は操作できません' };
  },

  _deal(s) {
    s.players.forEach((_, i) => { if (s.status[i] === 'ready') s.hands[i] = [s.deck.pop(), s.deck.pop()]; });
    s.dealer = [s.deck.pop(), s.deck.pop()];
    s.phase = 'play';
    s.turn = -1;
    this._nextTurn(s);
  },

  _nextTurn(s) {
    const n = s.players.length;
    for (let k = s.turn + 1; k < n; k++) {
      if (s.status[k] !== 'ready') continue;
      // シッピンはそのまま
      if (handOf(s.hands[k], false).name === 'シッピン') { s.status[k] = 'done'; continue; }
      s.turn = k; return;
    }
    // 親の番
    s.turn = -1;
    if (handOf(s.dealer, true).name !== 'クッピン' && valueOf(s.dealer) <= 4) s.dealer.push(s.deck.pop());
    const d = handOf(s.dealer, true);
    s.deltas = s.players.map((_, i) => {
      if (!s.bets[i] || s.status[i] === 'out') return 0;
      const p = handOf(s.hands[i], false);
      if (p.rank > d.rank) return s.bets[i] * p.mult;
      return -s.bets[i] * d.mult;
    });
    s.deltas.forEach((x, i) => (s.chips[i] = Math.max(0, s.chips[i] + x)));
    s.dealerHand = d.name;
    if (s.round >= s.rounds || s.chips.every(c => c <= 0)) {
      s.phase = 'over';
      s.result = s.chips.map(c => 1 + s.chips.filter(x => x > c).length);
    } else s.phase = 'roundEnd';
  },

  auto(s) {
    if (s.phase === 'roundEnd') return { delay: 4200, seat: 0, action: { t: 'next' } };
    if (s.phase === 'bet') {
      const i = s.players.findIndex((p, k) => p.cpu && s.status[k] === 'bet');
      return i >= 0 ? { delay: 500, seat: i, action: this.cpu(s, i) } : null;
    }
    if (s.phase === 'play' && s.turn >= 0 && s.players[s.turn].cpu) return { delay: 800, seat: s.turn, action: this.cpu(s, s.turn) };
    return null;
  },

  cpu(s, seat, rng = Math.random) {
    if (s.phase === 'bet') {
      const opts = BETS.filter(b => b <= s.chips[seat]);
      return { t: 'bet', amount: opts[Math.floor(rng() * opts.length)] || s.chips[seat] };
    }
    const r = drawRule(s.hands[seat]);
    if (r === 'must') return { t: 'draw' };
    if (r === 'no') return { t: 'stand' };
    return valueOf(s.hands[seat]) <= 4 || (valueOf(s.hands[seat]) === 5 && rng() < 0.5) ? { t: 'draw' } : { t: 'stand' };
  },

  view(s) { const v = clone(s); delete v.deck; if (s.phase === 'play') v.dealer = [s.dealer[0], null]; return v; },
  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.chips[i]}`,
};
