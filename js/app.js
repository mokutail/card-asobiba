import { h, toast, modal, copyText, sound, clean } from './ui.js';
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
    h('a', { class: 'logo', href: '#/' }, h('span', { class: 'suits' }, '♠♥♦♣'), SITE_NAME),
    h('div', { class: 'sp' }),
    h('a', { class: 'iconbtn', href: '#/rank', title: 'ランキング' }, '🏆'),
    h('button', { class: 'iconbtn', title: '効果音', onclick: () => { sound.on = !sound.on; renderTop(); } }, sound.on ? '🔊' : '🔈'),
    h('a', { class: 'chip', href: '#/me' }, h('span', { class: 'ic' }, p.icon), h('span', null, p.name || 'ゲスト'),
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
function home() {
  const codeIn = h('input', { class: 'text code grow', placeholder: 'ABC123', maxLength: 6 });
  const join = async () => {
    if (!needCloud()) return;
    const code = codeIn.value.trim().toUpperCase();
    if (code.length !== 6) return toast('6文字の部屋コードを入れてください');
    location.hash = '#/room/' + code;
  };
  const create = async gameId => {
    if (!needCloud()) return;
    try { const code = await C.createRoom(gameId || 'memory'); location.hash = '#/room/' + code; }
    catch (e) { toast(e.message); }
  };
  const invites = h('div');
  $main.replaceChildren(
    invites,
    h('section', { class: 'hero' },
      h('div', null,
        h('h1', null, '友達とトランプで遊ぼう'),
        h('p', { class: 'lead' }, '部屋を作ってURLかコードを送るだけ。アプリのインストールも登録もいりません。登録すると戦績やランキング、フレンド機能が使えます。'),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', onclick: () => create('memory') }, '＋ 部屋を作る'),
          h('a', { class: 'btn', href: '#/local/memory' }, 'この端末で遊ぶ'))),
      h('div', { class: 'card-box join' },
        h('h3', null, '部屋コードで参加'),
        h('div', { class: 'row' }, codeIn, h('button', { class: 'btn green', onclick: join }, '参加')),
        h('p', { class: 'muted' }, '友達から届いたURLを開くか、6文字のコードを入れてください。'),
        !C.configured() ? h('div', { class: 'notice' }, 'いまは「この端末で遊ぶ」だけ使えます。オンライン対戦と登録は、Firebaseを設定すると使えるようになります。') : null)),
    h('h2', null, 'ゲーム'),
    h('div', { class: 'games' }, GAME_LIST.map(g => h('div', { class: 'card-box game-tile' },
      h('div', { class: 'head' }, h('div', { class: 'emoji' }, g.icon), h('div', null, h('h3', null, g.name),
        h('div', { class: 'pill' }, `${g.minPlayers === g.maxPlayers ? g.minPlayers : g.minPlayers + '〜' + g.maxPlayers}人${g.cpu ? '・CPUあり' : '・人どうしで'}`))),
      h('p', null, g.desc),
      h('div', { class: 'btns' },
        h('button', { class: 'btn small primary', onclick: () => create(g.id) }, 'オンライン'),
        h('a', { class: 'btn small', href: '#/local/' + g.id }, 'この端末で'))))),
    h('h2', null, '遊び方'),
    h('div', { class: 'card-box' }, h('ol', { class: 'muted', style: { margin: 0, paddingLeft: '1.3em' } },
      h('li', null, '「部屋を作る」を押して、ゲームとルールを選びます。'),
      h('li', null, '表示されたURLかコードを、LINEなどで友達に送ります。'),
      h('li', null, 'みんなが入ったら「はじめる」。空いた席にはCPUを入れられます。'),
      h('li', null, '「ひとことで、なりきり！」は声で演じるゲームなので、通話をつなぎながら遊んでください。'))),
  );
  if (C.cloud.ready) {
    onLeave(C.watchInvites(list => {
      invites.replaceChildren(...list.map(iv => h('div', { class: 'invite' },
        h('span', { style: { fontSize: '24px' } }, iv.icon),
        h('div', { class: 'grow' }, `${iv.name}さんから「${GAMES[iv.game]?.name || 'ゲーム'}」の招待が届いています`),
        h('button', { class: 'btn small primary', onclick: () => { C.clearInvite(iv.id); location.hash = '#/room/' + iv.code; } }, '参加'),
        h('button', { class: 'btn small', onclick: () => C.clearInvite(iv.id) }, '×'))));
    }));
  }
}

