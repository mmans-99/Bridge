import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateMatchOutcome,
  evaluateUltimateRound,
  scoreCalledPlayer,
  scoreRound,
} from '../../src/rules/index.ts';

test('Round 1 scores +1 per trick collected', () => {
  const result = scoreRound('round1', [5, 3, 4, 1], null);
  assert.deepEqual(result.deltas, [5, 3, 4, 1]);
  assert.deepEqual(result.exactWinners, []);
});

test('calls 2-6: missed = -call, safe [call, 2*call - 1] = +call, >= 2*call = -call', () => {
  // Call 2: safe at 2..3, double penalty at 4+
  assert.equal(scoreCalledPlayer(2, 1), -2);
  assert.equal(scoreCalledPlayer(2, 2), 2);
  assert.equal(scoreCalledPlayer(2, 3), 2);
  assert.equal(scoreCalledPlayer(2, 4), -2);
  assert.equal(scoreCalledPlayer(2, 6), -2);

  // Call 3: safe at 3..5, double penalty at 6+
  assert.equal(scoreCalledPlayer(3, 2), -3);
  assert.equal(scoreCalledPlayer(3, 3), 3);
  assert.equal(scoreCalledPlayer(3, 5), 3);
  assert.equal(scoreCalledPlayer(3, 6), -3);

  // Call 6: safe at 6..11, double penalty at 12+ (NOT -12)
  assert.equal(scoreCalledPlayer(6, 5), -6);
  assert.equal(scoreCalledPlayer(6, 6), 6);
  assert.equal(scoreCalledPlayer(6, 11), 6);
  assert.equal(scoreCalledPlayer(6, 12), -6);
});

test('calls 7+: >= call scores +2*call with no over-call penalty; missed scores -call', () => {
  assert.equal(scoreCalledPlayer(7, 6), -7);
  assert.equal(scoreCalledPlayer(7, 7), 14);
  assert.equal(scoreCalledPlayer(7, 13), 14);

  assert.equal(scoreCalledPlayer(9, 8), -9);
  assert.equal(scoreCalledPlayer(9, 10), 18);
});

test('scoreRound tracks deltas and exactWinners for standard rounds', () => {
  const result = scoreRound('standard', [3, 6, 7, 2], [3, 3, 7, 3]);
  assert.deepEqual(result.deltas, [3, -3, 14, -3]);
  assert.deepEqual(result.exactWinners, [0, 2]);
});

test('evaluateUltimateRound wins only with exactly 1 exact-call winner', () => {
  // 0 exact winners -> replay
  assert.deepEqual(evaluateUltimateRound([3, 3, 3, 2], [4, 2, 4, 3]), {
    status: 'replay',
    exactWinners: [],
  });

  // 2 exact winners -> replay
  assert.deepEqual(evaluateUltimateRound([3, 3, 3, 2], [3, 3, 5, 2]), {
    status: 'replay',
    exactWinners: [0, 1, 3],
  });

  // Exactly 1 exact winner -> win
  assert.deepEqual(evaluateUltimateRound([4, 3, 2, 2], [4, 4, 3, 2 - 1]), {
    status: 'winner',
    winner: 0,
  });
});

test('evaluateMatchOutcome handles unset target, single winner, and ties -> ultimate', () => {
  assert.deepEqual(evaluateMatchOutcome([40, 20, 15, 10], null), { status: 'ongoing' });
  assert.deepEqual(evaluateMatchOutcome([29, 20, 15, 10], 30), { status: 'ongoing' });
  assert.deepEqual(evaluateMatchOutcome([32, 20, 15, 10], 30), { status: 'winner', winner: 0 });
  assert.deepEqual(evaluateMatchOutcome([32, 30, 15, 10], 30), {
    status: 'ultimate',
    tiedPlayers: [0, 1],
  });
});
