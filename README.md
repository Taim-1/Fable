# FABLE

<p align="center">
  <img src="./public/brand/fable-hero.webp" alt="FABLE — One phone. Four games. Endless stories." width="100%" />
</p>

<p align="center">
  <strong>One phone. Four games. Endless stories.</strong><br />
  A beautifully crafted, offline-first party-game experience for friends sharing one device.
</p>

<p align="center">
  <a href="https://github.com/Taim-1/Fable/releases/download/fable-preview/FABLE.apk">
    <img src="https://img.shields.io/badge/⬇_DOWNLOAD-FABLE%20FOR%20ANDROID-8b5cf6?style=for-the-badge&logo=android&logoColor=white" alt="Download the latest FABLE Android APK" />
  </a>
  <a href="https://github.com/Taim-1/Fable/actions/workflows/ci.yml">
    <img src="https://img.shields.io/badge/CI-GitHub%20Actions-6d5ce8?style=for-the-badge&logo=githubactions&logoColor=white" alt="CI build status" />
  </a>
</p>

## Download FABLE for Android

**[⬇ Download the latest FABLE APK](https://github.com/Taim-1/Fable/releases/download/fable-preview/FABLE.apk)**

The link above always points to the APK published from the latest successful Android build. You can also [open all FABLE Android releases](https://github.com/Taim-1/Fable/releases).

> This is an installable alpha build for sideload testing, not a store-ready production-signed release. CI uses a debug signing certificate; production distribution requires a private signing key and on-device QA.

## The experience

FABLE is designed for real rooms, real people, and one shared phone or tablet.

- **Four playable game flows:** Mafia role reveal, night actions and private voting; Outside the Story topic reveal, timed discussion, voting and final guess; Who Am I identity reveal and timed guessing; Guess the Word private clue cards, timed team turns and scoring.
- **Four local languages:** English by default, plus Arabic (RTL), French, and Spanish.
- **Ten visual themes:** persistent palettes with a glass interface, responsive layouts and translated names.
- **Live 3D scenes:** Three.js/WebGL game-specific 3D objects, polished metal-and-glass materials, moving light rigs, particle stars and touch-responsive parallax. CSS fallback and device-aware frame limits keep lower-powered phones usable.
- **Original phase audio:** locally synthesized, layered sound cues for handoffs, reveals, Mafia night, timed rounds, voting and results, routed through the independent sound-effects volume control.
- **Ten original offline soundtracks:** theme-matched 2:30 instrumental WAV scores at 44.1 kHz stereo, plus ten separate ambient loops, streamed locally through independent music and ambience volume channels.
- **Forty 2K PBR texture maps:** albedo, normal, roughness and emissive maps for every theme, applied to the live Three.js scene for material depth and lighting response.
- **Full offline media library:** Android release builds generate and verify the complete theme media pack before packaging; the app does not fetch music or textures from external servers.
- **Motion and performance controls:** respects reduced-motion preference, page visibility and the selected performance mode; the 3D canvas pauses while off-screen or when the app is backgrounded.
- **Bundled typography:** variable Inter for Latin UI and Cairo for Arabic, with no external font requests at runtime.
- **Offline-first:** game content and artwork are bundled locally; Android works without a connection, and the web app caches its complete built shell for offline relaunch after its first successful load. No accounts, backend, analytics or runtime API dependency.
- **No notifications:** no push/browser notification APIs or notification-permission requests; the Android build removes notification and unused network permissions.
- **Shared-device privacy:** private role, topic, identity and word reveals use pass-the-phone screens.

## Project status

The repository now contains the mobile FABLE shell, theme and localization systems, offline content banks, core rule helpers, first playable loops for all four games, and an automated Android alpha build. The alpha is usable for trying the main flows, but is not yet production-complete: content targets, advanced game options, audio variety, accessibility review and on-device QA still need work.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm ci
npm run dev
```

Useful checks:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
npm run check:no-notifications
```

## Technology

React 18.3 · TypeScript 5 (strict) · Vite 5 · Zustand 4 · Framer Motion 11 · Capacitor 6 · Vitest · Playwright

## Releases

The Android APK is published at [GitHub Releases](https://github.com/Taim-1/Fable/releases/download/fable-preview/FABLE.apk). The Android App workflow replaces the file only after a successful optimized release build.
