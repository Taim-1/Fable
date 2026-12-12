# FABLE — Competitive integration blueprint

Last updated: 4 December 2026

## Product decision

FABLE remains one original, offline-first shared-phone party app with exactly the eight approved games. We borrow proven *interaction patterns* from successful party games; we do not embed other apps, copy proprietary decks, reuse their artwork, or reproduce their branded wording.

The target is a coherent FABLE game-night experience, not eight unrelated clones.

## Reference-to-FABLE mapping

| Reference pattern | FABLE destination | Product treatment |
| --- | --- | --- |
| Heads Up! — fast pass-and-play handoff and immediately readable prompts | Charades, Guess the Word, Who Am I? | Reuse one consistent private-handoff flow, clear active-player identity, large prompt reveal, and reliable timer states. |
| Charades apps — familiar, broad prompt decks | Charades, Draw & Guess, Who Am I? | Use FABLE-owned multilingual prompt packs, difficulty/familiarity metadata, and no-repeat history. Never import another app's deck. |
| Taboo — explain a target without using restricted clues | Guess the Word | Add an optional FABLE-original challenge rule only after a reviewed multilingual forbidden-word bank exists. It must be optional and must not break the current classic mode. |
| Psych! — bluffing and social reveal | Outside the Story, Mafia | Improve reveal pacing, private information boundaries, voting clarity, and end-of-round explanation while preserving the approved rules. |
| Jackbox — varied social interaction and strong round endings | Most Likely To and shared game-night shell | Improve voting reveal, transitions, score recap, replay, and choose-next-game actions. Do not add unapproved games. |
| Party-game collections — quick discovery | Home screen and game-night flow | Offer a quick-start/random approved game entry point and a deliberate multi-game night flow, always retaining the existing player roster and session scores. |

## Shared platform features to standardize

1. **Private handoff:** a single reusable component and state model for passing the phone, hiding the previous player's information, confirming readiness, and revealing only the next player's content.
2. **Round clock:** one timer contract with pause/resume, timeout handling, reduced-motion support, and no duplicate intervals after orientation changes or app backgrounding.
3. **Prompt engine:** typed prompt metadata for language, category, familiarity, difficulty, and content family; deterministic test hooks; no-repeat selection until a pack is exhausted.
4. **Scoring contract:** game modules emit explicit scoring events; the tournament layer remains the only owner of cross-game totals. UI must never award points merely because a screen was opened or a drawing was submitted.
5. **Round-end contract:** consistent result summary with points earned, current standings, replay, choose another approved game, and start a fresh game night.
6. **Accessibility and localization:** Arabic RTL, English/French/Spanish LTR, large touch targets, readable contrast, keyboard-safe inputs, and reduced-motion behavior.
7. **Offline-first operation:** all launch-critical rules, prompt packs, and artwork ship locally. No required sign-in, network call, or external app launch during play.

## Delivery order

### Phase 1 — audit and shared foundations
- Audit all eight game flows against the approved rulebook.
- Identify duplicated handoff, timer, prompt selection, and result UI.
- Add focused unit tests before extracting shared behavior.
- Preserve all current player-facing rules and the eight-game catalogue.

### Phase 2 — recognizable party-game polish
- Standardize handoff and prompt reveal.
- Improve timer feedback and timeout recovery.
- Add a quick-start path that chooses only from the eight approved games.
- Make end-of-round actions consistent across games.

### Phase 3 — richer original modes
- Add an optional Taboo-like clue restriction to Guess the Word only after four-language forbidden-word packs pass quality checks.
- Add difficulty/familiarity filters where they improve a game without fragmenting the library.
- Add a multi-game FABLE Mix flow with clear opt-in and score carry-over.

### Phase 4 — quality and release
- Run typecheck, all unit tests, content validation, web production build, Android debug build, and artifact inspection.
- Verify private handoff, scoring, orientation changes, background/resume, and low-end Android performance.
- Keep the release PR in Draft until all checks and real-device checks are complete.

## Non-negotiable safeguards

- Exactly eight approved games; no ninth game without explicit user approval.
- Do not copy competitor names, logos, illustrations, source code, paid content, or proprietary prompt decks.
- Never lower word familiarity or translation quality to inflate library counts.
- Keep existing FABLE rules and visual identity authoritative.
- Do not claim a feature, test, or APK is complete until it has been implemented and verified.
