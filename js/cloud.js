// Firebase（ログイン・オンライン部屋・戦績・ランキング・フレンド）
import { firebaseConfig as fileConfig } from './firebase-config.js';
const firebaseConfig = globalThis.__FIREBASE_CONFIG || fileConfig; // テスト用に差し替え可
import { GAMES, Driver, defaultOptions } from './games/index.js';
import { AVATAR_IDS } from './art.js';

const V = '10.12.2';
const BASE = globalThis.__FIREBASE_BASE || `https://www.gstatic.com/firebasejs/${V}/`; // __FIREBASE_BASE はテスト用
let A, D; // firebase-auth / firebase-database のモジュール
let auth, db;
export const cloud = { ready: false, user: null, profile: null };
const listeners = new Set();
export const onCloud = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn(cloud));

export const configured = () => !!(firebaseConfig.apiKey && firebaseConfig.databaseURL);
export const isRegistered = () => !!cloud.user && !cloud.user.isAnonymous;

const ICONS = AVATAR_IDS;
export { ICONS };

export function localProfile() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem('profile') || '{}'); } catch {}
  if (!p.icon || !ICONS.includes(p.icon)) { p.icon = ICONS[Math.floor(Math.random() * ICONS.length)]; saveLocalProfile(p); }
  return { name: p.name || '', icon: p.icon };
}
export function saveLocalProfile(p) {
  try { localStorage.setItem('profile', JSON.stringify({ name: p.name, icon: p.icon })); } catch {}
}

export async function initCloud() {
  if (!configured()) { emit(); return false; }
  const [appM, authM, dbM] = await Promise.all([
    import(BASE + 'firebase-app.js'), import(BASE + 'firebase-auth.js'), import(BASE + 'firebase-database.js'),
  ]);
  A = authM; D = dbM;
  const app = appM.initializeApp(firebaseConfig);
  auth = A.getAuth(app);
  db = D.getDatabase(app);
  await new Promise(resolve => {
    A.onAuthStateChanged(auth, async u => {
      if (!u) { await A.signInAnonymously(auth); return; }
      cloud.user = u;
      cloud.ready = true;
      await loadProfile();
      watchPresence();
      emit();
      resolve();
    });
  });
  return true;
}

const r = p => D.ref(db, p);
const val = async p => (await D.get(r(p))).val();

// ---------- プロフィール ----------
async function loadProfile() {
  const u = cloud.user;
  const lp = localProfile();
  let p = await val(`profiles/${u.uid}`);
  if (!p) {
    p = { name: lp.name || (u.displayName || '').slice(0, 12) || 'ゲスト' + Math.floor(100 + Math.random() * 900), icon: lp.icon };
  }
  if (!ICONS.includes(p.icon)) p.icon = lp.icon; // 以前の絵文字アイコンは新しいアバターに置きかえる
  p.registered = !u.isAnonymous;
  if (p.registered && !p.friendCode) p.friendCode = await makeFriendCode(u.uid);
  await D.set(r(`profiles/${u.uid}`), p);
  cloud.profile = p;
  saveLocalProfile(p);
}

export async function updateProfile(patch) {
  const p = { ...(cloud.profile || localProfile()), ...patch };
  p.name = String(p.name || 'ゲスト').slice(0, 12);
  saveLocalProfile(p);
  if (cloud.ready) {
    await D.update(r(`profiles/${cloud.user.uid}`), { name: p.name, icon: p.icon });
    if (isRegistered()) {
      // ランキングの表示名もそろえる
      for (const gid of Object.keys(GAMES)) {
        const cur = await val(`ranking/${gid}/${cloud.user.uid}`);
        if (cur) await D.update(r(`ranking/${gid}/${cloud.user.uid}`), { name: p.name, icon: p.icon });
      }
    }
  }
  cloud.profile = { ...(cloud.profile || {}), ...p };
  emit();
}

async function makeFriendCode(uid) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let t = 0; t < 10; t++) {
    const code = [...Array(8)].map(() => chars[Math.floor(Math.random() * chars.length)]).join('');
    const res = await D.runTransaction(r(`friendCodes/${code}`), cur => (cur ? undefined : uid));
    if (res.committed) return code;
  }
  throw new Error('フレンドコードを作れませんでした');
}

