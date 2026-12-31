// ばかっ花（花合わせ）
// 1か月に遊ぶのは3人。4人以上のときは、その月は休む人が出る。
// 精算：札の点数 − 88 ＋ 自分の役 × 2 − ほかの2人の役（3人の合計はいつも0）
import { clone } from './cards.js';
import { newDeck, hasFour, matchCard, monthOf, kindOf, bakaYaku, sumYaku, cardPoints, POINTS } from './hanafuda.js';

export default {
  id: 'bakappana',
  name: 'ばかっ花',
  tint: '#CFDCCB',
  hanafuda: true,
  desc: '花札を3人で。取った札の点数と役で競います（花合わせ）。4人以上のときは、毎月だれかが休みます。',
  minPlayers: 3,
  maxPlayers: 7,
  cpu: true,
  hidden: true,
  options: [
    { key: 'months', label: '月数', type: 'select', default: 12, choices: [[1, '1か月'], [3, '3か月'], [6, '6か月'], [12, '12か月']] },
    { key: 'sitout', label: '4人以上のときに休む人', type: 'select', default: 'choose',
      choices: [['choose', '毎月、出るか休むか選ぶ'], ['rotate', '順番に休む']] },
    { key: 'yaku', label: '役', type: 'select', default: 1, choices: [[1, 'あり'], [0, 'なし（札の点数だけ）']] },
  ],

  setup(players, opt, rng = Math.random) {
    const s = {
      game: 'bakappana', players: clone(players),
      rule: { months: +opt.months || 12, sitout: opt.sitout === 'rotate' ? 'rotate' : 'choose', yaku: +opt.yaku !== 0 },
      month: 0, oya: Math.floor(rng() * players.length), totals: players.map(() => 0), history: [],
    };
    this._startMonth(s, rng);
    return s;
  },

  _startMonth(s, rng) {
    const n = s.players.length;
    s.active = null;
    s.decide = null;
    s.monthResult = null;
    s.last = null;
    if (n === 3) return this._deal(s, [0, 1, 2], rng);
    if (s.rule.sitout === 'rotate') return this._deal(s, [0, 1, 2].map(k => (s.oya + k) % n), rng);
    // 親から順に「出る／休む」を決める。3人そろったら残りは休み
    s.phase = 'decide';
    s.decide = { order: [...Array(n)].map((_, k) => (s.oya + k) % n), idx: 0, ins: [], outs: [] };
    this._forceDecide(s, rng);
  },

  // 残りの人数がちょうど足りないときは、強制的に出る
  _forceDecide(s, rng) {
    const d = s.decide;
    while (d.idx < d.order.length) {
      const need = 3 - d.ins.length;
      const left = d.order.length - d.idx;
      if (need === 0) { d.outs.push(...d.order.slice(d.idx)); d.idx = d.order.length; break; }
      if (need >= left) { d.ins.push(...d.order.slice(d.idx)); d.idx = d.order.length; break; }
      return;
    }
    this._deal(s, [...d.ins].sort((a, b) => ((a - s.oya + s.players.length) % s.players.length) - ((b - s.oya + s.players.length) % s.players.length)), rng);
  },

  _deal(s, active, rng) {
    let deck;
    do {
      deck = newDeck(rng);
      s.hands = s.players.map(() => []);
      active.forEach((p, k) => { s.hands[p] = deck.slice(k * 7, k * 7 + 7); });
      s.field = deck.slice(21, 27);
    } while (hasFour(s.field) || active.some(p => hasFour(s.hands[p])));
    s.stock = deck.slice(27);
    s.active = active;
    s.got = s.players.map(() => []);
    s.ti = 0; // active の何番目の手番か
    s.turn = active[0];
    s.pending = null;
    s.phase = 'play';
  },

  yaku(s, seat) { return s.rule.yaku ? bakaYaku(s.got[seat]) : []; },

  _place(s, seat, card, choice, src) {
    const r = matchCard(s.field, card, choice);
    if (r.need) { s.phase = 'choose'; s.pending = { card, src, options: r.need }; return false; }
    s.field = r.field;
    s.got[seat].push(...r.taken);
    s.last = { ...(src === 'draw' && s.last?.seat === seat ? s.last : { seat }), [src]: { card, taken: r.taken } };
    s.pending = null;
    s.phase = 'play';
    return true;
  },

  _draw(s, seat) {
    const card = s.stock.shift();
    if (card && !this._place(s, seat, card, null, 'draw')) return { ok: true, sound: 'flip' };
    this._next(s);
    return { ok: true, sound: 'flip' };
  },

  _next(s) {
    if (s.active.every(p => !s.hands[p].length)) return this._settle(s);
    s.ti = (s.ti + 1) % 3;
    s.turn = s.active[s.ti];
  },

  _settle(s) {
    const ys = s.players.map((_, i) => (s.active.includes(i) ? this.yaku(s, i) : []));
    const yp = ys.map(sumYaku);
    const Y = s.active.reduce((a, p) => a + yp[p], 0);
    const rows = s.players.map((_, i) => {
      if (!s.active.includes(i)) return { seat: i, sitout: true, delta: 0 };
      const cp = cardPoints(s.got[i]);
      const delta = (cp - 88) + yp[i] * 2 - (Y - yp[i]);
      return { seat: i, cardPts: cp, yaku: ys[i], yakuPts: yp[i], delta };
    });
    rows.forEach(r => { s.totals[r.seat] += r.delta; });
    s.monthResult = { rows };
    s.history.push({ month: s.month + 1, deltas: rows.map(r => r.delta) });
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
      s.oya = (s.oya + 1) % s.players.length;
      this._startMonth(s, rng);
      return { ok: true };
    }
    if (a.t === 'in' || a.t === 'out') {
      const d = s.decide;
      if (s.phase !== 'decide' || d.order[d.idx] !== seat) return { err: 'あなたが決める番ではありません' };
      (a.t === 'in' ? d.ins : d.outs).push(seat);
      d.idx++;
      this._forceDecide(s, rng);
      return { ok: true, sound: 'flip' };
    }
    if (seat !== s.turn || !s.active?.includes(seat)) return { err: 'あなたの番ではありません' };
    if (a.t === 'play') {
      if (s.phase !== 'play') return { err: '今は出せません' };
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
      this._next(s);
      return { ok: true, sound: 'match' };
    }
    return { err: 'unknown action' };
  },

  decider: s => (s.phase === 'decide' ? s.decide.order[s.decide.idx] : -1),

  auto(s, rng = Math.random) {
    if (s.phase === 'monthEnd') return { delay: 6000, seat: -1, action: { t: 'next' } };
    if (s.phase === 'decide') {
      const who = this.decider(s);
      if (!s.players[who].cpu) return null;
      // 負けている CPU ほど出たがる
      const behind = s.totals[who] < Math.max(...s.totals);
      return { delay: 700, seat: who, action: { t: rng() < (behind ? 0.7 : 0.45) ? 'in' : 'out' } };
    }
    if (s.phase === 'over' || !s.players[s.turn]?.cpu) return null;
    return { delay: s.phase === 'choose' ? 600 : 1000, seat: s.turn, action: this.cpu(s, s.turn, rng) };
  },

  cpu(s, seat, rng = Math.random) {
    const lv = s.players[seat].level || 'normal';
    const val = id => POINTS[kindOf(id)] + (kindOf(id) === 'tan' ? 3 : 0);
    if (s.phase === 'choose') return { t: 'choose', choice: [...s.pending.options].sort((a, b) => val(b) - val(a))[0] };
    const hand = s.hands[seat];
    let best = null;
    for (const c of hand) {
      const same = s.field.filter(f => monthOf(f) === monthOf(c));
      let score = same.length ? 10 + val(c) + Math.max(...same.map(val)) + (same.length === 3 ? 30 : 0) : -val(c);
      if (lv === 'hard' && !same.length) score -= hand.filter(h => monthOf(h) === monthOf(c)).length * 3;
      score += rng() * (lv === 'easy' ? 15 : 2);
      if (!best || score > best.score) best = { c, score, same };
    }
    const choice = best.same.length === 2 ? [...best.same].sort((a, b) => val(b) - val(a))[0] : undefined;
    return { t: 'play', card: best.c, choice };
  },

  view(s, seat) {
    const v = clone(s);
    delete v.stock;
    v.stockCount = s.stock ? s.stock.length : 0;
    v.counts = (s.hands || []).map(h => h.length);
    v.hands = (s.hands || []).map((h, i) => (i === seat ? h : null));
    v.yakuNow = s.players.map((_, i) => (s.got ? this.yaku(s, i) : []));
    v.pointsNow = s.players.map((_, i) => (s.got ? cardPoints(s.got[i]) : 0));
    return v;
  },

  isPublicPhase: s => s.phase === 'decide',
  turnSeat(s) { return s.phase === 'decide' ? this.decider(s) : (s.phase === 'play' || s.phase === 'choose') ? s.turn : -1; },
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.totals[i] > 0 ? '+' : ''}${s.totals[i]}点${s.active && !s.active.includes(i) && s.phase !== 'decide' ? '・休み' : ''}`,
};
