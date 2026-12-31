// ラストコール！（色か数字を合わせて出していく、UNO型のカードゲーム・オリジナル版）
// カード: 'R5' 'Ys'(スキップ) 'Gr'(リバース) 'Bd'(ドロー2) 'W'(ワイルド) 'W4'(ワイルドドロー4)
import { shuffle, clone } from './cards.js';

export const COLORS = ['R', 'Y', 'G', 'B'];
export const COLOR_NAME = { R: 'あか', Y: 'きいろ', G: 'みどり', B: 'あお' };
const colorOf = c => (c[0] === 'W' ? null : c[0]);
const kindOf = c => (c === 'W' ? 'w' : c === 'W4' ? 'w4' : c.slice(1)); // '0'〜'9','s','r','d'
const isWild = c => c[0] === 'W';
const points = c => (isWild(c) ? 50 : /\d/.test(kindOf(c)) ? +kindOf(c) : 20);

function makeDeck() {
  const d = [];
  for (const col of COLORS) {
    d.push(col + '0');
    for (let k = 1; k <= 9; k++) d.push(col + k, col + k);
    for (const a of ['s', 'r', 'd']) d.push(col + a, col + a);
  }
  for (let i = 0; i < 4; i++) d.push('W', 'W4');
  return d;
}

export default {
  id: 'lastcall',
  name: 'ラストコール！',
  tint: '#EFC4BB',
  desc: '場のカードと同じ色か同じ数字を出していきます。残り1枚になるときは「ラストコール！」を忘れずに。',
  minPlayers: 2,
  maxPlayers: 6,
  cpu: true,
  hidden: true,
  options: [
    { key: 'hand', label: '最初の手札', type: 'select', default: 7, choices: [[5, '5枚'], [7, '7枚'], [10, '10枚']] },
    { key: 'stack', label: 'ドローの重ねがけ', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
  ],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(), rng);
    const n = +opt.hand || 7;
    const hands = players.map(() => deck.splice(0, n));
    let top;
    while (true) { // 最初の1枚は数字カードにする
      top = deck.shift();
      if (/\d/.test(kindOf(top)) && !isWild(top)) break;
      deck.push(top);
    }
    return {
      game: 'lastcall', players: clone(players), hands, deck, discard: [top], top, color: colorOf(top),
      dir: 1, turn: Math.floor(rng() * players.length), pending: 0, stack: +opt.stack !== 0,
      drawn: null, called: players.map(() => false), phase: 'play', last: null, winner: -1,
    };
  },

  next(s, i, k = 1) {
    const n = s.players.length;
    return (((i + s.dir * k) % n) + n) % n;
  },

  canPlay(s, c) {
    if (s.pending > 0) {
      // 重ねがけ中はドローカードしか出せない
      return s.stack && (kindOf(c) === 'd' ? kindOf(s.top) === 'd' : c === 'W4');
    }
    if (isWild(c)) return true;
    return colorOf(c) === s.color || kindOf(c) === kindOf(s.top);
  },

  playable(s, seat) {
    if (s.drawn && s.drawn.seat === seat) return this.canPlay(s, s.drawn.card) ? [s.drawn.card] : [];
    return [...new Set(s.hands[seat].filter(c => this.canPlay(s, c)))];
  },

  _drawCards(s, seat, k) {
    const got = [];
    for (let i = 0; i < k; i++) {
      if (!s.deck.length) {
        const keep = s.discard.pop();
        s.deck = shuffle(s.discard);
        s.discard = [keep];
        if (!s.deck.length) break;
      }
      got.push(s.deck.shift());
    }
    s.hands[seat].push(...got);
    s.called[seat] = false;
    return got;
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    const hand = s.hands[seat];
    if (a.t === 'play') {
      const k = hand.indexOf(a.c);
      if (k < 0) return { err: 'そのカードはありません' };
      if (s.drawn && s.drawn.seat === seat && a.c !== s.drawn.card) return { err: '引いたカードだけ出せます' };
      if (!this.canPlay(s, a.c)) return { err: 'そのカードは出せません' };
      if (isWild(a.c) && !COLORS.includes(a.color)) return { err: '色を選んでください' };
      hand.splice(k, 1);
      s.discard.push(a.c);
      s.top = a.c;
      s.color = isWild(a.c) ? a.color : colorOf(a.c);
      s.drawn = null;
      const ev = { seat, t: 'play', c: a.c, color: s.color };
      // 残り1枚になったのにラストコールしていなければ、2枚引く
      if (hand.length === 1 && !a.call) {
        this._drawCards(s, seat, 2);
        ev.penalty = true;
      } else if (hand.length === 1) {
        s.called[seat] = true;
        ev.call = true;
      }
      s.last = ev;
      if (!hand.length) {
        s.phase = 'over';
        s.winner = seat;
        const pts = s.hands.map(h => h.reduce((x, c) => x + points(c), 0));
        s.result = pts.map(p => 1 + pts.filter(q => q < p).length);
        return { ok: true, sound: 'win' };
      }
      const kd = kindOf(a.c);
      let step = 1;
      if (kd === 's') step = 2;
      if (kd === 'r') {
        s.dir *= -1;
        if (s.players.length === 2) step = 2;
      }
      if (kd === 'd' || kd === 'w4') {
        s.pending += kd === 'd' ? 2 : 4;
        if (!s.stack) {
          const victim = this.next(s, seat);
          this._drawCards(s, victim, s.pending);
          ev.victim = victim; ev.drew = s.pending;
          s.pending = 0;
          step = 2;
        }
      }
      s.turn = this.next(s, seat, step);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'draw') {
      if (s.drawn && s.drawn.seat === seat) return { err: 'もう引きました' };
      if (s.pending > 0) {
        const n = s.pending;
        this._drawCards(s, seat, n);
        s.pending = 0;
        s.last = { seat, t: 'take', n };
        s.turn = this.next(s, seat);
        return { ok: true, sound: 'pass' };
      }
      const [card] = this._drawCards(s, seat, 1);
      s.last = { seat, t: 'draw' };
      if (card && this.canPlay(s, card)) {
        s.drawn = { seat, card };
        return { ok: true, sound: 'flip' };
      }
      s.turn = this.next(s, seat);
      return { ok: true, sound: 'pass' };
    }
    if (a.t === 'pass') {
      if (!(s.drawn && s.drawn.seat === seat)) return { err: '先にカードを引いてください' };
      s.drawn = null;
      s.last = { seat, t: 'keep' };
      s.turn = this.next(s, seat);
      return { ok: true, sound: 'pass' };
    }
    return { err: 'unknown action' };
  },

  auto(s, rng = Math.random) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: s.drawn ? 700 : 1000, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const p = s.players[seat];
    const hand = s.hands[seat];
    const opts = this.playable(s, seat);
    if (!opts.length) return s.drawn ? { t: 'pass' } : { t: 'draw' };
    const count = {};
    hand.forEach(c => { const col = colorOf(c); if (col) count[col] = (count[col] || 0) + 1; });
    const best = COLORS.slice().sort((a, b) => (count[b] || 0) - (count[a] || 0))[0];
    let pick;
    if (p.level === 'easy') pick = opts[Math.floor(rng() * opts.length)];
    else {
      const nextCount = s.hands[this.next(s, seat)].length;
      const score = c => {
        let v = 0;
        if (isWild(c)) v -= 30; // ワイルドは取っておく
        if (colorOf(c) === best) v += 5;
        if (['s', 'r', 'd'].includes(kindOf(c))) v += nextCount <= 2 ? 25 : -3;
        if (c === 'W4' && nextCount <= 2) v += 60;
        v += points(c) / 10;
        return v + rng();
      };
      pick = opts.slice().sort((a, b) => score(b) - score(a))[0];
    }
    const call = hand.length === 2 && (p.level !== 'easy' || rng() < 0.7);
    return { t: 'play', c: pick, color: isWild(pick) ? best : undefined, call };
  },

  view(s, seat) {
    const v = clone(s);
    delete v.deck;
    v.deckCount = s.deck.length;
    v.discard = s.discard.slice(-1);
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat || s.phase === 'over' ? h : null));
    if (v.drawn && v.drawn.seat !== seat) v.drawn = { seat: v.drawn.seat, card: null };
    v.playable = seat >= 0 && s.phase === 'play' && s.turn === seat ? this.playable(s, seat) : [];
    return v;
  },

  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => (s.phase === 'over' ? `${s.result[i]}位` : `${s.counts ? s.counts[i] : s.hands[i].length}枚${(s.called || [])[i] ? '・コール済' : ''}`),
};
