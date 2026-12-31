// 画面づくりの小さな道具
import { SUIT_MARK, RANK_LABEL, rankOf, suitOf, isRed } from './games/cards.js';
import { avatar } from './art.js';
export const av = (icon, size = 28) => avatar(icon, size);
// 名前の前にアバターを付けた小さな部品
export const who = (p, size = 22) => h('span', { class: 'who' }, avatar(p?.icon, size), p?.name ?? '');

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// トランプ1枚。c が null なら裏向き
export function cardEl(c, opt = {}) {
  const cls = ['pcard'];
  if (!c) cls.push('back');
  else if (isRed(c)) cls.push('red');
  if (opt.onclick) cls.push('click');
  if (opt.cls) cls.push(opt.cls);
  const el = h('div', { class: cls.join(' '), onclick: opt.onclick, title: opt.title, style: opt.style });
  if (c === 'JK') el.append(h('div', { class: 'jk' }, 'JO', h('br'), 'KER'));
  else if (c && opt.cls?.includes('tiny')) {
    el.append(h('div', { class: 'tn' }, RANK_LABEL[rankOf(c)], h('br'), SUIT_MARK[suitOf(c)]));
  } else if (c) {
    const r = RANK_LABEL[rankOf(c)], m = SUIT_MARK[suitOf(c)];
    el.append(h('div', { class: 'tl' }, r, h('small', null, m)), h('div', { class: 'mid' }, m));
  }
  return el;
}

export const clean = (...xs) => xs.flat(Infinity).filter(x => x != null && x !== false);

let toastTimer;
export function toast(msg, ms = 2600) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast' }, msg);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}

export function modal(build) {
  const close = () => ov.remove();
  const box = h('div', { class: 'modal' });
  const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) close(); } }, box);
  build(box, close);
  document.body.append(ov);
  return close;
}

export function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text).then(() => toast('コピーしました'));
  const ta = h('textarea', { value: text });
  document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  toast('コピーしました');
}

// ---- 効果音（ファイル不要の電子音） ----
let ac;
export const sound = {
  get on() { return localStorage.getItem('sound') !== 'off'; },
  set on(v) { localStorage.setItem('sound', v ? 'on' : 'off'); },
  play(kind) {
    if (!this.on || !kind) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const notes = {
        flip: [[660, 0, .05, 'triangle']],
        match: [[784, 0, .1, 'sine'], [1046, .09, .16, 'sine']],
        pass: [[300, 0, .12, 'triangle']],
        turn: [[880, 0, .07, 'sine']],
        win: [[523, 0, .12, 'sine'], [659, .12, .12, 'sine'], [784, .24, .12, 'sine'], [1046, .36, .3, 'sine']],
      }[kind] || [];
      const t0 = ac.currentTime;
      for (const [f, at, dur, type] of notes) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(.18, t0 + at + .01);
        g.gain.exponentialRampToValueAtTime(.0001, t0 + at + dur);
        o.connect(g).connect(ac.destination);
        o.start(t0 + at); o.stop(t0 + at + dur + .02);
      }
    } catch {}
  },
};
