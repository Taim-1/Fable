# FABLE — Outside the Story content library plan

## Confirmed product requirement
The game must offer ten large, image-led categories. The long-term target is **1,000,000 distinct, usable entries per category**. The interface must not display the library size.

Suggested starting categories:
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

Category names and their visual artwork are presentation metadata. Each entry must be a simple, familiar word or short phrase suitable for a quick social deduction round.

## Content record
Each entry should have:
- Stable unique ID.
- Category ID.
- Arabic display term.
- Optional localized English, French, and Spanish terms.
- Familiarity / difficulty rating.
- Optional alias set for spelling variants.
- Review status and source/provenance metadata.

## Anti-repeat rules
- Persist used entry IDs per category and device.
- Never repeat an entry while unused entries remain in that category.
- Avoid near-duplicate aliases and variants in the same cycle.
- Shuffle only the currently unused eligible entries.
- When the entire eligible category pack is exhausted, begin a new cycle and avoid immediately repeating the last entry.
- Keep the history compact; use a versioned storage schema and support migrations.

## Scale and performance
Do not bundle a million repeated or randomly fabricated strings into the initial app. Build a content-pack pipeline:
- Import reviewed source datasets in chunks.
- Normalize Unicode and Arabic spelling consistently.
- Deduplicate exact matches and near-duplicates.
- Validate that each entry belongs to its category and is suitable for the game.
- Generate compact indexed packs for offline use.
- Load only the selected category pack and use pagination/chunking.
- Report real validated counts in developer tooling only, never as a marketing claim unless verified.

## Current repository status
The repository currently contains 108 curated starter entries across the ten categories (18 place entries and 10 entries in each of the other nine categories), localized in Arabic, English, French, and Spanish. This is a starter library, not one million entries per category. The million-entry requirement is a target and must not be represented as completed until real content has been sourced, reviewed, packaged, and tested. Category artwork and the ten-category picker are implemented. Persistent history is scoped independently per category, and tests cover category isolation. The next content phases must expand each bank in reviewed batches, with native-speaker review before claiming production completeness.
