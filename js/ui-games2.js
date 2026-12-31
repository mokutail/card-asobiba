// 追加ゲームの盤面（ラストコール・大富豪・ダウト・スピード・ブラックジャック・ハイ＆ロー）
import { h, cardEl, modal } from './ui.js';
import { sortHand, cardLabel, rankOf, RANK_LABEL } from './games/cards.js';
import { COLORS, COLOR_NAME } from './games/lastcall.js';
import { titleOf } from './games/daifugo.js';
import { total, BETS } from './games/blackjack.js';
import { GUESS } from './games/highlow.js';

const nameOf = (v, i) => v.players[i]?.name ?? '';
const status = (text, mine) => h('div', { class: 'status' + (mine ? ' mine' : '') }, text);
const note = text => h('div', { class: 'muted', style: { color: '#d6eae0', textAlign: 'center', marginTop: '6px' } }, text);
const flash = text => h('div', { class: 'flash' }, text);
const btn = (label, onclick, cls = '', disabled = false) => h('button', { class: 'btn small ' + cls, onclick, disabled }, label);
const miniBacks = (n, max = 10) => h('div', { class: 'mini' }, [...Array(Math.min(n, max))].map(() => cardEl(null)));
// 1台モードで人が複数いるとき、操作する人の名前を添える
const who = (v, ctx, i) => (ctx.local && (ctx.humans || []).length > 1 ? `${v.players[i].icon}${nameOf(v, i)}：` : '');

let seen = {}; // 直前に見たイベント番号（フラッシュ表示用）
const fresh = (key, id) => { if (id == null || seen[key] === id) return false; seen[key] = id; return true; };

// ================= ラストコール！ =================
const LC_SYM = { s: '⊘', r: '⇄', d: '+2' };
export function lcCard(c, opt = {}) {
  if (!c) return h('div', { class: 'lc back ' + (opt.cls || ''), onclick: opt.onclick }, h('span', null, 'LAST', h('br'), 'CALL'));
  const wild = c[0] === 'W';
  const k = wild ? (c === 'W4' ? '+4' : '★') : LC_SYM[c.slice(1)] || c.slice(1);
  return h('div', { class: `lc ${wild ? 'lc-W' : 'lc-' + c[0]} ${opt.onclick ? 'click' : ''} ${opt.cls || ''}`, onclick: opt.onclick },
    h('span', { class: 'lc-corner' }, k), h('span', { class: 'lc-mid' }, k));
}

