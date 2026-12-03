// Reading the realm straight from a node's RPC. Works in browsers and Node.

function toHex(str) {
  return [...new TextEncoder().encode(str)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromBase64(b64) {
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

async function abci(net, path, data) {
  const url = `${net.rpc}/abci_query?path=%22${path}%22&data=0x${toHex(data)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`node answered ${res.status}`);
  const body = await res.json();
  const r = body.result?.response?.ResponseBase;
  if (!r) throw new Error('unexpected node answer');
  if (!r.Data) {
    const log = String(r.Log ?? '');
    if (/not found|not available|invalid package path/i.test(log)) throw new Error('The game is not live on this network yet.');
    throw new Error(log.split('\n').find((l) => l.includes('Error') || l.length > 0) ?? 'query failed');
  }
  return fromBase64(r.Data);
}

// qeval evaluates a read-only expression on the realm, e.g. FightJSON(3).
export function qeval(net, expr) {
  return abci(net, 'vm/qeval', `${net.realm}.${expr}`);
}

// qevalString unwraps ("..." string) results.
export async function qevalString(net, expr) {
  const raw = await qeval(net, expr);
  const m = raw.match(/^\("([\s\S]*)" string\)$/);
  if (!m) throw new Error(`unexpected result: ${raw.slice(0, 120)}`);
  return JSON.parse(`"${m[1]}"`);
}

// qevalInt unwraps (5 int) results.
export async function qevalInt(net, expr) {
  const raw = await qeval(net, expr);
  const m = raw.match(/^\((-?\d+) int\)$/);
  if (!m) throw new Error(`unexpected result: ${raw.slice(0, 120)}`);
  return Number(m[1]);
}

const json = async (net, expr) => JSON.parse(await qevalString(net, expr));

export const getFight = (net, id) => json(net, `FightJSON(${Number(id)})`);
export const getProfile = (net, addr) => json(net, `ProfileJSON("${addr}")`);
export const getPlayerFights = (net, addr) => json(net, `PlayerFightsJSON("${addr}")`);
export const getOpenDuels = (net) => json(net, 'OpenDuelsJSON()');
export const getLastFightId = (net) => qevalInt(net, 'LastFightID()');

// The realm's own seal formula, for checking our browser version against it.
export const realmCommitHash = (net, id, round, addr, move, salt) =>
  qevalString(net, `CommitHash(${id}, ${round}, "${addr}", "${move}", "${salt}")`);

// isLive tells whether the realm answers on this network.
export async function isLive(net) {
  try {
    await getLastFightId(net);
    return true;
  } catch {
    return false;
  }
}

// Latest block height, for showing how long a player has left to act.
export async function getHeight(net) {
  const res = await fetch(`${net.rpc}/status`);
  const body = await res.json();
  return Number(body.result.sync_info.latest_block_height);
}

// GNOT balance of an address, in ugnot.
export async function getBalance(net, addr) {
  const res = await fetch(`${net.rpc}/abci_query?path=%22bank/balances/${addr}%22`);
  const body = await res.json();
  const d = body.result?.response?.ResponseBase?.Data;
  if (!d) return 0;
  const m = fromBase64(d).match(/(\d+)ugnot/);
  return m ? Number(m[1]) : 0;
}
