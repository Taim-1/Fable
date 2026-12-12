# NIGHTVERSE

**Eight games. One phone. One unforgettable night.**

NIGHTVERSE is an offline-first party-game collection for friends sharing one device. It brings eight games together in one cinematic world, with private pass-and-play turns, shared game-night scoring, and support for Arabic, English, French, and Spanish.

<p align="center">
  <img src="public/brand/nightverse-world.jpg" alt="NightVerse castle and moonlit water — the NIGHTVERSE home atmosphere" width="100%" />
</p>

## The NIGHTVERSE world

The visual direction follows the NightVerse reference: a deep midnight-blue world, a moonlit landscape, soft blue-violet light, atmospheric depth, and large photographic game cards.

- One permanent visual identity throughout the app.
- Real photographic scenes for all eight games — not emoji, icon drawings, or SVG substitutes.
- Full-bleed images with a subtle dark text gradient, rounded corners, and restrained glow.
- A distinct photographic scene and accent for every game.
- Responsive layout for phones, tablets, and desktop.
- Arabic right-to-left layout; English, French, and Spanish left-to-right.
- Reduced-motion support and effects that pause when the app is in the background.

### The eight games

<table>
  <tr>
    <td align="center" width="25%"><img src="public/games/photos/mafia.jpg" alt="Mafia — a fedora in a dim room" width="100%" /><br/><strong>Mafia</strong><br/>4–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/outside.jpg" alt="Outside the Story — a traveller at a mountain lake" width="100%" /><br/><strong>Outside the Story</strong><br/>3–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/who.jpg" alt="Who Am I — a mysterious silhouette" width="100%" /><br/><strong>Who Am I?</strong><br/>2–20 players</td>
    <td align="center" width="25%"><img src="public/games/photos/word.jpg" alt="Guess the Word — a notebook and drawing materials" width="100%" /><br/><strong>Guess the Word</strong><br/>4–20 players</td>
  </tr>
  <tr>
    <td align="center"><img src="public/games/photos/charades.jpg" alt="Charades — theatrical masks" width="100%" /><br/><strong>Charades</strong></td>
    <td align="center"><img src="public/games/photos/most-likely.jpg" alt="Most Likely To — friends playing a tabletop game" width="100%" /><br/><strong>Most Likely To</strong></td>
    <td align="center"><img src="public/games/photos/word-chain.jpg" alt="Word Chain — wooden letter tiles" width="100%" /><br/><strong>Word Chain</strong></td>
    <td align="center"><img src="public/games/photos/draw.jpg" alt="Draw and Guess — an artist at a desk" width="100%" /><br/><strong>Draw &amp; Guess</strong></td>
  </tr>
</table>

1. **Mafia** — secret roles, night actions, discussion, voting, and team victory.
2. **Outside the Story / برا السالفة** — a shared topic, hidden outsider, clues, discussion, voting, and a final guess.
3. **Who Am I? / مين أنا؟** — a hidden identity, five yes/no questions, and a final guess.
4. **Guess the Word / خمن الكلمة** — local word packs, team turns, a timer, and scoring.
5. **Charades** — silent acting and timed rounds.
6. **Most Likely To** — group prompts and private votes.
7. **Word Chain** — continue from the final letter of the previous word.
8. **Draw & Guess** — local drawing prompts, a touch canvas, and group guessing.

## Fixed visual identity

NIGHTVERSE uses one permanent NightVerse-inspired palette. There is no theme picker.

| Role | Color |
|---|---|
| Deep Night background | `#080F22` |
| Midnight Blue surface | `#121F3D` |
| Night Sapphire panel | `#1C2C50` |
| Luminous Blue accent | `#8EA4FF` |
| Soft Violet accent | `#C99DFF` |
| Moon Pearl text | `#F4F5FF` |
| Cool Mist secondary text | `#B8C4E8` |

The photographs are downloaded from their original source JPEGs without resizing, cropping, or quality reduction. They are bundled locally in the web build and Android package; the app does not fetch game art from a remote image host at runtime. Their dimensions, byte sizes, authors, source pages, and license details are recorded in [the photo credits file](public/games/photos/credits.json). We do not add duplicate files, empty files, artificial padding, or unrelated media to inflate the app size.

## Product principles

- **Offline-first:** local play does not require an account, remote backend, or external API.
- **One-device pass-and-play:** private information is revealed to the intended player.
- **Game-night scoring:** scores carry between games during the current app session.
- **Local preferences:** player names and preferences are stored on the device.
- **Four languages:** Arabic, English, French, and Spanish.
- **Accessible motion:** reduced-motion preferences are respected.
- **Android and web:** React, TypeScript, Vite, and Capacitor power the installable PWA and Android app.

## Shared world and interaction systems

- Custom WebGL world renderer with a Canvas2D fallback.
- Automatic, Balanced, Battery Saver, and Safe Mode rendering profiles.
- Local Web Audio cues and ambience with separate volume controls.
- Optional vibration feedback where supported.
- Shared player roster, timers, score tracking, local storage, and game validation.
- Responsive layouts, RTL support, and reduced-motion handling.

## Outside the Story word library

The eight categories are Food, Drinks, Places, Animals, Tools, Clothing, Sports, and Transportation, plus an All option.

The release target is **12,500 distinct, familiar concepts per category**, each with Arabic, English, French, and Spanish labels. This 100,000-concept library is not complete yet. The production build remains gated until every category meets the target and passes validation. Do not treat the current curated starter packs or generated source manifest as the finished library.

## Development

Requirements: Node.js 20+, npm 10+, JDK 17, and Android SDK.

```bash
npm install
npm run dev
npm run typecheck
npm test
```

### QA web build

The QA build accepts the current partial word library:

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

The debug APK is for testing, not a signed store release. A successful CI build confirms compilation; it does not replace physical-device testing of gameplay, orientation, haptics, and offline installation.

## Project structure

- `src/app` — screens, layouts, and shared presentation components
- `src/core` — player roster, preferences, storage, timers, audio, haptics, and world renderer
- `src/domain` — game catalogue, types, and fixed visual identity
- `src/games` — isolated game rules and state transitions
- `src/data` — bundled localized game data and offline word packs
- `src/i18n` — Arabic, English, French, and Spanish translations
- `src/styles` — shared tokens and responsive styling
- `public/brand` — NIGHTVERSE brand assets and the photographic home hero
- `public/games/photos` — eight local game photographs and their credits
- `android` — Capacitor Android project
- `docs` — product decisions, brand guidance, and development notes

## Current status

NIGHTVERSE is under active development. TypeScript checks, unit tests, the QA web build, and Android debug compilation run in GitHub Actions. The complete multilingual word library, production build, and physical-device verification remain release requirements.

[View the repository](https://github.com/Taim-1/Fable) · [View GitHub Actions](https://github.com/Taim-1/Fable/actions)
