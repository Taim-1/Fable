# FABLE visual identity

This is the current visual direction for FABLE. Treat it as the source of truth for brand and interface work until the product owner selects a different direction.

## Brand personality

FABLE is a premium social party-game experience. The brand should feel confident, elegant, memorable, warm, and lively. It must not look childish, corporate, royal, or like a luxury hotel.

## Logo system

- The primary symbol is a custom flowing **F** monogram built from broad rounded strokes and a subtle mint-to-coral ribbon finish.
- The letter F is intentionally bespoke. Do not revive the old F shape or its old font.
- No crown, royal decoration, generic play-button mark, or stacked chat-card symbol.
- Use the dedicated vector assets: `/brand/fable-mark.svg` and `/brand/fable-wordmark.svg`.
- Pair the symbol and wordmark in app headers, hero areas, game sessions, about screens, promotional art, and native launcher resources.
- Do not use a default serif luxury font for the FABLE wordmark.

## Color direction

| Role | Color | Hex |
|---|---|---|
| Ocean foundation | Deep lively blue | `#20365E` |
| Launcher blue | Sapphire | `#315DAB` |
| Surface | Clear blue | `#2D4A76` |
| Primary accent | Mint / aqua | `#63D9C9` |
| Secondary accent | Coral | `#FF8778` |
| Light paper | Soft blue-white | `#EAF3FF` |
| Supporting blue | Bright sky blue | `#6EA8FF` |
| Warm highlight | Sunny yellow | `#FFD36E` |

Do not default to black-and-gold/champagne. Avoid purple as the core palette, muddy brown/grey panels, and excessive glass effects. Use deep blue for contrast, balanced by light surfaces and expressive game colors.

## Game imagery

- All eight approved games have individual 640 × 420 bundled vector scenes in `public/games/`.
- Game artwork should be the main visual within each home card, not a tiny decorative icon.
- Keep the artwork full-width, prominent, and visible in portrait layouts.
- Repeat the selected game's visual in the setup hero and in-game title banner.
- Artwork is bundled locally and must remain available offline.
- Do not replace these illustrations with emoji or generic symbol-only tiles.
- Future photographic art must have clear redistribution rights and be bundled locally before use.

## Layout and motion

- Portrait-first, touch-friendly, and readable on smaller Android screens.
- Use consistent image crops, clear type hierarchy, and concise game labels.
- Motion should feel smooth and deliberate, and must respect reduced-motion preferences.
- Arabic must remain correctly RTL; English, French, and Spanish remain LTR.
- Keep keyboard focus, touch targets, and text contrast accessible.

## Protected product decisions

- Keep the approved eight-game catalog. Do not add a ninth game without approval.
- Keep the experience offline-first.
- Do not merge this refresh into `main` or remove branches without product approval.
