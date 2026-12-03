// Copy of house-bot/personalities.mjs, used by demo mode so the in-browser
// house plays the bosses the same way the real house bot does.
// How each boss picks its move. The house seals the move before the player
// chooses, so a boss may only look at the past: earlier rounds, its own HP and
// power. It never sees the player's move for the round it is sealing.

const MOVES = ['punch', 'kick', 'grab', 'block'];

// What beats a move (used by bosses that try to counter the player).
export const COUNTER = { punch: 'kick', kick: 'grab', grab: 'punch', block: 'grab' };

function weighted(table, rand) {
  const total = Object.values(table).reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (const [move, w] of Object.entries(table)) {
    r -= w;
    if (r < 0) return move;
  }
  return 'punch';
}

const BOSSES = {
  // The Rusty Mug. Nervous: panics and blocks when he's hurt.
  rusty: {
    name: 'Pip',
    special: 0.6,
    pick({ hp, maxHp }, rand) {
      if (hp < 45 && rand() < 0.6) return 'block';
      return weighted({ punch: 3, kick: 2.5, grab: 2, block: 1.5 }, rand);
    },
  },
  // Mushroom Inn. Patient: a four-step rhythm, Block, Grab, Punch, Kick.
  mush: {
    name: 'Bramble',
    special: 0.5,
    pick({ round }, rand) {
      const rhythm = ['block', 'grab', 'punch', 'kick'];
      if (rand() < 0.7) return rhythm[(round - 1) % 4];
      return MOVES[Math.floor(rand() * 4)];
    },
  },
  // Frost Lodge. Clockwork: copies the player's last move.
  frost: {
    name: 'Old Tock',
    special: 0.7,
    pick({ playerHistory }, rand) {
      const last = playerHistory[playerHistory.length - 1];
      if (last && last !== 'special' && last !== 'fumble' && rand() < 0.6) return last;
      return MOVES[Math.floor(rand() * 4)];
    },
  },
};

// chooseMove returns the boss's move for a round.
// state: { stage, round, hp, maxHp, power, playerHistory, canSpecial }
export function chooseMove(state, rand = Math.random) {
  const boss = BOSSES[state.stage] ?? BOSSES.rusty;
  if (state.canSpecial && state.power >= 100 && rand() < boss.special) return 'special';
  return boss.pick(state, rand);
}

export function bossName(stage) {
  return (BOSSES[stage] ?? BOSSES.rusty).name;
}
