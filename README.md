# FlowCalc - Smart Calculator 1.7
Offline calculator application by Binary Builds.

## Vercel edition

The Vercel build publishes only the calculator assets and two read-only market endpoints. History stays on the device. The optional SQLite backup described below requires the standalone Python server with persistent storage. Android builds use Android Studio. Debug APKs and signing keys are excluded from Git.

Every calculation, in flow.

[Product and architecture blueprint](BLUEPRINT.md)

## History and privacy

The default calculator resumes its active vertical tape and draft. Clear or New tape starts empty on purpose. Recent records each committed operand and completed edits. Open a recent row to continue at that step. Continuing creates a new branch. A previous installation’s active tape is imported as a snapshot. Older actions that were never saved cannot be recovered.

Scientific and handwriting calculations record on equals. Live tools record valid changed inputs after 650 ms of inactivity or when leaving the tool. Save result captures a preview immediately. Opening default values alone does not add a record. Use the clock to filter by mode or search. Select Named tapes for earlier manual snapshots and pinned favorites. These remain local. Clear recent keeps the active calculator and named snapshots.

- Android stores Recent in the app-private history.db SQLite file. The Glass screen still uses WebView local storage for its active tape, draft and preferences. Android is independent of the website and does not upload arithmetic to it. The older Compose calculator has its own Room history.
- The standalone offline page uses local browser storage and IndexedDB. Use a modern browser with persistent website storage enabled. Clearing site data or uninstalling an app can remove data.
- The hosted calculator opened from the bundled service over HTTPS or localhost automatically backs up Recent to the same server. It sends inputs, results, mode and timestamps. A browser-specific random key is retained in local storage. Restore backup fetches records for that key and merges them by ID. It cannot identify a different browser or recover a lost key. No cross-device login or sync is provided. To work without server backup use the standalone edition or Android app.
- The web client queues unsent records in IndexedDB and retries on connectivity and while active. Wait for successful backup status before relying on the server. Clear recent requests deletion of the corresponding server events. If offline, reconnect and wait for completion before clearing browser storage.
- Set FLOW_HISTORY to a persistent SQLite path outside the public document root. The default is .history.sqlite3. The API uses GET, POST and DELETE at /api/history and a private X-Flow-History bearer key. Do not log this header. Server records are plaintext at rest and keyed by a hash of the browser secret. Secure the disk and rotate backups in accordance with your retention policy. History is not end-to-end encrypted. Serve over HTTPS, keep origin isolation, and enforce request and storage limits before public deployment.

## Android Glass build

Version 1.7 opens the bundled Glass calculator in Android System WebView. Keep WebView current. The vertical calculator and all sixteen modes are packaged locally. Currency and gold use native HTTPS requests to Frankfurter and Gold API and do not depend on the Cloud preview. This edition has its own local history. To reach the older Compose interface and its separate Room history, expand the calculator and select Settings → Classic calculator & previous Android history. Browser history does not transfer to Android. Install over the previous debug APK to preserve existing app data.

The project includes ready-to-build Android assets. When changing the website in the full source bundle, run python3 sync_android.py before Gradle to regenerate them. The remaining native instructions below refer to the classic calculator.

## Android setup
Open the directory containing settings.gradle.kts in Android Studio Ladybug Feature Drop or newer. Install platform 35 and Android SDK Build Tools 35.0.0. Select JDK 21 for Gradle and the Kotlin toolchain. Studio creates local.properties for your SDK. For a shell build set ANDROID_HOME to your SDK and JAVA_HOME to your JDK. The first build and Robolectric tests download dependencies.

    ./gradlew assembleDebug testDebugUnitTest assembleDebugAndroidTest
    ./gradlew connectedDebugAndroidTest

Use gradlew.bat on Windows. The connected test requires a device or emulator running API 26 or newer. Use a dedicated test profile because the test clears the current tape. Install app/build/outputs/apk/debug/app-debug.apk with Android Studio or adb install -r. This is a debug build. Configure your own signing key outside the repository and verify release gates in BLUEPRINT.md before distribution.

## Using FlowCalc

Hold a quick tool to assign another tool, including Themes, or choose a second shortcut to swap the two. Hold any of the 20 main keys and choose another position to swap. Settings also offers both editors. Changes save immediately on this device. Restore default resets only the selected layout. Add/= commits an entry. Scientific mode displays = at the same position.

Sales tax adds or backs out a percentage and rounds the price to cents. Percent change uses the absolute starting value as the denominator. Unit price compares exact price-to-quantity ratios for two packs in matching units. Open these tools from the modes menu or assign them as shortcuts to bring in the current number.

