import type { Card, Rank, Suit } from './types.ts';

export const TRUMP_SUIT: Suit = 'spades';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const PLAYER_COUNT = 4;
export const CARDS_PER_HAND = 13;
export const TRICKS_PER_ROUND = 13;

/** Creates a fresh, ordered 52-card standard deck. */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  return deck;
}

/** True if the card is an Ace or picture card (J, Q, K, A). */
export function isHonour(card: Card): boolean {
  return card.rank >= 11;
}

/** True if two cards have the exact same suit and rank. */
export function sameCard(a: Card, b: Card): boolean {
  return a.suit === b.suit && a.rank === b.rank;
}

/** Stable string key for a card (matches pubby asset naming: e.g. "spades-14"). */
export function cardKey(card: Card): string {
  return `${card.suit}-${card.rank}`;
}

/** Short display label for a rank. */
export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 11: return 'J';
    case 12: return 'Q';
    case 13: return 'K';
    case 14: return 'A';
    default: return String(rank);
  }
}

/** Sorts cards by suit (spades, hearts, diamonds, clubs) then descending rank. */
export function sortHand(hand: readonly Card[]): Card[] {
  const suitOrder: Record<Suit, number> = {
    spades: 0,
    hearts: 1,
    diamonds: 2,
    clubs: 3,
  };
  return [...hand].sort((a, b) => {
    const suitDiff = suitOrder[a.suit] - suitOrder[b.suit];
    return suitDiff !== 0 ? suitDiff : b.rank - a.rank;
  });
}

/** Next player clockwise (to the left). */
export function nextPlayer(player: 0 | 1 | 2 | 3): 0 | 1 | 2 | 3 {
  return ((player + 1) % PLAYER_COUNT) as 0 | 1 | 2 | 3;
}
