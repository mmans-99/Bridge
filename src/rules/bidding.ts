import { TRICKS_PER_ROUND } from './cards.ts';
import type { BiddingState, CallEntry, PlayerIndex, Tuple4 } from './types.ts';

export const MIN_CALL = 2;
export const MAX_CALL = TRICKS_PER_ROUND;
export const MIN_TABLE_CALL = 11;

export function createBiddingState(): BiddingState {
  const empty: CallEntry = { value: null, locked: false };
  return {
    calls: [empty, empty, empty, empty],
    started: false,
  };
}

/** Combined total of all currently submitted calls (0 for players who haven't called yet). */
export function totalCalls(state: BiddingState): number {
  let sum = 0;
  for (const entry of state.calls) {
    sum += entry.value ?? 0;
  }
  return sum;
}

/** True if all 4 players have submitted and locked a call. */
export function allCallsLocked(state: BiddingState): boolean {
  return state.calls.every((entry) => entry.locked && entry.value !== null);
}

/** True when all 4 calls are locked and the combined total meets the table minimum (11+). */
export function canStartRound(state: BiddingState): boolean {
  return !state.started && allCallsLocked(state) && totalCalls(state) >= MIN_TABLE_CALL;
}

/**
 * Validates whether a player may submit/raise to `newCall`.
 * - Free-for-all order: any player can raise at any time before round start.
 * - Individual minimum: 2; maximum: 13.
 * - Ratchet rule: once sent/locked, calls can only stay the same or go up.
 */
export function canSubmitCall(state: BiddingState, player: PlayerIndex, newCall: number): boolean {
  if (state.started) return false;
  if (!Number.isInteger(newCall) || newCall < MIN_CALL || newCall > MAX_CALL) return false;
  const current = state.calls[player].value;
  if (current !== null && newCall < current) return false;
  return true;
}

/**
 * Submits (or raises) a player's call and locks it immediately on send.
 * Throws if the call violates bidding rules.
 */
export function submitCall(state: BiddingState, player: PlayerIndex, newCall: number): BiddingState {
  if (!canSubmitCall(state, player, newCall)) {
    const current = state.calls[player].value;
    throw new Error(
      `Invalid call ${newCall} for player ${player} (current: ${current ?? 'none'}, started: ${state.started})`,
    );
  }
  const next: [CallEntry, CallEntry, CallEntry, CallEntry] = [
    state.calls[0],
    state.calls[1],
    state.calls[2],
    state.calls[3],
  ];
  next[player] = { value: newCall, locked: true };
  return {
    calls: next,
    started: false,
  };
}

/**
 * Locks bidding and starts play once all 4 players have locked calls summing to 11+.
 */
export function startRoundBidding(state: BiddingState): BiddingState {
  if (!canStartRound(state)) {
    throw new Error(
      `Cannot start round: locked=${allCallsLocked(state)}, total=${totalCalls(state)}, required>=${MIN_TABLE_CALL}`,
    );
  }
  return {
    calls: state.calls,
    started: true,
  };
}
