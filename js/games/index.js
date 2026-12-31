import memory from './memory.js';
import oldmaid from './oldmaid.js';
import sevens from './sevens.js';
import lastcall from './lastcall.js';
import daifugo from './daifugo.js';
import doubt from './doubt.js';
import speed from './speed.js';
import blackjack from './blackjack.js';
import highlow from './highlow.js';
import naruki from './naruki.js';
import koikoi from './koikoi.js';
import bakappana from './bakappana.js';
import chess from './chess.js';
import go from './go.js';
import shogi from './shogi.js';
import othello from './othello.js';
import gomoku from './gomoku.js';
import backgammon from './backgammon.js';
import poker from './poker.js';
import sevenbridge from './sevenbridge.js';
import pageone from './pageone.js';
import solitaire from './solitaire.js';
import oichokabu from './oichokabu.js';
import bozu from './bozu.js';
import gunjin from './gunjin.js';

// ゲームを増やすときは、ここに足すだけで一覧・部屋・ランキングに出ます
export const GAME_LIST = [memory, lastcall, daifugo, oldmaid, sevens, doubt, speed, blackjack, highlow, poker, sevenbridge, pageone, solitaire, koikoi, bakappana, oichokabu, shogi, chess, go, othello, gomoku, backgammon, gunjin, bozu, naruki];
export const GAMES = Object.fromEntries(GAME_LIST.map(g => [g.id, g]));

export function defaultOptions(g) {
  return Object.fromEntries(g.options.map(o => [o.key, o.default]));
}

// 状態を持ち、操作を適用し、CPUや自動処理を時間差で進める
export class Driver {
  constructor(game, state, onChange) {
    this.game = game;
    this.state = state;
    this.onChange = onChange;
    this.timer = null;
    this.stopped = false;
  }
  start() { this.onChange?.(this.state, null); this.schedule(); }
  apply(seat, action) {
    if (this.stopped) return { err: 'stopped' };
    const r = this.game.act(this.state, seat, action);
    if (r?.ok) {
      this.onChange?.(this.state, r);
      this.schedule();
    }
    return r;
  }
  schedule() {
    if (this.stopped || this.game.isOver(this.state)) { clearTimeout(this.timer); this.pendingKey = null; return; }
    const a = this.game.auto(this.state);
    const key = a ? JSON.stringify([a.seat, a.action]) : null;
    // 同じ自動処理がすでに待っているなら、タイマーを延ばさない（ほかの人の操作でCPUが止まらないように）
    if (key && key === this.pendingKey) return;
    clearTimeout(this.timer);
    this.pendingKey = key;
    if (a) {
      this.timer = setTimeout(() => {
        this.pendingKey = null;
        const r = this.apply(a.seat, a.action);
        if (!r?.ok && !this.stopped) setTimeout(() => this.schedule(), 300); // 失敗しても止まらないように
      }, a.delay);
    }
  }
  stop() { this.stopped = true; clearTimeout(this.timer); }
}
