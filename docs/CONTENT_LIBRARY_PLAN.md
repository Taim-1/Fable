# FABLE — Outside the Story content library plan

## Confirmed product requirement

The current release target is **12,500 distinct, usable entries per category** across eight image-led categories: **100,000 concepts per language**. Each concept carries Arabic, English, French, and Spanish labels, for **400,000 localized labels overall**. The app must never display the library size as promotional copy.

The eight categories are:
1. Food
2. Drinks
3. Places
4. Animals
5. Tools
6. Clothing
7. Sports
8. Transport

The ninth picker option is **All**, a virtual selection that combines the eight packs and deduplicates entries across categories; it is not a separate content pack.

Category names and artwork are presentation metadata. Every entry must be a familiar, simple word or short phrase suitable for a quick social deduction round and appropriate for the intended audience.

## Content record

Each entry must have:
- Stable unique ID and source entity ID.
- Category ID.
- Arabic, English, French, and Spanish display terms; all four are required for an entry to be included.
- Source/provenance metadata.
- Optional alias set for spelling variants.
- A quality/review status for future editorial review.

## Anti-repeat rules

- Persist used entry IDs per category and device.
- Never repeat an entry while unused entries remain in that category.
- Avoid near-duplicate aliases and variants in the same cycle.
- Shuffle only the currently unused eligible entries.
- When the entire eligible category pack is exhausted, begin a new cycle and avoid immediately repeating the last entry.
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

The current builder targets 12,500 entries per category using Wikidata structured data. It collects both named instances and category subclasses, uses bounded cursor pages, and can resume older checkpoints while rescanning roots after a query-revision change. It requires review of category relevance and localization quality: missing Arabic, English, French, or Spanish labels must exclude the entry; English fallback and fabricated translations are not accepted.

## Current repository status

The repository contains 158 curated starter entries across the eight categories (18 place entries and 20 entries in each of the other seven categories), localized in Arabic, English, French, and Spanish. These starter entries are not the 12,500-entry packs.

The nine-option picker (eight categories plus All), category artwork, per-category persistent usage history, and anti-repeat tests are implemented. The GitHub Actions workflow and resumable builder are configured to collect and validate 12,500 fully localized entries per category, then run typecheck, tests, and the production build before committing generated offline packs.

Do not claim the 100,000-entry library is complete until all eight generated JSON packs and their manifest exist in the repository, each category has exactly 12,500 distinct validated entries, and the packaged app has passed verification.
