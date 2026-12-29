import { RANKS, SUITS } from '../rules/index.ts';
import type { Card, PlayerIndex, Rank, RoundKind, Suit } from '../rules/index.ts';
import type { MatchPhase, MatchState } from './types.ts';

const VALID_PHASES: readonly MatchPhase[] = ['bidding', 'playing', 'round_summary', 'finished'];
const VALID_ROUND_KINDS: readonly RoundKind[] = ['round1', 'standard', 'ultimate'];

function isPlayerIndex(value: unknown): value is PlayerIndex {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function isTuple4(value: unknown): value is [unknown, unknown, unknown, unknown] {
  return Array.isArray(value) && value.length === 4;
}

function isCard(value: unknown): value is Card {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.suit === 'string' &&
    SUITS.includes(record.suit as Suit) &&
    typeof record.rank === 'number' &&
    RANKS.includes(record.rank as Rank)
  );
}

function assertValidMatchState(value: unknown): asserts value is MatchState {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Invalid match save: root value must be an object');
  }
  const s = value as Record<string, unknown>;
  if (s.version !== 1) {
    throw new Error(`Unsupported match save version: ${String(s.version)}`);
  }
  if (!isTuple4(s.players)) {
    throw new Error('Invalid match save: players must have 4 entries');
  }
  for (const p of s.players) {
    if (typeof p !== 'object' || p === null) {
      throw new Error('Invalid match save: player entry must be an object');
    }
    const pr = p as Record<string, unknown>;
    if (!isPlayerIndex(pr.index) || typeof pr.name !== 'string' || (pr.type !== 'human' && pr.type !== 'bot')) {
      throw new Error('Invalid match save: malformed player entry');
    }
  }
  if (s.targetScore !== null && (typeof s.targetScore !== 'number' || !Number.isInteger(s.targetScore) || s.targetScore <= 0)) {
    throw new Error('Invalid match save: targetScore must be a positive integer or null');
  }
  if (!isTuple4(s.scores) || !s.scores.every((n) => typeof n === 'number' && Number.isFinite(n))) {
    throw new Error('Invalid match save: scores must be 4 finite numbers');
  }
  if (typeof s.phase !== 'string' || !VALID_PHASES.includes(s.phase as MatchPhase)) {
    throw new Error(`Invalid match save: unknown phase "${String(s.phase)}"`);
  }
  if (typeof s.inUltimate !== 'boolean') {
    throw new Error('Invalid match save: inUltimate must be a boolean');
  }
  if (typeof s.roundNumber !== 'number' || !Number.isInteger(s.roundNumber) || s.roundNumber < 1) {
    throw new Error('Invalid match save: roundNumber must be a positive integer');
  }
  if (!isPlayerIndex(s.dealer)) {
    throw new Error('Invalid match save: invalid dealer index');
  }
  if (!Array.isArray(s.history)) {
    throw new Error('Invalid match save: history must be an array');
  }
  if (typeof s.currentRound !== 'object' || s.currentRound === null) {
    throw new Error('Invalid match save: currentRound must be an object');
  }
  const cr = s.currentRound as Record<string, unknown>;
  if (typeof cr.kind !== 'string' || !VALID_ROUND_KINDS.includes(cr.kind as RoundKind)) {
    throw new Error(`Invalid match save: invalid currentRound.kind "${String(cr.kind)}"`);
  }
  if (!isPlayerIndex(cr.turn) || !isPlayerIndex(cr.dealer)) {
    throw new Error('Invalid match save: invalid currentRound player indices');
  }
  if (!isTuple4(cr.hands)) {
    throw new Error('Invalid match save: currentRound.hands must have 4 entries');
  }
  for (const hand of cr.hands) {
    if (!Array.isArray(hand) || !hand.every(isCard)) {
      throw new Error('Invalid match save: invalid card in hand');
    }
  }
  if (!isTuple4(cr.tricksWon) || !cr.tricksWon.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0)) {
    throw new Error('Invalid match save: invalid currentRound.tricksWon');
  }
  if (!Array.isArray(cr.completedTricks)) {
    throw new Error('Invalid match save: currentRound.completedTricks must be an array');
  }
}

/**
 * Serializes a MatchState into a JSON string for saving/restoring.
 * Pure helper with no direct localStorage/DOM coupling.
 */
export function serializeMatch(state: MatchState): string {
  return JSON.stringify(state);
}

/**
 * Parses and validates a serialized MatchState JSON string.
 * Throws a descriptive Error if the JSON is malformed or fails schema validation.
 */
export function deserializeMatch(raw: string): MatchState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid match save JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  assertValidMatchState(parsed);
  return parsed;
}
