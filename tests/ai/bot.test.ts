import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chooseBotCall,
  chooseBotCard,
  estimateHandStrength,
  pickBotToRaise,
} from '../../src/ai/index.ts';
import {
  MAX_CALL,
  MIN_CALL,
  createBiddingState,
  isLegalPlay,
  seededRng,
  submitCall,
} from '../../src/rules/index.ts';
import type { Card, PlayerIndex, Trick } from '../../src/rules/index.ts';
import {
  createMatch,
  playCard,
  startNextRound,
  startPlayPhase,
  submitPlayerCall,
} from '../../src/session/index.ts';

function c(suit: Card['suit'], rank: Card['rank']): Card {
  return { suit, rank };
}

test('estimateHandStrength ranks strong spade hand higher than weak hand', () => {
  const strong: Card[] = [
    c('spades', 14), c('spades', 13), c('spades', 12), c('spades', 11), c('spades', 10),
    c('hearts', 14), c('hearts', 13),
    c('diamonds', 14),
    c('clubs', 2), c('clubs', 3), c('clubs', 4), c('clubs', 5), c('clubs', 6),
  ];
  const weak: Card[] = [
    c('spades', 2),
    c('hearts', 11), c('hearts', 3), c('hearts', 4), c('hearts', 5),
    c('diamonds', 2), c('diamonds', 3), c('diamonds', 4), c('diamonds', 5),
    c('clubs', 2), c('clubs', 3), c('clubs', 4), c('clubs', 5),
  ];

  assert.ok(estimateHandStrength(strong) > estimateHandStrength(weak));
});

test('chooseBotCall respects [2, 13], ratchet rule, and table-min raise', () => {
  const hand: Card[] = [
    c('spades', 2), c('spades', 3),
    c('hearts', 11), c('hearts', 2), c('hearts', 3), c('hearts', 4),
    c('diamonds', 2), c('diamonds', 3), c('diamonds', 4),
    c('clubs', 2), c('clubs', 3), c('clubs', 4), c('clubs', 5),
  ];

  let bidding = createBiddingState();
  const initial = chooseBotCall(hand, bidding, 0);
  assert.ok(Number.isInteger(initial) && initial >= MIN_CALL && initial <= MAX_CALL);

  // Ratchet: even with a weak hand, bot must never lower below locked call 6
  bidding = submitCall(bidding, 0, 6);
  const afterLock = chooseBotCall(hand, bidding, 0);
  assert.ok(afterLock >= 6);

  // Table sum < 11 with all 4 locked -> raises by +1
  let lowTable = createBiddingState();
  lowTable = submitCall(lowTable, 0, 2);
  lowTable = submitCall(lowTable, 1, 2);
  lowTable = submitCall(lowTable, 2, 2);
  lowTable = submitCall(lowTable, 3, 2);
  assert.equal(chooseBotCall(hand, lowTable, 1), 3);
});

test('pickBotToRaise picks eligible bot when locked sum < 11', () => {
  const rng = seededRng(11);
  let state = createMatch({}, rng);
  // Finish round 1 quickly with legal cards
  while (state.phase === 'playing') {
    const turn = state.currentRound.turn;
    const card = chooseBotCard(state.currentRound.hands[turn], state.currentRound.currentTrick, turn);
    state = playCard(state, turn, card);
  }
  state = startNextRound(state, rng);

  state = submitPlayerCall(state, 0, 2);
  state = submitPlayerCall(state, 1, 2);
  state = submitPlayerCall(state, 2, 2);
  state = submitPlayerCall(state, 3, 2);

  const raiser = pickBotToRaise(state);
  assert.ok(raiser === 1 || raiser === 2 || raiser === 3);

  // Once sum reaches 11, no bot needs to raise
  state = submitPlayerCall(state, 1, 5);
  assert.equal(pickBotToRaise(state), null);
});

test('chooseBotCard obeys forced trump when void in led suit', () => {
  const hand: Card[] = [c('spades', 4), c('spades', 9), c('diamonds', 14)];
  const trick: Trick = {
    leader: 0,
    plays: [{ player: 0, card: c('hearts', 10) }],
  };
  const chosen = chooseBotCard(hand, trick, 1);
  assert.equal(chosen.suit, 'spades');
  assert.equal(isLegalPlay(hand, chosen, trick), true);
});

test('chooseBotCard sheds losing card to avoid double-call penalty on calls 2-6', () => {
  const hand: Card[] = [c('hearts', 14), c('hearts', 8)];
  const trick: Trick = {
    leader: 0,
    plays: [{ player: 0, card: c('hearts', 12) }],
  };
  // Call 2 and already has 3 tricks (2*2 - 1 = 3): must try NOT to win the 4th trick
  const chosen = chooseBotCard(hand, trick, 1, {
    roundKind: 'standard',
    call: 2,
    tricksWon: 3,
  });
  assert.deepEqual(chosen, c('hearts', 8));
});

test('4-bot full 3-round simulation completes with valid moves and scores', () => {
  const rng = seededRng(2026);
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

  for (let r = 1; r <= 3; r++) {
    if (r > 1) {
      state = startNextRound(state, rng);
    }
    if (state.phase === 'bidding') {
      for (let i = 0; i < 4; i++) {
        const p = i as PlayerIndex;
        const call = chooseBotCall(state.currentRound.hands[p], state.currentRound.bidding!, p);
        state = submitPlayerCall(state, p, call);
      }
      while (state.currentRound.bidding && state.currentRound.bidding.calls.reduce((s, e) => s + (e.value ?? 0), 0) < 11) {
        const raiser = pickBotToRaise(state);
        assert.notEqual(raiser, null);
        const raise = chooseBotCall(
          state.currentRound.hands[raiser!],
          state.currentRound.bidding,
          raiser!,
        );
        state = submitPlayerCall(state, raiser!, raise);
      }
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
    assert.equal(state.history.length, r);
    assert.equal(state.currentRound.completedTricks.length, 13);
  }
});
