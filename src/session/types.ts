import type {
  BiddingState,
  Card,
  MatchOutcome,
  PlayerIndex,
  RoundKind,
  RoundScoreResult,
  Trick,
  Tuple4,
  UltimateOutcome,
} from '../rules/index.ts';

export type PlayerType = 'human' | 'bot';

export interface PlayerConfig {
  readonly index: PlayerIndex;
  readonly name: string;
  readonly type: PlayerType;
}

export type MatchPhase = 'bidding' | 'playing' | 'round_summary' | 'finished';

export interface CompletedRound {
  readonly roundNumber: number;
  readonly kind: RoundKind;
  readonly dealer: PlayerIndex;
  readonly redeals: number;
  readonly calls: Tuple4<number> | null;
  readonly tricksWon: Tuple4<number>;
  readonly deltas: Tuple4<number>;
  readonly scoresAfter: Tuple4<number>;
  readonly exactWinners: readonly PlayerIndex[];
}

export interface CurrentRoundState {
  readonly roundNumber: number;
  readonly kind: RoundKind;
  readonly dealer: PlayerIndex;
  readonly redeals: number;
  readonly hands: Tuple4<Card[]>;
  readonly bidding: BiddingState | null;
  readonly currentTrick: Trick | null;
  readonly completedTricks: readonly Trick[];
  readonly tricksWon: Tuple4<number>;
  readonly turn: PlayerIndex;
  readonly lastScore: RoundScoreResult | null;
}

export interface MatchState {
  readonly version: 1;
  readonly players: Tuple4<PlayerConfig>;
  readonly targetScore: number | null;
  readonly scores: Tuple4<number>;
  readonly phase: MatchPhase;
  readonly inUltimate: boolean;
  readonly roundNumber: number;
  readonly dealer: PlayerIndex;
  readonly currentRound: CurrentRoundState;
  readonly history: readonly CompletedRound[];
  readonly outcome: MatchOutcome;
  readonly ultimateOutcome: UltimateOutcome | null;
}

export interface CreateMatchOptions {
  readonly players?: Tuple4<PlayerConfig>;
  readonly dealer?: PlayerIndex;
  readonly targetScore?: number | null;
}
