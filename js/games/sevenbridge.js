// セブンブリッジ（2〜5人）。同じ数字3枚以上か、同じマークの続き番号3枚以上を出す。7は1枚でも出せる
// 場の組には誰のものでも「付け札」ができる。捨て札は ポン（だれでも・同じ数字2枚と）/ チー（次の人だけ・続き番号2枚と）で取れる
import { makeDeck, shuffle, rankOf, suitOf, clone, sortHand } from './cards.js';

const pts = c => { const r = rankOf(c); return r >= 10 ? 10 : r; };
const handPts = h => h.reduce((a, c) => a + pts(c), 0);

function isSet(cs) { return cs.length >= 3 && cs.length <= 4 && cs.every(c => rankOf(c) === rankOf(cs[0])); }
function isRun(cs) {
  if (cs.length < 3 || !cs.every(c => suitOf(c) === suitOf(cs[0]))) return false;
  const r = cs.map(rankOf).sort((a, b) => a - b);
  return r.every((x, i) => !i || x === r[i - 1] + 1);
}
const allSevens = cs => cs.length >= 1 && cs.length <= 4 && cs.every(c => rankOf(c) === 7);
export function meldType(cs) { if (allSevens(cs) && cs.length < 3) return 'seven'; if (isSet(cs)) return 'set'; if (isRun(cs)) return 'run'; return null; }
export function canAdd(meld, c) {
  const cs = [...meld.cards, c];
  if (meld.type === 'seven') return isSet(cs) || allSevens(cs) || (cs.length === 2 && suitOf(c) === suitOf(meld.cards[0]) && Math.abs(rankOf(c) - 7) === 1) || isRun(cs);
  if (meld.type === 'set') return isSet(cs);
  return isRun(cs);
}
const retype = cs => (isSet(cs) ? 'set' : isRun(cs) ? 'run' : allSevens(cs) ? 'seven' : cs.length === 2 ? 'run2' : null);

// CPU用：手札から出せる組を探す（長い続き番号→同じ数字→7）
function findMelds(hand) {
  const left = hand.slice(), out = [];
  for (const su of ['S', 'H', 'D', 'C']) {
    const rs = left.filter(c => suitOf(c) === su).map(rankOf).sort((a, b) => a - b);
    let i = 0;
    while (i < rs.length) {
      let j = i;
      while (j + 1 < rs.length && rs[j + 1] === rs[j] + 1) j++;
      if (j - i + 1 >= 3) { const cs = rs.slice(i, j + 1).map(r => su + r); out.push(cs); cs.forEach(c => left.splice(left.indexOf(c), 1)); }
      i = j + 1;
    }
  }
  const byR = {};
  left.forEach(c => (byR[rankOf(c)] = [...(byR[rankOf(c)] || []), c]));
  for (const cs of Object.values(byR)) if (cs.length >= 3) { out.push(cs); cs.forEach(c => left.splice(left.indexOf(c), 1)); }
  left.filter(c => rankOf(c) === 7).forEach(c => { out.push([c]); left.splice(left.indexOf(c), 1); });
  return out;
}

