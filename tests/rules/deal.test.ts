import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CARDS_PER_HAND,
  cardKey,
  createDeck,
  dealValidHands,
  isValidDeal,
  isValidHand,
  seededRng,
  type Card,
} from '../../src/rules/index.ts';

function c(suit: Card['suit'], rank: Card['rank']): Card {
  return { suit, rank };
}

test('createDeck produces 52 unique cards', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52);
  const keys = new Set(deck.map(cardKey));
  assert.equal(keys.size, 52);
});

test('isValidHand requires at least 1 spade and 1 Ace/picture card', () => {
  // Valid: has spade (2S) and honour (AH), void in clubs/diamonds allowed.
  const valid: Card[] = [
    c('spades', 2),
    c('hearts', 14),
    c('hearts', 10),
    c('hearts', 9),
    c('hearts', 8),
    c('hearts', 7),
    c('hearts', 6),
    c('hearts', 5),
    c('hearts', 4),
    c('hearts', 3),
    c('hearts', 2),
    c('hearts', 11),
    c('hearts', 12),
  ];
  assert.equal(isValidHand(valid), true);

  // Invalid: no spade.
  const noSpade: Card[] = valid.map((card, i) => (i === 0 ? c('diamonds', 2) : card));
  assert.equal(isValidHand(noSpade), false);

  // Invalid: has spades, but no A/K/Q/J.
  const noHonour: Card[] = [
    c('spades', 2),
    c('spades', 3),
    c('spades', 4),
    c('spades', 5),
    c('hearts', 2),
    c('hearts', 3),
    c('hearts', 4),
    c('hearts', 5),
    c('diamonds', 6),
    c('diamonds', 7),
    c('clubs', 8),
    c('clubs', 9),
    c('clubs', 10),
  ];
  assert.equal(isValidHand(noHonour), false);

  // Valid: honour IS a spade (JS alone satisfies both conditions).
  const spadeHonour: Card[] = [c('spades', 11), ...noHonour.slice(1)];
  assert.equal(isValidHand(spadeHonour), true);

  // Invalid: wrong hand size.
  assert.equal(isValidHand(valid.slice(0, 12)), false);
});

test('dealValidHands deals 4 valid 13-card hands with no duplicates', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const result = dealValidHands(seededRng(seed));
    assert.equal(isValidDeal(result.hands), true);
    const seen = new Set<string>();
    for (const hand of result.hands) {
      assert.equal(hand.length, CARDS_PER_HAND);
      for (const card of hand) {
        seen.add(cardKey(card));
      }
    }
    assert.equal(seen.size, 52);
    assert.ok(result.redeals >= 0);
  }
});
