# FABLE × NIGHTVERSE — Visual Identity Guide

## Product direction

FABLE is an offline-first, shared-device party game with eight approved games. Its presentation follows the supplied NightVerse reference: an atmospheric midnight landscape, a deep navy interface, softly illuminated violet-blue accents, and large real-photo cards. The brand remains FABLE.

## Visual pillars

- Photographic, cinematic night environments with clear depth.
- Deep navy backgrounds and layered blue surfaces.
- Selective violet and cool-blue highlights, with a different restrained accent for each game.
- Full-bleed, genuine photographs for game cards rather than vector scenes or emoji.
- Strong text contrast, generous spacing, and large touch targets.
- Responsive layout that feels composed on both wide and narrow screens.

## Brand mark and wordmark

- Use the NIGHTVERSE monogram and spaced NIGHTVERSE wordmark shown in the approved reference.
- Use the shared `Brand` component consistently in home, setup, session, and about screens.
- FABLE remains the repository and game collection identity; NIGHTVERSE is the visible universe brand used by the app shell.

## Fixed FABLE palette

| Role | Token | Hex |
|---|---|---|
| Background | Deep Night | `#080F22` |
| Surface | Midnight Blue | `#121F3D` |
| Panel | Night Sapphire | `#1C2C50` |
| Primary accent | Luminous Blue | `#8EA4FF` |
| Secondary accent | Soft Violet | `#C99DFF` |
| Main text | Moon Pearl | `#F4F5FF` |
| Supporting text | Cool Mist | `#B8C4E8` |

FABLE has one permanent palette; no user-selectable theme system. Game accents are permitted for their own photographic cards and must not fragment the overall night-world identity.

## Photography rules

- All eight game photographs are separate, genuine photographic assets in `public/games/photos/`.
- Keep the original photograph as the main card image. Use only a restrained bottom shade behind the game title and metadata.
- Reuse the exact same local photo on home, setup, and session surfaces for continuity.
- The hero background is a genuine night photograph, not an SVG illustration.
- Keep the source page, photographer, and license in `public/games/photos/credits.json`.
- Never load photographs from a live remote URL at runtime; include all images in the PWA precache and Android package.
- Do not use generated art, hand-drawn SVGs, gradients, or icons as substitutes for required photographic scenes.

## Game imagery accents

Each game has its own photograph and subtle accent:

| Game | Photo direction |
|---|---|
| Mafia | A fedora on a wooden table in a dim room |
| Outside the Story | A lone traveller beside a dramatic mountain lake |
| Who Am I? | A mysterious human silhouette in a beam of light |
| Guess the Word | A notebook, pen, and drawing materials |
| Charades | Theatrical masks and stage objects |
| Most Likely To | Friends playing a tabletop game together |
| Word Chain | Wooden letter tiles on a table |
| Draw & Guess | A person drawing at a desk with art supplies |

## Motion, accessibility, and layout

- Keep cards responsive, with four columns on wide desktop and two columns on tablets and phones.
- Use the same image in game setup and in the active session.
- Preserve Arabic RTL and English/French/Spanish LTR.
- Use accessible contrast, visible focus, and comfortable touch target sizes.
- Respect reduced-motion and pause ambient effects when the app is backgrounded.
- Avoid excessive glass, bloom, blur, and animation that competes with the photograph or gameplay.

## Protected product decisions

- Keep the approved eight-game catalogue.
- Keep the experience offline-first and local; no account or external backend is required for play.
- Do not remove branches or change product rules as part of visual work.
