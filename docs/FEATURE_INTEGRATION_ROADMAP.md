# FABLE — Feature integration roadmap

Last updated: 4 December 2026

## Product north star

FABLE is one premium, offline-first party-game platform for a group sharing one phone. It should feel like one carefully designed product, not a folder of unrelated mini-games. Learn from successful party-game patterns, but implement original FABLE flows, rules, artwork, and multilingual content.

The approved catalogue remains exactly eight games:
- Mafia
- Outside the Story
- Who Am I?
- Guess the Word
- Charades
- Most Likely To
- Word Chain
- Draw & Guess

No additional game is introduced by this roadmap.

## Competitive patterns to integrate

| Pattern | FABLE implementation | Where it belongs |
| --- | --- | --- |
| Fast pass-and-play handoff | Reusable privacy screen, active-player confirmation, hide-previous-content transition, one-tap reveal | Charades, Who Am I?, Guess the Word, Draw & Guess, Mafia role reveal |
| Large familiar prompt decks | Original curated decks with language, familiarity, difficulty, category, and repeat-history metadata | Food and other Outside the Story packs; Charades; Who Am I?; Guess the Word; Draw & Guess |
| Forbidden-clue challenge | Optional original restricted-clue mode with a reviewed four-language taboo list; classic mode stays unchanged | Guess the Word |
| Bluffing and reveal pacing | Private role/word boundaries, clear vote states, tie handling, reveal animation, final guess window | Outside the Story and Mafia |
| Social voting | Private vote entry, confirmation, deterministic tally, tie/no-winner explanation, accessible results | Most Likely To, Outside the Story, Mafia |
| Party-night variety | Multi-round game-night playlist using only the approved eight games, with opt-in order and score carry-over | Shared home/session shell |
| Strong round endings | Recap, earned points explanation, standings, replay, next approved game, end game night | All games |
| Quick discovery | Surprise choice with no immediate repeat when alternatives exist; respect player-count compatibility | Home screen |

## Shared systems — implementation contracts

### 1. Session coordinator
A single session coordinator owns the active game, roster, game-night score ledger, current round, and transition intent. Game modules report events; they do not mutate the global score ledger directly. Scores remain in memory only, survive navigation/backgrounding/game changes, and reset when the app process ends or the group explicitly starts a fresh night.

### 2. Private handoff
The handoff contract must:
- obscure the previous private screen before the phone is passed;
- identify who should hold the phone next without exposing the secret;
- require an explicit ready action before revealing private content;
- prevent accidental back-navigation from exposing another player's prompt or role;
- work with Arabic RTL and all three LTR languages;
- survive orientation changes and app background/resume.

### 3. Timer lifecycle
One timer abstraction should provide start, pause, resume, cancel, expiry, and remaining-time snapshots. It must not create duplicate ticking loops after rerenders, orientation changes, or app resume. Each game supplies its own duration and timeout policy. Reduced-motion mode must retain clear non-animated time feedback.

### 4. Prompt/content engine
A prompt record should support:
- stable unique concept ID;
- category and optional subcategory;
- four required localized labels (Arabic, English, French, Spanish);
- familiarity/recognition score and evidence/source metadata;
- optional difficulty and age-appropriateness metadata;
- content-family key to prevent near-duplicate concepts in a session;
- optional game compatibility tags.

Selection should be deterministic under an injected random source for tests. A pack must avoid repeats until exhausted, then reset its cycle in a documented way. The app must never fabricate translations or inflate counts with aliases.

### 5. Scoring events
Each game emits typed events such as correct answer, successful guess, vote outcome, winning team, or valid chain entry. A central reducer validates and applies them. Every scoring event must be idempotent or carry a unique event ID so retries cannot award duplicate points. Result screens explain exactly why points were earned.

### 6. Game-night playlist
Allow the group to queue multiple of the eight approved games, reorder or remove queued games, and launch the next game after a round. The same roster and score ledger carry forward. A new game can be added to the queue without losing the current session. Explicitly starting a fresh night clears the in-memory ledger; simply switching games never does.

### 7. Accessibility and polish
- Minimum comfortable touch targets and clear focus states.
- Strong text/background contrast in the fixed FABLE palette.
- Reduced-motion support for every transition.
- Screen-reader labels for icon-only controls.
- No emoji substitutes for the approved artwork.
- No decorative controls: implement, disable with explanation, or remove.
- Avoid blocking modals during active timed rounds unless required for safety or game rules.

### 8. Offline and device resilience
All rules, starter content, core art, and translations required to play ship with the app. No login, remote API, or companion app is required during a local game. Persist only player names and preferences; session scores and private game state remain in memory unless a specific recovery design is reviewed. Handle app background/resume without leaking private prompts or corrupting timers.

## Delivery sequence

### Stage A — verify the existing foundation
- Confirm the eight-game catalogue and current game rules against PRODUCT_DECISIONS.md.
- Run typecheck, all unit tests, offline pack validation, production web build, Android build, and artifact inspection.
- Audit each game for private-information leakage, score duplication, timer cleanup, orientation resilience, and round-end consistency.
- Fix correctness defects before adding more visual effects.

### Stage B — shared experience
- Extract the reusable private handoff.
- Standardize timer lifecycle and result summaries.
- Standardize typed scoring events and session coordination.
- Add a queued multi-game night flow.
- Preserve the existing surprise-game entry point.

### Stage C — original game modes
- Add optional restricted-clue mode to Guess the Word only after its multilingual forbidden-word list passes review.
- Add prompt difficulty/familiarity controls only where they improve play.
- Improve reveal and voting feedback in Mafia, Outside the Story, and Most Likely To without changing approved rules.

### Stage D — release quality
- Add unit and component tests for every shared contract.
- Add end-to-end coverage for a complete game night across at least three different games.
- Verify low-end Android performance, offline launch, process restart behavior, RTL/LTR layouts, and orientation changes.
- Keep the release PR Draft until all automated checks and real-device checks pass.

## Non-negotiable release gates

- Exactly eight approved games.
- No copied competitor decks, code, branding, illustrations, or proprietary wording.
- Four real localized labels for every accepted multilingual concept.
- No duplicate or near-duplicate prompt within the active selection cycle.
- No score loss when moving between games during the same process.
- No accidental exposure of hidden roles, words, or prompts.
- No claim that a feature, test, or APK is complete until it is actually implemented and verified.
