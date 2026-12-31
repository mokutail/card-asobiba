import { h, toast, modal, copyText, sound, clean, cardEl, av, who } from './ui.js';
import { gameArt, icon, medal } from './art.js';
import { hanaEl } from './hanafuda-art.js';
import { renderTable, resetTable } from './ui-games.js';
import { GAMES, GAME_LIST, Driver, defaultOptions } from './games/index.js';
import * as C from './cloud.js';

export const SITE_NAME = 'カードあそびば';
const $main = document.getElementById('main');
const $top = document.getElementById('top');
let cleanup = [];
const onLeave = fn => cleanup.push(fn);

// ================= ヘッダー =================
function renderTop() {
  const p = C.cloud.profile || C.localProfile();
  $top.replaceChildren(
    h('a', { class: 'logo', href: '#/' }, SITE_NAME),
    h('div', { class: 'sp' }),
    h('a', { class: 'iconbtn', href: '#/rank', title: 'ランキング', 'aria-label': 'ランキング' }, icon('trophy', 24)),
    h('button', { class: 'iconbtn', title: '効果音', 'aria-label': sound.on ? '効果音を消す' : '効果音を出す', onclick: () => { sound.on = !sound.on; renderTop(); } }, icon(sound.on ? 'sound' : 'mute', 24)),
    h('a', { class: 'chip', href: '#/me' }, av(p.icon, 30), h('span', { class: 'nm' }, p.name || 'ゲスト'),
      h('span', { class: 'tag' + (C.isRegistered() ? ' reg' : '') }, C.isRegistered() ? '登録済み' : 'ゲスト')),
  );
}

// ================= ルーター =================
async function route() {
  cleanup.forEach(f => { try { f(); } catch {} });
  cleanup = [];
  document.querySelectorAll('.overlay, .cover').forEach(e => e.remove());
  const q = new URLSearchParams(location.search);
  if (q.get('room')) { history.replaceState(null, '', location.pathname + '#/room/' + q.get('room').toUpperCase()); }
  const [, page, arg] = (location.hash || '#/').split('/');
  window.scrollTo(0, 0);
  renderTop();
  if (page === 'local') return localSetup(arg);
  if (page === 'play') return localPlay();
  if (page === 'room') return roomPage(arg);
  if (page === 'me') return mePage();
  if (page === 'rank') return rankPage(arg);
  return home();
}
window.addEventListener('hashchange', route);

const needCloud = () => {
  if (!C.configured()) { toast('オンライン機能はまだ準備中です（Firebaseの設定が必要です）'); return false; }
  if (!C.cloud.ready) { toast('接続中です。少し待ってからもう一度押してください'); return false; }
  return true;
};

// ================= ホーム =================
const peopleText = g => (g.minPlayers === g.maxPlayers ? `${g.minPlayers}人` : `${g.minPlayers}〜${g.maxPlayers}人`);
const artBox = (g, size = 56) => { const a = gameArt(g.id, size); a.style.setProperty('--tint', g.tint); return a; };

async function createRoomFor(gameId) {
  if (!needCloud()) return;
  try { const code = await C.createRoom(gameId || 'memory'); location.hash = '#/room/' + code; }
  catch (e) { toast(e.message); }
}

// ゲームを選んだときに出るパネル
function openGame(g) {
  modal((box, close) => {
    box.append(...clean(
      h('div', { class: 'sheet-head' }, artBox(g, 60), h('div', null, h('h2', null, g.name),
        h('div', { class: 'facts' }, h('span', { class: 'fact' }, peopleText(g)), h('span', { class: 'fact' }, g.cpu ? 'CPUと遊べる' : '人どうしで遊ぶ')))),
      h('p', { class: 'muted', style: { fontSize: '14px' } }, g.desc),
      g.note ? h('p', { class: 'muted' }, g.note) : null,
      h('div', { style: { display: 'grid', gap: '10px', marginTop: '14px' } },
        h('button', { class: 'btn primary big', onclick: () => { close(); createRoomFor(g.id); } }, '部屋をつくって友達を呼ぶ'),
        h('button', { class: 'btn', onclick: () => { close(); location.hash = '#/local/' + g.id; } }, 'この端末で遊ぶ'))));
  });
}

const GROUPS = [
  ['トランプ', ['memory', 'lastcall', 'daifugo', 'oldmaid', 'sevens', 'doubt', 'speed', 'blackjack', 'highlow', 'poker', 'sevenbridge', 'pageone', 'solitaire']],
  ['花札・和のあそび', ['koikoi', 'bakappana', 'oichokabu', 'bozu']],
  ['盤のゲーム', ['shogi', 'chess', 'go', 'othello', 'gomoku', 'backgammon', 'gunjin']],
  ['みんなで話して遊ぶ', ['naruki']],
];

