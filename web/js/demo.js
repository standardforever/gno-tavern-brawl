// Demo mode: an in-browser copy of the Tavern Brawl realm, so anyone can play
// without a wallet. It follows the realm's rules (rules.js matches the chain's
// rules exactly) and answers with the same JSON shapes. A simulated house plays
// the bosses with the house bot's personalities, and tavern regulars accept
// and fight duels. Nothing here touches a blockchain.
import { resolve, applyRound, maxHP } from './rules.js';
import { chooseMove } from './bosses.js';
import { commitHash } from './seal.js';

const ME = 'g1demoplayer000000000000000000000000000';
const HOUSE = 'g1demohouse0000000000000000000000000000';
const REGULARS = [
  { addr: 'g1demobarley00000000000000000000000000', name: 'Barley', class: 'brawler' },
  { addr: 'g1demofennel00000000000000000000000000', name: 'Fennel', class: 'tank' },
  { addr: 'g1demowick0000000000000000000000000000', name: 'Wick', class: 'trickster' },
];
const STAGE_RULES = {
  rusty: { bossHp: 90, xp: 100, rules: { powerMult: 1 }, charm: 'lucky-mug' },
  mush: { bossHp: 100, xp: 150, rules: { powerMult: 2 }, charm: 'thick-gloves', requires: 'rusty' },
  frost: { bossHp: 110, xp: 200, rules: { powerMult: 1, ice: true }, charm: 'frost-boots', requires: 'mush' },
};
const FEE_BPS = 200;
const START_CLOCK = 90;
const CLOCK_INC = 10;
const nowSec = () => Math.floor(Date.now() / 1000);
const WINDOW = 300;
const MOVES = ['punch', 'kick', 'grab', 'block'];
const SAVE_KEY = 'tb:demo:v2';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, '0')).join('');

export class DemoRealm {
  constructor() {
    this.s = this.load() ?? {
      nextId: 0,
      fights: {},
      profiles: {},
      balances: { [ME]: 100_000_000 },
      startedAt: Date.now(),
    };
    for (const r of REGULARS) this.profile(r.addr, { name: r.name, class: r.class });
    this.profile(ME);
    this.timers = new Set();
    this.seedDuels();
    this.resume();
  }

