// ポーカー・ページワン・セブンブリッジ・ソリティア・おいちょかぶ・坊主めくりの画面
import { h, cardEl, who as whoEl, modal } from './ui.js';
import { icon } from './art.js';
import { hanaEl } from './hanafuda-art.js';
import { sortHand, suitOf, rankOf, SUIT_MARK, SUIT_NAME, cardLabel } from './games/cards.js';
import { canAdd, chiOptions, meldType } from './games/sevenbridge.js';
import SOL from './games/solitaire.js';
import { BETS as OBETS, handOf as oHand, drawRule as oRule, valueOf as oVal } from './games/oichokabu.js';
import { kindOf as bozuKind, KIND as BOZU } from './games/bozu.js';

const nameOf = (v, i) => v.players[i]?.name ?? '';
const status = (text, mine) => h('div', { class: 'status' + (mine ? ' mine' : '') }, text);
const note = text => h('div', { class: 'note-felt' }, text);
const btn = (label, onclick, cls = '', disabled = false) => h('button', { class: 'btn small ' + cls, onclick, disabled }, label);
const humansOf = ctx => ctx.humans || [];
const controls = (ctx, i) => (ctx.local ? humansOf(ctx).includes(i) : i === ctx.seat);
const row = (...kids) => h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } }, ...kids);
const mini = n => h('div', { class: 'mini' }, [...Array(Math.min(n, 12))].map(() => cardEl(null)));
const pWho = p => whoEl(p.cpu ? { ...p, icon: 'cpu' } : p, 22);
const badge = (text, cls = '') => h('span', { class: 'badge ' + cls }, text);
const delta = d => (d ? badge((d > 0 ? '+' : '') + d, d > 0 ? 'win' : 'lose') : null);

// ================= ポーカー =================
let raiseTo = null;
export function poker(v, ctx) {
  const wrap = h('div', null);
  const pot = v.put.reduce((a, b) => a + b, 0);
  const STREET = ['プリフロップ', 'フロップ', 'ターン', 'リバー'];
  wrap.append(h('div', { class: 'pk-center' },
    h('div', { class: 'pk-board' }, [0, 1, 2, 3, 4].map(k => (v.board[k] ? cardEl(v.board[k]) : h('div', { class: 'pk-slot' })))),
    h('div', { class: 'pk-pot' }, `ポット ${pot}`, h('small', null, `　第${v.handNo}回${v.limit ? '／全' + v.limit + '回' : ''}・${STREET[v.street]}`))));
  let msg;
  if (v.phase === 'play') msg = controls(ctx, v.turn) ? `${ctx.local && humansOf(ctx).length > 1 ? nameOf(v, v.turn) + 'さん' : 'あなた'}の番です` : `${nameOf(v, v.turn)}さんが考えています`;
  else if (v.showdown) {
    const ws = v.showdown.won.map((w, i) => (w > 0 ? i : -1)).filter(i => i >= 0);
    msg = ws.map(i => `${nameOf(v, i)}さん +${v.showdown.won[i]}${v.showdown.hands ? '（' + v.showdown.hands[i] + '）' : ''}`).join('　');
    if (v.phase === 'over') msg = 'ゲーム終了　' + msg;
  }
  wrap.append(status(msg, v.phase === 'play' && controls(ctx, v.turn)));
  v.players.forEach((p, i) => {
    const out = !v.inHand[i] && v.chips[i] === 0 && v.phase === 'play';
    const r = h('div', { class: 'bj-row' + (i === v.turn && v.phase === 'play' ? ' turn' : '') + (!v.inHand[i] ? ' folded' : '') },
      h('div', { class: 'bj-name' }, pWho(p), i === v.button ? badge('D', 'dealer') : null, h('span', { class: 'bj-chips' }, `${v.chips[i]}点`),
        v.bet[i] && v.phase === 'play' ? badge(`賭け ${v.bet[i]}`) : null, v.lastAct[i] ? badge(v.lastAct[i]) : null,
        v.showdown?.hands?.[i] && v.phase !== 'play' ? badge(v.showdown.hands[i], 'win') : null, v.phase !== 'play' ? delta(v.showdown?.net?.[i]) : null,
        out ? badge('チップなし') : null),
      h('div', { class: 'bj-cards' }, v.hole[i].map(c => cardEl(c))));
    wrap.append(r);
  });
  const t = v.turn;
  if (v.phase === 'play' && controls(ctx, t) && !v.players[t].cpu) {
    const maxBet = Math.max(...v.bet);
    const need = maxBet - v.bet[t];
    const cap = v.bet[t] + v.chips[t];
    const minTo = Math.min(cap, maxBet + v.minRaise);
    if (raiseTo == null || raiseTo < minTo || raiseTo > cap) raiseTo = minTo;
    const amt = h('span', { class: 'pk-amt' }, String(raiseTo));
    const range = h('input', { type: 'range', min: minTo, max: cap, step: Math.max(1, Math.round(v.bb / 2)), value: raiseTo, class: 'pk-range', oninput: e => { raiseTo = +e.target.value; amt.textContent = raiseTo === cap ? `${raiseTo}（オールイン）` : String(raiseTo); } });
    const preset = (label, x) => btn(label, () => { raiseTo = Math.max(minTo, Math.min(cap, x)); ctx.rerender?.(); });
    wrap.append(h('div', { class: 'pk-ctrl' },
      row(btn('降りる', () => ctx.send({ t: 'fold' }, t)), need ? btn(need >= v.chips[t] ? `オールインでコール ${v.chips[t]}` : `コール ${need}`, () => ctx.send({ t: 'call' }, t), 'green') : btn('チェック', () => ctx.send({ t: 'check' }, t), 'green')),
      cap > maxBet ? h('div', null,
        row(preset('最小', minTo), preset('ポットの半分', maxBet + Math.round(pot / 2)), preset('ポット', maxBet + pot), preset('オールイン', cap)),
        row(range, amt, btn(maxBet ? 'レイズ' : 'ベット', () => ctx.send({ t: 'raise', to: raiseTo }, t), 'primary'))) : null));
  }
  if (v.phase === 'handEnd') wrap.append(row(btn('次の回へ', () => ctx.send({ t: 'next' }, ctx.seat >= 0 ? ctx.seat : 0), 'primary')));
  return wrap;
}

