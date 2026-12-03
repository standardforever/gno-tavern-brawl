#!/usr/bin/env node
// The Tavern Brawl house bot: plays the bosses.
//
// Every few seconds it asks the realm which boss fights are waiting for the
// house (PendingHouseJSON), then for each one:
//   phase "house":        pick the boss's move, save the salt, seal it (HouseCommit)
//   phase "house-reveal": open the seal (HouseReveal), sealing the next round too
//
// Salts are written to disk BEFORE a seal is sent. Without its salt the house
// can't open its seal, and the fight would time out.
//
// Usage: node bot.mjs            run forever
//        node bot.mjs --once     handle what's waiting now, then exit
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { qevalString, call, commitHash, newSalt } from './chain.mjs';
import { chooseMove, bossName } from './personalities.mjs';

const env = process.env;
const cfg = {
  realm: env.REALM ?? 'gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v2',
  remote: env.GNO_REMOTE ?? '127.0.0.1:26657',
  chainId: env.GNO_CHAIN_ID ?? 'dev',
  key: env.HOUSE_KEY ?? 'house',
  address: env.HOUSE_ADDRESS, // the house key's g1 address (must match the realm's house)
  password: env.HOUSE_PASSWORD ?? '',
  home: env.GNOKEY_HOME, // gnokey keybase folder; default is gnokey's own
  gnokey: env.GNOKEY ?? 'gnokey',
  gasFee: env.GAS_FEE ?? '1000000ugnot',
  gasWanted: env.GAS_WANTED ?? '20000000',
  saltFile: env.SALT_FILE ?? new URL('./salts/salts.json', import.meta.url).pathname,
  pollMs: Number(env.POLL_MS ?? 3000),
};
if (!cfg.address) {
  console.error('Set HOUSE_ADDRESS to the house key\'s g1 address.');
  process.exit(1);
}

/* ---------- salt store ---------- */

function loadSalts() {
  if (!existsSync(cfg.saltFile)) return {};
  return JSON.parse(readFileSync(cfg.saltFile, 'utf8'));
}
function saveSalts(s) {
  mkdirSync(dirname(cfg.saltFile), { recursive: true });
  const tmp = `${cfg.saltFile}.tmp`;
  writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  renameSync(tmp, cfg.saltFile); // atomic: never a half-written file
}
const salts = loadSalts();
const keyOf = (id, round) => `${id}:${round}`;

/* ---------- one fight ---------- */

function bossState(f, round, extraPlayerMove) {
  const playerHistory = f.history.map((h) => h.a);
  if (extraPlayerMove) playerHistory.push(extraPlayerMove);
  return {
    stage: f.stage,
    round,
    hp: f.hpB,
    maxHp: f.maxB,
    power: f.powB,
    playerHistory,
  };
}

// seal picks and stores a move for (fight, round) and returns its hash.
function seal(f, round, state) {
  const k = keyOf(f.id, round);
  if (!salts[k]) {
    const move = chooseMove(state);
    salts[k] = { move, salt: newSalt() };
    saveSalts(salts);
  }
  return commitHash(f.id, round, cfg.address, salts[k].move, salts[k].salt);
}

async function handle(f) {
  const who = `${bossName(f.stage)} in fight #${f.id}, round ${f.round}`;
  if (f.phase === 'house') {
    // Full power is known exactly here, so a Special is allowed.
    const hash = seal(f, f.round, { ...bossState(f, f.round), canSpecial: true });
    await call(cfg, 'HouseCommit', [f.id, hash]);
    console.log(`sealed  ${who}`);
    return;
  }
  if (f.phase === 'house-reveal') {
    const mine = salts[keyOf(f.id, f.round)];
    if (!mine) {
      console.error(`no salt for ${who}: can't open the seal, the fight will time out`);
      return;
    }
    // Seal the next round in the same transaction, unless the boss might
    // reach full power this round: then wait and seal it fresh, so it can
    // use its Special with the exact power known.
    let next = '';
    if (f.powB + 30 < 100) {
      next = seal(f, f.round + 1, { ...bossState(f, f.round + 1, f.playerMove), canSpecial: false });
    }
    await call(cfg, 'HouseReveal', [f.id, mine.move, mine.salt, next]);
    console.log(`opened  ${who}: ${bossName(f.stage)} played ${mine.move}, player played ${f.playerMove}`);
  }
}

/* ---------- loop ---------- */

async function tick() {
  const pending = JSON.parse(await qevalString(cfg, 'PendingHouseJSON()'));
  for (const f of pending) {
    try {
      await handle(f);
    } catch (e) {
      console.error(`fight #${f.id}: ${e.message}`);
    }
  }
  return pending.length;
}

if (process.argv.includes('--once')) {
  await tick();
} else {
  console.log(`house bot for ${cfg.realm} on ${cfg.chainId} as ${cfg.address}`);
  for (;;) {
    try {
      await tick();
    } catch (e) {
      console.error(e.message);
    }
    await new Promise((r) => setTimeout(r, cfg.pollMs));
  }
}
