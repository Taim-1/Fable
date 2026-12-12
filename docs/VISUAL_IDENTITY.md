# FABLE visual identity

## Visual direction

FABLE uses the cinematic NightVerse visual language shown in the approved reference: a deep midnight-blue world, a large atmospheric night landscape, a restrained violet-blue glow, and individual photographic scenes for every game. It should feel immersive and premium without making play difficult to read.

## Fixed palette

| Role | Color | Hex |
|---|---|---|
| Background | Deep Night | `#080F22` |
| Surface | Midnight Blue | `#121F3D` |
| Panel | Night Sapphire | `#1C2C50` |
| Primary accent | Luminous Blue | `#8EA4FF` |
| Secondary accent | Soft Violet | `#C99DFF` |
| Main text | Moon Pearl | `#F4F5FF` |
| Supporting text | Cool Mist | `#B8C4E8` |

This is one permanent application identity. Do not introduce a theme picker or unrelated palettes. Each game's card may use its own restrained accent, while the overall world stays dark blue and cinematic.

## Photography

- Every approved game has its own real photographic image, bundled as a local JPG under `public/games/photos/`.
- Game cards use the photograph as a full-bleed background with a dark bottom gradient, clear title, short description, player count, and a visible action affordance.
- The same image is reused on the game's setup and live-session screens to keep each game visually recognizable.
- The home hero uses a real night-time castle-and-water photograph, cropped as a wide cinematic panorama.
- Images must be downloaded and packaged locally; no screen may depend on a live third-party image URL.
- `public/games/photos/credits.json` records the photographers, source pages, and license for each photograph.
- Keep the original images intact as photographs. Do not replace them with SVG drawings, generated gradients pretending to be imagery, emoji, or generic icons.
- Use subtle dark overlays only to protect text contrast; do not heavily tint or blur the photographs.

## Layout

- The home page follows the supplied NightVerse reference: lockup at top-left; language and circular profile controls at top-right; wide photographic hero with the “PLAY · CONNECT · EXPLORE” eyebrow, “Welcome to NightVerse” title, and one-line promise.
- Desktop displays four large photographic cards at once. The eight approved games are split into two pages of four, with the two slim pagination indicators directly below the cards.
- Cards use full-bleed photos with the icon badge, clear title, short description, player count, and circular arrow action in the lower gradient.
- The bottom composition contains the left invitation pill, centered Home/Games/Settings glass navigation, and the handwritten “More Than Games” signature on the right.
- Tablet and portrait layouts reflow to two columns while preserving the same photo-led composition and touch targets.
- Use large rounded cards, thin game-specific accent borders, quiet ambient glow, and a compact translucent navigation surface.
- Arabic remains RTL; English, French, and Spanish remain LTR.
- Motion must be smooth, deliberate, and disabled or reduced when the user requests reduced motion.

## Brand and product constraints

- Keep the FABLE product name and the eight approved games.
- The NightVerse screenshot is a visual direction, not a request to rename FABLE or copy its unrelated account/profile features.
- Keep FABLE offline-first. Images are local release assets and must be included in the offline cache and Android package.
- Keep the app readable and quick on mid-range and lower-end Android devices.
