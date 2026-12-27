# Architecture

Back to [[README]]. Choices and reasons are in [[DECISIONS]].

## A-001 (2026-12-27) Shape: one core, thin shells

```mermaid
flowchart TB
  subgraph shells[Platform shells]
    web[Web app: React in a browser]
    ext[Extension: popup + content scripts, MV3]
    desk[Desktop: Tauri around the web app]
    mob[Mobile: native shell + OS autofill]
  end
  core[packages/core: vault format, all crypto, session, generator]
  store[(Storage adapter: supplied by each shell)]
  sync[(Sync server, later: ciphertext only)]
  web --> core
  ext --> core
  desk --> core
  mob --> core
  core --> store
  store -.-> sync
```

### The boundary

**Inside `packages/core`:** key derivation, encryption, the vault format and its version, unlock and lock, reading and writing entries, the password generator.

**Outside it, supplied by each shell:** where records are stored (the `VaultStore` interface), screens, clipboard, auto-lock timing, autofill, biometrics, networking.

**Rules:**
1. Core never touches the DOM, the network, the clipboard or a storage API. It gets bytes in and gives bytes out through `VaultStore`.
2. No shell calls a crypto function directly. If a shell needs one, it goes into core.
3. The vault key never leaves the session object. Shells get entries, never keys.

### Repository layout

```
packages/core    shared TypeScript core
apps/web         React app (this round)
apps/extension   later
apps/desktop     later
apps/mobile      later
brain/           this record
```

## A-002 (2026-12-27) Crypto design, format version 1

All primitives come from libsodium. Nothing is home-made.

```mermaid
flowchart TB
  pw[Master password, NFKC] --> argon[Argon2id: 64 MiB, 3 passes, random 16-byte salt]
  argon --> mk[Master key, 32 bytes, never stored]
  mk -->|crypto_kdf subkey 1| kek[Wrapping key]
  mk -->|crypto_kdf subkey 2| ck[Commitment key]
  mk -.->|crypto_kdf subkey 3, reserved| auth[Server sign-in key, later]
  rnd[Random 32 bytes] --> vk[Vault key]
  kek -->|XChaCha20-Poly1305| wrapped[Wrapped vault key, stored]
  ck -->|crypto_auth over nonce, ciphertext and header| commit[Commitment tag, stored]
  vk -->|XChaCha20-Poly1305, one nonce per save| items[Encrypted entries, stored]
```

**Header record**

| Field | Meaning |
|---|---|
| `format`, `version` | `password-vault`, `1`. Any other value is refused. |
| `vaultId` | 16 random bytes |
| `kdf` | `argon2id13`, passes, memory in KiB, salt |
| `key.commit` | `crypto_auth` tag over nonce, ciphertext and associated data |
| `key.nonce`, `key.ct` | the vault key, sealed by the wrapping key |

Associated data for the wrapped key: `["vault/key", 1, vaultId, alg, passes, memKiB, salt]` as JSON.

**Entry record:** `id`, `rev`, `nonce`, `ct`. The whole entry (title, username, password, address, notes, time saved) is one sealed blob, padded to a multiple of 256 bytes.
Associated data: `["vault/item", 1, vaultId, id, rev]` as JSON.

**Unlock:** check format, version and KDF limits; run Argon2id; derive the subkeys; verify the commitment; open the vault key; open every entry. Any failure stops the unlock.

**Lock:** wipe the vault key. In the web app the whole worker that held it is also terminated.

**What storage or a server can see:** how many entries there are, their random IDs, how often each was saved, their rough size in 256-byte steps, and the KDF settings. Not titles, not addresses, not usernames.

## A-003 (2026-12-27) Additions after P-002

- **In core:** one-time codes (`totp.ts`), item types, pin and trash. The boundary in A-001 is unchanged.
- **What the page receives:** summaries (type, title, subtitle, address, pinned, trashed, whether it has a code). Passwords, card numbers and code secrets cross over only when one item is opened. One-time codes cross over as finished digits.

```mermaid
sequenceDiagram
  participant U as Page (React)
  participant W as Worker (session + core)
  participant D as IndexedDB
  U->>W: unlock(password)
  W->>D: read header and items
  W->>W: Argon2id, open vault key, open items
  W-->>U: summaries only
  U->>W: get(id)
  W-->>U: that one item
  U->>W: codes()
  W-->>U: six digits and seconds left
  U->>W: lock, worker terminated
```

## A-004 (2026-12-27) As built: web, extension, API and database

```mermaid
flowchart LR
  subgraph Device
    W[Web page] --- VW[Worker: core + sync]
    P[Extension popup] --- H[Hidden page] --- VH[Worker: core + sync]
    VW --- C1[(Sealed copy)]
    VH --- C2[(Sealed copy)]
  end
  V[Vercel: pass.dev.alfinega.com] -. page and scripts .-> W
  VW -- sealed entries only --> A[API: api.alfinega.com/pass]
  VH -- sealed entries only --> A
  A --- D[(PostgreSQL, same machine)]
```

- **Packages:** `core` (crypto, format, session), `sync` (API client, sealed copy, worker), `ui` (screens). `apps/web`, `apps/extension` and `apps/api` are thin around them.
- **Key schedule, amends A-002:** Argon2id gives one root. `crypto_kdf` makes three keys from it: 1 wraps the vault key, 2 commits to it, 3 signs in. The server receives only the third, and stores a keyed hash of it.
- **Tables:** `accounts` (email, sealed header, sign-in hash, counter), `items` (id, revision, nonce, ciphertext, counter), `sessions` (hash of the token, expiry), `attempts` (keyed hash, count).
- **What the server can see:** email, number of entries, their padded size, and when they change. Not titles, addresses, usernames, vault names or codes.
- **Saving:** each save names the revision it replaces. If another device was first, the API says so, the newer version is loaded, and the person saves again.
- **Extension:** the hidden page keeps the vault open between popups and locks ten minutes after the last use. Filling happens on a click, in the top page only, over https, and only when the saved address has the same registered domain. It never submits a form.
