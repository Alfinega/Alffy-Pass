import 'fake-indexeddb/auto'
import { VaultSession } from '@alffy-pass/core'
import { Api, Cache, SyncStore } from '@alffy-pass/sync'
const [server, invite] = [process.argv[2]!, process.env.SIGNUP_CODE!]
const email = `check-${Date.now()}@example.com`
const password = 'plum anchor violet tractor'
const sent: string[] = []
const real = globalThis.fetch
globalThis.fetch = (async (u: string, i: RequestInit) => (sent.push(u + String(i?.body)), real(u, i))) as typeof fetch
const store = (device: string, code = invite, as = email) => new SyncStore(as, new Api(server), new Cache(`${as}#${device}`), code)
const ok = (what: string, yes: boolean) => { console.log(yes ? 'ok  ' : 'FAIL', what); if (!yes) process.exitCode = 1 }
const code = (p: Promise<unknown>) => p.then(() => 'none', (e) => e.code)
const t0 = Date.now()
ok('sign-up without the invite code is refused', (await code(VaultSession.create(store('x', 'wrong'), password))) === 'refused')
const a = await VaultSession.create(store('a'), password)
ok('a vault can be made', true)
const id = await a.add({ type: 'login', vault: 'Personal', title: 'Example mail', note: '', fields: { username: 'sample.user', password: 'S3cret!value', totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' } })
ok('a wrong master password is refused', (await code(VaultSession.unlock(store('w'), password + 's'))) === 'wrong-password')
const b = await VaultSession.unlock(store('b'), password)
ok('a second device reads the entry', b.get(id).fields.password === 'S3cret!value')
ok('the second device makes a one-time code', /^\d{6}$/.test((await b.codes())[0]!.code))
await b.edit(id, { ...b.get(id), title: 'Renamed' })
ok('an edit made on old data is refused, then the newer version shows', (await code(a.mark(id, { pinned: true }))) === 'conflict' && a.get(id).title === 'Renamed')
await a.mark(id, { trashed: true }); await a.remove(id); await b.refresh()
ok('a deletion reaches the other device', b.list().length === 0)
const all = sent.join('\n')
ok('nothing readable was sent', !['Example mail', 'sample.user', 'S3cret', 'Personal', 'GEZDG', password].some((s) => all.includes(s)))
console.log('EMAIL', email, `${Date.now() - t0} ms`)
