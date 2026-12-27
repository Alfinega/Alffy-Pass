# Mind map

Back to [[README]]. The drawn version is `MINDMAP.canvas`.

- **Password manager** → [[PROJECT]]
  - **Shared core** → [[ARCHITECTURE]] A-001
    - Vault format, version 1
    - Crypto → [[ARCHITECTURE]] A-002, [[DECISIONS]] D-002 to D-008
    - Session: unlock, read, save, lock
    - Password generator
  - **Shells**
    - Web app (this round) → [[TASKS]] T-003
    - Extension (next) → T-005, [[RISKS]] R-007
    - Desktop → T-010
    - Mobile → T-011
  - **Later services**
    - Sync server → T-004, R-004
    - Backup and import → T-006, R-006
    - Recovery key → T-009, R-005
  - **Trust**
    - Independent review → T-008, R-001
    - Checks run → [[VERIFICATION]]

## Added 2026-12-27, second round

- **Password manager**
  - **Shared packages** → [[ARCHITECTURE]] A-004
    - `core`, now with a sign-in key and password health → [[CHANGES]] C-003
    - `sync`: sealed copy, conflicts, old-copy check → C-004, [[RISKS]] R-014
    - `ui`: one set of screens for web and extension → C-005
  - **Live parts** → [[DECISIONS]] D-027
    - Web app, Next.js on Vercel → C-006, [[VERIFICATION]] V-012
    - API, Hono with Zod and Drizzle → C-004, V-011
    - Database, PostgreSQL on his hosting → V-008, R-013, R-016
    - Extension for Chrome → C-007, V-013
  - **Before real passwords** → [[TASKS]]
    - Load the extension in Chrome T-020
    - Protect the branch T-022, R-017
    - Backups T-021
    - Independent review T-008