// ================= この端末で遊ぶ：設定 =================
let local = null; // { gameId, options, players, driver }

function defaultLocalPlayers(g) {
  const me = C.cloud.profile || C.localProfile();
  if (!g.cpu) return [...Array(g.minPlayers)].map((_, i) => ({ name: i ? `プレイヤー${i + 1}` : me.name || 'プレイヤー1', icon: i ? C.ICONS[(i * 3) % C.ICONS.length] : me.icon, cpu: false }));
  const n = { memory: 2, speed: 2, highlow: 2, blackjack: 2, oldmaid: 3, doubt: 3 }[g.id] || 4;
  return [{ name: me.name || 'あなた', icon: me.icon, cpu: false },
    ...[...Array(n - 1)].map((_, i) => ({ name: `CPU${i + 1}`, icon: '🤖', cpu: true, level: 'normal' }))];
}

function optionEditor(g, opts, onChange, disabled = false) {
  if (!g.options.length) return h('p', { class: 'muted' }, 'このゲームには選べるルールはありません。');
  return h('div', { class: 'opts' }, g.options.map(o => h('label', null, o.label,
    h('select', { class: 'text', disabled, onchange: e => onChange(o.key, isNaN(+e.target.value) ? e.target.value : +e.target.value) },
      o.choices.map(([v, t]) => h('option', { value: v, selected: String(opts[o.key] ?? o.default) === String(v) }, t))))));
}

