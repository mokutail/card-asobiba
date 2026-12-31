// ソリティア（クロンダイク）。1人でも遊べ、2〜4人なら同じ配り方で早さを競います
import { makeDeck, shuffle, rankOf, suitOf, isRed, clone } from './cards.js';

const FOUND = ['S', 'H', 'D', 'C'];

function newBoard(deck) {
  const d = deck.slice();
  const tab = [];
  for (let i = 0; i < 7; i++) { const down = d.splice(0, i); const up = d.splice(0, 1); tab.push({ down, up }); }
  return { tab, stock: d, waste: [], found: { S: [], H: [], D: [], C: [] }, moves: 0, done: false, gaveUp: false };
}
const foundCount = b => FOUND.reduce((a, k) => a + b.found[k].length, 0);
const canTab = (card, pile) => {
  if (!pile.up.length) return !pile.down.length && rankOf(card) === 13;
  const top = pile.up[pile.up.length - 1];
  return isRed(top) !== isRed(card) && rankOf(top) === rankOf(card) + 1;
};
const canFound = (card, b) => rankOf(card) === b.found[suitOf(card)].length + 1;

export default {
  id: 'solitaire',
  name: 'ソリティア',
  tint: '#D3E0C8',
  desc: '1人で遊ぶクロンダイク。カードをすべてマークごとにA→Kの順で積めたらクリア。友達と遊ぶと、同じ配り方でどちらが早いか競えます。',
  minPlayers: 1,
  maxPlayers: 4,
  cpu: false,
  hidden: false,
  options: [
    { key: 'draw', label: '山から', type: 'select', default: 1, choices: [[1, '1枚ずつめくる'], [3, '3枚ずつめくる']] },
  ],

  setup(players, opt, rng = Math.random) {
    const deck = shuffle(makeDeck(), rng);
    return { game: 'solitaire', players: clone(players), draw: +opt.draw === 3 ? 3 : 1, boards: players.map(() => newBoard(deck)), phase: 'play', finished: [], startedAt: Date.now() };
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    const b = s.boards[seat];
    if (!b || b.done || b.gaveUp) return { err: 'もう終わっています' };
    let snd = 'flip';
    if (a.t === 'giveup') { b.gaveUp = true; return this._check(s, 'pass'); }
    if (a.t === 'draw') {
      if (b.stock.length) { for (let k = 0; k < s.draw && b.stock.length; k++) b.waste.push(b.stock.shift()); }
      else if (b.waste.length) { b.stock = b.waste; b.waste = []; }
      else return { err: '山がありません' };
      b.moves++;
      return { ok: true, sound: 'deal' };
    }
    if (a.t !== 'move') return { err: 'unknown action' };
    // 動かすカード
    const f = a.from || {};
    let cards;
    if (f.t === 'waste') { if (!b.waste.length) return { err: 'カードがありません' }; cards = [b.waste[b.waste.length - 1]]; }
    else if (f.t === 'found') { const p = b.found[f.i]; if (!p?.length) return { err: 'カードがありません' }; cards = [p[p.length - 1]]; }
    else if (f.t === 'tab') { const p = b.tab[f.i]; if (!p || f.k < 0 || f.k >= p.up.length) return { err: 'カードがありません' }; cards = p.up.slice(f.k); }
    else return { err: 'unknown' };
    const to = a.to || {};
    if (to.t === 'found') {
      if (cards.length !== 1 || !canFound(cards[0], b) || (to.i && to.i !== suitOf(cards[0]))) return { err: 'そこには置けません' };
      if (f.t === 'found') return { err: 'そこには置けません' };
    } else if (to.t === 'tab') {
      const p = b.tab[to.i];
      if (!p || (f.t === 'tab' && f.i === to.i) || !canTab(cards[0], p)) return { err: 'そこには置けません' };
    } else return { err: 'unknown' };
    // 取り除く
    if (f.t === 'waste') b.waste.pop();
    else if (f.t === 'found') b.found[f.i].pop();
    else { const p = b.tab[f.i]; p.up.splice(f.k); if (!p.up.length && p.down.length) p.up.push(p.down.pop()); }
    if (to.t === 'found') { b.found[suitOf(cards[0])].push(cards[0]); snd = 'match'; }
    else b.tab[to.i].up.push(...cards);
    b.moves++;
    if (foundCount(b) === 52) { b.done = true; b.time = Date.now() - s.startedAt; s.finished.push(seat); return this._check(s, 'win'); }
    return { ok: true, sound: snd };
  },

  _check(s, sound) {
    const n = s.players.length;
    const allDone = s.boards.every(b => b.done || b.gaveUp);
    if (allDone || (n > 1 && s.finished.length >= 1)) {
      s.phase = 'over';
      const sc = s.boards.map((b, i) => (b.done ? 1000 - s.finished.indexOf(i) : foundCount(b)));
      s.result = sc.map(x => 1 + sc.filter(y => y > x).length);
      if (n === 1) s.result = [s.boards[0].done ? 1 : 2];
      return { ok: true, sound: 'win' };
    }
    return { ok: true, sound };
  },

  auto: () => null,
  view(s, seat) {
    const v = clone(s);
    v.boards = s.boards.map((b, i) => (i === seat || seat < 0 || s.phase === 'over' ? { ...clone(b), stockCount: b.stock.length, stock: undefined, tab: b.tab.map(p => ({ down: p.down.length, up: p.up })) } : { found: foundCount(b), done: b.done, gaveUp: b.gaveUp, moves: b.moves }));
    return v;
  },
  turnSeat: () => -1,
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => { const b = s.boards[i]; const n = typeof b.found === 'number' ? b.found : foundCount(b); return b.done ? 'クリア！' : b.gaveUp ? `${n}枚・終了` : `${n}/52`; },
  foundCount,
  canTab, canFound,
};