function home() {
  const codeIn = h('input', { class: 'text code grow', placeholder: 'コード', maxLength: 6, 'aria-label': '部屋コード' });
  const join = () => {
    if (!needCloud()) return;
    const code = codeIn.value.trim().toUpperCase();
    if (code.length !== 6) return toast('6文字の部屋コードを入れてください');
    location.hash = '#/room/' + code;
  };
  codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
  // 扇形に広げた手札（トランプと花札をまぜる）
  const tr = ['H1', 'S13', 'D12', 'C7', 'H10', 'S1'].sort(() => Math.random() - 0.5);
  const hf = ['1-0', '3-0', '8-0', '12-0', '9-0', '6-0'].sort(() => Math.random() - 0.5);
  const items = [tr[0], 'hf:' + hf[0], tr[1], 'hf:' + hf[1], tr[2]];
  const fan = h('div', { class: 'fan', 'aria-hidden': 'true' }, items.map((c, i) => {
    const el = c.startsWith('hf:') ? hanaEl(c.slice(3), { cls: 'pcard' }) : cardEl(c);
    el.style.transform = `rotate(${(i - 2) * 13}deg) translateY(${Math.abs(i - 2) * 6}px)`;
    return el;
  }));
  const invites = h('div');
  $main.replaceChildren(
    invites,
    h('section', { class: 'hero' },
      h('div', null,
        h('h1', null, 'トランプも花札も、', h('br'), 'URLひとつで友達と。'),
        h('p', { class: 'lead' }, '登録もアプリもいりません。登録すると戦績とランキングが残ります。'),
        fan),
      h('div', { class: 'card-box join-box' },
        h('button', { class: 'btn primary big block', onclick: () => createRoomFor('memory') }, '部屋をつくる'),
        h('div', { class: 'or' }, '友達の部屋に入る'),
        h('div', { class: 'row' }, codeIn, h('button', { class: 'btn green', onclick: join }, '入る')),
        h('a', { class: 'btn block', href: '#/local/memory' }, 'この端末だけで遊ぶ'),
        !C.configured() ? h('div', { class: 'notice' }, 'いまは「この端末だけで遊ぶ」だけ使えます。') : null)),
    ...GROUPS.flatMap(([title, ids]) => [
      h('h2', null, title),
      h('div', { class: 'gtiles' }, ids.map(id => GAMES[id]).filter(Boolean).map(g => h('button', { class: 'gtile', onclick: () => openGame(g) },
        artBox(g, 54), h('span', { class: 'gname' }, g.name), h('span', { class: 'gmeta' }, peopleText(g) + (g.cpu ? '　CPUあり' : ''))))),
    ]),
  );
  if (C.cloud.ready) {
    onLeave(C.watchInvites(list => {
      invites.replaceChildren(...list.map(iv => h('div', { class: 'invite' },
        av(iv.icon, 34),
        h('div', { class: 'grow' }, `${iv.name}さんから「${GAMES[iv.game]?.name || 'ゲーム'}」に招待されました`),
        h('button', { class: 'btn small green', onclick: () => { C.clearInvite(iv.id); location.hash = '#/room/' + iv.code; } }, '入る'),
        h('button', { class: 'btn small', 'aria-label': '招待を消す', onclick: () => C.clearInvite(iv.id) }, '消す'))));
    }));
  }
}

// ================= この端末で遊ぶ：設定 =================
let local = null; // { gameId, options, players, driver }

function defaultLocalPlayers(g) {
  const me = C.cloud.profile || C.localProfile();
  if (!g.cpu) return [...Array(g.minPlayers)].map((_, i) => ({ name: i ? `プレイヤー${i + 1}` : me.name || 'プレイヤー1', icon: i ? C.ICONS[(i * 3 + 1) % C.ICONS.length] : me.icon, cpu: false }));
  const n = { memory: 2, speed: 2, highlow: 2, blackjack: 2, oldmaid: 3, doubt: 3, koikoi: 2, bakappana: 3, chess: 2, go: 2, shogi: 2, othello: 2, gomoku: 2, backgammon: 2, gunjin: 2, solitaire: 1, oichokabu: 2, poker: 4, pageone: 4, sevenbridge: 3, bozu: 3 }[g.id] || 4;
  return [{ name: me.name || 'あなた', icon: me.icon, cpu: false },
    ...[...Array(n - 1)].map((_, i) => ({ name: `CPU${i + 1}`, icon: 'cpu', cpu: true, level: 'normal' }))];
}

const choicesOf = (o, opts) => (o.choicesFor ? o.choicesFor(opts) : o.choices);
// ほかの設定を変えたせいで選べなくなった値を、選べる値に直す
export function fixOptions(g, opts) {
  const fixed = {};
  for (const o of g.options) {
    const list = choicesOf(o, opts).map(c => String(c[0]));
    const cur = String(opts[o.key] ?? o.default);
    if (!list.includes(cur)) {
      const want = list.includes(String(o.default)) ? o.default : choicesOf(o, opts)[0][0];
      fixed[o.key] = want;
      opts[o.key] = want;
    }
  }
  return fixed;
}
function optionEditor(g, opts, onChange, disabled = false) {
  if (!g.options.length) return h('p', { class: 'muted' }, 'このゲームには選べるルールはありません。');
  return h('div', { class: 'opts' }, g.options.map(o => h('label', null, o.label,
    h('select', { class: 'text', disabled, onchange: e => onChange(o.key, isNaN(+e.target.value) ? e.target.value : +e.target.value) },
      choicesOf(o, opts).map(([v, t]) => h('option', { value: v, selected: String(opts[o.key] ?? o.default) === String(v) }, t))))));
}

