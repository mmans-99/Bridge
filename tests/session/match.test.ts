import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseBotCall,
  chooseBotCard,
  pickBotToRaise,
} from '../../src/ai/index.ts';
import {
  TRICKS_PER_ROUND,
  allCallsLocked,
  canStartRound,
  isValidDeal,
  seededRng,
  totalCalls,
} from '../../src/rules/index.ts';
import type { PlayerIndex, Rng } from '../../src/rules/index.ts';
import {
  createMatch,
  deserializeMatch,
  getCurrentLegalCards,
  playCard,
  serializeMatch,
  setTargetScore,
  startNextRound,
  startPlayPhase,
  submitPlayerCall,
} from '../../src/session/index.ts';
import type { MatchState } from '../../src/session/index.ts';

function playCurrentRoundWithBots(initial: MatchState): MatchState {
  let state = initial;

  if (state.phase === 'bidding') {
    for (let i = 0; i < 4; i++) {
      const p = i as PlayerIndex;
      const call = chooseBotCall(state.currentRound.hands[p], state.currentRound.bidding!, p);
      state = submitPlayerCall(state, p, call);
    }
    while (!canStartRound(state.currentRound.bidding!)) {
      const raiser = pickBotToRaise(state);
      assert.notEqual(raiser, null, 'Expected a bot to raise when table sum < 11');
      const nextCall = chooseBotCall(
        state.currentRound.hands[raiser!],
        state.currentRound.bidding!,
        raiser!,
      );
      state = submitPlayerCall(state, raiser!, nextCall);
    }
    assert.equal(allCallsLocked(state.currentRound.bidding!), true);
    assert.ok(totalCalls(state.currentRound.bidding!) >= 11);
    state = startPlayPhase(state);
  }

  while (state.phase === 'playing') {
    const turn = state.currentRound.turn;
    const bidding = state.currentRound.bidding;
    const card = chooseBotCard(
      state.currentRound.hands[turn],
      state.currentRound.currentTrick,
      turn,
      {
        roundKind: state.currentRound.kind,
        call: bidding ? bidding.calls[turn].value : null,
        tricksWon: state.currentRound.tricksWon[turn],
      },
    );
    state = playCard(state, turn, card);
  }

  return state;
}

test('createMatch starts Round 1 directly in playing phase with solo defaults', () => {
  const rng = seededRng(42);
  const state = createMatch({}, rng);

  assert.equal(state.version, 1);
  assert.equal(state.phase, 'playing');
  assert.equal(state.roundNumber, 1);
  assert.equal(state.dealer, 0);
  assert.equal(state.currentRound.turn, 1);
  assert.equal(state.currentRound.kind, 'round1');
  assert.equal(state.currentRound.bidding, null);
  assert.equal(state.targetScore, null);
  assert.equal(state.players[0].type, 'human');
  assert.equal(state.players[1].type, 'bot');
  assert.equal(state.players[2].type, 'bot');
  assert.equal(state.players[3].type, 'bot');
  assert.equal(isValidDeal(state.currentRound.hands), true);
  assert.deepEqual(state.scores, [0, 0, 0, 0]);
  assert.equal(state.history.length, 0);
});

test('completing Round 1 scores +1 per trick, saves history, and rotates dealer for Round 2', () => {
  const rng: Rng = seededRng(100);
  let state = createMatch(
    {
      players: [
        { index: 0, name: 'Bot 0', type: 'bot' },
        { index: 1, name: 'Bot 1', type: 'bot' },
        { index: 2, name: 'Bot 2', type: 'bot' },
        { index: 3, name: 'Bot 3', type: 'bot' },
      ],
    },
    rng,
  );

  state = playCurrentRoundWithBots(state);

  assert.equal(state.phase, 'round_summary');
  assert.equal(state.currentRound.completedTricks.length, TRICKS_PER_ROUND);
  const totalTricks = state.currentRound.tricksWon.reduce((a, b) => a + b, 0);
  assert.equal(totalTricks, TRICKS_PER_ROUND);
  assert.deepEqual(state.scores, state.currentRound.tricksWon);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0]!.calls, null);
  assert.equal(state.history[0]!.kind, 'round1');

  // Start Round 2 -> dealer rotates 0 -> 1, enters bidding
  state = startNextRound(state, rng);
  assert.equal(state.phase, 'bidding');
  assert.equal(state.roundNumber, 2);
  assert.equal(state.dealer, 1);
  assert.equal(state.currentRound.kind, 'standard');
  assert.notEqual(state.currentRound.bidding, null);
  assert.equal(state.currentRound.turn, 2);
});