// ================= ページワン =================
let p1Armed = false;
export function pageone(v, ctx) {
  const wrap = h('div', { style: { position: 'relative' } });
  const me = ctx.seat;
  const mine = Array.isArray(v.hands[me]) ? v.hands[me] : null;
  const myTurn = v.phase === 'play' && v.turn === me && controls(ctx, me);
  wrap.append(h('div', { class: 'opp' }, v.players.map((p, i) => i).filter(i => i !== me).map(i => h('div', { class: 'opp-box' + (i === v.turn ? ' turn' : '') },
    mini(typeof v.hands[i] === 'number' ? v.hands[i] : 0), h('div', { class: 'opp-name' }, pWho(v.players[i]), v.ranks[i] ? badge(`${v.ranks[i]}位`) : badge(`${v.hands[i]}枚`))))));
  // 場
  const shown = v.trick.length ? v.trick : v.trickDone || [];
  wrap.append(h('div', { class: 'po-trick' },
    v.lead ? h('div', { class: 'po-lead' }, h('span', { class: 'po-suit ' + (v.lead === 'H' || v.lead === 'D' ? 'red' : '') }, SUIT_MARK[v.lead]), `${SUIT_NAME[v.lead]}の場`) : h('div', { class: 'po-lead' }, v.trick.length ? '' : `${nameOf(v, v.turn)}さんが親`),
    h('div', { class: 'po-cards' + (v.trick.length ? '' : ' done') }, shown.map(t => h('div', { class: 'po-play' }, t.card ? cardEl(t.card) : h('div', { class: 'pk-slot' }, 'パス'), h('div', { class: 'pile-label' }, nameOf(v, t.seat))))),
    h('div', { class: 'pile-label' }, `山札 ${v.deckCount}枚`)));
  let msg;
  if (v.phase === 'over') msg = `ゲーム終了　1位：${nameOf(v, v.ranks.indexOf(1))}さん`;
  else if (myTurn) msg = v.lead ? (mine.some(c => c === 'JK' || suitOf(c) === v.lead) ? `${SUIT_NAME[v.lead]}かジョーカーを出してください` : `${SUIT_NAME[v.lead]}がないので、出せるまで山から引きます`) : 'あなたが親です。好きなカードを出してください';
  else msg = `${nameOf(v, v.turn)}さんの番です`;
  wrap.append(status(msg, myTurn));
  if (v.msg) wrap.append(note(v.msg));
  else if (!v.trick.length && v.trickWinner != null && v.phase === 'play') wrap.append(note(`${nameOf(v, v.trickWinner)}さんがいちばん強いカードで、次の親になりました`));
  if (mine) {
    const playable = c => myTurn && (!v.lead || c === 'JK' || suitOf(c) === v.lead);
    const play = c => {
      const p1 = mine.length === 2 ? p1Armed : false;
      p1Armed = false;
      if (c === 'JK' && !v.lead) {
        modal((box, close) => box.append(h('h2', null, 'マークを選んでください'), h('div', { class: 'row', style: { justifyContent: 'center' } },
          ['S', 'H', 'D', 'C'].map(su => h('button', { class: 'btn', onclick: () => { close(); ctx.send({ t: 'play', card: c, suit: su, p1 }, me); } }, `${SUIT_MARK[su]} ${SUIT_NAME[su]}`)))));
      } else ctx.send({ t: 'play', card: c, p1 }, me);
    };
    if (myTurn && v.lead && !mine.some(c => c === 'JK' || suitOf(c) === v.lead)) wrap.append(row(btn('山から1枚引く', () => ctx.send({ t: 'draw' }, me), 'primary')));
    if (myTurn && mine.length === 2) wrap.append(row(h('button', { class: 'btn ' + (p1Armed ? 'green' : 'pink'), onclick: () => { p1Armed = !p1Armed; ctx.rerender?.(); } }, p1Armed ? '「ページワン！」と言った ✓' : '「ページワン！」と言う'), h('span', { class: 'muted-felt' }, '言ってから最後から2枚目を出してね')));
    wrap.append(note(`あなたの手札　${mine.length}枚`));
    wrap.append(h('div', { class: 'hand' }, sortHand(mine).map(c => cardEl(c, { onclick: playable(c) ? () => play(c) : null, cls: playable(c) ? 'can' : myTurn ? 'dim' : '' }))));
  }
  return wrap;
}

