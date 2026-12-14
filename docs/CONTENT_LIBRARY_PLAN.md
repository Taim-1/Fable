# FABLE — Outside the Story content library plan

## Confirmed product requirement

The current release target is **12,500 globally distinct, usable concepts per category** across eight image-led categories: **100,000 concepts total**. Each concept carries Arabic, English, French, and Spanish labels. The app must never display the library size as promotional copy.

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

The current builder targets 12,500 entries per category using Wikidata structured data. It collects named instances and category subclasses with bounded cursor pages. For Places, it also uses the pinned Audiala open-data catalogue (33,289 curated points of interest across 93 countries; CC BY 4.0) as a candidate source. English, French, and Spanish labels come from the Audiala record; the Arabic label must be fetched as a canonical Wikidata label. Candidates without canonical Wikidata labels in Arabic, English, French, and Spanish, an allowed place class, or at least 50 Wikimedia sitelinks are excluded. The pinned Audiala source is processed before broader Wikidata place roots. The source revision and required attribution are recorded in the generated manifest. All eight categories currently use a minimum of 50 Wikimedia sitelinks to widen source coverage while retaining the four-language canonical-label and category-quality filters.

A source-coverage extension appends additional Wikidata roots (without reordering or changing prior roots) to broaden candidate discovery for Animals (domesticated animals, pets, aquatic animals), Tools (home appliances, measuring instruments, stationery), Clothing (dresses, outerwear, sportswear), and Sports (water sports, ball games, racket sports, team sports). These additions are candidates only: each still passes the unchanged 50-sitelink minimum, category-specific exclusions, four canonical language-label requirements, and global de-duplication. Because roots are append-only, the collector can preserve already verified checkpoint rows and continue at the newly added roots. The quality workflow does not claim extra accepted entries until collection and validation finish.

## Current repository status

The curated, offline starter bank contains **766 distinct concepts** across the eight categories, localized in Arabic, English, French, and Spanish:

| Category | Curated starter concepts |
| --- | ---: |
| Food | 106 |
| Drinks | 89 |
| Places | 108 |
| Animals | 104 |
| Tools | 120 |
| Clothing | 101 |
| Sports | 55 |
| Transport | 83 |
| **Total** | **766** |

The committed Wikidata source packs still contain **125 source-backed entries**: Food 45, Drinks 1, Places 0, Animals 3, Tools 34, Clothing 11, Sports 19, and Transport 12. The latest recoverable checkpoint artifact (saved 12 December 2026 under collection revision 17) contains **13,798 preliminary source-backed rows**: Food 341, Drinks 40, Places 12,500, Animals 30, Tools 554, Clothing 48, Sports 166, and Transport 119. All eight category roots were exhausted at that revision, and seven categories remained far below 12,500. The checkpoint was not committed as app content. A spot audit found category contamination in that candidate set, including cleaning chemicals and medicines in Food, cheese and branded soft drinks in Drinks, events/awards/organizations in Places, taxonomic groups in Animals, plants and electronic components in Tools, smoking products in Clothing, video games in Sports, and space/military vehicle models in Transport. The category-quality filters have therefore been tightened and their per-category quality revisions increased; the old checkpoint must be recollected and revalidated before any candidate rows can be published. This historical checkpoint count is not a current app-pack count. Source-backed entries and curated entries remain reported separately because the runtime merges them and removes overlaps.

The nine-option picker (eight categories plus All), category artwork, per-category persistent usage history, and anti-repeat tests are implemented. The resumable builder and validators require all eight source packs to reach exactly 12,500 globally unique, fully localized entries before a full-library manifest can be published. Partial source packs remain playable alongside curated starters but are labelled as starter content, never as complete.

The current app-quality workflow verifies TypeScript and unit tests and keeps the production release build gated until the full source pack validation succeeds. Android debug builds are CI artifacts, not evidence of physical-device testing or a signed store release.

Do not claim the 100,000-entry library is complete until all eight generated JSON packs and their manifest exist in the repository, each category has exactly 12,500 distinct validated entries, the packaged app has passed verification, and real-device offline/gameplay checks have been completed.
