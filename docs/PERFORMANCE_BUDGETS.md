# FABLE performance budgets and measurement

These are acceptance targets, not claims about current device performance.

| Metric | Target | How to measure |
| --- | ---: | --- |
| Cold launch to first committed React screen | Median under 2.0 s | FABLE startup mark in WebView diagnostics; repeat five cold launches |
| Interactive frame rate | Target 60 FPS | Five-second FABLE diagnostics samples and Android frame stats |
| Long tasks during play | Avoid tasks over 50 ms | PerformanceObserver long-task samples |
| Initial JavaScript entry | Keep below 400 KiB raw | build-reports/fable-build-size.json largest-file list |
| Total JavaScript | Below 4 MiB raw | Existing build-size gate |
| CSS | Below 512 KiB raw | Existing build-size gate |
| Offline web package | Below 24 MiB | Existing build-size gate |
| Android debug QA APK | Below 80 MiB | Existing Android QA workflow |

## Pre-Stage-1 measured baseline (commit 79af64f)

The Android QA artifact built from commit 79af64f reports:

- APK: 6,169,887 bytes (5.884 MiB).
- dist/: 2,857,994 bytes (2.726 MiB).
- JavaScript: 525,556 bytes (0.501 MiB); the main entry chunk is 332,120 bytes.
- CSS: 145,396 bytes (0.139 MiB).
- Images: 2,166,566 bytes (2.066 MiB).
- Mafia session chunk: 62,974 bytes; standard session chunk: 25,674 bytes.

These are package-size measurements, not launch-time or FPS measurements. The current session registry already lazy-loads game entry modules; keep that structure. The photo pipeline now also generates 640px responsive WebP candidates alongside the 1600px display copies, so later size reports should show both groups. The framer-motion package is declared, but no runtime import was verified during this stage, so it is retained until a complete dependency-use audit can safely justify removing it.

## Lighthouse mobile simulation

1. Install Node.js 22 or later and Chrome/Chromium.
2. Install the Lighthouse CLI: npm install --global lighthouse@13.8.0.
3. Run npm run perf:lighthouse from the repository root.
4. Open build-reports/fable-lighthouse-mobile.html and record Performance, LCP, TBT, and CLS.

Lighthouse is a simulated mobile browser audit. It is useful for comparisons between commits, but it does not replace testing inside Android System WebView. The report is intentionally not a CI release gate yet.

## Real Android measurement

Build and install the QA APK first. With Android platform tools connected:

```sh
adb shell am force-stop com.fable.party
adb shell am start -W -n com.fable.party/.MainActivity
adb shell dumpsys gfxinfo com.fable.party framestats
```

Repeat the force-stop/start sequence five times and compare the median TotalTime. Treat that number as an Android activity-launch proxy; the FABLE document-to-React-ready measurement is the closer measure of when the first app screen has committed.

To enable the optional in-app sampler, inspect the Android WebView using Chrome's chrome://inspect/#devices, open its Console, and run:

```js
localStorage.setItem('fable.perfDiagnostics', '1');
location.reload();
```

The console then reports document-to-React-ready time, rolling five-second FPS estimates, and long tasks. Disable it with localStorage.removeItem('fable.perfDiagnostics') and reload. Diagnostics are off by default and do not run during normal play.

Run on the same handset, OS/WebView version, battery state, and screen brightness for comparisons. Test portrait, landscape, the home catalogue, and one complete game session. The 60 FPS target is a goal; measure frame-time stability rather than assuming it from a successful build.