// ================= セブンブリッジ =================
let sbSel = [];
export function sevenbridge(v, ctx) {
  const wrap = h('div', null);
  const me = ctx.seat;
  const mine = Array.isArray(v.hands[me]) ? v.hands[me] : null;
  sbSel = sbSel.filter(c => mine?.includes(c));
  const myTurn = v.phase === 'play' && v.turn === me && controls(ctx, me);
  wrap.append(h('div', { class: 'opp' }, v.players.map((p, i) => i).filter(i => i !== me).map(i => h('div', { class: 'opp-box' + (i === v.turn ? ' turn' : '') },
    mini(typeof v.hands[i] === 'number' ? v.hands[i] : v.hands[i].length), h('div', { class: 'opp-name' }, pWho(v.players[i]), badge(`${typeof v.hands[i] === 'number' ? v.hands[i] : v.hands[i].length}枚`))))));
  // 場の組
  const one = sbSel.length === 1 ? sbSel[0] : null;
  wrap.append(h('div', { class: 'sb-melds' }, v.melds.length ? v.melds.map(m => {
    const ok = myTurn && v.step === 'main' && one && canAdd(m, one);
    return h('div', { class: 'sb-meld' + (ok ? ' can' : ''), onclick: ok ? () => { sbSel = []; ctx.send({ t: 'add', card: one, meld: m.id }, me); } : null },
      h('div', { class: 'sb-cards' }, m.cards.map(c => cardEl(c, { cls: 'tiny' }))), h('div', { class: 'pile-label' }, nameOf(v, m.owner)));
  }) : h('div', { class: 'muted-felt' }, 'まだ組は出ていません')));
  const top = v.discard[v.discard.length - 1];
  wrap.append(h('div', { class: 'lc-center' },
    h('div', { style: { textAlign: 'center' } }, cardEl(null, { onclick: myTurn && v.step === 'draw' ? () => ctx.send({ t: 'draw' }, me) : null, cls: myTurn && v.step === 'draw' ? 'can' : '' }), h('div', { class: 'pile-label' }, `山 ${v.deckCount}`)),
    h('div', { style: { textAlign: 'center' } }, top ? cardEl(top) : h('div', { class: 'pk-slot' }), h('div', { class: 'pile-label' }, '捨て札'))));
  let msg;
  if (v.phase === 'roundEnd' || v.phase === 'over') {
    const R = v.roundResult;
    msg = R.winner < 0 ? '流局（山がなくなりました）' : `${nameOf(v, R.winner)}さんの上がり！`;
    if (v.phase === 'over') msg = 'ゲーム終了　' + msg;
  } else if (v.step === 'claim') msg = v.claim.who.includes(me) && controls(ctx, me) ? `${cardLabel(v.claim.card)}をポン／チーしますか？` : '捨て札を取る人がいるか待っています…';
  else if (myTurn) msg = v.step === 'draw' ? '山から1枚引いてください' : '組を出す・付ける、最後に1枚捨てます';
  else msg = `${nameOf(v, v.turn)}さんの番です`;
  wrap.append(status(msg, myTurn || (v.step === 'claim' && v.claim?.who.includes(me))));
  if (v.last?.call) wrap.append(note(`${nameOf(v, v.last.seat)}さんが${v.last.call}！`));
  if (v.phase !== 'play' && v.roundResult) {
    wrap.append(note(v.players.map((p, i) => `${p.name} ${v.roundResult.delta[i] > 0 ? '+' : ''}${v.roundResult.delta[i]}`).join('　')));
    if (v.phase === 'roundEnd') wrap.append(row(btn('次の回へ', () => ctx.send({ t: 'next' }, me >= 0 ? me : 0), 'primary')));
  }
  if (mine) {
    if (v.step === 'claim' && v.claim.who.includes(me) && controls(ctx, me)) {
      const c = v.claim.card;
      const same = mine.filter(x => rankOf(x) === rankOf(c));
      const opts = [];
      if (same.length >= 2) opts.push(btn(`ポン（${same.slice(0, 2).map(cardLabel).join('・')}）`, () => ctx.send({ t: 'pon', cards: same.slice(0, 2) }, me), 'primary'));
      if (me === (v.claimFrom + 1) % v.players.length) chiOptions(mine, c).forEach(pair => opts.push(btn(`チー（${pair.map(cardLabel).join('・')}）`, () => ctx.send({ t: 'chi', cards: pair }, me), 'green')));
      opts.push(btn('見送る', () => ctx.send({ t: 'skip' }, me)));
      wrap.append(row(...opts));
    }
    if (myTurn && v.step === 'main') {
      const ty = sbSel.length ? meldType(sbSel) : null;
      wrap.append(row(btn('選んだカードを組で出す', () => { const cs = sbSel; sbSel = []; ctx.send({ t: 'meld', cards: cs }, me); }, 'primary', !ty),
        btn('選んだ1枚を捨てる', () => { const c = sbSel[0]; sbSel = []; ctx.send({ t: 'discard', card: c }, me); }, 'pink', sbSel.length !== 1)));
      wrap.append(note(one ? '付けられる組は光っています。押すと付けます' : 'カードを押して選びます（もう一度押すと外れます）'));
    }
    wrap.append(note(`あなたの手札　${mine.length}枚`));
    wrap.append(h('div', { class: 'hand' }, sortHand(mine).map(c => cardEl(c, {
      cls: sbSel.includes(c) ? 'sel' : '',
      onclick: myTurn && v.step === 'main' ? () => { sbSel = sbSel.includes(c) ? sbSel.filter(x => x !== c) : [...sbSel, c]; ctx.rerender?.(); } : null,
    }))));
  }
  return wrap;
}

