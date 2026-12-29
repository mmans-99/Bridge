import { TRUMP_SUIT, sameCard } from './cards.ts';
import type { Card, PlayerIndex, Trick } from './types.ts';

/**
 * Returns the legal cards a player may play given their hand and the current trick.
 * PROJECT.md section 3:
 * - Leading: may play any card in hand.
 * - Follow suit: must play the led suit if able.
 * - Forced trump: if void in led suit and holding at least 1 spade, must play a spade.
 * - Off-suit discard: if void in both led suit and spades, may play any card.
 */
export function getLegalCards(hand: readonly Card[], trick: Trick | null): Card[] {
  if (!trick || trick.plays.length === 0) {
    return [...hand];
  }
  const ledSuit = trick.plays[0]!.card.suit;
  const followSuit = hand.filter((c) => c.suit === ledSuit);
  if (followSuit.length > 0) {
    return followSuit;
  }
  const trumps = hand.filter((c) => c.suit === TRUMP_SUIT);
  if (trumps.length > 0) {
    return trumps;
  }
  return [...hand];
}

/** True if playing `card` from `hand` is legal for `trick`. */
export function isLegalPlay(hand: readonly Card[], card: Card, trick: Trick | null): boolean {
  return getLegalCards(hand, trick).some((c) => sameCard(c, card));
}

/**
 * Determines the winner of a trick (highest spade if any played; otherwise
 * highest card of the led suit). Off-suit discards can never win.
 */
export function determineTrickWinner(trick: Trick): PlayerIndex {
  if (trick.plays.length === 0) {
    throw new Error('Cannot determine winner of an empty trick');
  }
  const ledSuit = trick.plays[0]!.card.suit;
  let winningPlay = trick.plays[0]!;

  for (let i = 1; i < trick.plays.length; i++) {
    const candidate = trick.plays[i]!;
    const currentCard = winningPlay.card;
    const nextCard = candidate.card;

    if (nextCard.suit === TRUMP_SUIT && currentCard.suit !== TRUMP_SUIT) {
      winningPlay = candidate;
    } else if (nextCard.suit === currentCard.suit && nextCard.rank > currentCard.rank) {
      winningPlay = candidate;
    } else if (currentCard.suit !== TRUMP_SUIT && nextCard.suit === ledSuit && currentCard.suit !== ledSuit) {
      winningPlay = candidate;
    }
  }

  return winningPlay.player;
}
