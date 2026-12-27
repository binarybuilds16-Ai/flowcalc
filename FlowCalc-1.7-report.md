# FlowCalc - Smart Calculator 1.7

Android package dev.flowcalc, version code 9. Install this debug build over the matching 1.6 build to keep app data. The package uses the same signing certificate. Keep your old installation if Android reports a signing conflict.

## Artwork and response

The uploaded calculator artwork was recreated as scalable vector paths. The blue launcher supports Android's monochrome themed icons. The main calculator header follows all eight app themes. Classic keeps the blue tile. The app's theme switch does not change the system launcher palette.

The keypad highlights and requests feedback on contact. Releasing a tap enters the number directly, without waiting for a synthetic click. Holding a key still opens customization. Enabled feedback switches play a sample. Android uses a worker for native tones and vibration, with separate controls. Sounds require audible media volume and normal ring mode. Haptics depend on device support and system settings. The browser uses Web Audio and the Vibration API where available.

Sheet layout and converters initialize on demand. The calculator skips redundant formatting, row redraws and result animations during entry.

## Renderer comparison

Five alternating runs per version in headless Chromium at 390 × 844 with touch emulation. The benchmark uses the APK's 1.6 assets and corresponding 1.7 assets with simulated Android history. These results exclude Android process startup, hardware feedback and SQLite latency.

| Median | 1.6 | 1.7 |
|---|---:|---:|
| Initial document ready | 189.2 ms | 127.5 ms |
| Touch release to operand text change | 1.5 ms | 0.4 ms |
| Restore 10,001 entries | 60.9 ms | 55.9 ms |
| 50 rapid commits | 32.6 ms | 11.9 ms |

Touch measures the DOM update for five digits per run. It excludes the wait for a screen refresh. The burst uses 50 programmatic digit and equals pairs and flushes the visible ledger. Reproduce with node tools/compare.cjs OLD_ASSETS app/src/main/assets in the complete source bundle.

## Checks

19 Android JVM and Robolectric tests, 15 Python service tests and 11 browser suites passed. Android lint found no issues. Tests include independent audio and vibration, silent mode, 8 distinct logo renderings, touch input, customization, a 100,001-entry calculation, restore and history recovery. Native service calls were checked in Robolectric. Actual phone startup, vibration strength and speaker output remain unverified.
