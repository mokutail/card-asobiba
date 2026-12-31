// 各ゲームの盤面の描き方
import { h, cardEl, sound, av, who } from './ui.js';
import { icon } from './art.js';
import { sortHand, cardLabel } from './games/cards.js';
import { LETTERS } from './games/naruki.js';
import { GAMES } from './games/index.js';
import { lastcall, daifugo, doubt, speed, blackjack, highlow } from './ui-games2.js';
import { koikoi, bakappana, chess, go } from './ui-games3.js';
import { shogi, othello, gomoku, backgammon, gunjin } from './ui-games4.js';
import { poker, pageone, sevenbridge, solitaire, oichokabu, bozu } from './ui-games5.js';

let prev = null; // ひとつ前に描いた状態（アニメーション・効果音用）

export function resetTable() { prev = null; }

// ctx: { seat: 見ている人の席, send(action), local: 1台モードか, full: 1台モードの全状態 }
export function renderTable(root, gameId, v, ctx) {
  const g = GAMES[gameId];
  const turn = g.turnSeat(v);
  const table = h('div', { class: 'table' });
  table.append(playersBar(g, v, ctx, turn));
  const body = { memory, oldmaid, sevens, naruki, lastcall, daifugo, doubt, speed, blackjack, highlow, koikoi, bakappana, chess, go, shogi, othello, gomoku, backgammon, gunjin, poker, pageone, sevenbridge, solitaire, oichokabu, bozu }[gameId](v, ctx, turn);
  table.append(body);
  root.replaceChildren(table);
  if (prev && turn === ctx.seat && turn >= 0 && prev.turn !== turn && !ctx.local) sound.play('turn');
  prev = { ...v, turn, gameId };
}

function playersBar(g, v, ctx, turn) {
  return h('div', { class: 'players' }, v.players.map((p, i) => {
    let sc = g.scoreText(v, i).replace(' ✓', '');
    const mark = (v.game === 'naruki' && v.phase === 'act' && v.guesses && i in v.guesses) || (v.game === 'highlow' && v.phase === 'guess' && v.guesses && i in v.guesses)
      ? icon('check', 16) : (v.game === 'naruki' && v.phase === 'act' && i === v.actor) ? icon('mask', 18) : null;
    const done = (v.ranks && v.ranks[i] && v.phase !== 'over');
    return h('div', { class: `pl${i === turn ? ' turn' : ''}${i === ctx.seat && !ctx.local ? ' me' : ''}${done ? ' done' : ''}` },
      av(p.cpu ? 'cpu' : p.icon, 26), h('span', { class: 'nm' }, p.name),
      h('span', { class: 'sc' }, sc), mark);
  }));
}

function statusLine(text, mine) { return h('div', { class: 'status' + (mine ? ' mine' : '') }, text); }
const nameOf = (v, i) => v.players[i]?.name ?? '';
function flash(text) { return h('div', { class: 'flash' }, text); }

// ---------- 神経衰弱 ----------
function memory(v, ctx, turn) {
  const n = v.board.length;
  const wide = window.innerWidth > 720;
  const cols = { 12: 4, 16: 4, 24: 6, 36: 6, 52: wide ? 13 : 7, 104: wide ? 13 : 8 }[n] || Math.ceil(Math.sqrt(n * 1.4));
  const maxCard = n >= 104 ? 58 : n >= 52 ? 64 : n >= 36 ? 74 : 86;
  const myTurn = v.phase === 'play' && turn === ctx.seat;
  const wasOpen = prev?.gameId === 'memory' && prev.board ? prev.board.map(b => b.open || b.by >= 0) : [];
  const board = h('div', { class: 'board', style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, maxWidth: `${cols * (maxCard + 8)}px` } },
    v.board.map((b, i) => {
      const can = myTurn && !b.open && b.by < 0;
      const shown = b.open || b.by >= 0;
      const cls = [b.by >= 0 && !(v.last?.pair && v.last.cards.includes(i) && prev?.board?.[i]?.by < 0) ? 'taken' : '',
        shown && !wasOpen[i] && prev ? 'flipin' : ''].join(' ');
      return cardEl(shown ? b.c : null, { cls, onclick: can ? () => ctx.send({ t: 'flip', i }) : null });
    }));
  const wrap = h('div', null);
  let msg;
  if (v.phase === 'over') msg = 'ゲーム終了';
  else if (v.phase === 'show') msg = '残念、ペアではありません';
  else if (myTurn) msg = ctx.local && v.players.filter(p => !p.cpu).length > 1 ? `${nameOf(v, turn)}さんの番です。カードをめくってください` : 'あなたの番です。カードを2枚めくってください';
  else msg = `${nameOf(v, turn)}さんの番です`;
  wrap.append(statusLine(msg, myTurn), board);
  if (v.mode === 'double') wrap.append(h('div', { class: 'note-felt' }, 'ダブル：数字と絵柄の両方が同じカードだけがペアです'));
  if (v.last?.pair && prev && prev.scores?.[v.last.seat] !== v.scores[v.last.seat]) {
    wrap.append(flash(`${nameOf(v, v.last.seat)}さん ペア！`));
  }
  return wrap;
}

