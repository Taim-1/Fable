# FABLE — Product and engineering decisions

Last updated: 9 December 2026

## Product identity
FABLE is a premium shared-device party game. Its fixed identity uses Midnight Sapphire #1C2D4A, Sapphire Surface #2B4262, Slate Blue #344F78, Pearl #F4F5F3, Soft Jade #7ACFC3, Muted Rose #E5A097, and Cool Mist #C1CAD7. The custom flowing F monogram and editorial FABLE wordmark are defined in public/brand/. Keep the visual language polished and elegant without making it cold or corporate: large original game artwork, clean layouts, controlled depth, subtle shadows, and restrained gradients. Do not use the previous Obsidian/Graphite/Champagne palette, the old F monogram/wordmark, crowns, or royal motifs. There are no user-selectable themes, no purple primary palette, and no emoji in place of artwork.

## Approved catalogue
The release contains exactly eight games: Mafia, Outside the Story, Who Am I?, Guess the Word, Charades, Most Likely To, Word Chain, and Draw & Guess. Do not add a ninth game or remove an approved game without an explicit decision.

## Language, layout, and device support
The four supported UI languages are Arabic, English, French, and Spanish. Arabic must use RTL layout; the other languages use LTR. All app pages and games support portrait, landscape, and follow-device modes, with layout reflow rather than scaling a portrait screen. Game state, timer, private hand-off, score, and canvas must survive orientation changes. Target smooth operation on mid-range and lower-end Android devices.

## Game-night scores
Scores are session-only. They remain while the app is backgrounded or the group moves between games, and reset only when the app process is fully closed. Player names and preferences remain saved locally. When a game ends, players may continue with the same score, repeat the current game, choose another game, or start a fresh game night that clears only the in-memory scores.

## Game rulebook
The in-app rulebook is localized into Arabic, English, French, and Spanish, and must match the implemented flow:
- Outside the Story: all non-outsiders receive the same secret word; the outsider is revealed only by a sole top vote; self-voting is not allowed; ties do not catch the outsider; the outsider gets one final guess.
- Who Am I?: one player is hidden from the identity; exactly five yes/no questions are asked before the final guess.
- Guess the Word: teams alternate; each timed turn is 45 seconds; a correct word awards a personal point and a team point.
- Charades: silent acting only; 60-second turn; correct-answer streak bonus is capped at 3 and resets on an incorrect result or timeout.
- Most Likely To: each player casts one private vote; self-voting is allowed; a sole winner receives the number of votes as points; a tie earns no points.
- Word Chain: each entry must be one real word, start with the previous word's final letter, and be unused in the chain. The app validates letter and duplicate status; the group confirms that it is a real word because no complete offline dictionary is bundled. There is no timer.
- Draw & Guess: one private prompt per randomly selected artist; the canvas provides brush, colors, eraser, undo, and redo; turns last up to 60 seconds; the artist earns one point if the group guesses correctly.
- Mafia: fixed Mafia Boss; configurable regular Mafia, Silencer Mafia, Doctors, Detectives, Snipers, and Good Leaders; Citizens fill remaining seats. Kill priority is Boss, then rotating regular Mafia, then rotating Silencer Mafia. Each living Silencer separately chooses a living player to silence, including Mafia or themselves. Snipers shoot once at night; a Mafia hit removes the target, an innocent hit removes the Sniper and target. Doctors protect one living player (including themselves); Detectives privately inspect another living player. Only Citizens and the Good Leader vote by day; self-voting is forbidden, no-elimination is available, and ties remove nobody. A Good Leader may reveal after receiving votes and then has triple vote weight.

## Outside the Story content
The content bank has eight localized categories: Food, Drinks, Places, Animals, Tools, Clothing, Sports, and Transport, plus an All selector that combines those eight categories without duplicates. The target is 12,500 distinct concepts per category — 100,000 concepts total. Every accepted concept must have valid Arabic, English, French, and Spanish labels. A record missing any one language is rejected; no English fallback is allowed. Do not show library counts in the player-facing UI.

Never inflate the target using duplicate labels, near-duplicate aliases, fabricated translations, or meaningless combinations. Every category pack must pass the source-ID, label, uniqueness, count, and manifest checks before it is treated as complete.

## Performance and visual quality
Prefer lightweight SVG artwork and optimized assets, lazy-load below-the-fold game art, avoid unbounded canvas snapshots, keep state updates bounded, and do not do expensive data flattening when loading All. Respect reduced-motion settings. No button should be decorative: every visible control must work or be disabled with a clear reason.

## Android and release honesty
The native package ID is com.fable.party, and the Android app label is FABLE. Android source belongs in android/. Debug and Release build checks are not a signed store release. Do not claim an APK/AAB is distributed unless a release artifact is actually produced and attached. Do not call the project complete until the full offline content library is generated and validated and real-device orientation/gameplay checks are done.

## Competitive product strategy
FABLE uses successful party-game products as research references for interaction patterns, not as content sources or templates to clone. Heads Up!-style private handoff and fast prompt reveal inform Charades, Who Am I?, and Guess the Word. Taboo-style restricted clues may become an optional original rule inside Guess the Word only after a reviewed four-language forbidden-word bank exists. Psych!-style social reveals inform Outside the Story and Mafia pacing. Jackbox-style round summaries and game-night transitions inform the shared session shell. Do not add games beyond the approved eight, copy proprietary decks/artwork/branding, or require companion apps or network access during play.

The home screen may offer a no-repeat surprise entry point that selects only from the approved catalogue. The shared platform should standardize private handoff, timer lifecycle, prompt metadata, scoring events, round completion, accessibility, localization, and offline-first loading. These are product-level foundations; game-specific rules remain authoritative and must not be flattened into one generic ruleset.
