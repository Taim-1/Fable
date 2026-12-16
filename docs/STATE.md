# FABLE Project State

## Repository

- Repository: Taim-1/Fable
- Active branch: main
- Latest application-code commit with successful typecheck and unit-test CI: e84785fd51983974f663cf6f8eae150d3a056efa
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
- Host/join capability is symmetric: every Android and iOS build must be able to create a LAN room or join one, so Android is never fixed as sender/host and iOS is never fixed as receiver/client (or vice versa).
- The room protocol is bidirectional after connection: the host publishes authoritative revisioned game updates and accepts player intents; joining devices send their intents/presence/acknowledgements and receive viewer-scoped updates. The host is selected by the player who creates the room, not by OS, while private projections remain seat/device-scoped.
- Required pairing tests must cover both initiation directions for every cross-platform pairing, plus same-platform Android↔Android and iOS↔iOS.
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
- Guess the Word now delegates team assignment, correct/incorrect/timeout scoring, and player progression to its pure engine.
- Guess the Word keeps the existing 45-second timer, alternating team membership by player order, and the two-team scoreboard.
- Guess the Word engine state is persisted through useSessionState; old team totals and the active player index can be restored without losing scores between rounds.
- Who Am I? now delegates identity selection, private reveal handoffs, five-question progression, and final-guess scoring to its pure engine.
- Who Am I?'s view exposes the identity only to the active non-subject seat during its private reveal and rejects forged cross-device viewer projections.
- Who Am I? legacy checkpoints restore completed handoffs, question count, active question, yes/no response, final-guess phase, and result score.
- Draw & Guess now delegates no-repeat artist selection, drawing/review/result phases, artist authorization, and 1-point/0-point scoring to its pure engine.
- Draw & Guess persists the last artist across rounds, restores old artist/phase/score checkpoints, and keeps prompt text, canvas snapshots, drawing tools, and the eight-entry undo history outside engine state.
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
- Migrated Guess the Word as the fourth game: the engine owns team scoring, time-out outcomes, and turn progression while the existing session UI and team scoreboard remain intact.
- Added legacy restoration for the old two-team score array and active player index, plus engine, adapter, and end-to-end session tests.
- Migrated Who Am I? as the fifth game: the engine owns non-repeating identity selection, private handoffs, five yes/no questions, and the final guess while preserving the existing Pass & Play screen flow.
- Added viewer-scoped secret projection tests, cross-device forgery rejection, legacy checkpoint restoration tests for each old phase, and an end-to-end test that verifies persisted engine completion.
- Migrated Draw & Guess as the sixth game: the engine owns no-repeat artist selection, drawing/review/result phase transitions, artist authorization, and exact one-point/zero-point scoring; the existing Canvas2D UI and manual review remain intact.
- Added legacy restore coverage for handoff, drawing, review, and result checkpoints, artist rotation persistence, secret/control projection tests, a drawing-history memory-bound test, and end-to-end persisted engine-result coverage.
- Moved the eight-snapshot undo-history utility out of the removed legacy rules module and kept the existing toolbar, canvas snapshot, and undo/redo behavior unchanged.
- Outside the Story has a pure engine and Pass & Play adapter. The engine owns deterministic no-repeat outsider selection, private handoffs, discussion/voting phases, ballots, caught/escaped/tied outcomes, scoring and the final guess. Viewer projections hide the word and outsider identity from unauthorized seats; legacy checkpoints are replayed into engine state.
- StandardGameSession delegates Outside handoffs, ballots, vote resolution and final guessing to the engine. Content-bank loading, category selection and the existing visual flow remain in the session/UI layer.

- Mafia remains on its existing session-level path.


## Cross-platform LAN decision

- The wire protocol and game rules are platform-neutral.
- Android implementation is planned as a native Kotlin Capacitor plugin for host/client sockets and Android NSD discovery.
- iOS implementation is planned as a native Swift Capacitor plugin with Apple's Network framework and Bonjour discovery.
- Both platforms use the same service type, message framing, schema, version negotiation, authentication, rate limits, and viewer-safe projections.
- Required compatibility matrix: Android host ↔ iOS client; iOS host ↔ Android client; Android ↔ Android; iOS ↔ iOS.
- iOS Local Network permission and Bonjour declarations must be handled.
- Android permission handling follows target SDK requirements. For target SDK 37/API 37 and above, ACCESS_LOCAL_NETWORK is required for broad direct LAN access; do not add or request it when targeting SDK 36 or lower.
- Real router, hotspot, permissions, background, and cross-platform device tests remain pending.

## Phase 1 — Mafia engine groundwork

- A pure Mafia engine now models deterministic role assignment, the existing Pass & Play and External Moderator modes, private role cards, ordered night actions, private Detective results, Sniper one-shot state, Good Leader reveal and weighted votes, elimination abilities, winner outcomes, and one-time winner award claims.
- The engine's viewer projection returns generic waiting phases to unauthorized viewers during role handoffs, night actions, and voting. Current actor IDs, role labels, investigation results, ballots, and role assignments are scoped to the active seat or explicit moderator.
- Good Sheikh/Good Leader rule: the living leader may choose to announce their identity verbally at any point during the daytime discussion. The app never announces the identity to the table. On their own private ballot turn, only the leader sees the optional Yes/No control to confirm whether they announced themselves; this is not triggered by votes targeting them. If confirmed, only their own ballot weighs three in this and later rounds; otherwise it remains one and the choice can be reconsidered in a later round. All eligible voters receive a private phone handoff in both moderator modes. Individual ballot targets and the leader's confirmation are not shown in the moderator log or to other players. The role grants no immunity and no extra action.
- The legacy MafiaSession UI is still the active runtime. The new engine is not yet wired into that UI; a compatibility adapter and end-to-end migration are still required. In External Moderator mode, the moderator console is hidden during private voter/role handoffs and elimination-ability choices. After daytime voting and any chained elimination choices, the last holder must return the phone to the moderator before the aggregate result or endgame role list is shown. Individual ballot targets, eligible-voter counts, and Good Leader confirmation remain hidden.
- CI verification of the new Mafia engine is pending.

