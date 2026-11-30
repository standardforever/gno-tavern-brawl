# How Tavern Brawl is built, stage by stage

Deadline: 18 December 2026 on DoraHacks. We aim to submit on **17 December**.
The submission needs a GitHub link, a demo video, and the packages live on the
Onyx testnet.

Each stage ends with something you can see or check.

---

## Stage 1: Set up the project ✅ in progress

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

---

## Stage 2: The fight rules

**What:** `gno/p/brawlrules`, a pure package: the five moves, what beats what,
damage, power, and next, the three gnome classes (Brawler, Tank, Trickster) and
charms.

**Why:** the rules are the heart of the game. A *pure package* (`p/`) has no
saved data and no money, so it is easy to test, and any realm or person can use
it to replay a fight.

**Done when:** `gno test ./p/brawlrules/` passes for every move combination,
every class and every charm.

---

## Stage 3: The game on the chain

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

---

## Stage 4: Go live on the testnet

**What:** create your wallet key, get free test GNOT, deploy both packages to
Onyx, and play a real duel from the terminal.

**Why:** the hackathon needs the game live on Onyx. New packages wait for an
approval check on Onyx, so deploying early matters.

**Done when:** the game page loads on onyx.testnets.gno.land and a duel pays out.

---

## Stage 5: The house bot

**What:** `house-bot/`, a small program that watches for boss fights and plays
Pip, Bramble and Old Tock, each with their own personality. It seals the boss's
move first and opens it after you play.

**Why:** boss fights need someone to seal the boss's move before you choose. The
bot does it automatically, all the time.

**Done when:** a boss fight on the testnet finishes without anyone typing commands.

---

## Stage 6: The web app

**What:** `web/`, the real game, built from the demo with the Axie-style upgrades:
- move cards in your hand, played face down, flipped together on reveal
- choose your gnome class; equip a charm
- hit effects: damage numbers, shake, idle animations, sounds
- Adena wallet to sign moves; fight data read from the realm

**Why:** this is what players and judges see and play.

**Done when:** a boss fight and a GNOT duel can be played in the browser.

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
