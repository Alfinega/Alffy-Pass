# Risks

Back to [[README]].

## R-001 (2026-12-27) Not audited: do not store real passwords
The parts are standard, but how they are put together has had no outside review. Open until an independent review is done. Severity: high.

## R-002 (2026-12-27) A web app can be swapped by whoever serves it
A hostile or hacked server can send altered JavaScript that steals the master password. No crypto in the page can stop that. The extension and desktop app are safer, because they ship as signed packages. Handled by treating the web app as the convenience version. Severity: high once hosted, low on localhost.

## R-003 (2026-12-27) JavaScript cannot wipe strings
The master password and any shown password are JavaScript strings, which stay in memory until the browser clears them. Keys are byte arrays and are wiped. Reduced by terminating the worker on lock. Accepted for web and extension.

## R-004 (2026-12-27) Rollback and dropped entries
Whoever controls storage can put back an old copy of an entry, or drop one, and the app will not notice. Harmless on one device, serious with a server. Must be designed before sync: T-004. Severity: high for sync.

## R-005 (2026-12-27) Forgotten master password means a lost vault
By design, see D-012. Until recovery keys and export exist, there is no way back.

## R-006 (2026-12-27) Browser may delete IndexedDB data
Clearing site data, or a full disk, deletes the vault. The proof of concept has no export or backup.

## R-007 (2026-12-27) Extension autofill is the riskiest code to come
Filling the wrong site hands over a password. Rules to hold from the start: match the exact site using the Public Suffix List, fill only after a click, never inside a cross-origin frame, never send the vault key to a content script.

## R-008 (2026-12-27) Two tabs open on one vault
Each tab keeps its own copy of the list, and the last save wins.

## R-009 (2026-12-27) Scope
Four platforms plus a server is months of work, and a password manager needs upkeep for as long as anyone uses it. Self-hosting Vaultwarden solves "tired of Proton Pass" in a weekend. Building is worth it as a product or to learn.

## R-010 (2026-12-27) Passwords and their one-time codes in one vault
One break-in gets both. Same trade as Proton Pass. Advice for users: keep the codes for your email and for Alffy Pass itself in a separate authenticator. See D-013.

## R-011 (2026-12-27) The repo is public
Open code is normal for password managers. But this folder lists known gaps (R-004), and a public prototype invites people to use it before it is safe. Mullo to choose, see D-015.

## R-012 (2026-12-27) Copied passwords can stay on the clipboard
The app empties the clipboard after 30 seconds, but a browser only allows that while the page has focus. Clipboard history tools keep a copy regardless.

## R-013 (2026-12-27) His hosting runs PostgreSQL 10, which stopped getting security fixes in November 2022
It is also shared with other customers. Everything secret in our tables is already sealed, so a break-in there gives sealed data and emails. It could also delete or alter data, which the app would notice but could not repair. Fine for a prototype. Before other people use it, move to a supported PostgreSQL with backups.
The database only accepts connections from the hosting server itself, so the app has to run on that hosting to use it.
