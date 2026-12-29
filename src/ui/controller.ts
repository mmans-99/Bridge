import { chooseBotCall, chooseBotCard, pickBotToRaise } from '../ai/index.ts';
import { sound } from '../audio/index.ts';
import {
  allCallsLocked,
  canStartRound,
  canSubmitCall,
  determineTrickWinner,
  MAX_CALL,
  MIN_CALL,
  MIN_TABLE_CALL,
  sameCard,
  sortHand,
  totalCalls,
  TRICKS_PER_ROUND,
  TRUMP_SUIT,
} from '../rules/index.ts';
import type { Card, PlayerIndex, Trick } from '../rules/index.ts';
import {
  createDefaultSoloPlayers,
  createMatch,
  deserializeMatch,
  getCurrentLegalCards,
  playCard,
  serializeMatch,
  setTargetScore,
  startNextRound,
  startPlayPhase,
  submitPlayerCall,
} from '../session/index.ts';
import type { MatchState } from '../session/index.ts';
import { renderCardBackEl, renderCardEl, SUIT_SYMBOL } from './cards.ts';
import {
  buildRulesContent,
  buildScoreboardContent,
  buildSettingsContent,
  createSheetModal,
  el,
  formatDelta,
  getMoveGuidance,
  roundBadgeLabel,
  scoreStatusLabel,
  seatPositionClass,
} from './screens.ts';
import { applyTheme, loadSettings, saveSettings } from './settings.ts';
import type { AppSettings } from './settings.ts';

const MATCH_SAVE_KEY = 'call-bridge.match.v1';
const HUMAN_SEAT: PlayerIndex = 0;

type ActiveModal = 'settings' | 'rules' | 'scoreboard' | null;

function cryptoRng(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0]! / 4294967296;
  }
  return Math.random();
}

function loadSavedMatch(): MatchState | null {
  try {
    const raw = localStorage.getItem(MATCH_SAVE_KEY);
    if (!raw) return null;
    return deserializeMatch(raw);
  } catch {
    return null;
  }
}

function persistMatch(state: MatchState | null): void {
  try {
    if (!state) {
      localStorage.removeItem(MATCH_SAVE_KEY);
    } else {
      localStorage.setItem(MATCH_SAVE_KEY, serializeMatch(state));
    }
  } catch {
    // Ignore storage quota/privacy failures.
  }
}

