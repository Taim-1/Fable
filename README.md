# FABLE

**One phone. Four games. Endless stories.**

FABLE is a premium, offline-first party game for a group sharing one phone. The product identity is based on the supplied FABLE reference: the double flowing ribbon mark, violet-and-champagne palette, elegant spaced wordmark, glass surfaces, and a fantasy-cosmos atmosphere.

## Product principles
- Offline at runtime. No account, server, tracking, or network dependency for gameplay.
- One shared device, passed privately between players.
- Ten games with separate rules and play loops.
- Persistent content history: exact prompts and related prompt families do not repeat until the current game pack is exhausted.
- Arabic RTL, English, French, and Spanish.
- Android-first through Capacitor, with a responsive installable web app.

## Games
1. Mafia — hidden roles, night actions, discussion and elimination.
2. Outside the Story — one outsider, one shared secret topic, deduction and a final guess.
3. Who Am I? — a hidden identity and yes/no deduction.
4. Guess the Word — team clue rounds with a timer and scoring.
5. Charades — silent acting, rotating players and a timer.
6. Draw & Guess — private drawing prompt, touch canvas and group guess.
7. Case File — evidence, suspects and a solution.
8. Secret Mission — a private objective hidden in the group.
9. Memory Vault — sequence recall and progressive difficulty.
10. Letter Race — category-and-letter challenges with duplicate-answer checks.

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
- `public/brand`: newly authored FABLE identity assets
- `public/games`: original game-card illustrations

The old project tree is intentionally not carried into this rebuild. Only the visual brief from the user's FABLE reference is used; no former app logo or screen artwork is reused.