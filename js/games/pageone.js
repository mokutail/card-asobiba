// ページワン（2〜6人）。台札と同じマークを出し、全員出したら一番強いカードの人が次の親
// 強さ：ジョーカー > A > K > … > 2。手札が残り1枚になるときは「ページワン」と言って出す（忘れたら5枚）
import { makeDeck, shuffle, rankOf, suitOf, clone, SUIT_NAME } from './cards.js';

const power = c => (c === 'JK' ? 99 : rankOf(c) === 1 ? 14 : rankOf(c));
const PENALTY = 5;

export default {
  id: 'pageone',
  name: 'ページワン',
  tint: '#CBDAE6',
  desc: '親が出したマークと同じマークを順に出し、いちばん強いカードを出した人が次の親。残り1枚で「ページワン！」と言い忘れると5枚引きます。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [
    { key: 'deal', label: '配る枚数', type: 'select', default: 7, choices: [[5, '5枚'], [6, '6枚'], [7, '7枚']] },
  ],

  setup(players, opt, rng = Math.random) {
    const n = players.length;
    const deck = shuffle(makeDeck(2), rng);
    const k = Math.min(+opt.deal || 7, Math.floor(50 / n));
    const s = {
      game: 'pageone', players: clone(players), hands: players.map(() => deck.splice(0, k)), deck, used: [],
      trick: [], lead: null, leader: Math.floor(rng() * n), turn: -1, finished: [], ranks: players.map(() => 0),
      phase: 'play', last: null, drew: players.map(() => 0), msg: '',
    };
    s.turn = s.leader;
    return s;
  },

  _active: (s, i) => !s.ranks[i],
  _next(s, i) { const n = s.players.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (this._active(s, j)) return j; } return -1; },
  _draw(s) {
    if (!s.deck.length && s.used.length) { s.deck = shuffle(s.used); s.used = []; }
    return s.deck.pop();
  },
  canPlay(s, seat, c) {
    if (!s.lead) return true;
    return c === 'JK' || suitOf(c) === s.lead;
  },
  _hasPlayable(s, seat) { return s.hands[seat].some(c => this.canPlay(s, seat, c)); },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const hand = s.hands[seat];
    if (a.t === 'draw') {
      // 出せるカードがないときだけ、出せるまで1枚ずつ引く
      if (this._hasPlayable(s, seat)) return { err: '出せるカードがあります' };
      const c = this._draw(s);
      if (!c) {
        // 山がもうない：この場はパス
        s.trick.push({ seat, card: null });
        s.last = { seat, pass: true };
        return this._afterPlay(s, seat);
      }
      hand.push(c);
      s.drew[seat]++;
      s.last = { seat, drew: true };
      return { ok: true, sound: 'deal' };
    }
    if (a.t !== 'play') return { err: 'unknown action' };
    const i = hand.indexOf(a.card);
    if (i < 0) return { err: 'そのカードは持っていません' };
    if (!this.canPlay(s, seat, a.card)) return { err: `${SUIT_NAME[s.lead]}を出してください` };
    let lead = s.lead;
    if (!lead) {
      if (a.card === 'JK') { if (!SUIT_NAME[a.suit]) return { err: 'マークを選んでください' }; lead = a.suit; }
      else lead = suitOf(a.card);
    }
    hand.splice(i, 1);
    s.lead = lead;
    s.trick.push({ seat, card: a.card });
    s.drew[seat] = 0;
    s.last = { seat, card: a.card, p1: !!a.p1 };
    s.msg = '';
    if (hand.length === 1) {
      if (a.p1) s.msg = `${s.players[seat].name}さん「ページワン！」`;
      else {
        for (let k = 0; k < PENALTY; k++) { const c = this._draw(s); if (c) hand.push(c); }
        s.msg = `${s.players[seat].name}さんはページワンを言い忘れて${PENALTY}枚引きました`;
      }
    }
    if (!hand.length) {
      s.finished.push(seat);
      s.ranks[seat] = s.finished.length;
      s.msg = `${s.players[seat].name}さんが上がりました！`;
    }
    return this._afterPlay(s, seat);
  },

  _afterPlay(s, seat) {
    const act = s.players.map((_, i) => i).filter(i => this._active(s, i));
    // 全員が出したか（上がった人も、この場で出したなら数える）
    const inTrick = new Set(s.trick.map(t => t.seat));
    const waiting = s.players.map((_, i) => i).filter(i => this._active(s, i) && !inTrick.has(i));
    if (act.length <= 1) {
      if (act.length === 1) { s.ranks[act[0]] = s.finished.length + 1; s.finished.push(act[0]); }
      s.phase = 'over';
      s.result = s.ranks.slice();
      s.trickDone = s.trick.slice();
      return { ok: true, sound: 'win' };
    }
    if (waiting.length) { s.turn = this._next(s, seat); while (inTrick.has(s.turn)) s.turn = this._next(s, s.turn); return { ok: true, sound: 'flip' }; }
    // 場が終わった：一番強い人が次の親
    let win = null;
    for (const t of s.trick) if (t.card && (!win || power(t.card) > power(win.card))) win = t;
    s.trickDone = s.trick.slice();
    s.trickWinner = win ? win.seat : seat;
    s.used.push(...s.trick.filter(t => t.card).map(t => t.card));
    s.trick = [];
    s.lead = null;
    s.leader = this._active(s, s.trickWinner) ? s.trickWinner : this._next(s, s.trickWinner);
    s.turn = s.leader;
    return { ok: true, sound: 'match' };
  },

  auto(s) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 700, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const hand = s.hands[seat];
    const ok = hand.filter(c => this.canPlay(s, seat, c));
    if (!ok.length) return { t: 'draw' };
    const p1 = hand.length === 2 ? (lv === 'easy' ? rng() > 0.25 : true) : false;
    let card;
    if (!s.lead) {
      // 親：たくさん持っているマークの弱いカードから
      const bySuit = {};
      hand.filter(c => c !== 'JK').forEach(c => (bySuit[suitOf(c)] = (bySuit[suitOf(c)] || 0) + 1));
      const suit = Object.entries(bySuit).sort((a, b) => b[1] - a[1])[0]?.[0];
      card = suit ? hand.filter(c => suitOf(c) === suit).sort((a, b) => power(a) - power(b))[0] : 'JK';
      return { t: 'play', card, suit: card === 'JK' ? (suit || 'S') : undefined, p1 };
    }
    const top = Math.max(...s.trick.filter(t => t.card).map(t => power(t.card)));
    const sorted = ok.sort((a, b) => power(a) - power(b));
    const winners = sorted.filter(c => power(c) > top);
    // 最後に出す人なら、勝てる一番弱いカードで親を取りに行く。それ以外は弱いカードを捨てる
    const last = s.trick.length === s.players.filter((_, i) => this._active(s, i)).length - 1;
    card = lv !== 'easy' && last && winners.length && winners[0] !== 'JK' ? winners[0] : sorted.find(c => c !== 'JK') || sorted[0];
    if (lv === 'easy' && rng() < 0.3) card = ok[Math.floor(rng() * ok.length)];
    return { t: 'play', card, p1 };
  },

  view(s, seat) {
    const v = clone(s);
    v.hands = s.hands.map((h, i) => (i === seat ? h : h.length));
    v.deckCount = s.deck.length;
    delete v.deck; delete v.used;
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (s.ranks[i] ? `${s.ranks[i]}位` : `${Array.isArray(s.hands[i]) ? s.hands[i].length : s.hands[i]}枚`),
};