let lcCallArmed = false;
export function lastcall(v, ctx, turn) {
  const wrap = h('div', { style: { position: 'relative' } });
  const me = ctx.seat;
  const myTurn = v.phase === 'play' && turn === me;
  const others = v.players.map((_, i) => i).filter(i => i !== me);
  wrap.append(h('div', { class: 'opp' }, others.map(i => h('div', { style: { textAlign: 'center' } },
    miniBacks(v.counts[i]),
    h('div', { style: { fontSize: '12px', marginTop: '4px' } }, `${v.players[i].icon} ${v.players[i].name}`, v.called[i] && v.counts[i] === 1 ? h('span', { class: 'badge' }, 'ラストコール！') : null)))));

  const playable = new Set(v.playable || []);
  const canDraw = myTurn && !(v.drawn && v.drawn.seat === me);
  wrap.append(h('div', { class: 'lc-center' },
    h('div', { style: { textAlign: 'center' } }, lcCard(null, { onclick: canDraw ? () => ctx.send({ t: 'draw' }) : null, cls: canDraw ? 'click glowc' : '' }),
      h('div', { class: 'pile-label' }, canDraw ? (v.pending ? `${v.pending}枚引く` : '引く') : `山 ${v.deckCount}`)),
    h('div', { style: { textAlign: 'center' } }, lcCard(v.top, { cls: 'ring-' + v.color }),
      h('div', { class: 'pile-label' }, `いまの色：${COLOR_NAME[v.color]}`)),
    h('div', { class: 'lc-info' }, h('div', { style: { fontSize: '26px' } }, v.dir > 0 ? '↻' : '↺'), v.pending ? h('div', { class: 'badge big' }, `+${v.pending}`) : null)));

  let msg;
  if (v.phase === 'over') msg = `${nameOf(v, v.winner)}さんが上がりました！`;
  else if (myTurn && v.drawn?.seat === me) msg = '引いたカードを出しますか？';
  else if (myTurn) msg = v.pending ? `+${v.pending}！ ドローカードを重ねるか、まとめて引いてください` : 'あなたの番です。同じ色か同じ数字を出してください';
  else msg = `${nameOf(v, turn)}さんの番です`;
  wrap.append(status(msg, myTurn));

  const L = v.last;
  if (L) {
    let t = '';
    if (L.t === 'play') t = `${nameOf(v, L.seat)}さんが出しました${L.color && L.c?.[0] === 'W' ? `（色は${COLOR_NAME[L.color]}）` : ''}`;
    if (L.t === 'draw') t = `${nameOf(v, L.seat)}さんが1枚引きました`;
    if (L.t === 'take') t = `${nameOf(v, L.seat)}さんが${L.n}枚引きました`;
    if (L.t === 'keep') t = `${nameOf(v, L.seat)}さんはパスしました`;
    if (L.victim != null) t += ` → ${nameOf(v, L.victim)}さんが${L.drew}枚引いて休み`;
    if (L.penalty) t += '　ラストコールを忘れて2枚追加！';
    wrap.append(note(t));
    const id = JSON.stringify(L) + v.counts.join();
    if (fresh('lc', id) && (L.call || L.penalty)) wrap.append(flash(L.call ? `${nameOf(v, L.seat)}「ラストコール！」` : 'ラストコール忘れ！ +2枚'));
  }

  const mine = v.hands[me];
  if (mine) {
    const play = c => {
      const go = color => { ctx.send({ t: 'play', c, color, call: lcCallArmed }); lcCallArmed = false; };
      if (c[0] === 'W') {
        modal((box, close) => box.append(h('h2', null, '色を選んでください'),
          h('div', { class: 'color-pick' }, COLORS.map(col => h('button', { class: 'cp cp-' + col, onclick: () => { close(); go(col); } }, COLOR_NAME[col])))));
      } else go();
    };
    const order = { R: 0, Y: 1, G: 2, B: 3, W: 4 };
    const sorted = [...mine].sort((a, b) => order[a[0]] - order[b[0]] || a.localeCompare(b));
    wrap.append(h('div', { class: 'hand lc-hand' }, sorted.map(c => lcCard(c, {
      cls: myTurn && playable.has(c) ? 'glowc' : myTurn ? 'dim' : '',
      onclick: myTurn && playable.has(c) ? () => play(c) : null,
    }))));
    const row = h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } });
    if (myTurn && mine.length === 2 && playable.size) {
      row.append(h('button', { class: 'btn ' + (lcCallArmed ? 'green' : 'primary'), onclick: () => { lcCallArmed = !lcCallArmed; ctx.rerender?.(); } },
        lcCallArmed ? '✓ ラストコール済み（このあと出す）' : '📣 ラストコール！'));
    }
    if (myTurn && v.drawn?.seat === me) row.append(btn('出さずにパス', () => ctx.send({ t: 'pass' })));
    wrap.append(row);
  }
  return wrap;
}

