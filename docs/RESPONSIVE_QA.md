# FABLE responsive visual QA

The responsive suite runs the actual Vite application in Chromium and saves review screenshots as a workflow artifact.

## Viewport matrix

| Layout | Viewport | Language / direction | Expected game-card columns |
| --- | ---: | --- | ---: |
| Phone compact | 360 × 800 | English / LTR | 2 |
| Phone compact | 360 × 800 | Arabic / RTL | 2 |
| Phone standard | 412 × 915 | Arabic / RTL | 2 |
| Tablet portrait | 768 × 1024 | Arabic / RTL | 2 |
| Tablet landscape | 1024 × 768 | English / LTR | 4 |
| Phone landscape | 844 × 390 | Arabic / RTL | 4 |

The suite also captures the Arabic settings screen and player setup screen at 360 × 800.

Each run checks the live document width, card bounds, grid column count, language direction, and the expected four-card catalogue page. The screenshot and trace files are uploaded with the workflow report.

## CSS cascade policy

The current stylesheets contain intentional later overrides: repeated selectors often change typography, spacing, artwork crop, or responsive behavior. A selector-name match is therefore not sufficient evidence that two rules are redundant. The Stage 3 audit found no repeated declarations with identical property and value pairs inside a single rule in the five main stylesheets. This pass preserves the existing stylesheet import order and all visual declarations.

The captured screenshots are review artifacts, not approved pixel-diff baselines. Do not remove or reorder accumulated cascade rules until the screenshots have been visually accepted at the listed sizes and compared with the approved FABLE reference.


The responsive rules for the home reference are owned by `src/styles/home-reference.css`; the shared chrome is isolated in `src/styles/fable-universe.css`. Their import positions preserve the original CSS cascade exactly.
