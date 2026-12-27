/** Writes a vault made by core, with a known password, for tools/open-vault.py to open. */
import { writeFileSync } from 'node:fs'
import { MemoryStore, VaultSession } from '../packages/core/src/index.ts'

const store = new MemoryStore()
const session = await VaultSession.create(store, 'caf\u0065\u0301 anchor violet tractor')
await session.add({
  type: 'login', vault: 'Personal', title: 'Example mail', note: 'Zoë 🔑',
  fields: { username: 'sample.user', password: 'S3cret!value', url: 'https://mail.example', totp: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' },
})
await session.add({ type: 'note', vault: 'Personal', title: 'A note', note: 'x'.repeat(900), fields: {} })
writeFileSync(process.argv[2]!, JSON.stringify({ header: store.header, items: [...store.items.values()] }))
