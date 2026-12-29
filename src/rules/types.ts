/**
 * Core types for Call Bridge's pure rules engine.
 * Zero DOM, storage, network, or Math.random dependencies.
 */

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

/** Numeric rank value: 2..14 where J=11, Q=12, K=13, A=14. */
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  readonly suit: Suit;
  readonly rank: Rank;
}

export type PlayerIndex = 0 | 1 | 2 | 3;

export type Tuple4<T> = readonly [T, T, T, T];

/** Deterministic or crypto random float generator returning [0, 1). */
export type Rng = () => number;

export interface DealResult {
  readonly hands: Tuple4<Card[]>;
  readonly redeals: number;
}

export interface CallEntry {
  readonly value: number | null;
  readonly locked: boolean;
}

export interface BiddingState {
  readonly calls: Tuple4<CallEntry>;
  readonly started: boolean;
}

export interface TrickPlay {
  readonly player: PlayerIndex;
  readonly card: Card;
}

export interface Trick {
  readonly leader: PlayerIndex;
  readonly plays: readonly TrickPlay[];
}

export type RoundKind = 'round1' | 'standard' | 'ultimate';

export interface RoundScoreResult {
  readonly kind: RoundKind;
  readonly deltas: Tuple4<number>;
  /** Exact-call winners (players where tricks === call); relevant for Ultimate Round. */
  readonly exactWinners: readonly PlayerIndex[];
}

export type UltimateOutcome =
  | { readonly status: 'winner'; readonly winner: PlayerIndex }
  | { readonly status: 'replay'; readonly exactWinners: readonly PlayerIndex[] };

export type MatchOutcome =
  | { readonly status: 'ongoing' }
  | { readonly status: 'winner'; readonly winner: PlayerIndex }
  | { readonly status: 'ultimate'; readonly tiedPlayers: readonly PlayerIndex[] };
