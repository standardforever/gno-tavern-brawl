# House bot

Plays the bosses of Tavern Brawl: Pip (The Rusty Mug), Bramble (Mushroom Inn)
and Old Tock (Frost Lodge). Node 20+, no extra packages.

## How it works

Every few seconds it asks the realm which boss fights are waiting for the
house (`PendingHouseJSON`), then for each:

1. **Seal** (`HouseCommit`): pick the boss's move, save its salt to
   `salts/salts.json`, send only the hash.
2. **Open** (`HouseReveal`): after the player moves, send the move and salt.
   The realm checks them against the seal and resolves the round. The bot seals
   the next round in the same transaction, except when the boss may reach full
   power: then it seals fresh next time so it can use its Special.

Salts are saved **before** a seal is sent. Lose them and the house can't open
its seals; those fights time out and are voided.

| File | What |
|---|---|
| `bot.mjs` | the loop: read pending fights, seal, open |
| `personalities.mjs` | how each boss picks a move, using only past rounds |
| `chain.mjs` | reads through the node's RPC, writes through `gnokey` |

## Try it locally

From the repo root (needs `gno`, `gnokey`, `gnodev`):

```
scripts/local-boss-fight.sh rusty punch
```

It starts a private chain, has a test player fight Pip, and lets the bot play Pip.

## Run it on Onyx

The bot must sign as the realm's house. At deploy the house is the deployer
(`tavernkeeper`). Better: give the bot its own key, so your main key never runs
unattended.

```
gnokey add house                       # note its g1 address
# send it a few GNOT for fees, then make it the house (admin only):
gnokey maketx call -pkgpath gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v2 \
  -func SetHouse -args <house g1 address> -gas-fee 1000000ugnot -gas-wanted 20000000 \
  -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 tavernkeeper

HOUSE_KEY=house HOUSE_ADDRESS=<house g1 address> HOUSE_PASSWORD=... \
GNO_REMOTE=https://rpc.onyx.testnets.gno.land:443 GNO_CHAIN_ID=onyx-1 \
node bot.mjs
```

| Setting | Default |
|---|---|
| `REALM` | `gno.land/r/g163c3…/tavernbrawl/v2` |
| `GNO_REMOTE`, `GNO_CHAIN_ID` | `127.0.0.1:26657`, `dev` |
| `HOUSE_KEY`, `HOUSE_ADDRESS`, `HOUSE_PASSWORD` | `house`, required, empty |
| `GNOKEY_HOME`, `GNOKEY` | gnokey's default, `gnokey` |
| `SALT_FILE`, `POLL_MS` | `salts/salts.json`, `3000` |

## Tests

```
npm test
```