// ================= 大富豪 =================
let dfSel = new Set();
export function daifugo(v, ctx, turn) {
  const wrap = h('div', { style: { position: 'relative' } });
  const me = ctx.seat;
  const myTurn = v.phase === 'play' && turn === me;
  const n = v.players.length;
  const others = v.players.map((_, i) => i).filter(i => i !== me);
  wrap.append(h('div', { class: 'opp' }, others.map(i => h('div', { style: { textAlign: 'center' } },
    v.ranks[i] ? h('div', { class: 'badge' }, titleOf(v.ranks[i], n)) : miniBacks(v.counts[i]),
    h('div', { style: { fontSize: '12px', marginTop: '4px' } }, `${v.players[i].icon} ${v.players[i].name}${v.passed.includes(i) ? '（パス）' : ''}`)))));

  const flags = [v.rev ? '革命中' : null, v.jb ? '11バック中' : null].filter(Boolean);
  wrap.append(h('div', { class: 'field-box' },
    v.field ? h('div', { class: 'row', style: { justifyContent: 'center', gap: '6px' } }, v.field.cards.map(c => cardEl(c))) : h('div', { class: 'muted', style: { color: '#cfe5da' } }, '場は空です'),
    flags.length ? h('div', { class: 'badge', style: { marginTop: '8px' } }, flags.join('・') + '（強さが逆）') : null));

  let msg;
  if (v.phase === 'over') msg = 'ゲーム終了';
  else if (myTurn) msg = v.field ? `場より強い${v.field.n}枚${v.field.type === 'seq' ? 'の階段' : ''}を出すか、パスしてください` : 'あなたからです。好きなカードを出してください';
  else msg = `${nameOf(v, turn)}さんの番です`;
  wrap.append(status(msg, myTurn));

  const L = v.last;
  if (L) {
    let t = L.t === 'pass' ? `${nameOf(v, L.seat)}さんはパス${L.cleared ? ' → 場が流れました' : ''}` : `${nameOf(v, L.seat)}さんが ${L.cards.map(cardLabel).join(' ')} を出しました`;
    if (L.out) t += '　上がり！';
    wrap.append(note(t));
    const id = JSON.stringify(L);
    if (fresh('df', id)) {
      const f = [L.kakumei ? '革命！' : '', L.eight ? '8切り！' : '', L.jback ? '11バック！' : ''].filter(Boolean).join(' ');
      if (f) wrap.append(flash(f));
    }
  }

  const mine = v.hands[me];
  if (mine && !v.ranks[me]) {
    const order = c => (c === 'JK' ? 99 : ((rankOf(c) + 10) % 13));
    const sorted = [...mine].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
    // 選択は「並び順の番号」で持つ（ジョーカーが2枚あっても区別できるように）
    const key = sorted.join(',');
    if (dfSel.key !== key) dfSel = Object.assign(new Set(), { key });
    wrap.append(h('div', { class: 'hand' }, sorted.map((c, k) => cardEl(c, {
      cls: dfSel.has(k) ? 'sel' : '',
      onclick: myTurn ? () => { dfSel.has(k) ? dfSel.delete(k) : dfSel.add(k); ctx.rerender?.(); } : null,
    }))));
    const picked = () => [...dfSel].map(k => sorted[k]);
    if (myTurn) {
      wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } },
        h('button', { class: 'btn primary', disabled: !dfSel.size, onclick: () => { const cards = picked(); dfSel = new Set(); ctx.send({ t: 'play', cards }); } }, `出す（${dfSel.size}枚）`),
        v.field ? btn('パス', () => { dfSel = new Set(); ctx.send({ t: 'pass' }); }) : null));
      wrap.append(note('出したいカードをタップして選んでから「出す」。同じ数字は何枚でも、ジョーカーは何にでもなれます。'));
    }
  } else if (mine && v.ranks[me]) {
    wrap.append(note(`あなたは${titleOf(v.ranks[me], n)}で上がりました`));
  }
  return wrap;
}