// ---------- ババ抜き ----------
function oldmaid(v, ctx, turn) {
  const wrap = h('div', { style: { position: 'relative' } });
  const myTurn = v.phase === 'play' && turn === ctx.seat;
  const others = v.players.map((p, i) => i).filter(i => i !== ctx.seat);
  wrap.append(h('div', { class: 'opp' }, others.map(i => h('div', { style: { textAlign: 'center' } },
    h('div', { class: 'mini' }, [...Array(Math.min(v.counts[i], 12))].map(() => cardEl(null))),
    h('div', { class: 'opp-name' }, who(v.players[i], 20))))));

  let msg;
  if (v.phase === 'over') msg = `${nameOf(v, v.loser)}さんがジョーカーを持っていました`;
  else if (myTurn) msg = `${nameOf(v, v.target)}さんから1枚引いてください`;
  else msg = `${nameOf(v, turn)}さんが${nameOf(v, v.target)}さんから引いています`;
  wrap.append(statusLine(msg, myTurn));

  if (myTurn) {
    wrap.append(h('div', { class: 'draw-row' },
      [...Array(v.counts[v.target])].map((_, k) => cardEl(null, { onclick: () => ctx.send({ t: 'draw', k }) }))));
  }
  const L = v.last;
  if (L) {
    let t = `${nameOf(v, L.seat)}さんが${nameOf(v, L.from)}さんから1枚引きました`;
    if (L.card && (L.seat === ctx.seat || L.from === ctx.seat || L.pair)) t += `（${cardLabel(L.card)}）`;
    if (L.pair) t += ` → ${cardLabel(L.pair[0])}と${cardLabel(L.pair[1])}をペアで捨てた`;
    wrap.append(h('div', { class: 'note-felt' }, t));
    if (prev && prev.last?.id !== L.id) {
      if (L.seat === ctx.seat && L.card) wrap.append(flash(L.pair ? `${cardLabel(L.card)} を引いてペア！` : `${cardLabel(L.card)} を引いた`));
      else if (L.from === ctx.seat && L.card) wrap.append(flash(`${cardLabel(L.card)} を取られた`));
    }
  }
  const mine = v.hands[ctx.seat];
  if (mine) {
    wrap.append(h('div', { class: 'note-felt', style: { marginTop: '14px' } }, `あなたの手札　${mine.length}枚`));
    wrap.append(h('div', { class: 'hand' }, sortHand(mine).map(c => cardEl(c))));
  }
  return wrap;
}

