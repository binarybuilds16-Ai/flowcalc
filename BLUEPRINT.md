# FlowCalc | Every calculation, in flow.

## 1. Product and interaction contract
The reference puts a large total above a numbered scrolling tape, a separate pending value and five keypad rows. Trailing signs, dim indices and a repeated count make prior operations hard to verify. Keep the vertical rhythm. Place signs before operands, right-align tabular subtotals and reserve emerald for actions and the current result. Allow horizontal movement for wide values. Use charcoal, pure black or pale neutral surfaces. Respect system text scaling, TalkBack labels, 48dp targets and landscape scrolling.

Launch directly into the last tape. No account, ads, paid tiers, telemetry or budgeting. Add commits once and defaults the next sign to plus. An operator commits a complete draft then selects the next operation. Without digits it only changes the pending sign. First operand always seeds, use ± for negatives. Ignore duplicate decimal points. Backspace removes the percent flag before digits. Tap a row to replace its value. Validate the entire suffix before accepting. Undo/redo operate on committed edits, including AC. New starts a separate session. Copy exact totals and share plain text through Android.

## 2–3. Architecture and boundaries
Single :app module for low build overhead. Kotlin sources under dev.flowcalc grouped by file responsibility. Compose Material 3 screens send intents to a lifecycle ViewModel. StateFlow exposes immutable snapshots. Serialize writes through one coroutine consumer, publish committed changes after Room succeeds. Repository owns transactions and session switching. DataStore owns independent display and feedback preferences. Retrofit and OkHttp fetch JSON, Kotlin Serialization decodes it. Pure JVM math in Engines and Science has no Android dependencies. Prefer explicit construction over DI frameworks.

## 4. Local schema
Room sessions (UUID primary key, modification epoch, result text, draft, pending sign, memory, active flag) own entries (UUID primary key, indexed cascading session FK, ordinal, operator, raw decimal including optional %, subtotal). Unique session/ordinal. Index modification time and id for history. Cache one USD rates document with provider epoch and fetch time. Store decimals as strings. Switch active session atomically. Write only changed rows, remove obsolete rows. Keep undo snapshots in memory. Version 1 → 2 adds memory with a zero default. Export schemas and require migration fixtures before future releases. Never destructively recreate.

## 5. State and arithmetic
Tape = ordered rows + pending sign + draft + register. Replay left to right. 1000, +500, −200, ×2 gives 2600. Changing 500 to 800 gives 3200. For +/−, p% means preceding total × p/100. For ×/÷ and initial values use p/100. Preserve percent notation so edits recompute bases. Reject zero divisors without mutation. Exact BigDecimal addition, subtraction and multiplication. Divide at 34 significant digits HALF_EVEN. Display 0–10 fraction places HALF_EVEN without feeding rounded text back. Bound input and magnitude to prevent runaway allocations.

Scientific uses recursive descent with right-associative powers above unary minus, postfix factorial, explicit multiplication and selectable degrees/radians. JVM binary64 gives roughly 15 significant digits, less near singularities or cancellation. Reject domain errors, overflow and factorials outside integers 0–170. Units use canonical factors and affine temperature conversion. Use US liquid measures, fixed durations and explicit decimal/binary storage.

## 6–7. Screen hierarchy
Header mode menu → Calculator, Scientific, Currency, Units, History, Settings. Back returns to tape. Calculator → pinned total and actions → editable tape → draft → keypad and memory tools. Scientific → expression → result → functions. Converters → amount → source/target → result and rate status. History → search and order → paginated sessions → open, share or delete. Confirm bulk deletion. Settings → theme, precision, haptics, sound, opt-in speech. Voice requires a user gesture and microphone consent. Show transcript and editable numeric interpretation before explicit acceptance.

## 8–10. Network and privacy
Prefer ExchangeRate-API open USD endpoint (https://www.exchangerate-api.com/docs/free). Daily indicative rates, broad coverage including INR, AED and SAR, no embedded key. Attribute with a visible link. No redistribution of feeds. ECB reference set lacks some required Gulf currencies. Key-based services create extraction risk without a server. Recheck terms and attribution before shipping. Cross rate = amount × target / source. Validate positive rates and timestamp before replacing cache. Refresh on converter entry when due, throttle manual attempts, retain last success on failure and flag age beyond 48 hours. No background polling. No amounts in requests.
Private Room and DataStore files, disable backup and cleartext. Clipboard, share targets and system recognizer can receive data only through user action. Recognizer may use network. No audio retention by FlowCalc.

## 11–12. Delivery gates
1. JVM arithmetic and replay tests including invalid suffix rollback, repeated operators, percent rebasing, precedence, temperature and currency.
2. Room persistence and preferences. Exercise kill/relaunch after commit and during drafts, migration from populated v1, failed writes and pagination ties.
3. Compose calculator and secondary modes. Instrument keypad, edit, undo and navigation. Manually verify rotation, large fonts, TalkBack, dark themes, offline and denied microphone.
4. Test stale cache, malformed JSON, 429s and offline launches. Profile long active tapes and rapid input on low-end hardware. History is unbounded, active replay and undo memory remain scaling risks.
5. Validate release signing, provider terms, privacy disclosure, name and trademark availability before Play submission. Publish a separate responsive project page with a working demonstration and transparent release status.

## 1.1 revision
The new backend requirement supersedes the original server-free plan for the website. The WSGI service hosts the public assets, downloads and cached Frankfurter USD feed. Android accepts the backend hostname at build time and otherwise retains its standalone provider. Calculations, history, undo and preferences stay local. See README for setup and privacy boundaries. Indigo and periwinkle replace emerald throughout.

## 1.5 revision

The application label is FlowCalc - Smart Calculator. Glass opens on the active vertical calculation, with current input separate from committed history. The append-only event journal uses parent IDs to reconstruct individual vertical steps and periodic snapshots to bound the replay chain. Android uses its local SQLite backend. The hosted web app queues events in IndexedDB for private, browser-scoped backup to the same-origin SQLite service. Only hosted Recent events leave the browser. Manually named tapes and preferences stay local. This supersedes the earlier website history description. README details privacy, deletion, restore and deployment.
