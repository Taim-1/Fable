# FABLE Visual Identity

## Brand position

FABLE is a premium social party-game experience built around one shared phone. The interface should feel clear, energetic and considered: friendly enough for a group game night, polished enough to feel like a finished product.

## Core direction

- A deep ink-blue base, clean pearl text, jade as the primary interaction color and warm coral for small moments of emphasis.
- A simple geometric F monogram paired with a strong, readable FABLE wordmark.
- A single consistent brand lockup. Do not duplicate the logo within the same screen.
- Large, individual game artwork with a consistent illustration language.
- Clear hierarchy and generous spacing before decoration. Avoid glass-heavy surfaces, excessive glow and unnecessary animation.

## Palette

| Role | HEX |
| --- | --- |
| Ink background | `#101B27` |
| Deep surface | `#1B2A3A` |
| Pearl | `#F4F7F2` |
| Jade | `#72DCC9` |
| Coral | `#FF9875` |
| Blue | `#8BB9FF` |
| Warm yellow | `#FFD27A` |
| Rose | `#FF9AAF` |
| Lime | `#D6EE82` |
| Orange | `#FFB16E` |

Use jade for primary actions, focus and selected states. Coral is a secondary accent. Other colors belong to individual game artwork and should not be spread across the general interface.

## Logo and typography

- Use `public/brand/fable-mark.svg` for the F monogram.
- The application wordmark is live text in `src/app/components/Brand.tsx`, not a rasterized image or a serif SVG.
- Keep the mark and wordmark independently sized; never stretch both into square image boxes.
- The logo appears once in the home header and in appropriate about/session locations. Do not repeat a second oversized logo in the hero.
- Use a clean system sans-serif stack with Arabic support. Avoid serif or widely tracked display typography for ordinary UI copy.

## Game artwork

The eight artworks live in `public/games/` and use a unified flat editorial vector style. Every game has one clear central idea, a dark ink-blue backdrop, and its own restrained accent color.

- Keep every artwork portrait at a 3:4 ratio.
- Use simple shapes and readable silhouettes that remain clear on a small phone screen.
- Give each game its own recognizable visual metaphor; do not repeat one generic composition with only a color change.
- Avoid metallic gold, cinematic smoke, artificial blur, busy scenes, decorative text, watermarks and stock imagery.
- Keep the same artwork on the home card, player setup and game-session header. Bundle it locally for offline availability.

| Game | Visual idea | Accent |
| --- | --- | --- |
| Mafia | A face-down secret card / watchful eye | `#FF8F72` |
| Outside the Story | Different paths / one outsider | `#70DCCB` |
| Who Am I? | A person and a question mark | `#8BB9FF` |
| Guess the Word | Letter and question tiles | `#FFD27A` |
| Charades | Two expressive theatrical faces | `#FF9AAF` |
| Most Likely To | A clear winner among choices | `#D6EE82` |
| Word Chain | Interlocking links | `#8ABAF5` |
| Draw & Guess | A sketch sheet and pencil | `#FFB16E` |

## Do not use

- Crowns, royal crests, palaces or treasure imagery.
- The previous monogram or the old serif wordmark.
- Black-and-gold luxury styling or metallic trim.
- Crowded cinematic scenes, smoky glow effects or plastic 3D graphics.
- Emoji-led UI, tiny game thumbnails or unnecessary decoration.
- A generic Material template that replaces FABLE's identity.

## Product consistency

Keep Arabic RTL and English/French/Spanish LTR. Preserve the eight approved games and their mechanics; visual work must not change game rules or score logic. All decorative motion must respect the reduced-motion preference. Every control must have a clear pressed, selected, disabled and keyboard-focus state where relevant.
