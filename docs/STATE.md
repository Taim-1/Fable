# FABLE Project State

## Repository baseline

- Repository: Taim-1/Fable
- Active branch: main
- Previous baseline: 00e31d3e5791005a041b07244be2a5c690aa081f
- Current phase 1 foundation commit: 9bdc2d637ea81e9f1c9973ead660f497e0272673
- Stack: React 18, TypeScript 5.7, Vite 5, Capacitor 6
- Android package: com.fable.party
- iOS is now a planned first-class target; its project has not yet been added.

## Approved product decisions

- Exactly two play modes: Pass & Play and Local Wi-Fi.
- Offline after installation; LAN traffic only between devices in one room.
- No accounts, remote servers, online matchmaking, voice chat, bots, ads, analytics, or tracking.
- Eight existing games must retain their rules; Imposter Draw is the ninth game.
- Arabic-first with Arabic, English, French, and Spanish.
- Skycity hero direction above a lake.
- New hero tagline without a game count; wording remains open.
- One authoritative LAN host; Android and iOS can each host or join.
- Mafia supports automatic and external moderator modes.
- Imposter Draw defaults to one continuous stroke per player.
- Portrait default with optional landscape support.

## Existing implementation

- GameSession is already a lazy-loading router.
- StandardGameSession and MafiaSession contain substantial session orchestration.
- DrawingBoard uses Canvas2D and ImageData snapshots.
- Existing storage includes localStorage, Capacitor Preferences mirroring, and IndexedDB support.
- Eight game IDs are currently in the catalog; Imposter Draw is not yet registered.
- Initial GameEngine, Seat, GameViewer, GameTransport, and LocalTransport abstractions exist.
- Word Chain has a first pure engine pilot; the current UI is not wired to it yet.
- Production LAN sockets, DevTransport, and native Android/iOS adapters do not yet exist.

## CI findings on commit 9bdc2d6

- TypeScript typecheck: passed.
- Unit tests: 446 passed, 1 failed. Failure was a test assumption that TypeScript's `private` field is absent at runtime; the implementation is being strengthened to use an ECMAScript private field.
- Responsive visual QA: failed at the Playwright capture step; its exact assertion is pending separate investigation.
- Android QA: stopped during web asset verification after the failing unit-test step; no APK was produced.

## Phase 1 progress

- Added shared GameEngine and result contracts.
- Added seat and viewer contracts with device-scoped seat validation.
- Added viewer-scoped GameTransport contract.
- Added hardened LocalTransport for Pass & Play; raw state stays in an ECMAScript private field.
- Added initial Word Chain engine pilot using existing word rules.
- Added engine, transport, seat, and serialization tests.
- Updated architecture and protocol documents for cross-platform Android/iOS host/client interoperability.
- Existing game screens and eight existing rule modules remain unchanged.

## Known issues and validation status

- Full typecheck passed on commit 9bdc2d6 before the follow-up hardening changes.
- Unit tests have one known failure described above; the existing game rule tests passed in that run.
- Responsive visual QA remains failed and unrelated to the engine contract until its Playwright report is inspected.
- Android QA did not reach Gradle/APK build on the last run.
- No local iOS/Xcode build has been run.
- No LAN, hotspot, cross-platform, or device-level performance tests have been run.
- External-network blocking is not yet implemented or proven.
- The first Word Chain engine is not yet integrated into the existing Word Chain UI.

## Next steps

1. Re-run typecheck and unit tests after hardening LocalTransport.
2. Integrate Word Chain behind a compatibility boundary and compare outcomes with the existing UI.
3. Add DevTransport for multi-device flow tests.
4. Add viewer secret-leak tests for hidden-information engines before migrating Mafia or implementing Imposter Draw.
5. Add Android and iOS native LAN adapters using the same protocol.
6. Add the iOS Capacitor platform only after pinning the matching Capacitor 6 iOS package and confirming Xcode/build requirements.
