# FABLE

<p align="center">
  <img src="./public/brand/fable-hero.webp" alt="FABLE — One phone. Four games. Endless stories." width="100%" />
</p>

<p align="center">
  <strong>One phone. Four games. Endless stories.</strong><br />
  A beautifully crafted, offline-first party-game experience for friends sharing one device.
</p>

<p align="center">
  <a href="https://github.com/Taim-1/NightVerse/releases/download/fable-preview/FABLE-preview.apk">
    <img src="https://img.shields.io/badge/ANDROID-Download%20page-8b5cf6?style=for-the-badge&logo=android&logoColor=white" alt="Android download page" />
  </a>
  <a href="https://github.com/Taim-1/NightVerse/actions/workflows/ci.yml">
    <img src="https://img.shields.io/badge/CI-GitHub%20Actions-6d5ce8?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions CI" />
  </a>
</p>

> **Android preview is available:** [Download FABLE-preview.apk](https://github.com/Taim-1/NightVerse/releases/download/fable-preview/FABLE-preview.apk). This is an installable preview of the current app shell, not the final game release. The artwork is the visual direction, not a screenshot of finished gameplay.

## The experience

FABLE is designed for real rooms, real people, and one shared phone or tablet.

- **Four game modes planned:** Mafia, Outside the Story, Who Am I?, and Guess the Word.
- **Four languages:** English by default, plus Arabic (RTL), French, and Spanish.
- **Ten visual themes:** distinct palettes with a restrained glass interface and responsive layouts.
- **Offline-first:** no accounts, backend, analytics, or runtime network dependency.
- **Quiet by design:** no push notifications, browser notifications, or notification-permission prompts.

## Project status

The current repository has completed the foundation and core engine milestones (storage, event bus, registry, themes, settings, localization, and navigation). Game screens and rules, the final app shell, and Android packaging are still in progress. This repository does not yet represent a finished downloadable game.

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

The official Android download location is [GitHub Releases](https://github.com/Taim-1/NightVerse/releases/download/fable-preview/FABLE-preview.apk). When the first installable APK is built and validated, it will be published there rather than linking to an unverified file.
