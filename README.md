# Alffy Pass

A cross-platform password manager: a web app and a browser extension on one shared core, synced through an API that only ever holds sealed data.

**Prototype, not audited. Use made-up entries only.**

- Web app: https://pass.dev.alfinega.com. Choose "Look around with made-up entries" to see it without an account. Making a vault needs an invite code.
- API: https://api.alfinega.com/pass

## Add the extension to Chrome

1. `npm ci && npm run build -w @alffy-pass/extension`
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and pick `apps/extension/dist`.

Then press Ctrl+Shift+L on any sign-in page.

## Run it on your computer

You need Node.js 22 or newer.

```sh
npm ci
npm run dev    # http://127.0.0.1:3000, using the live API
```

To run the API as well, with a throwaway database:

```sh
npm run build -w @alffy-pass/api
cd apps/api
DATABASE_URL=pglite:/tmp/alffy-pass SERVER_SECRET=$(openssl rand -hex 32) SIGNUP_CODE=pick-an-invite-code BASE_PATH=/pass node dist/server.js
# in another terminal, from the top folder
NEXT_PUBLIC_API=http://127.0.0.1:8787/pass npm run dev
```

## Check it

```sh
npm test
npm run typecheck
npm run build
```

To open a vault with a program that shares none of our code:

```sh
python3 -m pip install argon2-cffi pycryptodome
node --experimental-strip-types tools/export-sample-vault.ts vault.json
python3 tools/open-vault.py vault.json "café anchor violet tractor"
```

## Find your way around

- `packages/core`: the vault format, all the cryptography, one-time codes, password strength, the generator. Every platform uses this.
- `packages/sync`: talks to the API, keeps the device's sealed copy, runs the vault in a worker so the page never holds the key.
- `packages/ui`: the screens, shared by the web app and the extension.
- `apps/web`: Next.js on Vercel. `apps/extension`: Chrome, Manifest V3. `apps/api`: Hono, Zod, Drizzle and PostgreSQL.
- `brain/`: the project record. Read `brain/README.md` before changing code. Open `brain/MINDMAP.canvas` in Obsidian for the map.
