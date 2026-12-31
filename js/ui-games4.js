// 将棋・オセロ・五目並べ・バックギャモン・軍人将棋の盤面
import { h, modal } from './ui.js';
import { legal as shogiLegal, KANJI, HAND_ORDER, kindOf as shogiKind, sideOf as shogiSide } from './games/shogi.js';
import { movesOf as othMoves } from './games/othello.js';
import { N as GN } from './games/gomoku.js';
import BG, { stepsNow } from './games/backgammon.js';
import { W as GW, H as GH, SHORT, NAME as GNAME, HQ, canon, isGate } from './games/gunjin.js';

const nameOf = (v, i) => v.players[i]?.name ?? '';
const status = (text, mine) => h('div', { class: 'status' + (mine ? ' mine' : '') }, text);
const note = text => h('div', { class: 'note-felt' }, text);
const btn = (label, onclick, cls = '', disabled = false) => h('button', { class: 'btn small ' + cls, onclick, disabled }, label);
const humansOf = ctx => ctx.humans || [];
const canAct = (ctx, seat) => (ctx.local ? humansOf(ctx).includes(seat) : ctx.seat === seat);
const row = (...kids) => h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } }, ...kids);
// 1台で2人のときは向きを固定（席0が手前）。それ以外は自分が手前
const orientOf = (ctx, fallback = 0) => (ctx.local ? (humansOf(ctx).length === 1 ? humansOf(ctx)[0] : 0) : ctx.seat >= 0 ? ctx.seat : fallback);
const turnMsg = (v, ctx, seat, side) => (canAct(ctx, seat) ? `${ctx.local && humansOf(ctx).length > 1 ? nameOf(v, seat) + 'さん（' + side + '）' : 'あなた'}の番です` : `${nameOf(v, seat)}さんの番です`);
const overMsg = (v, sides) => (v.winner < 0 ? v.reason : `${nameOf(v, v.winner)}さん（${sides[v.winner]}）の勝ち　${v.reason || ''}`);

let resignArmed = false;
function resignBtn(ctx, seat) {
  return resignArmed
    ? [btn('本当に投了する', () => { resignArmed = false; ctx.send({ t: 'resign' }, seat); }, 'pink'), btn('やめる', () => { resignArmed = false; ctx.rerender?.(); })]
    : btn('投了する', () => { resignArmed = true; ctx.rerender?.(); });
}

