# Decisions

Back to [[README]]. Append-only: supersede with a new entry, never edit an old one.

## D-001 (2026-12-27) One TypeScript core that every platform imports
Reason: the vault format and crypto must behave identically everywhere. One implementation means one thing to audit.
Cost: mobile needs either a JavaScript engine around the core or a second implementation tested against the same files.

## D-002 (2026-12-27) Argon2id, 64 MiB, 3 passes, 1 lane
Reason: Argon2id is the current standard for turning a password into a key. OWASP's minimum is 19 MiB with 2 passes; this is above it. RFC 9106's low-memory profile is 64 MiB with 3 passes and 4 lanes; libsodium fixes lanes at 1. 64 MiB still runs on cheap phones.
The settings are stored with the vault, so they can be raised later.

## D-003 (2026-12-27) XChaCha20-Poly1305 rather than AES-256-GCM
Reason: its 192-bit nonce can be picked at random for every save with no realistic chance of repeating. AES-GCM's 96-bit nonce needs counting, which is easy to get wrong once several devices write to one vault. A repeated GCM nonce breaks the encryption.
Cost: WebCrypto does not have it, so libsodium's WebAssembly build is needed.

## D-004 (2026-12-27) A random vault key, sealed by a key made from the password
Reason: changing the master password then re-seals 32 bytes instead of re-encrypting everything, and other ways to unlock (fingerprint, recovery key) can each seal the same vault key.

## D-005 (2026-12-27) Encrypt each entry as one whole blob, with its ID and revision bound in
Reason: whole entries can sync one at a time. Fields cannot be swapped inside an entry, and one entry's ciphertext cannot be passed off as another's. The 2026 study of Bitwarden, LastPass and Dashlane (eprint 2026/058) found swapping and altered-field attacks against vaults that encrypt field by field.

## D-006 (2026-12-27) Limits on the stored Argon2id settings
Reason: the settings sit in plain view next to the vault, so an attacker with write access could ask for weak ones. Anything under 64 MiB or 3 passes, or absurdly high, is refused before the password is used.

## D-007 (2026-12-27) Key commitment on the wrapped vault key
Reason: XChaCha20-Poly1305 alone does not commit to its key, which lets a hostile server test many password guesses per unlock attempt. The fix is the one in libsodium's own documentation: a `crypto_auth` tag over nonce, ciphertext and associated data, checked first.
Applied only where the key comes from a password. Entries use a random 256-bit key, where this attack does not apply.

## D-008 (2026-12-27) libsodium for everything, pinned
Reason: one audited library for Argon2id, the cipher, the KDF, random numbers and padding.
Version 0.8.4, not 0.9.0: 0.9.0 came out five days ago (2026-12-22). Every package is installed as of 2026-12-20, so a freshly poisoned release has time to be noticed. The lockfile fixes the exact versions.

## D-009 (2026-12-27) The vault runs in a Web Worker
Reason: Argon2id would freeze the page, and the key then never exists in the page's own memory. Locking terminates the worker, which is the most thorough wipe a browser allows. The extension will hold its key in a background context the same way.

## D-010 (2026-12-27) IndexedDB for storage
Reason: it works in pages, workers and extension service workers. localStorage works in neither workers nor service workers.

## D-011 (2026-12-27) Master password of at least 15 characters
Reason: anyone who copies the vault file can guess offline forever. Length is the only defence left at that point. The app suggests four or more unrelated words. No rules about symbols or digits.

## D-012 (2026-12-27) No password reset
Reason: a reset that we could do for the user is a reset that a hostile server could do too. A recovery key the user keeps on paper is the honest alternative, planned as T-009.

## D-013 (2026-12-27) One-time codes are generated in core, inside the worker
Reason: the TOTP secret is as sensitive as a password. The page asks for the current six digits and never receives the secret, except while the person is editing that item.
Standard: RFC 6238, with SHA-1, SHA-256 or SHA-512, 6 to 8 digits, any period from 15 to 120 seconds. Accepts a plain base32 key or an `otpauth://totp/` link. Counter-based codes (HOTP) are refused with a clear message.
The HMAC comes from WebCrypto, because libsodium has no SHA-1. Every target has WebCrypto except React Native, which would need a stand-in.
Trade-off to be honest about: keeping the password and its code in one vault means one break-in gets both. It still protects against leaked or guessed passwords. The codes for his email and for Alffy Pass itself should live in a separate authenticator.

## D-014 (2026-12-27) One item model for all types
Every item has a type (login, card, note, identity), a title, a note, pinned, trashed and dates, plus named text fields set per type. The type is inside the ciphertext, so storage cannot tell a card from a note.
This extends the entry contents listed in A-002. The sealing itself is unchanged.

## D-015 (2026-12-27) Not pushed while the repo is public, until he says so
Reason: the repo he named is public, and a push cannot be taken back once someone has copied it. Work stays on the local branch `web-proof-of-concept` until he picks public or private.

## D-016 (2026-12-27) The built app may not contact anything
The preview server sends a Content-Security-Policy with `connect-src 'none'` and scripts only from the app itself. Even if a bad package got in, it could not send data out by fetch or run code from elsewhere. Workers take their policy from their own response, so it has to be a header. Any real host must send the same one. The sync feature will open exactly one address.

## D-017 (2026-12-27) Our own look
Three panes as in Proton Pass, because that arrangement works for a list of secrets. The look is deliberately different: a marigold lock screen, a white workspace, Familjen Grotesk type. No Proton names, colours, icons or assets.

