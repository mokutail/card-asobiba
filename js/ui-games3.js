// こいこい・ばかっ花・チェス・囲碁の盤面
import { h, who as whoEl, modal } from './ui.js';
import { hanaEl } from './hanafuda-art.js';
import { kindOf, monthOf, nameOf as hanaName, sumYaku, KIND_LABEL } from './games/hanafuda.js';
import { SQ } from './games/chess.js';

const nameOf = (v, i) => v.players[i]?.name ?? '';
const status = (text, mine) => h('div', { class: 'status' + (mine ? ' mine' : '') }, text);
const note = text => h('div', { class: 'note-felt' }, text);
const btn = (label, onclick, cls = '', disabled = false) => h('button', { class: 'btn small ' + cls, onclick, disabled }, label);
// 1台モードで人が複数いるときは、操作する人の名前を添える
const humansOf = ctx => ctx.humans || [];
const canAct = (ctx, seat) => (ctx.local ? humansOf(ctx).includes(seat) : ctx.seat === seat);

// ================= 花札の共通部品 =================
function capturedRow(ids, small = true) {
  const groups = { hikari: [], tane: [], tan: [], kasu: [] };
  ids.forEach(id => groups[kindOf(id)].push(id));
  return h('div', { class: 'cap-row' }, Object.entries(groups).filter(([, g]) => g.length).map(([k, g]) =>
    h('div', { class: 'cap-group' }, h('div', { class: 'cap-stack' + (small ? ' small' : '') }, g.map(id => hanaEl(id))), h('span', { class: 'cap-label' }, `${KIND_LABEL[k]} ${g.length}`))));
}
const yakuText = ys => (ys.length ? ys.map(([n, p]) => `${n} ${p}`).join('・') : 'まだ役なし');

function hanaTable(v, ctx, opt) {
  const me = ctx.seat;
  const wrap = h('div', { style: { position: 'relative' } });
  const seats = opt.seats; // 盤に座っている人
  const turn = v.turn;
  const mine = me >= 0 && v.hands[me];

  // 相手（自分以外）
  wrap.append(h('div', { class: 'hf-opps' }, seats.filter(i => i !== me).map(i => h('div', { class: 'hf-opp' + (i === turn && v.phase !== 'monthEnd' ? ' turn' : '') },
    h('div', { class: 'row', style: { gap: '6px' } }, whoEl(v.players[i], 22), h('span', { class: 'muted-felt' }, `手札 ${v.counts[i]}枚`),
      opt.extra ? opt.extra(i) : null),
    capturedRow(v.got[i]),
    h('div', { class: 'muted-felt' }, yakuText(v.yakuNow[i]))))));

  // 場
  const pend = v.phase === 'choose' && v.pending;
  const choosing = pend && canAct(ctx, turn);
  wrap.append(h('div', { class: 'hf-field' },
    h('div', { class: 'hf-stock' }, hanaEl(null), h('span', null, `山 ${v.stockCount}`)),
    h('div', { class: 'hf-field-cards' }, v.field.map(id => hanaEl(id, {
      cls: pend && pend.options.includes(id) ? 'pick' : '',
      onclick: choosing && pend.options.includes(id) ? () => ctx.send({ t: 'choose', choice: id }, turn) : null,
    })))));

  // 最後の動き
  const L = v.last;
  if (L && L.seat != null && v.phase !== 'monthEnd') {
    const part = x => (x ? `${hanaName(x.card)}${x.taken.length ? `で${x.taken.length - 1}枚取った` : 'を場に置いた'}` : '');
    wrap.append(note(`${nameOf(v, L.seat)}：${[part(L.hand), L.draw ? '山から' + part(L.draw) : ''].filter(Boolean).join('　')}${L.koi === L.seat && L.koi != null ? '　「こいこい！」' : ''}`));
  }
  if (pend) wrap.append(status(choosing ? `「${hanaName(pend.card)}」と合わせる札を、光っている2枚から選んでください` : `${nameOf(v, turn)}さんが合わせる札を選んでいます`, choosing));
  return { wrap, mine, turn };
}

