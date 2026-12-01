// Checks the web app's chain layer against a running chain.
// Usage: node web/js/chain-check.mjs [local|onyx]
import { NETWORKS, REALM } from './config.js';
import * as chain from './chain.js';
import { commitHash, newSalt } from './seal.js';

const net = { ...NETWORKS[process.argv[2] ?? 'local'], realm: REALM };
const ok = (msg) => console.log(`  ok  ${msg}`);
const fail = (msg) => { console.log(`  FAIL ${msg}`); process.exitCode = 1; };

console.log(`Checking ${net.name} (${net.rpc})`);
if (!(await chain.isLive(net))) { fail('the realm does not answer'); process.exit(); }
ok(`realm answers, last fight id ${await chain.getLastFightId(net)}`);

const duels = await chain.getOpenDuels(net);
Array.isArray(duels) ? ok(`open duels: ${duels.length}`) : fail('open duels is not a list');

const nobody = await chain.getProfile(net, 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5');
ok(`profile of the house: ${nobody === null ? 'none yet' : nobody.class}`);

// The browser's seal must equal the realm's CommitHash, bit for bit.
for (const move of ['punch', 'kick', 'grab', 'block', 'special']) {
  const salt = newSalt();
  const mine = await commitHash(7, 3, 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5', move, salt);
  const theirs = await chain.realmCommitHash(net, 7, 3, 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5', move, salt);
  mine === theirs ? ok(`seal for ${move} matches the realm`) : fail(`seal for ${move}: ${mine} != ${theirs}`);
}

const id = Number(process.argv[3] ?? 0);
if (id) {
  const f = await chain.getFight(net, id);
  ok(`fight #${id}: ${f.stage}, phase ${f.phase}, HP ${f.hpA}/${f.hpB}, classes ${f.classA}/${f.classB}`);
  const mine = await chain.getPlayerFights(net, f.a);
  mine.some((x) => x.id === id) ? ok('fight appears in the player\'s fights') : fail('fight missing from player\'s fights');
}