## Mafia legacy checkpoint adapter

- Added `createMafiaSession` and `restoreMafiaSession` to preserve current role assignment and old useSessionState fields as a validated engine snapshot.
- Restores role assignments deterministically from the supplied RNG, private role phase, current night actions, investigations, sniper use, Good Leader prompts, ballots, pending elimination abilities, winner and award-claim state.
- The adapter and its tests are not wired into the live MafiaSession yet. The legacy UI remains active until the next integration step.

## Verification on current application-code commit

- Current `main` head: `276fe6c019115e4d7b98e000cb88483949f406f0`.
- CI quality checks on this head: TypeScript typecheck passed; 67/67 test files and 557/557 tests passed.
- New Outside coverage includes 13 engine tests, 4 adapter tests, viewer-scoped private card checks, no-repeat selection, turn authorization, caught/escaped/tied scoring, final guessing, legacy checkpoint replay, and a complete StandardGameSession flow through voting and persisted engine result.
- Android QA has not yet produced a successful APK for the Outside integration commit. The previous Android workflow stopped during tests before Gradle; an APK must be rebuilt after the next application-code changes.
- Responsive Visual QA for the latest head is pending; the previously observed eight layout/warning failures remain open until a new report confirms otherwise.
- Older baseline CI on `e84785fd51983974f663cf6f8eae150d3a056efa`: TypeScript typecheck passed; 65/65 test files and 540/540 tests passed.
- Draw & Guess engine and adapter coverage includes the 3–18 player catalog range, non-repeating artist rotation, artist-seat authorization, device-scoped view controls, drawing/review/result phase rules, one-point/zero-point outcomes, legacy checkpoint restoration, and malformed state rejection.
- Draw & Guess's session integration test verifies the 60-second drawing/review flow reaches the persisted engine result with the correct one-point award.
- DrawingBoard retains its current Canvas2D drawing controls and eight-snapshot undo history; prompt and image data remain in session UI state rather than the engine.
- The Draw & Guess engine stores its artist seat, phase, score, and last outcome; the prompt and canvas image remain outside engine state.
- The 60-second drawing duration is exported by the Draw & Guess engine and used by the existing countdown UI.
- Who Am I? engine and adapter tests cover 2–20 seats, non-repeating identity selection, one private reveal per non-subject seat, device-bound secret projections, five yes/no answers, normalized Arabic and Latin guesses, exact three-point scoring, authorization, duplicate-action rejection, legacy restoration, and malformed state rejection.
- Guess the Word engine and adapter tests continue to cover the 4–20 player roster, alternating team assignment, correct/incorrect/timeout scoring, next-round score retention, turn authorization, and legacy checkpoint restoration.
- Android QA on application-code commit `e84785fd51983974f663cf6f8eae150d3a056efa` passed QA web build, Capacitor Android synchronization, Gradle debug APK build, APK inspection, and artifact upload.
- Debug QA APK size: 6,627,812 bytes. Artifact: `FABLE-Android-DEBUG-QA`, ID `17046463864`; [download artifact](https://github.com/Taim-1/Fable/actions/runs/49900581208/artifacts/17046463864) · [run details](https://github.com/Taim-1/Fable/actions/runs/49900581208). This is a debug QA build for device testing, not a production/store release.
- Responsive Visual QA on this migration still fails eight existing assertions across small phone/tablet layouts and Arabic setup, including bottom navigation viewport bounds and the React `fetchPriority` warning. These are unrelated to the Draw & Guess engine changes; preserve assertions while fixing the layout and warning.
- Production release build remains gated because the full Outside library still does not contain exactly 100,000 validated concepts.
- No iOS/Xcode build has been run.
- No LAN, hotspot, Android/iOS host-client, or device-level performance tests have been run.
- External-network blocking is not yet implemented or proven.

## Known issues and remaining work

1. Complete visual QA repairs: investigate the off-viewport bottom navigation and correct the React fetchPriority warning without weakening layout checks.
2. Add DevTransport for deterministic multi-device flow tests.
3. Add generic engine persistence envelopes and recovery/migration tests across games.
4. Migrate Mafia without changing its role rules, night sequence, moderator modes, ballot behavior, or scoring.
5. Add role-specific secret-leak tests before wiring Mafia to a multi-device transport.
6. Implement Imposter Draw with vector strokes and one stroke per player by default.
7. Implement and device-test native Android and iOS LAN host/client adapters using the same protocol.
8. Add runtime message schemas, limits, rate control, reconnection, and failure injection.
9. Complete the word library, external-network protections, backup/privacy review, and visual QA.

## Next step

Continue Phase 1 by migrating Mafia through the same engine contract. Seven games now use pure engines: Word Chain, Most Likely To, Charades, Guess the Word, Who Am I?, Draw & Guess, and Outside the Story. Keep the existing rules, role flows, automatic/external moderator modes, and scoring unchanged. Do not start LAN sockets or the next product phase until Mafia's secret-view tests, generic persistence, and transport integration have a reliable foundation.