function myHanaArea(wrap, v, ctx, me, { canPlay }) {
  wrap.append(h('div', { class: 'hf-me' },
    h('div', { class: 'row', style: { gap: '6px' } }, whoEl(v.players[me], 24), h('span', { class: 'muted-felt' }, yakuText(v.yakuNow[me]))),
    capturedRow(v.got[me]),
    h('div', { class: 'hf-hand' }, (v.hands[me] || []).slice().sort((a, b) => monthOf(a) - monthOf(b)).map(id => hanaEl(id, {
      cls: canPlay && v.field.some(f => monthOf(f) === monthOf(id)) ? 'match' : '',
      onclick: canPlay ? () => ctx.send({ t: 'play', card: id }, me) : null,
    })))));
}

// ================= こいこい =================
export function koikoi(v, ctx) {
  const me = ctx.seat >= 0 ? ctx.seat : ctx.local ? v.turn : -1; // 観戦のときは2人とも相手側に並べる
  const c2 = { ...ctx, seat: me };
  const { wrap } = hanaTable(v, c2, { seats: [0, 1] });
  const myTurn = v.turn === me && canAct(ctx, me);
  wrap.prepend(h('div', { class: 'note-felt' }, `${v.month + 1}か月目／全${v.rule.months}か月　親：${nameOf(v, v.oya)}`));
  if (v.phase === 'play') wrap.append(status(myTurn ? '手札から1枚出してください（光っている札は場と合わせられます）' : `${nameOf(v, v.turn)}さんの番です`, myTurn));
  if (v.phase === 'koi') {
    const ys = v.yakuNow[v.turn];
    if (myTurn) {
      wrap.append(h('div', { class: 'secret' }, h('div', null, '役ができました！'), h('div', { class: 'big' }, yakuText(ys)), h('div', null, `いま上がると ${sumYaku(ys)}文（倍になる場合あり）`),
        h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } }, btn('勝負（ここで上がる）', () => ctx.send({ t: 'stop' }, me), 'primary'), btn('こいこい（続ける）', () => ctx.send({ t: 'koi' }, me), 'pink'))));
    } else wrap.append(status(`${nameOf(v, v.turn)}さんが「こいこい」するか考えています`));
  }
  if (v.phase === 'monthEnd') wrap.append(monthEndBox(v, ctx, v.monthResult.winner < 0 ? 'だれも上がりませんでした' :
    `${nameOf(v, v.monthResult.winner)}さんの上がり！ ${yakuText(v.monthResult.yaku)} → ${v.monthResult.pts}文${v.monthResult.notes.length ? `（${v.monthResult.notes.join('・')}）` : ''}`));
  if (v.phase === 'over') wrap.append(status('ゲーム終了'));
  if (v.hands[me]) myHanaArea(wrap, v, ctx, me, { canPlay: myTurn && v.phase === 'play' });
  return wrap;
}

function monthEndBox(v, ctx, text, rows) {
  return h('div', { class: 'secret' }, h('div', { class: 'big' }, `${v.month + 1}か月目の結果`), h('div', null, text), rows || null,
    h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: () => ctx.send({ t: 'next' }, ctx.seat >= 0 ? ctx.seat : 0) },
      v.month + 1 >= v.rule.months ? '結果を見る' : '次の月へ'));
}