test('bidding enforces lock-in, ratchet, and table sum >= 11 before play starts', () => {
  const rng = seededRng(7);
  let state = createMatch({}, rng);
  state = playCurrentRoundWithBots(state);
  state = startNextRound(state, rng);

  state = submitPlayerCall(state, 0, 3);
  state = submitPlayerCall(state, 1, 2);
  state = submitPlayerCall(state, 2, 2);
  state = submitPlayerCall(state, 3, 2);

  // Sum is 9 < 11: cannot start play yet
  assert.throws(() => startPlayPhase(state));

  // Ratchet: cannot lower player 0 from 3 to 2
  assert.throws(() => submitPlayerCall(state, 0, 2));

  // Free-for-all raise reaches 11
  state = submitPlayerCall(state, 1, 4);
  state = startPlayPhase(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.currentRound.turn, 2);
});

test('playCard rejects wrong turn and illegal cards', () => {
  const rng = seededRng(99);
  const state = createMatch({}, rng);
  const wrongPlayer: PlayerIndex = 0; // player 1 leads
  const card = state.currentRound.hands[wrongPlayer][0]!;
  assert.throws(() => playCard(state, wrongPlayer, card));

  const legal = getCurrentLegalCards(state, 1);
  assert.equal(legal.length, 13);
  assert.deepEqual(getCurrentLegalCards(state, 0), []);
});

test('setTargetScore between rounds re-evaluates winner and ultimate tie states', () => {
  const rng = seededRng(55);
  let state = createMatch(
    {
      players: [
        { index: 0, name: 'B0', type: 'bot' },
        { index: 1, name: 'B1', type: 'bot' },
        { index: 2, name: 'B2', type: 'bot' },
        { index: 3, name: 'B3', type: 'bot' },
      ],
    },
    rng,
  );
  state = playCurrentRoundWithBots(state);
  assert.equal(state.phase, 'round_summary');

  const maxScore = Math.max(...state.scores);
  // Setting targetScore above everyone keeps it in round_summary
  const ongoing = setTargetScore(state, maxScore + 10);
  assert.equal(ongoing.phase, 'round_summary');
  assert.deepEqual(ongoing.outcome, { status: 'ongoing' });

  // Setting targetScore to 1 puts 2+ players over target -> ultimate
  const tied = setTargetScore(
    { ...state, scores: [5, 5, 2, 1] },
    5,
  );
  assert.equal(tied.phase, 'round_summary');
  assert.equal(tied.outcome.status, 'ultimate');

  // Starting next round enters Ultimate Round
  const ult = startNextRound(tied, rng);
  assert.equal(ult.inUltimate, true);
  assert.equal(ult.currentRound.kind, 'ultimate');

  // Single leader meeting target finishes the match immediately
  const won = setTargetScore(
    { ...state, scores: [10, 4, 2, 1] },
    10,
  );
  assert.equal(won.phase, 'finished');
  assert.deepEqual(won.outcome, { status: 'winner', winner: 0 });
  assert.throws(() => setTargetScore(won, 20));
});

test('serializeMatch and deserializeMatch round-trip cleanly and reject corrupted saves', () => {
  const rng = seededRng(123);
  let state = createMatch({ targetScore: 25 }, rng);
  state = playCurrentRoundWithBots(state);

  const json = serializeMatch(state);
  const restored = deserializeMatch(json);
  assert.deepEqual(restored, state);

  assert.throws(() => deserializeMatch('not-json'));
  assert.throws(() => deserializeMatch(JSON.stringify({ ...state, version: 99 })));
  assert.throws(() => deserializeMatch(JSON.stringify({ ...state, scores: [1, 2, 3] })));
});
