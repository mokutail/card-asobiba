// テキサスホールデム・ポーカー（2〜8人）。チップはサイト内の点数だけで、お金は使いません
import { makeDeck, shuffle, rankOf, suitOf, clone } from './cards.js';

const START = 1000;
const HAND_NAME = ['ハイカード', 'ワンペア', 'ツーペア', 'スリーカード', 'ストレート', 'フラッシュ', 'フルハウス', 'フォーカード', 'ストレートフラッシュ'];
const rv = c => (rankOf(c) === 1 ? 14 : rankOf(c));

// 5枚の強さ（配列で比べる）
function eval5(cs) {
  const r = cs.map(rv).sort((a, b) => b - a);
  const flush = cs.every(c => suitOf(c) === suitOf(cs[0]));
  const uniq = [...new Set(r)];
  let straight = 0;
  if (uniq.length === 5) {
    if (r[0] - r[4] === 4) straight = r[0];
    else if (r.join() === '14,5,4,3,2') straight = 5;
  }
  const cnt = {};
  r.forEach(x => (cnt[x] = (cnt[x] || 0) + 1));
  const groups = Object.entries(cnt).map(([k, n]) => [n, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const kick = groups.map(g => g[1]);
  if (straight && flush) return [8, straight];
  if (groups[0][0] === 4) return [7, ...kick];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, ...kick];
  if (flush) return [5, ...r];
  if (straight) return [4, straight];
  if (groups[0][0] === 3) return [3, ...kick];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, ...kick];
  if (groups[0][0] === 2) return [1, ...kick];
  return [0, ...r];
}
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
export function best7(cards) {
  let best = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    if (five.length !== 5) continue;
    const v = eval5(five);
    if (!best || cmp(v, best) > 0) best = v;
  }
  if (n === 5) best = eval5(cards);
  return best;
}
export const handName = v => HAND_NAME[v[0]];

// CPU用：手の強さを0〜1でざっくり
function strength(hole, board, players, rng) {
  if (!board.length) {
    const [a, b] = hole.map(rv).sort((x, y) => y - x);
    let v = (a + b) / 28;
    if (a === b) v += 0.35 + a / 50;
    if (suitOf(hole[0]) === suitOf(hole[1])) v += 0.06;
    if (a - b === 1) v += 0.04;
    return Math.min(1, v - (players - 2) * 0.03);
  }
  // 少しだけ試しに配って勝率を見る
  const used = new Set([...hole, ...board]);
  const deck = makeDeck().filter(c => !used.has(c));
  let win = 0;
  const T = 60;
  for (let t = 0; t < T; t++) {
    const d = shuffle(deck.slice(), rng);
    const full = [...board, ...d.slice(0, 5 - board.length)];
    const mine = best7([...hole, ...full]);
    let ok = true;
    for (let o = 0; o < players - 1 && ok; o++) {
      const k = 5 - board.length + o * 2;
      if (cmp(best7([d[k], d[k + 1], ...full]), mine) > 0) ok = false;
    }
    if (ok) win++;
  }
  return win / T;
}

