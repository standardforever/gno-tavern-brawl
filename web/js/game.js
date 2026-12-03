// Game actions: what a player does, on top of a backend (real chain or demo).
import { newSalt, commitHash, remember, recall } from './seal.js';

export class Game {
  constructor(backend) {
    this.b = backend;
    this.net = backend.net;
    this.me = null;
  }

  async connect() {
    this.me = await this.b.connect();
    return this.me;
  }

  call(func, args = [], send = 0) { return this.b.call(this.me, func, args, send); }

  profile(addr = this.me) { return this.b.getProfile(addr); }
  fight(id) { return this.b.getFight(id); }
  myFights() { return this.b.getPlayerFights(this.me); }
  openDuels() { return this.b.getOpenDuels(); }
  height() { return this.b.height(); }
  balance() { return this.b.balance(this.me); }

  setName(name) { return this.call('SetName', [name]); }
  setClass(cls) { return this.call('SetClass', [cls]); }
  equipCharm(charm) { return this.call('EquipCharm', [charm]); }

  // Boss fights: the house seals first, then you send your move openly.
  async startBoss(stage) {
    await this.call('StartBoss', [stage]);
    const mine = await this.myFights();
    const f = mine.find((x) => x.boss && x.stage === stage);
    if (!f) throw new Error('The fight started but could not be found yet. Reload in a moment.');
    return f.id;
  }
  play(id, move) { return this.call('Play', [id, move]); }

  // Duels: both players seal, then both open.
  async createDuel(stakeUgnot) {
    await this.call('CreateDuel', [stakeUgnot], stakeUgnot);
    const mine = await this.myFights();
    return mine.find((x) => !x.boss && x.phase === 'open' && x.a === this.me)?.id;
  }
  joinDuel(id, stakeUgnot) { return this.call('JoinDuel', [id], stakeUgnot); }
  cancelDuel(id) { return this.call('CancelDuel', [id]); }

  async seal(id, round, move) {
    const salt = newSalt();
    remember(this.net.chainId, id, round, this.me, { move, salt }); // saved before sending
    const hash = await commitHash(id, round, this.me, move, salt);
    await this.call('Commit', [id, hash]);
  }

  async reveal(id, round) {
    const s = recall(this.net.chainId, id, round, this.me);
    if (!s) throw new Error('This device has no record of your sealed move for this round.');
    await this.call('Reveal', [id, s.move, s.salt]);
  }

  sealedMove(id, round) { return recall(this.net.chainId, id, round, this.me)?.move ?? null; }

  claimTimeout(id) { return this.call('ClaimTimeout', [id]); }

  // Which side am I in this fight: 0, 1, or -1 for a spectator.
  sideOf(f) { return f.a === this.me ? 0 : f.b === this.me ? 1 : -1; }
}
