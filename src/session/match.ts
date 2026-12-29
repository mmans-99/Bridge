import {
  TRICKS_PER_ROUND,
  createBiddingState,
  dealValidHands,
  determineTrickWinner,
  evaluateMatchOutcome,
  evaluateUltimateRound,
  getLegalCards,
  isLegalPlay,
  nextPlayer,
  sameCard,
  scoreRound,
  startRoundBidding,
  submitCall,
} from '../rules/index.ts';
import type {
  Card,
  PlayerIndex,
  Rng,
  RoundKind,
  Trick,
  Tuple4,
} from '../rules/index.ts';
import type {
  CompletedRound,
  CreateMatchOptions,
  CurrentRoundState,
  MatchState,
  PlayerConfig,
} from './types.ts';

export function createDefaultSoloPlayers(): Tuple4<PlayerConfig> {
  return [
    { index: 0, name: 'You', type: 'human' },
    { index: 1, name: 'Bot 1', type: 'bot' },
    { index: 2, name: 'Bot 2', type: 'bot' },
    { index: 3, name: 'Bot 3', type: 'bot' },
  ];
}

function validateTargetScore(targetScore: number | null): void {
  if (targetScore === null) return;
  if (!Number.isInteger(targetScore) || targetScore <= 0) {
    throw new Error(`Invalid targetScore: ${targetScore} (must be a positive integer or null)`);
  }
}

function dealNewRound(
  roundNumber: number,
  kind: RoundKind,
  dealer: PlayerIndex,
  rng: Rng,
): CurrentRoundState {
  const { hands, redeals } = dealValidHands(rng);
  return {
    roundNumber,
    kind,
    dealer,
    redeals,
    hands,
    bidding: kind === 'round1' ? null : createBiddingState(),
    currentTrick: null,
    completedTricks: [],
    tricksWon: [0, 0, 0, 0],
    turn: nextPlayer(dealer),
    lastScore: null,
  };
}

/**
 * Creates a new Call Bridge match starting at Round 1 (no calling; immediate play).
 */
export function createMatch(options: CreateMatchOptions, rng: Rng): MatchState {
  const players = options.players ?? createDefaultSoloPlayers();
  const dealer: PlayerIndex = options.dealer ?? 0;
  const targetScore: number | null = options.targetScore ?? null;
  validateTargetScore(targetScore);

  const currentRound = dealNewRound(1, 'round1', dealer, rng);
  return {
    version: 1,
    players,
    targetScore,
    scores: [0, 0, 0, 0],
    phase: 'playing',
    inUltimate: false,
    roundNumber: 1,
    dealer,
    currentRound,
    history: [],
    outcome: { status: 'ongoing' },
    ultimateOutcome: null,
  };
}

/**
 * Sets or adjusts the target score (optional at match start, adjustable between rounds).
 * If called during `round_summary` of a non-Ultimate round, re-evaluates the match outcome.
 */
export function setTargetScore(state: MatchState, targetScore: number | null): MatchState {
  if (state.phase === 'finished') {
    throw new Error('Cannot change target score after the match has finished');
  }
  validateTargetScore(targetScore);

  if (state.phase === 'round_summary' && !state.inUltimate) {
    const outcome = evaluateMatchOutcome(state.scores, targetScore);
    if (outcome.status === 'winner') {
      return {
        ...state,
        targetScore,
        outcome,
        phase: 'finished',
      };
    }
    return {
      ...state,
      targetScore,
      outcome,
    };
  }

  return {
    ...state,
    targetScore,
  };
}

/**
 * Submits or raises a player's call during the Round 2+ / Ultimate Round bidding phase.
 */
export function submitPlayerCall(
  state: MatchState,
  player: PlayerIndex,
  call: number,
): MatchState {
  if (state.phase !== 'bidding' || state.currentRound.bidding === null) {
    throw new Error(`Cannot submit call during phase "${state.phase}"`);
  }
  const nextBidding = submitCall(state.currentRound.bidding, player, call);
  return {
    ...state,
    currentRound: {
      ...state.currentRound,
      bidding: nextBidding,
    },
  };
}

/**
 * Locks bidding and transitions to the trick-taking phase once all 4 calls are locked
 * and their combined sum is >= 11.
 */
export function startPlayPhase(state: MatchState): MatchState {
  if (state.phase !== 'bidding' || state.currentRound.bidding === null) {
    throw new Error(`Cannot start play phase during phase "${state.phase}"`);
  }
  const nextBidding = startRoundBidding(state.currentRound.bidding);
  return {
    ...state,
    phase: 'playing',
    currentRound: {
      ...state.currentRound,
      bidding: nextBidding,
      turn: nextPlayer(state.currentRound.dealer),
    },
  };
}

/**
 * Returns the legal cards `player` may play right now (empty if not their turn or not playing).
 */
export function getCurrentLegalCards(state: MatchState, player: PlayerIndex): Card[] {
  if (state.phase !== 'playing' || state.currentRound.turn !== player) {
    return [];
  }
  return getLegalCards(state.currentRound.hands[player], state.currentRound.currentTrick);
}

/**
 * Plays a card for `player` during the trick-taking phase.
 * Automatically resolves completed tricks and completes/scores the round after trick 13.
 */
