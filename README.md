# FABLE

**One phone. Eight games. Endless stories.**

FABLE is a premium, offline-first party game for a group sharing one phone. Its visual identity is a refined dark graphite and champagne-gold experience: elegant metallic details, restrained lighting, large readable controls, and original cinematic artwork for every game.

## Product principles
- Adaptive mobile experience in portrait and landscape. The app follows the device orientation; every screen reflows without discarding the active round.
- Offline gameplay; no account or server required for local play.
- One shared device with two Mafia moderation options: automatic private phone hand-offs, or an external human moderator console that shows all roles and the live game state.
- Eight selected games only. Additional games are not part of the current release.
- Persistent content history for every prompt-based game: content families do not repeat within a cycle. When a pack is exhausted, a new cycle starts automatically and avoids the previous family whenever another eligible family exists, so a finished pack never ends a game night.
- Arabic RTL, English, French, and Spanish.
- Android-first through Capacitor, with a responsive installable web app.
- Original game artwork and expressive 3D-inspired details; no emoji used as substitute icons. Black graphite and champagne gold remain the foundation, with restrained violet/plum and warm playful accents—never a dominant purple wash. Avoid palace/castle fantasy backgrounds.

## The eight approved games
1. Mafia — hidden roles, night actions, discussion and elimination.
2. Outside the Story (برا السالفة) — one outsider, one shared category/topic, deduction and a final guess.
3. Who Am I? — a hidden identity and yes/no deduction.
4. Guess the Word — team clue rounds with a timer and scoring.
5. Charades — silent acting, rotating players and a timer.
6. Most Likely To — group prompts and player voting.
7. Word Chain — each new word starts with the final letter of the previous word.
8. Draw & Guess — private drawing prompt, touch canvas and group guess.

## Game rules and endless replay

- Every game has an in-app rulebook localized into Arabic, English, French, and Spanish. Its stated player flow and scoring must match the game engine.
- Mafia supports adjustable counts for regular Mafia, Silencer Mafia, Doctors, and Detectives while keeping one Boss and auto-filling Citizens. Kill priority is Boss → rotating living regular Mafia members → rotating living Silencers. When the Silencer Mafia is the only Mafia type left, the selected Silencer’s target is both silenced and marked for the kill; any other living Silencers choose additional, distinct silence targets. Multiple Doctors and Detectives each receive their own protection or investigation. Choose automatic private phone hand-offs or an external moderator console. In external mode, the judge privately tells each player their role, then sees all roles, player statuses, action history, and phase-specific read-aloud scripts through the final result.
- Outside the Story uses one shared secret word per round, one outsider, one vote per player (no self-vote), a tie-safe result, and a final guess when the outsider is caught.
- Prompt pools across games use per-game history; Outside the Story additionally keeps independent history for each of its ten categories. A new shuffled cycle begins when the current pack is exhausted.
- Word Chain checks one-word submissions, starting-letter rules, and duplicates. The group remains responsible for confirming that a submitted word is a real word; the app does not claim to run a full offline dictionary.

## Game-night scores and saved players
- Scores are session-only and remain available while moving between games and rounds. On a completed game, players can continue with the same score (repeat the current game or choose another) or start a fresh game night that resets the session total.
- Scores are held in runtime memory, not written to persistent storage; a fresh app launch starts a new score session.
- Player names are stored locally and remain available between app launches.
- App preferences and the selected theme are stored locally.

## Outside the Story content target
- Ten large visual categories, including food, places, animals, professions, objects, transport, clothing, sports, drinks, and nature.
- Initial release target: 10,000 distinct entries per category (100,000 total). The generator must validate every category before publishing a pack.
- Words must be familiar, simple, age-appropriate, and useful in a party game.
- The app must persist usage history and avoid repeats until the available category pack is exhausted.
- **Important:** the curated seed list is intentionally small until the generated pack passes the per-category target and quality checks. Never claim a 10,000-entry pack is included before the JSON files are generated, validated, packaged, and tested. Never pad the library with meaningless combinations or duplicate entries.

## Visual direction
- Default: Obsidian / Graphite black with Champagne Gold and subtle Silver.
- Ten themes should each create a distinct atmosphere while remaining refined and readable.
- All app screens support portrait and landscape layouts. Portrait is the natural starting layout, but the app does not lock rotation; drawing adapts its canvas and tools to either orientation.
- No emoji in place of artwork or interface icons.
- No castles, palaces, or crowded fantasy-cosmos scenes.

## Development
- Node.js 20+
- `npm install`
- `npm run dev`
- `npm run typecheck`
- `npm test`
- `npm run build`

## Android
`npx cap add android` (once), then `npm run android:sync`. Open the Android project with `npm run android:open`.

## Structure
- `src/app`: screens and presentation components
- `src/core`: persistence, randomization and anti-repeat engine
- `src/domain`: domain types and game catalogue
- `src/games`: isolated rules for each game
- `src/data`: localized offline content packs
- `src/i18n`: UI strings and direction
- `src/styles`: design tokens and component styling
- `public/brand`: FABLE identity assets
- `public/games`: original game-card illustrations
