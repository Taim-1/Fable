# FABLE

**One phone. Eight games. One shared universe.**

FABLE is an offline-first social party-game hub. It combines the cinematic world-building and premium presentation direction from the NIGHTVERSE concept with FABLE's eight-game catalogue, one-device pass-and-play flow, and shared game systems.

## Design previews

The following images show the intended product direction: a cinematic desktop-style home hub and a mobile-first home screen. They are **design previews**, not screenshots from a finished runtime build.

![FABLE cinematic desktop home concept](docs/previews/fable-home-desktop.svg)

<p align="center">
  <img src="docs/previews/fable-home-mobile.svg" alt="FABLE mobile home concept" width="360" />
</p>

The live application uses the same design system, local game assets, responsive layout, and theme tokens. The final appearance continues to be verified through browser and Android QA.

## Product principles

- **Offline first:** one device, no login, no remote backend or external API required for local game play.
- **Eight games in one hub:** common player setup, preferences, navigation, audio, haptics, motion, and performance services.
- **Private pass-and-play:** secret information is revealed only to the intended player.
- **Cross-game session scores:** points carry between games for the current app session; player names and preferences are stored locally.
- **Four languages:** Arabic with true RTL direction, English, French, and Spanish.
- **Cross-platform foundation:** React, TypeScript, Vite, and Capacitor, with an installable PWA and native Android project. The structure remains suitable for iOS and desktop packaging.

## The eight games

1. **Mafia** — secret roles, night actions, day discussion, votes, elimination, and team victory.
2. **Outside the Story / برا السالفة** — a shared topic, one or more outsiders, clues, discussion, voting, and a final topic guess.
3. **Who Am I? / مين أنا؟** — secret identity, yes/no questions, and timed guessing.
4. **Guess the Word / خمن الكلمة** — local word banks, team turns, a timer, skips, and scoring.
5. **Charades** — silent acting, rotating players, and timed rounds.
6. **Most Likely To** — group prompts and player voting.
7. **Word Chain** — every valid word continues from the final letter of the previous word.
8. **Draw & Guess** — local drawing prompts, touch canvas, and group guessing.

## Eight game worlds

Each game has its own bundled portrait artwork. These are the same local assets used by the game catalogue and session headers.

<table>
  <tr>
    <td align="center"><img src="public/games/mafia.svg" alt="Mafia artwork" width="112" /><br/><strong>Mafia</strong></td>
    <td align="center"><img src="public/games/outside.svg" alt="Outside the Story artwork" width="112" /><br/><strong>Outside the Story</strong></td>
    <td align="center"><img src="public/games/who.svg" alt="Who Am I artwork" width="112" /><br/><strong>Who Am I?</strong></td>
    <td align="center"><img src="public/games/word.svg" alt="Guess the Word artwork" width="112" /><br/><strong>Guess the Word</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/games/charades.svg" alt="Charades artwork" width="112" /><br/><strong>Charades</strong></td>
    <td align="center"><img src="public/games/most-likely.svg" alt="Most Likely To artwork" width="112" /><br/><strong>Most Likely To</strong></td>
    <td align="center"><img src="public/games/word-chain.svg" alt="Word Chain artwork" width="112" /><br/><strong>Word Chain</strong></td>
    <td align="center"><img src="public/games/draw.svg" alt="Draw and Guess artwork" width="112" /><br/><strong>Draw &amp; Guess</strong></td>
  </tr>
</table>

## Shared world and visual systems

### Ten real themes

Every theme has its own background, surface, accent colors, gradients, glow, borders, and particle tint:

1. Violet Night
2. Ember
3. Frost
4. Nebula
5. Dark Neon
6. Royal Gold
7. Ocean Blue
8. Crimson
9. Emerald Forest
10. Cyberpunk

Theme selection is stored locally and applies to the shared app shell. Game cards keep their own game-specific accent so the games remain distinguishable.