// ---------- 登録・ログイン ----------
const errText = e => ({
  'auth/email-already-in-use': 'このメールアドレスはもう登録されています。「ログイン」を使ってください',
  'auth/invalid-email': 'メールアドレスの形が正しくありません',
  'auth/weak-password': 'パスワードは6文字以上にしてください',
  'auth/wrong-password': 'メールアドレスかパスワードが違います',
  'auth/invalid-credential': 'メールアドレスかパスワードが違います',
  'auth/user-not-found': 'このメールアドレスは登録されていません',
  'auth/popup-closed-by-user': 'ログイン画面が閉じられました',
  'auth/operation-not-allowed': 'Firebaseでこのログイン方法が有効になっていません',
}[e.code] || e.message);

async function afterLogin() {
  // 登録直後はトークンを取り直して「ゲストではない」ことをデータベースのルールに伝える
  await auth.currentUser.getIdToken(true);
  cloud.user = auth.currentUser;
  await loadProfile();
  watchPresence();
  emit();
}

export async function loginGoogle() {
  const provider = new A.GoogleAuthProvider();
  try {
    // ゲストのまま遊んでいた分を引き継いで登録
    await A.linkWithPopup(auth.currentUser, provider);
  } catch (e) {
    if (e.code === 'auth/credential-already-in-use') {
      const cred = A.GoogleAuthProvider.credentialFromError(e);
      await A.signInWithCredential(auth, cred);
    } else throw new Error(errText(e));
  }
  await auth.currentUser.reload();
  await afterLogin();
}

export async function registerEmail(email, pw) {
  try {
    const cred = A.EmailAuthProvider.credential(email, pw);
    await A.linkWithCredential(auth.currentUser, cred);
  } catch (e) { throw new Error(errText(e)); }
  await afterLogin();
}

export async function loginEmail(email, pw) {
  try { await A.signInWithEmailAndPassword(auth, email, pw); } catch (e) { throw new Error(errText(e)); }
  await afterLogin();
}

export async function resetPassword(email) {
  try { await A.sendPasswordResetEmail(auth, email); } catch (e) { throw new Error(errText(e)); }
}

export async function logout() {
  await A.signOut(auth); // onAuthStateChanged がゲストでログインし直す
}

// ---------- オンライン状態 ----------
let presenceOff = null;
function watchPresence() {
  presenceOff?.();
  const u = cloud.user;
  const st = r(`status/${u.uid}`);
  presenceOff = D.onValue(r('.info/connected'), snap => {
    if (!snap.val()) return;
    D.onDisconnect(st).set({ online: false, at: D.serverTimestamp() });
    D.set(st, { online: true, at: D.serverTimestamp() });
  });
}

// ---------- 戦績・ランキング ----------
// result：各席の順位（1が1位）。ランキングは「人が2人以上いるオンライン対戦」だけ数えます
export async function recordResult({ gameId, matchId, rank, online, humans }) {
  if (!isRegistered()) return;
  const key = `rec_${matchId}`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  const uid = cloud.user.uid;
  const win = rank === 1 ? 1 : 0;
  await D.runTransaction(r(`stats/${uid}/${gameId}`), cur => {
    cur = cur || { plays: 0, wins: 0, online: 0, onlineWins: 0 };
    cur.plays++; cur.wins += win;
    if (online) { cur.online++; cur.onlineWins += win; }
    return cur;
  });
  if (online && humans >= 2) {
    await D.runTransaction(r(`ranking/${gameId}/${uid}`), cur => {
      cur = cur || { wins: 0, plays: 0 };
      cur.plays++; cur.wins += win;
      cur.rate = Math.round((cur.wins / cur.plays) * 1000) / 10;
      cur.name = cloud.profile.name; cur.icon = cloud.profile.icon;
      return cur;
    });
  }
}

export async function myStats(uid = cloud.user?.uid) {
  return uid ? (await val(`stats/${uid}`)) || {} : {};
}

export async function ranking(gameId, by = 'wins') {
  const q = D.query(r(`ranking/${gameId}`), D.orderByChild(by), D.limitToLast(50));
  const snap = await D.get(q);
  const out = [];
  snap.forEach(c => { out.push({ uid: c.key, ...c.val() }); });
  return out.reverse();
}

