# Tasks

Back to [[README]].

## Opened 2026-12-27
- T-001 Write the architecture and crypto design
- T-002 Build `packages/core` with tests
- T-003 Build the web proof of concept with tests
- T-004 Design sync: conflict handling, rollback detection, server sign-in that never reveals the master key
- T-005 Extension: popup reusing the web screens, key held in the background, click-to-fill
- T-006 Export, backup and import from Proton Pass
- T-007 Change master password
- T-008 Independent security review, before any real passwords
- T-009 Recovery key
- T-010 Desktop shell with Tauri
- T-011 Mobile shells with OS autofill

Status changes are appended below, never edited above.

## 2026-12-27, after P-002
- T-003 widened: item types, one-time codes, generator, search, pin, trash
- T-012 opened: several vaults, custom fields, item history, attachments
- T-013 opened: passkeys
- T-014 opened: password health and leak alerts
- T-015 opened: sharing, with its own crypto design
- T-016 opened: hide-my-email aliases
- T-017 opened: scan a QR code to add a one-time code
- T-001 done: A-001 to A-003, D-001 to D-015

## 2026-12-27, end of the first round
- T-002 done: C-001
- T-003 done, apart from the real-browser check: C-002, V-006
- T-018 opened: first run in Chrome and Firefox, then record the result as a new V entry
- T-019 opened: Mullo decides whether the repo is public or private, then push `web-proof-of-concept`

## 2026-12-27, end of the second round
- T-004 done: C-003, C-004
- T-005 done, apart from the first run in Chrome: C-007, V-013
- T-012 partly done: several vaults. Custom fields, item history and attachments are open
- T-014 partly done: weak and reused passwords. Leak alerts are open
- T-018 partly done: V-012. Still open: Firefox, Safari, a phone, and the 3D lockers on a screen
- T-019 done: he chose public
- T-020 opened: load the extension in Chrome, make a vault, fill a sign-in page, record the result
- T-021 opened: nightly backup of the database, and a supported PostgreSQL version
- T-022 opened: protect the `alffy` branch, and two-step sign-in on GitHub and Vercel
- T-023 opened: offer to save a new login from the page
- T-024 opened: Trusted Types on the web app
- T-025 opened: Firefox build of the extension
Suggested order: T-020, T-022, T-006, T-007, T-009, T-021, then T-008 before any real password.