### 3D Canvas and rendering modes

The default world renderer is a **custom WebGL 3D canvas**. It uses perspective, ray/sphere and ray/ring intersections, lighting, a moving view-space world, and depth-based 3D stars. It does not depend on remote textures or a hosted 3D service.

- **Automatic:** selects WebGL and adapts particle count, resolution, and frame rate to the available device profile.
- **Balanced:** keeps WebGL when supported while reducing particle count and resolution.
- **Battery Saver:** keeps WebGL when supported with a lower frame rate and fewer particles.
- **Safe Mode:** uses the Canvas2D fallback.
- **No WebGL support:** falls back to Canvas2D automatically.

Reduced Motion keeps the interface usable while drawing a static particle frame. The renderer pauses when the document is hidden.

### Shared interaction and audio

- Centralized sound cues for taps, confirmation, navigation, reveal, success, failure, and timer ticks.
- Local Web Audio ambience with separate master, music, and effects volume controls.
- Optional vibration feedback where the platform supports it.
- Shared motion preferences and reduced-motion handling.
- Timers, player roster, game registry, score tracking, local storage, and validation are kept outside the presentation components.

Audio is synthesized locally; no external audio URLs are required.

## Outside the Story content

The eight content categories are Food, Drinks, Places, Animals, Tools, Clothing, Sports, and Transportation, plus an All option.

The full content target is 12,500 distinct, familiar concepts per category with Arabic, English, French, and Spanish labels. The release build remains gated until the complete packs pass validation. The current curated starter packs must not be described as the finished 100,000-concept library.

**Current data checkpoint (not release-complete):** the bundled curated fallback contains 766 raw starter rows before category-pack merging and normalized duplicate filtering. The separately generated Wikidata source manifest currently contains 125 rows, distributed as follows:

| Category | Curated fallback rows | Generated Wikidata rows |
|---|---:|---:|
| Food | 106 | 45 |
| Drinks | 89 | 1 |
| Places | 108 | 0 |
| Animals | 104 | 3 |
| Tools | 120 | 34 |
| Clothing | 101 | 11 |
| Sports | 55 | 19 |
| Transportation | 83 | 12 |
| **Total** | **766** | **125** |

These are separate source counts, not a claim that the final runtime bank contains 891 unique concepts. The loader filters normalized duplicates when merging packs, and the complete 100,000-entry target remains unmet.

## Development

Requirements: Node.js 20+, npm 10+, JDK 17 for Android builds, and Android SDK 34.

```bash
npm install
npm run dev
npm run typecheck
npm test
```

### QA web build

A QA build accepts the current partial content while the full word bank is being completed:

```bash
npm run validate:outside-packs
npm run build:qa
```

### Production build

The production build is intentionally blocked until all eight offline word packs satisfy the content requirements:

```bash
npm run build
```

### Android debug QA

```bash
npm run build:qa
npx cap sync android
cd android
./gradlew assembleDebug
```

A successful CI APK proves that the project compiled. It does not, by itself, prove physical-device gameplay, native orientation, haptics, or offline installation behaviour.

## Project structure

- `src/app` — screens, layouts, and shared presentation components
- `src/core` — player roster, preferences, storage, timers, audio, haptics, device profiles, and the 3D particle/world engine
- `src/domain` — game catalogue, types, and theme definitions
- `src/games` — isolated game rules and state transitions
- `src/data` — bundled localized game data and offline word packs
- `src/i18n` — Arabic, English, French, and Spanish translations
- `src/styles` — shared design tokens, game surfaces, and responsive screen styling
- `public/brand` — FABLE logo and world artwork
- `public/games` — original game artwork
- `docs/previews` — product design preview images shown above
- `android` — Capacitor Android project

## Release status

The app remains under active development. Production readiness requires the full Outside the Story data packs, a clean production build, Android QA, and physical-device verification. The preview images document the intended direction and are not represented as final app screenshots.
