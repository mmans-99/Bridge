import { cardKey, rankLabel } from '../rules/index.ts';
import type { Card, Suit } from '../rules/index.ts';
import type { ThemeId } from './settings.ts';

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_NAME: Record<Suit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  clubs: 'Clubs',
};

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function formatCardLabel(card: Card): string {
  return `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;
}

export function cardImageUrl(card: Card, theme: ThemeId): string {
  return `./cards/${theme}/${cardKey(card)}.webp`;
}

export function cardBackUrl(theme: ThemeId): string {
  return `./cards/${theme}/back.webp`;
}

export interface RenderCardOptions {
  theme: ThemeId;
  interactive?: boolean;
  legal?: boolean;
  selected?: boolean;
  trumpHint?: boolean;
  size?: 'hand' | 'trick' | 'mini';
  onClick?: () => void;
}

/**
 * Renders a themed playing card element using `cards/<theme>/<suit>-<rank>.webp`,
 * falling back gracefully to a crisp drawn face if an image fails to load.
 */
export function renderCardEl(card: Card, opts: RenderCardOptions): HTMLElement {
  const el = opts.interactive ? document.createElement('button') : document.createElement('div');
  if (el instanceof HTMLButtonElement) {
    el.type = 'button';
    el.disabled = opts.legal === false;
  }

  const sizeClass = opts.size ? `cb-card--${opts.size}` : 'cb-card--hand';
  el.className = [
    'cb-card',
    sizeClass,
    isRedSuit(card.suit) ? 'cb-card--red' : 'cb-card--black',
    opts.legal === false ? 'cb-card--illegal' : '',
    opts.legal === true && opts.interactive ? 'cb-card--legal' : '',
    opts.selected ? 'cb-card--selected' : '',
    opts.trumpHint ? 'cb-card--trump' : '',
  ]
    .filter(Boolean)
    .join(' ');

  el.setAttribute('aria-label', `${rankLabel(card.rank)} of ${SUIT_NAME[card.suit]}`);
  el.dataset.card = cardKey(card);

  const img = document.createElement('img');
  img.className = 'cb-card-img';
  img.src = cardImageUrl(card, opts.theme);
  img.alt = '';
  img.draggable = false;
  img.loading = 'eager';
  img.decoding = 'async';

  img.addEventListener('error', () => {
    img.remove();
    el.classList.add('cb-card--fallback');
    const corner = document.createElement('span');
    corner.className = 'cb-card-corner';
    corner.textContent = `${rankLabel(card.rank)}\n${SUIT_SYMBOL[card.suit]}`;
    const center = document.createElement('span');
    center.className = 'cb-card-center';
    center.textContent = SUIT_SYMBOL[card.suit];
    el.append(corner, center);
  });

  el.appendChild(img);

  if (opts.onClick && opts.legal !== false) {
    el.addEventListener('click', opts.onClick);
  }

  return el;
}

export function renderCardBackEl(theme: ThemeId, size: 'mini' | 'trick' = 'mini'): HTMLElement {
  const el = document.createElement('div');
  el.className = `cb-card-back cb-card-back--${size}`;
  const img = document.createElement('img');
  img.src = cardBackUrl(theme);
  img.alt = '';
  img.draggable = false;
  img.addEventListener('error', () => img.remove());
  el.appendChild(img);
  return el;
}