Search saved tapes by name or total and star favorites to keep them first. History shows 25 matches at a time with a Show more option.
Type a number and press Add, or choose the next operator to commit and continue. Tap a row to edit. Percentages are relative for plus/minus and fractions for multiply/divide. Use ± to enter a negative operand. The total and entry subtotals honor display precision. Copy and share use the underlying decimal. Swipe the tool strip horizontally to access memory and New. New keeps the previous session in History. AC clears the tape, with undo until the session changes or the app restarts. The undo stack keeps up to 50 changes. History has no count limit.

Use the header menu for Scientific, Currency, Units, History and Settings. In Scientific use explicit multiplication, e.g. 2×π. E means decimal exponent. Inverse trig respects the angle mode. Scientific uses binary64 and rounds to 15 significant figures before display. Avoid relying on values near singularities. Tape input supports up to 500 digits and rejects extreme intermediate magnitudes. Division uses DECIMAL128.

Room stores the last accepted tape and unfinished draft after each input. A committed update is displayed only after its transaction succeeds. In-flight keystrokes can be lost on forced termination. Entries and preferences are local to the installation. Deleting application data or uninstalling removes them. History can share plain text or save a file via the system document picker.

Rates by [ExchangeRate-API](https://www.exchangerate-api.com), daily USD reference feed. Refresh on entry when due. Manual refresh is throttled to hourly. Cached rates older than 48 hours are marked stale. Confirm [terms](https://www.exchangerate-api.com/terms) before distribution. Optional voice uses Android's recognizer, which may process audio online. Confirm the transcription, then commit the draft. No account, analytics, ads or embedded secret.

## Landing page
The separate site bundle includes index.html, style.css, demo.js, fonts with their OFL notices and Android downloads. Run python3 server.py from the unpacked folder and visit http://127.0.0.1:3000. Clipboard access needs HTTPS or localhost. The web client uses fixed-point BigInt with 34 fractional digits. The Classic calculator uses BigDecimal.

## Verification before release
Check microphone denial, recognition cancellation, share targets, document providers, TalkBack, font scaling, rotation, interrupted writes, device restarts, stale and missing rates, network recovery, and very large tapes on real devices. Reconfirm name and trademark availability. There is no published Play Store listing in this project.

## Backend and integration

The full bundle includes the Android source tree, frontend, APK and Python WSGI application. Python 3.11+ supplies all server dependencies. Run python3 -m unittest test_server and python3 server.py. Set PORT to override 3000. For hosting use a production WSGI runner targeting server:application behind HTTPS. Set FLOW_CACHE to a writable private persistent file path. Only allowlisted public files are served. No login or analytics SDK is used. The hosted history endpoint receives completed calculation records. See History and privacy below.

GET /health checks service availability. GET /v6/latest/USD returns daily USD reference rates for ten currencies from Frankfurter v2. The server validates responses, refreshes after one hour on request, backs off five minutes after errors, and retains its disk snapshot during outages. The timestamp is the earliest observation date at midnight UTC. Clients mark data stale after 48 hours. Reference values can differ between providers. Verify upstream usage terms before public release.

The classic mode uses ExchangeRate-API directly so it works independently of hosting. After deploying the bundled backend, build a connected APK with ./gradlew assembleDebug -PratesHost=your.host.name using just the HTTPS hostname. The web currency card always calls the same-origin backend. The rate providers receive no user-entered amounts. Calculation runs locally. Completed conversion inputs and results can be included in the hosted history backup.

The 1.1 visual system uses deep indigo for actions, pale periwinkle for dark surfaces and ink for text. Android animates total changes, keypad presses and list changes. The site respects reduced-motion preferences.

## Glass website update

The site opens in the calculator-only view with a zero total or your last tape. Select FlowCalc on phones or Vertical on desktop to change modes or use memory. Split bill, Discount and Convert use your typed number or the running total. Discount applies tax after the discount and rounds the final price to cents. Use final price puts it in the draft. Settings controls haptic feedback on supported devices, key sounds and reduced motion. The upper-right expand button opens the full homepage. The inward arrows return to the vertical calculator. Type a number and press Add or the next operator. New entries default to addition. Tap a row to edit its number or operator, or delete it. The clock opens Recent, Named tapes and the vertical tape export controls. Saved tapes are local snapshots. Opening one replaces the working tape and can be undone. Up to 100 undo steps remain in memory. The current tape, named snapshots, theme, memory and last submitted sheet form use browser local storage. Clear site data to remove them. Voice input uses browser speech recognition where supported and may send audio to the recognition provider.

The website uses fixed-point BigInt with 34 fractional places and half-even rounding for vertical calculations, and approximate JavaScript numbers for scientific functions, unit conversions and sheet layout. Scientific expressions require explicit multiplication. The single-sheet rectangular packing tool tries three greedy arrangements and displays distinct successful results. It does not guarantee optimality or allow for blade width or edge trim. Coordinates start at the upper left. Changing units relabels the input dimensions. Verify the exported dimensions before cutting. Checklist ticks are temporary.

Open index.html from the extracted website for local use, or start python3 server.py for live currency rates. FlowCalc-Glass.html is a portable single-file edition with the font and scripts embedded. Its currency service requires the hosted bundle. Android downloads in Settings are available in the website bundle. The Glass Android activity bundles the same modes.

## Calculator modes on the website

Tap FlowCalc at the upper left or the active mode in expanded view. The menu keeps the vertical tape intact.

- Scientific uses standard precedence. Switch between DEG and RAD on its keypad.
- Fraction reduces results using exact integer arithmetic. Linear solves ax + b = c for x.
- Handwriting matches a single drawn digit or arithmetic symbol against local stroke templates. Tap a suggestion for each symbol, correct the expression if needed, then tap equals. No drawing is uploaded.
- Base Converter works with signed integers in bases 2–36. Graphing plots a single real function of x, uses radians and supports panning, zooming and evaluating a point. Sampled plots can miss fine details or discontinuities.
- Currency Converter uses the same rate service as the main converter. Gold calculator estimates metal value from grams, karats and a gold spot reference or your own 24K gram price. It excludes fees and taxes.
- Measure mode uses an approximate screen ruler calibrated against a known physical length. Recalibrate if browser zoom or display changes. Unit conversion is available alongside it.
- Bill Split apportions the bill plus tip in cents. Memory uses the current vertical operand or total, or a scientific expression in scientific mode.


## Live quote workflow and verification

Run Python 3.11+ from this folder with python3 server.py. The server uses only the standard library. Use the hosted app or http://127.0.0.1:3000 for both feeds. File-only mode supports manual prices and local calculations. For automated checks use Node 20+, run `npm ci`, install Chromium with `npx playwright install chromium` if needed, then run `npm test`. This starts and stops an isolated loopback server, tests deterministic rates and leaves your market caches untouched. CHROMIUM can point to an existing browser. To exercise a real server separately, set SITE to the server URL and run `node tests/modes.cjs`. Live rates require provider access. Only run the automated tests in a test environment.

GET /api/gold returns the validated Gold API XAU quote in USD per troy ounce. While visible the gold panel checks every 60 seconds. The service caches for 60 seconds and retries after a minute on failure. It stores .gold.json alongside FLOW_CACHE. Saved prices over 15 minutes old are flagged stale, including during market closures. Gold in another currency uses its dated Frankfurter reference rate. Calculation is USD per troy ounce × local currency units per USD ÷ 31.1034768 × weight in grams × karats ÷ 24. The local gram rate carries eight fractional digits. Manual rates are kept separate by currency. Indicative prices exclude local spreads and fees. Verify data licensing before public distribution.

The web calculator previews uncommitted operands beside the running total. Scientific results update as an expression becomes valid. Scientific precision is limited to JavaScript binary64. Browser storage has a device-dependent quota. Hosted history backup is scoped to a browser key. There is no account system.

For hosted deployment run a threaded WSGI server targeting server:application behind TLS, keep the cache directory writable and private, and restrict public file access to the application allowlist. The supplied Python launcher is for private previews. Rebuild downloadable archives with python3 package_site.py after frontend changes.

## Feedback and artwork in version 1.7

In Settings, enable Haptic feedback or Key sounds. Each switch previews its own effect when enabled in the main calculator. Android key tones follow media volume and are suppressed in silent and vibrate modes. Vibration requires hardware and system touch feedback. In a browser, availability depends on the Vibration and Web Audio APIs.

The launcher uses the blue calculator design. On compatible launchers, Android's themed icons option uses the monochrome operator shapes. Within Glass, the logo changes with each of the eight themes. The older Classic view keeps the blue tile. Rebuild the vector resources from the project root with `python tools/brand.py`, then run `python sync_android.py` and rebuild the APK. Run `node tools/export-icon.cjs` to render the 512 px PNG.

## Automatic APK updates

The Build FlowCalc APK workflow runs on pushes to main or manually from Actions on main. Download **FlowCalc-APK** from the successful run and extract it. The unsigned intermediate is for the signing job only. Keep your installed copy if the signature check fails.

An administrator must run this once on a trusted machine with GitHub CLI, Python 3 and the JDK. Use the original FlowCalc 1.7 debug keystore. A newly generated Android Studio key will fail the certificate check.

    python3 tools/setup-signing.py /path/to/original/debug.keystore

The script checks the certificate, restricts the flowcalc-signing environment to main, verifies that restriction, sets FLOWCALC_KEYSTORE_BASE64 through GitHub CLI if absent, then requests a build. Keep an encrypted offline backup. Anyone able to change workflows on main could use that key. Review workflow changes carefully.

This preserves the existing sideloaded app's debug signing identity. Use a separate release signing plan before Play Store publication. Do not commit keystores, encoded keys or credentials.
