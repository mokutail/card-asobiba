// こいこい（花札・2人）
import { clone } from './cards.js';
import { newDeck, hasFour, matchCard, monthOf, kindOf, koikoiYaku, sumYaku } from './hanafuda.js';

const VAL = { hikari: 20, tane: 10, tan: 6, kasu: 1 };

export default {
  id: 'koikoi',
  name: 'こいこい',
  tint: '#EEC9BD',
  hanafuda: true,
  desc: '花札で2人対戦。同じ月の札を合わせて取り、役ができたら「勝負」で上がるか「こいこい」で続けるかを決めます。',
  minPlayers: 2,
  maxPlayers: 2,
  cpu: true,
  hidden: true,
  options: [
    { key: 'months', label: '月数', type: 'select', default: 12, choices: [[1, '1か月'], [3, '3か月'], [6, '6か月'], [12, '12か月']] },
    { key: 'double7', label: '7文以上で倍', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'koiDouble', label: 'こいこい返しで倍', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
    { key: 'sake', label: '花見酒・月見酒', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし']] },
  ],

  setup(players, opt, rng = Math.random) {
    const s = {
      game: 'koikoi', players: clone(players),
      rule: { months: +opt.months || 12, double7: +opt.double7 !== 0, koiDouble: +opt.koiDouble !== 0, sake: +opt.sake !== 0 },
      month: 0, oya: Math.floor(rng() * 2), totals: [0, 0], history: [], phase: 'play',
    };
    this._deal(s, rng);
    return s;
  },

  _deal(s, rng) {
    let deck;
    do {
      deck = newDeck(rng);
      s.hands = [deck.slice(0, 8), deck.slice(8, 16)];
      s.field = deck.slice(16, 24);
    } while (hasFour(s.field) || s.hands.some(hasFour));
    s.stock = deck.slice(24);
    s.got = [[], []];
    s.koi = [0, 0]; // こいこいした回数
    s.best = [0, 0]; // これまでの役の点（新しい役ができたかの判定用）
    s.turn = s.oya;
    s.step = 'hand';
    s.pending = null;
    s.phase = 'play';
    s.last = null;
    s.monthResult = null;
  },

  yaku(s, seat) { return koikoiYaku(s.got[seat], { sake: s.rule.sake }); },

  // 手札または山札の1枚を場に出す
  _place(s, seat, card, choice, src) {
    const r = matchCard(s.field, card, choice);
    if (r.need) {
      s.phase = 'choose';
      s.pending = { card, src, options: r.need };
      return false;
    }
    s.field = r.field;
    s.got[seat].push(...r.taken);
    s.last = { ...(s.last && s.last.seat === seat && src === 'draw' ? s.last : { seat }), [src]: { card, taken: r.taken } };
    s.pending = null;
    s.phase = 'play';
    return true;
  },

  _afterDraw(s, seat) {
    const pts = sumYaku(this.yaku(s, seat));
    if (pts > s.best[seat]) {
      s.best[seat] = pts;
      if (!s.hands[seat].length) return this._win(s, seat); // 最後の1枚なら勝負
      s.phase = 'koi';
      return;
    }
    this._next(s);
  },

  _next(s) {
    s.turn = 1 - s.turn;
    s.step = 'hand';
    if (!s.hands[0].length && !s.hands[1].length) this._endMonth(s, -1, 0, []);
  },

  _win(s, seat) {
    const ys = this.yaku(s, seat);
    let pts = sumYaku(ys);
    const notes = [];
    if (s.rule.double7 && pts >= 7) { pts *= 2; notes.push('7文以上で倍'); }
    if (s.rule.koiDouble && s.koi[1 - seat] > 0) { pts *= 2; notes.push('こいこい返しで倍'); }
    this._endMonth(s, seat, pts, ys, notes);
  },

  _endMonth(s, winner, pts, ys, notes = []) {
    if (winner >= 0) { s.totals[winner] += pts; s.oya = winner; }
    s.monthResult = { winner, pts, yaku: ys, notes };
    s.history.push({ month: s.month + 1, winner, pts });
    s.phase = 'monthEnd';
  },

  act(s, seat, a, rng = Math.random) {
    if (a.t === 'next') {
      if (s.phase !== 'monthEnd') return { err: 'stale' };
      s.month++;
      if (s.month >= s.rule.months) {
        s.phase = 'over';
        s.result = s.totals.map(x => 1 + s.totals.filter(y => y > x).length);
        return { ok: true, sound: 'win' };
      }
      this._deal(s, rng);
      return { ok: true };
    }
    if (seat !== s.turn) return { err: 'あなたの番ではありません' };
    if (a.t === 'play') {
      if (s.phase !== 'play' || s.step !== 'hand') return { err: '今は出せません' };
      const k = s.hands[seat].indexOf(a.card);
      if (k < 0) return { err: 'その札はありません' };
      s.hands[seat].splice(k, 1);
      s.last = { seat };
      if (!this._place(s, seat, a.card, a.choice, 'hand')) return { ok: true, sound: 'flip' };
      return this._draw(s, seat);
    }
    if (a.t === 'choose') {
      if (s.phase !== 'choose' || !s.pending.options.includes(a.choice)) return { err: '選べません' };
      const { card, src } = s.pending;
      this._place(s, seat, card, a.choice, src);
      if (src === 'hand') return this._draw(s, seat);
      this._afterDraw(s, seat);
      return { ok: true, sound: 'match' };
    }
    if (a.t === 'koi' || a.t === 'stop') {
      if (s.phase !== 'koi') return { err: '今は選べません' };
      if (a.t === 'stop') { this._win(s, seat); return { ok: true, sound: 'win' }; }
      s.koi[seat]++;
      s.last = { ...s.last, koi: seat };
      s.phase = 'play';
      this._next(s);
      return { ok: true, sound: 'match' };
    }
    return { err: 'unknown action' };
  },

  _draw(s, seat) {
    s.step = 'draw';
    const card = s.stock.shift();
    if (card && !this._place(s, seat, card, null, 'draw')) return { ok: true, sound: 'flip' };
    this._afterDraw(s, seat);
    return { ok: true, sound: 'flip' };
  },

  auto(s, rng = Math.random) {
    if (s.phase === 'monthEnd') return { delay: 5000, seat: -1, action: { t: 'next' } };
    if (s.phase === 'over' || !s.players[s.turn].cpu) return null;
    return { delay: s.phase === 'choose' ? 600 : 1000, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const val = id => VAL[kindOf(id)];
    if (s.phase === 'choose') {
      const best = [...s.pending.options].sort((a, b) => val(b) - val(a))[0];
      return { t: 'choose', choice: best };
    }
    if (s.phase === 'koi') {
      const mine = sumYaku(this.yaku(s, seat));
      const oppNear = sumYaku(koikoiYaku(s.got[1 - seat], { sake: s.rule.sake })) > 0 || s.got[1 - seat].filter(i => kindOf(i) !== 'kasu').length >= 6;
      if (lv === 'easy') return { t: rng() < 0.5 ? 'koi' : 'stop' };
      const handLeft = s.hands[seat].length;
      const goOn = mine < 4 && handLeft >= 4 && !oppNear && (lv === 'normal' ? rng() < 0.5 : true);
      return { t: goOn ? 'koi' : 'stop' };
    }
    const hand = s.hands[seat];
    let best = null;
    for (const c of hand) {
      const same = s.field.filter(f => monthOf(f) === monthOf(c));
      let score;
      if (same.length) score = 10 + val(c) + Math.max(...same.map(val)) + (same.length === 3 ? 30 : 0);
      else score = -val(c) - (lv === 'hard' ? hand.filter(h => monthOf(h) === monthOf(c)).length * 3 : 0);
      if (lv === 'easy') score += rng() * 15;
      else score += rng() * 2;
      if (!best || score > best.score) best = { c, score, same };
    }
    const choice = best.same.length === 2 ? [...best.same].sort((a, b) => val(b) - val(a))[0] : undefined;
    return { t: 'play', card: best.c, choice };
  },

  view(s, seat) {
    const v = clone(s);
    delete v.stock;
    v.stockCount = s.stock.length;
    v.counts = s.hands.map(h => h.length);
    v.hands = s.hands.map((h, i) => (i === seat ? h : null));
    v.yakuNow = [this.yaku(s, 0), this.yaku(s, 1)];
    return v;
  },

  turnSeat: s => (s.phase === 'play' || s.phase === 'choose' || s.phase === 'koi' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.totals[i]}文`,
};