function localSetup(gameId) {
  const g = GAMES[gameId] || GAMES.memory;
  if (!local || local.gameId !== g.id) local = { gameId: g.id, options: defaultOptions(g), players: defaultLocalPlayers(g) };
  const draw = () => {
    const P = local.players;
    $main.replaceChildren(
      h('div', { class: 'tabs' }, GAME_LIST.map(x => h('a', { class: 'tab' + (x.id === g.id ? ' on' : ''), href: '#/local/' + x.id }, gameArt(x.id, 24), x.name))),
      h('h1', { class: 'on-sky' }, g.name),
      h('p', { class: 'lead' }, g.desc),
      h('div', { class: 'grid2' },
        h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, 'ルール'),
          optionEditor(g, local.options, (k, v) => { local.options[k] = v; fixOptions(g, local.options); draw(); })),
        h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, `参加する人（${P.length}人）`),
          ...P.map((p, i) => h('div', { class: 'row', style: { marginBottom: '8px' } },
            av(p.icon, 30),
            p.cpu
              ? h('select', { class: 'text grow', onchange: e => { p.level = e.target.value; p.name = `CPU${i}（${{ easy: 'よわい', normal: 'ふつう', hard: 'つよい' }[p.level]}）`; } },
                [['easy', 'CPU よわい'], ['normal', 'CPU ふつう'], ['hard', 'CPU つよい']].map(([v, t]) => h('option', { value: v, selected: p.level === v }, t)))
              : h('input', { class: 'text grow', value: p.name, maxLength: 12, oninput: e => { p.name = e.target.value; } }),
            P.length > g.minPlayers && i > 0 ? h('button', { class: 'btn small', onclick: () => { P.splice(i, 1); draw(); } }, '削除') : null)),
          h('div', { class: 'row' },
            P.length < g.maxPlayers ? h('button', { class: 'btn small', onclick: () => { P.push({ name: `プレイヤー${P.filter(x => !x.cpu).length + 1}`, icon: C.ICONS[(P.length * 3 + 1) % C.ICONS.length], cpu: false }); draw(); } }, '人を足す') : null,
            g.cpu && P.length < g.maxPlayers ? h('button', { class: 'btn small', onclick: () => { P.push({ name: `CPU${P.length}`, icon: 'cpu', cpu: true, level: 'normal' }); draw(); } }, 'CPUを足す') : null),
          g.hidden && P.filter(p => !p.cpu).length > 1 ? h('p', { class: 'muted' }, '人が2人以上のときは、手番ごとに画面を隠して端末を渡しながら遊びます。') : null,
          g.note ? h('p', { class: 'muted' }, g.note.replace('オンラインで遊ぶときは、', '')) : null)),
      h('div', { style: { textAlign: 'center', marginTop: '20px' } },
        h('button', { class: 'btn primary', style: { minWidth: '220px' }, onclick: () => {
          if (P.length < g.minPlayers) return toast(`${g.minPlayers}人以上で遊べます`);
          if (P.length > g.maxPlayers) return toast(`${g.maxPlayers}人までです`);
          P.forEach((p, i) => { if (!p.cpu && !p.name.trim()) p.name = `プレイヤー${i + 1}`; });
          location.hash = '#/play';
        } }, 'はじめる')),
    );
  };
  draw();
}

// ================= この端末で遊ぶ：プレイ =================
function localPlay() {
  if (!local) { location.hash = '#/local/memory'; return; }
  const g = GAMES[local.gameId];
  const humans = local.players.map((p, i) => (p.cpu ? -1 : i)).filter(i => i >= 0);
  const multi = humans.length > 1;
  const box = h('div');
  let shownSeat = null; // 画面を見せている人
  let coverFor = null;
  const matchId = 'local-' + Date.now().toString(36);
  resetTable();

  const viewerOf = s => {
    if (g.id === 'naruki') return -1;
    if (multi && g.isPublicPhase?.(s)) { shownSeat = null; return -1; }
    if (multi && !g.hidden && g.turnSeat(s) < 0) return -1;
    const t = g.turnSeat(s);
    if (t >= 0 && !s.players[t].cpu) return t;
    if (!multi) return humans[0];
    return g.hidden ? (shownSeat ?? -1) : (shownSeat ?? humans[0]);
  };

  const draw = (s, r) => {
    if (r?.sound) sound.play(r.sound);
    const seat = viewerOf(s);
    // 手札があるゲームで人が交代するときは、いったん画面を隠す
    if (g.hidden && multi && seat >= 0 && seat !== shownSeat && !g.isOver(s)) {
      coverFor = seat;
      document.querySelector('.cover')?.remove();
      const p = s.players[seat];
      document.body.append(h('div', { class: 'cover' }, h('div', null,
        av(p.icon, 72), h('h2', null, `${p.name}さんの番です`),
        h('p', null, 'ほかの人は画面を見ないでください'),
        h('button', { class: 'btn primary', onclick: e => { e.currentTarget.closest('.cover').remove(); shownSeat = coverFor; draw(local.driver.state); } }, '見る'))));
      return;
    }
    shownSeat = seat >= 0 ? seat : shownSeat;
    const v = g.view(s, seat);
    renderTable(box, local.gameId, v, {
      seat: multi && !g.hidden && g.turnSeat(s) < 0 ? -1 : seat, local: true, full: s, humans,
      send: (a, asSeat) => { const res = local.driver.apply(asSeat ?? (g.id === 'naruki' ? g.turnSeat(s) : seat >= 0 ? seat : humans[0]), a); if (res?.err && !res.quiet && res.err !== 'stale') toast(res.err); },
      rerender: () => draw(local.driver.state),
    });
    if (g.isOver(s)) showResult(matchId, g, s, g.result(s), {
      again: () => { location.hash = '#/play'; route(); },
      setup: () => { location.hash = '#/local/' + local.gameId; },
    }, () => C.recordResult({ gameId: g.id, matchId, rank: g.result(s)[humans[0]], online: false, humans: humans.length }));
  };

  local.driver?.stop();
  const state = g.setup(local.players, local.options);
  local.driver = new Driver(g, state, draw);
  onLeave(() => local.driver.stop());
  $main.replaceChildren(box,
    h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '16px' } },
      h('a', { class: 'btn small', href: '#/local/' + local.gameId }, 'やめて設定に戻る')));
  local.driver.start();
}

