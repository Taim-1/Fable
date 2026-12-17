# FABLE Architecture

## Product constraints

- Exactly two play modes: Pass & Play and Local Wi-Fi.
- The installed app works offline; LAN traffic is limited to the local game room.
- No accounts, remote game servers, online matchmaking, voice chat, bots, ads, analytics, tracking, or external runtime requests.
- Arabic-first UI with Arabic, English, French, and Spanish.
- Portrait is the default orientation; the user may enable landscape support in Settings.
- Existing game rules must not change without explicit approval.
- Android and iOS are both planned first-class platforms. Either platform can host or join the same Local Wi-Fi room.

## Approved product decisions

- Home hero direction: Skycity, a distinctive celestial city above a lake.
- Brand: FABLE's violet F mark, deep navy, violet/blue lighting, cinematic local artwork.
- Hero tagline: a new line without a game count. Final wording remains open.
- LAN topology: exactly one authoritative host per room; the host may be Android or iOS.
- Mafia moderator: both automatic in-app moderation and external moderator modes.
- Imposter Draw: one continuous stroke per player by default.
- Orientation: portrait by default, with optional landscape.

## Target architecture

### Game engine

Each game will expose one pure engine contract:

- `init(config, rng) -> Result<state>`
- `reduce(state, action, ctx{seat, now}) -> Result<state>`
- `view(state, viewer) -> ViewModel`

Engines must not access React, browser storage, clocks, network APIs, or ambient randomness. Random choices are seeded at initialization and represented in serializable state where future transitions depend on them. The host supplies authoritative timestamps. Initialization, transitions, and serialization errors are returned as classified results.

### Seats

A seat is a player position owned by a device. A device may own multiple seats. Seat identity is distinct from device identity and display name. A viewer contains the exact seat IDs assigned to its device and an optional active seat for private Pass & Play handoff. Being the host does not grant extra permission to view another player's secret.

### Transport

- `LocalTransport`: in-process implementation for Pass & Play.
- `LanTransport`: future platform-neutral host-authoritative LAN endpoint.
- `DevTransport`: test-only deterministic in-process transport that simulates multiple device endpoints over one authoritative state; it opens no sockets and is not a production LAN implementation.

The transport interface is viewer-scoped. It accepts seat-scoped intents and exposes only the current viewer's projection or a revision notification. A LAN client does not own or receive the engine's full state.

### Cross-platform LAN adapter boundary

The JSON protocol and game rules are platform-neutral. The native adapters provide the same operations on both platforms:

| Capability | Android | iOS |
|---|---|---|
| Capacitor bridge | Kotlin plugin | Swift plugin |
| Host listener | Native TCP/WebSocket listener | Network.framework listener |
| Client connection | Native socket/WebSocket client | Network.framework connection |
| Room discovery | Android NSD | Bonjour via Network.framework |
| Service type | `_fable._tcp` | `_fable._tcp` |
| Host role | Supported | Supported |
| Client role | Supported | Supported |

The native adapter must implement the same framing, message limits, sequencing, authentication, and error mapping. No platform-specific game rules are allowed.

On iOS, the native target must include a user-facing `NSLocalNetworkUsageDescription` and the Bonjour service declaration in `NSBonjourServices`. Local Network permission denial must produce an actionable diagnostic and retain QR/manual join as a fallback. Do not request the multicast entitlement unless the selected discovery implementation actually requires raw multicast/broadcast operations.

On Android, permission behavior must be tied to the actual target SDK. In particular, Android 17 (API 37) introduces `ACCESS_LOCAL_NETWORK` for apps targeting API 37 or higher. Older target SDKs must not add or request it prematurely. Multicast reception behavior also varies by Android release and extension level.

The Android and iOS host implementations must be tested in both directions. The room protocol must not identify an Android-only host or assume one fixed hotspot gateway address.

### Incremental migration

1. Introduce the shared engine, seat, result, and transport contracts.
2. Use LocalTransport as the first adapter without changing existing session screens.
3. Migrate one game at a time. Word Chain, Most Likely To, Charades, Guess the Word, Who Am I?, Draw & Guess, and Outside the Story now use pure engines. Their existing session UI delegates validation, ballots, timed scoring, team scoring, private handoffs, question flow, artist selection, drawing phases, outsider selection, vote resolution, scoring and final guessing to those engines. All seven adapters also route accepted session actions through `dispatchLocalSnapshotAction` and view projections through `getLocalSnapshotView`, using a transitional per-operation LocalTransport snapshot bridge.
4. Preserve old session checkpoints through compatibility adapters: Word Chain replays its accepted word list, Most Likely To replays its previous index-based ballot, Charades restores its previous player index, round score, and per-player streaks, Guess the Word restores its two team totals and active player index, Who Am I? restores its selected identity, completed private handoffs, question count, active question, response, and final score, Draw & Guess restores its selected artist and drawing/review/result phase, and Outside the Story replays its outsider index, completed private handoffs, ballot list, vote index, final guess and score. Drawing snapshots and Outside category/content selection remain in session UI state. Compare the old and new visible outcomes during migration.
5. Add per-viewer secret-leak tests before migrating hidden-information games.
6. Migrate Mafia after the permission model is covered by tests. **Completed:** the active Mafia route now uses the pure Mafia engine, viewer-scoped projections, legacy checkpoint restoration, and LocalTransport for Pass & Play.
7. Add Imposter Draw as a new engine using vector strokes.
8. Add native Android and iOS LAN adapters against the same protocol; validate host/client in both OS directions.

