# Changes

Back to [[README]].

## C-001 (2026-12-27) Shared core, first version
- **Files:** `packages/core/src/*`, `packages/core/test/*`, `tools/open-vault.py`, `tools/export-sample-vault.ts`, workspace config
- **Why:** everything else sits on this
- **Decisions:** D-001 to D-008, D-011 to D-014
- **Risks touched:** R-003, R-004 (written down as a test that shows the gap)
- **Verification:** V-001, V-002
- **Unresolved:** no password change, no recovery, no rollback detection

## C-002 (2026-12-27) Web proof of concept
- **Files:** `apps/web/*`, `tools/smoke-build.mjs`, `README.md`
- **Why:** T-003, so he can feel it before committing to the project
- **What it does:** create a vault; add, edit, pin, trash, restore and delete logins, cards, notes and identities; rolling one-time codes on the item and on a page of their own; password generator; search; lock by button or after five idle minutes; the lock screen shows the sealed data that is really on the device
- **Decisions:** D-009, D-010, D-013, D-014, D-016, D-017
- **Risks touched:** R-003, R-006, R-008, R-010
- **Verification:** V-003 to V-006
- **Unresolved:** never opened in a real browser yet, see V-006
