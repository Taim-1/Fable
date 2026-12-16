# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Last application-code commit fully validated by CI: 68ff2ba241f7098f51fe9d24d674a4292e02b1af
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
- GameEngine, EngineResult, EngineContext, RandomSource, Seat, GameViewer, and GameTransport abstractions exist.
- LocalTransport is implemented for Pass & Play and keeps engine state in an ECMAScript private field.
- Word Chain's UI now delegates validation, turn ownership, state transitions, and view projection to its pure engine.
- Word Chain engine state is persisted through useSessionState; old accepted-word-list checkpoints can be replayed and restored.
- Production LAN sockets, DevTransport, and native Android/iOS adapters do not yet exist.

## Phase 1 progress

- Added shared GameEngine and classified result contracts.
- Added safe JSON serialization, deserialization, and clone helpers for engine state.
- Added Seat and GameViewer contracts with device-scoped seat validation.
- Added viewer-scoped GameTransport and LocalTransport for Pass & Play.
- Added transport tests for seat authorization, viewer projection, action rejection, timestamps, state isolation, and subscriber behavior.
- Migrated Word Chain as the first game: StandardGameSession now calls the pure engine through a small session adapter.
- Added legacy checkpoint restoration by replaying the previously accepted word history.
- Added integration coverage for a valid UI turn, next-player handoff, persisted engine state, and the existing wrong-letter round-ending flow.
- Removed Word Chain's old separate rules dependency from StandardGameFeatures and its session entry.
- Existing Mafia and the other game screens/rules have not been migrated or modified.

## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral.
- Android implementation is planned as a native Kotlin Capacitor plugin for host/client sockets and Android NSD discovery.
- iOS implementation is planned as a native Swift Capacitor plugin with Apple's Network framework and Bonjour discovery.
- Both platforms use the same service type, message framing, schema, version negotiation, authentication, rate limits, and viewer-safe projections.
- Required compatibility matrix: Android host ↔ iOS client; iOS host ↔ Android client; Android ↔ Android; iOS ↔ iOS.
- iOS Local Network permission and Bonjour declarations must be handled.
- Android permission handling follows target SDK requirements. For target SDK 37/API 37 and above, ACCESS_LOCAL_NETWORK is required for broad direct LAN access; do not add or request it when targeting SDK 36 or lower.
- Real router, hotspot, permissions, background, and cross-platform device tests remain pending.

## Verification on current code commit

- npm run typecheck: passed.
- Unit tests: 55/55 test files passed, including the new valid Word Chain UI submission and persisted engine-state assertion.
- Android QA: passed typecheck, unit tests, partial content validation, QA web build, Capacitor Android sync, Gradle debug APK build, APK inspection, and artifact upload.
- Debug QA APK size: 6,619,865 bytes. This is a debug QA build, not a production/store build.
- GitHub Actions Android artifact: FABLE-Android-DEBUG-QA, artifact ID 17039630422.
- Responsive Visual QA: failed. Remaining verified failures: bottom navigation's measured left edge is outside the viewport on multiple widths (values included -154, -158, -184, and -212); React emits an unrecognized fetchPriority prop warning. The Min/Max test labels were aligned to actual Minimum/Maximum copy, but layout and warning still fail the strict visual test.
- Production release build remains gated because the full Outside library still does not contain exactly 100,000 validated concepts.
- No iOS/Xcode build has been run.
- No LAN, hotspot, Android/iOS host-client, or device-level performance tests have been run.
- External-network blocking is not yet implemented or proven.

## Known issues and remaining work

1. Complete visual QA repairs: investigate the off-viewport bottom navigation and correct the React fetchPriority warning without weakening layout checks.
2. Add DevTransport for deterministic multi-device flow tests.
3. Add generic engine persistence envelopes and recovery/migration tests across games.
4. Migrate the remaining games one at a time without changing rules or user-visible behavior.
5. Add secret-leak tests before migrating Mafia or implementing Imposter Draw.
6. Implement Imposter Draw with vector strokes and one stroke per player by default.
7. Implement and device-test native Android and iOS LAN host/client adapters using the same protocol.
8. Add runtime message schemas, limits, rate control, reconnection, and failure injection.
9. Complete the word library, external-network protections, backup/privacy review, and visual QA.

## Next step

Continue Phase 1 by migrating the next low-risk game through the same engine contract. Do not start LAN sockets or the next product phase until remaining engine migrations, serialization, and secret-view tests have a reliable foundation.
