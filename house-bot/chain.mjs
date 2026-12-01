// Talking to the Gno chain: reads go straight to the node's RPC, writes go
// through gnokey so the house key never leaves gnokey's keybase.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';

export function rpcUrl(remote) {
  if (remote.startsWith('http')) return remote;
  return `http://${remote}`;
}

// qeval runs a read-only expression on a realm and returns the raw result,
// e.g. ("[...]" string).
export async function qeval(cfg, expr) {
  const data = Buffer.from(`${cfg.realm}.${expr}`).toString('hex');
  const url = `${rpcUrl(cfg.remote)}/abci_query?path=%22vm/qeval%22&data=0x${data}`;
  const res = await fetch(url);
  const body = await res.json();
  const r = body.result?.response?.ResponseBase;
  if (!r?.Data) throw new Error(`qeval ${expr} failed: ${r?.Log ?? JSON.stringify(body).slice(0, 200)}`);
  return Buffer.from(r.Data, 'base64').toString();
}

// qevalString unwraps a string result like ("{\"a\":1}" string).
export async function qevalString(cfg, expr) {
  const raw = await qeval(cfg, expr);
  const m = raw.match(/^\("([\s\S]*)" string\)$/);
  if (!m) throw new Error(`unexpected qeval result: ${raw.slice(0, 200)}`);
  return JSON.parse(`"${m[1]}"`);
}

// call sends a transaction calling fn(args...) on the realm, signed by cfg.key.
export function call(cfg, fn, args) {
  const argv = [
    'maketx', 'call',
    '-pkgpath', cfg.realm, '-func', fn,
    ...args.flatMap((a) => ['-args', String(a)]),
    '-gas-fee', cfg.gasFee, '-gas-wanted', cfg.gasWanted,
    '-broadcast', '-chainid', cfg.chainId, '-remote', cfg.remote,
    '-insecure-password-stdin',
    ...(cfg.home ? ['-home', cfg.home] : []),
    cfg.key,
  ];
  return new Promise((resolve, reject) => {
    const p = spawn(cfg.gnokey, argv, { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0 && /OK!/.test(out)) resolve(out);
      else reject(new Error(`${fn} failed (exit ${code}): ${out.split('\n').slice(0, 6).join(' | ')}`));
    });
    p.stdin.end(`${cfg.password}\n`);
  });
}

// The seal must match the realm's CommitHash exactly:
// sha256("tavernbrawl|<id>|<round>|<address>|<move>|<salt>") in hex.
export function commitHash(id, round, address, move, salt) {
  return createHash('sha256').update(`tavernbrawl|${id}|${round}|${address}|${move}|${salt}`).digest('hex');
}

export function newSalt() {
  return randomBytes(16).toString('hex');
}
