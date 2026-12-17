# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Latest verified application-code/test head: d1a04331333d8b8d011836d0929f8c745adc5207. The following commit updates this state document only.
- Stack: React 18, TypeScript 5.7, Vite 5, Capacitor 6.2.1
- Android package: com.fable.party
- iOS: approved as a first-class platform alongside Android; its native project and networking adapter have not been added yet.

## Approved product decisions

- Exactly two play modes: Pass & Play and Local Wi-Fi.
- The installed app works offline; LAN traffic is limited to the local game room.
- No accounts, remote servers, online matchmaking, voice chat, bots, ads, analytics, tracking, or external runtime requests.
- Eight existing games retain their existing rules; Imposter Draw is the ninth game.
- Arabic-first with Arabic, English, French, and Spanish.
- Skycity above a lake is the approved home-hero direction.
- The hero tagline must be original and must not contain a game count; final wording is not selected.
- One authoritative host per LAN room; either Android or iOS can host or join.
- Host/join capability is symmetric: every Android and iOS build must be able to create a LAN room or join one, so Android is never fixed as sender/host and iOS is never fixed as receiver/client (or vice versa).
- The room protocol is bidirectional after connection: the host publishes authoritative revisioned game updates and accepts player intents; joining devices send their intents/presence/acknowledgements and receive viewer-scoped updates. The host is selected by the player who creates the room, not by OS, while private projections remain seat/device-scoped.
- Required pairing tests must cover both initiation directions for every cross-platform pairing, plus same-platform Android↔Android and iOS↔iOS.
- A host device may own player seats, but host status never grants access to other players' private information.
- Mafia supports automatic in-app moderation and external moderator modes.
- Imposter Draw defaults to one continuous stroke per player.
- Portrait is the default orientation, with optional landscape support.

## Existing implementation

- GameSession is already a lazy-loading router.
- StandardGameSession continues to orchestrate shared UI and session-only state; the active Mafia route now uses MafiaEngineSession and delegates game rules and transitions to the pure Mafia engine.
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
- Guess the Word now delegates team assignment, correct/incorrect/timeout scoring, and player progression to its pure engine.
- Guess the Word keeps the existing 45-second timer, alternating team membership by player order, and the two-team scoreboard.
- Guess the Word engine state is persisted through useSessionState; old team totals and the active player index can be restored without losing scores between rounds.
- Who Am I? now delegates identity selection, private reveal handoffs, five-question progression, and final-guess scoring to its pure engine.
- Who Am I?'s view exposes the identity only to the active non-subject seat during its private reveal and rejects forged cross-device viewer projections.
- Who Am I? legacy checkpoints restore completed handoffs, question count, active question, yes/no response, final-guess phase, and result score.
- Draw & Guess now delegates no-repeat artist selection, drawing/review/result phases, artist authorization, and 1-point/0-point scoring to its pure engine.
- Draw & Guess persists the last artist across rounds, restores old artist/phase/score checkpoints, and keeps prompt text, canvas snapshots, drawing tools, and the eight-entry undo history outside engine state.
- DevTransport now exists as an in-process, test-only multi-device simulator. Production LAN sockets and native Android/iOS adapters do not yet exist.
- `src/core/room-protocol.ts` now defines protocol v1 message contracts for intents, resync requests, viewer-scoped snapshots and updates, and intent receipts. It validates exact message shapes, identifiers, revisions, JSON-safe payloads, protocol version and a 64 KiB UTF-8 message limit.
- `RoomIntentSequencer` provides a host-side per-connection sequence/replay guard: duplicate, replayed, out-of-order and stale-base-revision intents are rejected or identified before dispatch. It has a bounded connection table and explicit release; the future host must still authenticate each connection and authorize its seat through GameTransport.
- `RoomViewReplica` stores cloned viewer-scoped snapshots, accepts only the next contiguous revision, detects revision gaps and requests a fresh snapshot before resuming incremental updates. It is a reusable protocol helper, not a connected live client transport yet.

## Phase 1 progress

