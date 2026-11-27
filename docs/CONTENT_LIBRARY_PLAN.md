# FABLE — Outside the Story content library plan

## Confirmed product requirement

The current release target is **10,000 distinct, usable entries per category** across ten image-led categories: **100,000 entries total**. The app must never display the library size as promotional copy.

The ten categories are:
1. Food
2. Drinks
3. Places
4. Animals
5. Professions
6. Tools
7. Clothing
8. Sports
9. Transport
10. Nature

Category names and artwork are presentation metadata. Every entry must be a familiar, simple word or short phrase suitable for a quick social deduction round and appropriate for the intended audience.

## Content record

Each entry must have:
- Stable unique ID and source entity ID.
- Category ID.
- Arabic display term.
- English, French, and Spanish display terms where available.
- Source/provenance metadata.
- Optional alias set for spelling variants.
- A quality/review status for future editorial review.

## Anti-repeat rules

- Persist used entry IDs per category and device.
- Never repeat an entry while unused entries remain in that category.
- Avoid near-duplicate aliases and variants in the same cycle.
- Shuffle only the currently unused eligible entries.
- When the entire eligible category pack is exhausted, begin a new cycle automatically and avoid immediately repeating the last content family whenever at least two distinct eligible families exist. Content exhaustion must never end or block a game session; the pool is recycled in a fresh cycle.
- Keep history compact; use a versioned storage schema and support migrations.

## Scale and performance

Build the library through a reproducible content-pack pipeline:
- Import source datasets in resumable chunks.
- Normalize Unicode and Arabic spelling consistently.
- Deduplicate stable entity IDs and visible labels within each category.
- Validate category relevance, language coverage, and age-appropriate suitability.
- Generate compact indexed packs for offline use.
- Load only the selected category pack and use pagination/chunking.
- Report actual validated counts in developer tooling only.
- Never pad a category with meaningless combinations, repeated strings, or fabricated variants to reach the target.

The current builder targets 10,000 entries per category using Wikidata structured data. It collects both named instances and category subclasses, uses bounded cursor pages, and can resume older checkpoints while rescanning roots after a query-revision change. It requires review of category relevance and localization quality: missing Arabic, French, or Spanish labels must not silently be treated as professionally translated content merely because an English fallback exists.

## Game rules and replay

- Every approved game has a localized in-app rulebook in Arabic, English, French, and Spanish. Rule text must describe the actual implemented player flow, time limits, vote restrictions, and scoring.
- Every prompt-based game uses the same cycle-based anti-repeat engine. Repeated play continues after a finite pack is exhausted; the new cycle avoids an immediate repeat where the pack contains more than one distinct content family.
- Outside the Story maintains a separate persistent history for each category so playing Food does not consume the Places pool.
- The 10,000-entry target per Outside category is the planned content size, not a claim that these packs are already committed. The curated fallback remains playable and also cycles; it is much smaller than the target.

## App-wide experience decisions

- The full app follows the device orientation: portrait and landscape are both supported, with no portrait-only lock.
- The app should preserve the current game phase, active drawing, timer state, scores, and player hand-off when the device rotates.
- The core identity remains graphite black and champagne gold, with restrained violet/plum and warm playful accents in game surfaces and art.
- End-of-game flow has two primary choices: continue with the current score (then repeat the same game or choose another game), or start a fresh game night and reset the current session scores. Saved player names and preferences are not erased by a fresh night.

## Current repository status

The repository contains 198 curated starter entries across the ten categories (18 place entries and 20 entries in each of the other nine categories), localized in Arabic, English, French, and Spanish. These starter entries are not the 10,000-entry packs.

The ten-category picker, category artwork, per-category persistent usage history, and anti-repeat tests are implemented. The GitHub Actions workflow and resumable builder are configured to collect and validate 10,000 entries per category, then run typecheck, tests, and the production build before committing generated offline packs.

Do not claim the 100,000-entry library is complete until all ten generated JSON packs and their manifest exist in the repository, each category has exactly 10,000 distinct validated entries, and the packaged app has passed verification.