// ================= ばかっ花 =================
export function bakappana(v, ctx) {
  const wrap0 = h('div', null);
  wrap0.append(h('div', { class: 'note-felt' }, `${v.month + 1}か月目／全${v.rule.months}か月　親：${nameOf(v, v.oya)}`));
  if (v.phase === 'decide') {
    const d = v.decide, who = d.order[d.idx];
    wrap0.append(status(`今月は3人で遊びます。${nameOf(v, who)}さん、出ますか？休みますか？`, canAct(ctx, who)),
      note(`出る：${d.ins.map(i => nameOf(v, i)).join('、') || 'まだいません'}　休み：${d.outs.map(i => nameOf(v, i)).join('、') || 'まだいません'}`));
    if (canAct(ctx, who) && !v.players[who].cpu) {
      wrap0.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } },
        btn(`${ctx.local ? nameOf(v, who) + '：' : ''}出る`, () => ctx.send({ t: 'in' }, who), 'primary'), btn('今月は休む', () => ctx.send({ t: 'out' }, who))));
    }
    return wrap0;
  }
  const active = v.active || [];
  // オンラインで今月休みの人は、3人全員の様子を見る
  const me = ctx.local ? (active.includes(ctx.seat) ? ctx.seat : (active.includes(v.turn) ? v.turn : active[0])) : (active.includes(ctx.seat) ? ctx.seat : -1);
  const { wrap } = hanaTable(v, { ...ctx, seat: me }, { seats: active, extra: i => h('span', { class: 'muted-felt' }, `札 ${v.pointsNow[i]}点`) });
  wrap.prepend(wrap0);
  const sitting = v.players.map((_, i) => i).filter(i => !active.includes(i));
  if (sitting.length) wrap.append(note(`今月お休み：${sitting.map(i => nameOf(v, i)).join('、')}`));
  const myTurn = v.turn === me && canAct(ctx, me);
  if (v.phase === 'play') wrap.append(status(myTurn ? '手札から1枚出してください（光っている札は場と合わせられます）' : `${nameOf(v, v.turn)}さんの番です`, myTurn));
  if (v.phase === 'monthEnd') {
    const rows = h('table', { class: 'list', style: { marginTop: '8px' } },
      h('tr', null, h('th', null, ''), h('th', { class: 'num' }, '札'), h('th', null, '役'), h('th', { class: 'num' }, 'この月')),
      v.monthResult.rows.map(r => h('tr', null, h('td', null, nameOf(v, r.seat)),
        h('td', { class: 'num' }, r.sitout ? '休み' : r.cardPts), h('td', null, r.sitout ? '' : yakuText(r.yaku)),
        h('td', { class: 'num' }, (r.delta > 0 ? '+' : '') + r.delta))));
    wrap.append(monthEndBox(v, ctx, '札の点数 − 88 ＋ 自分の役×2 − ほかの2人の役', rows));
  }
  if (v.phase === 'over') wrap.append(status('ゲーム終了'));
  if (me >= 0 && v.hands[me] && active.includes(me) && (ctx.local ? true : me === ctx.seat)) myHanaArea(wrap, v, ctx, me, { canPlay: myTurn && v.phase === 'play' });
  return wrap;
}

