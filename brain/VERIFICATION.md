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