// ================= 将棋 =================
let shogiSel = null; // { from } または { drop }
const pieceEl = (p, flip, opt = {}) => h('div', { class: 'sg-pc' + (flip ? ' flip' : '') + (p[0] === '+' ? ' pro' : '') + (opt.cls ? ' ' + opt.cls : '') }, h('span', null, KANJI[shogiKind(p)]));
export function shogi(v, ctx) {
  const wrap = h('div', null);
  const o = orientOf(ctx);
  const turn = v.side;
  const myTurn = v.phase === 'play' && canAct(ctx, turn);
  const moves = myTurn ? shogiLegal(v) : [];
  const targets = shogiSel ? moves.filter(m => (shogiSel.drop ? m.drop === shogiSel.drop : m.from === shogiSel.from)) : [];
  const sideName = i => (v.handicap ? (i === 0 ? '下手' : '上手') : i === 0 ? '先手' : '後手');
  const handRow = seat => h('div', { class: 'sg-hand' + (seat === o ? ' mine' : '') },
    h('span', { class: 'sg-hand-name' }, `${seat === 0 ? '☗' : '☖'}${nameOf(v, seat)}`),
    HAND_ORDER.filter(k => v.hands[seat][k]).map(k => {
      const el = h('div', { class: 'sg-hand-pc' + (shogiSel?.drop === k && turn === seat ? ' sel' : ''), onclick: myTurn && turn === seat ? () => { shogiSel = shogiSel?.drop === k ? null : { drop: k }; ctx.rerender?.(); } : null },
        pieceEl(seat === 0 ? k : k.toLowerCase(), seat !== o), v.hands[seat][k] > 1 ? h('b', null, v.hands[seat][k]) : null);
      return el;
    }),
    !HAND_ORDER.some(k => v.hands[seat][k]) ? h('span', { class: 'muted-felt' }, '持ち駒なし') : null);
  const kingAt = v.check ? v.board.indexOf(turn === 0 ? 'K' : 'k') : -1;
  const board = h('div', { class: 'shogi' });
  for (let k = 0; k < 81; k++) {
    const i = o === 1 ? 80 - k : k;
    const p = v.board[i];
    const t = targets.filter(m => m.to === i);
    const cell = h('div', {
      class: 'sg-sq' + (v.last && (v.last.to === i || v.last.from === i) ? ' last' : '') + (shogiSel?.from === i ? ' sel' : '') + (t.length ? (p ? ' cap' : ' tgt') : '') + (i === kingAt ? ' chk' : ''),
      onclick: myTurn ? () => {
        if (t.length) {
          const sel = shogiSel; shogiSel = null;
          const send = promo => ctx.send(sel.drop ? { t: 'move', drop: sel.drop, to: i } : { t: 'move', from: sel.from, to: i, promo }, turn);
          if (t.length > 1) modal((box, close) => box.append(h('h2', null, '成りますか？'), h('div', { class: 'row', style: { justifyContent: 'center' } },
            h('button', { class: 'btn primary', onclick: () => { close(); send(true); } }, '成る'), h('button', { class: 'btn', onclick: () => { close(); send(false); } }, '成らない'))));
          else send(!!t[0].promo);
        } else if (p && shogiSide(p) === turn) shogiSel = shogiSel?.from === i ? null : { from: i };
        else shogiSel = null;
        ctx.rerender?.();
      } : null,
    });
    if (p) cell.append(pieceEl(p, shogiSide(p) !== o));
    board.append(cell);
  }
  const files = h('div', { class: 'sg-files' }, [...Array(9)].map((_, c) => h('span', null, o === 1 ? c + 1 : 9 - c)));
  let msg = v.phase === 'over' ? overMsg(v, [sideName(0), sideName(1)]) : turnMsg(v, ctx, turn, sideName(turn)) + (v.check ? '　王手！' : '');
  wrap.append(status(msg, myTurn), handRow(1 - o), files, board, handRow(o));
  if (v.last?.label) wrap.append(note(`直前の手：${v.last.label}`));
  if (v.phase === 'play' && (ctx.local ? humansOf(ctx).includes(turn) : ctx.seat >= 0)) wrap.append(row(resignBtn(ctx, ctx.local ? turn : ctx.seat)));
  return wrap;
}

// ================= オセロ =================
export function othello(v, ctx) {
  const wrap = h('div', null);
  const myTurn = v.phase === 'play' && canAct(ctx, v.turn);
  const hints = myTurn ? new Set(othMoves(v.board, v.turn + 1)) : new Set();
  const flipped = new Set(v.last?.flips || []);
  const board = h('div', { class: 'oth' });
  for (let i = 0; i < 64; i++) {
    const c = v.board[i];
    const cell = h('div', { class: 'oth-sq' + (hints.has(i) ? ' hint' : ''), onclick: hints.has(i) ? () => ctx.send({ t: 'move', i }, v.turn) : null });
    if (c) cell.append(h('div', { class: `disc ${c === 1 ? 'b' : 'w'}${flipped.has(i) ? ' flipped' : ''}${v.last?.i === i ? ' last' : ''}` }));
    board.append(cell);
  }
  const cnt = k => v.board.filter(x => x === k).length;
  const msg = v.phase === 'over' ? (v.winner < 0 ? `引き分け（${cnt(1)}対${cnt(2)}）` : `${nameOf(v, v.winner)}さんの勝ち（黒${cnt(1)}・白${cnt(2)}）`) : turnMsg(v, ctx, v.turn, v.turn ? '白' : '黒');
  wrap.append(status(msg, myTurn), board);
  if (v.passed >= 0 && v.phase === 'play') wrap.append(note(`${nameOf(v, v.passed)}さんは置ける場所がないのでパスしました`));
  return wrap;
}

