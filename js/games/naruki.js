// ひとことで、なりきり！（演技当てゲーム・オリジナル）
// 全員に同じセリフと8つのシチュエーションが配られ、ひとりずつ自分に割り当てられた
// シチュエーションでセリフを言う。ほかの人はどれを演じたかを当てる。
import { shuffle, clone } from './cards.js';
import PROMPTS from './naruki-prompts.js';

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export default {
  id: 'naruki',
  name: 'ひとことで、なりきり！',
  tint: '#EFD3D3',
  desc: '同じひとことを、こっそり決められたシチュエーションで演じます。声と表情だけで、どの場面か当ててもらいましょう。',
  minPlayers: 3,
  maxPlayers: 8,
  cpu: false,
  hidden: true,
  note: 'オンラインで遊ぶときは、通話（LINE・Discordなど）をつなぎながら遊んでください。',
  options: [
    { key: 'rounds', label: 'お題の数', type: 'select', default: 2,
      choices: [[1, '1題'], [2, '2題'], [3, '3題'], [4, '4題']] },
  ],

  setup(players, opt, rng = Math.random) {
    const rounds = +opt.rounds || 2;
    const s = {
      game: 'naruki',
      players: clone(players),
      rounds,
      round: 0,
      prompts: shuffle([...Array(PROMPTS.length).keys()], rng).slice(0, rounds),
      scores: players.map(() => 0),
      phase: 'act',
      log: [],
    };
    this._newRound(s, rng);
    return s;
  },

  _newRound(s, rng) {
    const n = s.players.length;
    let pool = [];
    while (pool.length < n) pool.push(...shuffle([...Array(8).keys()], rng));
    s.letters = pool.slice(0, n);
    s.order = shuffle([...Array(n).keys()], rng);
    s.k = 0;
    s.guesses = {};
    s.phase = 'act';
    s.prompt = PROMPTS[s.prompts[s.round]];
  },

  actor: s => s.order[s.k],

  act(s, seat, a, rng = Math.random) {
    const actor = this.actor(s);
    if (a.t === 'guess') {
      if (s.phase !== 'act') return { err: '今は答えられません' };
      if (seat === actor) return { err: '演じる人は答えられません' };
      const g = a.g | 0;
      if (g < 0 || g > 7) return { err: 'bad' };
      s.guesses[seat] = g;
      const need = s.players.length - 1;
      if (Object.keys(s.guesses).length >= need) this._reveal(s);
      return { ok: true, sound: 'flip' };
    }
    if (a.t === 'reveal') {
      if (s.phase !== 'act' || seat !== actor) return { err: '答え合わせは演じた人ができます' };
      this._reveal(s);
      return { ok: true };
    }
    if (a.t === 'next') {
      if (s.phase !== 'reveal') return { err: 'まだです' };
      s.k++;
      s.guesses = {};
      if (s.k >= s.order.length) {
        s.round++;
        if (s.round >= s.rounds) {
          s.phase = 'over';
          const sc = s.scores;
          s.result = sc.map(x => 1 + sc.filter(y => y > x).length);
          return { ok: true };
        }
        this._newRound(s, rng);
        return { ok: true };
      }
      s.phase = 'act';
      return { ok: true };
    }
    return { err: 'unknown action' };
  },

  _reveal(s) {
    const actor = this.actor(s);
    const ans = s.letters[actor];
    let right = 0;
    for (const [seat, g] of Object.entries(s.guesses)) {
      if (g === ans) { s.scores[+seat]++; right++; }
    }
    s.scores[actor] += right;
    s.log.push({ round: s.round, actor, ans, right });
    s.phase = 'reveal';
  },

  auto: () => null,

  view(s, seat) {
    const v = clone(s);
    const actor = this.actor(s);
    const shown = new Set(s.log.filter(l => l.round === s.round).map(l => l.actor));
    v.letters = s.letters.map((l, i) => (i === seat || shown.has(i) || s.phase === 'over' ? l : null));
    if (s.phase === 'act') {
      v.guesses = Object.fromEntries(Object.keys(s.guesses).map(k => [k, +k === seat ? s.guesses[k] : -1]));
    }
    v.actor = actor;
    return v;
  },

  turnSeat: s => (s.phase === 'act' ? s.order[s.k] : -1),
  isOver: s => s.phase === 'over',
  result: s => s.result,
  scoreText: (s, i) => `${s.scores[i]}点`,
};
