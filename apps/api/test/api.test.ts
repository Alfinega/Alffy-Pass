import 'fake-indexeddb/auto'
import { VaultSession, type ItemInput } from '@alffy-pass/core'
import { Api, Cache, SyncStore } from '@alffy-pass/sync'
import { sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.ts'
import { connect, type Db } from '../src/db.ts'

const PASSWORD = 'plum anchor violet tractor'
const config = { SERVER_SECRET: 'x'.repeat(40), SIGNUP_CODE: 'invite-for-tests', BASE_PATH: '/pass' }
const code = (c: string) => expect.objectContaining({ code: c })
const login = (password = 'S3cret!value', title = 'Example mail'): ItemInput => ({
  type: 'login', vault: 'Personal', title, note: 'second floor', fields: { username: 'sample.user', password },
})

let db: Db
let app: ReturnType<typeof createApp>
let online = true
let deviceCount = 0
/** Everything any client sent, to look for secrets. */
let traffic: string[]

beforeEach(async () => {
  db = await connect('pglite:', new URL('../migrations', import.meta.url).pathname)
  app = createApp(db, config)
  online = true
  traffic = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!online) throw new TypeError('network')
    traffic.push(url + String(init.body))
    return app.request(url, init)
  })
})
afterEach(() => vi.unstubAllGlobals())

/** A device has its own cache; the same `device` name means the same machine. */
function store(email: string, device = `d${++deviceCount}`, invite = config.SIGNUP_CODE) {
  const cache = new Cache(`${email}#${device}`)
  return new SyncStore(email, new Api('http://api.test/pass'), cache, invite)
}
const rows = async (query: string) => ((await db.execute(sql.raw(query))) as unknown as { rows: unknown[] }).rows
const call = (path: string, init: RequestInit = {}) =>
  app.request(`/pass${path}`, { ...init, headers: { 'content-type': 'application/json', ...init.headers } })

describe('two devices', () => {
  it('see the same vault, and edits and deletions travel', async () => {
    const a = await VaultSession.create(store('a@example.com'), PASSWORD)
    const id = await a.add(login())
    const b = await VaultSession.unlock(store('a@example.com'), PASSWORD)
    expect(b.get(id)).toMatchObject(login())
    await b.edit(id, login('changed'))
    expect(await a.refresh()).toBe(true)
    expect(a.get(id).fields.password).toBe('changed')
    expect(await a.refresh()).toBe(false)
    await a.mark(id, { trashed: true })
    await a.remove(id)
    await b.refresh()
    expect(b.list()).toEqual([])
  })

  it('never overwrite each other silently', async () => {
    const a = await VaultSession.create(store('a@example.com'), PASSWORD)
    const id = await a.add(login())
    const b = await VaultSession.unlock(store('a@example.com'), PASSWORD)
    await b.edit(id, login('from b'))
    await expect(a.edit(id, login('from a'))).rejects.toEqual(code('conflict'))
    expect(a.get(id).fields.password).toBe('from b') // the newer version is loaded
    await a.edit(id, login('from a, on purpose'))
    await b.refresh()
    expect(b.get(id).fields.password).toBe('from a, on purpose')
  })

  it('keep saves that happen at the same moment in order', async () => {
    const a = await VaultSession.create(store('a@example.com'), PASSWORD)
    const b = await VaultSession.unlock(store('a@example.com'), PASSWORD)
    await Promise.all([a.add(login('1', 'one')), b.add(login('2', 'two')), a.add(login('3', 'three'))])
    await a.refresh()
    await b.refresh()
    const titles = (s: VaultSession) => s.list().map((i) => i.title).sort()
    expect(titles(a)).toEqual(['one', 'three', 'two'])
    expect(titles(b)).toEqual(titles(a))
  })
})

describe('without a connection', () => {
  it('a device that has the sealed copy can read but not save', async () => {
    const id = await (await VaultSession.create(store('a@example.com', 'laptop'), PASSWORD)).add(login())
    online = false
    const s = await VaultSession.unlock(store('a@example.com', 'laptop'), PASSWORD)
    expect(s.get(id)).toMatchObject(login())
    await expect(s.add(login())).rejects.toEqual(code('offline'))
    await expect(VaultSession.unlock(store('a@example.com', 'laptop'), PASSWORD + 'x')).rejects.toEqual(code('wrong-password'))
    await expect(VaultSession.unlock(store('a@example.com', 'new phone'), PASSWORD)).rejects.toEqual(code('offline'))
  })
})

describe('a server that turns hostile or is restored from an old backup', () => {
  const ready = async () => {
    const first = await VaultSession.create(store('a@example.com', 'laptop'), PASSWORD)
    const id = await first.add(login('old'))
    const [old] = await rows('select * from items')
    await first.edit(id, login('new'))
    return { id, old: old as { rev: number; nonce: string; ct: string } }
  }
  const unlock = () => VaultSession.unlock(store('a@example.com', 'laptop'), PASSWORD)

  it('cannot put back an old entry on a device that saw the new one', async () => {
    const { old } = await ready()
    await db.execute(sql`update items set rev = ${old.rev}, nonce = ${old.nonce}, ct = ${old.ct}, counter = 9`)
    await db.execute(sql`update accounts set counter = 9`)
    await expect(unlock()).rejects.toEqual(code('rolled-back'))
  })
  it('cannot turn its counter back', async () => {
    await ready()
    await db.execute(sql`update accounts set counter = 1`)
    await expect(unlock()).rejects.toEqual(code('rolled-back'))
  })
  it('cannot change an entry', async () => {
    await ready()
    await db.execute(sql`update items set rev = 3, counter = 3, ct = 'A' || substr(ct, 2)`)
    await db.execute(sql`update accounts set counter = 3`)
    await expect(unlock()).rejects.toEqual(code('damaged'))
  })
})

