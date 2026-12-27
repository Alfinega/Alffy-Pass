# Alffy Pass

A cross-platform password manager. This is the web proof of concept: a vault that locks, with logins, cards, notes, identities and one-time codes.

**Prototype, not audited. Use made-up entries only.**

## Run it

You need Node.js 22 or newer.

```sh
npm ci
npm start
```

Then open http://127.0.0.1:4173. Everything stays in that browser, on that computer. Nothing is sent anywhere.

## Check it

```sh
npm test             # core and screens
npm run typecheck
npm run build && node tools/smoke-build.mjs   # the built files, end to end
```

To open a vault with a program that shares none of our code:

```sh
python3 -m pip install argon2-cffi pycryptodome
node --experimental-strip-types tools/export-sample-vault.ts vault.json
python3 tools/open-vault.py vault.json "café anchor violet tractor"
```

## Find your way around

- `packages/core`: the vault format, all the cryptography, one-time codes, the generator. Every platform will use this.
- `apps/web`: the web app. The vault runs in a worker, so the page never holds the key.
- `brain/`: the project record. Read `brain/README.md` before changing code. Open `brain/MINDMAP.canvas` in Obsidian for the map.
