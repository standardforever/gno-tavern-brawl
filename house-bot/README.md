# House bot (stage 5)

This program plays the bosses: Pip, Bramble and Old Tock.

What it will do:
1. Ask the realm which boss fights are waiting (`PendingHouseJSON`).
2. Pick the boss's move using that boss's personality.
3. Seal it on-chain with `HouseCommit`, keeping the salt privately.
4. After the player moves, open the seal with `HouseReveal`.

Nothing here yet. It's built in stage 5; see `docs/BUILD_STAGES.md`.