// ================= 五目並べ =================
export function gomoku(v, ctx) {
  const wrap = h('div', null);
  const myTurn = v.phase === 'play' && canAct(ctx, v.turn);
  const cell = 10, pad = 10, size = (GN - 1) * cell + pad * 2;
  let svg = `<svg viewBox="0 0 ${size} ${size}" class="go-svg"><rect width="${size}" height="${size}" rx="4" fill="#E9D3A4"/>`;
  for (let k = 0; k < GN; k++) {
    const a = pad + k * cell, e = pad + (GN - 1) * cell;
    svg += `<line x1="${pad}" y1="${a}" x2="${e}" y2="${a}" stroke="#6A5430" stroke-width=".5"/><line x1="${a}" y1="${pad}" x2="${a}" y2="${e}" stroke="#6A5430" stroke-width=".5"/>`;
  }
  for (const [r, c] of [[3, 3], [3, 11], [7, 7], [11, 3], [11, 11]]) svg += `<circle cx="${pad + c * cell}" cy="${pad + r * cell}" r="1.1" fill="#6A5430"/>`;
  for (let i = 0; i < GN * GN; i++) {
    const x = pad + (i % GN) * cell, y = pad + Math.floor(i / GN) * cell;
    if (v.board[i]) {
      const b = v.board[i] === 1;
      svg += `<circle cx="${x}" cy="${y}" r="4.5" fill="${b ? '#22344F' : '#FBF8F2'}" stroke="${b ? '#101A28' : '#9C9483'}" stroke-width=".5"/>`;
      if (v.last?.i === i) svg += `<circle cx="${x}" cy="${y}" r="1.5" fill="#C4553B"/>`;
    }
    svg += `<rect class="hit" data-i="${i}" x="${x - 5}" y="${y - 5}" width="10" height="10" fill="transparent"/>`;
  }
  svg += '</svg>';
  const board = h('div', { class: 'go-board', html: svg });
  board.addEventListener('click', e => { const i = e.target?.dataset?.i; if (i != null && myTurn && !v.board[+i]) ctx.send({ t: 'move', i: +i }, v.turn); });
  const msg = v.phase === 'over' ? overMsg(v, ['黒', '白']) : turnMsg(v, ctx, v.turn, v.turn ? '白' : '黒');
  wrap.append(status(msg, myTurn), board);
  if (v.rule === 'renju') wrap.append(note('連珠ルール：黒は三三・四四・長連（6つ以上）を打てません'));
  if (v.phase === 'play' && (ctx.local ? humansOf(ctx).includes(v.turn) : ctx.seat >= 0)) wrap.append(row(resignBtn(ctx, ctx.local ? v.turn : ctx.seat)));
  return wrap;
}