function localSetup(gameId) {
  const g = GAMES[gameId] || GAMES.memory;
  if (!local || local.gameId !== g.id) local = { gameId: g.id, options: defaultOptions(g), players: defaultLocalPlayers(g) };
  const draw = () => {
    const P = local.players;
    $main.replaceChildren(
      h('div', { class: 'tabs' }, GAME_LIST.map(x => h('a', { class: 'tab' + (x.id === g.id ? ' on' : ''), href: '#/local/' + x.id }, x.icon + ' ' + x.name))),
      h('h1', null, `${g.icon} ${g.name}`),
      h('p', { class: 'lead' }, g.desc),
      h('div', { class: 'grid2' },
        h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, 'ルール'),
          optionEditor(g, local.options, (k, v) => { local.options[k] = v; })),
        h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, `参加する人（${P.length}人）`),
          ...P.map((p, i) => h('div', { class: 'row', style: { marginBottom: '8px' } },
            h('span', { style: { fontSize: '22px' } }, p.icon),
            p.cpu
              ? h('select', { class: 'text grow', onchange: e => { p.level = e.target.value; p.name = `CPU${i}（${{ easy: 'よわい', normal: 'ふつう', hard: 'つよい' }[p.level]}）`; } },
                [['easy', 'CPU よわい'], ['normal', 'CPU ふつう'], ['hard', 'CPU つよい']].map(([v, t]) => h('option', { value: v, selected: p.level === v }, t)))
              : h('input', { class: 'text grow', value: p.name, maxLength: 12, oninput: e => { p.name = e.target.value; } }),
            P.length > g.minPlayers && i > 0 ? h('button', { class: 'btn small', onclick: () => { P.splice(i, 1); draw(); } }, '削除') : null)),
          h('div', { class: 'row' },
            P.length < g.maxPlayers ? h('button', { class: 'btn small', onclick: () => { P.push({ name: `プレイヤー${P.filter(x => !x.cpu).length + 1}`, icon: C.ICONS[(P.length * 3) % C.ICONS.length], cpu: false }); draw(); } }, '＋ 人') : null,
            g.cpu && P.length < g.maxPlayers ? h('button', { class: 'btn small', onclick: () => { P.push({ name: `CPU${P.length}`, icon: '🤖', cpu: true, level: 'normal' }); draw(); } }, '＋ CPU') : null),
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
        h('div', { class: 'ic' }, p.icon), h('h2', null, `${p.name}さんの番です`),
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
          h('span', { class: 'rk' }, o.rk === 1 ? '👑' : o.rk + '位'),
          h('span', { style: { fontSize: '22px' } }, o.p.icon),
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
    const n = Object.keys(room.seats || {}).length;
    if (!g.cpu && Object.values(room.seats || {}).some(st => st.cpu)) return toast(`${g.name}はCPUと遊べません。CPUを外してください`);
    if (n < g.minPlayers) return toast(`${g.name}は${g.minPlayers}人から遊べます`);
    if (n > g.maxPlayers) return toast(`${g.name}は${g.maxPlayers}人までです`);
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
    box.replaceChildren(...clean(table,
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
    const keys = [...Array(g.maxPlayers)].map((_, i) => 's' + i);
    const extra = Object.keys(seats).filter(k => !keys.includes(k));
    const friendsBox = h('div');
    box.replaceChildren(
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
              } }, x.icon + ' ' + x.name)))
            : h('h2', { style: { margin: '6px 0' } }, `${g.icon} ${g.name}`),
          optionEditor(g, room.options || {}, (k, val) => C.setRoom(code, { [`options/${k}`]: val }), !isHost),
          g.note ? h('p', { class: 'muted' }, g.note) : null)),
      h('h2', null, `参加者（${Object.keys(seats).length} / ${g.maxPlayers}）`),
      h('div', { class: 'seats' }, [...keys, ...extra].map(k => {
        const s = seats[k];
        if (!s) {
          return h('div', { class: 'seat empty' }, '空き席',
            isHost && g.cpu ? h('select', { class: 'text', style: { marginLeft: 'auto', padding: '4px 6px', fontSize: '13px' }, onchange: e => {
              const lv = e.target.value; if (!lv) return;
              C.setSeat(code, k, { cpu: true, level: lv, name: `CPU（${{ easy: 'よわい', normal: 'ふつう', hard: 'つよい' }[lv]}）`, icon: '🤖', uid: 'cpu' });
            } }, h('option', { value: '' }, '＋CPU'), h('option', { value: 'easy' }, 'よわい'), h('option', { value: 'normal' }, 'ふつう'), h('option', { value: 'hard' }, 'つよい')) : null);
        }
        return h('div', { class: 'seat' }, h('span', { class: 'ic' }, s.icon),
          h('div', { class: 'grow' }, h('div', { class: 'nm' }, s.name),
            h('div', { class: 'muted', style: { fontSize: '12px' } },
              s.cpu ? 'CPU' : [h('span', { class: 'dot' + (online[s.uid] ? ' on' : '') }), ' ', s.uid === room.host ? 'ホスト' : '参加者', s.reg ? '・登録済み' : '・ゲスト', s.uid === uid ? '（あなた）' : ''])),
          isHost && s.uid !== uid ? h('button', { class: 'btn small', title: s.cpu ? 'CPUを外す' : '退出させる', onclick: () => C.setSeat(code, k, null) }, '外す') : null);
      })),
      h('div', { style: { textAlign: 'center', marginTop: '22px' } },
        isHost
          ? h('button', { class: 'btn primary', style: { minWidth: '220px' }, onclick: startGame }, 'はじめる')
          : h('p', { class: 'muted' }, 'ホストがはじめるのを待っています…'),
        h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn small', onclick: leave }, '部屋を出る'))),
      friendsBox,
    );
    if (C.isRegistered()) {
      const off = C.watchFriends(list => {
        friendsBox.replaceChildren(h('h2', null, 'フレンドを招待'), list.length
          ? h('div', { class: 'seats' }, list.map(f => h('div', { class: 'seat' }, h('span', { class: 'ic' }, f.icon),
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
  let icon = p.icon;
  const icons = h('div', { class: 'icons' });
  const drawIcons = () => icons.replaceChildren(...C.ICONS.map(ic => h('button', { class: ic === icon ? 'on' : '', onclick: () => { icon = ic; drawIcons(); } }, ic)));
  drawIcons();
  const save = async () => {
    const name = nameIn.value.trim() || 'ゲスト';
    if (C.cloud.ready) await C.updateProfile({ name, icon });
    else { C.saveLocalProfile({ name, icon }); }
    renderTop();
    toast('保存しました');
  };
  const accountBox = h('div', { class: 'card-box' });
  const statsBox = h('div', { class: 'card-box' });
  const friendBox = h('div', { class: 'card-box' });
  $main.replaceChildren(
    h('h1', null, 'マイページ'),
    h('div', { class: 'grid2' },
      h('div', { class: 'card-box' }, h('h3', { style: { marginTop: 0 } }, '名前とアイコン'),
        h('div', { class: 'row', style: { marginBottom: '12px' } }, nameIn), icons,
        h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: save }, '保存')),
        !C.isRegistered() ? h('p', { class: 'muted' }, 'ゲストのあいだは、この端末にだけ保存されます。') : null),
      accountBox),
    h('h2', null, '戦績'), statsBox,
    h('h2', null, 'フレンド'), friendBox,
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
      GAME_LIST.map(g => { const x = st[g.id] || {}; return h('tr', null, h('td', null, g.icon + ' ' + g.name),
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
      h('span', { class: 'ic' }, f.icon), h('div', { class: 'grow' }, h('div', { class: 'nm' }, f.name),
        h('div', { class: 'muted', style: { fontSize: '12px' } }, h('span', { class: 'dot' + (f.online ? ' on' : '') }), f.online ? ' オンライン' : ' オフライン')),
      h('button', { class: 'btn small', onclick: () => { if (confirm(`${f.name}さんをフレンドから外しますか？`)) C.removeFriend(f.uid); } }, '外す')))) : h('p', { class: 'muted' }, 'まだフレンドはいません。'))));
  } else friendBox.append(h('p', { class: 'muted', style: { margin: 0 } }, '登録すると、フレンドコードでフレンドになり、部屋に招待できるようになります。'));
}

