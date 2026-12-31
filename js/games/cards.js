// トランプの共通処理（カードは "S1"〜"C13"、ジョーカーは "JK"）
export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_MARK = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME = { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ' };
export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function makeDeck(jokers = 0) {
  const d = [];
  for (const s of SUITS) for (let r = 1; r <= 13; r++) d.push(s + r);
  for (let i = 0; i < jokers; i++) d.push('JK');
  return d;
}

export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const suitOf = c => (c === 'JK' ? '' : c[0]);
export const rankOf = c => (c === 'JK' ? 0 : +c.slice(1));
export const isRed = c => c === 'JK' ? false : (c[0] === 'H' || c[0] === 'D');
export const cardLabel = c => (c === 'JK' ? 'ジョーカー' : SUIT_MARK[c[0]] + RANK_LABEL[rankOf(c)]);

// 手札の並べ替え（数字→マーク）
export function sortHand(h) {
  const so = { S: 0, H: 1, D: 2, C: 3, '': 4 };
  return [...h].sort((a, b) => (rankOf(a) || 99) - (rankOf(b) || 99) || so[suitOf(a)] - so[suitOf(b)]);
}

export const clone = o => JSON.parse(JSON.stringify(o));
export const pick = (a, rng = Math.random) => a[Math.floor(rng() * a.length)];

// 順位をつける（score が大きいほど上、同点は同順位）
export function rankByScore(scores) {
  return scores.map(s => 1 + scores.filter(x => x > s).length);
}