// ---------- フレンド ----------
export async function addFriend(code) {
  code = code.trim().toUpperCase();
  const uid = await val(`friendCodes/${code}`);
  if (!uid) throw new Error('そのフレンドコードは見つかりません');
  if (uid === cloud.user.uid) throw new Error('自分のコードです');
  await D.update(r(), {
    [`friends/${cloud.user.uid}/${uid}`]: true,
    [`friends/${uid}/${cloud.user.uid}`]: true,
  });
  return uid;
}
export async function removeFriend(uid) {
  await D.update(r(), { [`friends/${cloud.user.uid}/${uid}`]: null, [`friends/${uid}/${cloud.user.uid}`]: null });
}
export function watchFriends(cb) {
  const offs = new Map();
  const data = new Map();
  const push = () => cb([...data.values()].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name)));
  const off = D.onValue(r(`friends/${cloud.user.uid}`), async snap => {
    const ids = Object.keys(snap.val() || {});
    for (const [id, o] of offs) if (!ids.includes(id)) { o(); offs.delete(id); data.delete(id); }
    for (const id of ids) {
      if (offs.has(id)) continue;
      const p = (await val(`profiles/${id}`)) || { name: '？', icon: 'a8' };
      data.set(id, { uid: id, name: p.name, icon: p.icon, online: false });
      offs.set(id, D.onValue(r(`status/${id}`), s => {
        data.get(id).online = !!s.val()?.online;
        push();
      }));
    }
    push();
  });
  return () => { off(); offs.forEach(o => o()); };
}
export async function sendInvite(friendUid, code, gameId) {
  await D.push(r(`invites/${friendUid}`), {
    from: cloud.user.uid, name: cloud.profile.name, icon: cloud.profile.icon, code, game: gameId, at: Date.now(),
  });
}
export function watchInvites(cb) {
  if (!cloud.ready) return () => {};
  return D.onValue(r(`invites/${cloud.user.uid}`), snap => {
    const list = [];
    snap.forEach(c => { const v = c.val(); if (Date.now() - v.at < 30 * 60 * 1000) list.push({ id: c.key, ...v }); });
    cb(list);
  });
}
export const clearInvite = id => D.remove(r(`invites/${cloud.user.uid}/${id}`));

// ---------- オンライン部屋 ----------
// rooms/{code}       … 部屋の公開情報（席・状態・全員に見える盤面 pub）
// roomSecret/{code}  … 伏せたカードを含む本当の状態（ホストだけが読める）
// roomViews/{code}/{席} … その席の人にだけ見える画面（手札など）
// roomActions/{code} … 参加者の操作。ホストが受け取って処理する
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const me = () => ({ uid: cloud.user.uid, name: cloud.profile.name, icon: cloud.profile.icon, reg: isRegistered() });

