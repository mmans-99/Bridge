import type {
  MatchOutcome,
  PlayerIndex,
  RoundKind,
  RoundScoreResult,
  Tuple4,
  UltimateOutcome,
} from './types.ts';

/**
 * Computes a single player's round score delta for Round 2+ (or Ultimate Round).
 * PROJECT.md section 4:
 * - Calls 2–6:
 *   - tricks < call: -call (missed)
 *   - call <= tricks <= (2 * call) - 1: +call (safe/made)
 *   - tricks >= 2 * call: -call (double-call penalty; NOT -2 * call)
 * - Calls 7+:
 *   - tricks >= call: +(2 * call) (double points, no over-call penalty)
 *   - tricks < call: -call (missed; NOT doubled)
 */
export function scoreCalledPlayer(call: number, tricks: number): number {
  if (call >= 7) {
    return tricks >= call ? call * 2 : -call;
  }
  if (tricks < call) {
    return -call;
  }
  if (tricks >= call * 2) {
    return -call;
  }
  return call;
}

/**
 * Scores an entire round for all 4 players.
 * - Round 1: +1 point per trick collected (calls ignored / null).
 * - Round 2+ / Ultimate Round: calls required for all 4 players.
 */
export function scoreRound(
  kind: RoundKind,
  tricks: Tuple4<number>,
  calls: Tuple4<number> | null,
): RoundScoreResult {
  if (kind === 'round1') {
    return {
      kind,
      deltas: [tricks[0], tricks[1], tricks[2], tricks[3]],
      exactWinners: [],
    };
  }
  if (!calls) {
    throw new Error(`Calls are required to score a "${kind}" round`);
  }
  const deltas: [number, number, number, number] = [0, 0, 0, 0];
  const exactWinners: PlayerIndex[] = [];
  for (let i = 0; i < 4; i++) {
    const p = i as PlayerIndex;
    deltas[p] = scoreCalledPlayer(calls[p], tricks[p]);
    if (tricks[p] === calls[p]) {
      exactWinners.push(p);
    }
  }
  return { kind, deltas, exactWinners };
}

/**
 * Evaluates Ultimate Round outcome (PROJECT.md section 5):
 * - Win: exactly 1 player gets tricks === call.
 * - Replay: 0 or 2+ exact winners triggers another Ultimate Round.
 */
export function evaluateUltimateRound(
  calls: Tuple4<number>,
  tricks: Tuple4<number>,
): UltimateOutcome {
  const exactWinners: PlayerIndex[] = [];
  for (let i = 0; i < 4; i++) {
    const p = i as PlayerIndex;
    if (tricks[p] === calls[p]) {
      exactWinners.push(p);
    }
  }
  if (exactWinners.length === 1) {
    return { status: 'winner', winner: exactWinners[0]! };
  }
  return { status: 'replay', exactWinners };
}

/**
 * Checks whether a standard match has reached its target score after a round.
 * PROJECT.md section 5 & 6:
 * - If targetScore is null, keep playing.
 * - If exactly 1 player is >= targetScore, they win.
 * - If 2+ players reach targetScore in the same round, proceed to Ultimate Round.
 */
export function evaluateMatchOutcome(
  scores: Tuple4<number>,
  targetScore: number | null,
): MatchOutcome {
  if (targetScore === null) {
    return { status: 'ongoing' };
  }
  const reached: PlayerIndex[] = [];
  for (let i = 0; i < 4; i++) {
    const p = i as PlayerIndex;
    if (scores[p] >= targetScore) {
      reached.push(p);
    }
  }
  if (reached.length === 0) {
    return { status: 'ongoing' };
  }
  if (reached.length === 1) {
    return { status: 'winner', winner: reached[0]! };
  }
  return { status: 'ultimate', tiedPlayers: reached };
}