// ---------- 七並べ ----------
function sevens(v, ctx, turn) {
  const wrap = h('div', null);
  const myTurn = v.phase === 'play' && turn === ctx.seat;
  const rows = h('div', { class: 'sevens-table' }, ['S', 'H', 'D', 'C'].map(su =>
    h('div', { class: 'sevens-row' }, [...Array(13)].map((_, k) => (v.table[su][k + 1] ? cardEl(su + (k + 1), { cls: 'tiny' }) : h('div', { class: 'slot' }))))));

  let msg;
  const L = v.last;
  if (v.phase === 'over') msg = 'ゲーム終了';
  else if (myTurn) msg = v.playable.length ? 'あなたの番です。光っているカードを出せます' : 'あなたの番です。出せるカードがありません';
  else msg = `${nameOf(v, turn)}さんの番です`;
  wrap.append(statusLine(msg, myTurn), rows);
  if (L) {
    const t = L.t === 'play' ? `${nameOf(v, L.seat)}さんが ${cardLabel(L.c)} を出しました` : L.t === 'pass' ? `${nameOf(v, L.seat)}さんがパスしました` : `${nameOf(v, L.seat)}さんはパスを使い切って脱落しました`;
    wrap.append(h('div', { class: 'note-felt' }, t));
  }
  const mine = v.hands[ctx.seat];
  if (mine && !v.out[ctx.seat]) {
    const can = new Set(v.playable);
    wrap.append(h('div', { class: 'hand' }, sortHand(mine).map(c => cardEl(c, {
      cls: myTurn && !can.has(c) ? 'dim' : myTurn ? 'glow' : '',
      onclick: myTurn && can.has(c) ? () => ctx.send({ t: 'play', c }) : null,
    }))));
    if (myTurn) {
      const left = v.passes[ctx.seat];
      const label = left > 0 ? `パス（残り${left}回）` : v.playable.length ? 'パスはもうできません' : '出せないので脱落する';
      wrap.append(h('div', { style: { textAlign: 'center', marginTop: '12px' } },
        h('button', { class: 'btn small', disabled: left === 0 && v.playable.length > 0, onclick: () => ctx.send({ t: 'pass' }) }, label)));
    }
  }
  return wrap;
}

// ---------- ひとことで、なりきり！ ----------
let nk = { key: '', step: 'cover', gi: 0 }; // 1台モードの進み具合

function naruki(v, ctx) {
  const wrap = h('div', null);
  const P = v.prompt;
  wrap.append(h('div', { class: 'note-felt' }, `お題 ${v.round + 1 > v.rounds ? v.rounds : v.round + 1} / ${v.rounds}　セリフ`),
    h('div', { class: 'prompt-word' }, `「${P.word}」`));
  if (v.phase === 'over') {
    wrap.append(statusLine('ゲーム終了'), sitList(P, {}));
    return wrap;
  }
  return ctx.local ? narukiLocal(wrap, v, ctx) : narukiOnline(wrap, v, ctx);
}

function sitList(P, { mine = -1, ans = -1, pickable = false, picked = -1, onPick }) {
  return h('div', { class: 'sits' }, P.sits.map((s, i) => h(pickable ? 'button' : 'div', {
    class: `sit${pickable ? ' btn-like' : ''}${i === mine || i === picked ? ' mine' : ''}${i === ans ? ' ans' : ''}`,
    onclick: pickable ? () => onPick(i) : null,
  }, h('b', null, LETTERS[i]), h('span', null, s))));
}

function revealBox(v, ctx) {
  const actor = v.actor;
  const ans = v.letters[actor];
  const lines = Object.entries(v.guesses).map(([s, g]) => `${nameOf(v, +s)}：${LETTERS[g]}${g === ans ? '（当たり）' : '（はずれ）'}`);
  return h('div', { class: 'secret' },
    h('div', null, `${nameOf(v, actor)}さんの答えは`),
    h('div', { class: 'big' }, `${LETTERS[ans]}　${v.prompt.sits[ans]}`),
    h('div', { class: 'muted', style: { marginTop: '6px' } }, lines.join('　')),
    h('button', { class: 'btn primary', style: { marginTop: '12px' }, onclick: () => ctx.send({ t: 'next' }) }, '次へ'));
}