// ================= ソリティア =================
let solSel = null; // { t:'waste' } / { t:'tab', i, k } / { t:'found', i }
export function solitaire(v, ctx) {
  // 観戦のときは、全員の盤を小さく並べる
  if (ctx.seat < 0 && !ctx.local) {
    const wrap = h('div', null, status('観戦中：みんなの盤'));
    v.boards.forEach((b, i) => wrap.append(h('div', { class: 'sol-watch' }, h('div', { class: 'sol-watch-name' }, pWho(v.players[i]), badge(b.done ? 'クリア！' : b.gaveUp ? '終了' : `${SOL.foundCount(b)}/52`)), solBoard(v, ctx, i, b, false))));
    return wrap;
  }
  const wrap = h('div', null);
  const me = ctx.seat >= 0 ? ctx.seat : 0;
  const b = v.boards[me];
  if (!b || typeof b.found === 'number') { wrap.append(status('ほかの人のゲームを見ています')); return wrap; }
  const playing = v.phase === 'play' && !b.done && !b.gaveUp && controls(ctx, me);
  let msg;
  if (b.done) msg = 'クリア！おめでとうございます';
  else if (v.phase === 'over') msg = v.players.length > 1 ? `${nameOf(v, v.result.indexOf(1))}さんの勝ち` : 'ゲーム終了';
  else if (b.gaveUp) msg = 'ほかの人が終わるのを待っています';
  else msg = solSel ? '置きたい場所を押してください（同じカードをもう一度押すと右上へ）' : 'カードを押して選び、置きたい場所を押します';
  wrap.append(status(msg, playing), solBoard(v, ctx, me, b, playing));
  wrap.append(note(`右上に積んだ枚数 ${SOL.foundCount(b)}/52　手数 ${b.moves}`));
  if (playing) wrap.append(row(btn('ここでやめる', () => ctx.send({ t: 'giveup' }, me))));
  return wrap;
}
function solBoard(v, ctx, me, b, playing) {
  const send = a => ctx.send(a, me);
  const moveTo = to => { const from = solSel; solSel = null; send({ t: 'move', from, to }); };
  const tryFound = from => { solSel = null; send({ t: 'move', from, to: { t: 'found' } }); };
  const isSel = (t, i, k) => playing && solSel && solSel.t === t && (solSel.i === i || t === 'waste') && (t !== 'tab' || k >= solSel.k);
  const top = h('div', { class: 'sol-top' });
  top.append(h('div', { class: 'sol-pile' }, b.stockCount ? cardEl(null, { onclick: playing ? () => { solSel = null; send({ t: 'draw' }); } : null, cls: 'can' }) : h('div', { class: 'pk-slot click', onclick: playing ? () => { solSel = null; send({ t: 'draw' }); } : null }, '↺')));
  const w = b.waste;
  const wShow = w.slice(-(v.draw === 3 ? 3 : 1));
  top.append(h('div', { class: 'sol-pile waste' + (v.draw === 3 ? ' fan' : '') }, wShow.length ? wShow.map((c, k) => cardEl(c, k === wShow.length - 1 && playing ? {
    cls: isSel('waste') ? 'sel' : '',
    onclick: () => { if (isSel('waste')) tryFound({ t: 'waste' }); else { solSel = { t: 'waste' }; ctx.rerender?.(); } },
  } : {})) : h('div', { class: 'pk-slot' })));
  top.append(h('div', { class: 'sol-gap' }));
  for (const su of ['S', 'H', 'D', 'C']) {
    const f = b.found[su];
    const c = f[f.length - 1];
    top.append(h('div', { class: 'sol-pile', onclick: playing && solSel && solSel.t !== 'found' ? () => moveTo({ t: 'found', i: su }) : null },
      c ? cardEl(c, { cls: isSel('found', su) ? 'sel' : '', onclick: playing && !solSel ? e => { e.stopPropagation(); solSel = { t: 'found', i: su }; ctx.rerender?.(); } : null }) : h('div', { class: 'pk-slot found' + (su === 'H' || su === 'D' ? ' red' : '') }, SUIT_MARK[su])));
  }
  const tab = h('div', { class: 'sol-tab' });
  b.tab.forEach((p, i) => {
    const col = h('div', { class: 'sol-col', onclick: playing && solSel && !p.up.length ? () => moveTo({ t: 'tab', i }) : null });
    for (let k = 0; k < p.down; k++) col.append(cardEl(null, { cls: 'stk' }));
    p.up.forEach((c, k) => col.append(cardEl(c, {
      cls: 'stk' + (isSel('tab', i, k) ? ' sel' : ''),
      onclick: playing ? e => {
        e.stopPropagation();
        if (solSel && !(solSel.t === 'tab' && solSel.i === i)) return moveTo({ t: 'tab', i });
        if (solSel && solSel.t === 'tab' && solSel.i === i && solSel.k === k && k === p.up.length - 1) return tryFound({ t: 'tab', i, k });
        solSel = solSel && solSel.t === 'tab' && solSel.i === i && solSel.k === k ? null : { t: 'tab', i, k };
        ctx.rerender?.();
      } : null,
    })));
    if (!p.down && !p.up.length) col.append(h('div', { class: 'pk-slot' }, 'K'));
    tab.append(col);
  });
  return h('div', { class: 'sol' }, top, tab);
}