// ================= チェス =================
const PIECE = {
  P: '<circle cx="25" cy="17" r="7"/><path d="M17 40 q2 -12 8 -14 q6 2 8 14 z"/><rect x="12" y="40" width="26" height="5" rx="2"/>',
  R: '<path d="M14 12 h5 v4 h4 v-4 h4 v4 h4 v-4 h5 v9 l-3 3 v15 h-16 v-15 l-3 -3 z"/><rect x="11" y="39" width="28" height="6" rx="2"/>',
  N: '<path d="M16 40 q0 -14 6 -20 l-6 -2 l4 -6 q12 -2 16 8 q4 10 0 20 z"/><circle cx="26" cy="17" r="1.6" fill="var(--pc-hole)" stroke="none"/><rect x="11" y="39" width="28" height="6" rx="2"/>',
  B: '<path d="M25 7 q10 10 8 20 q-2 8 -8 9 q-6 -1 -8 -9 q-2 -10 8 -20z"/><path d="M27 14 l-6 8" stroke="var(--pc-hole)" stroke-width="2"/><rect x="13" y="38" width="24" height="7" rx="2"/>',
  Q: '<path d="M10 16 l6 18 h18 l6 -18 l-8 8 l-7 -14 l-7 14 z"/><circle cx="10" cy="14" r="3"/><circle cx="25" cy="8" r="3"/><circle cx="40" cy="14" r="3"/><rect x="12" y="36" width="26" height="9" rx="2"/>',
  K: '<path d="M23 4 h4 v4 h4 v4 h-4 v4 h-4 v-4 h-4 v-4 h4 z"/><path d="M13 22 q12 -8 24 0 l-3 14 h-18 z"/><rect x="12" y="36" width="26" height="9" rx="2"/>',
};
function pieceSvg(p) {
  const w = p === p.toUpperCase();
  return `<svg viewBox="0 0 50 50" class="pc ${w ? 'pc-w' : 'pc-b'}">${PIECE[p.toUpperCase()]}</svg>`;
}
let chessSel = null;
export function chess(v, ctx) {
  const wrap = h('div', null);
  const turnSeat = v.side === 'w' ? 0 : 1;
  const me = ctx.local ? (humansOf(ctx).includes(turnSeat) ? turnSeat : humansOf(ctx)[0]) : ctx.seat;
  const flip = me === 1;
  const myTurn = v.phase === 'play' && canAct(ctx, turnSeat) && (ctx.local || me === turnSeat);
  const targets = chessSel != null ? v.legal.filter(m => m[0] === chessSel) : [];
  const kingSq = v.check ? v.board.indexOf(v.side === 'w' ? 'K' : 'k') : -1;
  const board = h('div', { class: 'chess' + (flip ? ' flip' : '') });
  for (let k = 0; k < 64; k++) {
    const i = flip ? 63 - k : k;
    const r = i >> 3, c = i & 7;
    const p = v.board[i];
    const isTarget = targets.some(m => m[1] === i);
    const cell = h('div', {
      class: `sq ${(r + c) % 2 ? 'dk' : 'lt'}${v.last && (v.last.from === i || v.last.to === i) ? ' last' : ''}${chessSel === i ? ' sel' : ''}${isTarget ? (p !== '.' ? ' cap' : ' tgt') : ''}${i === kingSq ? ' chk' : ''}`,
      onclick: myTurn ? () => {
        if (isTarget) {
          const ms = targets.filter(m => m[1] === i);
          const from = chessSel;
          chessSel = null;
          if (ms.length > 1) {
            modal((box, close) => box.append(h('h2', null, 'どの駒に成りますか？'), h('div', { class: 'promo' }, [['q', 'クイーン'], ['r', 'ルーク'], ['b', 'ビショップ'], ['n', 'ナイト']].map(([pr, nm]) =>
              h('button', { class: 'btn', onclick: () => { close(); ctx.send({ t: 'move', from, to: i, promo: pr }, turnSeat); }, html: pieceSvg(v.side === 'w' ? pr.toUpperCase() : pr) + `<span>${nm}</span>` })))));
          } else ctx.send({ t: 'move', from, to: i }, turnSeat);
        } else if (p !== '.' && (p === p.toUpperCase()) === (v.side === 'w')) chessSel = chessSel === i ? null : i;
        else chessSel = null;
        ctx.rerender?.();
      } : null,
      'aria-label': SQ(i),
    });
    if (p !== '.') cell.innerHTML = pieceSvg(p);
    if (c === (flip ? 7 : 0)) cell.append(h('span', { class: 'coord r' }, String(8 - r)));
    if (r === (flip ? 0 : 7)) cell.append(h('span', { class: 'coord c' }, 'abcdefgh'[c]));
    board.append(cell);
  }
  let msg;
  if (v.phase === 'over') msg = v.winner < 0 ? v.reason : `${nameOf(v, v.winner)}さんの勝ち（${v.reason}）`;
  else msg = (myTurn ? `${ctx.local ? nameOf(v, turnSeat) + 'さん（' + (turnSeat ? '黒' : '白') + '）' : 'あなた'}の番です` : `${nameOf(v, turnSeat)}さんの番です`) + (v.check ? '　チェック！' : '');
  wrap.append(status(msg, myTurn), board);
  if (v.phase === 'play' && (ctx.local ? humansOf(ctx).length : ctx.seat >= 0)) wrap.append(resignRow(ctx, ctx.local ? turnSeat : me));
  return wrap;
}

let resignArmed = false;
function resignRow(ctx, seat) {
  return h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } },
    resignArmed
      ? [btn('本当に投了する', () => { resignArmed = false; ctx.send({ t: 'resign' }, seat); }, 'pink'), btn('やめる', () => { resignArmed = false; ctx.rerender?.(); })]
      : btn('投了する', () => { resignArmed = true; ctx.rerender?.(); }));
}

