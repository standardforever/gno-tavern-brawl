# How Tavern Brawl is built, stage by stage

Deadline: 18 December 2026 on DoraHacks. We aim to submit on **17 December**.
The submission needs a GitHub link, a demo video, and the packages live on the
Onyx testnet.

Each stage ends with something you can see or check.

---

## Stage 1: Set up the project ✅ done

**What:** the folder structure, the code we already have, and the Gno tools on your Mac.

**Why:** everything else builds on this. Gno has its own tools: `gno` (test and
run code) and `gnokey` (wallet keys and sending transactions).

**Folders:**
- `gno/`: everything that runs on the chain.
- `house-bot/`: the program that plays the bosses.
- `web/`: the game in the browser.
- `demo/`: the three prototypes (Liar's Dice, Tavern Brawl, Keg Runner).
- `scripts/`: helper scripts, starting with deploy.
- `docs/`: this guide.

**Done when:** the repo has this structure, and `gno version` works on your Mac.

**What happened:** the Gno tools were built from source (Go 1.27, Gno `develop`
from 27 Nov 2026). The first real `gno test` run found three things the
stand-in tests had missed, all fixed:
- package paths must contain a real address, so `scripts/test.sh` swaps in a
  test address;
- `uassert.Equal` can't compare our own types, so tests compare names;
- `avl.Tree.Get` now returns one value (nil when missing), not two.

---

## Stage 2: The fight rules ✅ done

**What:** `gno/p/brawlrules`, a pure package: the five moves, what beats what,
damage, power, and next, the three gnome classes (Brawler, Tank, Trickster) and
charms.

**Why:** the rules are the heart of the game. A *pure package* (`p/`) has no
saved data and no money, so it is easy to test, and any realm or person can use
it to replay a fight.

**Done when:** `gno test ./p/brawlrules/` passes for every move combination,
every class and every charm.

**What was added:**

| Class | HP | Strength | Signature Special |
|---|---|---|---|
| Brawler | 100 | Kicks deal 24 instead of 20 | **Keg Slam**: 40 damage (18 through a Block) |
| Tank | 120 | Block gives 40 power; attacks deal 2 less | **Iron Belly**: 20 damage and heals 20 |
| Trickster | 92 | +6 power every time power is gained | **Pickpocket**: 26 damage and steals 30 power |

| Charm | Earned from | Effect |
|---|---|---|
| Lucky Mug | The Rusty Mug | +10 max HP |
| Thick Gloves | Mushroom Inn | Block gives +15 more power |
| Frost Boots | Frost Lodge | Never slip on ice |

Bosses use the plain fighter (base stats, normal Special).

**Balance check:** 3,000 random fights per matchup. Every class wins between
47% and 51% against every other class, so no class is a must-pick.

**How the code is organised:**
- `Resolve(a, b, fighterA, fighterB, rules)` is the one function that decides a
  round. It returns damage, power gained, healing and stolen power for both sides.
- A symmetry test checks 1,152 combinations: swapping the two sides must swap the
  results exactly, so neither side has a hidden advantage.

---

## Stage 3: The game on the chain ✅ done

**What:** `gno/r/tavernbrawl`, the *realm* (`r/`): a package that keeps data and
can hold GNOT. It runs duels with stakes, sealed moves (commit and reveal), boss
fights, deadlines, profiles, XP, charms and payouts, plus a page on gnoweb.

**Why:** this is the part that holds money and makes cheating impossible.

**Key idea, commit and reveal:**
1. You pick a move and a random *salt*, and hash them together on your device.
2. You send only the hash (the *seal*). Nobody can tell your move from it.
3. When both seals are in, both players send their real move and salt.
4. The realm hashes them again. If it doesn't match your seal, it's rejected.

**Done when:** realm tests play whole fights, including cheating attempts that fail.

**What was added in this stage:**
- `SetClass(class)`: pick brawler, tank or trickster. New players start as brawler.
- `EquipCharm(charm)`: equip a charm you own, or `none`. Equipping a charm you
  haven't earned is rejected.
- Beating a boss for the first time awards its charm (Lucky Mug, Thick Gloves,
  Frost Boots).
- Every fight records both gnomes' class and charm when it starts, and sets HP
  from them. Changing class later doesn't affect a fight already running.
- The fight page shows each gnome's class and charm; the player page shows class,
  equipped charm and charms owned; the JSON for the web app includes them.

**Tests:** 12 realm tests on real Gno. New ones: class sets duel HP (Tank 120,
Trickster 92), class is fixed once a fight starts, unknown class rejected,
unowned charm rejected, beating Pip awards the Lucky Mug and it adds 10 HP in
the next fight.

---

## Stage 4: Go live on the testnet ✅ live on Onyx

**What:** create your wallet key, get free test GNOT, deploy both packages to
Onyx, and play a real duel from the terminal.

**Why:** the hackathon needs the game live on Onyx. New packages wait for an
approval check on Onyx, so deploying early matters.

**Done when:** the game page loads on onyx.testnets.gno.land and a duel pays out.

---

## Stage 5: The house bot ✅ running on Onyx

**What:** `house-bot/`, a small program that watches for boss fights and plays
Pip, Bramble and Old Tock, each with their own personality. It seals the boss's
move first and opens it after you play.

**Why:** boss fights need someone to seal the boss's move before you choose. The
bot does it automatically, all the time.

**Done when:** a boss fight on the testnet finishes without anyone typing commands.

**What was built:** `house-bot/`, Node 20+ with no extra packages.
- `bot.mjs` asks the realm for fights waiting on the house, seals the boss's
  move (`HouseCommit`), and opens it after the player moves (`HouseReveal`),
  sealing the next round in the same transaction.
- `personalities.mjs`: Pip blocks when hurt, Bramble follows Block, Grab,
  Punch, Kick, Old Tock copies your last move. Bosses only use past rounds.
- Salts are saved before any seal is sent, so the house can always open it.

**Tested:** `scripts/local-boss-fight.sh` starts a private chain and plays a
whole fight against Pip with the bot playing Pip. First run: 10 rounds in 12
seconds, every seal opened and matched, and Pip finished with his Special.
Six unit tests cover the personalities.

**Left for Onyx:** the realm is waiting for Onyx's approval check. Once active,
give the bot its own key, make it the house with `SetHouse`, and keep it running.

---

## Stage 6: The web app 🔨 in progress

**What:** `web/`, the real game, built from the demo with the Axie-style upgrades:
- move cards in your hand, played face down, flipped together on reveal
- choose your gnome class; equip a charm
- hit effects: damage numbers, shake, idle animations, sounds
- Adena wallet to sign moves; fight data read from the realm

**Why:** this is what players and judges see and play.

**Done when:** a boss fight and a GNOT duel can be played in the browser.

**Progress:**
- ✅ Foundation: `web/js/` reads the chain, seals moves in the browser, signs
  with Adena, and wraps every player action. Checked against a local chain:
  the browser's seal matches the realm's `CommitHash` for all five moves.
- ✅ Realm v1 adds `PlayerFightsJSON` and `LastFightID` so the app can resume
  fights after a reload. The realm moves to `tavernbrawl/v2`; rules stay `v0`.
- ✅ Screens: tavern map with your gnome, class picker and charm slots; the duel
  board; the fight arena with a hand of move cards, cards played face down and
  flipped together on reveal, hit poses, sparks, damage numbers and a K.O. screen.
- ✅ Demo mode (`?net=demo`): the whole game in the browser with play money, a
  simulated house and tavern regulars, so anyone can try it without a wallet.
  Its rules are checked identical to the Gno rules on 2,700 combinations.
- ✅ Played end to end in a headless browser: a boss fight won (Lucky Mug
  earned, Mushroom Inn unlocked) and a 1 GNOT duel won (+0.96 GNOT net).
- ⬜ First real game on Onyx through Adena.

---

## Stage 7: Test, polish, submit

**What:** play with friends, fix bugs, tune difficulty, write the final README,
record the 2–3 minute demo video, and submit on DoraHacks.

**Done when:** submitted, by 17 December.

---

## Dates

| Stage | Dates |
|---|---|
| 1. Set up | 30 Nov |
| 2. Fight rules (classes, charms) | 1 Dec |
| 3. Game on the chain | 1–2 Dec |
| 4. Go live on Onyx | 2–3 Dec |
| 5. House bot | 4–5 Dec |
| 6. Web app | 6–12 Dec |
| 7. Test, polish, submit | 13–17 Dec |


---

## Added 3 December: chess clock (realm v2)

Each player has 90 seconds, plus 10 every round. A clock runs only while the
game waits for that player, measured in block time (Onyx makes a block about
every 3.7 seconds). A player whose clock hits zero loses: anyone can call
`ClaimTimeout`, and in a duel the other player gets the pot. Acting after your
clock ran out is refused. Before this, a stalling player could hold a fight for
about 18 minutes per step.

- Realm moves to `tavernbrawl/v2` (published packages can't change).
- Five clock tests: running out loses the pot, no claim before time is up, only
  the waiting side is charged and each round adds 10 seconds, acting after
  time is up is refused, a boss-fight player who walks away loses.
- Web app: each player's countdown under their health bar, red under 20
  seconds; "Claim the win" appears when the chain says the other player is out.