- Added shared GameEngine and classified result contracts.
- Added safe JSON serialization, deserialization, and clone helpers for engine state.
- Added Seat and GameViewer contracts with device-scoped seat validation.
- Added viewer-scoped GameTransport and LocalTransport for Pass & Play, plus a test-only DevTransport with device-scoped endpoints over one authoritative state.
- Added LocalTransport and DevTransport tests for seat authorization, viewer projection, action rejection, timestamps, revision notifications, state isolation, and subscriber behavior.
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
- Migrated Guess the Word as the fourth game: the engine owns team scoring, time-out outcomes, and turn progression while the existing session UI and team scoreboard remain intact.
- Added legacy restoration for the old two-team score array and active player index, plus engine, adapter, and end-to-end session tests.
- Migrated Who Am I? as the fifth game: the engine owns non-repeating identity selection, private handoffs, five yes/no questions, and the final guess while preserving the existing Pass & Play screen flow.
- Added viewer-scoped secret projection tests, cross-device forgery rejection, legacy checkpoint restoration tests for each old phase, and an end-to-end test that verifies persisted engine completion.
- Migrated Draw & Guess as the sixth game: the engine owns no-repeat artist selection, drawing/review/result phase transitions, artist authorization, and exact one-point/zero-point scoring; the existing Canvas2D UI and manual review remain intact.
- Added legacy restore coverage for handoff, drawing, review, and result checkpoints, artist rotation persistence, secret/control projection tests, a drawing-history memory-bound test, and end-to-end persisted engine-result coverage.
- Moved the eight-snapshot undo-history utility out of the removed legacy rules module and kept the existing toolbar, canvas snapshot, and undo/redo behavior unchanged.
- Outside the Story has a pure engine and Pass & Play adapter. The engine owns deterministic no-repeat outsider selection, private handoffs, discussion/voting phases, ballots, caught/escaped/tied outcomes, scoring and the final guess. Viewer projections hide the word and outsider identity from unauthorized seats; legacy checkpoints are replayed into engine state.
- StandardGameSession delegates Outside handoffs, ballots, vote resolution and final guessing to the engine. Content-bank loading, category selection and the existing visual flow remain in the session/UI layer.

- Mafia is now engine-backed in the active app route. The previous MafiaSession.tsx is retained as a legacy reference, not the active router entry.


## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral. The first protocol implementation lives in `src/core/room-protocol.ts`; it is not yet attached to a production socket or the active Mafia session.
- Android implementation is planned as a native Kotlin Capacitor plugin for host/client sockets and Android NSD discovery.
- iOS implementation is planned as a native Swift Capacitor plugin with Apple's Network framework and Bonjour discovery.
- Both platforms use the same service type, message framing, schema, version negotiation, authentication, rate limits, and viewer-safe projections.
- Required compatibility matrix: Android host ↔ iOS client; iOS host ↔ Android client; Android ↔ Android; iOS ↔ iOS.
- iOS Local Network permission and Bonjour declarations must be handled.
- Android permission handling follows target SDK requirements. For target SDK 37/API 37 and above, ACCESS_LOCAL_NETWORK is required for broad direct LAN access; do not add or request it when targeting SDK 36 or lower.
- Real router, hotspot, permissions, background, and cross-platform device tests remain pending.

## Phase 1 — Mafia engine migration

- A pure Mafia engine models deterministic role assignment, the existing Pass & Play and External Moderator modes, private role cards, ordered night actions, private Detective results, Sniper one-shot state, Good Leader reveal and weighted votes, elimination abilities, winner outcomes, and one-time winner award claims.
- The active MafiaSessionEntry now routes to MafiaEngineSession. The engine state is persisted as one authoritative snapshot; the UI submits typed MafiaAction commands through the session adapter and renders a viewer-scoped MafiaView.
- Existing role, night, day, ballot, elimination, moderator, winner and award transitions remain engine-owned. The legacy MafiaSession.tsx remains in the repository as a reference and is no longer the active session route.
- The compatibility adapter restores saved legacy useSessionState fields into a validated engine snapshot without rerolling roles. Replaying a migrated match clears the old phase marker so a finished legacy result cannot reopen over a new match.
- Good Sheikh/Good Leader rule: the living leader may choose to announce their identity verbally at any point during daytime discussion. The app never announces the identity to the table. On their own private ballot turn, only the leader sees the optional Yes/No control to confirm whether they announced themselves; this is not triggered by votes targeting them. If confirmed, only their own ballot weighs three in this and later rounds; otherwise it remains one and they may announce in a later round. The role grants no immunity or extra action.
- In External Moderator mode, each eligible voter receives a private phone handoff. Individual targets, Good Leader confirmation and ballot progress are not shown to other players or the moderator. The moderator console is hidden during private voter and elimination-ability stages. After the last ballot and any chained elimination ability, the phone must be returned before the aggregate outcome or endgame role list is exposed.
- MafiaEngineSession now consumes the shared GameTransport interface. Its active Pass & Play backing implementation is LocalTransport; no production LAN GameTransport or native socket adapter exists yet. DevTransport verifies symmetric Android/iOS role handoffs, private night actions, a simulated night-to-day transition, private town ballots, and External Moderator projections.

