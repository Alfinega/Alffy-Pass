# Changes

Back to [[README]].

## C-001 (2026-12-27) Shared core, first version
- **Files:** `packages/core/src/*`, `packages/core/test/*`, `tools/open-vault.py`, `tools/export-sample-vault.ts`, workspace config
- **Why:** everything else sits on this
- **Decisions:** D-001 to D-008, D-011 to D-014
- **Risks touched:** R-003, R-004 (written down as a test that shows the gap)
- **Verification:** V-001, V-002
- **Unresolved:** no password change, no recovery, no rollback detection