// ================= おいちょかぶ =================
const hanaRow = cs => h('div', { class: 'ok-cards' }, cs.map(c => (c ? hanaEl(c) : h('div', { class: 'hf back' }))));
export function oichokabu(v, ctx) {
  const wrap = h('div', null);
  const dealerOpen = v.phase !== 'play' && v.dealer.length && v.dealer.every(Boolean);
  wrap.append(h('div', { class: 'bj-row dealer' }, h('div', { class: 'bj-name' }, icon('hat', 24), '親（胴元）',
    dealerOpen ? h('span', { class: 'bj-total' }, v.dealerHand) : null), hanaRow(v.dealer)));
  const t = v.turn;
  wrap.append(status(v.phase === 'bet' ? `第${v.round}回／全${v.rounds}回　賭ける点を選んでください` : v.phase === 'play' ? (controls(ctx, t) ? 'もう1枚引くか決めてください' : `${nameOf(v, t)}さんの番です`) : v.phase === 'roundEnd' ? '勝負！' : 'ゲーム終了', v.phase === 'play' && controls(ctx, t)));
  const ST = { bet: '', ready: '賭けた', done: '', out: '休み' };
  v.players.forEach((p, i) => {
    const hd = v.hands[i].length ? oHand(v.hands[i], false) : null;
    const r = h('div', { class: 'bj-row' + (i === t ? ' turn' : '') },
      h('div', { class: 'bj-name' }, pWho(p), h('span', { class: 'bj-chips' }, `${v.chips[i]}点`), v.bets[i] ? badge(`賭け ${v.bets[i]}`) : null,
        hd ? h('span', { class: 'bj-total' }, `${hd.name}${hd.name === 'シッピン' || hd.name === 'アラシ' ? '' : '（' + oVal(v.hands[i]) + '）'}`) : null,
        ST[v.status[i]] ? badge(ST[v.status[i]]) : null, v.deltas ? delta(v.deltas[i]) : null),
      hanaRow(v.hands[i]));
    if (controls(ctx, i) && !p.cpu) {
      if (v.phase === 'bet' && v.status[i] === 'bet') r.append(h('div', { class: 'row' }, OBETS.filter(b => b <= v.chips[i]).map(b => btn(String(b), () => ctx.send({ t: 'bet', amount: b }, i))), btn('オール', () => ctx.send({ t: 'bet', amount: v.chips[i] }, i))));
      if (v.phase === 'play' && t === i) {
        const rule = oRule(v.hands[i]);
        r.append(h('div', { class: 'row' }, btn('もう1枚', () => ctx.send({ t: 'draw' }, i), 'primary', rule === 'no'), btn('これで勝負', () => ctx.send({ t: 'stand' }, i), '', rule === 'must'),
          h('span', { class: 'muted-felt' }, rule === 'must' ? '3以下は必ず引きます' : rule === 'no' ? '7以上は引けません' : '4〜6は選べます')));
      }
    }
    wrap.append(r);
  });
  if (v.phase === 'roundEnd') wrap.append(row(btn('次の回へ', () => ctx.send({ t: 'next' }, ctx.seat >= 0 ? ctx.seat : 0), 'primary')));
  return wrap;
}

