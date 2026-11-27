# FABLE — Product, visual, and interaction decisions

Last reconciled: 2026-11-27

This document records the agreed product decisions for the FABLE app. It supplements the README and the Outside the Story content plan.

## Product identity

FABLE is a premium shared-device party game with eight selected games. Its visual identity is a deliberate blend of two reference directions:

- **Luxury foundation:** deep black/graphite surfaces, champagne-gold metal, refined typography, cinematic light, elegant rounded panels, and restrained highlights.
- **Playful layer:** expressive game artwork, dimensional/3D-inspired objects, soft glow, and carefully controlled violet, plum, and warm rosy accents.

Gold and graphite remain the recognizable foundation. Purple is a supporting accent, not a replacement primary palette. The playful layer should appear naturally in game cards, category cards, and in-game moments without making the product feel childish or visually noisy. Keep controls readable and consistent.

## Whole-app orientation

- Portrait and landscape are both supported throughout the application.
- The app follows the device's current orientation. It must not force portrait-only mode.
- Portrait is the natural starting layout, not a restriction.
- Every screen must reflow for the available width and height. Do not simply rotate or scale a portrait composition.
- Rotation must not reset the active game phase, score, player hand-off, category selection, timer progress, or drawing state.
- Draw & Guess receives a responsive canvas and rearranged tool layout in landscape; it remains usable in portrait too.
- Test real Android rotation as well as browser/PWA orientation changes. A successful CSS preview alone does not prove native rotation behavior.

## Game-night score flow

Tournament points are shared across all games in one game night.

At the end of a completed game, show **two primary choices**:

1. **Continue with the score.** Reveal two follow-up choices:
   - Repeat the current game, keeping the session's cumulative scores.
   - Choose another game, keeping the session's cumulative scores.
2. **Start a fresh game night.** Clear the current game-night scores and return to game selection.

Starting fresh does not delete saved player names or app preferences. Scores remain in runtime memory for the active app process; they must not be written into persistent local storage. A new app process starts a new score session. Backgrounding the app must not clear an active session.

Game-specific rules may show interim round results and continue to the next player's turn. The two-path completion panel appears when that game has reached its completion state, not after every individual player's turn.

## Game rules and content lifecycle

- Each of the eight approved games has an in-app rulebook in Arabic, English, French, and Spanish. The rulebook must match the live game flow and scoring.
- Prompt-based games must never stop because a content pack is exhausted. They begin a new cycle automatically and avoid repeating an item within the current cycle; at a cycle boundary the immediately previous content family is avoided whenever at least two distinct eligible families exist.
- Outside the Story maintains isolated per-category usage history across app launches. Food, Places, Animals, and the other categories do not consume one another's pools.
- Mafia always has one Boss, while counts of regular Mafia, Silencer Mafia, Doctors, and Detectives are adjustable; Citizens fill the remaining seats and the initial Mafia team must be smaller than the Town. Kill priority is Boss → round-robin living regular Mafia members → round-robin living Silencers. When the Silencer Mafia is the only Mafia type left, the selected Silencer’s target is both silenced and targeted for the kill; any other living Silencers choose additional, distinct silence targets. Otherwise each living Silencer chooses a different non-Mafia player who cannot speak the next day but may vote. Every living Doctor makes one protection choice, and every living Detective makes one private investigation. The game offers automatic private phone hand-offs or a dedicated external moderator console. The external judge privately assigns each player their role before night one, then sees every role, player status, action log, and phase-specific read-aloud scripts through the final result. The Town votes once per living player and night/day repeats until a team wins.
- Outside the Story uses one word shared by all non-outsiders, one vote per player without self-voting, a tie-safe outsider result, and a final word guess if the outsider is caught.
- Word Chain validates one-word input, starting letter, and repetition; players must judge whether a submitted word is a real word because the app does not bundle a full offline dictionary.

## Players and preferences

- Player names are saved locally on the device and remain available between app launches.
- Language, sound, reduced-motion, and selected theme preferences are saved locally.
- Game-night scores are separate from the persistent player roster and preferences.

## Approved game catalogue

The current selected catalogue contains eight games:

1. Mafia
2. Outside the Story (برا السالفة)
3. Who Am I?
4. Guess the Word
5. Charades
6. Most Likely To
7. Word Chain
8. Draw & Guess

Do not add or remove games from this selected release without an explicit product decision.

## Outside the Story word library

The current target is 10,000 distinct usable entries for each of the ten content categories (100,000 total). The repository currently includes a curated starter set only. Do not claim that the 100,000-entry library is complete until all ten generated offline packs and their manifest are committed, category counts are validated, duplicates and quality checks pass, and the packaged build is tested.

Do not reach the count by padding, fabricated labels, near-duplicate aliases, or meaningless combinations. Keep source provenance and language coverage honest.

## Implementation and release honesty

Distinguish clearly between implemented, partly implemented, planned, and requiring a real-device test. A successful typecheck or web build does not prove Android rotation, native APK behavior, or every game path. Do not call FABLE complete until automated checks, production build, Android APK build, installation, and real-device gameplay/rotation tests have succeeded.