const shownResults = new Set();
function showResult(key, g, s, ranks, actions, record) {
  if (shownResults.has(key)) return;
  shownResults.add(key);
  record?.();
  sound.play('win');
  const h0 = location.hash;
  const order = s.players.map((p, i) => ({ p, i, rk: ranks[i] })).sort((a, b) => a.rk - b.rk);
  setTimeout(() => {
    if (location.hash !== h0 || actions.valid?.() === false) return;
    const close = modal((box, close) => {
      box.append(h('h2', null, '結果'),
        ...order.map(o => h('div', { class: 'res-row' + (o.rk === 1 ? ' first' : '') },
          h('span', { class: 'rk' }, o.rk === 1 ? icon('crown', 28) : o.rk + '位'),
          av(o.p.icon, 30),
          h('span', { class: 'grow' }, o.p.name),
          h('span', { class: 'muted' }, g.scoreText({ ...s, counts: s.counts || s.hands?.map(x => x?.length ?? 0) }, o.i)))),
        h('div', { class: 'row', style: { marginTop: '16px', justifyContent: 'center' } },
          actions.again ? h('button', { class: 'btn primary', onclick: () => { close(); actions.again(); } }, actions.againLabel || 'もう一度') : null,
          actions.setup ? h('button', { class: 'btn', onclick: () => { close(); actions.setup(); } }, 'ルールを変える') : null,
          actions.wait ? h('p', { class: 'muted' }, actions.wait) : null,
          h('button', { class: 'btn', onclick: () => { close(); actions.home ? actions.home() : (location.hash = '#/'); } }, actions.homeLabel || 'ホームへ')));
    });
    onLeave(close);
  }, 900);
}

