import assert from 'node:assert/strict';
import test from 'node:test';
import {
  determineTrickWinner,
  getLegalCards,
  isLegalPlay,
  type Card,
  type Trick,
} from '../../src/rules/index.ts';

function c(suit: Card['suit'], rank: Card['rank']): Card {
  return { suit, rank };
}

test('leader may play any card', () => {
  const hand = [c('hearts', 10), c('spades', 2), c('clubs', 14)];
  assert.equal(getLegalCards(hand, null).length, 3);
  assert.equal(getLegalCards(hand, { leader: 0, plays: [] }).length, 3);
});

test('must follow led suit when able', () => {
  const hand = [c('hearts', 10), c('hearts', 3), c('spades', 14), c('clubs', 2)];
  const trick: Trick = {
    leader: 0,
    plays: [{ player: 0, card: c('hearts', 12) }],
  };
  const legal = getLegalCards(hand, trick);
  assert.equal(legal.length, 2);
  assert.ok(legal.every((card) => card.suit === 'hearts'));
  assert.equal(isLegalPlay(hand, c('spades', 14), trick), false);
});

test('forced trump: void in led suit with spades must play a spade', () => {
  const hand = [c('spades', 5), c('spades', 12), c('clubs', 14), c('diamonds', 9)];
  const trick: Trick = {
    leader: 0,
    plays: [{ player: 0, card: c('hearts', 14) }],
  };
  const legal = getLegalCards(hand, trick);
  assert.equal(legal.length, 2);
  assert.ok(legal.every((card) => card.suit === 'spades'));
  assert.equal(isLegalPlay(hand, c('clubs', 14), trick), false);
});

test('off-suit discard allowed when void in both led suit and spades', () => {
  const hand = [c('clubs', 14), c('diamonds', 2)];
  const trick: Trick = {
    leader: 0,
    plays: [{ player: 0, card: c('hearts', 7) }],
  };
  assert.equal(getLegalCards(hand, trick).length, 2);
  assert.equal(isLegalPlay(hand, c('clubs', 14), trick), true);
});

test('determineTrickWinner picks highest spade, else highest led suit; discards never win', () => {
  // No spades played: off-suit Ace of clubs cannot beat 7 of hearts.
  const noTrump: Trick = {
    leader: 0,
    plays: [
      { player: 0, card: c('hearts', 7) },
      { player: 1, card: c('clubs', 14) },
      { player: 2, card: c('hearts', 11) },
      { player: 3, card: c('diamonds', 13) },
    ],
  };
  assert.equal(determineTrickWinner(noTrump), 2);

  // Spade 2 beats Ace of led suit.
  const lowTrump: Trick = {
    leader: 0,
    plays: [
      { player: 0, card: c('hearts', 14) },
      { player: 1, card: c('spades', 2) },
      { player: 2, card: c('hearts', 13) },
      { player: 3, card: c('clubs', 14) },
    ],
  };
  assert.equal(determineTrickWinner(lowTrump), 1);

  // Higher spade beats lower spade.
  const overTrump: Trick = {
    leader: 0,
    plays: [
      { player: 0, card: c('diamonds', 14) },
      { player: 1, card: c('spades', 4) },
      { player: 2, card: c('spades', 10) },
      { player: 3, card: c('spades', 9) },
    ],
  };
  assert.equal(determineTrickWinner(overTrump), 2);
});
