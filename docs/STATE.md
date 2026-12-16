# FABLE Project State

## Repository baseline

- Repository: Taim-1/Fable
- Active branch: main
- Baseline commit: 00e31d3e5791005a041b07244be2a5c690aa081f
- Stack: React 18, TypeScript 5.7, Vite 5, Capacitor 6
- Android package: com.fable.party

## Approved product decisions

- Exactly two play modes: Pass & Play and Local Wi-Fi.
- Offline after installation; LAN traffic only between devices in one room.
- No accounts, remote servers, online matchmaking, voice chat, bots, ads, analytics, or tracking.
- Eight existing games must retain their rules; Imposter Draw is the ninth game.
- Arabic-first with Arabic, English, French, and Spanish.
- Skycity hero direction above a lake.
- New hero tagline without a game count; proposed copy: "Play Together. Create Memories." (not yet shipped).
- One authoritative LAN host.
- Mafia supports automatic and external moderator modes.
- Imposter Draw defaults to one continuous stroke per player.
- Portrait default with optional landscape support.

## Existing implementation

- GameSession is already a lazy-loading router.
- StandardGameSession and MafiaSession contain substantial session orchestration.
- DrawingBoard uses Canvas2D and ImageData snapshots.
- Existing storage includes localStorage, Capacitor Preferences mirroring, and IndexedDB support.
- Eight game IDs are currently in the catalog; Imposter Draw is not yet registered.
- No production LAN transport exists.

## Phase 1 progress

- Added generic GameEngine, EngineResult, EngineContext, RandomSource, and Seat contracts.
- Added GameTransport contract.
- Added LocalTransport for in-process Pass & Play dispatch and viewer-specific projections.
- Added unit tests for authorization, timestamps, revision notifications, subscriber isolation, and viewer projection boundaries.
- Added initial live architecture and LAN protocol documents.
- Existing game screens and rules have not yet been migrated.

## Known issues and validation status

- No local Node environment was available during this GitHub-only edit; npm typecheck and Vitest have not been executed in this session.
- CI must validate the commit before further migration.
- Previous responsive visual QA had a failed run; inspect the exact job log before changing the workflow.
- No device-level LAN, hotspot, or battery tests have been run.
- External-network blocking is not yet implemented or proven.

## Next steps

1. Run npm run typecheck and npm test in CI.
2. Fix only confirmed failures without deleting existing tests or behavior.
3. Review the new contracts.
4. Implement the Word Chain engine as the first migrated game.
5. Add per-viewer secret-leak tests before migrating hidden-information games.
