# FABLE

**One phone. Eight games. Endless moments.**

FABLE is an offline-first party-game collection for friends sharing one device. The home screen follows the approved reference below: the purple F mark, cinematic moonlit world, four large photographic game cards per page, two-page browsing, the invitation pill, and centered glass navigation.

## Approved FABLE home screen

<p align="center">
  <img src="docs/previews/fable-approved-home-reference.webp" alt="Approved FABLE home screen reference with the purple F mark, moonlit castle landscape, four photographic game cards, pagination, and glass navigation" width="100%" />
</p>

The reference is the visual source of truth. The product name remains **FABLE** everywhere. Its layout, purple mark, moonlit backdrop, photographic game covers, typography, borders, and violet-blue lighting are reused across game setup, live rounds, results, and settings. Each game retains its own relevant real photograph, but every screen belongs to the same FABLE universe.

## The eight games

The home catalogue shows four games at a time. The two slim page indicators switch between the first and second groups of four.

<table>
  <tr>
    <td align="center" width="25%"><img src="public/games/photos/mafia.webp" alt="Mafia — fedora on a wooden table" width="100%" /><br/><strong>Mafia</strong><br/>4–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/outside.webp" alt="Outside the Story — traveller by a mountain lake" width="100%" /><br/><strong>Outside the Story</strong><br/>3–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/who.webp" alt="Who Am I? — mysterious silhouette" width="100%" /><br/><strong>Who Am I?</strong><br/>2–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/word.webp" alt="Guess the Word — notebook and writing tools" width="100%" /><br/><strong>Guess the Word</strong><br/>4–20 players</td>
  </tr>
  <tr>
    <td align="center"><img src="public/games/photos/charades.webp" alt="Charades — theatrical masks" width="100%" /><br/><strong>Charades</strong></td>
    <td align="center"><img src="public/games/photos/most-likely.webp" alt="Most Likely To — friends playing a tabletop game" width="100%" /><br/><strong>Most Likely To</strong></td>
    <td align="center"><img src="public/games/photos/word-chain.webp" alt="Word Chain — wooden letter tiles" width="100%" /><br/><strong>Word Chain</strong></td>
    <td align="center"><img src="public/games/photos/draw.webp" alt="Draw & Guess — artist working at a desk" width="100%" /><br/><strong>Draw &amp; Guess</strong></td>
  </tr>
</table>

1. **Mafia** — secret roles, night actions, discussion, voting, and team victory.
2. **Outside the Story / برا السالفة** — a shared secret word, a hidden outsider, clues, discussion, voting, and one final guess.
3. **Who Am I? / مين أنا؟** — one hidden identity, exactly five yes-or-no questions, and a final guess.
4. **Guess the Word / خمن الكلمة** — alternating team turns, a 45-second timer, and personal and team scoring.
5. **Charades** — silent acting, 60-second turns, and a capped correct-answer streak.
6. **Most Likely To** — private group votes and points for a sole top-voted player.
7. **Word Chain** — continue a chain with a valid, unused word beginning with the previous word's final letter.
8. **Draw & Guess** — private drawing prompts, a touch canvas, and group guessing.

## Fixed visual identity

FABLE has one permanent cinematic identity. There is no theme picker and no separate palette for each screen.

| Role | Color |
|---|---|
| Deep Night background | `#080F22` |
| Midnight Blue surface | `#121F3D` |
| Night Sapphire panel | `#1C2C50` |
| Luminous Blue highlight | `#8EA4FF` |
| FABLE violet | `#9B92FF` |
| Soft Violet light | `#C99DFF` |
| Main text | `#F4F5FF` |
| Supporting text | `#B8C4E8` |

The app uses the FABLE purple F monogram and spaced FABLE wordmark. The home hero is a real night photograph. Every approved game has its own real photographic image as a full-bleed card background, with a restrained dark gradient behind its text. The same full-bleed treatment is reused in each game's setup and live-session header; the shared FABLE top bar and moonlit world backdrop are used in setup, settings, and gameplay. Game panels, private handoffs, timers, voting choices, score cards, and moderator tools share the same deep-night glass surfaces and violet-blue highlight system. Wider screens show four cards in one row; narrow layouts reflow to two columns while preserving the same identity and two-page catalogue.

