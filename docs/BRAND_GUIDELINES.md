# FABLE Visual Identity

## Brand position

FABLE is a premium social party-games experience. It should feel polished, expressive and welcoming: elegant enough to feel carefully designed, but warm and energetic enough for a shared game night.

The visual identity is independent from AUREL and must never inherit a music-player or luxury-fashion identity.

## Core direction

- Deep sapphire and slate-blue foundations, pearl surfaces and typography, soft jade accents, and muted rose highlights.
- A custom flowing F monogram paired with the FABLE wordmark.
- A refined editorial serif treatment for the wordmark, paired with a clear UI sans-serif stack that supports Arabic.
- Large, game-specific cover artwork is a primary part of the product, not a decorative thumbnail.
- Calm depth, controlled shadows, restrained gradients and smooth motion.

## Palette

| Role | HEX |
| --- | --- |
| Midnight sapphire | `#1C2D4A` |
| Sapphire surface | `#2B4262` |
| Slate blue | `#344F78` |
| Pearl | `#F4F5F3` |
| Soft jade | `#7ACFC3` |
| Muted rose | `#E5A097` |
| Cool mist | `#C1CAD7` |

Use jade for positive interaction and focus states; use muted rose sparingly for emphasis. Do not turn rose into a gold replacement or make every element brightly colored.

## Logo and typography

- Use `public/brand/fable-mark.svg` for the custom monogram and `public/brand/fable-wordmark.svg` for the wordmark.
- Use the same mark and wordmark lockup in the home header, hero, settings/about panel and game-session headers.
- Native Android launcher and splash assets should stay visually aligned with the same monogram.
- UI typography uses the local system stack with Arabic fallback: Inter, Noto Sans Arabic, Segoe UI and system sans-serif.
- The display wordmark uses an editorial serif fallback stack. Do not replace it with the previous heavy geometric lettering.

## Game artwork

The eight covers use a dedicated cinematic art direction documented in [`docs/GAME_ART_GUIDE_AR.md`](GAME_ART_GUIDE_AR.md). It is separate from the app's fixed sapphire, pearl, jade and muted-rose interface palette: espresso-black shadows and champagne-metal highlights belong to the artwork only.

Every cover must be an individual portrait image with a **3:4** aspect ratio. Keep the lower third visually quieter and darker for a title overlay. Use one dramatic light source, painterly photographic texture, fine film grain, shallow depth of field and soft volumetric haze. Do not place text, letters, numbers, logos or watermarks inside the image. Keep the style consistent across all eight covers and use the exact game-specific descriptions and accent colors in the art guide.

| Game | Artwork accent |
| --- | --- |
| Mafia | `#9A3B2E` |
| Outside the Story | `#4E7A8C` |
| Who Am I? | `#C08A4A` |
| Guess the Word | `#4FA89B` |
| Charades | `#C4607A` |
| Most Likely To | `#7C86C9` |
| Word Chain | `#8FA05A` |
| Draw & Guess | `#D9A441` |

The same final cover must be used on the home card, player setup screen and in-session header. Keep all finished images bundled locally so the games remain available offline. Do not mix temporary placeholder artwork with the finished set in a release build.

## Do not use

- Crowns, royal crests or palace motifs.
- The previous F monogram or previous heavy geometric wordmark.
- Black-and-gold luxury styling.
- Childish emoji-led interfaces, generic clip-art mascots or tiny icon-only game cards.
- A generic Material template that replaces FABLE's own identity.

## Product consistency

Keep portrait-first layouts, Arabic RTL and the English/French/Spanish LTR layouts. Preserve the eight approved games and their mechanics; visual work must not change game rules or score logic. All decorative motion must respect the reduced-motion preference.
