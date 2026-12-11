# FABLE × NIGHTVERSE — Visual Identity Guide

## Product direction

FABLE is the product name and eight-game platform. The NIGHTVERSE concept contributes the cinematic world, moonlit atmosphere, layered depth, rich artwork cards, and polished game-hub composition. FABLE keeps its social, playful identity and the eight approved games.

The result should feel like a complete social game universe: mysterious and atmospheric at first glance, friendly and easy to play once the group enters a game.

## Visual pillars

- Cinematic night environments with a clear foreground, middle distance, and background.
- A deep navy/indigo base with theme-aware color accents.
- Soft light, selective glow, layered glass surfaces, and restrained metallic details.
- Large original game art; every game has its own visual metaphor and game-specific accent.
- Readable typography and clear touch targets. Effects must never obscure information or controls.
- A consistent responsive experience across wide screens and mobile portrait.

## Brand mark and wordmark

- Use `public/brand/fable-mark.svg` for the flowing ribbon F.
- The app wordmark is live text in `src/app/components/Brand.tsx` to avoid font rendering and stretch inconsistencies.
- Keep the mark and wordmark independently sized.
- Keep one brand lockup in the home header; do not duplicate large logos across the hero.
- Keep the logo readable against all ten theme palettes.

## Theme system

Ten selectable themes must change the shared application environment, not merely one button color:

1. Violet Night
2. Ember
3. Frost
4. Nebula
5. Dark Neon
6. Royal Gold
7. Ocean Blue
8. Crimson
9. Emerald Forest
10. Cyberpunk

Each theme owns its background, surfaces, panel color, primary and secondary accents, glow, atmosphere gradient, borders, text/muted colors, and particle tint. The current theme must also tint the shared WebGL world canvas.

Game card accents remain unique per game so users can distinguish the catalogue even when switching themes.

## 3D world rendering

- The default renderer is a custom WebGL 3D canvas.
- The world renderer uses perspective rays, illuminated spherical geometry, a ring plane, and depth-based 3D star positions.
- WebGL is the default in Automatic, Balanced, and Battery Saver modes when supported.
- Safe Mode and devices without usable WebGL use the Canvas2D fallback.
- Reduced Motion renders a stable frame without continuous animation.
- Pause the animation loop while the document is hidden.
- Keep the renderer local; do not load remote models, textures, shaders, or WebGL libraries at runtime.

## UI surfaces and motion

- Use depth and blur selectively: hero imagery, glass panels, card overlays, and navigation surfaces.
- Use spring-like transitions for entry and selection, but prefer short feedback for repeated controls.
- Buttons need pressed, focus-visible, selected, and disabled states.
- Honor reduced motion throughout shared transitions and ambient effects.
- Maintain good contrast in every theme, including Arabic text.

## Game artwork

The eight artworks live in `public/games/`. Keep a shared editorial illustration language but different subjects, silhouettes, and accents:

| Game | Visual idea | Accent |
| --- | --- | --- |
| Mafia | A secret dossier, shadowed card, or watchful eye | Warm coral |
| Outside the Story | Different paths and one outsider | Jade |
| Who Am I? | A person and an unknown identity | Periwinkle |
| Guess the Word | Letter tiles and a question | Warm yellow |
| Charades | Expressive theatrical faces | Rose |
| Most Likely To | A clear winning choice | Lime |
| Word Chain | Interlocking links | Sky blue |
| Draw & Guess | Sketch surface and pencil | Soft orange |

Use portrait artwork on mobile and crop carefully in landscape cards. Do not rely on emoji as artwork or use stock imagery as a substitute for the original art direction.

## Avoid

- Generic Material defaults that erase the FABLE identity.
- Repeating the same image composition with only a different tint.
- Excessive glass, blur, bloom, or animated particles that compete with the game content.
- Small text, crowded cards, or controls positioned too close together.
- A second independent visual system inside an individual game.