// ================= 坊主めくり =================
const BOZU_ART = {
  tono: '<path d="M30 30 q20 -26 40 0 v6 h-40z" fill="#22344F"/><rect x="45" y="6" width="10" height="26" rx="4" fill="#22344F"/><circle cx="50" cy="46" r="13" fill="#F3DCC4" stroke="#22344F" stroke-width="2"/><path d="M24 96 q4 -32 26 -34 q22 2 26 34z" fill="#3E6B63" stroke="#22344F" stroke-width="2"/>',
  bozu: '<circle cx="50" cy="40" r="15" fill="#F3DCC4" stroke="#22344F" stroke-width="2"/><path d="M42 40 q8 5 16 0" stroke="#22344F" stroke-width="2" fill="none"/><path d="M22 96 q4 -38 28 -40 q24 2 28 40z" fill="#8A5A9E" stroke="#22344F" stroke-width="2"/><path d="M50 58 l-14 38 M50 58 l14 38" stroke="#D9A93A" stroke-width="3"/>',
  hime: '<path d="M30 46 q-4 -30 20 -32 q24 2 20 32 l6 46 h-52z" fill="#22344F"/><circle cx="50" cy="40" r="12" fill="#F3DCC4" stroke="#22344F" stroke-width="2"/><path d="M20 96 q6 -34 30 -36 q24 2 30 36z" fill="#C4553B" stroke="#22344F" stroke-width="2"/><path d="M28 96 q6 -26 22 -28 q16 2 22 28z" fill="#E3A6A1"/>',
  semimaru: '<path d="M32 46 q-2 -32 18 -32 q20 0 18 32z" fill="#6B5A47" stroke="#22344F" stroke-width="2"/><circle cx="50" cy="42" r="11" fill="#F3DCC4" stroke="#22344F" stroke-width="2"/><path d="M22 96 q4 -36 28 -38 q24 2 28 38z" fill="#6B5A47" stroke="#22344F" stroke-width="2"/><ellipse cx="66" cy="78" rx="11" ry="15" fill="#D9A93A" stroke="#22344F" stroke-width="2"/>',
  tenno: '<rect x="34" y="18" width="32" height="12" rx="3" fill="#22344F"/><path d="M48 18 v-12 h4 v12" fill="#22344F"/><circle cx="50" cy="44" r="13" fill="#F3DCC4" stroke="#22344F" stroke-width="2"/><path d="M22 96 q4 -34 28 -36 q24 2 28 36z" fill="#C6A04A" stroke="#22344F" stroke-width="2"/><rect x="6" y="94" width="88" height="8" fill="#fff"/><path d="M6 98 h88" stroke="#C4553B" stroke-width="3" stroke-dasharray="6 4"/>',
};
const BOZU_BG = { tono: '#E4ECE7', bozu: '#E9E1EF', hime: '#F7E6EA', semimaru: '#EDE6DA', tenno: '#F4ECD6' };
export function bozuCard(kind, big = false) {
  return h('div', { class: 'bz-card' + (big ? ' big' : ''), html: `<svg viewBox="0 0 100 130"><rect x="2" y="2" width="96" height="126" rx="6" fill="${BOZU_BG[kind]}" stroke="#22344F" stroke-width="2.5"/><g transform="translate(0 6)">${BOZU_ART[kind]}</g><rect x="2" y="104" width="96" height="24" rx="0" fill="#22344F"/><text x="50" y="122" text-anchor="middle" font-size="15" font-weight="700" fill="#fff" font-family="Zen Kaku Gothic New, sans-serif">${BOZU[kind]}</text></svg>` });
}
export function bozu(v, ctx) {
  const wrap = h('div', null);
  const t = v.turn;
  const myTurn = v.phase === 'play' && controls(ctx, t) && !v.players[t].cpu;
  wrap.append(h('div', { class: 'lc-center' },
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'bz-deck' + (myTurn ? ' can' : ''), onclick: myTurn ? () => ctx.send({ t: 'draw' }, t) : null }, h('span', null, '山')), h('div', { class: 'pile-label' }, `のこり ${v.deckCount}枚`)),
    h('div', { style: { textAlign: 'center' } }, v.last ? bozuCard(v.last.kind, true) : h('div', { class: 'bz-card big empty' }), h('div', { class: 'pile-label' }, v.last ? `${nameOf(v, v.last.seat)}さんがめくった札` : 'めくった札')),
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'bz-pool' }, String(v.pool)), h('div', { class: 'pile-label' }, '場の札'))));
  let msg;
  if (v.phase === 'over') { const best = Math.max(...v.held); msg = `ゲーム終了　いちばん多いのは${v.players.filter((_, i) => v.held[i] === best).map(p => p.name).join('・')}さん（${best}枚）`; }
  else msg = myTurn ? `${ctx.local && humansOf(ctx).length > 1 ? nameOf(v, t) + 'さん、' : ''}山を押して1枚めくってください` : `${nameOf(v, t)}さんの番です`;
  wrap.append(status(msg, myTurn));
  if (v.last?.msg) wrap.append(note(`${nameOf(v, v.last.seat)}さん：${v.last.msg}`));
  wrap.append(h('div', { class: 'bz-held' }, v.players.map((p, i) => h('div', { class: 'bz-seat' + (i === t ? ' turn' : '') }, pWho(p), h('b', null, `${v.held[i]}枚`)))));
  wrap.append(note(`殿はもらう・坊主は全部出す・姫は場をもらう${v.rule.semimaru ? '・蝉丸はほかの全員が出す' : ''}${v.rule.tenno ? '・天皇は全員の札をもらう' : ''}`));
  return wrap;
}
