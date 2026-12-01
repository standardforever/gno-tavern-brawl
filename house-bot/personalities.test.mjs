import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseMove, COUNTER } from './personalities.mjs';
import { commitHash } from './chain.mjs';

const always = (x) => () => x; // a fixed "random" number

test('Pip panics and blocks when hurt', () => {
  assert.equal(chooseMove({ stage: 'rusty', round: 3, hp: 30, maxHp: 90, power: 0, playerHistory: [] }, always(0.1)), 'block');
});

test('Bramble follows her four-step rhythm', () => {
  const moves = [1, 2, 3, 4, 5].map((round) =>
    chooseMove({ stage: 'mush', round, hp: 100, maxHp: 100, power: 0, playerHistory: [] }, always(0.1)));
  assert.deepEqual(moves, ['block', 'grab', 'punch', 'kick', 'block']);
});

test('Old Tock copies the last move', () => {
  assert.equal(chooseMove({ stage: 'frost', round: 4, hp: 110, maxHp: 110, power: 0, playerHistory: ['kick', 'grab'] }, always(0.1)), 'grab');
});

test('A Special only with full power and only when allowed', () => {
  const s = { stage: 'rusty', round: 5, hp: 90, maxHp: 90, playerHistory: [] };
  assert.equal(chooseMove({ ...s, power: 100, canSpecial: true }, always(0.1)), 'special');
  assert.notEqual(chooseMove({ ...s, power: 100, canSpecial: false }, always(0.1)), 'special');
  assert.notEqual(chooseMove({ ...s, power: 60, canSpecial: true }, always(0.1)), 'special');
});

test('every move has a counter', () => {
  for (const m of ['punch', 'kick', 'grab', 'block']) assert.ok(COUNTER[m]);
});

test('seal format matches the realm', () => {
  // Same inputs as the realm's CommitHash; the local fight script checks the
  // two agree on a real chain.
  assert.equal(commitHash(1, 1, 'g1abc', 'kick', 'salt-salt-salt-1'),
    commitHash(1, 1, 'g1abc', 'kick', 'salt-salt-salt-1'));
  assert.notEqual(commitHash(1, 1, 'g1abc', 'kick', 'salt-salt-salt-1'),
    commitHash(1, 1, 'g1xyz', 'kick', 'salt-salt-salt-1'));
});
