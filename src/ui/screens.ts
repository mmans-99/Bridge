import { MUSIC_PACKS } from '../audio/index.ts';
import type { MusicPack } from '../audio/index.ts';
import { getLegalCards, TRUMP_SUIT } from '../rules/index.ts';
import type { Card, PlayerIndex, Suit, Trick } from '../rules/index.ts';
import type { MatchState } from '../session/index.ts';
import { SUIT_NAME, SUIT_SYMBOL } from './cards.ts';
import { MUSIC_PACK_LABELS, THEME_OPTIONS } from './settings.ts';
import type { AppSettings, ThemeId } from './settings.ts';

export type MoveGuidance = {
  kind: 'lead' | 'follow' | 'forced-trump' | 'discard';
  label: string;
  suit?: Suit;
};

/**
 * Returns user-facing guidance explaining why the legal cards are highlighted.
 */
export function getMoveGuidance(hand: readonly Card[], trick: Trick | null): MoveGuidance {
  if (!trick || trick.plays.length === 0) {
    return { kind: 'lead', label: 'Your lead — play any card' };
  }
  const ledSuit = trick.plays[0]!.card.suit;
  const legal = getLegalCards(hand, trick);
  const canFollow = legal.every((c) => c.suit === ledSuit);
  if (canFollow) {
    return {
      kind: 'follow',
      suit: ledSuit,
      label: `Follow ${SUIT_SYMBOL[ledSuit]} ${SUIT_NAME[ledSuit]}`,
    };
  }
  const forcedTrump = legal.every((c) => c.suit === TRUMP_SUIT);
  if (forcedTrump) {
    return {
      kind: 'forced-trump',
      suit: TRUMP_SUIT,
      label: `Void in ${SUIT_SYMBOL[ledSuit]} — Forced trump (${SUIT_SYMBOL.spades} Spades)`,
    };
  }
  return {
    kind: 'discard',
    suit: ledSuit,
    label: `Void in ${SUIT_SYMBOL[ledSuit]} & ${SUIT_SYMBOL.spades} — Discard any card`,
  };
}

export function roundBadgeLabel(state: MatchState): string {
  if (state.currentRound.kind === 'round1') return 'Round 1 · No Calling';
  if (state.currentRound.kind === 'ultimate') return `Ultimate Round ${state.roundNumber}`;
  return `Round ${state.roundNumber}`;
}

export function scoreStatusLabel(
  kind: MatchState['currentRound']['kind'],
  call: number | null,
  tricks: number,
): { text: string; tone: 'good' | 'bad' | 'exact' | 'neutral' } {
  if (kind === 'round1' || call === null) {
    return { text: `+${tricks}`, tone: 'neutral' };
  }
  if (kind === 'ultimate') {
    return tricks === call
      ? { text: 'EXACT!', tone: 'exact' }
      : { text: 'Missed', tone: 'bad' };
  }
  if (tricks < call) {
    return { text: 'Missed', tone: 'bad' };
  }
  if (call >= 7) {
    return { text: '7+ Bonus!', tone: 'good' };
  }
  if (tricks >= call * 2) {
    return { text: 'Double! (-call)', tone: 'bad' };
  }
  if (tricks === call) {
    return { text: 'Exact', tone: 'good' };
  }
  return { text: 'Made', tone: 'good' };
}

export function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : `${delta}`;
}

export function seatPositionClass(player: PlayerIndex): string {
  switch (player) {
    case 0: return 'cb-seat--bottom';
    case 1: return 'cb-seat--left';
    case 2: return 'cb-seat--top';
    case 3: return 'cb-seat--right';
  }
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createSheetModal(title: string, onClose: () => void): {
  overlay: HTMLElement;
  body: HTMLElement;
} {
  const overlay = el('div', 'cb-modal-overlay');
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) onClose();
  });

  const sheet = el('div', 'cb-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);

  const header = el('div', 'cb-sheet-header');
  header.appendChild(el('h2', 'cb-sheet-title', title));
  const closeBtn = el('button', 'cb-btn cb-btn--ghost cb-btn--icon', '✕');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.addEventListener('click', onClose);
  header.appendChild(closeBtn);

  const body = el('div', 'cb-sheet-body');
  sheet.append(header, body);
  overlay.appendChild(sheet);
  return { overlay, body };
}

