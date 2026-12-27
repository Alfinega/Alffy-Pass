import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { requests } from '@alffy-pass/sync/wire'
import { and, asc, eq, gt, lt, sql } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import type { z } from 'zod'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import { accounts, attempts, items, sessions } from './schema.ts'

const SESSION_MS = 12 * 60 * 60_000
const WINDOW_MS = 15 * 60_000
const MAX_ITEMS = 5_000

class Problem extends Error {
  readonly status: 400 | 401 | 403 | 409 | 413 | 429
  readonly code: string
  constructor(status: Problem['status'], code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('base64url')
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)))

async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.infer<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => undefined))
  if (!parsed.success) throw new Problem(400, 'invalid', 'That request was not in the right form.')
  return parsed.data
}

export function createApp(db: Db, config: Pick<Config, 'SERVER_SECRET' | 'SIGNUP_CODE' | 'BASE_PATH'>) {
  const keyed = (use: string, text: string) =>
    createHmac('sha256', config.SERVER_SECRET).update(`${use}\0${text}`).digest('base64url')

  /** Counts tries in the database, so a restart does not reset them. */
  async function limit(key: string, max: number) {
    const now = new Date()
    const resetsAt = new Date(now.getTime() + WINDOW_MS)
    const [row] = await db
      .insert(attempts)
      .values({ key: keyed('attempt', key), count: 1, resetsAt })
      .onConflictDoUpdate({
        target: attempts.key,
        set: {
          count: sql`case when ${attempts.resetsAt} < ${now.toISOString()}::timestamptz then 1 else ${attempts.count} + 1 end`,
          resetsAt: sql`case when ${attempts.resetsAt} < ${now.toISOString()}::timestamptz then ${resetsAt.toISOString()}::timestamptz else ${attempts.resetsAt} end`,
        },
      })
      .returning({ count: attempts.count })
    if (row!.count > max) throw new Problem(429, 'slow-down', 'Too many tries. Wait 15 minutes, then try again.')
  }
  const caller = (c: Context) => c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'direct'

  async function startSession(accountId: string) {
    const token = randomBytes(32).toString('base64url')
    await db.delete(sessions).where(lt(sessions.expiresAt, new Date()))
    await db.insert(sessions).values({ tokenHash: sha256(token), accountId, expiresAt: new Date(Date.now() + SESSION_MS) })
    return token
  }
  const tokenHash = (c: Context) => sha256(c.req.header('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1] ?? '')
  async function signedIn(c: Context): Promise<string> {
    const [s] = await db
      .select({ accountId: sessions.accountId })
      .from(sessions)
      .where(and(eq(sessions.tokenHash, tokenHash(c)), gt(sessions.expiresAt, new Date())))
    if (!s) throw new Problem(401, 'signed-out', 'You have been signed out. Lock the vault and unlock it again.')
    return s.accountId
  }

  const app = new Hono().basePath(config.BASE_PATH || '/')
  app.use(secureHeaders({ crossOriginResourcePolicy: 'cross-origin', strictTransportSecurity: 'max-age=15552000' }))
  // Safe for any origin: there are no cookies, so a browser never adds anything by itself. See D-028.
  app.use(cors({ origin: '*', allowHeaders: ['authorization', 'content-type'], allowMethods: ['GET', 'POST', 'PUT', 'DELETE'], maxAge: 86_400 }))
  app.use(async (c, next) => {
    await next()
    c.header('cache-control', 'no-store')
  })
  app.use(bodyLimit({ maxSize: 256 * 1024, onError: () => { throw new Problem(413, 'too-large', 'That entry is too big to save.') } }))
  app.onError((e, c) => {
    if (e instanceof Problem) return c.json({ code: e.code, message: e.message }, e.status)
    console.error(e.name, e.message) // never the request
    return c.json({ code: 'failed', message: 'Something went wrong on the server.' }, 500)
  })
  app.notFound((c) => c.json({ code: 'not-found', message: 'There is nothing here.' }, 404))

  app.get('/health', async (c) => {
    await db.execute(sql`select 1`)
    return c.json({ service: 'alffy-pass-api', ok: true })
  })

  /** The salt a device needs before it can sign in. Unknown emails get a steady made-up one. */
  app.post('/kdf', async (c) => {
    const { email } = await body(c, requests.kdf)
    await limit(`kdf ${caller(c)}`, 100)
    const [a] = await db.select({ header: accounts.header }).from(accounts).where(eq(accounts.email, email))
    const salt = createHmac('sha256', config.SERVER_SECRET).update(`salt\0${email}`).digest().subarray(0, 16).toString('base64url')
    return c.json({ kdf: a?.header.kdf ?? { alg: 'argon2id13', passes: 3, memKiB: 65536, salt } })
  })

  app.post('/accounts', async (c) => {
    const { email, invite, signInKey, header } = await body(c, requests.signUp)
    await limit(`sign-up ${caller(c)}`, 10)
    if (!same(invite, config.SIGNUP_CODE)) throw new Problem(403, 'closed', 'That invite code is not right.')
    const id = randomUUID()
    const made = await db
      .insert(accounts)
      .values({ id, email, header, signInHash: keyed('sign-in', signInKey) })
      .onConflictDoNothing()
      .returning({ id: accounts.id })
    if (!made.length) throw new Problem(409, 'exists', 'There is already a vault for that email. Unlock it instead.')
    return c.json({ token: await startSession(id) }, 201)
  })

  app.post('/sessions', async (c) => {
    const { email, signInKey } = await body(c, requests.signIn)
    await limit(`sign-in ${email} ${caller(c)}`, 10)
    await limit(`sign-in ${email}`, 100)
    const [a] = await db.select().from(accounts).where(eq(accounts.email, email))
    const right = same(a?.signInHash ?? '', keyed('sign-in', signInKey))
    if (!a || !right) throw new Problem(401, 'wrong-password', 'That email and master password do not match a vault.')
    return c.json({ token: await startSession(a.id), header: a.header })
  })

  app.delete('/sessions', async (c) => {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(c)))
    return c.body(null, 204)
  })

  app.get('/items', async (c) => {
    const accountId = await signedIn(c)
    const since = requests.since.safeParse(c.req.query('since') ?? 0)
    if (!since.success) throw new Problem(400, 'invalid', 'That request was not in the right form.')
    // Counter first: a save that lands in between is then fetched again next time, never missed.
    const [a] = await db.select({ counter: accounts.counter }).from(accounts).where(eq(accounts.id, accountId))
    const changes = await db
      .select({ id: items.id, rev: items.rev, nonce: items.nonce, ct: items.ct })
      .from(items)
      .where(and(eq(items.accountId, accountId), gt(items.counter, since.data)))
      .orderBy(asc(items.counter))
    return c.json({ counter: a!.counter, changes })
  })

  app.put('/items', async (c) => {
    const accountId = await signedIn(c)
    const { id, rev, nonce, ct } = await body(c, requests.save)
    const counter = await db.transaction(async (tx) => {
      // Raising the counter also locks the account row, so saves happen one at a time.
      const [a] = await tx
        .update(accounts)
        .set({ counter: sql`${accounts.counter} + 1` })
        .where(eq(accounts.id, accountId))
        .returning({ counter: accounts.counter })
      const mine = and(eq(items.accountId, accountId), eq(items.id, id))
      const saved =
        rev === 1
          ? await tx.insert(items).values({ accountId, id, rev, nonce, ct, counter: a!.counter }).onConflictDoNothing().returning({ id: items.id })
          : await tx.update(items).set({ rev, nonce, ct, counter: a!.counter }).where(and(mine, eq(items.rev, rev - 1))).returning({ id: items.id })
      if (!saved.length)
        throw new Problem(409, 'conflict', 'This item was changed on another device. The newer version is loaded now. Check it, then save again.')
      if (rev === 1 && (await tx.$count(items, eq(items.accountId, accountId))) > MAX_ITEMS)
        throw new Problem(403, 'full', `A vault can hold ${MAX_ITEMS} items.`)
      return a!.counter
    })
    return c.json({ counter })
  })

  return app
}
