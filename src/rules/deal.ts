import { CARDS_PER_HAND, PLAYER_COUNT, TRUMP_SUIT, createDeck, isHonour, sortHand } from './cards.ts';
import type { Card, DealResult, Rng, Tuple4 } from './types.ts';

/**
 * Deterministic PRNG (Mulberry32) for tests and reproducible simulations.
 */
export function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** In-place Fisher-Yates shuffle returning a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]!;
    out[i] = out[j]!;
    out[j] = tmp;
  }
  return out;
}

/**
 * Call Bridge valid hand rule (PROJECT.md section 1):
 * - Must hold at least 1 spade
 * - Must hold at least 1 Ace or picture card (A, K, Q, or J)
 * - Voids in other suits are allowed.
 */
export function isValidHand(hand: readonly Card[]): boolean {
  if (hand.length !== CARDS_PER_HAND) return false;
  let hasSpade = false;
  let hasHonour = false;
  for (const card of hand) {
    if (card.suit === TRUMP_SUIT) hasSpade = true;
    if (isHonour(card)) hasHonour = true;
    if (hasSpade && hasHonour) return true;
  }
  return false;
}

/** True only if all 4 players have valid hands. */
export function isValidDeal(hands: Tuple4<readonly Card[]>): boolean {
  return hands.every((hand) => isValidHand(hand));
}

/**
 * Deals a fresh 52-card deck evenly (13 cards each) and automatically redeals
 * for all 4 players until every hand satisfies isValidHand().
 */
export function dealValidHands(rng: Rng, maxAttempts = 1000): DealResult {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const deck = shuffle(createDeck(), rng);
    const hands: Tuple4<Card[]> = [
      sortHand(deck.slice(0, CARDS_PER_HAND)),
      sortHand(deck.slice(CARDS_PER_HAND, CARDS_PER_HAND * 2)),
      sortHand(deck.slice(CARDS_PER_HAND * 2, CARDS_PER_HAND * 3)),
      sortHand(deck.slice(CARDS_PER_HAND * 3, CARDS_PER_HAND * PLAYER_COUNT)),
    ];
    if (isValidDeal(hands)) {
      return { hands, redeals: attempt };
    }
  }
  throw new Error(`Failed to deal valid hands after ${maxAttempts} attempts`);
}