export function playCard(state: MatchState, player: PlayerIndex, card: Card): MatchState {
  if (state.phase !== 'playing') {
    throw new Error(`Cannot play card during phase "${state.phase}"`);
  }
  const round = state.currentRound;
  if (round.turn !== player) {
    throw new Error(`Not player ${player}'s turn (expected ${round.turn})`);
  }
  const hand = round.hands[player];
  const cardIdx = hand.findIndex((c) => sameCard(c, card));
  if (cardIdx === -1) {
    throw new Error(`Player ${player} does not hold card ${card.suit}-${card.rank}`);
  }
  if (!isLegalPlay(hand, card, round.currentTrick)) {
    throw new Error(`Illegal play ${card.suit}-${card.rank} by player ${player}`);
  }

  const nextHand = [...hand.slice(0, cardIdx), ...hand.slice(cardIdx + 1)];
  const nextHands: [Card[], Card[], Card[], Card[]] = [
    round.hands[0],
    round.hands[1],
    round.hands[2],
    round.hands[3],
  ];
  nextHands[player] = nextHand;

  const trick: Trick =
    round.currentTrick === null
      ? { leader: player, plays: [{ player, card }] }
      : { leader: round.currentTrick.leader, plays: [...round.currentTrick.plays, { player, card }] };

  if (trick.plays.length < 4) {
    return {
      ...state,
      currentRound: {
        ...round,
        hands: nextHands,
        currentTrick: trick,
        turn: nextPlayer(player),
      },
    };
  }

  // Trick complete (4 plays)
  const winner = determineTrickWinner(trick);
  const nextTricksWon: [number, number, number, number] = [
    round.tricksWon[0],
    round.tricksWon[1],
    round.tricksWon[2],
    round.tricksWon[3],
  ];
  nextTricksWon[winner] += 1;
  const nextCompletedTricks = [...round.completedTricks, trick];

  if (nextCompletedTricks.length < TRICKS_PER_ROUND) {
    return {
      ...state,
      currentRound: {
        ...round,
        hands: nextHands,
        currentTrick: null,
        completedTricks: nextCompletedTricks,
        tricksWon: nextTricksWon,
        turn: winner,
      },
    };
  }

  // Round complete (13 tricks)
  const callsTuple: Tuple4<number> | null =
    round.bidding === null
      ? null
      : [
          round.bidding.calls[0].value ?? 0,
          round.bidding.calls[1].value ?? 0,
          round.bidding.calls[2].value ?? 0,
          round.bidding.calls[3].value ?? 0,
        ];
  const scoreResult = scoreRound(round.kind, nextTricksWon, callsTuple);
  const nextScores: Tuple4<number> = [
    state.scores[0] + scoreResult.deltas[0],
    state.scores[1] + scoreResult.deltas[1],
    state.scores[2] + scoreResult.deltas[2],
    state.scores[3] + scoreResult.deltas[3],
  ];

  const completedRound: CompletedRound = {
    roundNumber: round.roundNumber,
    kind: round.kind,
    dealer: round.dealer,
    redeals: round.redeals,
    calls: callsTuple,
    tricksWon: nextTricksWon,
    deltas: scoreResult.deltas,
    scoresAfter: nextScores,
    exactWinners: scoreResult.exactWinners,
  };

  const nextRoundState: CurrentRoundState = {
    ...round,
    hands: nextHands,
    currentTrick: null,
    completedTricks: nextCompletedTricks,
    tricksWon: nextTricksWon,
    turn: winner,
    lastScore: scoreResult,
  };

  if (round.kind === 'ultimate') {
    if (!callsTuple) {
      throw new Error('Ultimate Round finished without calls');
    }
    const ultimateOutcome = evaluateUltimateRound(callsTuple, nextTricksWon);
    if (ultimateOutcome.status === 'winner') {
      return {
        ...state,
        scores: nextScores,
        phase: 'finished',
        inUltimate: true,
        currentRound: nextRoundState,
        history: [...state.history, completedRound],
        outcome: { status: 'winner', winner: ultimateOutcome.winner },
        ultimateOutcome,
      };
    }
    return {
      ...state,
      scores: nextScores,
      phase: 'round_summary',
      inUltimate: true,
      currentRound: nextRoundState,
      history: [...state.history, completedRound],
      outcome: { status: 'ultimate', tiedPlayers: ultimateOutcome.exactWinners },
      ultimateOutcome,
    };
  }

  const outcome = evaluateMatchOutcome(nextScores, state.targetScore);
  return {
    ...state,
    scores: nextScores,
    phase: outcome.status === 'winner' ? 'finished' : 'round_summary',
    currentRound: nextRoundState,
    history: [...state.history, completedRound],
    outcome,
    ultimateOutcome: null,
  };
}

/**
 * Advances from `round_summary` to the next round, rotating dealer left and dealing valid hands.
 * Starts an Ultimate Round if the previous outcome was `'ultimate'` or already in Ultimate mode.
 */
export function startNextRound(state: MatchState, rng: Rng): MatchState {
  if (state.phase !== 'round_summary') {
    throw new Error(`Cannot start next round during phase "${state.phase}"`);
  }
  const nextDealer = nextPlayer(state.dealer);
  const nextRoundNumber = state.roundNumber + 1;
  const nextInUltimate = state.inUltimate || state.outcome.status === 'ultimate';
  const kind: RoundKind = nextInUltimate ? 'ultimate' : 'standard';
  const currentRound = dealNewRound(nextRoundNumber, kind, nextDealer, rng);

  return {
    ...state,
    phase: 'bidding',
    inUltimate: nextInUltimate,
    roundNumber: nextRoundNumber,
    dealer: nextDealer,
    currentRound,
    ultimateOutcome: null,
  };
}