// ================= ダウト =================
let dtSel = new Set();
export function doubt(v, ctx, turn) {
  const wrap = h('div', { style: { position: 'relative' } });
  const me = ctx.seat;
  const myTurn = v.phase === 'play' && turn === me;
  const others = v.players.map((_, i) => i).filter(i => i !== me);
  wrap.append(h('div', { class: 'opp' }, others.map(i => h('div', { style: { textAlign: 'center' } },
    miniBacks(v.counts[i], 12), h('div', { style: { fontSize: '12px', marginTop: '4px' } }, `${v.players[i].icon} ${v.players[i].name}：${v.counts[i]}枚`)))));

  const num = v.claim ? v.claim.num : v.num;
  wrap.append(h('div', { class: 'lc-center' },
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'pile' }, miniBacks(Math.min(v.pileCount, 8), 8)), h('div', { class: 'pile-label' }, `場 ${v.pileCount}枚`)),
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'num-big' }, RANK_LABEL[num]), h('div', { class: 'pile-label' }, v.claim ? '出されたカード' : '次に出す数字'))));

  if (v.phase === 'window') {
    const c = v.claim;
    wrap.append(status(`${nameOf(v, c.seat)}さん「${RANK_LABEL[c.num]}を${c.n}枚」……本当？`, true), h('div', { class: 'timer' }, h('div', { class: 'timer-bar' })));
    const doubters = ctx.local ? (ctx.humans || []).filter(i => i !== c.seat) : (me >= 0 && me !== c.seat ? [me] : []);
    wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '10px' } },
      doubters.map(i => h('button', { class: 'btn primary', onclick: () => ctx.send({ t: 'doubt' }, i) }, `${who(v, ctx, i)}ダウト！`))));
  } else if (v.phase === 'reveal') {
    const L = v.last;
    wrap.append(status(`${nameOf(v, L.by)}さんの「ダウト！」`, true),
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '6px', margin: '8px 0' } }, L.cards.map(c => cardEl(c, { cls: rankOf(c) === L.num ? '' : 'bad' }))),
      note(L.lie ? `うそでした！ ${nameOf(v, L.loser)}さんが場の${L.taken}枚を引き取ります` : `本当でした！ ${nameOf(v, L.loser)}さんが場の${L.taken}枚を引き取ります`));
    if (fresh('dt', L.id + '-' + L.by)) wrap.append(flash(L.lie ? 'うそ発覚！' : '本当だった！'));
  } else {
    let msg = v.phase === 'over' ? `${nameOf(v, v.winner)}さんが上がりました！` : myTurn ? `あなたの番です。「${RANK_LABEL[v.num]}」として1〜4枚出してください（うそもOK）` : `${nameOf(v, turn)}さんの番です`;
    wrap.append(status(msg, myTurn));
    if (v.last?.safe) wrap.append(note(`${nameOf(v, v.last.seat)}さんの${v.last.n}枚は、誰もダウトしませんでした`));
  }

  const mine = v.hands[me];
  if (mine && v.phase !== 'window' && v.phase !== 'reveal') {
    dtSel = new Set([...dtSel].filter(c => mine.includes(c)));
    wrap.append(h('div', { class: 'hand' }, sortHand(mine).map(c => cardEl(c, {
      cls: dtSel.has(c) ? 'sel' : '',
      onclick: myTurn ? () => { if (dtSel.has(c)) dtSel.delete(c); else if (dtSel.size < 4) dtSel.add(c); ctx.rerender?.(); } : null,
    }))));
    if (myTurn) wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } },
      h('button', { class: 'btn primary', disabled: !dtSel.size, onclick: () => { const cards = [...dtSel]; dtSel = new Set(); ctx.send({ t: 'play', cards }); } },
        `「${RANK_LABEL[v.num]}」として${dtSel.size}枚出す`)));
  } else if (mine && ctx.local === false) {
    wrap.append(note(`あなたの手札 ${mine.length}枚`));
  }
  return wrap;
}

