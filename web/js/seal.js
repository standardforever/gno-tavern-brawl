// Sealing moves in the browser. The salt never leaves this device until the
// move is opened, and it is saved BEFORE the seal is sent, so a reload can't
// leave you unable to open your own seal.

export function newSalt() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Must match the realm's CommitHash:
// sha256("tavernbrawl|<id>|<round>|<address>|<move>|<salt>") in hex.
export async function commitHash(id, round, address, move, salt) {
  const data = new TextEncoder().encode(`tavernbrawl|${id}|${round}|${address}|${move}|${salt}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const memory = new Map(); // used when localStorage is unavailable
const keyOf = (chainId, id, round, address) => `tb:seal:${chainId}:${id}:${round}:${address}`;

export function remember(chainId, id, round, address, value) {
  const k = keyOf(chainId, id, round, address);
  const v = JSON.stringify(value);
  try { localStorage.setItem(k, v); } catch { memory.set(k, v); }
}

export function recall(chainId, id, round, address) {
  const k = keyOf(chainId, id, round, address);
  let v = null;
  try { v = localStorage.getItem(k); } catch { /* ignore */ }
  v = v ?? memory.get(k) ?? null;
  return v ? JSON.parse(v) : null;
}
