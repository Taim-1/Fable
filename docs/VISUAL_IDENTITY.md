# FABLE Visual Identity

## Source of truth

The approved FABLE home-screen reference is stored at `docs/previews/fable-approved-home-reference.webp`. It defines the exact composition, hierarchy, purple F logo, cinematic night landscape, four-card page, navigation, and signature. FABLE is the product name everywhere. Any night-world language describes atmosphere only; it is not a second brand.

## Brand lockup

- Purple angular F monogram.
- Spaced uppercase FABLE wordmark.
- No NIGHTVERSE wordmark or product naming.
- App icon uses the same F monogram on a deep-night rounded square.

## Fixed palette

| Role | Hex |
|---|---|
| Background | `#080F22` |
| Surface | `#121F3D` |
| Panel | `#1C2C50` |
| Blue highlight | `#8EA4FF` |
| Purple highlight | `#9B92FF` |
| Soft violet light | `#C99DFF` |
| Main text | `#F4F5FF` |
| Secondary text | `#B8C4E8` |

The palette is fixed. There is no theme picker.

## Home layout

- Header: FABLE lockup at top-left; language and round settings affordance at top-right.
- Hero: full-width local night photograph with a moonlit castle/water atmosphere and subtle blue-violet shade.
- Hero copy: PLAY · CONNECT · EXPLORE; Welcome to Fable; Four games. Endless moments. Same universe.
- Catalogue: four large real-photo cards in a single desktop row. Eight games are split across two pages, with two narrow page indicators below.
- Card anatomy: real full-bleed photo, a compact game-specific badge, title, short localized description, player count, and circular arrow.
- Footer composition: invitation pill left, centered glass Home / Games / Settings bar, handwritten More Than Games signature right.

## Real game photography

All eight game cards use their own original photographic JPEGs in `public/games/photos/`. The hero uses the local castle-at-night photograph in `public/brand/nightverse-world.jpg`. The hero filename is a historical asset path only; the rendered product identity is FABLE.

Images remain local and precached for offline use. Credits and licence metadata live in `public/games/photos/credits.json`. Do not substitute generated, vector-drawn, emoji, or remote runtime imagery for the approved photo assets.

## Responsive and accessible behavior

Desktop keeps four cards visible per page. Tablet and portrait layouts reflow to two columns without changing the product identity. Arabic uses RTL; English, French, and Spanish use LTR. Keep contrast readable, hit targets comfortable, animation deliberate, and reduced-motion behavior respected.


## All-game consistency

The screenshot reference defines the entire product identity, not only the landing page. Every screen uses the FABLE lockup and purple monogram; setup and live-game screens reuse the selected game's own real photographic cover in a full-bleed banner; settings and gameplay retain the same moonlit world ambience; and all action panels use the same deep sapphire surfaces, fine violet-blue borders, and restrained purple highlights. Each game's content and mechanics remain distinct, while its framing, typography, photo treatment, and interaction surfaces remain recognizably FABLE.
