import { beforeEach, describe, expect, it } from 'vitest'
import { MemoryStore, VaultSession, type ItemInput } from '../src/index.ts'

const PASSWORD = 'plum anchor violet tractor'
const login = (over: Partial<ItemInput['fields']> = {}, title = 'Example mail'): ItemInput => ({
  type: 'login',
  vault: 'Personal',
  title,
  note: 'second floor',
  fields: { username: 'sample.user', password: 'S3cret!value', url: 'https://mail.example', ...over },
})

let store: MemoryStore
let session: VaultSession
beforeEach(async () => {
  store = new MemoryStore()
  session = await VaultSession.create(store, PASSWORD)
})
const unlock = (password = PASSWORD) => VaultSession.unlock(store, password)
const code = (c: string) => expect.objectContaining({ code: c })

describe('create, add, lock, unlock', () => {
  it('gives the same item back after a lock and unlock', async () => {
    const id = await session.add(login())
    session.lock()
    const again = await unlock()
    expect(again.get(id)).toMatchObject(login())
    expect(again.list()).toHaveLength(1)
  })

  it('refuses a wrong password, including one that is nearly right', async () => {
    await expect(unlock('plum anchor violet tractoR')).rejects.toEqual(code('wrong-password'))
    await expect(unlock('')).rejects.toEqual(code('wrong-password'))
    await expect(unlock(PASSWORD + ' ')).rejects.toEqual(code('wrong-password'))
  })

  it('gives nothing once locked', async () => {
    const id = await session.add(login())
    session.lock()
    expect(() => session.list()).toThrow(code('locked'))
    expect(() => session.get(id)).toThrow(code('locked'))
    await expect(session.add(login())).rejects.toEqual(code('locked'))
    await expect(session.codes()).rejects.toEqual(code('locked'))
  })

  it('refuses a short or easily guessed master password', async () => {
    await expect(VaultSession.create(new MemoryStore(), 'fourteen chars')).rejects.toEqual(code('weak-password'))
    await expect(VaultSession.create(new MemoryStore(), 'aaaaaaaaaaaaaaaaaaaa')).rejects.toEqual(code('weak-password'))
  })

  it('accepts the same password typed with different Unicode forms', async () => {
    const s = new MemoryStore()
    await VaultSession.create(s, 'caf\u00e9 anchor violet tractor')
    await expect(VaultSession.unlock(s, 'cafe\u0301 anchor violet tractor')).resolves.toBeDefined()
  })

  it('edits, pins, trashes, restores and deletes, and all of it survives an unlock', async () => {
    const a = await session.add(login({}, 'A'))
    const b = await session.add({ type: 'card', vault: 'Work', title: 'B', note: '', fields: { number: '4000 1234 5678 9010' } })
    await session.edit(a, login({ password: 'changed' }, 'A2'))
    await session.mark(b, { pinned: true })
    await expect(session.remove(a)).rejects.toThrow('trash')
    await session.mark(a, { trashed: true })
    let s = await unlock()
    expect(s.list().map((i) => i.title).sort()).toEqual(['A2', 'B'])
    expect(s.get(a)).toMatchObject({ trashed: true, fields: { password: 'changed' } })
    expect(s.list().find((i) => i.id === b)).toMatchObject({ subtitle: 'ending 9010', pinned: true, vault: 'Work' })
    await s.remove(a)
    s = await unlock()
    expect(s.list().map((i) => i.id)).toEqual([b])
  })
})

describe('password health', () => {
  it('flags weak and reused passwords, and leaves the trash out of it', async () => {
    const a = await session.add(login({ password: 'letmein123' }, 'A'))
    const b = await session.add(login({ password: 'letmein123' }, 'B'))
    await session.add(login({ password: 'vK8#pq2Lm!zR4w' }, 'C'))
    const see = () => session.list().map((i) => [i.title, i.strength, i.reused]).sort()
    expect(see()).toEqual([['A', 'weak', true], ['B', 'weak', true], ['C', 'strong', false]])
    await session.mark(b, { trashed: true })
    expect(see()[0]).toEqual(['A', 'weak', false])
    expect(a).not.toBe(b)
  })
})

describe('the key that goes to a server', () => {
  it('is the same on every device, changes with the password, and is no part of the vault', async () => {
    const seen: string[] = []
    const open = store.open.bind(store)
    store.open = async (...args: unknown[]) => (seen.push(args[0] as string), open())
    await unlock()
    await unlock('plum anchor violet tractoR').catch(() => {})
    expect(seen[0]).toBe(store.signInKey)
    expect(seen[1]).not.toBe(store.signInKey)
    expect(seen[0]).toMatch(/^[\w-]{43}$/)
    expect(JSON.stringify(store.header)).not.toContain(seen[0])
  })
})

