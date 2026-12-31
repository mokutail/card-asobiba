// 花札の札と役（こいこい・ばかっ花で共通）
// 札ID：'月-番号'（例 '1-0'）。kind: hikari=光 / tane=種 / tan=短冊 / kasu=カス
import { shuffle } from './cards.js';

export const MONTHS = ['', '松', '梅', '桜', '藤', '菖蒲', '牡丹', '萩', '芒', '菊', '紅葉', '柳', '桐'];
const DEF = {
  1: [['hikari', '松に鶴'], ['tan', '松に赤短'], ['kasu', '松'], ['kasu', '松']],
  2: [['tane', '梅に鶯'], ['tan', '梅に赤短'], ['kasu', '梅'], ['kasu', '梅']],
  3: [['hikari', '桜に幕'], ['tan', '桜に赤短'], ['kasu', '桜'], ['kasu', '桜']],
  4: [['tane', '藤に時鳥'], ['tan', '藤に短冊'], ['kasu', '藤'], ['kasu', '藤']],
  5: [['tane', '菖蒲に八橋'], ['tan', '菖蒲に短冊'], ['kasu', '菖蒲'], ['kasu', '菖蒲']],
  6: [['tane', '牡丹に蝶'], ['tan', '牡丹に青短'], ['kasu', '牡丹'], ['kasu', '牡丹']],
  7: [['tane', '萩に猪'], ['tan', '萩に短冊'], ['kasu', '萩'], ['kasu', '萩']],
  8: [['hikari', '芒に月'], ['tane', '芒に雁'], ['kasu', '芒'], ['kasu', '芒']],
  9: [['tane', '菊に盃'], ['tan', '菊に青短'], ['kasu', '菊'], ['kasu', '菊']],
  10: [['tane', '紅葉に鹿'], ['tan', '紅葉に青短'], ['kasu', '紅葉'], ['kasu', '紅葉']],
  11: [['hikari', '柳に小野道風'], ['tane', '柳に燕'], ['tan', '柳に短冊'], ['kasu', '柳に雷']],
  12: [['hikari', '桐に鳳凰'], ['kasu', '桐'], ['kasu', '桐'], ['kasu', '桐']],
};
export const CARDS = {};
for (let m = 1; m <= 12; m++) DEF[m].forEach(([kind, name], i) => { CARDS[`${m}-${i}`] = { id: `${m}-${i}`, m, kind, name }; });
export const ALL = Object.keys(CARDS);
export const monthOf = id => CARDS[id].m;
export const kindOf = id => CARDS[id].kind;
export const nameOf = id => CARDS[id].name;
export const KIND_LABEL = { hikari: '光', tane: '種', tan: '短冊', kasu: 'カス' };
export const POINTS = { hikari: 20, tane: 10, tan: 5, kasu: 1 }; // ばかっ花の札の点数（合計264）

// よく使う札
export const C = {
  matsuTsuru: '1-0', sakuraMaku: '3-0', susukiTsuki: '8-0', yanagiAme: '11-0', kiriHoo: '12-0',
  umeUgui: '2-0', hagiIno: '7-0', momijiShika: '10-0', botanCho: '6-0', kikuSake: '9-0',
  akatan: ['1-1', '2-1', '3-1'], aotan: ['6-1', '9-1', '10-1'], kusa: ['4-1', '5-1', '7-1'],
};

export function newDeck(rng = Math.random) { return shuffle([...ALL], rng); }

// 場に同じ月が4枚、または手札に同じ月が4枚（配り直し）
export function hasFour(cards) {
  const c = {};
  for (const id of cards) { const m = monthOf(id); c[m] = (c[m] || 0) + 1; if (c[m] === 4) return true; }
  return false;
}

// 手札（または山札）の1枚を場と合わせる。choice は2枚あるときに選んだ場札
// 戻り値：{ taken: 取った札[], field: 新しい場, need: 選択が必要な候補[] }
export function matchCard(field, card, choice) {
  const same = field.filter(f => monthOf(f) === monthOf(card));
  if (!same.length) return { taken: [], field: [...field, card] };
  if (same.length === 3) return { taken: [card, ...same], field: field.filter(f => !same.includes(f)) };
  if (same.length === 2) {
    if (!choice || !same.includes(choice)) return { need: same };
    return { taken: [card, choice], field: field.filter(f => f !== choice) };
  }
  return { taken: [card, same[0]], field: field.filter(f => f !== same[0]) };
}

