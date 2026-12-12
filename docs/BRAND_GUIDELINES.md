# FABLE — Brand Guidelines

## Product identity

FABLE is an offline-first, shared-device party-game collection. The user's approved FABLE home-screen reference is the visual source of truth. The product name remains **FABLE** on every screen, app listing, install prompt, and document.

## Approved visual composition

1. Purple angular F monogram and spaced FABLE wordmark at the upper-left.
2. Language selector and circular settings affordance at the upper-right.
3. A wide, cinematic night photograph with a castle, moonlit water, and restrained violet-blue light.
4. The eyebrow "PLAY · CONNECT · EXPLORE", followed by "Welcome to Fable" and "Four games. Endless moments. Same universe."
5. Four large photographic game cards visible at once on desktop, with the remaining four on a second page. The two page indicators sit immediately below the cards.
6. A compact invitation pill at the lower-left, a centered translucent Home / Games / Settings navigation bar, and the "More Than Games" signature on the right.

The layout is responsive: narrow screens reflow to two columns while retaining the same ordering, real photography, title treatment, and touch targets.

## Logo

- Use the FABLE purple F monogram from `public/brand/fable-brand-symbol.svg` for the shared lockup.
- Use `public/brand/fable-mark.svg` for the app icon and install surfaces.
- Set the wordmark exactly as **FABLE**, with generous letter spacing.
- Do not display NIGHTVERSE as a product or app name.
- Do not replace the mark with a generic gamepad, crown, dice, or unrelated symbol.

## Permanent palette

| Role | Hex |
|---|---|
| Deep Night background | `#080F22` |
| Midnight Blue surface | `#121F3D` |
| Night Sapphire panel | `#1C2C50` |
| Luminous Blue highlight | `#8EA4FF` |
| FABLE violet | `#9B92FF` |
| Soft Violet light | `#C99DFF` |
| Moon Pearl text | `#F4F5FF` |
| Cool Mist secondary text | `#B8C4E8` |

There is one permanent application identity and no selectable theme system. Game accents may vary subtly between cards but must remain inside the same dark cinematic world.

## Photography

- Every approved game has its own genuine photograph; untouched full-resolution JPEG masters live in `assets/photo-originals/`.
- The app uses local 1600px WebP display copies in `public/games/photos/` and `public/brand/`. Conversion uses `fit=max` and does not crop the photograph.
- Use the same game photograph in its home card, setup hero, and live-session hero.
- Keep the home-world display image local in the app package.
- Keep source page, photographer, original dimensions, display variant, and licence information in `public/games/photos/credits.json`.
- Never resize, crop, or modify the archived original JPEG masters. Display variants exist only to avoid decoding multi-megapixel source files for small phone cards.
- Precache all nine display photographs for offline use. The app must not request a third-party image URL at runtime.

## Interaction and accessibility

- Use four cards per desktop page, two pages total, and clearly visible pagination.
- Keep the invitation pill, centered glass navigation, and right-side signature in the approved positions.
- Keep motion subtle and respect reduced-motion preferences.
- Preserve Arabic RTL and English/French/Spanish LTR.
- Do not add a sign-in feature, unrelated screens, extra games, or visual elements absent from the approved product decisions.


## One identity across every screen

The approved home-screen reference is not a home-only theme. It defines the shared FABLE visual system for all eight games and every supporting screen:

- One FABLE top bar, purple F monogram, spaced wordmark, back control, and optional round indicator appear in setup, settings, and live games.
- Setup and live play use the same full-bleed photographic game cover, bottom title treatment, soft violet-blue border, and dark readability gradient. A game's photo is the same local original in the home card, setup cover, and live-session cover.
- The moonlit world photograph remains the ambient background of setup, settings, and game sessions, fading to deep night below the content.
- Player setup, role handoffs, vote choices, timers, drawing, moderator console, rules, and results use the same deep-night surfaces, subtle violet glass, fine illuminated borders, and quiet motion.
- Settings uses the same top bar and ambient world, without introducing a second brand or unrelated color system.
- Arabic, English, French, and Spanish preserve correct direction, spacing, and readable text contrast.

No screen may revert to a separate mint/coral identity, an unrelated logo, or a flat generic template.
