// Signing with the Adena browser wallet (https://adena.app).
import { GAS } from './config.js';

function adena() {
  if (!globalThis.adena) throw new Error('Adena wallet not found. Install it from adena.app, then reload.');
  return globalThis.adena;
}

function check(res, what) {
  if (res?.status !== 'success') {
    throw new Error(res?.message ? `${what}: ${res.message}` : `${what} failed`);
  }
  return res;
}

// connect asks Adena for access, switches it to the game's network
// (adding the local chain if needed) and returns the player's address.
export async function connect(net) {
  const a = adena();
  await a.AddEstablish('Tavern Brawl');
  let acct = check(await a.GetAccount(), 'Reading your account');
  if (acct.data.chainId !== net.chainId) {
    let sw = await a.SwitchNetwork(net.chainId);
    if (sw?.status !== 'success' && net.id === 'local') {
      await a.AddNetwork({ chainId: net.chainId, chainName: net.name, rpcUrl: net.rpc });
      sw = await a.SwitchNetwork(net.chainId);
    }
    check(sw, `Switching Adena to ${net.name}`);
    acct = check(await a.GetAccount(), 'Reading your account');
  }
  return acct.data.address;
}

// call signs and sends one realm call. sendUgnot is the stake for duels.
export async function call(net, address, func, args = [], sendUgnot = 0) {
  const res = await adena().DoContract({
    messages: [{
      type: '/vm.m_call',
      value: {
        caller: address,
        send: sendUgnot ? `${sendUgnot}ugnot` : '',
        pkg_path: net.realm,
        func,
        args: args.map(String),
      },
    }],
    gasFee: GAS.fee,
    gasWanted: GAS.wanted,
  });
  return check(res, func);
}
