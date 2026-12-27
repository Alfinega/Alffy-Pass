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