export async function createRoom(gameId) {
  const g = GAMES[gameId];
  for (let t = 0; t < 10; t++) {
    const code = [...Array(6)].map(() => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    const exists = await val(`rooms/${code}/host`);
    if (exists) continue;
    await D.set(r(`rooms/${code}`), {
      host: cloud.user.uid, game: gameId, options: defaultOptions(g), state: 'lobby',
      createdAt: D.serverTimestamp(), seats: { s0: me() },
    });
    return code;
  }
  throw new Error('部屋を作れませんでした');
}

export const MAX_SEATS = 24; // 参加者と観戦の人の合計

export async function joinRoom(code) {
  code = code.trim().toUpperCase();
  const room = await val(`rooms/${code}`);
  if (!room) throw new Error('その部屋は見つかりません');
  const seats = room.seats || {};
  const uid = cloud.user.uid;
  const mine = Object.entries(seats).find(([, s]) => s.uid === uid);
  if (mine) {
    await D.update(r(`rooms/${code}/seats/${mine[0]}`), { name: cloud.profile.name, icon: cloud.profile.icon });
    return code;
  }
  if (room.state !== 'lobby' && (room.players || []).some(p => p.uid === uid)) return code; // ゲーム中でも、参加者なら戻れる
  // ゲーム中に来た人や、人数がいっぱいのときは観戦で入る
  const players = Object.values(seats).filter(x => !x.watch).length;
  const max = GAMES[room.game]?.maxPlayers || 8;
  const watch = room.state !== 'lobby' || players >= max;
  for (let i = 0; i < MAX_SEATS; i++) {
    if (seats['s' + i]) continue;
    const res = await D.runTransaction(r(`rooms/${code}/seats/s${i}`), cur => (cur ? undefined : { ...me(), watch }));
    if (res.committed) return code;
  }
  throw new Error('満員です');
}

export async function leaveRoom(code, room) {
  const uid = cloud.user.uid;
  const mine = Object.entries(room.seats || {}).find(([, s]) => s.uid === uid);
  if (room.host === uid) {
    const next = Object.values(room.seats || {}).find(s => !s.cpu && s.uid !== uid);
    if (!next || room.state === 'playing') {
      await D.update(r(), { [`rooms/${code}`]: null, [`roomSecret/${code}`]: null, [`roomViews/${code}`]: null, [`roomActions/${code}`]: null });
      return;
    }
    const upd = { host: next.uid };
    if (mine) upd[`seats/${mine[0]}`] = null;
    await D.update(r(`rooms/${code}`), upd);
    return;
  }
  const playing = room.state === 'playing' && (room.players || []).some(p => p.uid === uid);
  if (mine && !playing) await D.remove(r(`rooms/${code}/seats/${mine[0]}`));
}

export function watchRoom(code, cb) {
  const on = r(`rooms/${code}/online/${cloud.user.uid}`);
  D.set(on, true);
  D.onDisconnect(on).remove();
  const off = D.onValue(r(`rooms/${code}`), s => cb(s.val()));
  return () => { off(); D.remove(on); };
}

export function watchMyView(code, seat, cb) {
  return D.onValue(r(`roomViews/${code}/${seat}`), s => cb(s.val() ? JSON.parse(s.val()) : null));
}

export const setRoom = (code, patch) => D.update(r(`rooms/${code}`), patch);
export const setSeat = (code, key, seat) => D.set(r(`rooms/${code}/seats/${key}`), seat);
export const setWatch = (code, key, watch) => D.update(r(`rooms/${code}/seats/${key}`), { watch });

export async function sendAction(code, action) {
  await D.push(r(`roomActions/${code}`), { uid: cloud.user.uid, a: action, at: Date.now() });
}

// ホストだけが動かす進行役
export class HostRunner {
  constructor(code, room) {
    this.code = code;
    this.room = room;
    this.driver = null;
    this.offActions = null;
  }

  async start() {
    const g = GAMES[this.room.game];
    const seats = Object.entries(this.room.seats || {}).sort((a, b) => +a[0].slice(1) - +b[0].slice(1)).map(([, s]) => s).filter(s => !s.watch);
    const players = seats.map(s => (s.cpu
      ? { uid: 'cpu', name: s.name, icon: s.icon, cpu: true, level: s.level }
      : { uid: s.uid, name: s.name, icon: s.icon, reg: !!s.reg }));
    const state = g.setup(players, { ...defaultOptions(g), ...this.room.options });
    const matchId = this.code + '-' + Date.now().toString(36);
    await D.update(r(), {
      [`roomActions/${this.code}`]: null,
      [`roomViews/${this.code}`]: null,
      [`roomSecret/${this.code}`]: JSON.stringify(state),
    });
    await D.update(r(`rooms/${this.code}`), { state: 'playing', players, matchId, playGame: this.room.game, pub: null, result: null });
    this.run(g, state);
  }

  // ホストが再読み込みしたときは、保存してある状態から続きをする
  async resume() {
    const raw = await val(`roomSecret/${this.code}`);
    if (!raw) return false;
    this.run(GAMES[this.room.playGame || this.room.game], JSON.parse(raw));
    return true;
  }

  run(g, state) {
    const code = this.code;
    this.driver = new Driver(g, state, s => {
      const upd = {
        [`roomSecret/${code}`]: JSON.stringify(s),
        [`rooms/${code}/pub`]: JSON.stringify(g.view(s, -1)),
      };
      s.players.forEach((p, i) => { if (!p.cpu) upd[`roomViews/${code}/${i}`] = JSON.stringify(g.view(s, i)); });
      if (g.isOver(s)) {
        upd[`rooms/${code}/state`] = 'over';
        upd[`rooms/${code}/result`] = g.result(s);
      }
      D.update(r(), upd);
    });
    this.driver.start();
    this.offActions = D.onChildAdded(r(`roomActions/${code}`), snap => {
      const { uid, a } = snap.val() || {};
      D.remove(snap.ref);
      const seat = state.players.findIndex(p => p.uid === uid);
      if (seat >= 0 && a) this.driver.apply(seat, a);
    });
  }

  // ホスト自身の操作は直接反映
  act(seat, a) { return this.driver?.apply(seat, a); }

  stop() {
    this.driver?.stop();
    this.offActions?.();
  }
}