// ================= オンラインの部屋 =================
async function roomPage(code) {
  code = (code || '').toUpperCase();
  $main.replaceChildren(h('p', { class: 'muted' }, '部屋に接続しています…'));
  if (!C.configured()) { $main.replaceChildren(h('div', { class: 'notice' }, 'オンライン機能はFirebaseの設定後に使えます。'), h('p', null, h('a', { href: '#/' }, 'ホームへ'))); return; }
  if (!C.cloud.ready) await new Promise(res => { const off = C.onCloud(c => { if (c.ready) { off(); res(); } }); });
  try { await C.joinRoom(code); } catch (e) {
    $main.replaceChildren(h('div', { class: 'card-box' }, h('h2', { style: { marginTop: 0 } }, '部屋に入れませんでした'), h('p', null, e.message), h('a', { class: 'btn', href: '#/' }, 'ホームへ')));
    return;
  }
  const uid = C.cloud.user.uid;
  let room = null, runner = null, offView = null, viewSeat = null, lastMatch = null, myView = null;
  const box = h('div');
  $main.replaceChildren(box);

  onLeave(() => { runner?.stop(); offView?.(); });
  onLeave(C.watchRoom(code, r => {
    room = r;
    if (!room) { box.replaceChildren(h('div', { class: 'card-box' }, h('p', null, '部屋がなくなりました（ホストが退出しました）。'), h('a', { class: 'btn', href: '#/' }, 'ホームへ'))); return; }
    if (room.state === 'lobby') {
      runner?.stop(); runner = null; offView?.(); offView = null; viewSeat = null;
      document.querySelectorAll('.overlay').forEach(e => e.remove());
      return lobby();
    }
    // ゲーム中・終了
    if (room.matchId !== lastMatch) { lastMatch = room.matchId; resetTable(); myView = null; }
    const seat = (room.players || []).findIndex(p => p.uid === uid);
    if (room.host === uid && room.state === 'playing' && !runner) {
      runner = new C.HostRunner(code, room);
      runner.resume();
    }
    if (seat >= 0 && viewSeat !== seat) {
      offView?.();
      viewSeat = seat;
      offView = C.watchMyView(code, seat, v => { myView = v; drawGame(); });
    }
    drawGame();
  }));

  async function startGame() {
    const g = GAMES[room.game];
    const playing = Object.values(room.seats || {}).filter(st => !st.watch);
    const n = playing.length;
    if (!g.cpu && playing.some(st => st.cpu)) return toast(`${g.name}はCPUと遊べません。CPUを外してください`);
    if (n < g.minPlayers) return toast(`${g.name}は${g.minPlayers}人から遊べます`);
    if (n > g.maxPlayers) return toast(`${g.name}は${g.maxPlayers}人までです。だれかを「観戦にする」にしてください`);
    runner?.stop();
    runner = new C.HostRunner(code, room);
    await runner.start();
  }

  function drawGame() {
    if (!room || room.state === 'lobby') return;
    const g = GAMES[room.playGame || room.game];
    const seat = (room.players || []).findIndex(p => p.uid === uid);
    const v = seat >= 0 ? myView : (room.pub ? JSON.parse(room.pub) : null);
    if (!v) { box.replaceChildren(h('p', { class: 'muted' }, 'カードを配っています…')); return; }
    const table = h('div');
    renderTable(table, g.id, v, {
      seat, local: false, rerender: drawGame,
      send: a => {
        if (seat < 0) return toast('観戦中です');
        if (runner) { const res = runner.act(seat, a); if (res?.err && !res.quiet && res.err !== 'stale') toast(res.err); }
        else C.sendAction(code, a);
      },
    });
    const online = room.online || {};
    const missing = (room.players || []).filter(p => !p.cpu && !online[p.uid]);
    const watchers = Object.values(room.seats || {}).filter(st => st.watch);
    box.replaceChildren(...clean(
      seat < 0 ? h('p', { class: 'watch-banner' }, '観戦中です。手札などかくれている情報は見えません。') : null,
      table,
      watchers.length ? h('p', { class: 'muted', style: { textAlign: 'center' } }, `観戦している人：${watchers.map(w => w.name).join('、')}`) : null,
      missing.length ? h('p', { class: 'muted', style: { textAlign: 'center' } }, `接続が切れている人：${missing.map(p => p.name).join('、')}（同じURLを開けば戻れます）`) : null,
      g.note ? h('p', { class: 'muted', style: { textAlign: 'center' } }, g.note) : null,
      h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '12px' } },
        room.host === uid ? h('button', { class: 'btn small', onclick: () => { if (confirmLeave('ゲームを中断して部屋の画面に戻りますか？')) C.setRoom(code, { state: 'lobby' }); } }, 'ゲームを中断') : null,
        h('button', { class: 'btn small', onclick: leave }, '部屋を出る'))));
    if (room.state === 'over' && room.result) {
      const ranks = room.result;
      showResult(room.matchId, g, v, ranks, room.host === uid
        ? { valid: () => room?.state === 'over', again: () => C.setRoom(code, { state: 'lobby' }), againLabel: '部屋に戻る（もう一度）', home: leave, homeLabel: '部屋を出る' }
        : { valid: () => room?.state === 'over', wait: 'ホストが次のゲームを準備するのを待っています', home: leave, homeLabel: '部屋を出る' },
      () => seat >= 0 && C.recordResult({ gameId: g.id, matchId: room.matchId, rank: ranks[seat], online: true, humans: room.players.filter(p => !p.cpu).length }));
    }
  }

  function confirmLeave(msg) { return window.confirm(msg); }

  async function leave() {
    if (room?.state === 'playing' && room.host === uid && !confirmLeave('ホストが抜けると部屋がなくなります。出ますか？')) return;
    try { await C.leaveRoom(code, room || {}); } catch {}
    location.hash = '#/';
  }

  function lobby() {
    const g = GAMES[room.game];
    const isHost = room.host === uid;
    if (!Object.values(room.seats || {}).some(st => st.uid === uid)) {
      box.replaceChildren(h('div', { class: 'card-box' }, h('p', null, 'この部屋の席から外れています。'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => route() }, 'もう一度参加する'), h('a', { class: 'btn', href: '#/' }, 'ホームへ'))));
      return;
    }
    const url = location.origin + location.pathname + '#/room/' + code;
    const seats = room.seats || {};
    const online = room.online || {};
    const ordered = Object.entries(seats).sort((a, b) => +a[0].slice(1) - +b[0].slice(1));
    const players = ordered.filter(([, st]) => !st.watch);
    const watchers = ordered.filter(([, st]) => st.watch);
    const freeKey = () => [...Array(C.MAX_SEATS)].map((_, i) => 's' + i).find(k => !seats[k]);
    const full = players.length >= g.maxPlayers;
    const personRow = ([k, st]) => {
      const mineOrHost = st.uid === uid || isHost;
      return h('div', { class: 'seat' + (st.watch ? ' watching' : '') }, av(st.icon, 38),
        h('div', { class: 'grow' }, h('div', { class: 'nm' }, st.name),
          h('div', { class: 'muted', style: { fontSize: '12px' } },
            st.cpu ? 'CPU' : [h('span', { class: 'dot' + (online[st.uid] ? ' on' : '') }), ' ', st.uid === room.host ? 'ホスト' : st.watch ? '観戦' : '参加者', st.reg ? '・登録済み' : '・ゲスト', st.uid === uid ? '（あなた）' : ''])),
        h('div', { class: 'seat-btns' }, !st.cpu && mineOrHost ? (st.watch
          ? h('button', { class: 'btn small', disabled: full, title: full ? '席がいっぱいです' : '', onclick: () => C.setWatch(code, k, false) }, '参加する')
          : h('button', { class: 'btn small', onclick: () => C.setWatch(code, k, true) }, '観戦にする')) : null,
        isHost && st.uid !== uid ? h('button', { class: 'btn small', title: st.cpu ? 'CPUを外す' : '退出させる', onclick: () => C.setSeat(code, k, null) }, '外す') : null));
    };
    const emptyRow = () => h('div', { class: 'seat empty' }, '空き席',
      isHost && g.cpu ? h('select', { class: 'text', style: { marginLeft: 'auto', padding: '4px 6px', fontSize: '13px' }, onchange: e => {
        const lv = e.target.value; if (!lv) return;
        const k = freeKey(); if (!k) return toast('これ以上入れません');
        C.setSeat(code, k, { cpu: true, level: lv, name: `CPU（${{ easy: 'よわい', normal: 'ふつう', hard: 'つよい' }[lv]}）`, icon: 'cpu', uid: 'cpu' });
      } }, h('option', { value: '' }, 'CPUを入れる'), h('option', { value: 'easy' }, 'よわい'), h('option', { value: 'normal' }, 'ふつう'), h('option', { value: 'hard' }, 'つよい')) : null);
    const friendsBox = h('div');
    box.replaceChildren(...clean(
      h('div', { class: 'grid2' },
        h('div', { class: 'card-box' },
          h('div', { class: 'muted' }, '部屋コード'),
          h('div', { class: 'room-code' }, code),
          h('div', { class: 'row', style: { marginTop: '10px' } },
            h('button', { class: 'btn small primary', onclick: () => copyText(url) }, 'URLをコピー'),
            h('a', { class: 'btn small', target: '_blank', rel: 'noopener', href: 'https://line.me/R/msg/text/?' + encodeURIComponent(`${SITE_NAME}で「${g.name}」しよう！\n${url}`) }, 'LINEで送る'),
            navigator.share ? h('button', { class: 'btn small', onclick: () => navigator.share({ title: SITE_NAME, text: `「${g.name}」しよう！`, url }).catch(() => {}) }, '共有') : null),
          h('p', { class: 'muted' }, 'URLを開くか、コードを入れると参加できます。知らない人は入れません。')),
        h('div', { class: 'card-box' },
          h('div', { class: 'muted' }, 'ゲーム'),
          isHost
            ? h('div', { class: 'tabs', style: { marginTop: '8px' } }, GAME_LIST.map(x => h('button', { class: 'tab' + (x.id === g.id ? ' on' : ''),
              onclick: () => {
                const upd = { game: x.id, options: defaultOptions(x) };
                // CPUが遊べないゲームに切り替えたら、CPUの席を外す
                if (!x.cpu) for (const [k, st] of Object.entries(seats)) if (st.cpu) upd['seats/' + k] = null;
                C.setRoom(code, upd);
              } }, gameArt(x.id, 24), x.name)))
            : h('h2', { style: { margin: '6px 0' } }, g.name),
          optionEditor(g, room.options || {}, (k, val) => {
            const next = { ...(room.options || {}), [k]: val };
            const fixed = fixOptions(g, next);
            C.setRoom(code, Object.fromEntries(Object.entries({ [k]: val, ...fixed }).map(([kk, vv]) => [`options/${kk}`, vv])));
          }, !isHost),
          g.note ? h('p', { class: 'muted' }, g.note) : null)),
      h('h2', { class: 'on-sky' }, `参加者　${players.length}／${g.maxPlayers}人`),
      players.length > g.maxPlayers ? h('p', { class: 'notice' }, `${g.name}は${g.maxPlayers}人までです。だれかを「観戦にする」にしてください。`) : null,
      h('div', { class: 'seats' }, players.map(personRow), [...Array(Math.max(0, g.maxPlayers - players.length))].map(emptyRow)),
      h('h2', { class: 'on-sky' }, `観戦　${watchers.length}人`),
      watchers.length ? h('div', { class: 'seats' }, watchers.map(personRow)) : h('p', { class: 'muted' }, '観戦する人はここに出ます。席がいっぱいのときに入った人や、ゲーム中に来た人も観戦になります。'),
      h('div', { style: { textAlign: 'center', marginTop: '22px' } },
        isHost
          ? h('button', { class: 'btn primary', style: { minWidth: '220px' }, onclick: startGame }, 'はじめる')
          : h('p', { class: 'muted' }, 'ホストがはじめるのを待っています…'),
        h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn small', onclick: leave }, '部屋を出る'))),
      friendsBox,
    ));
    if (C.isRegistered()) {
      const off = C.watchFriends(list => {
        friendsBox.replaceChildren(h('h2', { class: 'on-sky' }, 'フレンドを招待'), list.length
          ? h('div', { class: 'seats' }, list.map(f => h('div', { class: 'seat' }, av(f.icon, 38),
            h('div', { class: 'grow' }, h('div', { class: 'nm' }, f.name), h('div', { class: 'muted', style: { fontSize: '12px' } }, h('span', { class: 'dot' + (f.online ? ' on' : '') }), f.online ? ' オンライン' : ' オフライン')),
            h('button', { class: 'btn small', onclick: async () => { try { await C.sendInvite(f.uid, code, room.game); toast(`${f.name}さんを招待しました`); } catch (e) { toast('招待できませんでした'); } } }, '招待'))))
          : h('p', { class: 'muted' }, 'フレンドはまだいません。マイページでフレンドコードを交換できます。'));
      });
      onLeave(off);
    }
  }
}

