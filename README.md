# 🍺 Tavern Brawl

A fighting game of mind games on Gno.land, built for the
[Gnome Tavern hackathon](https://dorahacks.io/hackathon/gnome-tavern).

Each round, both gnomes pick a secret move at the same time. Moves are **sealed**
as hashes first and **opened** afterwards, so nobody can change a move after
seeing the other one. Read your opponent, land the hit, knock them out.

| Move | Beats | Damage |
|---|---|---|
| Punch | Grab | 12 |
| Kick | Punch | 20 |
| Grab | Block, Kick | 16 |
| Block | Punch, Kick (and gains +30 power) | 0 |
| Special | Everything (14 through a Block) | 32, needs full power |

## Gnome classes and charms

| Class | HP | Strength | Signature Special |
|---|---|---|---|
| Brawler | 100 | Kicks deal 24 | Keg Slam: 40 damage |
| Tank | 120 | Blocks give 40 power, attacks deal 2 less | Iron Belly: 20 damage, heals 20 |
| Trickster | 92 | +6 power whenever it gains power | Pickpocket: 26 damage, steals 30 power |

Beat a boss for the first time to earn its charm: **Lucky Mug** (+10 HP) from
The Rusty Mug, **Thick Gloves** (blocks give +15 power) from Mushroom Inn, and
**Frost Boots** (never slip on ice) from Frost Lodge. Equip one with
`EquipCharm`. Each fight records both gnomes' class and charm when it starts.

## Two ways to fight

- **Duels (real GNOT).** Two players lock the same stake in the realm. Each round
  both seal a move, then both open it. The winner gets the pot minus a 2% tavern
  fee, paid by the realm itself.
- **Boss fights (free).** Fight the house's gnomes through three taverns: Pip at
  The Rusty Mug, Bramble at Mushroom Inn and Old Tock at Frost Lodge. The house
  seals the boss's move *before* you play, so it can't switch after seeing yours.

## Repository layout

```
gno/                  everything that runs on the chain
  p/brawlrules/       pure rules package: moves, damage, power (no state, no money)
  r/tavernbrawl/      the realm: duels, boss fights, deadlines, profiles, payouts, page
  gnowork.toml        lets `gno test` find the local rules package
house-bot/            the program that plays the bosses (stage 5)
web/                  the game players use in the browser (stage 6)
demo/                 the playable design prototypes we picked the game from
scripts/deploy.sh     publishes both packages to the Onyx testnet
docs/BUILD_STAGES.md  how the project is built, stage by stage
```

## Test

Install the Gno toolchain (https://docs.gno.land), then from the repo root:

```
scripts/test.sh        # add -v to see each test
```

It runs the rules tests, the realm tests and `gno lint`.

## Deploy to the Onyx testnet

The packages live under the deployer's address:

- rules: `gno.land/p/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/brawlrules/v0`
- realm: `gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v2`

```
# get test GNOT for that address at https://faucet.gno.land (choose Onyx)
scripts/deploy.sh tavernkeeper   # your gnokey key name
```

Then open
`https://onyx.testnets.gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v2`.

## Why Gno.land

- **Sealed moves:** the seal is `sha256("tavernbrawl|id|round|address|move|salt")`.
  The player's address is inside it, so copying an opponent's seal is useless.
- **The realm holds the money:** stakes sit in the realm and go straight to the winner.
- **A chess clock for each player:** 90 seconds each, plus 10 every round.
  Your clock only runs while the game waits for you, measured in block time.
  Run out and you lose; anyone can claim the win, and in a duel the other
  player gets the pot. If the house stalls a boss fight, it is voided and the
  stall is counted on the public page.
- **Fights anyone can check:** the rules are a pure package and every round is
  stored on-chain, so any fight can be replayed.
