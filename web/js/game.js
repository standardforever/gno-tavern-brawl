// Game actions: what a player does, on top of chain reads and wallet calls.
import * as chain from './chain.js';
import * as wallet from './wallet.js';
import { newSalt, commitHash, remember, recall } from './seal.js';

export class Game {
  constructor(net) {
    this.net = net;
    this.me = null;
  }

  async connect() {
    this.me = await wallet.connect(this.net);
    return this.me;
  }

  profile() { return chain.getProfile(this.net, this.me); }
  fight(id) { return chain.getFight(this.net, id); }
  myFights() { return chain.getPlayerFights(this.net, this.me); }
  openDuels() { return chain.getOpenDuels(this.net); }

  setName(name) { return wallet.call(this.net, this.me, 'SetName', [name]); }
  setClass(cls) { return wallet.call(this.net, this.me, 'SetClass', [cls]); }
  equipCharm(charm) { return wallet.call(this.net, this.me, 'EquipCharm', [charm]); }

  // Boss fights: the house seals first, then you send your move openly.
  async startBoss(stage) {
    await wallet.call(this.net, this.me, 'StartBoss', [stage]);
    const mine = await this.myFights();
    const f = mine.find((x) => x.boss && x.stage === stage);
    if (!f) throw new Error('The fight started but could not be found yet. Reload in a moment.');
    return f.id;
  }
  play(id, move) { return wallet.call(this.net, this.me, 'Play', [id, move]); }

  // Duels: both players seal, then both open.
  async createDuel(stakeUgnot) {
    await wallet.call(this.net, this.me, 'CreateDuel', [stakeUgnot], stakeUgnot);
    const mine = await this.myFights();
    return mine.find((x) => !x.boss && x.phase === 'open')?.id;
  }
  joinDuel(id, stakeUgnot) { return wallet.call(this.net, this.me, 'JoinDuel', [id], stakeUgnot); }
  cancelDuel(id) { return wallet.call(this.net, this.me, 'CancelDuel', [id]); }

  async seal(id, round, move) {
    const salt = newSalt();
    remember(this.net.chainId, id, round, this.me, { move, salt }); // saved before sending
    const hash = await commitHash(id, round, this.me, move, salt);
    await wallet.call(this.net, this.me, 'Commit', [id, hash]);
  }

  async reveal(id, round) {
    const s = recall(this.net.chainId, id, round, this.me);
    if (!s) throw new Error('This device has no record of your sealed move for this round.');
    await wallet.call(this.net, this.me, 'Reveal', [id, s.move, s.salt]);
  }

  sealedMove(id, round) { return recall(this.net.chainId, id, round, this.me)?.move ?? null; }

  claimTimeout(id) { return wallet.call(this.net, this.me, 'ClaimTimeout', [id]); }

  // Which side am I in this fight: 0, 1, or -1 for a spectator.
  sideOf(f) { return f.a === this.me ? 0 : f.b === this.me ? 1 : -1; }
}