export function buildRulesContent(): HTMLElement {
  const wrap = el('div', 'cb-rules');
  const sections: [string, string[]][] = [
    [
      'Setup & Deal',
      [
        '4 players, individual scoring. 13 cards each from a standard 52-card deck.',
        'Every hand must have at least 1 Spade and at least 1 Ace or picture card (A/K/Q/J). Otherwise all 4 hands are redealt.',
        'Dealer rotates left each round. Player to the dealer’s left leads trick 1.',
      ],
    ],
    [
      'Calling (Round 2+)',
      [
        'Round 1 has no calling (+1 point per trick).',
        'Round 2+: minimum call is 2, max is 13. Any player may call or raise in any order.',
        'Ratchet rule: once sent, a call locks immediately and can only stay the same or go up.',
        'Combined table calls must reach at least 11 before the round can start.',
      ],
    ],
    [
      'Tricks & Forced Trump',
      [
        'Spades (♠) are always trump. Must follow the led suit if able.',
        'If void in the led suit and holding a spade, you must play a spade.',
        'If void in both led suit and spades, discard any card (it cannot win).',
      ],
    ],
    [
      'Scoring',
      [
        'Round 1: +1 per trick won.',
        'Calls 2–6: safe (+call) for call to (2×call − 1) tricks. Missed (< call): −call. Double penalty (≥ 2×call): −call.',
        'Calls 7+: made (≥ call) earns +(2×call) with no over-call penalty. Missed: −call.',
      ],
    ],
    [
      'Win & Ultimate Round',
      [
        'Target score is optional and adjustable between rounds.',
        'If 2+ players tie at/above target, an Ultimate Round begins: exactly 1 player hitting tricks == call wins. Otherwise replay!',
      ],
    ],
  ];

  for (const [heading, items] of sections) {
    const block = el('section', 'cb-rules-block');
    block.appendChild(el('h3', 'cb-rules-h', heading));
    const ul = el('ul', 'cb-rules-list');
    for (const item of items) {
      ul.appendChild(el('li', '', item));
    }
    block.appendChild(ul);
    wrap.appendChild(block);
  }
  return wrap;
}

export function buildSettingsContent(
  settings: AppSettings,
  onChange: (patch: Partial<AppSettings>) => void,
): HTMLElement {
  const wrap = el('div', 'cb-settings');

  // Player Name
  const nameField = el('label', 'cb-field');
  nameField.appendChild(el('span', 'cb-field-label', 'Your name'));
  const nameInput = el('input', 'cb-input');
  nameInput.type = 'text';
  nameInput.maxLength = 16;
  nameInput.value = settings.playerName;
  nameInput.addEventListener('change', () => {
    const clean = nameInput.value.trim().slice(0, 16) || 'You';
    nameInput.value = clean;
    onChange({ playerName: clean });
  });
  nameField.appendChild(nameInput);
  wrap.appendChild(nameField);

  // Theme selector
  const themeField = el('div', 'cb-field');
  themeField.appendChild(el('span', 'cb-field-label', 'Card & Table Theme'));
  const themeGrid = el('div', 'cb-chip-grid');
  for (const opt of THEME_OPTIONS) {
    const btn = el(
      'button',
      `cb-chip ${settings.theme === opt.id ? 'cb-chip--active' : ''}`,
      opt.label,
    );
    btn.type = 'button';
    btn.addEventListener('click', () => {
      onChange({ theme: opt.id as ThemeId });
      for (const child of Array.from(themeGrid.children)) {
        child.classList.toggle('cb-chip--active', child === btn);
      }
    });
    themeGrid.appendChild(btn);
  }
  themeField.appendChild(themeGrid);
  wrap.appendChild(themeField);

  // Audio toggles
  const audioRow = el('div', 'cb-toggle-row');
  const sfxBtn = el(
    'button',
    `cb-chip ${settings.sfxEnabled ? 'cb-chip--active' : ''}`,
    `SFX: ${settings.sfxEnabled ? 'On' : 'Off'}`,
  );
  sfxBtn.type = 'button';
  sfxBtn.addEventListener('click', () => {
    const next = !sfxBtn.classList.contains('cb-chip--active');
    sfxBtn.classList.toggle('cb-chip--active', next);
    sfxBtn.textContent = `SFX: ${next ? 'On' : 'Off'}`;
    onChange({ sfxEnabled: next });
  });

  const musicBtn = el(
    'button',
    `cb-chip ${settings.musicEnabled ? 'cb-chip--active' : ''}`,
    `Music: ${settings.musicEnabled ? 'On' : 'Off'}`,
  );
  musicBtn.type = 'button';
  musicBtn.addEventListener('click', () => {
    const next = !musicBtn.classList.contains('cb-chip--active');
    musicBtn.classList.toggle('cb-chip--active', next);
    musicBtn.textContent = `Music: ${next ? 'On' : 'Off'}`;
    onChange({ musicEnabled: next });
  });
  audioRow.append(sfxBtn, musicBtn);
  wrap.appendChild(audioRow);

  // Music pack
  const packField = el('div', 'cb-field');
  packField.appendChild(el('span', 'cb-field-label', 'Music Pack'));
  const packGrid = el('div', 'cb-chip-grid');
  for (const pack of MUSIC_PACKS) {
    const btn = el(
      'button',
      `cb-chip ${settings.musicPack === pack ? 'cb-chip--active' : ''}`,
      MUSIC_PACK_LABELS[pack],
    );
    btn.type = 'button';
    btn.addEventListener('click', () => {
      onChange({ musicPack: pack as MusicPack });
      for (const child of Array.from(packGrid.children)) {
        child.classList.toggle('cb-chip--active', child === btn);
      }
    });
    packGrid.appendChild(btn);
  }
  packField.appendChild(packGrid);
  wrap.appendChild(packField);

  return wrap;
}