export class BridgeApp {
  private readonly root: HTMLElement;
  private settings: AppSettings;
  private state: MatchState | null = null;
  private pendingTarget: number | null = 30;
  private modal: ActiveModal = null;
  private trickHold: { trick: Trick; winner: PlayerIndex } | null = null;
  private toastMsg: string | null = null;
  private toastTimer: number | null = null;
  private actionTimer: number | null = null;
  private savedMatchAvailable = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.settings = loadSettings();
    applyTheme(this.settings.theme);
    sound.configure({
      sfxEnabled: this.settings.sfxEnabled,
      musicEnabled: this.settings.musicEnabled,
      musicPack: this.settings.musicPack,
    });
    this.savedMatchAvailable = loadSavedMatch() !== null;
    this.render();
  }

  private clearActionTimer(): void {
    if (this.actionTimer !== null) {
      window.clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
  }

  private schedule(fn: () => void, ms: number): void {
    this.clearActionTimer();
    this.actionTimer = window.setTimeout(() => {
      this.actionTimer = null;
      fn();
    }, ms);
  }

  private showToast(msg: string, durationMs = 2000): void {
    this.toastMsg = msg;
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastMsg = null;
      this.toastTimer = null;
      const existing = this.root.querySelector('.cb-toast');
      existing?.remove();
    }, durationMs);
    const existing = this.root.querySelector('.cb-toast');
    if (existing) {
      existing.textContent = msg;
    } else {
      this.root.appendChild(el('div', 'cb-toast', msg));
    }
  }

  private updateSettings(patch: Partial<AppSettings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    applyTheme(this.settings.theme);
    sound.configure({
      sfxEnabled: this.settings.sfxEnabled,
      musicEnabled: this.settings.musicEnabled,
      musicPack: this.settings.musicPack,
    });
    if (patch.playerName && this.state) {
      const players = [...this.state.players] as [
        MatchState['players'][0],
        MatchState['players'][1],
        MatchState['players'][2],
        MatchState['players'][3],
      ];
      players[0] = { ...players[0], name: this.settings.playerName };
      this.state = { ...this.state, players };
      persistMatch(this.state);
    }
    this.render();
  }

  private startNewMatch(): void {
    sound.unlock();
    this.clearActionTimer();
    this.trickHold = null;
    const players = createDefaultSoloPlayers();
    const namedPlayers: MatchState['players'] = [
      { ...players[0], name: this.settings.playerName },
      players[1],
      players[2],
      players[3],
    ];
    this.state = createMatch(
      { players: namedPlayers, targetScore: this.pendingTarget },
      cryptoRng,
    );
    persistMatch(this.state);
    this.savedMatchAvailable = true;
    sound.playSfx('shuffle');
    sound.playMusic('play');
    if (this.state.currentRound.redeals > 0) {
      const n = this.state.currentRound.redeals;
      this.showToast(`Auto-redeal ×${n} for valid hands`, 2600);
    }
    this.render();
    this.scheduleNextAutomation();
  }

  private resumeSavedMatch(): void {
    sound.unlock();
    const loaded = loadSavedMatch();
    if (!loaded) {
      this.savedMatchAvailable = false;
      this.showToast('No saved match found');
      this.render();
      return;
    }
    this.clearActionTimer();
    this.trickHold = null;
    this.state = loaded;
    this.syncMusic();
    this.render();
    this.scheduleNextAutomation();
  }

  private goHome(): void {
    sound.unlock();
    this.clearActionTimer();
    this.trickHold = null;
    this.modal = null;
    this.state = null;
    this.savedMatchAvailable = loadSavedMatch() !== null;
    sound.playMusic('menu');
    this.render();
  }

  private syncMusic(): void {
    if (!this.state) {
      sound.playMusic('menu');
      return;
    }
    if (this.state.phase === 'round_summary' || this.state.phase === 'finished') {
      sound.playMusic('results');
    } else if (this.state.inUltimate) {
      sound.playMusic('ultimate');
    } else {
      sound.playMusic('play');
    }
  }

  private handleHumanCall(call: number): void {
    if (!this.state || this.state.phase !== 'bidding' || !this.state.currentRound.bidding) return;
    if (!canSubmitCall(this.state.currentRound.bidding, HUMAN_SEAT, call)) return;
    sound.unlock();
    sound.playSfx('cardSelect');
    this.state = submitPlayerCall(this.state, HUMAN_SEAT, call);
    persistMatch(this.state);
    this.render();
    this.scheduleNextAutomation();
  }

  private handleStartRoundFromBidding(): void {
    if (!this.state || this.state.phase !== 'bidding' || !this.state.currentRound.bidding) return;
    if (!canStartRound(this.state.currentRound.bidding)) return;
    sound.unlock();
    sound.playSfx('shuffle');
    this.state = startPlayPhase(this.state);
    persistMatch(this.state);
    this.syncMusic();
    this.render();
    this.scheduleNextAutomation();
  }

  private handleHumanPlay(card: Card): void {
    if (!this.state || this.state.phase !== 'playing' || this.trickHold) return;
    if (this.state.currentRound.turn !== HUMAN_SEAT) return;
    const legal = getCurrentLegalCards(this.state, HUMAN_SEAT);
    if (!legal.some((c) => sameCard(c, card))) return;

    sound.unlock();
    this.applyCardPlay(HUMAN_SEAT, card);
  }

  private applyCardPlay(player: PlayerIndex, card: Card): void {
    if (!this.state || this.state.phase !== 'playing') return;
    const prevTrick = this.state.currentRound.currentTrick;
    const isTrickCompleting = prevTrick !== null && prevTrick.plays.length === 3;
    const fullTrick: Trick | null = isTrickCompleting
      ? { leader: prevTrick.leader, plays: [...prevTrick.plays, { player, card }] }
      : null;

    sound.playSfx('cardPlay');
    const nextState = playCard(this.state, player, card);
    this.state = nextState;
    persistMatch(this.state);

    if (fullTrick) {
      const winner = determineTrickWinner(fullTrick);
      this.trickHold = { trick: fullTrick, winner };
      sound.playSfx('trickWin');
      this.render();
      this.schedule(() => {
        this.trickHold = null;
        if (this.state && (this.state.phase === 'round_summary' || this.state.phase === 'finished')) {
          this.handleRoundFinishedAudio();
        }
        this.syncMusic();
        this.render();
        this.scheduleNextAutomation();
      }, 1050);
      return;
    }

    this.render();
    this.scheduleNextAutomation();
  }

  private handleRoundFinishedAudio(): void {
    if (!this.state) return;
    if (this.state.phase === 'finished') {
      if (this.state.outcome.status === 'winner' && this.state.outcome.winner === HUMAN_SEAT) {
        sound.playSfx('perfect');
      } else {
        sound.playSfx('lose');
      }
      return;
    }
    const last = this.state.currentRound.lastScore;
    if (last && last.deltas[HUMAN_SEAT] > 0) {
      sound.playSfx('perfect');
    } else if (last && last.deltas[HUMAN_SEAT] < 0) {
      sound.playSfx('lose');
    }
  }

  private handleNextRound(): void {
    if (!this.state || this.state.phase !== 'round_summary') return;
    sound.unlock();
    this.clearActionTimer();
    this.trickHold = null;
    this.state = startNextRound(this.state, cryptoRng);
    persistMatch(this.state);
    sound.playSfx('shuffle');
    this.syncMusic();
    if (this.state.currentRound.redeals > 0) {
      this.showToast(`Auto-redeal ×${this.state.currentRound.redeals} for valid hands`, 2600);
    }
    this.render();
    this.scheduleNextAutomation();
  }

  private handleAdjustTarget(target: number | null): void {
    if (!this.state || this.state.phase === 'finished') return;
    this.state = setTargetScore(this.state, target);
    persistMatch(this.state);
    this.syncMusic();
    this.render();
  }

  private scheduleNextAutomation(): void {
    if (!this.state || this.trickHold) return;

    if (this.state.phase === 'bidding' && this.state.currentRound.bidding) {
      const bidding = this.state.currentRound.bidding;
      // 1. Any bot without a call places their initial call.
      for (let i = 1; i < 4; i++) {
        const p = i as PlayerIndex;
        if (this.state.players[p].type === 'bot' && bidding.calls[p].value === null) {
          this.schedule(() => {
            if (!this.state || this.state.phase !== 'bidding' || !this.state.currentRound.bidding) return;
            const call = chooseBotCall(this.state.currentRound.hands[p], this.state.currentRound.bidding, p);
            sound.playSfx('cardSelect');
            this.state = submitPlayerCall(this.state, p, call);
            persistMatch(this.state);
            this.render();
            this.scheduleNextAutomation();
          }, 420);
          return;
        }
      }

      // 2. If all 4 locked but combined sum < 11, pick a bot with headroom to raise.
      if (allCallsLocked(bidding) && totalCalls(bidding) < MIN_TABLE_CALL) {
        const raiser = pickBotToRaise(this.state);
        if (raiser !== null) {
          this.schedule(() => {
            if (!this.state || this.state.phase !== 'bidding' || !this.state.currentRound.bidding) return;
            const nextCall = chooseBotCall(
              this.state.currentRound.hands[raiser],
              this.state.currentRound.bidding,
              raiser,
            );
            sound.playSfx('cardSelect');
            this.state = submitPlayerCall(this.state, raiser, nextCall);
            persistMatch(this.state);
            this.showToast(`${this.state.players[raiser].name} raised to ${nextCall}`, 1800);
            this.render();
            this.scheduleNextAutomation();
          }, 680);
        }
      }
      return;
    }

    if (this.state.phase === 'playing') {
      const turn = this.state.currentRound.turn;
      if (this.state.players[turn].type === 'bot') {
        this.schedule(() => {
          if (!this.state || this.state.phase !== 'playing') return;
          const p = this.state.currentRound.turn;
          if (this.state.players[p].type !== 'bot') return;
          const hand = this.state.currentRound.hands[p];
          const call = this.state.currentRound.bidding?.calls[p].value ?? null;
          const card = chooseBotCard(hand, this.state.currentRound.currentTrick, p, {
            roundKind: this.state.currentRound.kind,
            call,
            tricksWon: this.state.currentRound.tricksWon[p],
          });
          this.applyCardPlay(p, card);
        }, 560);
      }
    }
  }

  private render(): void {
    this.root.innerHTML = '';

    if (!this.state) {
      this.root.appendChild(this.renderHomeScreen());
    } else if (this.state.phase === 'bidding') {
      this.root.appendChild(this.renderBiddingScreen(this.state));
    } else if (this.state.phase === 'playing') {
      this.root.appendChild(this.renderTableScreen(this.state));
    } else if (this.state.phase === 'round_summary') {
      this.root.appendChild(this.renderSummaryScreen(this.state));
    } else {
      this.root.appendChild(this.renderFinishedScreen(this.state));
    }

    if (this.modal) {
      this.root.appendChild(this.renderActiveModal());
    }
    if (this.toastMsg) {
      this.root.appendChild(el('div', 'cb-toast', this.toastMsg));
    }
  }

  private renderTopBar(state: MatchState): HTMLElement {
    const bar = el('header', 'cb-topbar');
    const left = el('div', 'cb-topbar-left');

    const homeBtn = el('button', 'cb-btn cb-btn--ghost cb-btn--sm', '‹ Home');
    homeBtn.type = 'button';
    homeBtn.addEventListener('click', () => this.goHome());

    const badge = el(
      'span',
      `cb-badge ${state.currentRound.kind === 'ultimate' ? 'cb-badge--ultimate' : ''}`,
      roundBadgeLabel(state),
    );
    left.append(homeBtn, badge);

    const right = el('div', 'cb-topbar-right');
    const trumpBadge = el('span', 'cb-trump-pill', `${SUIT_SYMBOL[TRUMP_SUIT]} Trump`);
    const scoreBtn = el('button', 'cb-btn cb-btn--ghost cb-btn--sm', 'Scores');
    scoreBtn.type = 'button';
    scoreBtn.addEventListener('click', () => {
      this.modal = 'scoreboard';
      this.render();
    });
    const settingsBtn = el('button', 'cb-btn cb-btn--ghost cb-btn--sm', '⚙');
    settingsBtn.type = 'button';
    settingsBtn.setAttribute('aria-label', 'Settings');
    settingsBtn.addEventListener('click', () => {
      this.modal = 'settings';
      this.render();
    });
    right.append(trumpBadge, scoreBtn, settingsBtn);

    bar.append(left, right);
    return bar;
  }

  private renderHomeScreen(): HTMLElement {
    const screen = el('main', 'cb-screen cb-home');
    const card = el('div', 'cb-home-card');

    const crest = el('div', 'cb-logo-suit', '♠');
    const title = el('h1', 'cb-logo', 'Call Bridge');
    const subtitle = el('p', 'cb-subtitle', '4-player trick-taking · Spades trump · Solo vs. 3 bots');

    const targetBlock = el('div', 'cb-home-target');
    targetBlock.appendChild(el('span', 'cb-field-label', 'Target score (optional)'));
    const presets = el('div', 'cb-chip-grid');
    for (const val of [null, 20, 30, 40, 50] as (number | null)[]) {
      const btn = el(
        'button',
        `cb-chip ${this.pendingTarget === val ? 'cb-chip--active' : ''}`,
        val === null ? 'None' : String(val),
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.pendingTarget = val;
        this.render();
      });
      presets.appendChild(btn);
    }
    targetBlock.appendChild(presets);

    const actions = el('div', 'cb-home-actions');
    const playBtn = el('button', 'cb-btn cb-btn--primary cb-btn--lg', 'New Solo Match');
    playBtn.type = 'button';
    playBtn.addEventListener('click', () => this.startNewMatch());
    actions.appendChild(playBtn);

    if (this.savedMatchAvailable) {
      const resumeBtn = el('button', 'cb-btn cb-btn--secondary cb-btn--lg', 'Resume Saved Match');
      resumeBtn.type = 'button';
      resumeBtn.addEventListener('click', () => this.resumeSavedMatch());
      actions.appendChild(resumeBtn);
    }

    const footer = el('div', 'cb-home-footer');
    const rulesBtn = el('button', 'cb-btn cb-btn--ghost', 'Rules');
    rulesBtn.type = 'button';
    rulesBtn.addEventListener('click', () => {
      this.modal = 'rules';
      this.render();
    });
    const settingsBtn = el('button', 'cb-btn cb-btn--ghost', 'Theme & Audio');
    settingsBtn.type = 'button';
    settingsBtn.addEventListener('click', () => {
      this.modal = 'settings';
      this.render();
    });
    footer.append(rulesBtn, settingsBtn);

    card.append(crest, title, subtitle, targetBlock, actions, footer);
    screen.appendChild(card);
    return screen;
  }

  private renderBiddingScreen(state: MatchState): HTMLElement {
    const bidding = state.currentRound.bidding!;
    const screen = el('main', 'cb-screen cb-bidding');
    screen.appendChild(this.renderTopBar(state));

    const content = el('div', 'cb-bidding-body');

    if (state.currentRound.kind === 'ultimate') {
      content.appendChild(
        el('div', 'cb-ultimate-banner', 'ULTIMATE ROUND · Exact call wins (sole winner only)'),
      );
    }

    // Combined table sum meter (>= 11 required)
    const sum = totalCalls(bidding);
    const allLocked = allCallsLocked(bidding);
    const ready = canStartRound(bidding);
    const pct = Math.min(100, Math.round((sum / MIN_TABLE_CALL) * 100));

    const meter = el('section', 'cb-bid-meter');
    const meterTop = el('div', 'cb-bid-meter-top');
    meterTop.appendChild(el('span', 'cb-bid-meter-label', 'Table Call Total'));
    meterTop.appendChild(
      el(
        'span',
        `cb-bid-meter-val ${sum >= MIN_TABLE_CALL ? 'cb-num-good' : 'cb-num-warn'}`,
        `${sum} / ${MIN_TABLE_CALL} min`,
      ),
    );
    const track = el('div', 'cb-progress-track');
    const fill = el('div', `cb-progress-fill ${sum >= MIN_TABLE_CALL ? 'cb-progress-fill--ready' : ''}`);
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    meter.append(meterTop, track);

    if (allLocked && sum < MIN_TABLE_CALL) {
      meter.appendChild(
        el(
          'p',
          'cb-bid-hint cb-num-warn',
          `Total is ${sum} — someone must raise to reach ${MIN_TABLE_CALL}+.`,
        ),
      );
    } else if (!allLocked) {
      meter.appendChild(
        el('p', 'cb-bid-hint', 'Free-for-all calling: tap your call (2–13). Locked on send.'),
      );
    } else {
      meter.appendChild(el('p', 'cb-bid-hint cb-num-good', 'Ready! All calls locked at 11+.'));
    }
    content.appendChild(meter);

    // 4-player call grid
    const grid = el('section', 'cb-bid-grid');
    for (let i = 0; i < 4; i++) {
      const p = i as PlayerIndex;
      const cfg = state.players[p];
      const entry = bidding.calls[p];
      const card = el(
        'div',
        `cb-bid-seat ${p === HUMAN_SEAT ? 'cb-bid-seat--you' : ''} ${entry.locked ? 'cb-bid-seat--locked' : ''}`,
      );
      const top = el('div', 'cb-bid-seat-top');
      const name = el('span', 'cb-bid-seat-name', cfg.name);
      top.appendChild(name);
      if (state.dealer === p) {
        top.appendChild(el('span', 'cb-dealer-chip', 'D'));
      }
      const val = el('div', 'cb-bid-seat-val', entry.value === null ? '—' : String(entry.value));
      const status = el(
        'div',
        'cb-bid-seat-status',
        entry.locked ? 'Locked' : p === HUMAN_SEAT ? 'Your call' : 'Thinking…',
      );
      card.append(top, val, status);
      grid.appendChild(card);
    }
    content.appendChild(grid);

    // Human ratchet picker
    const humanEntry = bidding.calls[HUMAN_SEAT];
    const picker = el('section', 'cb-bid-picker');
    const pickerHead = el('div', 'cb-bid-picker-head');
    pickerHead.appendChild(
      el(
        'span',
        'cb-field-label',
        humanEntry.value === null
          ? 'Place your call (min 2)'
          : `Locked at ${humanEntry.value} — raise only`,
      ),
    );
    picker.appendChild(pickerHead);

    const nums = el('div', 'cb-bid-nums');
    for (let n = MIN_CALL; n <= MAX_CALL; n++) {
      const allowed = canSubmitCall(bidding, HUMAN_SEAT, n);
      const isCurrent = humanEntry.value === n;
      const btn = el(
        'button',
        `cb-bid-num ${isCurrent ? 'cb-bid-num--current' : ''}`,
        String(n),
      );
      btn.type = 'button';
      btn.disabled = !allowed;
      btn.addEventListener('click', () => this.handleHumanCall(n));
      nums.appendChild(btn);
    }
    picker.appendChild(nums);

    const startBtn = el(
      'button',
      `cb-btn cb-btn--primary cb-btn--lg cb-bid-start`,
      ready ? 'Start Round' : `Need ${Math.max(0, MIN_TABLE_CALL - sum)} more & all locked`,
    );
    startBtn.type = 'button';
    startBtn.disabled = !ready;
    startBtn.addEventListener('click', () => this.handleStartRoundFromBidding());
    picker.appendChild(startBtn);
    content.appendChild(picker);

    // Human hand preview so player can count tricks while bidding
    const handWrap = el('section', 'cb-hand-area cb-hand-area--bidding');
    handWrap.appendChild(this.renderHandCards(state, false));
    content.appendChild(handWrap);

    screen.appendChild(content);
    return screen;
  }

  private renderTableScreen(state: MatchState): HTMLElement {
    const screen = el('main', 'cb-screen cb-table-screen');
    screen.appendChild(this.renderTopBar(state));

    const round = state.currentRound;
    const activeTrick = this.trickHold ? this.trickHold.trick : round.currentTrick;
    const trickNumber = Math.min(TRICKS_PER_ROUND, round.completedTricks.length + (this.trickHold ? 0 : 1));
    const isHumanTurn = !this.trickHold && round.turn === HUMAN_SEAT;

    const felt = el('section', 'cb-table-felt');

    // Seats around the felt (Bottom 0, Left 1, Top 2, Right 3)
    for (let i = 0; i < 4; i++) {
      const p = i as PlayerIndex;
      const cfg = state.players[p];
      const isTurn = !this.trickHold && round.turn === p;
      const isWinner = this.trickHold?.winner === p;
      const seat = el(
        'div',
        [
          'cb-seat',
          seatPositionClass(p),
          isTurn ? 'cb-seat--turn' : '',
          isWinner ? 'cb-seat--winner' : '',
        ]
          .filter(Boolean)
          .join(' '),
      );

      const header = el('div', 'cb-seat-head');
      header.appendChild(el('span', 'cb-seat-name', cfg.name));
      if (state.dealer === p) header.appendChild(el('span', 'cb-dealer-chip', 'D'));
      seat.appendChild(header);

      const callVal = round.bidding?.calls[p].value ?? null;
      const tricksVal = round.tricksWon[p];
      const meta = el('div', 'cb-seat-meta');
      meta.appendChild(
        el(
          'span',
          'cb-seat-stat',
          callVal === null ? `Tricks: ${tricksVal}` : `T: ${tricksVal} / C: ${callVal}`,
        ),
      );
      meta.appendChild(el('span', 'cb-seat-score', `${state.scores[p]} pts`));
      seat.appendChild(meta);

      if (p !== HUMAN_SEAT && round.hands[p].length > 0) {
        const backCount = el('div', 'cb-seat-cards');
        backCount.appendChild(renderCardBackEl(this.settings.theme, 'mini'));
        backCount.appendChild(el('span', 'cb-card-count', String(round.hands[p].length)));
        seat.appendChild(backCount);
      }

      felt.appendChild(seat);
    }

    // Center trick area
    const center = el('div', 'cb-trick-center');
    const trickInfo = el('div', 'cb-trick-info');
    trickInfo.appendChild(el('span', 'cb-trick-num', `Trick ${trickNumber} / ${TRICKS_PER_ROUND}`));
    if (activeTrick && activeTrick.plays.length > 0) {
      const led = activeTrick.plays[0]!.card.suit;
      trickInfo.appendChild(el('span', 'cb-led-pill', `Led ${SUIT_SYMBOL[led]}`));
    }
    center.appendChild(trickInfo);

    const trickSlots = el('div', 'cb-trick-slots');
    if (activeTrick) {
      for (const play of activeTrick.plays) {
        const slot = el('div', `cb-trick-slot cb-trick-slot--${play.player}`);
        const cardEl = renderCardEl(play.card, {
          theme: this.settings.theme,
          size: 'trick',
        });
        if (this.trickHold && this.trickHold.winner === play.player) {
          cardEl.classList.add('cb-card--trick-win');
        }
        slot.appendChild(cardEl);
        trickSlots.appendChild(slot);
      }
    }
    center.appendChild(trickSlots);

    if (this.trickHold) {
      const winnerName = this.state!.players[this.trickHold.winner].name;
      const msg =
        this.trickHold.winner === HUMAN_SEAT && winnerName === 'You'
          ? 'You win the trick!'
          : `${winnerName} wins the trick!`;
      center.appendChild(el('div', 'cb-trick-winner-banner', msg));
    }
    felt.appendChild(center);

    screen.appendChild(felt);

    // Guidance strip (forced trump / follow suit / waiting)
    const guidanceBar = el('div', 'cb-guidance-bar');
    if (this.trickHold) {
      guidanceBar.appendChild(el('span', 'cb-guidance-pill', 'Collecting trick…'));
    } else if (isHumanTurn) {
      const guidance = getMoveGuidance(round.hands[HUMAN_SEAT], round.currentTrick);
      guidanceBar.appendChild(
        el(
          'span',
          `cb-guidance-pill cb-guidance-pill--${guidance.kind}`,
          guidance.label,
        ),
      );
    } else {
      const who = state.players[round.turn].name;
      guidanceBar.appendChild(el('span', 'cb-guidance-pill', `${who}’s turn…`));
    }
    screen.appendChild(guidanceBar);

    // Human hand tray
    const handArea = el('section', 'cb-hand-area');
    handArea.appendChild(this.renderHandCards(state, isHumanTurn));
    screen.appendChild(handArea);

    return screen;
  }

  private renderHandCards(state: MatchState, interactive: boolean): HTMLElement {
    const sorted = sortHand(state.currentRound.hands[HUMAN_SEAT]);
    const legal = interactive ? getCurrentLegalCards(state, HUMAN_SEAT) : sorted;
    const isForcedTrump =
      interactive &&
      state.currentRound.currentTrick !== null &&
      legal.length > 0 &&
      legal.every((c) => c.suit === TRUMP_SUIT) &&
      state.currentRound.currentTrick.plays[0]!.card.suit !== TRUMP_SUIT;

    const hand = el('div', 'cb-hand');
    hand.style.setProperty('--cb-hand-count', String(Math.max(1, sorted.length)));

    for (const card of sorted) {
      const isLegal = interactive ? legal.some((c) => sameCard(c, card)) : true;
      const cardEl = renderCardEl(card, {
        theme: this.settings.theme,
        interactive,
        legal: interactive ? isLegal : undefined,
        trumpHint: isForcedTrump && isLegal,
        size: 'hand',
        onClick: interactive ? () => this.handleHumanPlay(card) : undefined,
      });
      hand.appendChild(cardEl);
    }
    return hand;
  }

  private renderSummaryScreen(state: MatchState): HTMLElement {
    const screen = el('main', 'cb-screen cb-summary-screen');
    screen.appendChild(this.renderTopBar(state));

    const body = el('div', 'cb-summary-card');
    const last = state.history[state.history.length - 1]!;
    const isUltimateReplay = state.ultimateOutcome?.status === 'replay';

    body.appendChild(
      el(
        'h2',
        'cb-summary-title',
        isUltimateReplay
          ? 'Ultimate Round — Replay!'
          : state.outcome.status === 'ultimate'
            ? 'Tie! Entering Ultimate Round'
            : `Round ${last.roundNumber} Complete`,
      ),
    );

    if (isUltimateReplay && state.ultimateOutcome?.status === 'replay') {
      const exactCount = state.ultimateOutcome.exactWinners.length;
      body.appendChild(
        el(
          'p',
          'cb-summary-sub cb-num-warn',
          exactCount === 0
            ? 'No player hit their exact call. Another Ultimate Round will be played!'
            : `${exactCount} players hit their exact call. Replay until exactly 1 player wins!`,
        ),
      );
    } else if (state.outcome.status === 'ultimate') {
      body.appendChild(
        el(
          'p',
          'cb-summary-sub cb-num-warn',
          '2+ players reached the target score! Next round is an Ultimate Round (exact call wins).',
        ),
      );
    }

    // Round breakdown table
    const table = el('table', 'cb-score-table');
    const thead = el('thead');
    const hr = el('tr');
    for (const h of ['Player', 'Call', 'Tricks', 'Result', 'Δ', 'Total']) {
      hr.appendChild(el('th', '', h));
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = el('tbody');
    for (let i = 0; i < 4; i++) {
      const p = i as PlayerIndex;
      const call = last.calls ? last.calls[p] : null;
      const tricks = last.tricksWon[p];
      const delta = last.deltas[p];
      const status = scoreStatusLabel(last.kind, call, tricks);
      const tr = el('tr', p === HUMAN_SEAT ? 'cb-row-you' : '');
      tr.appendChild(el('td', '', state.players[p].name));
      tr.appendChild(el('td', '', call === null ? '—' : String(call)));
      tr.appendChild(el('td', '', String(tricks)));
      tr.appendChild(el('td', `cb-status-${status.tone}`, status.text));
      tr.appendChild(el('td', delta < 0 ? 'cb-num-bad' : 'cb-num-good', formatDelta(delta)));
      tr.appendChild(el('td', 'cb-total-cell', String(state.scores[p])));
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    body.appendChild(table);

    // Target score adjustment between rounds
    if (!state.inUltimate) {
      const targetWrap = el('div', 'cb-target-adjust');
      targetWrap.appendChild(
        el(
          'span',
          'cb-field-label',
          `Target score: ${state.targetScore === null ? 'None (free play)' : state.targetScore}`,
        ),
      );
      const row = el('div', 'cb-chip-grid');
      for (const val of [null, 20, 30, 40, 50] as (number | null)[]) {
        const btn = el(
          'button',
          `cb-chip ${state.targetScore === val ? 'cb-chip--active' : ''}`,
          val === null ? 'None' : String(val),
        );
        btn.type = 'button';
        btn.addEventListener('click', () => this.handleAdjustTarget(val));
        row.appendChild(btn);
      }
      targetWrap.appendChild(row);
      body.appendChild(targetWrap);
    }

    const nextBtn = el(
      'button',
      'cb-btn cb-btn--primary cb-btn--lg',
      isUltimateReplay || state.outcome.status === 'ultimate'
        ? 'Start Ultimate Round'
        : `Deal Round ${state.roundNumber + 1}`,
    );
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => this.handleNextRound());
    body.appendChild(nextBtn);

    screen.appendChild(body);
    return screen;
  }

  private renderFinishedScreen(state: MatchState): HTMLElement {
    const screen = el('main', 'cb-screen cb-summary-screen');
    screen.appendChild(this.renderTopBar(state));

    const body = el('div', 'cb-summary-card cb-finished-card');
    const winnerIdx = state.outcome.status === 'winner' ? state.outcome.winner : HUMAN_SEAT;
    const winnerName = state.players[winnerIdx].name;
    const humanWon = winnerIdx === HUMAN_SEAT;

    body.appendChild(el('div', 'cb-trophy', humanWon ? '🏆' : '♠'));
    body.appendChild(el('h2', 'cb-summary-title', humanWon ? 'You Won!' : `${winnerName} Wins!`));
    body.appendChild(
      el(
        'p',
        'cb-summary-sub',
        state.inUltimate
          ? `Won via Ultimate Round exact call after ${state.roundNumber} rounds.`
          : `Reached the target score of ${state.targetScore} in ${state.roundNumber} rounds.`,
      ),
    );

    const ranked = ([0, 1, 2, 3] as PlayerIndex[]).sort((a, b) => {
      if (a === winnerIdx) return -1;
      if (b === winnerIdx) return 1;
      return state.scores[b] - state.scores[a];
    });

    const standings = el('div', 'cb-standings');
    ranked.forEach((p, rank) => {
      const row = el('div', `cb-standing-row ${p === winnerIdx ? 'cb-standing-row--winner' : ''}`);
      row.appendChild(el('span', 'cb-standing-rank', `#${rank + 1}`));
      row.appendChild(el('span', 'cb-standing-name', state.players[p].name));
      row.appendChild(el('span', 'cb-standing-score', `${state.scores[p]} pts`));
      standings.appendChild(row);
    });
    body.appendChild(standings);

    const actions = el('div', 'cb-home-actions');
    const againBtn = el('button', 'cb-btn cb-btn--primary cb-btn--lg', 'Play Again');
    againBtn.type = 'button';
    againBtn.addEventListener('click', () => this.startNewMatch());
    const homeBtn = el('button', 'cb-btn cb-btn--secondary cb-btn--lg', 'Home');
    homeBtn.type = 'button';
    homeBtn.addEventListener('click', () => this.goHome());
    actions.append(againBtn, homeBtn);
    body.appendChild(actions);

    screen.appendChild(body);
    return screen;
  }

  private renderActiveModal(): HTMLElement {
    const close = () => {
      this.modal = null;
      this.render();
    };
    if (this.modal === 'rules') {
      const { overlay, body } = createSheetModal('Call Bridge Rules', close);
      body.appendChild(buildRulesContent());
      return overlay;
    }
    if (this.modal === 'settings') {
      const { overlay, body } = createSheetModal('Theme & Audio', close);
      body.appendChild(buildSettingsContent(this.settings, (patch) => this.updateSettings(patch)));
      return overlay;
    }
    const { overlay, body } = createSheetModal('Scoreboard', close);
    if (this.state) {
      body.appendChild(
        buildScoreboardContent(
          this.state,
          this.state.phase !== 'finished' && !this.state.inUltimate
            ? (target) => this.handleAdjustTarget(target)
            : undefined,
        ),
      );
    }
    return overlay;
  }
}