// ================= スピード =================
export function speed(v, ctx) {
  const wrap = h('div', { style: { position: 'relative' } });
  const me = ctx.seat >= 0 ? ctx.seat : 0;
  const op = 1 - me;
  const localBoth = ctx.local && (ctx.humans || []).length === 2;
  const fieldRow = (seat, clickable) => h('div', { class: 'speed-field' }, v.fields[seat].map((c, i) => (c
    ? cardEl(c, { onclick: clickable && v.phase === 'play' ? () => {
      const p = [0, 1].find(k => v.tops[k] && fits(c, v.tops[k]));
      if (p !== undefined) ctx.send({ t: 'play', i, p }, seat);
    } : null, cls: clickable && v.phase === 'play' && v.tops.some(t => t && fits(c, t)) ? 'glow' : '' })
    : h('div', { class: 'slot' }))));
  const deckInfo = seat => `${v.players[seat].icon} ${nameOf(v, seat)}　山 ${v.deckCounts[seat]}枚`;
  wrap.append(h('div', { class: 'muted', style: { color: '#fff', textAlign: 'center' } }, deckInfo(op)), fieldRow(op, localBoth));
  wrap.append(h('div', { class: 'lc-center' }, [0, 1].map(p => h('div', { style: { textAlign: 'center' } },
    h('div', { class: 'speed-pile' }, v.tops[p] ? cardEl(v.tops[p]) : h('div', { class: 'slot' })), h('div', { class: 'pile-label' }, `${v.pileCounts[p]}枚`)))));
  if (v.phase === 'stuck') {
    const flippers = localBoth ? [0, 1] : [me];
    wrap.append(status('どちらも出せません。せーので山からめくりましょう', true),
      h('div', { class: 'row', style: { justifyContent: 'center' } }, flippers.map(i => h('button', { class: 'btn ' + (v.ready[i] ? 'green' : 'primary'), disabled: v.ready[i], onclick: () => ctx.send({ t: 'flip' }, i) },
        `${localBoth ? nameOf(v, i) + '：' : ''}${v.ready[i] ? '準備OK' : 'めくる'}`))));
  } else if (v.phase === 'over') wrap.append(status(`${nameOf(v, v.winner)}さんの勝ち！`, true));
  else wrap.append(status('となりの数字（KとAもつながる）を、どんどん出そう！', true));
  wrap.append(fieldRow(me, true), h('div', { class: 'muted', style: { color: '#fff', textAlign: 'center' } }, deckInfo(me)));
  return wrap;
}
function fits(a, b) { const d = Math.abs(rankOf(a) - rankOf(b)); return d === 1 || d === 12; }

// ================= ブラックジャック =================
export function blackjack(v, ctx, turn) {
  const wrap = h('div', null);
  const dealerTotal = v.dealer.every(Boolean) && v.dealer.length ? total(v.dealer).t : null;
  wrap.append(h('div', { class: 'bj-row dealer' },
    h('div', { class: 'bj-name' }, '🎩 ディーラー', dealerTotal != null ? h('span', { class: 'bj-total' }, dealerTotal > 21 ? `${dealerTotal} バースト` : dealerTotal) : null),
    h('div', { class: 'bj-cards' }, v.dealer.map(c => cardEl(c)))));
  wrap.append(status(v.phase === 'bet' ? `第${v.round + 1}回／全${v.rounds}回　チップをかけてください` :
    v.phase === 'play' ? `${nameOf(v, turn)}さんの番です` : v.phase === 'dealer' ? 'ディーラーの番です' :
      v.phase === 'result' ? '結果' : 'ゲーム終了', v.phase === 'play' && turn === ctx.seat));
  const controls = i => (ctx.local ? (ctx.humans || []).includes(i) : i === ctx.seat);
  const STATUS = { bust: 'バースト', bj: 'ブラックジャック！', stand: 'スタンド', double: 'ダブル', out: '休み', ready: 'かけた', wait: '' };
  v.players.forEach((p, i) => {
    const t = v.hands[i].length ? total(v.hands[i]).t : null;
    const row = h('div', { class: 'bj-row' + (i === turn ? ' turn' : '') },
      h('div', { class: 'bj-name' }, `${p.icon} ${p.name}`, h('span', { class: 'bj-chips' }, `${v.chips[i]}点`),
        v.bets[i] ? h('span', { class: 'badge' }, `かけ ${v.bets[i]}`) : null,
        t != null ? h('span', { class: 'bj-total' }, t) : null,
        STATUS[v.status[i]] ? h('span', { class: 'badge' }, STATUS[v.status[i]]) : null,
        v.deltas && v.deltas[i] ? h('span', { class: 'badge ' + (v.deltas[i] > 0 ? 'win' : 'lose') }, (v.deltas[i] > 0 ? '+' : '') + v.deltas[i]) : null),
      h('div', { class: 'bj-cards' }, v.hands[i].map(c => cardEl(c))));
    if (controls(i) && !p.cpu) {
      if (v.phase === 'bet' && v.status[i] === 'wait') {
        row.append(h('div', { class: 'row' }, BETS.filter(b => b <= v.chips[i]).map(b => btn(`${b}`, () => ctx.send({ t: 'bet', amt: b }, i))),
          btn('オール', () => ctx.send({ t: 'bet', amt: v.chips[i] }, i))));
      }
      if (v.phase === 'play' && turn === i) {
        row.append(h('div', { class: 'row' }, btn('ヒット（もう1枚）', () => ctx.send({ t: 'hit' }, i), 'primary'), btn('スタンド（止める）', () => ctx.send({ t: 'stand' }, i)),
          v.hands[i].length === 2 && v.chips[i] >= v.bets[i] * 2 ? btn('ダブル', () => ctx.send({ t: 'double' }, i)) : null));
      }
    }
    wrap.append(row);
  });
  if (v.phase === 'result') wrap.append(h('div', { style: { textAlign: 'center', marginTop: '10px' } }, btn('次へ', () => ctx.send({ t: 'next' }, ctx.seat >= 0 ? ctx.seat : 0), 'primary')));
  return wrap;
}

