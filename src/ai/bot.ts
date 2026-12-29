import {
  MAX_CALL,
  MIN_CALL,
  MIN_TABLE_CALL,
  TRUMP_SUIT,
  allCallsLocked,
  determineTrickWinner,
  getLegalCards,
  totalCalls,
} from '../rules/index.ts';
import type {
  BiddingState,
  Card,
  PlayerIndex,
  RoundKind,
  Suit,
  Trick,
} from '../rules/index.ts';
import type { MatchState } from '../session/index.ts';

export interface BotPlayContext {
  readonly roundKind?: RoundKind;
  readonly call?: number | null;
  readonly tricksWon?: number;
}

/**
 * Estimates expected trick count for a 13-card Call Bridge hand.
 * Heuristic considers high spades, trump length, off-suit honours, and short-suit ruffing potential.
 */
export function estimateHandStrength(hand: readonly Card[]): number {
  let score = 0;
  const suitCounts: Record<Suit, number> = {
    spades: 0,
    hearts: 0,
    diamonds: 0,
    clubs: 0,
  };

  for (const card of hand) {
    suitCounts[card.suit] += 1;
    if (card.suit === TRUMP_SUIT) {
      if (card.rank === 14) score += 1.0;
      else if (card.rank === 13) score += 0.85;
      else if (card.rank === 12) score += 0.65;
      else if (card.rank === 11) score += 0.45;
      else if (card.rank === 10) score += 0.25;
      else score += 0.12;
    } else {
      if (card.rank === 14) score += 0.85;
      else if (card.rank === 13) score += 0.45;
      else if (card.rank === 12) score += 0.15;
    }
  }

  // Extra trump length beyond 3 cards adds winning power.
  if (suitCounts.spades > 3) {
    score += (suitCounts.spades - 3) * 0.45;
  }

  // Voids/singletons in side suits add ruffing potential if holding enough spades.
  if (suitCounts.spades >= 3) {
    for (const suit of ['hearts', 'diamonds', 'clubs'] as const) {
      if (suitCounts[suit] === 0) score += 0.6;
      else if (suitCounts[suit] === 1) score += 0.3;
    }
  }

  return score;
}

function clampCall(value: number): number {
  return Math.max(MIN_CALL, Math.min(MAX_CALL, Math.round(value)));
}

/**
 * Chooses a valid call for a bot player, respecting:
 * - Minimum call (2) and maximum call (13)
 * - Ratchet rule (never lower than current locked call)
 * - If all 4 players have locked and table sum is still < 11, raises by +1 (up to 13).
 */
export function chooseBotCall(
  hand: readonly Card[],
  bidding: BiddingState,
  player: PlayerIndex,
): number {
  const current = bidding.calls[player].value;
  const estimate = clampCall(estimateHandStrength(hand));

  if (current === null) {
    return estimate;
  }

  // If already locked and table minimum hasn't been reached yet, bump by +1.
  if (allCallsLocked(bidding) && totalCalls(bidding) < MIN_TABLE_CALL) {
    return Math.min(MAX_CALL, current + 1);
  }

  return Math.max(current, estimate);
}

/**
 * Picks which bot should raise when all 4 calls are locked and the combined sum is < 11.
 * Chooses the bot with the highest (estimatedStrength - currentCall) headroom.
 * Returns null if no bot is eligible to raise (all at max call or no bots present).
 */
export function pickBotToRaise(state: MatchState): PlayerIndex | null {
  const bidding = state.currentRound.bidding;
  if (state.phase !== 'bidding' || bidding === null) return null;
  if (!allCallsLocked(bidding) || totalCalls(bidding) >= MIN_TABLE_CALL) return null;

  let bestPlayer: PlayerIndex | null = null;
  let bestHeadroom = -Infinity;

  for (let i = 0; i < 4; i++) {
    const p = i as PlayerIndex;
    if (state.players[p].type !== 'bot') continue;
    const current = bidding.calls[p].value;
    if (current === null || current >= MAX_CALL) continue;
    const headroom = estimateHandStrength(state.currentRound.hands[p]) - current;
    if (headroom > bestHeadroom) {
      bestHeadroom = headroom;
      bestPlayer = p;
    }
  }

  return bestPlayer;
}

function compareCardStrength(a: Card, b: Card): number {
  const aTrump = a.suit === TRUMP_SUIT ? 1 : 0;
  const bTrump = b.suit === TRUMP_SUIT ? 1 : 0;
  if (aTrump !== bTrump) return aTrump - bTrump;
  return a.rank - b.rank;
}

function shouldTryToWinTrick(context?: BotPlayContext): boolean {
  if (!context) return true;
  if (context.roundKind === 'round1' || context.call == null || context.tricksWon == null) {
    return true;
  }
  // Calls 7+ have no over-call penalty.
  if (context.call >= 7) return true;
  // Ultimate Round rewards exact call.
  if (context.roundKind === 'ultimate') {
    return context.tricksWon < context.call;
  }
  // Standard Round 2+ calls 2–6: avoid hitting double your call (2 * call).
  return context.tricksWon < context.call * 2 - 1;
}

/**
 * Chooses a legal card for a bot player during trick play.
 * Always returns a card from `getLegalCards(hand, trick)`.
 */
export function chooseBotCard(
  hand: readonly Card[],
  trick: Trick | null,
  player: PlayerIndex,
  context?: BotPlayContext,
): Card {
  const legal = getLegalCards(hand, trick);
  if (legal.length === 0) {
    throw new Error(`Player ${player} has no legal cards to play`);
  }
  if (legal.length === 1) {
    return legal[0]!;
  }

  const wantToWin = shouldTryToWinTrick(context);
  const sortedAsc = [...legal].sort(compareCardStrength);

  // Leading the trick
  if (trick === null || trick.plays.length === 0) {
    if (wantToWin) {
      // Lead highest non-trump winner if available, else lowest card.
      const nonTrump = sortedAsc.filter((c) => c.suit !== TRUMP_SUIT);
      const topNonTrump = nonTrump[nonTrump.length - 1];
      if (topNonTrump && topNonTrump.rank >= 13) {
        return topNonTrump;
      }
      return sortedAsc[0]!;
    }
    // Trying not to win: lead lowest non-trump if available, else lowest card.
    const lowNonTrump = sortedAsc.find((c) => c.suit !== TRUMP_SUIT);
    return lowNonTrump ?? sortedAsc[0]!;
  }

  // Following / trump / discard
  const winningCards: Card[] = [];
  const losingCards: Card[] = [];
  for (const card of legal) {
    const simulated: Trick = {
      leader: trick.leader,
      plays: [...trick.plays, { player, card }],
    };
    if (determineTrickWinner(simulated) === player) {
      winningCards.push(card);
    } else {
      losingCards.push(card);
    }
  }

  if (wantToWin) {
    if (winningCards.length > 0) {
      // Win as cheaply as possible.
      winningCards.sort(compareCardStrength);
      return winningCards[0]!;
    }
    // Cannot win: dump lowest card.
    return sortedAsc[0]!;
  }

  // Avoiding over-tricks: shed highest losing card if possible, else lowest winning card.
  if (losingCards.length > 0) {
    losingCards.sort(compareCardStrength);
    return losingCards[losingCards.length - 1]!;
  }
  winningCards.sort(compareCardStrength);
  return winningCards[0]!;
}
