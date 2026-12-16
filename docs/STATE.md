# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Current commit: d50267c4be5be15c66592685364aaf8ea597d6b1
- Previous phase-one foundation: 9bdc2d637ea81e9f1c9973ead660f497e0272673
- Stack: React 18, TypeScript 5.7, Vite 5, Capacitor 6.2.1
- Android package: com.fable.party
- iOS: approved as a future first-class target; no iOS native project or adapter has been added yet.

## Approved product decisions

- Exactly two play modes: Pass & Play and Local Wi-Fi.
- The installed app works offline; LAN traffic is limited to the local game room.
- No accounts, remote servers, online matchmaking, voice chat, bots, ads, analytics, tracking, or external runtime requests.
- Eight existing games retain their existing rules; Imposter Draw is the ninth game.
- Arabic-first with Arabic, English, French, and Spanish.
- Skycity above a lake is the approved home-hero direction.
- The hero tagline must be original and must not contain a game count; final wording is not selected.
- One authoritative host per LAN room; either Android or iOS can host or join.
- A host device may own player seats, but host status never grants access to other players' private information.
- Mafia supports automatic in-app moderation and external moderator modes.
- Imposter Draw defaults to one continuous stroke per player.
- Portrait is the default orientation, with optional landscape support.

## Existing implementation

- GameSession is already a lazy-loading router.
- StandardGameSession and MafiaSession still contain substantial session orchestration and UI logic.
- DrawingBoard uses Canvas2D and ImageData snapshots.
- Storage includes localStorage, Capacitor Preferences mirroring, and IndexedDB support.
- Eight game IDs are currently in the catalog; Imposter Draw is not yet registered.
- GameEngine, EngineResult, EngineContext, RandomSource, Seat, GameViewer, and GameTransport abstractions now exist.
- LocalTransport is implemented for Pass & Play and keeps engine state in an ECMAScript private field.
- Word Chain has a pure engine pilot built on the existing rules module.
- The existing Word Chain UI is not yet connected to the pilot engine.
- Production LAN sockets, DevTransport, and native Android/iOS adapters do not yet exist.

## Phase 1 progress

- Added the shared game-engine contract with classified initialization and transition results.
- Added safe JSON serialization, deserialization, and clone helpers for engine state.
- Added Seat and GameViewer contracts, including exact device-to-seat authorization checks.
- Added viewer-scoped GameTransport and a local in-process implementation.
- Added LocalTransport tests for seat authorization, viewer projection, action rejection, timestamps, state isolation, and subscriber behavior.
- Added Word Chain engine pilot and tests for player limits, valid and invalid actions, turn ownership, duplicate words, and state restoration.
- Updated ARCHITECTURE.md and PROTOCOL.md for a platform-neutral protocol and symmetric Android/iOS host/client support.
- No existing game's screen or rules module has been replaced; the current UI remains the compatibility path.
- Corrected the Playwright .mjs fixture to use valid JavaScript instead of a TypeScript non-null assertion.

## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral.
- Android implementation will use a native Kotlin Capacitor plugin for host/client sockets and Android NSD discovery.
- iOS implementation will use a native Swift Capacitor plugin with Apple's Network framework and Bonjour discovery.
- Both platforms use the same service type, message framing, schema, version negotiation, authentication, rate limits, and viewer-safe projections.
- Required compatibility matrix: Android host ↔ iOS client; iOS host ↔ Android client; Android ↔ Android; iOS ↔ iOS.
- iOS Local Network permission and Bonjour declarations must be handled. Avoid multicast entitlement unless the chosen discovery approach specifically needs multicast/broadcast.
- Android permission handling follows target SDK requirements. For target SDK 37/API 37 and above, ACCESS_LOCAL_NETWORK is required for broad direct LAN access; do not add or request it when targeting SDK 36 or lower.
- Real router, hotspot, permissions, background, and cross-platform device tests remain pending.

## Verification

- On commit bb12b2c84ec1314aef25bc5db09f0fa238cc1472: TypeScript typecheck passed; 54/54 test files passed. Full production build was intentionally skipped because the complete Outside word library is not available.
- On commit d50267c4be5be15c66592685364aaf8ea597d6b1: TypeScript typecheck passed in the active GitHub Actions run. The updated unit-test and responsive-visual workflows were still running when this state was recorded.
- Responsive visual QA on bb12b2c failed before test execution because tests/visual/responsive-layout.pw.mjs contained TypeScript-only syntax. That syntax has been corrected on d50267c; the rerun is pending.
- No successful Android APK build has been confirmed for the current phase-one changes.
- No iOS/Xcode build has been run.
- No LAN, hotspot, host/client cross-platform, or device-level performance tests have been run.
- External-network blocking is not yet implemented or proven.
- The complete Outside source library (100,000 validated concepts) is not present; production build remains gated.

## Known issues and remaining work

1. Integrate the Word Chain engine with the current Word Chain UI through a compatibility boundary and compare outcomes.
2. Add DevTransport for deterministic multi-device flow tests.
3. Add generic engine persistence envelopes and migration/recovery tests.
4. Migrate remaining games one at a time without changing rules or user-visible behavior.
5. Add secret-leak tests before migrating Mafia or implementing Imposter Draw.
6. Implement Imposter Draw with vector strokes and one stroke per player by default.
7. Implement and device-test native Android and iOS LAN host/client adapters using the same protocol.
8. Add runtime message schemas, limits, rate control, reconnection, and failure injection.
9. Complete the word library, external-network protections, backup/privacy review, and visual QA.

## Next step

Continue Phase 1 by integrating the Word Chain engine into the existing Word Chain flow while preserving current behavior. Do not proceed to Phase 2 until the phase-one engine migration and its tests are complete.