### Original photographs and offline use

All eight game photographs and the home-world photograph are genuine photographs. Untouched full-resolution JPEG masters are archived in `assets/photo-originals/` at their original source quality. The app bundles local 1600px WebP display copies in `public/games/photos/` and `public/brand/`; they use a no-crop `fit=max` conversion so phones do not decode multi-megapixel masters just to draw small cards. Photographer, source page, original dimensions, display variant, and licence details are recorded in [photo credits](public/games/photos/credits.json).

The PWA service worker precaches the home world and all eight local WebP display photographs. The Android package includes the same display assets; no game card depends on a third-party image host at runtime. Full-resolution JPEG masters remain in the Git repository for future artwork/export use and are not decoded or duplicated inside the APK.

We do not add duplicate photographs, unrelated videos, empty files, artificial padding, or other filler to increase package size. Each asset must serve the actual game experience.

## Product principles

- **Offline-first:** local play does not require an account, remote backend, or external API.
- **One-device pass-and-play:** private information is revealed to the intended player.
- **Game-night scoring:** scores carry between games during the current app session and reset when the app process is fully closed.
- **Local preferences:** player names and preferences stay on the device.
- **Four languages:** Arabic, English, French, and Spanish. Arabic uses RTL; the other languages use LTR.
- **Responsive orientation:** portrait, landscape, and follow-device layouts are supported.
- **Accessible motion:** reduced-motion preferences are respected and ambient animation pauses in the background.

## Outside the Story word library

The eight categories are Food, Drinks, Places, Animals, Tools, Clothing, Sports, and Transportation, plus an All selector that combines them without duplicates.

The target is **12,500 distinct, familiar concepts per category** — 100,000 concepts total — with valid Arabic, English, French, and Spanish labels for every accepted concept. **The complete library is not finished yet.** Starter content and partial source manifests are not a substitute for the validated release library. The production build remains gated until every category passes the source-ID, translation, uniqueness, count, and manifest checks.

## Technology

- React, TypeScript, Vite, and Capacitor.
- Custom WebGL world renderer with a Canvas2D fallback.
- Local Web Audio cues, ambience, and optional vibration where supported.
- Shared player roster, timers, score tracking, local storage, and game validation.
- Native Android project in `android/`.

## Development

Requirements: Node.js 20+, npm 10+, JDK 17, and Android SDK.

```bash
npm install
npm run dev
npm run typecheck
npm test
```

### QA web build

```bash
npm run validate:outside-packs
npm run build:qa
```

### Android debug QA

```bash
npm run build:qa
npx cap sync android
cd android
./gradlew assembleDebug
```

A debug APK is for testing, not a signed store release. A successful CI build confirms compilation; it does not replace physical-device checks for game flow, orientation, touch handling, audio, and offline installation. FABLE is not release-complete until the full multilingual word library and real-device validation are complete.

## Project structure

- `src/app` — screens, layouts, and shared presentation components
- `src/core` — player roster, preferences, storage, timers, audio, haptics, and world renderer
- `src/domain` — game catalogue, types, and fixed visual identity
- `src/games` — isolated game rules and state transitions
- `src/data` — bundled localized game data and offline word packs
- `src/i18n` — Arabic, English, French, and Spanish translations
- `src/styles` — shared tokens and responsive styling
- `public/brand` — FABLE mark, wordmark, and local home-world photograph
- `assets/photo-originals` — untouched full-resolution JPEG photo masters
- `public/games/photos` — optimized local WebP game covers and their credits
- `android` — Capacitor Android project
- `docs` — product decisions, brand guidance, and development notes

[View the repository](https://github.com/Taim-1/Fable) · [View GitHub Actions](https://github.com/Taim-1/Fable/actions)
