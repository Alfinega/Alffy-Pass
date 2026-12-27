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