function narukiOnline(wrap, v, ctx) {
  const me = ctx.seat, actor = v.actor, myL = v.letters[me];
  if (v.phase === 'reveal') {
    wrap.append(revealBox(v, ctx), sitList(v.prompt, { ans: v.letters[actor] }));
    return wrap;
  }
  if (me === actor) {
    wrap.append(h('div', { class: 'secret' },
      h('div', null, 'あなたが演じる番です。このシチュエーションでセリフを言ってください'),
      h('div', { class: 'big' }, `${LETTERS[myL]}　${v.prompt.sits[myL]}`),
      h('div', { class: 'muted', style: { color: '#fff' } }, `回答 ${Object.keys(v.guesses).length} / ${v.players.length - 1} 人`),
      h('button', { class: 'btn small', style: { marginTop: '8px' }, onclick: () => ctx.send({ t: 'reveal' }) }, '全員そろわなくても答え合わせする')));
    wrap.append(sitList(v.prompt, { mine: myL }));
  } else {
    const picked = v.guesses[me] ?? -1;
    wrap.append(statusLine(`${nameOf(v, actor)}さんの演技はどれ？${picked >= 0 ? '（選び直せます）' : ''}`, true));
    wrap.append(sitList(v.prompt, { pickable: true, picked, onPick: g => ctx.send({ t: 'guess', g }) }));
    wrap.append(h('div', { class: 'note-felt', style: { marginTop: '10px' } },
      `あなたのシチュエーション（自分の番まで内緒）：${LETTERS[myL]}　${v.prompt.sits[myL]}`));
  }
  return wrap;
}

// 1台で遊ぶとき：演じる人だけに答えを見せ、回答はひとりずつ画面を隠して入力
function narukiLocal(wrap, v, ctx) {
  const S = ctx.full;
  const actor = v.actor;
  const key = `${v.round}-${v.k}`;
  if (nk.key !== key) nk = { key, step: 'cover', gi: 0 };
  const guessers = v.players.map((_, i) => i).filter(i => i !== actor);

  if (v.phase === 'reveal') {
    wrap.append(revealBox({ ...v, letters: S.letters, guesses: S.guesses }, ctx), sitList(v.prompt, { ans: S.letters[actor] }));
    return wrap;
  }
  if (nk.step === 'cover') {
    wrap.append(h('div', { class: 'secret' },
      h('div', { class: 'row', style: { justifyContent: 'center' } }, '次は', who(v.players[actor], 24), 'さんが演じます'),
      h('div', { class: 'muted', style: { color: '#fff' } }, `${nameOf(v, actor)}さんだけが画面を見てください`),
      h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: () => { nk.step = 'secret'; ctx.rerender(); } }, '見る')));
    wrap.append(sitList(v.prompt, {}));
  } else if (nk.step === 'secret') {
    const L = S.letters[actor];
    wrap.append(h('div', { class: 'secret' },
      h('div', null, `${nameOf(v, actor)}さんのシチュエーション`),
      h('div', { class: 'big' }, `${LETTERS[L]}　${v.prompt.sits[L]}`),
      h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: () => { nk.step = 'acting'; ctx.rerender(); } }, '覚えた（隠す）')));
  } else if (nk.step === 'acting') {
    wrap.append(statusLine(`${nameOf(v, actor)}さん、演じてください！`, true), sitList(v.prompt, {}),
      h('div', { style: { textAlign: 'center', marginTop: '12px' } },
        h('button', { class: 'btn primary', onclick: () => { nk.step = 'gcover'; nk.gi = 0; ctx.rerender(); } }, '演じ終わった → 回答へ')));
  } else if (nk.step === 'gcover') {
    const gs = guessers[nk.gi];
    wrap.append(h('div', { class: 'secret' },
      h('div', { class: 'row', style: { justifyContent: 'center' } }, who(v.players[gs], 24), 'さんの回答です'),
      h('div', { class: 'muted', style: { color: '#fff' } }, 'ほかの人は見ないでください'),
      h('button', { class: 'btn primary', style: { marginTop: '10px' }, onclick: () => { nk.step = 'guess'; ctx.rerender(); } }, '回答する')));
  } else if (nk.step === 'guess') {
    const gs = guessers[nk.gi];
    wrap.append(statusLine(`${nameOf(v, gs)}さん：${nameOf(v, actor)}さんの演技はどれ？`, true),
      sitList(v.prompt, { pickable: true, onPick: g => {
        nk.gi++;
        nk.step = nk.gi < guessers.length ? 'gcover' : 'done';
        ctx.send({ t: 'guess', g }, gs);
      } }));
  }
  return wrap;
}
