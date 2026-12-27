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

## C-003 (2026-12-27) Core made ready for sync
- **Files:** `packages/core/src/*`, `packages/core/test/*`
- **Why:** D-019 to D-022, D-026
- **What changed:** a third key for signing in; stores that can say no; refresh; password strength and reuse; a vault name on every item
- **Verification:** V-009
- **Note:** vaults made by the first round's web app cannot be opened by this version. They were made-up entries in one browser, so nothing was carried over.

## C-004 (2026-12-27) Sync and API
- **Files:** `packages/sync/*`, `apps/api/*`, `tools/check-live-api.ts`
- **Decisions:** D-018 to D-022, D-025, D-027, D-028, D-033
- **Risks touched:** R-004 is now partly closed, see R-014
- **Verification:** V-009, V-010, V-011

## C-005 (2026-12-27) Screens after his reference, shared by web and extension
- **Files:** `packages/ui/*` (moved from `apps/web/src`)
- **What changed:** search and create along the top; vaults, trash, codes and health down the left; type and order above the list; groups by day; details with a health notice and dates; made-up vault
- **Decisions:** D-017, D-030
- **Verification:** V-009, V-012

## C-006 (2026-12-27) Web app on Next.js with a Babylon.js lock screen
- **Files:** `apps/web/*`. Removed: the Vite web app and `tools/smoke-build.mjs`, replaced by V-012
- **Decisions:** D-024, D-027, D-031
- **What went wrong:** the first Vercel build failed. Vercel installs only the packages the web app itself lists, and TypeScript was listed at the top of the repo. Fixed by listing it in `apps/web`.
- **Verification:** V-009, V-012

## C-007 (2026-12-27) Browser extension
- **Files:** `apps/extension/*`
- **Decisions:** D-023, D-029
- **Risks touched:** R-007
- **Verification:** V-009, V-013
- **Unresolved:** never loaded in a real Chrome, see V-013 and T-020