// ================= ハイ＆ロー =================
export function highlow(v, ctx) {
  const wrap = h('div', { style: { position: 'relative' } });
  wrap.append(h('div', { class: 'muted', style: { color: '#cfe5da', textAlign: 'center' } }, `第${Math.min(v.round + 1, v.rounds)}回／全${v.rounds}回`));
  wrap.append(h('div', { class: 'lc-center' },
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'big-card' }, cardEl(v.cur)), h('div', { class: 'pile-label' }, 'いまのカード')),
    h('div', { style: { fontSize: '28px' } }, '→'),
    h('div', { style: { textAlign: 'center' } }, h('div', { class: 'big-card' }, cardEl(v.phase === 'reveal' ? v.nextCard : null)), h('div', { class: 'pile-label' }, '次のカード'))));
  if (v.phase === 'guess') {
    wrap.append(status(`次は ${RANK_LABEL[rankOf(v.cur)]} より大きい？ 小さい？`, true));
    const mineSeats = ctx.local ? (ctx.humans || []) : ctx.seat >= 0 ? [ctx.seat] : [];
    for (const i of mineSeats) {
      const picked = v.guesses[i];
      wrap.append(h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '8px' } },
        who(v, ctx, i) ? h('span', null, who(v, ctx, i)) : null,
        Object.entries(GUESS).map(([g, label]) => h('button', { class: 'btn ' + (picked === g ? 'green' : g === 'same' ? '' : 'primary'), onclick: () => ctx.send({ t: 'guess', g }, i) }, label)),
        picked === '?' ? h('span', { class: 'badge' }, '選びました') : null));
    }
    wrap.append(note('当たり：ハイ・ローは1点、「おなじ」は4点'));
  } else if (v.phase === 'reveal' && v.last) {
    const L = v.last;
    wrap.append(status(`答えは「${GUESS[L.ans]}」`, true),
      note(v.players.map((p, i) => `${p.name}：${L.guesses[i] ? GUESS[L.guesses[i]].replace(/（.*）/, '') : '-'}${L.gained[i] ? ` ⭕+${L.gained[i]}` : ' ❌'}`).join('　')));
  } else wrap.append(status('ゲーム終了'));
  return wrap;
}