describe('what is stored', () => {
  it('holds no readable part of the item or the password', async () => {
    await session.add(login({ totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }))
    const disk = JSON.stringify([store.header, ...store.items.values()])
    for (const secret of ['Example', 'sample', 'S3cret', 'mail.example', 'second floor', 'GEZDG', 'login', 'Personal', 'plum', 'tractor'])
      expect(disk).not.toContain(secret)
  })

  it('never puts a secret in the list', async () => {
    await session.add(login({ totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }))
    await session.add({ type: 'card', vault: 'Work', title: 'Card', note: '', fields: { number: '4000123456789010', cvv: '987' } })
    const list = JSON.stringify(session.list())
    for (const secret of ['S3cret', 'GEZDG', '40001234', '987', 'second floor']) expect(list).not.toContain(secret)
  })

  it('uses a new nonce and a new revision for every save, and only ever shows the size in 256-byte steps', async () => {
    const id = await session.add(login({ password: 'a' }))
    const first = store.items.get(id)!
    await session.edit(id, login({ password: 'a much longer password' }))
    const second = store.items.get(id)!
    expect(second.nonce).not.toBe(first.nonce)
    expect(second.rev).toBe(first.rev + 1)
    for (const { ct } of [first, second]) expect((Buffer.from(ct, 'base64url').length - 16) % 256).toBe(0)
  })

  it('makes a different vault key and salt for every vault, even with the same password', async () => {
    const other = new MemoryStore()
    await VaultSession.create(other, PASSWORD)
    expect(other.header!.kdf.salt).not.toBe(store.header!.kdf.salt)
    expect(other.header!.key.ct).not.toBe(store.header!.key.ct)
  })
})

describe('an attacker who can change the storage', () => {
  /** Changes one character in the middle of a base64 string. */
  const flip = (t: string) => t.slice(0, 5) + (t[5] === 'A' ? 'B' : 'A') + t.slice(6)

  it('cannot change an entry', async () => {
    const id = await session.add(login())
    const record = store.items.get(id)!
    for (const change of [{ ct: flip(record.ct) }, { nonce: flip(record.nonce) }, { rev: 9 }]) {
      store.items.set(id, { ...record, ...change })
      await expect(unlock()).rejects.toEqual(code('damaged'))
    }
  })

  it('cannot pass one entry off as another', async () => {
    const bank = await session.add(login({}, 'Bank'))
    const evil = await session.add(login({}, 'Evil'))
    store.items.set(bank, { ...store.items.get(evil)!, id: bank })
    await expect(unlock()).rejects.toEqual(code('damaged'))
  })

  it('cannot move an entry in from another vault', async () => {
    const other = new MemoryStore()
    const id = await (await VaultSession.create(other, PASSWORD)).add(login())
    store.items.set(id, other.items.get(id)!)
    await expect(unlock()).rejects.toEqual(code('damaged'))
  })

  it('cannot change any part of the header', async () => {
    const h = store.header!
    for (const changed of [
      { ...h, vaultId: flip(h.vaultId) },
      { ...h, kdf: { ...h.kdf, salt: flip(h.kdf.salt) } },
      { ...h, kdf: { ...h.kdf, passes: 4 } },
      { ...h, key: { ...h.key, ct: flip(h.key.ct) } },
      { ...h, key: { ...h.key, nonce: flip(h.key.nonce) } },
      { ...h, key: { ...h.key, commit: flip(h.key.commit) } },
    ]) {
      store.header = changed
      await expect(unlock()).rejects.toEqual(code('wrong-password'))
    }
  })

  it('cannot ask for weak or absurd key settings, or another format', async () => {
    const h = store.header!
    for (const changed of [
      { ...h, kdf: { ...h.kdf, passes: 1 } },
      { ...h, kdf: { ...h.kdf, memKiB: 1024 } },
      { ...h, kdf: { ...h.kdf, memKiB: 2 ** 31 } },
      { ...h, kdf: { ...h.kdf, alg: 'argon2i13' as never } },
      { ...h, version: 0 as never },
      { ...h, format: 'other' as never },
    ]) {
      store.header = changed
      await expect(unlock()).rejects.toEqual(code('unsupported'))
    }
  })

  // R-004: known gaps, written down as tests so nobody mistakes them for protection.
  it('CAN put back an old copy or drop an entry unnoticed (known gap)', async () => {
    const id = await session.add(login({ password: 'old' }))
    const old = store.items.get(id)!
    await session.edit(id, login({ password: 'new' }))
    store.items.set(id, old)
    expect((await unlock()).get(id).fields.password).toBe('old')
    store.items.delete(id)
    expect((await unlock()).list()).toEqual([])
  })
})
