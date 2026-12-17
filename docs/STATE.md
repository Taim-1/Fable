# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Latest verified application-code/test head: ab88fbac79dba8180ef0003410fcadf3ae3d74dd. All seven non-Mafia games managed by StandardGameSession route actions and viewer projections through the shared LocalTransport snapshot bridge. Presentation panels are extracted for Outside category/discussion/guess, Who Am I? question/answer/response/guess, Draw & Guess drawing/review, Word/Charades timed prompt/result, Word Chain play/result, shared voting/handoff, session intro/private reveal, and shared round results. Content loading has a dedicated hook; Word Chain, Most Likely To, Charades, Guess the Word, and Draw & Guess now also have dedicated state/orchestration hooks.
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
- LocalTransport is implemented for Pass & Play and keeps engine state in an ECMAScript private field. The active Mafia route owns a session-scoped LocalTransport. Each of the seven StandardGameSession game adapters now routes accepted actions through `dispatchLocalSnapshotAction` and viewer projections through `getLocalSnapshotView`. These are transitional per-operation snapshot bridges: the durable checkpoint remains in the existing session state layer, and the bridge is not a persistent room transport or LAN implementation.
- Word Chain's UI delegates validation, turn ownership, state transitions, and view projection to its pure engine. Accepted Pass & Play actions and viewer projections cross the shared LocalTransport authorization/clone/commit boundary through snapshot bridges; the session checkpoint remains the durable snapshot between renders.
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
- Who Am I? question, group-answer, response and final-guess panels now live in `WhoAmISessionPanels.tsx`; interaction tests cover input gating, explicit yes/no values, private response styling and final-guess gating.
- Outside category selection now lives in `OutsideCategorySelectPanel.tsx`; tests cover localized category rendering and the normal/all category selection callbacks.
- Draw & Guess drawing and review screens now live in `DrawSessionPanels.tsx`; tests cover drawing-board snapshot forwarding, finish actions, optional image preview, and yes/no review callbacks.
- The timed prompt and timed turn-result UI shared by Word and Charades now lives in `TimedSessionPanels.tsx`; tests cover skip/correct callbacks, timer/prompt rendering, score/streak display, the five-entry tournament preview, next-player progression and score-preserving completion actions.
- Word Chain's live play and chain-result panels now live in `WordChainSessionPanels.tsx`; tests cover current-word/prompt rendering, input/error state, submission gating, ordered accepted words, score, five-entry tournament ranking and the same score-preserving completion actions.
- The reusable vote handoff and target-selection panels now live in `VoteSessionPanels.tsx`; tests explicitly confirm that self-voting can be disabled for Outside the Story while remaining available for Most Likely To.
- Outside discussion and final-guess screens now live in `OutsideSessionPanels.tsx`, with localized labels and controlled guess input kept in the session layer.
- Common session intro, phone handoff, private reveal confirmation, and private reveal card presentation now live in `SessionFlowPanels.tsx`. The session retains the reveal timing, phase changes, viewer-scoped secret selection and auto-hide lifecycle.
- The shared multi-game end-of-round result screen now lives in `StandardResultPanel.tsx`; it receives the already-computed subtitle, optional drawing preview, score, tournament standings and completion callbacks from the session orchestrator.
- Standard content loading now lives in `useStandardSessionContent.ts`: it manages regular content-bank loading, Outside category-pack loading and fallback, all-category pool lifecycle, pack status refresh and release. Hook tests cover loading, fallback, pool disposal and status refresh.
- Word Chain orchestration now lives in `useWordChainSession.ts`: it owns its persisted engine snapshot and accepted words, initializes rounds, validates submissions, blocks duplicate in-flight submissions, maps retryable errors, projects outcomes, awards points and resets its state. It deliberately preserves the existing `standard.chain-words` and `standard.word-chain-engine-state` storage keys. Four controller tests cover accepted words, retryable input, duplicate termination and checkpoint restoration.
- Most Likely To orchestration now lives in `useMostLikelySession.ts`: it owns the persisted engine checkpoint, initializes ballots, restores legacy index-based ballot checkpoints, accepts votes through the session adapter, projects private-safe views, sequences private handoffs, calculates winner/tie results and scoring, and resets between rounds. It preserves `standard.most-likely-engine-state`; three controller tests cover sequential/self ballots and duplicate taps, ties without arbitrary awards, and legacy ballot restoration.
- Charades orchestration now lives in `useCharadesSession.ts`: it owns the existing `standard.charades-engine-state` and `standard.charades-streaks` checkpoints, initializes rounds, restores legacy player/score/streak checkpoints, handles correct/incorrect/timeout turn resolutions, applies engine-defined streak scoring and awards, advances the active player, and resets only the round engine while preserving streak totals. Three controller tests cover scoring/turn progression, streak retention across rounds, and legacy checkpoint restoration.
- Guess the Word orchestration now lives in `useWordSession.ts`: it owns `standard.word-engine-state` and `standard.scores`, restores legacy team totals and active-player position, starts and advances rounds, resolves correct/incorrect/timeout outcomes, applies team scoring, emits awards, and starts a fresh round from an ended checkpoint without dropping team totals. Four controller tests cover alternating team scoring, timeout scoring, legacy checkpoint restoration, and score retention across a new round.
- Draw & Guess orchestration now lives in `useDrawSession.ts`: it owns `standard.draw-engine-state` and `standard.last-draw-artist-index`, selects a non-repeating artist, restores legacy drawing/review/result phases, starts and finishes drawing, resolves the result, updates the score and award, and prevents duplicate result submission. Reset clears only the current engine checkpoint while preserving the previous artist for the next no-repeat round. Three controller tests cover artist rotation, the drawing/review/result lifecycle and duplicate protection, and legacy drawing checkpoint restoration.
- Draw & Guess now delegates no-repeat artist selection, drawing/review/result phases, artist authorization, and 1-point/0-point scoring to its pure engine.
- Draw & Guess persists the last artist across rounds, restores old artist/phase/score checkpoints, and keeps prompt text, canvas snapshots, drawing tools, and the eight-entry undo history outside engine state.
- DevTransport now exists as an in-process, test-only multi-device simulator. Production LAN sockets and native Android/iOS adapters do not yet exist.
- `src/core/room-protocol.ts` now defines protocol v1 message contracts for intents, resync requests, viewer-scoped snapshots and updates, and intent receipts. It validates exact message shapes, identifiers, revisions, JSON-safe payloads, protocol version and a 64 KiB UTF-8 message limit.
- `RoomIntentSequencer` provides a host-side per-connection sequence/replay guard: duplicate, replayed, out-of-order and stale-base-revision intents are rejected or identified before dispatch. It has a bounded connection table and explicit release; the future host must still authenticate each connection and authorize its seat through GameTransport.
- `RoomViewReplica` stores cloned viewer-scoped snapshots, accepts only the next contiguous revision, detects revision gaps and pauses incremental updates until a fresh snapshot is applied.
- `AuthoritativeTransport` owns the single platform-neutral room engine state, validates all assigned seats, dispatches seat-scoped actions, persists cloned host snapshots and publishes revision changes. Its projections remain device/seat-scoped.
- `RoomHostSession` coordinates authenticated peer registrations over a host-capable `GameTransport`: initial snapshots, per-peer viewer projections, intent receipts, replay/sequence checks, resynchronization, connection revocation and simulated reconnect snapshots.
- `RoomClientSession` manages a peer's intent sequence, pending-message retransmission, receipts, viewer-scoped replica and automatic snapshot requests. It blocks new actions while waiting for resynchronization.
- Host/client orchestration and `AuthoritativeTransport` currently run over in-memory test channels. No production socket, pairing handshake or device discovery is connected yet.