describe('what the server learns', () => {
  it('no password, title or note, in traffic or in the database', async () => {
    const s = await VaultSession.create(store('a@example.com'), PASSWORD)
    await s.add({ ...login(), fields: { ...login().fields, totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' } })
    const tables = await Promise.all(['accounts', 'items', 'sessions', 'attempts'].map((t) => rows(`select * from ${t}`)))
    const everything = JSON.stringify([traffic, tables])
    expect(everything).toContain('a@example.com')
    for (const secret of ['plum', 'tractor', 'S3cret', 'sample.user', 'Example mail', 'second floor', 'GEZDG', 'Personal'])
      expect(everything).not.toContain(secret)
  })

  it('stores neither the sign-in key nor the session token as they are', async () => {
    const s = store('a@example.com')
    let signInKey = ''
    const open = s.create.bind(s)
    s.create = (h, k) => ((signInKey = k), open(h, k))
    await VaultSession.create(s, PASSWORD)
    const stored = JSON.stringify([await rows('select * from accounts'), await rows('select * from sessions')])
    expect(signInKey).toHaveLength(43)
    expect(stored).not.toContain(signInKey)
  })
})

describe('the front door', () => {
  it('is closed without the invite code, and one email gets one vault', async () => {
    await expect(VaultSession.create(store('a@example.com', 'x', 'wrong'), PASSWORD)).rejects.toThrow('invite code')
    await VaultSession.create(store('a@example.com'), PASSWORD)
    await expect(VaultSession.create(store('A@Example.com'), PASSWORD)).rejects.toEqual(code('exists'))
  })

  it('does not tell whether an email has a vault', async () => {
    await VaultSession.create(store('a@example.com'), PASSWORD)
    const ask = async (email: string) => (await call('/kdf', { method: 'POST', body: JSON.stringify({ email }) })).json()
    const [real, fake, again] = [await ask('a@example.com'), await ask('nobody@example.com'), await ask('nobody@example.com')]
    expect(fake).toEqual(again)
    expect(Object.keys(fake.kdf).sort()).toEqual(Object.keys(real.kdf).sort())
    const tryIn = async (email: string) => {
      const r = await call('/sessions', { method: 'POST', body: JSON.stringify({ email, signInKey: 'A'.repeat(43) }) })
      return [r.status, await r.json()]
    }
    expect(await tryIn('a@example.com')).toEqual(await tryIn('nobody@example.com'))
  })

  it('slows down guessing', async () => {
    const guess = () => call('/sessions', { method: 'POST', body: JSON.stringify({ email: 'a@example.com', signInKey: 'A'.repeat(43) }) })
    const statuses = []
    for (let i = 0; i < 12; i++) statuses.push((await guess()).status)
    expect(statuses).toEqual([...Array(10).fill(401), 429, 429])
  })

  it('refuses reading and writing without a session, or with a finished one', async () => {
    const change = { id: 'A'.repeat(22), rev: 1, nonce: 'A'.repeat(32), ct: 'AAAA' }
    for (const authorization of ['', 'Bearer ' + 'A'.repeat(43), 'Bearer x']) {
      expect((await call('/items', { headers: { authorization } })).status).toBe(401)
      expect((await call('/items', { method: 'PUT', headers: { authorization }, body: JSON.stringify(change) })).status).toBe(401)
    }
    const s = await VaultSession.create(store('a@example.com'), PASSWORD)
    await db.execute(sql`update sessions set expires_at = now() - interval '1 second'`)
    await expect(s.add(login())).rejects.toThrow('signed out')
  })

  it('keeps accounts apart', async () => {
    const a = await VaultSession.create(store('a@example.com'), PASSWORD)
    const id = await a.add(login())
    const b = await VaultSession.create(store('b@example.com'), PASSWORD)
    expect(b.list()).toEqual([])
    await b.refresh()
    expect(b.list()).toEqual([])
    expect(a.get(id).title).toBe('Example mail')
  })

  it.each([
    ['PUT', '/items', { id: '../../etc', rev: 1, nonce: null, ct: null }],
    ['POST', '/sessions', { email: "a@example.com' or 1=1 --", signInKey: 'A'.repeat(43) }],
    ['POST', '/accounts', { email: 'a@example.com', invite: 'x', signInKey: 'x', header: { extra: 1 } }],
    ['POST', '/kdf', 'nonsense'],
  ])('refuses malformed input: %s %s', async (method, path, body) => {
    const r = await call(path, { method, body: JSON.stringify(body) })
    expect([400, 401]).toContain(r.status)
  })

  it('sends strict headers and nothing cacheable', async () => {
    const r = await call('/health')
    expect(await r.json()).toEqual({ service: 'alffy-pass-api', ok: true })
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(r.headers.get('access-control-allow-origin')).toBe('*')
    expect(r.headers.get('access-control-allow-credentials')).toBeNull()
  })
})