export default {
  id: 'sevenbridge',
  name: 'セブンブリッジ',
  tint: '#F0CFC2',
  desc: '同じ数字3枚か、同じマークの続き番号3枚で組を作って出し、先に手札をなくした人の勝ち。7は1枚でも出せます。ポン・チーもあり。',
  minPlayers: 2,
  maxPlayers: 5,
  cpu: true,
  hidden: true,
  options: [
    { key: 'rounds', label: '回数', type: 'select', default: 3, choices: [[1, '1回'], [3, '3回'], [5, '5回']] },
  ],
  note: '残った手札は A=1、2〜10は数字のまま、J・Q・Kは10点でマイナス。上がった人がその合計をもらいます。',

  setup(players, opt, rng = Math.random) {
    const s = { game: 'sevenbridge', players: clone(players), rounds: +opt.rounds || 3, round: 0, totals: players.map(() => 0), dealer: Math.floor(rng() * players.length), history: [], phase: 'play' };
    this._deal(s, rng);
    return s;
  },

  _deal(s, rng = Math.random) {
    const deck = shuffle(makeDeck(), rng);
    s.round++;
    s.hands = s.players.map(() => sortHand(deck.splice(0, 7)));
    s.deck = deck;
    s.discard = [deck.pop()];
    s.melds = [];
    s.nextId = 1;
    s.turn = (s.dealer + 1) % s.players.length;
    s.step = 'draw';
    s.claim = null;
    s.phase = 'play';
    s.roundResult = null;
    s.last = null;
    s.reshuffles = 0;
  },

  _next(s, i) { return (i + 1) % s.players.length; },

  _addMeld(s, owner, cards) {
    s.melds.push({ id: s.nextId++, owner, type: meldType(cards), cards: sortRun(cards) });
  },

  _claimers(s) {
    const c = s.discard[s.discard.length - 1];
    const from = s.claimFrom;
    const out = [];
    s.players.forEach((_, i) => {
      if (i === from) return;
      const h = s.hands[i];
      const pon = h.filter(x => rankOf(x) === rankOf(c)).length >= 2;
      const chi = i === this._next(s, from) && chiOptions(h, c).length > 0;
      if (pon || chi) out.push(i);
    });
    return out;
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'next') {
      if (s.phase !== 'roundEnd') return { err: 'まだです' };
      s.dealer = this._next(s, s.dealer);
      this._deal(s, rng);
      return { ok: true, sound: 'deal' };
    }
    if (s.phase !== 'play') return { err: '今は操作できません' };
    const hand = s.hands[seat];

    if (s.step === 'claim') {
      const cl = s.claim;
      if (a.t === 'closeClaim') { this._endClaim(s); return { ok: true }; }
      if (!cl.who.includes(seat)) return { err: '今は取れません' };
      if (a.t === 'skip') { cl.who = cl.who.filter(i => i !== seat); if (!cl.who.length) this._endClaim(s); return { ok: true }; }
      const top = s.discard[s.discard.length - 1];
      const cs = a.cards || [];
      if (!cs.every(c => hand.includes(c)) || cs.length !== 2 || cs[0] === cs[1]) return { err: '2枚選んでください' };
      const meld = [top, ...cs];
      if (a.t === 'pon' && !isSet(meld)) return { err: '同じ数字の2枚を選んでください' };
      if (a.t === 'chi' && (seat !== this._next(s, s.claimFrom) || !isRun(meld))) return { err: 'チーできません' };
      if (a.t !== 'pon' && a.t !== 'chi') return { err: 'unknown action' };
      s.discard.pop();
      cs.forEach(c => hand.splice(hand.indexOf(c), 1));
      this._addMeld(s, seat, meld);
      s.claim = null;
      s.turn = seat;
      s.step = 'main';
      s.last = { seat, call: a.t === 'pon' ? 'ポン' : 'チー' };
      if (!hand.length) return this._win(s, seat);
      return { ok: true, sound: 'match' };
    }

    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    if (a.t === 'draw') {
      if (s.step !== 'draw') return { err: 'もう引きました' };
      if (!s.deck.length) {
        s.reshuffles = (s.reshuffles || 0) + 1;
        if (s.reshuffles > 2) return this._drawRound(s); // 山を3回作り直したら流局
        const top = s.discard.pop();
        s.deck = shuffle(s.discard, rng);
        s.discard = [top];
        if (!s.deck.length) return this._drawRound(s);
      }
      const c = s.deck.pop();
      hand.push(c);
      s.hands[seat] = sortHand(hand);
      s.step = 'main';
      s.last = { seat, drew: true, card: c };
      return { ok: true, sound: 'deal' };
    }
    if (s.step !== 'main') return { err: '先に山から1枚引いてください' };
    if (a.t === 'meld') {
      const cs = a.cards || [];
      if (!cs.length || !cs.every(c => hand.includes(c)) || new Set(cs).size !== cs.length) return { err: 'カードを選んでください' };
      const ty = meldType(cs);
      if (!ty) return { err: '組になっていません' };
      cs.forEach(c => hand.splice(hand.indexOf(c), 1));
      this._addMeld(s, seat, cs);
      s.last = { seat, meld: true };
      if (!hand.length) return this._win(s, seat);
      return { ok: true, sound: 'match' };
    }
    if (a.t === 'add') {
      const m = s.melds.find(x => x.id === a.meld);
      if (!m || !hand.includes(a.card)) return { err: '付けられません' };
      if (!canAdd(m, a.card)) return { err: 'その組には付けられません' };
      hand.splice(hand.indexOf(a.card), 1);
      m.cards = sortRun([...m.cards, a.card]);
      m.type = retype(m.cards) || m.type;
      s.last = { seat, add: true };
      if (!hand.length) return this._win(s, seat);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'discard') {
      if (!hand.includes(a.card)) return { err: 'そのカードは持っていません' };
      hand.splice(hand.indexOf(a.card), 1);
      s.discard.push(a.card);
      s.last = { seat, discard: a.card };
      if (!hand.length) return this._win(s, seat);
      s.claimFrom = seat;
      const who = this._claimers(s);
      if (who.length) { s.step = 'claim'; s.claim = { who, card: a.card }; s.turn = -1; }
      else { s.turn = this._next(s, seat); s.step = 'draw'; }
      return { ok: true, sound: 'flip' };
    }
    return { err: 'unknown action' };
  },

  _endClaim(s) { s.claim = null; s.turn = this._next(s, s.claimFrom); s.step = 'draw'; },

  _win(s, seat) {
    const pen = s.hands.map(h => handPts(h));
    const gain = pen.reduce((a, b) => a + b, 0);
    const delta = pen.map((p, i) => (i === seat ? gain : -p));
    delta.forEach((d, i) => (s.totals[i] += d));
    s.roundResult = { winner: seat, delta, hands: clone(s.hands) };
    s.history.push(delta);
    return this._afterRound(s);
  },
  _drawRound(s) {
    s.roundResult = { winner: -1, delta: s.players.map(() => 0), hands: clone(s.hands) };
    s.history.push(s.roundResult.delta);
    return this._afterRound(s);
  },
  _afterRound(s) {
    s.turn = -1; s.claim = null;
    if (s.round >= s.rounds) { s.phase = 'over'; s.result = s.totals.map(t => 1 + s.totals.filter(x => x > t).length); }
    else s.phase = 'roundEnd';
    return { ok: true, sound: 'win' };
  },

  auto(s) {
    if (s.phase === 'roundEnd') return { delay: 5000, seat: 0, action: { t: 'next' } };
    if (s.phase !== 'play') return null;
    if (s.step === 'claim') {
      const cpu = s.claim.who.find(i => s.players[i].cpu);
      if (cpu != null) return { delay: 600, seat: cpu, action: this._cpuClaim(s, cpu) };
      return { delay: 7000, seat: s.claimFrom, action: { t: 'closeClaim' } };
    }
    if (!s.players[s.turn].cpu) return null;
    return { delay: 650, seat: s.turn, action: this.cpu(s, s.turn) };
  },

  _cpuClaim(s, seat) {
    const top = s.discard[s.discard.length - 1];
    const h = s.hands[seat];
    const same = h.filter(c => rankOf(c) === rankOf(top));
    if (same.length >= 2 && (s.players[seat].level !== 'easy' || Math.random() < 0.5)) return { t: 'pon', cards: same.slice(0, 2) };
    const ch = seat === this._next(s, s.claimFrom) ? chiOptions(h, top) : [];
    if (ch.length) return { t: 'chi', cards: ch[0] };
    return { t: 'skip' };
  },

  cpu(s, seat) {
    if (s.step === 'draw') return { t: 'draw' };
    const hand = s.hands[seat];
    const ms = findMelds(hand);
    if (ms.length && ms[0].length < hand.length + 1) return { t: 'meld', cards: ms[0] };
    for (const c of hand) for (const m of s.melds) if (canAdd(m, c)) return { t: 'add', card: c, meld: m.id };
    // 捨てる：ほかのカードとつながりにくく、点の高いカード
    const score = c => {
      let keep = 0;
      for (const o of hand) if (o !== c) {
        if (rankOf(o) === rankOf(c)) keep += 3;
        if (suitOf(o) === suitOf(c) && Math.abs(rankOf(o) - rankOf(c)) <= 2) keep += 2;
      }
      return pts(c) - keep * 2;
    };
    const d = hand.slice().sort((a, b) => score(b) - score(a))[0];
    return { t: 'discard', card: d };
  },

  view(s, seat) {
    const v = clone(s);
    const open = s.phase !== 'play';
    v.hands = s.hands.map((h, i) => (i === seat || open ? h : h.length));
    v.deckCount = s.deck.length;
    delete v.deck;
    if (v.last?.drew && v.last.seat !== seat) delete v.last.card;
    return v;
  },

  turnSeat: s => (s.phase === 'play' && s.step !== 'claim' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.totals[i]}点・${Array.isArray(s.hands[i]) ? s.hands[i].length : s.hands[i]}枚`,
};

function sortRun(cs) { return cs.slice().sort((a, b) => rankOf(a) - rankOf(b) || suitOf(a).localeCompare(suitOf(b))); }
export function chiOptions(hand, c) {
  const su = suitOf(c), r = rankOf(c), out = [];
  const has = x => hand.includes(su + x);
  for (const [a, b] of [[r - 2, r - 1], [r - 1, r + 1], [r + 1, r + 2]]) if (a >= 1 && b <= 13 && has(a) && has(b)) out.push([su + a, su + b]);
  return out;
}