## D-018 (2026-12-27) Next.js serves the pages and the API; the vault still runs in a worker
Reason: his choice of stack, P-003. The page stays a client app: the server never renders, sees or logs anything from inside a vault. Replaces the Vite web app of C-002. The screens move to `packages/ui`, so the extension uses the same ones.

## D-019 (2026-12-27) What the server may hold
Allowed: email, the Argon2id settings and salt, the sealed vault key, sealed entries, and a keyed hash of the sign-in key. Never: the master password, the master key, the wrapping key, the vault key, or any entry in the clear.
The sign-in key is subkey 3 of the master key (reserved in A-002). It proves that a device knows the password. It cannot be turned back into the master key or the other subkeys. The server stores `HMAC-SHA256(server secret, sign-in key)`, so a copied database cannot be used to sign in.
Someone who steals the database can still try passwords against the sealed vault key, 64 MiB and 3 passes a guess. That is true of every password manager with a server, and is why D-011 matters.
Alternative considered: OPAQUE, which hides even the sign-in key from the server. Better, and worth moving to later. Not now, because it needs one more security library and the gain is small while one person runs both ends.

## D-020 (2026-12-27) Sign-in happens on every unlock, with no cookies
The session token lives in the worker's memory beside the vault key, and both go on lock. No cookie means no cross-site request forgery, and the extension signs in the same way as the web app.

## D-021 (2026-12-27) The server is the source, the device keeps a sealed copy
Unlocking and reading work offline from the sealed copy. Saving needs a connection. Offline editing would need merging, which is not worth the risk in a first version.
Each save names the revision it replaces. If another device saved first, the server refuses, the app fetches the newer version and says so. Nothing is silently overwritten.

## D-022 (2026-12-27) Spotting old copies
A device remembers the newest revision of every entry and the server's counter. If the server later offers something older, the vault refuses to open it. A brand-new device has nothing to compare with, so R-004 is reduced, not closed.

## D-023 (2026-12-27) The extension asks for almost no permissions
`activeTab`, `scripting`, `storage` and `offscreen`. No access to all sites, and no script sitting in every page. It can touch a page only after the person clicks its icon on that page. Cost: no fill button inside the login box, and no offer to save yet.
The vault runs in the same worker as on the web, hosted by an offscreen document, because Chrome stops an extension's background worker after 30 idle seconds. The key stays in memory and is never written to extension storage.
Filling needs a click, the same registrable domain by the Public Suffix List, and https. Only the top page is filled, never a frame.

## D-024 (2026-12-27) Babylon.js on the web lock screen only
It draws one closed locker for every sealed entry on the device. It loads after the form, stays out of the extension, and has no access to the worker. With reduced motion turned on, it holds still.
Cost to know: it is a large library on the page where the master password is typed, so it is one more thing to trust. It can be removed by deleting one component.

## D-025 (2026-12-27) Sign-up is closed unless the person has the invite code
The server refuses new accounts without `SIGNUP_CODE`. A prototype on a public address must not collect strangers' vaults.

## D-026 (2026-12-27) Vaults are a name on each item
Inside the sealed entry, so the server does not learn vault names. Sharing one vault with someone will need a key per vault, T-015.

## D-027 (2026-12-27, 15:31 Kampala) Where each part runs. Replaces the server half of D-018
**In his words:** "only the database sits on my hosting, and the api through api.alfinega.com", "please push to vercel, and assign a dev domein on namewcheap zone editor", and on the repo: "Push it, public is fine" (closes D-015 and T-019).
- **Database:** PostgreSQL on his hosting. It listens on that machine only, checked on 2026-12-27, so nothing outside can connect.
- **API:** a small Node app on the same hosting, at `https://api.alfinega.com/pass`. The rest of that address belongs to other projects and is left alone.
- **Web app:** Next.js on Vercel at `https://pass.dev.alfinega.com`. It holds no secret and never touches the database.
- **API framework:** Hono with Zod on every request and Drizzle for the database. The API is bundled into one file, because a full install of the monorepo on shared hosting would be slow and fragile.

## D-028 (2026-12-27) The API answers any web origin
It uses no cookies and no browser-stored login, so another site gains nothing by calling it that it could not get from its own server. This lets the web app and the extension use the same address, and the extension then needs no site permission for it.

## D-029 (2026-12-27) Extension permissions, amends D-023
Final list: `activeTab`, `scripting`, `offscreen`, `clipboardWrite`. `storage` was not needed, because the sealed copy sits in IndexedDB. `clipboardWrite` was added so the hidden page can clear a copied password after the popup has closed. There is no background script: the popup starts the hidden page itself.
It still cannot read any page until the person clicks the extension there.

## D-030 (2026-12-27) A made-up vault for looking around
A button on the lock screen opens seven invented entries in memory, under a random password nobody sees. Nothing goes to the server or stays on the device. It lets people see the app without an invite code, and it lets the real crypto and worker be checked in a real browser without anyone typing a password.

## D-031 (2026-12-27) Lockers without 3D
Where a browser has no WebGL, the lock screen draws the same wall flat, as SVG. A picture must never stop someone from signing in.

## D-032 (2026-12-27) Pushed straight to the default branch
`alffy` held only the licence. He said "Push it, public is fine" and asked for Vercel, which publishes from the default branch. The first release went there directly. Later changes should go through pull requests.

## D-033 (2026-12-27) How the API is released
`npm run build -w @alffy-pass/api` makes one file. That file, `app.cjs` and `migrations/` go on the branch `api-build`, which the hosting pulls. Tables are brought up to date when the API starts. `check.mjs` on that branch is `tools/check-live-api.ts` built into one file.
