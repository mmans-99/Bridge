# PROJECT.md — Call Bridge Game Spec

Status: Initial spec approved by user (2026-12-29).

## 1. Setup & Deal

- **Players:** 4 only (individual scoring, no teams).
- **Deck:** Standard 52-card deck, dealt evenly (13 cards each, 13 tricks per round).
- **Valid hand:** Every player must hold at least **1 spade** AND at least **1 Ace or picture card** (`A`, `K`, `Q`, or `J`). Voids in other suits are allowed.
- **Invalid deal:** Redeal for all 4 players.
- **Rotation:** Player to dealer's left leads trick 1; winner of each trick leads the next. Dealer rotates left after each round.

## 2. Bidding ("Calling") — Round 2+

- **Round 1:** No calling; play starts immediately after a valid deal.
- **Round 2+:** After viewing hands and before trick 1, each player calls how many tricks they will win.
- **Individual minimum:** `2` tricks.
- **Ratchet rule:** Once sent/locked, calls can only stay the same or go up (no lowering).
- **Free-for-all raises:** Any player can raise at any time (no strict order).
- **Table minimum:** Combined calls across all 4 players must be at least **11**.
- **Lock-in gate:** Round cannot start until `11+` is reached and all calls are locked; no raises after start.

## 3. Trick-Taking & Trump

- **Rank:** `A > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2`.
- **Trump suit:** Spades.
- **Follow suit:** Must play the led suit if able.
- **Forced trump:** If void in the led suit and holding at least 1 spade, must play a spade (no exceptions).
- **Off-suit discard:** If void in both the led suit and spades, may play any card; it cannot win the trick.
- **Trick winner:** Highest spade if any spade was played; otherwise highest card of the led suit.

## 4. Scoring

- **Round 1:** `+1` point per trick collected.
- **Round 2+:**
  - **Calls 2–6:**
    - `tricks < call`: `-call` (missed)
    - `call <= tricks <= (2 × call) - 1`: `+call` (safe/made)
    - `tricks >= 2 × call`: `-call` (penalty for hitting double your call; **NOT** `-2 × call`)
  - **Calls 7+:**
    - `tricks >= call`: `+(2 × call)` (double points, no over-call penalty)
    - `tricks < call`: `-call` (missed; penalty is **NOT** doubled)

## 5. Win Condition & Ultimate Round

- **Standard match:** Target score agreed before the game or adjusted between rounds.
- **Ultimate Round:** Same core rules, sole exact-call win condition only.
  - **Win:** Exactly 1 player gets `tricks == call`.
  - **Replay:** `0` exact winners or `2+` exact winners triggers another Ultimate Round until 1 player hits their exact call.

## 6. Approved Design Decisions (2026-12-29)

- **Target score:** Optional at match start. If unset, play continues round by round and players can set or adjust the target score between rounds (like Pubby).
- **Tie-breaker at target score:** If 2+ players reach the target score in the same round, proceed to the **Ultimate Round** (exact-call sole winner condition until 1 player wins).
- **Bidding lock-in flow:** Calls are locked immediately on send. Once sent/locked, a player's call can only stay the same or go up (ratchet rule). Round starts only when combined calls across all 4 players reach `11+` and all calls are locked.
- **Max single call:** `13` (maximum tricks in a round).
- **Game modes:** **Solo** (1 human vs. 3 bots) and **Multiplayer** later. No pass-and-play mode needed. Start with **Solo**.

## Archive Index

_(None yet.)_