// ================= バックギャモン =================
let bgSel = null; // 盤の位置(0〜23) または 'bar'
export function backgammon(v, ctx) {
  const wrap = h('div', null);
  const o = orientOf(ctx);
  const turn = v.turn;
  const myTurn = (v.phase === 'move' || v.phase === 'roll') && canAct(ctx, turn);
  // 動かせる手を盤の位置に直す
  const steps = v.phase === 'move' && myTurn ? stepsNow(v).map(m => ({ ...m, bf: m.from === 24 ? 'bar' : BG.idx(turn, m.from), bt: m.to < 0 ? 'off' : BG.idx(turn, m.to) })) : [];
  const fromSet = new Set(steps.map(m => m.bf));
  const tgts = bgSel != null ? steps.filter(m => m.bf === bgSel) : [];
  const tgtSet = new Set(tgts.map(m => m.bt));
  const pick = to => {
    const ms = tgts.filter(m => m.bt === to).sort((a, b) => a.die - b.die);
    if (!ms.length) return;
    const m = ms[0];
    bgSel = null;
    ctx.send({ t: 'step', from: m.from, to: m.to, die: m.die }, turn);
  };
  // 見た目の座標
  const vp = i => (o === 0 ? i : 23 - i);
  const colX = p => (p < 6 ? 252 - p * 20 : p < 12 ? 108 - (p - 6) * 20 : p < 18 ? 8 + (p - 12) * 20 : 152 + (p - 18) * 20);
  let svg = `<svg viewBox="0 0 300 220" class="bg-svg"><rect x="0" y="0" width="300" height="220" rx="8" fill="#5B4632"/><rect x="6" y="6" width="268" height="208" rx="4" fill="#EFE3CC"/>
    <rect x="128" y="6" width="24" height="208" fill="#5B4632"/><rect x="277" y="6" width="20" height="100" rx="3" fill="#4A3828"/><rect x="277" y="114" width="20" height="100" rx="3" fill="#4A3828"/>`;
  const colors = ['#FBF8F2', '#22344F'];
  const stroke = ['#9C9483', '#0F1A2A'];
  for (let i = 0; i < 24; i++) {
    const p = vp(i), x = colX(p), top = p >= 12;
    const fill = p % 2 ? '#C4553B' : '#8FA88A';
    svg += top ? `<path d="M${x} 8 L${x + 20} 8 L${x + 10} 92 Z" fill="${fill}" opacity=".85"/>` : `<path d="M${x} 212 L${x + 20} 212 L${x + 10} 128 Z" fill="${fill}" opacity=".85"/>`;
    const n = Math.abs(v.pts[i]), who = v.pts[i] > 0 ? 0 : 1;
    for (let k = 0; k < Math.min(n, 5); k++) {
      const cy = top ? 17 + k * 17 : 203 - k * 17;
      svg += `<circle cx="${x + 10}" cy="${cy}" r="8.2" fill="${colors[who]}" stroke="${stroke[who]}" stroke-width="1"/>`;
    }
    if (n > 5) svg += `<text x="${x + 10}" y="${top ? 17 + 4 * 17 + 3.5 : 203 - 4 * 17 + 3.5}" font-size="9" text-anchor="middle" font-weight="700" fill="${who ? '#fff' : '#22344F'}">${n}</text>`;
    if (v.last && (v.last.to === i || v.last.from === i)) svg += `<rect x="${x + 2}" y="${top ? 94 : 120}" width="16" height="4" rx="2" fill="#D9A93A"/>`;
    if (tgtSet.has(i)) svg += `<rect x="${x}" y="${top ? 8 : 128}" width="20" height="84" fill="#D9A93A" opacity=".45"/>`;
    if (bgSel === i) svg += `<rect x="${x}" y="${top ? 8 : 128}" width="20" height="84" fill="none" stroke="#C4553B" stroke-width="2"/>`;
    svg += `<rect class="hit" data-k="${i}" x="${x}" y="${top ? 6 : 114}" width="20" height="100" fill="transparent"/>`;
  }
  // バー（手前の人のコマは下、相手は上）
  for (const seat of [0, 1]) {
    const mineSide = seat === o;
    for (let k = 0; k < Math.min(v.bar[seat], 4); k++) svg += `<circle cx="140" cy="${mineSide ? 190 - k * 17 : 30 + k * 17}" r="8.2" fill="${colors[seat]}" stroke="${stroke[seat]}"/>`;
    if (v.bar[seat] > 1) svg += `<text x="140" y="${mineSide ? 130 : 96}" font-size="10" fill="#fff" text-anchor="middle">${v.bar[seat]}</text>`;
    // ゴール
    const oy = mineSide ? 114 : 6;
    for (let k = 0; k < v.off[seat]; k++) svg += `<rect x="279" y="${mineSide ? 208 - k * 6 : 8 + k * 6}" width="16" height="4.5" rx="1.5" fill="${colors[seat]}" stroke="${stroke[seat]}" stroke-width=".5"/>`;
    if (mineSide && tgtSet.has('off')) svg += `<rect x="277" y="${oy}" width="20" height="100" rx="3" fill="#D9A93A" opacity=".5"/>`;
  }
  if (bgSel === 'bar') svg += `<rect x="129" y="110" width="22" height="104" fill="none" stroke="#C4553B" stroke-width="2"/>`;
  svg += `<rect class="hit" data-k="bar" x="128" y="110" width="24" height="104" fill="transparent"/><rect class="hit" data-k="off" x="274" y="114" width="26" height="100" fill="transparent"/>`;
  svg += '</svg>';
  const board = h('div', { class: 'bg-board', html: svg });
  board.addEventListener('click', e => {
    let k = e.target?.dataset?.k;
    if (k == null || !myTurn || v.phase !== 'move') return;
    if (k !== 'bar' && k !== 'off') k = +k;
    if (bgSel != null && tgtSet.has(k)) return pick(k);
    if (fromSet.has(k)) { bgSel = bgSel === k ? null : k; ctx.rerender?.(); return; }
    // 1つの位置からしか動かせないときは、行き先を押すだけでよい
    const only = steps.filter(m => m.bt === k);
    if (only.length && new Set(only.map(m => m.bf)).size === 1) { bgSel = only[0].bf; pick(k); return; }
    bgSel = null; ctx.rerender?.();
  });
  const sides = ['白', '紺'];
  let msg;
  if (v.phase === 'over') msg = `${nameOf(v, v.winner)}さん（${sides[v.winner]}）の勝ち`;
  else if (v.phase === 'gameEnd') msg = `${nameOf(v, v.gameResult.winner)}さんが${v.gameResult.pts}点${v.gameResult.kind ? '（' + v.gameResult.kind + '）' : ''}。次のゲームへ…`;
  else msg = turnMsg(v, ctx, turn, sides[turn]) + (v.phase === 'roll' ? '　サイコロを振ってください' : myTurn ? '　動かすコマを押してください' : '');
  wrap.append(status(msg, myTurn));
  const dice = h('div', { class: 'bg-dice' }, (v.rolled || []).map((d, k) => h('span', { class: 'die' + (v.phase === 'move' && v.dice.length < (v.rolled[0] === v.rolled[1] ? 4 : 2) && !v.dice.includes(d) ? ' used' : '') }, String(d))),
    v.phase === 'move' && v.rolled?.[0] === v.rolled?.[1] ? h('span', { class: 'muted-felt' }, `ゾロ目：あと${v.dice.length}回`) : null);
  wrap.append(dice, board);
  if (myTurn && v.phase === 'roll') wrap.append(row(btn('サイコロを振る', () => ctx.send({ t: 'roll' }, turn), 'primary')));
  if (v.last?.stuck) wrap.append(note(`${nameOf(v, v.last.seat)}さんは動かせる手がありませんでした`));
  wrap.append(note(`残りの歩数　${nameOf(v, 0)}：${BG.pip(v, 0)}　${nameOf(v, 1)}：${BG.pip(v, 1)}${v.match > 1 ? `　（${v.match}点先取）` : ''}`));
  return wrap;
}

