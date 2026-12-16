# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Latest application-code commit with successful typecheck and unit-test CI: c29dcc9ffd9a2c6a2428cb3bc8cdddab28a6eacb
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
- Most Likely To now delegates vote authorization, ballot acceptance, turn rotation, tie handling, and winner selection to its pure engine.
- Most Likely To's viewer projection never exposes individual ballots; it exposes only turn metadata, vote count, and final outcome.
- Most Likely To engine state is persisted through useSessionState; old index-based vote checkpoints can be replayed and restored.
- Charades now delegates timed correct/incorrect/timeout scoring, per-player streak updates, and next-player progression to its pure engine.
- Charades preserves its 60-second timer and existing score formula (1 to 3 points for a correct result, zero for incorrect/timeout); player streaks carry across rounds while the round score resets for a new prompt.
- Charades engine state is persisted through useSessionState; legacy checkpoints restore the old player index, round score, and per-player streaks.
- Production LAN sockets, DevTransport, and native Android/iOS adapters do not yet exist.

## Phase 1 progress

- Added shared GameEngine and classified result contracts.
- Added safe JSON serialization, deserialization, and clone helpers for engine state.
- Added Seat and GameViewer contracts with device-scoped seat validation.
- Added viewer-scoped GameTransport and LocalTransport for Pass & Play.
- Added transport tests for seat authorization, viewer projection, action rejection, timestamps, state isolation, and subscriber behavior.
- Migrated Word Chain as the first game: StandardGameSession delegates word submissions to the pure engine through a small session adapter.
- Added legacy Word Chain checkpoint restoration by replaying the previously accepted word history.
- Added integration coverage for a valid UI turn, next-player handoff, persisted engine state, and existing wrong-letter/duplicate round-ending rules.
- Removed Word Chain's old separate rules dependency from StandardGameFeatures and its session entry.
- Migrated Most Likely To as the second game: StandardGameSession delegates ballots and turn transitions to its pure engine.
- Added legacy Most Likely checkpoint restoration by replaying index-based vote history.
- Preserved self-voting and tie outcomes; added tests for seat authorization, corrupted checkpoint recovery, and a viewer projection that does not reveal individual ballots.
- Added UI integration coverage for one ballot per player, self-voting, unique winner resolution, and persisted engine result.
- Removed Most Likely To's old separate rules dependency from StandardGameFeatures and its session entry.
- Migrated Charades as the third game: the engine now owns timed scoring, streak resets, turn progression, and safe viewer projection while the existing 60-second Pass & Play flow remains intact.
- Added legacy Charades checkpoint restoration and engine, adapter, and end-to-end session tests.
- Removed Charades' old separate rules dependency from StandardGameFeatures and its session entry.
- Outside the Story, Who Am I, Guess the Word, Draw & Guess, and Mafia remain on their existing session-level paths.

## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral.
- Android implementation is planned as a native Kotlin Capacitor plugin for host/client sockets and Android NSD discovery.
- iOS implementation is planned as a native Swift Capacitor plugin with Apple's Network framework and Bonjour discovery.
- Both platforms use the same service type, message framing, schema, version negotiation, authentication, rate limits, and viewer-safe projections.
- Required compatibility matrix: Android host ↔ iOS client; iOS host ↔ Android client; Android ↔ Android; iOS ↔ iOS.
- iOS Local Network permission and Bonjour declarations must be handled.
- Android permission handling follows target SDK requirements. For target SDK 37/API 37 and above, ACCESS_LOCAL_NETWORK is required for broad direct LAN access; do not add or request it when targeting SDK 36 or lower.
- Real router, hotspot, permissions, background, and cross-platform device tests remain pending.

## Verification on current application-code commit

- CI on c29dcc9ffd9a2c6a2428cb3bc8cdddab28a6eacb: TypeScript typecheck passed; 59/59 test files and 502/502 tests passed.
- Charades engine and adapter tests cover the 3–18 player roster, one-to-three-point scoring, streak caps and resets, timeout, turn authorization, next-player progression, legacy checkpoint restoration, and corrupted state rejection.
- The Charades UI integration test verifies a correct turn, persisted engine score/streak, the next player's handoff, and an incorrect turn without points.
- Android QA for this commit passed typecheck, unit tests, partial content validation, QA web build, Capacitor Android synchronization, Gradle debug APK build, APK inspection, and artifact upload.
- Debug QA APK size: 6,221,784 bytes. This is a debug QA build for device testing, not a production/store release.
- GitHub Actions Android artifact: `FABLE-Android-DEBUG-QA`, artifact ID `17039753747`; [run details](https://github.com/Taim-1/Fable/actions/runs/49887303471).
- Responsive Visual QA: failed with eight existing layout/DOM assertions, including the bottom navigation extending outside the viewport at multiple phone/tablet widths and the unrecognized React `fetchPriority` prop warning. These are separate from the Charades engine migration; preserve all visual assertions while fixing them.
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

Continue Phase 1 by migrating the next low-risk game through the same engine contract. Word Chain, Most Likely To, and Charades are now the first three migrations. Do not start LAN sockets or the next product phase until the remaining game migrations, serialization, and secret-view tests have a reliable foundation.
