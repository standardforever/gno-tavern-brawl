# Web app (stage 6)

The game players use in the browser. Plain HTML and JavaScript modules, no
build step: it reads the chain straight from a node's RPC (Onyx allows this
from any site) and signs moves with the Adena wallet.

## Layers

| File | What |
|---|---|
| `js/config.js` | networks (Onyx, local gnodev), realm path, stages, gas |
| `js/chain.js` | reads: fights, profiles, open duels, a player's running fights |
| `js/seal.js` | seals moves in the browser; salts saved on this device before sending |
| `js/wallet.js` | Adena: connect, switch network, sign realm calls |
| `js/game.js` | player actions: boss fights, duels, seal, reveal, timeouts |
| `js/chain-check.mjs` | checks the chain layer against a running chain |

Screens come next: tavern map, class and charm picker, the fight with move
cards played face down and flipped on reveal, and the duel lobby.

## Check the chain layer

With a local chain running (or `onyx` once the realm is live):

```
node web/js/chain-check.mjs local
```

It confirms the browser's seal matches the realm's `CommitHash` for every move.
