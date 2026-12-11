# FABLE

**One phone. Eight games. Endless stories.**

FABLE is a premium, offline-first party game for a group sharing one phone. Its visual identity combines deep sapphire, pearl, soft jade and muted rose, with a custom flowing F monogram, a refined editorial wordmark, large original artwork for every game, and smooth, carefully balanced interactions.

## Product principles
- Portrait and landscape are first-class layouts; settings offer Portrait, Landscape, or Follow device.
- Offline gameplay; no account or server required for local play.
- One shared device, passed privately between players.
- Eight selected games only. Additional games are not part of the current release.
- Persistent content history: prompts should not repeat until the available pack is exhausted.
- Arabic RTL, English, French, and Spanish.
- Android-first through Capacitor, with a responsive installable web app.
- No emoji artwork, no palace/castle fantasy backgrounds, no dominant purple palette, and no selectable themes.

## The eight approved games
1. Mafia — hidden roles, night actions, discussion and elimination.
2. Outside the Story (برا السالفة) — one outsider, one shared category/topic, deduction and a final guess.
3. Who Am I? — a hidden identity and yes/no deduction.
4. Guess the Word — team clue rounds with a timer and scoring.
5. Charades — silent acting, rotating players and a timer.
6. Most Likely To — group prompts and player voting.
7. Word Chain — each new word starts with the final letter of the previous word.
8. Draw & Guess — private drawing prompt, touch canvas and group guess.

## Game-night scores and saved players
- Scores are session-only and remain available while moving between games and rounds.
- Scores are held in runtime memory, not written to persistent storage; a fresh app launch starts a new score session.
- Player names are stored locally and remain available between app launches.
- Language, orientation, sound and motion preferences are stored locally. FABLE keeps one fixed sapphire-and-pearl visual identity, with no theme picker.

## Outside the Story content target
- Eight visual categories: food, drinks, places, animals, tools, clothing, sports, and transport, plus an All option that combines the eight packs.
- Initial release target: 12,500 globally distinct concepts per category (100,000 concepts total); every concept must include Arabic, English, French, and Spanish labels. The generator must validate every category before publishing a pack.
- Words must be familiar, simple, age-appropriate, and useful in a party game.
- The app must persist usage history and avoid repeats until the available category pack is exhausted.
- **Important:** the curated seed list is intentionally small until the generated pack passes the per-category target and quality checks. Never claim a 12,500-entry pack is included before the JSON files are generated, validated, packaged, and tested. Never pad the library with meaningless combinations or duplicate entries.

![FABLE premium app cover](public/brand/fable-app-poster.svg)

![FABLE eight-game app feature graphic](public/brand/fable-feature-graphic.svg)

## Visual direction
- Fixed palette: Midnight Sapphire #1C2D4A, Sapphire Surface #2B4262, Slate Blue #344F78, Pearl #F4F5F3, Soft Jade #7ACFC3, Muted Rose #E5A097, and Cool Mist #C1CAD7.
- Use the custom F monogram and FABLE wordmark from `public/brand/`; do not restore the old monogram, old typeface, crown imagery, or black-and-gold styling.
- See [`docs/BRAND_GUIDELINES.md`](docs/BRAND_GUIDELINES.md) for the logo and app palette, and [`docs/GAME_ART_GUIDE_AR.md`](docs/GAME_ART_GUIDE_AR.md) for the separate 3:4 cinematic artwork brief.
- One fixed premium identity; no selectable themes.
- Every screen has a deliberate responsive layout for both portrait and landscape.
- No emoji in place of artwork or interface icons.
- No castles, palaces, or crowded fantasy-cosmos scenes.

## Development
- Node.js 20+
- `npm install`
- `npm run dev`
- `npm run typecheck`
- `npm test`

### QA build (partial content allowed)
Use this only for previews and debug APKs while the full word library is still being collected:

```bash
npm run validate:outside-packs
npm run build:qa
```

A QA build can run with the current curated starter bank and partial source packs. It is **not** a production release and must not be described as the complete content edition.

### Production build (full content required)
The standard build command refuses to bundle the app until every one of the eight category packs has exactly 12,500 verified entries (100,000 total), all globally unique and localized in Arabic, English, French, and Spanish:

```bash
npm run build
```

## Android
The native Capacitor Android project is included in `android/`.

**Build requirements:** Node.js 20+, JDK 17, and Android SDK 34.

For production synchronization, which is intentionally content-gated:

```bash
npm run android:sync
npm run android:open
```

To prepare a debug APK for physical-device QA before the full library is ready:

```bash
npm run build:qa
npx cap sync android
cd android
./gradlew assembleDebug
```

GitHub Actions also creates a debug QA artifact on relevant pushes. A CI APK proves that the project compiled; it does not prove physical-device gameplay, orientation, or offline behavior.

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
