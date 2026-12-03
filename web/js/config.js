// Networks the game can run on. The realm path is the same on each.
export const REALM = 'gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v1';

export const NETWORKS = {
  onyx: {
    id: 'onyx',
    name: 'Onyx testnet',
    chainId: 'onyx-1',
    rpc: 'https://rpc.onyx.testnets.gno.land:443',
    gnoweb: 'https://onyx.testnets.gno.land',
  },
  demo: {
    id: 'demo',
    name: 'Demo (in your browser, no wallet)',
    chainId: 'demo',
    rpc: '',
    gnoweb: '',
  },
  local: {
    id: 'local',
    name: 'Local chain (gnodev)',
    chainId: 'dev',
    rpc: 'http://127.0.0.1:26657',
    gnoweb: 'http://127.0.0.1:8888',
  },
};

// The network comes from ?net=local|onyx, then the last choice, then Onyx.
export function currentNetwork() {
  const fromUrl = new URLSearchParams(globalThis.location?.search ?? '').get('net');
  let saved = null;
  try { saved = globalThis.localStorage?.getItem('tb:net'); } catch { /* storage blocked */ }
  const id = NETWORKS[fromUrl] ? fromUrl : NETWORKS[saved] ? saved : 'onyx';
  try { globalThis.localStorage?.setItem('tb:net', id); } catch { /* ignore */ }
  return { ...NETWORKS[id], realm: REALM };
}

// Fees for each call: 1 GNOT max fee, 20M gas. Onyx charges 1 ugnot per
// 1,000 gas, so a typical move costs far less.
export const GAS = { fee: 1_000_000, wanted: 20_000_000 };

export const STAGES = [
  { id: 'rusty', name: 'The Rusty Mug', boss: 'Pip', bossHp: 90, rule: 'Basic rules', charm: 'lucky-mug' },
  { id: 'mush', name: 'Mushroom Inn', boss: 'Bramble', bossHp: 100, rule: 'Power fills twice as fast', charm: 'thick-gloves', requires: 'rusty' },
  { id: 'frost', name: 'Frost Lodge', boss: 'Old Tock', bossHp: 110, rule: 'Icy floor: blocked attacks slip', charm: 'frost-boots', requires: 'mush' },
];