export default {
  id: 'poker',
  name: 'ポーカー',
  tint: '#D9D2E3',
  desc: '手札2枚と場の5枚で役を作るテキサスホールデム。チップを賭けて、降りるか勝負するかの駆け引き。チップはサイト内の点数です。',
  minPlayers: 2,
  maxPlayers: 8,
  cpu: true,
  hidden: true,
  options: [
    { key: 'hands', label: '回数', type: 'select', default: 10, choices: [[5, '5回'], [10, '10回'], [20, '20回'], [0, '1人残るまで']] },
    { key: 'blind', label: 'ブラインド', type: 'select', default: 20, choices: [[10, '5 / 10'], [20, '10 / 20'], [50, '25 / 50']] },
  ],

  setup(players, opt, rng = Math.random) {
    const s = {
      game: 'poker', players: clone(players), limit: +opt.hands || 0, bb: +opt.blind || 20, handNo: 0,
      chips: players.map(() => START), button: Math.floor(rng() * players.length), phase: 'play', log: [],
    };
    this._newHand(s, rng);
    return s;
  },

  _alive: s => s.chips.map((c, i) => i).filter(i => s.chips[i] > 0 || s.bet?.[i] > 0),
  _nextSeat(s, i, pred) { const n = s.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (pred(j)) return j; } return -1; },

  _newHand(s, rng = Math.random) {
    const n = s.players.length;
    s.handNo++;
    s.deck = shuffle(makeDeck(), rng);
    s.board = [];
    s.inHand = s.chips.map(c => c > 0);
    s.hole = s.players.map((_, i) => (s.inHand[i] ? [s.deck.pop(), s.deck.pop()] : []));
    s.bet = s.players.map(() => 0); // このラウンドに出した額
    s.put = s.players.map(() => 0); // この回に出した合計
    s.allin = s.players.map(() => false);
    s.acted = s.players.map(() => false);
    s.street = 0; // 0:プリフロップ 1:フロップ 2:ターン 3:リバー
    s.showdown = null;
    s.lastAct = s.players.map(() => '');
    s.button = this._nextSeat(s, s.button, j => s.inHand[j]);
    const live = s.inHand.filter(Boolean).length;
    // 2人のときはボタンがスモールブラインド
    const sb = live === 2 ? s.button : this._nextSeat(s, s.button, j => s.inHand[j]);
    const bb = this._nextSeat(s, sb, j => s.inHand[j]);
    this._pay(s, sb, Math.min(s.bb / 2, s.chips[sb]));
    this._pay(s, bb, Math.min(s.bb, s.chips[bb]));
    s.lastAct[sb] = 'SB'; s.lastAct[bb] = 'BB';
    s.toCall = s.bb;
    s.minRaise = s.bb;
    s.turn = this._nextSeat(s, bb, j => s.inHand[j] && !s.allin[j]);
    s.phase = 'play';
    this._maybeAdvance(s);
  },

  _pay(s, i, amt) {
    amt = Math.min(amt, s.chips[i]);
    s.chips[i] -= amt; s.bet[i] += amt; s.put[i] += amt;
    if (s.chips[i] === 0) s.allin[i] = true;
    return amt;
  },

  _canAct: (s, i) => s.inHand[i] && !s.allin[i],
  _roundDone(s) {
    const actors = s.players.map((_, i) => i).filter(i => this._canAct(s, i));
    const live = s.inHand.filter(Boolean).length;
    if (live <= 1) return true;
    if (!actors.length) return true;
    if (actors.length === 1 && s.bet[actors[0]] >= Math.max(...s.bet)) return true;
    return actors.every(i => s.acted[i] && s.bet[i] === Math.max(...s.bet));
  },

  _maybeAdvance(s) {
    while (s.phase === 'play' && this._roundDone(s)) {
      const live = s.inHand.filter(Boolean).length;
      if (live <= 1 || s.street === 3) return this._finish(s);
      s.street++;
      const k = s.street === 1 ? 3 : 1;
      for (let x = 0; x < k; x++) s.board.push(s.deck.pop());
      s.bet = s.bet.map(() => 0);
      s.acted = s.acted.map(() => false);
      s.toCall = 0;
      s.minRaise = s.bb;
      s.lastAct = s.lastAct.map((a, i) => (s.inHand[i] ? (s.allin[i] ? 'オールイン' : '') : '降り'));
      s.turn = this._nextSeat(s, s.button, j => this._canAct(s, j));
      // 動ける人が1人以下なら、最後まで配る
      if (s.players.filter((_, i) => this._canAct(s, i)).length <= 1) continue;
      return;
    }
  },

  _finish(s) {
    const live = s.players.map((_, i) => i).filter(i => s.inHand[i]);
    const won = s.players.map(() => 0);
    let hands = null;
    if (live.length === 1) won[live[0]] = s.put.reduce((a, b) => a + b, 0);
    else {
      while (s.board.length < 5) s.board.push(s.deck.pop());
      hands = {};
      live.forEach(i => (hands[i] = best7([...s.hole[i], ...s.board])));
      // サイドポット：出した額の段ごとに分ける
      const levels = [...new Set(s.put.filter(x => x > 0))].sort((a, b) => a - b);
      let prev = 0;
      for (const lv of levels) {
        const contrib = s.put.map(p => Math.max(0, Math.min(p, lv) - prev));
        const pot = contrib.reduce((a, b) => a + b, 0);
        const elig = live.filter(i => s.put[i] >= lv);
        if (pot && elig.length) {
          let best = null;
          elig.forEach(i => { if (!best || cmp(hands[i], best) > 0) best = hands[i]; });
          const winners = elig.filter(i => cmp(hands[i], best) === 0);
          const share = Math.floor(pot / winners.length);
          winners.forEach(i => (won[i] += share));
          won[winners[0]] += pot - share * winners.length;
        } else if (pot) {
          // 誰も対象でない分は、出した人に返す
          s.put.forEach((p, i) => { if (contrib[i]) won[i] += contrib[i]; });
        }
        prev = lv;
      }
    }
    won.forEach((w, i) => (s.chips[i] += w));
    s.showdown = {
      won, hands: hands ? Object.fromEntries(Object.entries(hands).map(([i, v]) => [i, handName(v)])) : null,
      shown: hands ? live : [], net: s.players.map((_, i) => won[i] - s.put[i]),
    };
    s.phase = 'handEnd';
    s.turn = -1;
    const left = s.chips.filter(c => c > 0).length;
    if (left <= 1 || (s.limit && s.handNo >= s.limit)) {
      s.phase = 'over';
      s.result = s.chips.map(c => 1 + s.chips.filter(x => x > c).length);
    }
    return { ok: true, sound: 'win' };
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'next') {
      if (s.phase !== 'handEnd') return { err: 'まだです' };
      this._newHand(s, rng);
      return { ok: true, sound: 'deal' };
    }
    if (s.phase !== 'play') return { err: '今は操作できません' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const maxBet = Math.max(...s.bet);
    const need = maxBet - s.bet[seat];
    if (a.t === 'fold') { s.inHand[seat] = false; s.lastAct[seat] = '降り'; }
    else if (a.t === 'check') { if (need > 0) return { err: 'チェックはできません' }; s.lastAct[seat] = 'チェック'; }
    else if (a.t === 'call') { if (need <= 0) return { err: 'コールする額がありません' }; this._pay(s, seat, need); s.lastAct[seat] = s.allin[seat] ? 'オールイン' : 'コール'; }
    else if (a.t === 'raise') {
      // to: このラウンドの合計の賭け額
      const max = s.bet[seat] + s.chips[seat];
      let to = Math.min(Math.round(a.to), max);
      const minTo = maxBet + s.minRaise;
      if (to < minTo && to < max) return { err: `${minTo}以上にしてください` };
      if (to <= maxBet) return { err: 'レイズになっていません' };
      const inc = to - maxBet;
      if (inc >= s.minRaise) { s.minRaise = inc; s.acted = s.acted.map(() => false); }
      this._pay(s, seat, to - s.bet[seat]);
      s.lastAct[seat] = s.allin[seat] ? 'オールイン' : maxBet ? `レイズ ${to}` : `ベット ${to}`;
    } else return { err: 'unknown action' };
    s.acted[seat] = true;
    if (s.inHand.filter(Boolean).length <= 1) return this._finish(s);
    if (this._roundDone(s)) this._maybeAdvance(s);
    else s.turn = this._nextSeat(s, seat, j => this._canAct(s, j));
    if (s.phase !== 'play') return { ok: true, sound: 'win' };
    return { ok: true, sound: a.t === 'fold' ? 'pass' : 'flip' };
  },

  auto(s) {
    if (s.phase === 'handEnd') return { delay: 4500, seat: 0, action: { t: 'next' } };
    if (s.phase !== 'play' || s.turn < 0 || !s.players[s.turn].cpu) return null;
    return { delay: 900, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const live = s.inHand.filter(Boolean).length;
    let st = strength(s.hole[seat], s.board, live, rng);
    if (lv === 'easy') st += (rng() - 0.5) * 0.4;
    const maxBet = Math.max(...s.bet);
    const need = maxBet - s.bet[seat];
    const pot = s.put.reduce((a, b) => a + b, 0);
    const odds = need / (pot + need || 1);
    const bluff = lv === 'hard' && rng() < 0.08;
    if ((st > 0.72 || bluff) && s.chips[seat] > need) {
      const to = maxBet + Math.max(s.minRaise, Math.round(pot * (0.5 + rng() * 0.5) / 10) * 10);
      return { t: 'raise', to };
    }
    if (need === 0) return { t: 'check' };
    if (st >= odds + (lv === 'hard' ? 0.05 : 0) || (st > 0.35 && need <= s.bb)) return { t: 'call' };
    return { t: 'fold' };
  },

  view(s, seat) {
    const v = clone(s);
    delete v.deck;
    const shown = s.phase !== 'play' && s.showdown ? s.showdown.shown : [];
    v.hole = s.hole.map((h, i) => (i === seat || shown.includes(i) ? h : h.length ? [null, null] : []));
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.chips[i]}${s.lastAct?.[i] && s.phase === 'play' ? '・' + s.lastAct[i] : ''}`,
};