### Pass & Play snapshot bridge status

All seven game flows hosted by `StandardGameSession` now submit accepted actions through `dispatchLocalSnapshotAction` and read viewer-scoped projections through `getLocalSnapshotView`. Each helper reconstructs an in-process `LocalTransport` from the latest session checkpoint for one operation. The checkpoint remains durable in the existing session state layer. This closes the per-operation transport boundary migration, but it is intentionally transitional: a persistent session-owned LocalTransport is a separate follow-up, and this bridge does not create sockets, discover peers, or provide LAN networking. The active Mafia route already owns its LocalTransport for the life of the session.

### Session orchestration decomposition

- Presentation extraction is in place for Outside category selection/discussion/final guess; Who Am I? question/answer/response/final guess; Draw & Guess drawing/review; Word and Charades timed prompts/results; Word Chain play/result; shared voting/handoff; session intro/private reveal; and shared round results. These panels receive display data and callbacks; game rules and state transitions remain in engines/adapters.
- `useStandardSessionContent` owns regular content loading, Outside category-bank fallback, all-category pool lifecycle, pack-status refresh and category release.
- `useWordChainSession` owns Word Chain's existing persisted state keys, round initialization, action submission, retryable input handling, duplicate-result handling, scoring callback and reset. The original checkpoint keys are preserved so existing saved sessions remain readable.
- `useMostLikelySession` owns the existing `standard.most-likely-engine-state` checkpoint, round initialization, legacy ballot restoration, vote submission, private handoff gating, winner/tie scoring, awards and reset. It preserves self-voting and tie behavior, and never exposes individual ballots through the viewer projection.
- `useCharadesSession` owns `standard.charades-engine-state` and `standard.charades-streaks`, including legacy checkpoint restoration, correct/incorrect/timeout scoring, turn advancement, awards and reset. Resetting the engine between rounds preserves the per-player streak table, matching the existing session behavior.
- `useWordSession` owns `standard.word-engine-state` and `standard.scores`, restores legacy team totals and active-seat checkpoints, starts and advances rounds, resolves timed outcomes, and emits team-score awards. Starting a new round from the ended engine state preserves both team totals.
- `useDrawSession` owns `standard.draw-engine-state` and `standard.last-draw-artist-index`, preserves artist rotation across resets, restores legacy drawing checkpoints, and owns artist-authorized start/finish/result transitions, scoring, award dispatch and duplicate-result protection. Drawing snapshots remain owned by the UI and are not moved into the engine.
- `StandardGameSession` still orchestrates two games' state restoration and transitions (Who Am I? and Outside the Story), shared timing, scoring and phase composition. Extract those controllers one game at a time, keeping legacy checkpoint keys and visible outcomes stable; do not close Phase 1 until regression coverage proves the boundary is complete.


## Current implementation baseline