## Mafia engine adapter and active session

- createMafiaSession creates a deterministic game state from the selected role distribution and saved role seed.
- restoreMafiaSession validates and restores old session checkpoints, including active role/night/day/ballot phases, revealed Good Leader state, pending eliminations, winner and phone-return destination.
- MafiaEngineSession persists the full match snapshot under mafia.engine-state. Temporary selection controls stay in the UI and only accepted submissions are dispatched to the engine.
- The engine and UI integration are covered by full-match, private ballot, weighted Good Leader, phone-return, legacy checkpoint restoration and replay-reset tests.

## Verification on current main

- Latest verified application-code/test head: d1a04331333d8b8d011836d0929f8c745adc5207. The following commit updates this state document only.
- Quality workflow run 50090671500 passed on that exact head: TypeScript passed; 71/71 test files and 614/614 tests passed; the current partial offline word-library validator passed. The production build was intentionally skipped and remains gated until all eight category packs and curated in-app fallbacks are complete.
- Responsive Visual QA run 50090671533 passed on the same head. Artifact: https://github.com/Taim-1/Fable/actions/runs/50090671533/artifacts/17131984712
- The latest successful Android Debug QA package run 50088738235 was built from commit 89d1c8aea7a372b3b391fc68f7561f2f22365c84 and passed the web build, Capacitor synchronization, Gradle debug APK build, APK inspection and artifact upload. Artifact: https://github.com/Taim-1/Fable/actions/runs/50088738235/artifacts/17133276109. This is a QA/debug APK, not a store release; later RoomViewReplica and test-only additions have not been shipped as a live network feature.
- Protocol tests cover message round trips, unsupported versions, malformed/unknown fields, UTF-8 size enforcement, replay/duplicate/out-of-order intents, stale revisions, bounded connections, snapshot recovery and isolation of cloned viewer state.
- DevTransport tests verify device-scoped projections, Android/iOS host-role swapping, private role cards and night targets, private town ballots, stale previous-voter rejection, and the complete simulated Mafia night ability chain.
- All cross-device coverage remains an in-process simulation. No live LAN sockets, device discovery, pairing/authentication handshake, native Android/iOS networking adapter, or physical Android↔iOS / same-platform test has been completed.
- The Android debug artifact predates the full protocol helper integration; no iOS/Xcode build or native LAN adapter has been run.
- Production release remains gated because the Outside library does not yet contain all eight validated category packs of 12,500 entries each (100,000 total).
- Runtime external-network blocking and a complete multi-device threat review are not yet proven.

## Known issues and remaining work

1. Integrate `RoomIntentSequencer` and `RoomViewReplica` with a protocol-backed GameTransport host/client layer, including authenticated connection-to-seat binding, room membership lifecycle, acknowledgements, timeout handling and rate control.
2. Add simulated disconnect/reconnect and host interruption tests. Snapshot-gap recovery is implemented as a reusable client helper, but it is not yet exercised through live sockets. Do not silently migrate host authority; the host-loss policy still needs an explicit product decision.
3. Implement native Android Kotlin and iOS Swift host/join adapters using the same protocol, plus local discovery, pairing and required platform permissions.
4. Test Android-host/iOS-join, iOS-host/Android-join, Android↔Android and iOS↔iOS on physical devices, including hotspot/router changes, background/foreground transitions and reconnection.
5. Complete explicit runtime external-network blocking and the full multi-device security/privacy review.
6. Implement Imposter Draw with vector strokes and one stroke per player by default.
7. Complete the Outside word packs, backup/privacy review and final release validation.

## Next step

Next, integrate the protocol guards and snapshot replica into a transport-backed GameTransport implementation, then add authenticated pairing and native Kotlin/Swift host-and-join adapters. Preserve one authoritative host and per-seat private projections. Real-device Android↔iOS and same-platform tests must pass before claiming LAN broadcasting is ready.
