# FABLE build and offline asset budgets

The budgets below apply to the generated `dist/` directory and the Android QA debug APK. They are hard CI limits, not marketing claims.

| Measurement | Maximum |
| --- | ---: |
| Complete offline web package | 24 MiB |
| Application shell, excluding Outside JSON packs | 8 MiB |
| All eight Outside source packs | 16 MiB |
| One Outside category pack | 4 MiB |
| All JavaScript chunks combined | 4 MiB |
| One JavaScript chunk | 1 MiB |
| All CSS | 512 KiB |
| All images (including SVG) | 3 MiB |
| One raster image | 1 MiB |
| Android debug QA APK | 80 MiB |

## Image policy

FABLE keeps original JPEG masters under `assets/photo-originals/` for archival and attribution. They must not be copied into `dist/` or the APK. The app uses nine local photographs: eight game photographs and the NightVerse hero. Each has a 1600px WebP display copy (quality 88) and a 640px responsive copy (quality 82); both use fit=max without cropping. HTML srcset/sizes selects the smaller file on narrower screens and high-density mobile layouts. Both variants are bundled locally, and every image pair has one credit entry. The photo sync step rejects a display image larger than 1 MiB.

## Word-pack policy

The source library target remains exactly 12,500 entries in each of the eight categories (100,000 total), with Arabic, English, French, and Spanish labels. The QA build may package a structurally validated partial source library because the curated local bank remains playable. Its size report records actual counts, per-category bytes, and completion state. The normal production build remains blocked until the strict full-library validator passes; the size report does not override that guard.

Never pad packs with duplicate or invented entries to meet a target. If a valid pack grows beyond its budget, review the data representation and remove only invalid or duplicate source records; do not silently omit usable content.

## Reports

`npm run build:qa` writes `build-reports/fable-build-size.json` after the offline service worker is generated. CI attaches the report to the Android debug artifact and records APK bytes after the native build. The report lists the 15 largest packaged files and clearly separates shell size from word-pack size.

To inspect a local build manually, run:

```sh
npm run report:build-size
node scripts/report-build-size.mjs --apk android/app/build/outputs/apk/debug/app-debug.apk
```