- React 18, TypeScript 5.7, Vite 5, Capacitor 6.
- Eight existing games; Imposter Draw is not yet in the catalog.
- GameSession is already a lazy-loading router.
- GameSession is a lazy-loading router with a separate entry module for each of the eight existing games. StandardGameSession remains the shared session orchestrator for seven games, but its major visual flows have been extracted into game-specific and shared presentation modules. Its remaining work is primarily state restoration, game-specific action orchestration, timers, score lifecycle and composition cleanup.
- MafiaEngineSession is the active Mafia route and delegates game rules and transitions to the pure Mafia engine.
- Outside category selection/discussion/final-guess, Who Am I? question/answer/response/final-guess, Draw & Guess drawing/review, shared Word/Charades timed prompt/turn-result, Word Chain play/result, shared voting/handoff, session intro/private reveal, and the standard multi-game result screen are now extracted into small presentation modules; the parent session retains orchestration, state, scoring, privacy timing, and callbacks.
- DrawingBoard uses Canvas2D and ImageData snapshots.
- Storage uses localStorage with native Preferences mirroring and additional IndexedDB support.
- The initial GameEngine and LocalTransport contracts now exist.
- Word Chain now uses its pure engine from the existing StandardGameSession UI, with engine state saved through the existing session checkpoint mechanism. During the incremental migration, accepted Pass & Play actions pass through a LocalTransport snapshot bridge so seat authorization, reducer invocation, cloning, and commit notifications share the same transport boundary. This bridge is not a LAN implementation.
- Word Chain's old UI-only rules dependency has been removed from its session feature interface.
- Most Likely To now uses its pure engine for vote authorization, ballot recording, turn rotation, tie resolution, and winner selection. Its viewer projection exposes the vote count and final outcome but never individual ballots.
- Most Likely To restores its previous index-based vote checkpoint through a compatibility adapter.
- Charades now uses its pure engine for timed result scoring, timeout resets, per-player streaks, and player-turn progression. Its existing 60-second timer, one-to-three-point streak scoring, and pass-and-play UI remain unchanged.
- Charades restores the legacy session checkpoint with its current player index, round score, and per-player streak values; the full streak map stays in engine state and the viewer projection exposes only the active player's current streak.
- Guess the Word now uses its pure engine for alternating team assignment, correct/incorrect/timeout scoring, round completion, and next-player progression. Its existing 45-second timer, two-team alternating player order, and team-total display are unchanged.
- Guess the Word preserves both team totals across repeat rounds and restores the legacy team scores and active player index through a compatibility adapter.
- Who Am I? now uses its pure engine for non-repeating identity selection, private handoff progression, five yes/no questions, and the final three-point guess. The identity is absent from ordinary view projections and is exposed only to the active non-subject seat during its private reveal.
- Who Am I? restores legacy checkpoints across its private handoff, question, answer, response, final-guess, and result phases, including completed handoff count.
- Draw & Guess now uses its pure engine for non-repeating artist selection, drawing/review/result phase transitions, artist authorization, and one-point/zero-point scoring. Its 60-second drawing duration is defined with the engine; the prompt and Canvas2D image snapshots remain outside engine state.
- Draw & Guess keeps the Canvas2D toolbar, undo/redo/clear behavior, and eight-snapshot undo history in the presentation layer. Legacy session state restores the artist, phase, and result score.
- Outside the Story now uses its pure engine for no-repeat outsider selection, private word/outsider handoffs, turn-authorized votes, caught/escaped/tied vote resolution, the original two-point/three-point scoring, and final guesses. Its viewer projection never exposes individual ballots or another seat's private card.
- Outside the Story restores legacy intro, handoff/reveal, discussion, voting, final-guess, and result checkpoints by replaying the previously accepted actions. Its current category and word-bank loading stay outside the engine.
- Production LAN sockets and native Android/iOS adapters do not yet exist.

## Security invariants

- The host is the sole authority for LAN state transitions, regardless of platform.
- Clients send intents, never authoritative state mutations.
- Each viewer receives only its own ViewModel.
- Most Likely To's viewer projection must never include per-player ballots; it exposes only vote progress and the final public outcome.
- Charades' viewer projection must not expose the complete per-player streak map; it exposes only the active seat's current streak.
- Guess the Word's viewer projection exposes team totals and active-turn metadata only; prompt content and player-specific UI state remain outside the engine view.
- Who Am I?'s identity is exposed only to the currently active non-subject seat during private handoff, and the projection checks both seat ownership and device identity. General and unrelated-device views never contain the identity.
- Outside the Story's word is exposed only to the active non-outsider seat during that seat's private handoff. The outsider sees only their own status; unrelated devices never receive the word, outsider identity, or individual ballots.
- Draw & Guess's artist controls are exposed only to the active artist seat on its assigned device; the engine view and state do not contain the challenge prompt or canvas image data.
- Hidden information must not be included in broadcasts, snapshots, logs, or error messages.
- Every inbound LAN message will be schema-validated, size-limited, rate-limited, and version-checked.
- No external network destination is permitted at runtime.
- Host status alone never authorizes access to another player's private view.

## Serialization

Engine state must be JSON-compatible and versioned by a persistence envelope. Serialization and migration are explicit; malformed or unknown versions must not silently overwrite recoverable data. Engine state is cloned at transport boundaries so consumers cannot mutate the authoritative copy.


## Mafia engine migration status

The active MafiaSessionEntry routes to MafiaEngineSession, which uses the pure Mafia engine and compatibility adapter as its source of truth. It persists one validated engine snapshot, translates UI interactions to MafiaAction commands through the adapter, and renders the existing Pass & Play and External Moderator flows from a viewer-scoped MafiaView.

Legacy MafiaSession.tsx remains as a reference implementation, but it is no longer the active route. Existing checkpoints are restored by restoreMafiaSession; after migration, the engine snapshot is authoritative. Replaying a finished match resets the legacy phase marker so a stale pre-migration result cannot override the new match.

The viewer projection distinguishes the active Pass & Play seat, unrelated viewers and the explicitly assigned external moderator. Private roles, Detective results, action targets and ballots are projected only to the appropriate active seat or moderator context. In External Moderator mode, the console is omitted during private voting and elimination-ability stages. Each daytime voter gets a private handoff; the moderator sees neither individual targets nor ballot progress. Once the final ballot and any chained elimination ability are complete, the phone must be returned before the aggregate result or endgame role list is exposed.

The active session creates a LocalTransport for Pass & Play, dispatches typed MafiaAction commands through it, and renders the viewer-scoped MafiaView returned by that transport. This is still a one-device implementation; the room host/client coordinators and native LAN channels are not connected to the active Local Wi-Fi route. DevTransport verifies device-scoped projections, Android/iOS host-direction swaps, private night-target handoffs, and External Moderator projections across simulated endpoints. It does not simulate physical network traffic.