// ================= 囲碁 =================
export function go(v, ctx) {
  const wrap = h('div', null);
  const N = v.N;
  const me = ctx.local ? (humansOf(ctx).includes(v.turn) ? v.turn : humansOf(ctx)[0]) : ctx.seat;
  const myTurn = v.phase === 'play' && canAct(ctx, v.turn) && (ctx.local || me === v.turn);
  const scoring = v.phase === 'score';
  const pad = 1, cell = 10, size = (N - 1) * cell + pad * 2 * cell;
  const pos = i => [pad * cell + (i % N) * cell, pad * cell + Math.floor(i / N) * cell];
  const stars = N === 19 ? [3, 9, 15] : N === 13 ? [3, 6, 9] : [2, 4, 6];
  let svg = `<svg viewBox="0 0 ${size} ${size}" class="go-svg"><rect width="${size}" height="${size}" rx="4" fill="#E3C892"/>`;
  for (let k = 0; k < N; k++) {
    const a = pad * cell + k * cell, e = pad * cell + (N - 1) * cell;
    svg += `<line x1="${pad * cell}" y1="${a}" x2="${e}" y2="${a}" stroke="#5A4524" stroke-width=".5"/><line x1="${a}" y1="${pad * cell}" x2="${a}" y2="${e}" stroke="#5A4524" stroke-width=".5"/>`;
  }
  for (const r of stars) for (const c of stars) svg += `<circle cx="${pad * cell + c * cell}" cy="${pad * cell + r * cell}" r="1.1" fill="#5A4524"/>`;
  const dead = new Set(v.dead || []);
  for (let i = 0; i < N * N; i++) {
    const [x, y] = pos(i);
    if (v.board[i]) {
      const black = v.board[i] === 1;
      svg += `<circle cx="${x}" cy="${y}" r="4.6" fill="${black ? '#22344F' : '#FBF8F2'}" stroke="${black ? '#101A28' : '#9C9483'}" stroke-width=".5" opacity="${dead.has(i) ? 0.35 : 1}"/>`;
      if (v.last && v.last.i === i) svg += `<circle cx="${x}" cy="${y}" r="1.6" fill="#C4553B"/>`;
    } else if (v.terr && v.terr[i]) {
      svg += `<rect x="${x - 1.8}" y="${y - 1.8}" width="3.6" height="3.6" fill="${v.terr[i] === 1 ? '#22344F' : '#FBF8F2'}" stroke="#5A4524" stroke-width=".3"/>`;
    }
    if (v.terr && dead.has(i)) svg += `<rect x="${x - 1.8}" y="${y - 1.8}" width="3.6" height="3.6" fill="${v.board[i] === 1 ? '#FBF8F2' : '#22344F'}"/>`;
    svg += `<rect class="hit" data-i="${i}" x="${x - cell / 2}" y="${y - cell / 2}" width="${cell}" height="${cell}" fill="transparent"/>`;
  }
  svg += '</svg>';
  const board = h('div', { class: 'go-board', html: svg });
  const canToggle = scoring && (ctx.local ? humansOf(ctx).length > 0 : ctx.seat >= 0);
  board.addEventListener('click', e => {
    const i = e.target?.dataset?.i;
    if (i == null) return;
    if (myTurn && !v.board[+i]) ctx.send({ t: 'move', i: +i }, v.turn);
    else if (canToggle && v.board[+i]) ctx.send({ t: 'toggle', i: +i }, ctx.local ? humansOf(ctx)[0] : ctx.seat);
  });
  let msg;
  if (v.phase === 'over') msg = v.winner < 0 ? v.reason : `${nameOf(v, v.winner)}さん（${v.winner ? '白' : '黒'}）の勝ち　${v.reason}`;
  else if (scoring) msg = '終局です。死んでいる石を押して印を付け、よければ「これで数える」を押してください';
  else msg = myTurn ? `${ctx.local ? nameOf(v, v.turn) + 'さん（' + (v.turn ? '白' : '黒') + '）' : 'あなた'}の番です` : `${nameOf(v, v.turn)}さんの番です`;
  wrap.append(status(msg, myTurn || scoring), board);
  if (v.last?.pass && v.phase === 'play') wrap.append(note(`${nameOf(v, v.last.seat)}さんがパスしました`));
  if (scoring && v.est) {
    wrap.append(note(`いまの数え：黒 ${v.est.black}目　白 ${v.est.white}目（コミ${v.komi}込み）`));
    const agreeSeats = ctx.local ? humansOf(ctx) : [ctx.seat];
    wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } },
      agreeSeats.filter(i => i >= 0 && !v.agree[i]).map(i => btn(`${ctx.local && humansOf(ctx).length > 1 ? nameOf(v, i) + '：' : ''}これで数える`, () => ctx.send({ t: 'agree' }, i), 'primary')),
      btn('続きを打つ', () => ctx.send({ t: 'resume' }, ctx.local ? humansOf(ctx)[0] : ctx.seat))));
    wrap.append(note(`同意：${v.players.map((p, i) => `${p.name}${v.agree[i] ? '◯' : '…'}`).join('　')}`));
  }
  if (v.phase === 'over' && v.final) wrap.append(note(`黒 ${v.final.black}目　白 ${v.final.white}目`));
  if (v.phase === 'play' && (myTurn || (ctx.local && humansOf(ctx).includes(v.turn)))) {
    wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } }, btn('パス', () => ctx.send({ t: 'pass' }, v.turn)), resignRow(ctx, v.turn)));
  }
  return wrap;
}
