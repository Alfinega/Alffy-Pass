# Project

Back to [[README]].

## P-001 (2026-12-27) First statement

**What:** a password manager of Mullo's own, to replace Proton Pass.

**In his words:** "i am tired of proton pass, is it possible to make a monolith: mobile app, web version, extension, desktop version, but key emphasis first in web version and extension" and "sketch the architecture and build a proof of concept" (2026-12-27, spelling tidied).

**Order of platforms:** web and extension first, then desktop, then mobile.

**This round:**
1. An architecture and crypto design he can read.
2. A web proof of concept he can run: create a vault, add an entry, lock, unlock.

**Not in this round:** extension, sync server, desktop, mobile, sharing, account recovery, import from Proton Pass.

**Name:** none chosen. The code uses the neutral name "password-manager" so nothing has to be renamed inside the vault format later.

**Status:** prototype. Not audited. Not for real passwords yet, see [[RISKS]] R-001.

## P-002 (2026-12-27, 15:13 Kampala) Repo, name, one-time codes, Proton Pass as the reference

**In his words:** "https://github.com/Alfinega/Alffy-Pass plus dont forget the totp and so on authcodes, infact base on the ui and functionality of proton pass".

- **Name:** Alffy Pass, from the repo. Replaces "none chosen" in P-001. The vault format keeps its neutral name.
- **One-time codes (TOTP)** are a first-class feature, beside passwords.
- **Proton Pass is the reference** for features and for how the screens are arranged. The look, name, logo and code are our own. No Proton assets or code are used.
- **Repo state when we started:** public, Apache-2.0 licence, default branch `alffy`, one commit with the licence only.

### Feature map against Proton Pass

| Proton Pass has | Alffy Pass |
|---|---|
| Logins, cards, notes, identities | In the proof of concept |
| One-time codes stored on a login, 30-second refresh | In the proof of concept, plus one page listing every code |
| Password generator | In the proof of concept (random passwords; word passphrases later) |
| Search, pin, trash | In the proof of concept |
| Three panes: places, list, details | In the proof of concept |
| Browser extension, click-to-fill, offer to save | Next, T-005 |
| Sync between devices | Next, T-004 |
| Import and export | Next, T-006 |
| Several vaults, custom fields, item history, attachments | Later, T-012 |
| Passkeys | Later, T-013 |
| Password health and leak alerts | Later, T-014 |
| Sharing | Later, T-015. Needs its own crypto design |
| Hide-my-email aliases | Later, T-016. Needs a mail service, not only an app |

## P-003 (2026-12-27, 15:24 Kampala) Stack, database and screens

**In his words:** "infact, create a postgresql database on my hosting and do the necessary / thats the proton pass interface, do yourself the honors / start with the web and extension, nextjs + drizzle + zod + babylonjs(where applicable)".

- **Stack:** Next.js, Drizzle, Zod, and Babylon.js where it fits. The core package stays as it is.
- **Database:** PostgreSQL on his own cPanel hosting.
- **Scope now:** the web app and the browser extension, both syncing through the database. This brings T-004 and T-005 forward.
- **Screens:** follow the arrangement in the two screenshots he sent: search and create along the top, vaults down the left, a list grouped by date, details on the right with a health notice, field cards and dates. Own look.
- **Note on the screenshots:** they show real accounts. They were only looked at blurred, for the layout. Nothing from them is in this repo.