  /* ---------- persistence ---------- */
  load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
  }
  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch { /* ignore */ }
  }
  reset() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  /* ---------- reads (same shapes as the realm) ---------- */
  height() { return Math.floor((Date.now() - this.s.startedAt) / 1000) + 1000; }
  balance(addr) { return this.s.balances[addr] ?? 0; }
  getFight(id) { const f = this.s.fights[id]; return f ? this.json(f) : null; }
  getProfile(addr) { const p = this.s.profiles[addr]; return p ? { ...p, charms: [...p.charms], cleared: [...p.cleared] } : null; }
  getPlayerFights(addr) {
    return Object.values(this.s.fights)
      .filter((f) => (f.a === addr || f.b === addr) && f.phase !== 'done' && f.phase !== 'cancelled')
      .sort((x, y) => y.id - x.id).map((f) => this.json(f));
  }
  getOpenDuels() {
    return Object.values(this.s.fights).filter((f) => !f.boss && f.phase === 'open')
      .sort((x, y) => y.id - x.id).map((f) => this.json(f));
  }
  nameOf(addr) { return addr === HOUSE ? 'The House' : this.s.profiles[addr]?.name || 'You'; }

  json(f) {
    return {
      id: f.id, boss: f.boss, stage: f.stage, a: f.a, b: f.b,
      hpA: f.hp[0], hpB: f.hp[1], maxA: f.maxHp[0], maxB: f.maxHp[1], powA: f.pow[0], powB: f.pow[1],
      stake: f.stake, classA: f.fighters[0].class, classB: f.fighters[1].class,
      charmA: f.fighters[0].charm, charmB: f.fighters[1].charm,
      phase: f.phase, round: f.round, actedA: f.acted[0], actedB: f.acted[1],
      deadline: f.deadline, winner: f.winner, reason: f.reason,
      clockA: this.clockLeft(f, 0), clockB: this.clockLeft(f, 1), runningA: f.running[0], runningB: f.running[1], outA: this.outOfTime(f, 0), outB: this.outOfTime(f, 1), now: nowSec(),
      playerMove: f.boss && f.phase === 'house-reveal' ? f.moves[0] : '',
      history: f.history.map((h) => ({ ...h })),
    };
  }

  /* ---------- calls (same names and rules as the realm) ---------- */
  async call(caller, func, args = [], send = 0) {
    await wait(350); // feel like a transaction
    const fn = this[`tx${func}`];
    if (!fn) throw new Error(`${func} is not available in demo mode`);
    const out = fn.call(this, caller, args.map(String), send);
    this.save();
    return out;
  }

  profile(addr, extra = {}) {
    if (!this.s.profiles[addr]) {
      this.s.profiles[addr] = { address: addr, name: '', xp: 0, bossWins: 0, bossLosses: 0, duelWins: 0, duelLosses: 0, earned: 0, cleared: [], goldenHat: false, class: 'brawler', equipped: 'none', charms: [], ...extra };
    }
    return this.s.profiles[addr];
  }
  fighterOf(addr) { const p = this.profile(addr); return { class: p.class, charm: p.equipped }; }
  pay(from, to, amt) {
    if (amt <= 0) return;
    if ((this.s.balances[from] ?? 0) < amt) throw new Error('insufficient funds');
    this.s.balances[from] -= amt;
    this.s.balances[to] = (this.s.balances[to] ?? 0) + amt;
  }

  txSetName(c, [name]) {
    if (!/^[A-Za-z0-9 _-]{1,20}$/.test(name)) throw new Error('name must be 1-20 letters, digits, spaces, - or _');
    this.profile(c).name = name;
  }
  txSetClass(c, [cls]) {
    if (!['brawler', 'tank', 'trickster'].includes(cls)) throw new Error('unknown class: use brawler, tank or trickster');
    this.profile(c).class = cls;
  }
  txEquipCharm(c, [charm]) {
    const p = this.profile(c);
    if (charm !== 'none' && !p.charms.includes(charm)) throw new Error("you don't have that charm yet");
    p.equipped = charm;
  }

  newFight(f) {
    const id = ++this.s.nextId;
    this.s.fights[id] = {
      id, boss: false, stage: 'duel', a: '', b: '', hp: [0, 0], maxHp: [0, 0], pow: [0, 0], stake: 0,
      fighters: [{ class: 'plain', charm: 'none' }, { class: 'plain', charm: 'none' }], rules: { powerMult: 1 },
      phase: 'open', round: 0, commits: ['', ''], moves: ['fumble', 'fumble'], acted: [false, false],
      deadline: 0, winner: -1, reason: '', history: [], clock: [START_CLOCK, 0], turnStart: [0, 0], running: [false, false], ...f,
    };
    return this.s.fights[id];
  }

  /* chess clock, as in the realm */
  startClock(f, s) { f.running[s] = true; f.turnStart[s] = nowSec(); }
  stopClock(f, s) {
    if (!f.running[s]) return;
    const used = nowSec() - f.turnStart[s];
    if (used > f.clock[s]) throw new Error('your clock ran out');
    f.clock[s] -= used;
    f.running[s] = false;
  }
  clockLeft(f, s) { return f.running[s] ? Math.max(0, f.clock[s] - (nowSec() - f.turnStart[s])) : f.clock[s]; }
  outOfTime(f, s) { return f.running[s] && nowSec() - f.turnStart[s] > f.clock[s]; }
  txClaimTimeout(c, [id]) {
    const f = this.s.fights[id];
    if (!f || ['open', 'done', 'cancelled'].includes(f.phase)) throw new Error('fight is not running');
    const o0 = this.outOfTime(f, 0), o1 = this.outOfTime(f, 1);
    if (!o0 && !o1) throw new Error('nobody is out of time yet');
    f.winner = o0 && o1 ? 2 : o0 ? 1 : 0;
    f.reason = 'out of time';
    f.phase = 'done';
    f.running = [false, false];
    this.settle(f);
  }

  /* boss fights */
  txStartBoss(c, [stage]) {
    const st = STAGE_RULES[stage];
    if (!st) throw new Error('unknown stage');
    const p = this.profile(c);
    if (st.requires && !p.cleared.includes(st.requires)) throw new Error(`clear ${st.requires} first`);
    const fa = this.fighterOf(c);
    const f = this.newFight({
      boss: true, stage, a: c, b: HOUSE, fighters: [fa, { class: 'plain', charm: 'none' }],
      hp: [maxHP(fa), st.bossHp], maxHp: [maxHP(fa), st.bossHp], rules: st.rules,
      phase: 'house', round: 1, deadline: this.height() + WINDOW,
    });
    this.houseSeal(f.id);
    return f.id;
  }
  txPlay(c, [id, move]) {
    const f = this.s.fights[id];
    if (!f?.boss || f.phase !== 'player') throw new Error('not your turn');
    if (c !== f.a) throw new Error('not your fight');
    if (!MOVES.includes(move) && move !== 'special') throw new Error('unknown move');
    if (move === 'special' && f.pow[0] < 100) throw new Error('your power bar is not full');
    this.stopClock(f, 0);
    f.moves[0] = move;
    f.phase = 'house-reveal';
    this.houseReveal(f.id);
  }

  later(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); this.save(); }, ms);
    this.timers.add(t);
  }

  houseSeal(id) {
    this.later(900 + Math.random() * 600, () => {
      const f = this.s.fights[id];
      if (!f || f.phase !== 'house') return;
      const move = chooseMove({
        stage: f.stage, round: f.round, hp: f.hp[1], maxHp: f.maxHp[1], power: f.pow[1],
        playerHistory: f.history.map((h) => h.a), canSpecial: true,
      });
      f.secret = move; // the house's sealed move, never shown before the reveal
      f.commits[1] = hex(32);
      f.phase = 'player';
      f.deadline = this.height() + WINDOW;
      this.startClock(f, 0);
    });
  }
  houseReveal(id) {
    this.later(1000 + Math.random() * 600, () => {
      const f = this.s.fights[id];
      if (!f || f.phase !== 'house-reveal') return;
      f.moves[1] = f.secret === 'special' && f.pow[1] < 100 ? 'fumble' : f.secret;
      this.finishRound(f);
      if (f.phase === 'house') this.houseSeal(id);
    });
  }

  /* duels */
  seedDuels() {
    if (this.getOpenDuels().length > 0) return;
    for (const [i, stake] of [[0, 1_000_000], [2, 5_000_000]]) {
      const r = REGULARS[i];
      this.s.balances[r.addr] = 1_000_000_000;
      this.pay(r.addr, 'realm', stake);
      const fa = this.fighterOf(r.addr);
      this.newFight({ a: r.addr, stake, fighters: [fa, { class: 'plain', charm: 'none' }], hp: [maxHP(fa), 0], maxHp: [maxHP(fa), 0] });
    }
    this.save();
  }
  txCreateDuel(c, [stakeStr], send) {
    const stake = Number(stakeStr);
    if (send !== stake) throw new Error('send exactly the stake in ugnot');
    this.pay(c, 'realm', stake);
    const fa = this.fighterOf(c);
    const f = this.newFight({ a: c, stake, fighters: [fa, { class: 'plain', charm: 'none' }], hp: [maxHP(fa), 0], maxHp: [maxHP(fa), 0] });
    // A tavern regular takes the challenge after a moment.
    this.later(2500, () => {
      const g = this.s.fights[f.id];
      if (!g || g.phase !== 'open') return;
      const r = pick(REGULARS);
      this.s.balances[r.addr] = (this.s.balances[r.addr] ?? 0) + stake + 1_000_000_000;
      this.pay(r.addr, 'realm', stake);
      this.join(g, r.addr);
    });
    return f.id;
  }
  txCancelDuel(c, [id]) {
    const f = this.s.fights[id];
    if (f?.phase !== 'open') throw new Error('duel is not open');
    if (f.a !== c) throw new Error('only the creator can cancel');
    f.phase = 'cancelled';
    f.reason = 'cancelled';
    this.pay('realm', c, f.stake);
  }
  txJoinDuel(c, [id], send) {
    const f = this.s.fights[id];
    if (f?.phase !== 'open') throw new Error('duel is not open');
    if (f.a === c) throw new Error("you can't fight yourself");
    if (send !== f.stake) throw new Error("send exactly the duel's stake in ugnot");
    this.pay(c, 'realm', f.stake);
    this.join(f, c);
  }
  join(f, who) {
    f.b = who;
    const fb = this.fighterOf(who);
    f.fighters[1] = fb;
    f.hp[1] = maxHP(fb);
    f.maxHp[1] = f.hp[1];
    f.round = 1;
    f.phase = 'commit';
    f.deadline = this.height() + WINDOW;
    f.clock = [START_CLOCK, START_CLOCK];
    this.startClock(f, 0);
    this.startClock(f, 1);
    this.opponentAct(f.id);
  }
  // The regular on the other side seals, then opens, a little after each phase starts.
  opponentAct(id) {
    const f = this.s.fights[id];
    if (!f) return;
    const side = f.a === ME ? 1 : f.b === ME ? 0 : -1;
    if (side < 0) return;
    this.later(1200 + Math.random() * 1500, () => {
      const g = this.s.fights[id];
      if (!g || g.acted[side]) return;
      if (g.phase === 'commit') {
        const move = g.pow[side] >= 100 && Math.random() < 0.6 ? 'special' : pick(MOVES);
        g.oppSecret = move;
        this.stopClock(g, side);
        g.commits[side] = hex(32);
        g.acted[side] = true;
        this.afterAct(g);
      } else if (g.phase === 'reveal') {
        this.stopClock(g, side);
        g.moves[side] = g.oppSecret === 'special' && g.pow[side] < 100 ? 'fumble' : g.oppSecret;
        g.acted[side] = true;
        this.afterAct(g);
      }
    });
  }
  async txCommit(c, [id, hash]) {
    const f = this.s.fights[id];
    if (!f || f.boss || f.phase !== 'commit') throw new Error('not the time to seal a move');
    const s = f.a === c ? 0 : f.b === c ? 1 : -1;
    if (s < 0) throw new Error('you are not in this fight');
    if (f.acted[s]) throw new Error('you already sealed this round');
    if (hash.length !== 64) throw new Error('hash must be 64 hex characters');
    this.stopClock(f, s);
    f.commits[s] = hash;
    f.acted[s] = true;
    this.afterAct(f);
  }
  txReveal(c, [id, move, salt]) {
    const f = this.s.fights[id];
    if (!f || f.boss || f.phase !== 'reveal') throw new Error('not the time to open a seal');
    const s = f.a === c ? 0 : f.b === c ? 1 : -1;
    if (s < 0) throw new Error('you are not in this fight');
    if (f.acted[s]) throw new Error('you already opened your seal');
    return commitHash(f.id, f.round, c, move, salt).then((h) => {
      if (h !== f.commits[s]) throw new Error('reveal does not match your seal');
      this.stopClock(f, s);
      f.moves[s] = move === 'special' && f.pow[s] < 100 ? 'fumble' : move;
      f.acted[s] = true;
      this.afterAct(f);
      this.save();
    });
  }
  afterAct(f) {
    if (!(f.acted[0] && f.acted[1])) return;
    if (f.phase === 'commit') {
      f.phase = 'reveal';
      f.acted = [false, false];
      f.deadline = this.height() + WINDOW;
      this.startClock(f, 0);
      this.startClock(f, 1);
      this.opponentAct(f.id);
    } else if (f.phase === 'reveal') {
      this.finishRound(f);
      if (f.phase === 'commit') this.opponentAct(f.id);
    }
  }

  /* ---------- the round, as the realm's applyRound ---------- */
  finishRound(f) {
    const o = resolve(f.moves[0], f.moves[1], f.fighters[0], f.fighters[1], f.rules);
    const next = applyRound({ hp: f.hp, maxHp: f.maxHp, pow: f.pow }, f.moves, o);
    f.hp = next.hp;
    f.pow = next.pow;
    f.history.push({ n: f.round, a: f.moves[0], b: f.moves[1], text: o.text, hpA: f.hp[0], hpB: f.hp[1] });
    const ko0 = f.hp[0] === 0, ko1 = f.hp[1] === 0;
    if (ko0 && ko1) { f.winner = 2; f.reason = 'double knockout'; }
    else if (ko1) { f.winner = 0; f.reason = 'knockout'; }
    else if (ko0) { f.winner = 1; f.reason = 'knockout'; }
    else if (f.round >= 40) {
      const a = f.hp[0] * f.maxHp[1], b = f.hp[1] * f.maxHp[0];
      f.winner = a > b ? 0 : b > a ? 1 : 2;
      f.reason = 'last round';
    }
    if (f.winner !== -1) { f.phase = 'done'; this.settle(f); return; }
    f.round++;
    f.commits = ['', ''];
    f.moves = ['fumble', 'fumble'];
    f.acted = [false, false];
    f.deadline = this.height() + WINDOW;
    f.clock[0] += CLOCK_INC;
    if (!f.boss) { f.clock[1] += CLOCK_INC; this.startClock(f, 0); this.startClock(f, 1); }
    f.phase = f.boss ? 'house' : 'commit';
  }

  settle(f) {
    if (f.boss) {
      const p = this.profile(f.a);
      const st = STAGE_RULES[f.stage];
      if (f.winner === 0) {
        p.bossWins++;
        if (p.cleared.includes(f.stage)) p.xp += Math.floor(st.xp / 4);
        else {
          p.xp += st.xp;
          p.cleared.push(f.stage);
          if (!p.charms.includes(st.charm)) p.charms.push(st.charm);
        }
        if (f.stage === 'frost') p.goldenHat = true;
      } else if (f.winner === 1) p.bossLosses++;
      return;
    }
    const pot = f.stake * 2;
    if (f.winner === 2) { this.pay('realm', f.a, f.stake); this.pay('realm', f.b, f.stake); return; }
    const fee = Math.floor((pot * FEE_BPS) / 10000);
    const w = f.winner === 0 ? f.a : f.b, l = f.winner === 0 ? f.b : f.a;
    this.pay('realm', w, pot - fee);
    const pw = this.profile(w), pl = this.profile(l);
    pw.duelWins++; pw.xp += 25; pw.earned += pot - fee - f.stake;
    pl.duelLosses++; pl.earned -= f.stake;
  }

  // After a reload, restart anything the house or a regular was about to do.
  resume() {
    for (const f of Object.values(this.s.fights)) {
      if (f.phase === 'house') this.houseSeal(f.id);
      if (f.phase === 'house-reveal') this.houseReveal(f.id);
      if (f.phase === 'commit' || f.phase === 'reveal') this.opponentAct(f.id);
      if (f.phase === 'open' && f.a === ME) this.txCancelDuel(ME, [f.id]);
    }
  }
}

export const DEMO_PLAYER = ME;