// ================= マイページ =================
async function mePage() {
  const p = { ...(C.cloud.profile || C.localProfile()) };
  const nameIn = h('input', { class: 'text grow', value: p.name || '', maxLength: 12, placeholder: '名前（12文字まで）' });
  let picked = C.ICONS.includes(p.icon) ? p.icon : C.ICONS[0];
  const icons = h('div', { class: 'icons' });
  const drawIcons = () => icons.replaceChildren(...C.ICONS.map(ic => h('button', { class: ic === picked ? 'on' : '', 'aria-label': 'アバター', onclick: () => { picked = ic; drawIcons(); } }, av(ic, 40))));
  drawIcons();
  const save = async () => {
    const name = nameIn.value.trim() || 'ゲスト';
    if (C.cloud.ready) await C.updateProfile({ name, icon: picked });
    else { C.saveLocalProfile({ name, icon: picked }); }
    renderTop();
    toast('保存しました');
  };
  const accountBox = h('div', { class: 'card-box' });
  const statsBox = h('div', { class: 'card-box' });
  const friendBox = h('div', { class: 'card-box' });
  $main.replaceChildren(
    h('h1', { class: 'on-sky' }, 'マイページ'),
    h('div', { class: 'grid2' },
      h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, '名前とアバター'),
        h('div', { class: 'row', style: { marginBottom: '12px' } }, nameIn), icons,
        h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: save }, '保存')),
        !C.isRegistered() ? h('p', { class: 'muted' }, 'ゲストのあいだは、この端末にだけ保存されます。') : null),
      accountBox),
    h('h2', { class: 'on-sky' }, '戦績'), statsBox,
    h('h2', { class: 'on-sky' }, 'フレンド'), friendBox,
  );

  // アカウント
  if (!C.configured()) {
    accountBox.append(h('h3', { style: { marginTop: 0 } }, 'アカウント'), h('div', { class: 'notice' }, '登録機能はFirebaseの設定後に使えます。'));
  } else if (!C.cloud.ready) {
    accountBox.append(h('p', { class: 'muted' }, '接続中…'));
    onLeave(C.onCloud(c => { if (c.ready) route(); }));
  } else if (C.isRegistered()) {
    const u = C.cloud.user;
    accountBox.append(h('h3', { style: { marginTop: 0 } }, 'アカウント'),
      h('p', null, '登録済み：', u.email || u.providerData[0]?.email || ''),
      h('p', { class: 'muted' }, 'フレンドコード'),
      h('div', { class: 'row' }, h('div', { class: 'room-code', style: { fontSize: '24px' } }, C.cloud.profile.friendCode || '—'),
        h('button', { class: 'btn small', onclick: () => copyText(C.cloud.profile.friendCode) }, 'コピー')),
      h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn small', onclick: async () => { await C.logout(); toast('ログアウトしました'); location.hash = '#/'; } }, 'ログアウト')));
  } else {
    const email = h('input', { class: 'text', type: 'email', placeholder: 'メールアドレス', autocomplete: 'email' });
    const pw = h('input', { class: 'text', type: 'password', placeholder: 'パスワード（6文字以上）', autocomplete: 'current-password' });
    const run = fn => async () => { try { await fn(); renderTop(); toast('ログインしました'); route(); } catch (e) { toast(e.message, 4000); } };
    accountBox.append(h('h3', { style: { marginTop: 0 } }, '登録・ログイン'),
      h('p', { class: 'muted' }, '登録すると、戦績の記録・ランキング・名前とアイコンの保存・フレンド機能が使えます。いまゲストで遊んだ分もそのまま引き継がれます。'),
      h('button', { class: 'btn block', onclick: run(C.loginGoogle) }, 'Googleで登録／ログイン'),
      h('div', { class: 'or' }, 'またはメールアドレス'),
      h('div', { style: { display: 'grid', gap: '8px' } }, email, pw,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary grow', onclick: run(() => C.registerEmail(email.value.trim(), pw.value)) }, '新しく登録'),
          h('button', { class: 'btn grow', onclick: run(() => C.loginEmail(email.value.trim(), pw.value)) }, 'ログイン')),
        h('button', { class: 'btn small', style: { justifySelf: 'start' }, onclick: async () => {
          try { await C.resetPassword(email.value.trim()); toast('パスワード再設定のメールを送りました'); } catch (e) { toast(e.message); }
        } }, 'パスワードを忘れた')));
  }

  // 戦績
  if (C.isRegistered()) {
    const st = await C.myStats();
    statsBox.append(h('table', { class: 'list' },
      h('tr', null, h('th', null, 'ゲーム'), h('th', { class: 'num' }, '遊んだ'), h('th', { class: 'num' }, '1位'), h('th', { class: 'num' }, '1位率'), h('th', { class: 'num' }, 'うちオンライン')),
      GAME_LIST.map(g => { const x = st[g.id] || {}; return h('tr', null, h('td', null, h('span', { class: 'who' }, gameArt(g.id, 24), g.name)),
        h('td', { class: 'num' }, x.plays || 0), h('td', { class: 'num' }, x.wins || 0),
        h('td', { class: 'num' }, x.plays ? Math.round((x.wins / x.plays) * 100) + '%' : '—'), h('td', { class: 'num' }, x.online || 0)); })));
  } else statsBox.append(h('p', { class: 'muted', style: { margin: 0 } }, '登録すると、遊んだ回数や1位の回数が記録されます。'));

  // フレンド
  if (C.isRegistered()) {
    const codeIn = h('input', { class: 'text code', placeholder: 'コード', maxLength: 8 });
    const list = h('div');
    friendBox.append(h('div', { class: 'row', style: { marginBottom: '12px' } }, codeIn,
      h('button', { class: 'btn green', onclick: async () => { try { await C.addFriend(codeIn.value); codeIn.value = ''; toast('フレンドに追加しました'); } catch (e) { toast(e.message); } } }, '追加')),
      h('p', { class: 'muted' }, '相手のフレンドコードを入れると、おたがいのフレンドになります。部屋の画面からフレンドを招待できます。'), list);
    onLeave(C.watchFriends(fs => list.replaceChildren(fs.length ? h('div', { class: 'seats' }, fs.map(f => h('div', { class: 'seat' },
      av(f.icon, 38), h('div', { class: 'grow' }, h('div', { class: 'nm' }, f.name),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, h('span', { class: 'dot' + (f.online ? ' on' : '') }), f.online ? ' オンライン' : ' オフライン')),
      h('button', { class: 'btn small', onclick: () => { if (confirm(`${f.name}さんをフレンドから外しますか？`)) C.removeFriend(f.uid); } }, '外す')))) : h('p', { class: 'muted' }, 'まだフレンドはいません。'))));
  } else friendBox.append(h('p', { class: 'muted', style: { margin: 0 } }, '登録すると、フレンドコードでフレンドになり、部屋に招待できるようになります。'));
}