export function buildScoreboardContent(
  state: MatchState,
  onAdjustTarget?: (target: number | null) => void,
): HTMLElement {
  const wrap = el('div', 'cb-scoreboard');

  // Totals header
  const table = el('table', 'cb-score-table');
  const thead = el('thead');
  const headRow = el('tr');
  headRow.appendChild(el('th', '', 'Rd'));
  for (const p of state.players) {
    headRow.appendChild(el('th', '', p.name));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = el('tbody');
  if (state.history.length === 0) {
    const emptyRow = el('tr');
    const td = el('td', 'cb-score-empty', 'No completed rounds yet.');
    td.colSpan = 5;
    emptyRow.appendChild(td);
    tbody.appendChild(emptyRow);
  } else {
    for (const round of state.history) {
      const tr = el('tr');
      const label = round.kind === 'ultimate' ? `U${round.roundNumber}` : `${round.roundNumber}`;
      tr.appendChild(el('td', 'cb-score-rd', label));
      for (let i = 0; i < 4; i++) {
        const delta = round.deltas[i as PlayerIndex];
        const call = round.calls ? round.calls[i as PlayerIndex] : null;
        const tricks = round.tricksWon[i as PlayerIndex];
        const td = el('td', 'cb-score-cell');
        const main = el('span', delta < 0 ? 'cb-num-bad' : 'cb-num-good', formatDelta(delta));
        const sub = el(
          'span',
          'cb-score-sub',
          call === null ? `${tricks}t` : `${tricks}/${call}`,
        );
        td.append(main, sub);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  }

  const totalRow = el('tr', 'cb-score-total');
  totalRow.appendChild(el('td', '', 'Total'));
  for (let i = 0; i < 4; i++) {
    totalRow.appendChild(el('td', '', String(state.scores[i as PlayerIndex])));
  }
  tbody.appendChild(totalRow);
  table.appendChild(tbody);
  wrap.appendChild(table);

  if (onAdjustTarget && state.phase !== 'finished') {
    const targetWrap = el('div', 'cb-target-adjust');
    targetWrap.appendChild(
      el(
        'span',
        'cb-field-label',
        `Target score: ${state.targetScore === null ? 'None (free play)' : state.targetScore}`,
      ),
    );
    const presetRow = el('div', 'cb-chip-grid');
    const presets: (number | null)[] = [null, 20, 30, 40, 50];
    for (const val of presets) {
      const btn = el(
        'button',
        `cb-chip ${state.targetScore === val ? 'cb-chip--active' : ''}`,
        val === null ? 'None' : String(val),
      );
      btn.type = 'button';
      btn.addEventListener('click', () => onAdjustTarget(val));
      presetRow.appendChild(btn);
    }
    targetWrap.appendChild(presetRow);
    wrap.appendChild(targetWrap);
  }

  return wrap;
}
