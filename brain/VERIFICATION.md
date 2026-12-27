# Verification

Back to [[README]]. Marks: VERIFIED, FAILED, PARTIALLY VERIFIED, NOT VERIFIED, BLOCKED.

## V-001 (2026-12-27) Core tests: VERIFIED
Command: `npx vitest run packages/core`. Result: 34 passed, 0 failed (Node 22.24.0).
Covers: create, add, lock, unlock, edit, pin, trash, delete; wrong passwords; no readable text in storage; changed, swapped and foreign entries refused; every changed header field refused; weak Argon2id settings refused; all 18 RFC 6238 test values; generator.
First run had 1 failure out of 34. The test wrongly expected two entries on either side of a 256-byte step to be the same size. The test was corrected to check the 256-byte steps; the code was not changed.
Type check: `npx tsc -p tsconfig.json`, exit 0.

## V-002 (2026-12-27) Independent check of the vault format: VERIFIED
Commands: `node --experimental-strip-types tools/export-sample-vault.ts vault.json`, then `python3 tools/open-vault.py vault.json "<password>"`.
The Python script shares no code with core and does not use libsodium (argon2-cffi, hashlib, hmac, PyCryptodome). It opened a vault made by core and printed the exact entries, accents and emoji included. With the wrong password it refused.
Meaning: the format matches A-002, and a phone app in another language can open the same vault.

## V-003 (2026-12-27) Screens, in a simulated browser: VERIFIED
Command: `npx vitest run apps`. Result: 8 passed, 0 failed.
Covers: create, add, lock, wrong password, unlock, read back; no secret on the lock screen; password hidden until asked for; rolling code on the item and codes page without the key; bad code key explained; generator; search, pin, trash, delete; automatic lock after five minutes and across a sleep; `javascript:` addresses never become links.
First run: 6 of 8 failed with "unsupported input type for password". Cause: the simulated browser (jsdom) has two kinds of byte array and a real one has one. Fixed in the test setup, not in the app.

## V-004 (2026-12-27) The built files, end to end: VERIFIED (in jsdom)
Command: `npm run build && node tools/smoke-build.mjs`. Result: all 9 steps ok. Locking ends the worker, and unlocking starts a new one.

## V-005 (2026-12-27) Served headers and bundle contents: VERIFIED
`curl -D -` on the page and on the worker file: both send the policy in D-016. A search of the built files found no `eval(`, no `new Function`, and no outside addresses apart from XML names and React's error-help link, which is only text.
Colour contrast, calculated: sealed text on marigold 5.27, body text on marigold 9.99, quiet text on white 6.33. All above 4.5.

## V-006 (2026-12-27) A real browser: NOT VERIFIED
There was no real browser to use where this was built. Not checked: how the screens look, whether the policy lets the worker and WebAssembly start, the clipboard, and unlock time on a phone. First thing to do when it is run: create a vault, add an entry, lock, unlock.

## V-007 (2026-12-27) Clean copy: VERIFIED
A fresh clone, then `npm ci`, type check, all 42 tests, build and `tools/smoke-build.mjs`: all passed. `npm audit`: 0 known vulnerabilities.

## V-008 (2026-12-27, 15:28 Kampala) Database on his hosting: VERIFIED
Created through the hosting connector: one new database and one user for it. The server answered `PostgreSQL 10.23`, UTF8, with md5 password checks and no TLS. The user can connect and create tables. The first password was replaced on the server straight away, and the old one is refused. The new one exists only in a settings file on that server, outside every web folder and readable by the account alone. It is not in this repo.
His other databases were not touched. Server names, user names and paths are left out here because this repo is public.

## V-009 (2026-12-27) All tests after C-003 to C-007: VERIFIED
Commands: `npx vitest run`, split by package and run side by side, then `npx tsc -p tsconfig.json`, `npm run build` and `npm audit`.
Result: 81 passed, 0 failed. Core 36, API and sync 19, screens 14, extension 8, lock screen scene 4. Types clean. All three apps build. 0 known vulnerabilities.
The screen tests join the real screens, worker, API code and a real SQL engine (PGlite), without a network.
`tools/open-vault.py` still opens a vault made by core and still refuses a wrong password.

## V-010 (2026-12-27) API against PostgreSQL 16 and PGlite, as the built file: VERIFIED
It starts, makes its tables, answers `/pass/health`, and stops with a clear message when a setting is missing. `check.mjs` against it: 8 of 8 ok.

## V-011 (2026-12-27) The live API and database: VERIFIED
`check.mjs` was run on the hosting against `https://api.alfinega.com/pass`: 8 of 8 ok. It covers a refused sign-up without the invite code, a new vault, a refused wrong password, a second device reading the entry and making its code, a refused save on old data, a deletion reaching the other device, and no readable text in anything sent. The test account was then deleted; all tables were empty afterwards.
Also checked: four tables exist; other database users on that server can no longer connect to this database; tries are counted per visitor address; calls from the web app's address are allowed; the server file cannot be downloaded; the other project at that address still answers as before.

## V-012 (2026-12-27) The live web app in a real browser: PARTIALLY VERIFIED. Updates V-006
Opened `https://pass.dev.alfinega.com` in a Chromium browser, wide and at 500 pixels.
- **Seen working:** the page and fonts load under the strict policy; the worker and WebAssembly start; the made-up vault opens in about two seconds; list, details, health notice, one-time codes counting down, the create form, the narrow layout.
- **Not checked there:** making or unlocking a real vault, because the tool may not type passwords. The same steps pass in V-009 and V-011. Also the clipboard, Firefox, Safari, and a phone.
- **3D lockers:** that browser has no WebGL, so only the flat version was seen. The 3D scene was checked without a screen: the right number of doors, all of them shut at the end, and the whole wall inside the picture at three sizes. Its look is NOT VERIFIED.

## V-013 (2026-12-27) Extension: PARTIALLY VERIFIED
Tests cover the fill rules on made-up pages, matching of sites and lookalikes, the messages between popup and hidden page, refusal of other senders, the ten-minute lock and the thirty-second clipboard clearing, all with a stand-in for Chrome. The build has no `eval` and loads nothing from outside.
NOT VERIFIED: loading it into a real Chrome. No Chrome that accepts extensions was available.

## V-014 (2026-12-27) Lock in a real browser: VERIFIED. Adds to V-012
On the live site at 500 pixels wide, Lock stays in view while the places scroll sideways, and pressing it returns to the lock screen and drops the made-up vault.