// ================= ランキング =================
async function rankPage(gameId) {
  const g = GAMES[gameId] || GAMES.memory;
  const body = h('div', { class: 'card-box' }, h('p', { class: 'muted' }, '読み込み中…'));
  $main.replaceChildren(h('h1', { class: 'on-sky' }, 'ランキング'),
    h('p', { class: 'lead' }, '登録している人の、オンライン対戦（人が2人以上）での1位の回数です。CPUだけとの対戦や、この端末での対戦は数えません。'),
    h('div', { class: 'tabs' }, GAME_LIST.map(x => h('a', { class: 'tab' + (x.id === g.id ? ' on' : ''), href: '#/rank/' + x.id }, gameArt(x.id, 24), x.name))),
    body);
  if (!C.configured()) { body.replaceChildren(h('div', { class: 'notice' }, 'ランキングはFirebaseの設定後に使えます。')); return; }
  if (!C.cloud.ready) await new Promise(res => { const off = C.onCloud(c => { if (c.ready) { off(); res(); } }); });
  try {
    const list = await C.ranking(g.id);
    const me = C.cloud.user.uid;
    body.replaceChildren(list.length ? h('table', { class: 'list' },
      h('tr', null, h('th', null, '順位'), h('th', null, '名前'), h('th', { class: 'num' }, '1位'), h('th', { class: 'num' }, '対戦'), h('th', { class: 'num' }, '1位率')),
      list.map((x, i) => h('tr', { style: x.uid === me ? { background: '#FFF3C4' } : null },
        h('td', null, i < 3 ? medal(i + 1) : i + 1), h('td', null, who(x, 26)),
        h('td', { class: 'num' }, x.wins), h('td', { class: 'num' }, x.plays), h('td', { class: 'num' }, (x.rate ?? 0) + '%'))))
      : h('p', { class: 'muted', style: { margin: 0 } }, 'まだ記録がありません。'));
  } catch (e) { body.replaceChildren(h('p', { class: 'muted' }, '読み込めませんでした：' + e.message)); }
}

// ================= 起動 =================
C.onCloud(renderTop);
route();
C.initCloud().catch(e => { console.error(e); toast('サーバーに接続できませんでした'); });