// ================= 軍人将棋 =================
let gjSel = null;
export function gunjin(v, ctx) {
  const wrap = h('div', null);
  const me = ctx.local ? (v.phase === 'setup' ? v.ready.indexOf(false) : v.turn) : ctx.seat;
  const o = me >= 0 ? me : 0;
  const myTurn = v.phase === 'play' && canAct(ctx, v.turn) && (ctx.local || ctx.seat === v.turn);
  const setupMine = v.phase === 'setup' && me >= 0 && canAct(ctx, me) && !v.ready[me];
  const tg = gjSel != null && myTurn ? (v.myMoves || []).filter(m => m.from === gjSel).map(m => m.to) : [];
  const movable = new Set((v.myMoves || []).map(m => m.from));
  const grid = h('div', { class: 'gj' });
  const place = (el, vr, vc, span = 1) => { el.style.gridRow = String(vr + 1); el.style.gridColumn = `${vc + 1} / span ${span}`; grid.append(el); };
  for (let i = 0; i < GW * GH; i++) {
    if (canon(i) !== i) continue;
    const r = Math.floor(i / GW), c = i % GW;
    const vr0 = o === 0 ? r : GH - 1 - r;
    const vr = vr0 >= 4 ? vr0 + 1 : vr0; // 川の段をはさむ
    const hq = i === HQ[0] || i === HQ[1];
    let vc = o === 0 ? c : GW - 1 - c;
    if (hq && o === 1) vc -= 1;
    const pc = v.board[i];
    const isT = tg.includes(i);
    const cls = 'gj-sq' + (hq ? ' hq' : '') + (isGate(0, i) || isGate(1, i) ? ' gate' : '') + (v.last && (v.last.to === i || v.last.from === i) ? ' last' : '') + (gjSel === i ? ' sel' : '') + (isT ? (pc ? ' cap' : ' tgt') : '');
    const cell = h('div', {
      class: cls,
      onclick: () => {
        if (setupMine && pc && pc.o === me) {
          if (gjSel == null) gjSel = i;
          else if (gjSel === i) gjSel = null;
          else { const a = gjSel; gjSel = null; ctx.send({ t: 'swap', a, b: i }, me); return; }
          ctx.rerender?.(); return;
        }
        if (!myTurn) return;
        if (isT) { const f = gjSel; gjSel = null; ctx.send({ t: 'move', from: f, to: i }, v.turn); return; }
        gjSel = pc && pc.o === v.turn && movable.has(i) ? (gjSel === i ? null : i) : null;
        ctx.rerender?.();
      },
    });
    if (hq) cell.append(h('span', { class: 'gj-hq' }, '総司令部'));
    if (pc) cell.append(h('div', { class: `gj-pc s${pc.o}${pc.p ? '' : ' hidden'}${pc.o !== o ? ' far' : ''}` }, pc.p ? SHORT[pc.p] : ''));
    place(cell, vr, vc, hq ? 2 : 1);
  }
  // 川と突入口
  for (let c = 0; c < GW; c++) place(h('div', { class: 'gj-river' + ([1, 4].includes(o === 0 ? c : GW - 1 - c) ? ' bridge' : '') }), 4, c);
  let msg;
  if (v.phase === 'setup') msg = setupMine ? '駒の配置を決めてください（2つ押すと入れ替わります）' : v.ready[me] ? '相手の準備を待っています' : '相手が駒を並べています';
  else if (v.phase === 'over') msg = overMsg(v, [nameOf(v, 0), nameOf(v, 1)]).replace(/（.*?）の勝ち/, 'の勝ち');
  else msg = myTurn ? `${ctx.local && humansOf(ctx).length > 1 ? nameOf(v, v.turn) + 'さん' : 'あなた'}の番です` : `${nameOf(v, v.turn)}さんの番です`;
  wrap.append(status(msg, myTurn || setupMine), grid);
  if (setupMine) wrap.append(row(btn('おまかせで並べ直す', () => { gjSel = null; ctx.send({ t: 'shuffle' }, me); }), btn('これで準備OK', () => { gjSel = null; ctx.send({ t: 'ready' }, me); }, 'primary')));
  const L = v.last;
  if (L && L.battle && v.phase !== 'setup') {
    const res = { win: '勝ち', lose: '負け', draw: '相打ち' }[L.battle];
    const mine = L.seat === o;
    const nm = p => (p ? GNAME[p] : '？');
    wrap.append(note(mine ? `審判：あなたの${nm(L.attacker)}が攻めて、${res}` : `審判：${nameOf(v, L.seat)}さんが攻めてきて、あなたの${nm(L.defender)}は${{ win: '負け', lose: '勝ち', draw: '相打ち' }[L.battle]}`));
  }
  if (v.phase !== 'setup') {
    const myLost = Array.isArray(v.lost[o]) ? v.lost[o] : [];
    const oppLost = Array.isArray(v.lost[1 - o]) ? v.lost[1 - o].length : v.lost[1 - o];
    wrap.append(note(`取られた駒：${myLost.length ? myLost.map(p => GNAME[p]).join('・') : 'なし'}　／　相手が失った駒：${oppLost}個`));
    if (v.phase === 'over' && Array.isArray(v.lost[1 - o])) wrap.append(note(`相手が失った駒：${v.lost[1 - o].map(p => GNAME[p]).join('・') || 'なし'}`));
  }
  if (v.phase === 'play' && (ctx.local ? humansOf(ctx).includes(v.turn) : ctx.seat >= 0)) wrap.append(row(resignBtn(ctx, ctx.local ? v.turn : ctx.seat)));
  return wrap;
}
