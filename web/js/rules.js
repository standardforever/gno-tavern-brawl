// The fight rules in JavaScript, mirroring gno/p/brawlrules exactly.
// Used by demo mode and to preview outcomes in the UI. The chain's rules are
// the real ones; scripts check that this file gives the same results.

export const MOVES = ['fumble', 'punch', 'kick', 'grab', 'block', 'special'];
export const CLASSES = ['plain', 'brawler', 'tank', 'trickster'];
export const CHARMS = ['none', 'lucky-mug', 'thick-gloves', 'frost-boots'];

export const C = {
  MaxPower: 100, BaseHP: 100,
  PunchDamage: 12, KickDamage: 20, GrabDamage: 16,
  ClashPunch: 8, ClashKick: 14,
  BlockPower: 30, HitPower: 15, HurtPower: 10, ClashPower: 10, IceSlip: 6,
  BrawlerKickBonus: 4, TankHPBonus: 20, TankDamageCut: 2, TankBlockBonus: 10,
  TricksterHPCut: 8, TricksterPowerAdd: 6, LuckyMugHP: 10, ThickGlovesPower: 15,
};

export const SPECIALS = {
  plain: { name: 'Special', damage: 32, blocked: 14, clash: 25, heal: 0, steal: 0 },
  brawler: { name: 'Keg Slam', damage: 40, blocked: 18, clash: 30, heal: 0, steal: 0 },
  tank: { name: 'Iron Belly', damage: 20, blocked: 10, clash: 15, heal: 20, steal: 0 },
  trickster: { name: 'Pickpocket', damage: 26, blocked: 12, clash: 20, heal: 0, steal: 30 },
};

export const specialOf = (cls) => SPECIALS[cls] ?? SPECIALS.plain;

export function maxHP(f) {
  let hp = C.BaseHP;
  if (f.class === 'tank') hp += C.TankHPBonus;
  if (f.class === 'trickster') hp -= C.TricksterHPCut;
  if (f.charm === 'lucky-mug') hp += C.LuckyMugHP;
  return hp;
}

export function beats(a, b) {
  switch (a) {
    case 'punch': return b === 'grab';
    case 'kick': return b === 'punch';
    case 'grab': return b === 'block' || b === 'kick';
    case 'block': return b === 'punch' || b === 'kick';
  }
  return false;
}

const isAttack = (m) => m === 'punch' || m === 'kick' || m === 'grab' || m === 'special';

function hit(f, m) {
  let d = 0;
  if (m === 'punch') d = C.PunchDamage;
  if (m === 'kick') d = C.KickDamage + (f.class === 'brawler' ? C.BrawlerKickBonus : 0);
  if (m === 'grab') d = C.GrabDamage;
  if (f.class === 'tank') d -= C.TankDamageCut;
  return Math.max(0, d);
}

function clash(f, m) {
  let d = 0;
  if (m === 'punch') d = C.ClashPunch;
  if (m === 'kick') d = C.ClashKick + (f.class === 'brawler' ? C.BrawlerKickBonus : 0);
  if (f.class === 'tank' && d > 0) d -= C.TankDamageCut;
  return d;
}

function blockPower(f) {
  let p = C.BlockPower;
  if (f.class === 'tank') p += C.TankBlockBonus;
  if (f.charm === 'thick-gloves') p += C.ThickGlovesPower;
  return p;
}

function finishPower(o, f, r) {
  const mult = Math.max(1, r.powerMult ?? 1);
  for (let i = 0; i < 2; i++) {
    if (o.power[i] > 0 && f[i].class === 'trickster') o.power[i] += C.TricksterPowerAdd;
    o.power[i] *= mult;
  }
}

// resolve: side 0 (fighter fa, move a) against side 1 (fighter fb, move b).
// Fighters are { class, charm }; rules are { powerMult, ice }.
export function resolve(a, b, fa, fb, r = { powerMult: 1 }) {
  const o = { damage: [0, 0], power: [0, 0], heal: [0, 0], steal: [0, 0], winner: -1, text: '' };
  const f = [fa, fb];
  if (a === b) {
    if (a === 'punch' || a === 'kick') {
      o.damage = [clash(fb, b), clash(fa, a)];
      o.power = [C.ClashPower, C.ClashPower];
      o.text = a === 'punch' ? 'fists collide' : 'double kick';
    } else if (a === 'special') {
      const sa = specialOf(fa.class), sb = specialOf(fb.class);
      o.damage = [sb.clash, sa.clash];
      o.heal = [sa.heal, sb.heal];
      o.steal = [sa.steal, sb.steal];
      o.text = `${sa.name} meets ${sb.name}`;
    } else if (a === 'block') {
      o.power = [C.ClashPower, C.ClashPower];
      o.text = 'both block';
    } else if (a === 'grab') {
      o.text = 'both grab and tumble';
    } else {
      o.text = 'both fumble';
    }
    finishPower(o, f, r);
    return o;
  }
  let w = -1;
  if (a === 'fumble') w = 1;
  else if (b === 'fumble') w = 0;
  else if (a === 'special') w = 0;
  else if (b === 'special') w = 1;
  else if (beats(a, b)) w = 0;
  else if (beats(b, a)) w = 1;
  const l = 1 - w, moves = [a, b], wm = moves[w], lm = moves[l];
  o.winner = w;
  if (wm === 'special') {
    const s = specialOf(f[w].class);
    o.damage[l] = lm === 'block' ? s.blocked : s.damage;
    o.text = lm === 'block' ? `${s.name} smashes through the block` : `${s.name} lands`;
    o.heal[w] = s.heal;
    o.steal[w] = s.steal;
    o.power[l] = C.HurtPower;
  } else if (lm === 'fumble') {
    if (isAttack(wm)) {
      o.damage[l] = hit(f[w], wm);
      o.power[w] = C.HitPower;
      o.power[l] = C.HurtPower;
      o.text = `${wm} lands on a fumble`;
    } else {
      o.power[w] = C.ClashPower;
      o.text = 'block against a fumble';
    }
  } else if (wm === 'block') {
    o.power[w] = blockPower(f[w]);
    if (r.ice && f[l].charm !== 'frost-boots') {
      o.damage[l] = C.IceSlip;
      o.text = `block stops the ${lm}, attacker slips on the ice`;
    } else {
      o.text = `block stops the ${lm}`;
    }
  } else {
    o.damage[l] = hit(f[w], wm);
    o.power[w] = C.HitPower;
    o.power[l] = C.HurtPower;
    o.text = `${wm} beats ${lm}`;
  }
  finishPower(o, f, r);
  return o;
}

// applyRound updates a fight's HP and power the way the realm does.
// state: { hp:[2], maxHp:[2], pow:[2] }, moves:[2]
export function applyRound(state, moves, o) {
  const hp = [...state.hp], pow = [...state.pow];
  for (let i = 0; i < 2; i++) if (moves[i] === 'special') pow[i] = 0;
  for (let i = 0; i < 2; i++) {
    hp[i] = Math.max(0, hp[i] - o.damage[i]);
    if (hp[i] > 0) hp[i] = Math.min(state.maxHp[i], hp[i] + o.heal[i]);
    if (o.steal[i] > 0) {
      const taken = Math.min(o.steal[i], pow[1 - i]);
      pow[1 - i] -= taken;
      pow[i] += taken;
    }
  }
  for (let i = 0; i < 2; i++) pow[i] = Math.min(C.MaxPower, pow[i] + o.power[i]);
  return { hp, pow };
}
