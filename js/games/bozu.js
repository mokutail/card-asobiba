// 坊主めくり（2〜8人）。百人一首の絵札を順にめくる
// 殿＝もらう / 坊主＝持ち札を全部場に出す / 姫＝場の札を全部もらう（場が空ならもう1枚）
// ローカルルール：蝉丸＝ほかの人が全員持ち札を場に出す / 天皇＝全員の持ち札をもらう
import { clone, shuffle } from './cards.js';

export const KIND = { tono: '殿', bozu: '坊主', hime: '姫', semimaru: '蝉丸', tenno: '天皇' };
// 枚数：坊主12・蝉丸1・姫21・天皇7・殿59（計100）
function makeDeck(size) {
  const d = [];
  const add = (k, n) => { for (let i = 0; i < n; i++) d.push(`${k}${i}`); };
  add('bozu', 12); add('semimaru', 1); add('hime', 21); add('tenno', 7); add('tono', 59);
  if (size === 50) {
    // 半分のときも割合を保つ
    const pick = { bozu: 6, semimaru: 1, hime: 11, tenno: 3, tono: 29 };
    return Object.entries(pick).flatMap(([k, n]) => d.filter(c => c.startsWith(k)).slice(0, n));
  }
  return d;
}
export const kindOf = c => c.replace(/\d+$/, '');

export default {
  id: 'bozu',
  name: '坊主めくり',
  tint: '#EFD3D3',
  desc: '百人一首の絵札を順にめくります。殿はもらい、坊主が出たら持ち札を全部出し、姫が出たら場の札を全部もらえます。最後に多く持っている人の勝ち。',
  minPlayers: 2,
  maxPlayers: 8,
  cpu: true,
  hidden: false,
  options: [
    { key: 'size', label: '札の数', type: 'select', default: 100, choices: [[100, '100枚'], [50, '50枚（短め）']] },
    { key: 'semimaru', label: '蝉丸', type: 'select', default: 1, choices: [[1, 'ほかの全員が札を出す'], [0, 'ふつうの坊主']] },
    { key: 'tenno', label: '天皇', type: 'select', default: 1, choices: [[1, '全員の札をもらう'], [0, 'ふつうの殿']] },
  ],

  setup(players, opt, rng = Math.random) {
    return {
      game: 'bozu', players: clone(players), deck: shuffle(makeDeck(+opt.size === 50 ? 50 : 100), rng),
      rule: { semimaru: +opt.semimaru !== 0, tenno: +opt.tenno !== 0 }, held: players.map(() => 0), pool: 0,
      turn: Math.floor(rng() * players.length), phase: 'play', last: null, drawn: 0,
    };
  },

  act(s, seat, a) {
    if (s.phase !== 'play') return { err: 'ゲームは終わっています' };
    if (seat !== s.turn || a.t !== 'draw') return { err: 'あなたの番ではありません' };
    const c = s.deck.pop();
    let k = kindOf(c);
    if (k === 'semimaru' && !s.rule.semimaru) k = 'bozu';
    if (k === 'tenno' && !s.rule.tenno) k = 'tono';
    let again = false, msg = '', snd = 'flip';
    const n = s.players.length;
    if (k === 'tono') { s.held[seat]++; msg = '殿：1枚もらいました'; }
    else if (k === 'bozu') { s.pool += s.held[seat] + 1; msg = s.held[seat] ? `坊主！持ち札${s.held[seat]}枚を場に出しました` : '坊主！'; s.held[seat] = 0; snd = 'pass'; }
    else if (k === 'hime') {
      if (s.pool) { msg = `姫！場の${s.pool}枚をもらいました`; s.held[seat] += s.pool + 1; s.pool = 0; snd = 'match'; }
      else { s.held[seat]++; again = true; msg = '姫！場が空なのでもう1枚'; }
    } else if (k === 'semimaru') {
      let t = 0;
      for (let i = 0; i < n; i++) if (i !== seat) { t += s.held[i]; s.held[i] = 0; }
      s.pool += t; s.held[seat]++; msg = `蝉丸！ほかの人の${t}枚が場に出ました`; snd = 'pass';
    } else if (k === 'tenno') {
      let t = 0;
      for (let i = 0; i < n; i++) if (i !== seat) { t += s.held[i]; s.held[i] = 0; }
      s.held[seat] += t + 1; msg = `天皇！みんなの${t}枚をもらいました`; snd = 'match';
    }
    s.drawn++;
    s.last = { seat, card: c, kind: k, msg };
    if (!s.deck.length) {
      s.phase = 'over';
      s.result = s.held.map(x => 1 + s.held.filter(y => y > x).length);
      return { ok: true, sound: 'win' };
    }
    if (!again) s.turn = (seat + 1) % n;
    return { ok: true, sound: snd };
  },

  auto(s) {
    if (s.phase !== 'play' || !s.players[s.turn].cpu) return null;
    return { delay: 900, seat: s.turn, action: { t: 'draw' } };
  },
  cpu: () => ({ t: 'draw' }),

  view(s) { const v = clone(s); v.deckCount = s.deck.length; delete v.deck; return v; },
  turnSeat: s => (s.phase === 'play' ? s.turn : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.held[i]}枚`,
};
