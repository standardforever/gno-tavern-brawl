# Web app

The game in the browser. Plain HTML and JavaScript modules, no build step. It
reads the chain straight from a node's RPC (Onyx allows this from any site) and
signs moves with the [Adena wallet](https://chromewebstore.google.com/detail/adena/oefglhbffgfkcpboeackfgdagmlnihnh).

## Run it

Serve this folder with any static server, then open it:

```
cd web
python3 -m http.server 8080
# open http://localhost:8080/?net=demo   play without a wallet
# open http://localhost:8080/?net=onyx   the real game on the Onyx testnet
```

Opening `index.html` straight from disk doesn't work: browsers block JavaScript
modules on `file://` pages.

## Networks

| `?net=` | What |
|---|---|
| `onyx` | The real game on the Onyx testnet. Needs Adena on `onyx-1`. |
| `demo` | Everything in your browser with play money: a simulated house plays the bosses and tavern regulars take duels. No wallet. |
| `local` | A local `gnodev` chain at `127.0.0.1:26657`. Adena adds the network when you connect. |

## Screens

- **Taverns** (`#home`): your gnome, name, class, charms, record; the three
  boss taverns and the duel board.
- **Duels** (`#duels`): start a duel with a stake, or accept an open challenge.
- **Fight** (`#fight/<id>`): the arena. Pick a move card; it goes on the table
  face down. When both moves are in, both cards flip over together, the gnomes
  act it out, and damage pops up. In duels your seal opens automatically when
  it's time (Adena asks you to confirm).

## Files

| File | What |
|---|---|
| `index.html`, `css/style.css` | the page and its look, one palette per tavern |
| `js/app.js` | screens, routing, the reveal animation |
| `js/art.js` | gnomes by class and boss, tavern scenes, move icons |
| `js/game.js` | player actions: boss fights, duels, seal, reveal, timeouts |
| `js/backend.js` | one interface for the real chain or demo mode |
| `js/chain.js` | reads: fights, profiles, open duels, height, balance |
| `js/wallet.js` | Adena: connect, switch network, sign realm calls |
| `js/seal.js` | seals moves in the browser; salts saved on this device first |
| `js/rules.js` | the fight rules in JavaScript, identical to `gno/p/brawlrules` |
| `js/demo.js` | demo mode: an in-browser copy of the realm |
| `js/bosses.js` | boss personalities, copied from `house-bot/personalities.mjs` |
| `js/chain-check.mjs` | checks the chain layer against a running chain |

## Checks

- `node web/js/chain-check.mjs onyx` reads the live realm and confirms the
  browser's seal equals the realm's `CommitHash` for every move.
- The JavaScript rules were compared with the Gno rules on all 2,700
  combinations of class, charm, move and stage rule: identical.