// ================= ランキング =================
async function rankPage(gameId) {
  const g = GAMES[gameId] || GAMES.memory;
  const body = h('div', { class: 'card-box' }, h('p', { class: 'muted' }, '読み込み中…'));
  $main.replaceChildren(h('h1', null, '🏆 ランキング'),
    h('p', { class: 'lead' }, '登録している人の、オンライン対戦（人が2人以上）での1位の回数です。CPUだけとの対戦や、この端末での対戦は数えません。'),
    h('div', { class: 'tabs' }, GAME_LIST.map(x => h('a', { class: 'tab' + (x.id === g.id ? ' on' : ''), href: '#/rank/' + x.id }, x.icon + ' ' + x.name))),
    body);
  if (!C.configured()) { body.replaceChildren(h('div', { class: 'notice' }, 'ランキングはFirebaseの設定後に使えます。')); return; }
  if (!C.cloud.ready) await new Promise(res => { const off = C.onCloud(c => { if (c.ready) { off(); res(); } }); });
  try {
    const list = await C.ranking(g.id);
    const me = C.cloud.user.uid;
    body.replaceChildren(list.length ? h('table', { class: 'list' },
      h('tr', null, h('th', null, '順位'), h('th', null, '名前'), h('th', { class: 'num' }, '1位'), h('th', { class: 'num' }, '対戦'), h('th', { class: 'num' }, '1位率')),
      list.map((x, i) => h('tr', { style: x.uid === me ? { background: '#fff4d9' } : null },
        h('td', null, i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1), h('td', null, `${x.icon || ''} ${x.name || ''}`),
        h('td', { class: 'num' }, x.wins), h('td', { class: 'num' }, x.plays), h('td', { class: 'num' }, (x.rate ?? 0) + '%'))))
      : h('p', { class: 'muted', style: { margin: 0 } }, 'まだ記録がありません。'));
  } catch (e) { body.replaceChildren(h('p', { class: 'muted' }, '読み込めませんでした：' + e.message)); }
}

// ================= 起動 =================
C.onCloud(renderTop);
route();
C.initCloud().catch(e => { console.error(e); toast('サーバーに接続できませんでした'); });