const has = (got, ids) => ids.every(i => got.includes(i));
const count = (got, kind) => got.filter(i => kindOf(i) === kind).length;

// ---------- こいこいの役（任天堂などで一般的な点数） ----------
export function koikoiYaku(got, opt = {}) {
  const ys = [];
  const lights = got.filter(i => kindOf(i) === 'hikari');
  const rain = lights.includes(C.yanagiAme);
  if (lights.length === 5) ys.push(['五光', 10]);
  else if (lights.length === 4) ys.push(rain ? ['雨四光', 7] : ['四光', 8]);
  else if (lights.length === 3 && !rain) ys.push(['三光', 5]);
  const sakeOk = opt.sake !== false;
  if (sakeOk && has(got, [C.sakuraMaku, C.kikuSake])) ys.push(['花見で一杯', 5]);
  if (sakeOk && has(got, [C.susukiTsuki, C.kikuSake])) ys.push(['月見で一杯', 5]);
  let tane = count(got, 'tane'), tan = count(got, 'tan'), kasu = count(got, 'kasu');
  if (opt.kikuKasu !== false && got.includes(C.kikuSake)) kasu++; // 菊に盃はカスにも数える
  const ino = has(got, [C.hagiIno, C.momijiShika, C.botanCho]);
  if (ino) ys.push(['猪鹿蝶', 5 + Math.max(0, tane - 3)]);
  const aka = has(got, C.akatan), ao = has(got, C.aotan);
  if (aka && ao) ys.push(['赤短・青短', 10 + Math.max(0, tan - 6)]);
  else if (aka) ys.push(['赤短', 5 + Math.max(0, tan - 3)]);
  else if (ao) ys.push(['青短', 5 + Math.max(0, tan - 3)]);
  if (tane >= 5 && !ino) ys.push(['タネ', tane - 4]);
  if (tan >= 5 && !aka && !ao) ys.push(['タン', tan - 4]);
  if (kasu >= 10) ys.push(['カス', kasu - 9]);
  return ys;
}
export const sumYaku = ys => ys.reduce((a, [, p]) => a + p, 0);

// ---------- ばかっ花（花合わせ）の役 ----------
export function bakaYaku(got) {
  const ys = [];
  const lights = got.filter(i => kindOf(i) === 'hikari');
  if (lights.length === 5) ys.push(['五光', 200]);
  else if (lights.filter(i => i !== C.yanagiAme).length === 4) ys.push(['四光', 60]);
  else if (has(got, [C.matsuTsuru, C.kiriHoo, C.susukiTsuki])) ys.push(['松桐坊主', 20]);
  if (has(got, [C.matsuTsuru, C.umeUgui, C.sakuraMaku])) ys.push(['表菅原', 30]);
  if (has(got, [C.sakuraMaku, C.susukiTsuki, C.kikuSake])) ys.push(['のみ', 30]);
  else {
    if (has(got, [C.sakuraMaku, C.kikuSake])) ys.push(['花見酒', 20]);
    if (has(got, [C.susukiTsuki, C.kikuSake])) ys.push(['月見酒', 20]);
  }
  if (has(got, [C.hagiIno, C.momijiShika, C.botanCho])) ys.push(['猪鹿蝶', 20]);
  const tans = got.filter(i => kindOf(i) === 'tan' && monthOf(i) !== 11).length; // 柳の短冊は数えない
  if (tans >= 7) ys.push(['七短', 40]);
  else if (tans === 6) ys.push(['六短', 30]);
  if (has(got, C.akatan)) ys.push(['赤短', 40]);
  if (has(got, C.aotan)) ys.push(['青短', 40]);
  if (has(got, C.kusa)) ys.push(['くさ', 20]);
  for (const [m, nm] of [[4, '藤島'], [11, '雨島'], [12, '桐島']]) {
    if ([0, 1, 2, 3].every(k => got.includes(`${m}-${k}`))) ys.push([nm, 20]);
  }
  return ys;
}
export const cardPoints = got => got.reduce((a, i) => a + POINTS[kindOf(i)], 0);