## Phase 1 progress

- Added shared GameEngine and classified result contracts.
- Added safe JSON serialization, deserialization, and clone helpers for engine state.
- Added Seat and GameViewer contracts with device-scoped seat validation.
- Added viewer-scoped GameTransport and LocalTransport for Pass & Play, plus a test-only DevTransport with device-scoped endpoints over one authoritative state.
- Added LocalTransport and DevTransport tests for seat authorization, viewer projection, action rejection, timestamps, revision notifications, state isolation, and subscriber behavior.
- Added typed snapshot-action and snapshot-view bridges for incremental Pass & Play migration. All seven StandardGameSession games now route accepted actions through LocalTransport and obtain viewer projections through LocalTransport. Each bridge constructs an in-process transport around the current checkpoint per operation; the existing session checkpoint remains durable. This is transitional and is not a long-lived LAN or room transport.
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
- StandardGameSession delegates Outside handoffs, ballots, vote resolution and final guessing to the engine. Content-bank loading, category selection and the existing visual flow remain in the session/UI layer. Its category-selection panel and the four Who Am I? question/answer/response/guess panels are extracted into standalone presentation modules with interaction tests.

- Mafia is now engine-backed in the active app route. The previous MafiaSession.tsx is retained as a legacy reference, not the active router entry.
- Word Chain now validates the complete saved-state shape before transitions, compares seat id, player id, and device id for every action, and authorizes `isYourTurn` using the assigned device and seat set. Tests cover forged player identity, forged viewer/device, inconsistent restored state, and actions after the round ends.
- Charades has an explicit view-projection test confirming that its ViewModel exposes only the active player's current streak and never the complete per-player streak map.
- `player-roster.ts` already enforces unique normalized player names and a 24-character maximum; `player-roster.test.ts` covers these roster constraints.


## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral. `room-protocol.ts`, `AuthoritativeTransport`, `RoomHostSession` and `RoomClientSession` now form a tested platform-neutral host/client foundation, but are not yet wired to native LAN channels or the active Mafia session.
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

- Latest verified application-code/test head: ab88fbac79dba8180ef0003410fcadf3ae3d74dd.
- Quality workflow run 50135121099 passed on this exact head: TypeScript passed; 89/89 test files and 700/700 tests passed. The full offline word-library validator confirms the release threshold is not yet met: every one of the eight categories must contain exactly 12,500 validated source entries (100,000 total). The production build was intentionally skipped.
- Responsive Visual QA run 50135121024 passed on the same head. Artifact: https://github.com/Taim-1/Fable/actions/runs/50135121024/artifacts/17154545861
- Android Debug QA run 50135121012 passed on the same head: web asset verification, Capacitor synchronization, Gradle debug APK build, APK inspection, and artifact upload all succeeded. Artifact: https://github.com/Taim-1/Fable/actions/runs/50135121012/artifacts/17155205182. This is a QA debug APK, not a store release.
- Protocol tests cover message round trips, unsupported versions, malformed/unknown fields, UTF-8 size enforcement, replay/duplicate/out-of-order intents, stale revisions, bounded connections, explicit snapshot recovery and cloned viewer isolation.
- Host/client tests cover private initial snapshots, per-device update projections, seat/device authorization, duplicate receipts, out-of-order intents, stale revisions, resynchronization, retransmission, disconnect/reconnect, active-seat changes, channel send failures and a complete in-memory Host-to-Client exchange.
- AuthoritativeTransport tests cover one shared engine state, Android/iOS seat dispatch, viewer-scoped private values, unauthorized projections, invalid actions/timestamps, cloned persistence callbacks and safe subscriber/persistence failures.
- All cross-device coverage is still in-process. No live LAN sockets, discovery, authenticated pairing handshake, native Android/iOS networking adapter, or physical Android↔iOS / same-platform test has been completed.
- The active Mafia Pass & Play route uses a session-scoped LocalTransport. All seven other game adapters route accepted Pass & Play actions and viewer-scoped projections through transitional LocalTransport snapshot bridges. These bridges are reconstructed around the latest durable UI checkpoint per operation; converting them into long-lived session-owned transports remains a later architectural improvement. AuthoritativeTransport and the protocol Host/Client coordinators are not yet connected to the active Local Wi-Fi game route.
- No iOS/Xcode build or native LAN adapter has been run. Runtime external-network blocking and a complete multi-device threat review are not yet proven.
- Production release remains gated until the Outside library contains all eight validated category packs of 12,500 entries each (100,000 total).

## Known issues and remaining work

1. Phase 1 is not formally closed yet: all seven StandardGameSession game adapters use the transitional LocalTransport snapshot bridge, while Mafia uses a session-owned LocalTransport. The major presentation panels, content-loading hook, and dedicated Word Chain, Most Likely To, Charades, Guess the Word, and Draw & Guess controllers are extracted. Two game flows remain to be extracted from the shared parent (Who Am I? and Outside the Story), followed by shared timing/score/session composition cleanup and regression verification.
2. Connect the host/client coordinators to the Local Wi-Fi game flow through a room transport factory. Keep Pass & Play on LocalTransport and use one AuthoritativeTransport instance per LAN room.
3. Define and implement authenticated room pairing, connection-to-device/seat binding, room membership lifecycle, handshake/version negotiation, rate limits, timeouts and channel backpressure. Current connectPeer registration assumes a trusted native adapter has already authenticated the peer.
4. Implement native Android Kotlin host/join sockets and NSD discovery, plus the iOS Swift host/join adapter with Network framework and Bonjour. Add the required Local Network / Android permission declarations.
5. Add live reconnect and host-interruption recovery. Snapshot resync is implemented and tested in memory; the host-loss policy must be explicitly decided rather than silently migrating authority.
6. Test Android-host/iOS-join, iOS-host/Android-join, Android↔Android and iOS↔iOS on physical devices, including hotspot/router changes and background/foreground transitions.
7. Complete explicit runtime external-network blocking and the full multi-device security/privacy review.
8. Implement Imposter Draw with vector strokes and one stroke per player by default.
9. Complete the Outside word packs, backup/privacy review and final release validation.

## Next step

Finish the shared-session decomposition and its regression verification before closing Phase 1. Once Phase 1 is formally closed, continue with measurable performance work. Local Wi-Fi host/client integration, authenticated pairing, native Kotlin/Swift adapters, and physical-device verification remain future Phase 7 work.
