import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allCallsLocked,
  canStartRound,
  canSubmitCall,
  createBiddingState,
  startRoundBidding,
  submitCall,
  totalCalls,
} from '../../src/rules/index.ts';

test('bidding enforces individual min 2 and max 13', () => {
  const s = createBiddingState();
  assert.equal(canSubmitCall(s, 0, 1), false);
  assert.equal(canSubmitCall(s, 0, 0), false);
  assert.equal(canSubmitCall(s, 0, 14), false);
  assert.equal(canSubmitCall(s, 0, 2.5), false);
  assert.equal(canSubmitCall(s, 0, 2), true);
  assert.equal(canSubmitCall(s, 0, 13), true);
  assert.throws(() => submitCall(s, 0, 1));
});

test('bidding supports free-for-all order and enforces ratchet rule', () => {
  let s = createBiddingState();
  // Player 3 calls first, then Player 1, then Player 0, then Player 2.
  s = submitCall(s, 3, 3);
  s = submitCall(s, 1, 2);
  assert.equal(totalCalls(s), 5);

  // Ratchet: Player 3 cannot lower from 3 to 2, can stay at 3 or raise to 4.
  assert.equal(canSubmitCall(s, 3, 2), false);
  assert.equal(canSubmitCall(s, 3, 3), true);
  assert.equal(canSubmitCall(s, 3, 4), true);
  assert.throws(() => submitCall(s, 3, 2));

  s = submitCall(s, 3, 4);
  assert.equal(s.calls[3].value, 4);
  assert.equal(s.calls[3].locked, true);
});

test('lock-in gate blocks start until all locked and total >= 11, and blocks raises after start', () => {
  let s = createBiddingState();
  s = submitCall(s, 0, 2);
  s = submitCall(s, 1, 2);
  s = submitCall(s, 2, 3);
  // Only 3 players locked, even if someone raises huge.
  s = submitCall(s, 2, 8);
  assert.equal(allCallsLocked(s), false);
  assert.equal(canStartRound(s), false);
  assert.throws(() => startRoundBidding(s));

  // Reset and test all 4 locked with total = 10 (< 11).
  s = createBiddingState();
  s = submitCall(s, 0, 2);
  s = submitCall(s, 1, 2);
  s = submitCall(s, 2, 3);
  s = submitCall(s, 3, 3);
  assert.equal(allCallsLocked(s), true);
  assert.equal(totalCalls(s), 10);
  assert.equal(canStartRound(s), false);
  assert.throws(() => startRoundBidding(s));

  // Raise one player to reach 11 -> can start!
  s = submitCall(s, 1, 3);
  assert.equal(totalCalls(s), 11);
  assert.equal(canStartRound(s), true);

  const started = startRoundBidding(s);
  assert.equal(started.started, true);
  assert.equal(canSubmitCall(started, 0, 4), false);
  assert.throws(() => submitCall(started, 0, 4));
});
