# FABLE design system

## Identity

FABLE uses one permanent NightVerse identity. The runtime palette is defined in `src/domain/themes.ts`; the CSS defaults in `src/styles/tokens.css` are checked against it by `src/styles/design-system.test.ts`. Runtime theme changes update the `--app-*` variables, and semantic `--fable-color-*` aliases follow those values automatically.

## Token groups

- **Color:** semantic canvas, surface, panel, accent, text, border, and glow aliases.
- **Spacing:** a four-pixel rhythm from 4px to 40px.
- **Shape:** named radii for controls, cards, panels, navigation, and dialogs.
- **Typography:** compact type sizes and shared line-height values.
- **Motion:** named transition durations and a shared easing curve.
- **Elevation:** shared card and floating-surface shadows.

Prefer these tokens for new UI and when safely touching existing declarations. Do not replace every literal in one pass: some game-specific colors and responsive dimensions are intentionally distinct.

## Stylesheet ownership and cascade

The current import order in `src/main.tsx` is intentional:

1. `tokens.css`: runtime theme defaults and design primitives.
2. `global.css`: app shell, shared controls, navigation, and legacy shared surfaces.
3. `forms.css`: setup and settings screens.
4. `session.css`: game-session components and their final visual treatments.
5. `privacy.css`: privacy and exit overlays.
6. `game-art.css`: final shared photo-cover geometry.
7. `home.css`: the home brand, NightVerse hub, and base game-card styles.
8. `fable-universe.css`: the shared FABLE chrome, hero, and common app surfaces.
9. `home-reference.css`: the approved home composition, responsive overrides, and performance refinements.

Later files contain deliberate final overrides. In particular, repeated selectors in the current global/session/home sheets are not automatically dead code. Consolidate them only after comparing computed styles at the supported phone and tablet sizes, and preserve RTL, landscape, reduced-motion, and game-specific appearance.

## Icons

Use the central `Icon` component for interface icons. Keep the approved FABLE brand mark and wordmark as their dedicated assets; do not recreate either with a generic icon font or text glyph.

## Cascade cleanup status

Exact duplicate rules have been removed only when selector, parent media/supports context, and all declarations matched. Differing values and later responsive overrides remain in place. The shared `Icon` component now also owns the back arrow and player-order chevrons; game artwork and the FABLE brand mark remain image assets, not icon glyphs.


The former combined home stylesheet has been split into `home.css`, `fable-universe.css`, and `home-reference.css`. The split is byte-preserving: concatenating the three files in their import order reproduces the previous stylesheet exactly. Responsive contracts now read from the reference layer that owns those breakpoints.
