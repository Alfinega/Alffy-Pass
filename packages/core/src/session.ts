/** An open vault. Holds the vault key; nothing outside this class ever gets it. */
import * as vaultCrypto from './crypto.ts'
import { VaultError } from './errors.ts'
import { DEFAULT_VAULT, FIELDS, summarise, type Item, type ItemInput, type ItemSummary } from './model.ts'
import type { ItemRecord, VaultStore } from './store.ts'
import { strengthOf } from './strength.ts'
import { parseTotp, totpCode, type Code } from './totp.ts'

export const MIN_PASSWORD_LENGTH = 15

export type ItemCode = Pick<ItemSummary, 'id' | 'title' | 'subtitle'> & Code

interface Known {
  record: ItemRecord
  summary: Omit<ItemSummary, 'reused'>
  passwordPrint: string | undefined
}

export class VaultSession {
  private store: VaultStore
  private vaultId: string
  private key: Uint8Array | undefined
  private known = new Map<string, Known>()

  private constructor(store: VaultStore, vaultId: string, key: Uint8Array) {
    this.store = store
    this.vaultId = vaultId
    this.key = key
  }

  static async create(store: VaultStore, password: string): Promise<VaultSession> {
    await vaultCrypto.ready()
    if ([...password].length < MIN_PASSWORD_LENGTH)
      throw new VaultError('weak-password', `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (strengthOf(password) === 'weak')
      throw new VaultError('weak-password', 'That is too easy to guess. Try four or more unrelated words.')
    const kdf = vaultCrypto.newKdf()
    const keys = vaultCrypto.passwordKeys(password, kdf)
    try {
      const { header, vaultKey } = vaultCrypto.createKey(keys, kdf)
      await store.create(header, keys.signIn)
      return new VaultSession(store, header.vaultId, vaultKey)
    } finally {
      vaultCrypto.wipeKeys(keys)
    }
  }

  static async unlock(store: VaultStore, password: string): Promise<VaultSession> {
    await vaultCrypto.ready()
    const kdf = await store.readKdf()
    if (!kdf) throw new VaultError('missing', 'There is no vault here yet.')
    const keys = vaultCrypto.passwordKeys(password, kdf)
    try {
      const header = await store.open(keys.signIn)
      const session = new VaultSession(store, header.vaultId, vaultCrypto.openKey(keys, header))
      try {
        await session.refresh()
        return session
      } catch (error) {
        session.lock()
        throw error
      }
    } finally {
      vaultCrypto.wipeKeys(keys)
    }
  }

  lock() {
    if (this.key) vaultCrypto.wipe(this.key)
    this.key = undefined
    this.known.clear()
  }

  /** Picks up what other devices saved. Says whether anything changed. */
  async refresh(): Promise<boolean> {
    this.requireKey()
    const records = await this.store.readItems()
    const ids = new Set(records.map((r) => r.id))
    let changed = false
    for (const id of this.known.keys()) if (!ids.has(id)) changed = this.known.delete(id) || changed
    for (const record of records) {
      if (this.known.get(record.id)?.record.rev === record.rev) continue
      this.remember(record, this.open(record))
      changed = true
    }
    return changed
  }

  list(): ItemSummary[] {
    this.requireKey()
    const uses = new Map<string, number>()
    for (const { passwordPrint: p, summary } of this.known.values())
      if (p && !summary.trashed) uses.set(p, (uses.get(p) ?? 0) + 1)
    return [...this.known.values()].map(({ summary, passwordPrint: p }) => ({
      ...summary,
      reused: Boolean(p) && !summary.trashed && uses.get(p!)! > 1,
    }))
  }

  get(id: string): Item {
    return this.open(this.record(id))
  }

  async add(input: ItemInput): Promise<string> {
    const id = vaultCrypto.randomId()
    const now = Date.now()
    await this.write({ ...clean(input), id, pinned: false, trashed: false, createdAt: now, updatedAt: now }, 1)
    return id
  }

  async edit(id: string, input: ItemInput) {
    await this.write({ ...this.get(id), ...clean(input), updatedAt: Date.now() }, this.record(id).rev + 1)
  }

  async mark(id: string, change: Partial<Pick<Item, 'pinned' | 'trashed'>>) {
    const item = this.get(id)
    await this.write(
      { ...item, pinned: change.pinned ?? item.pinned, trashed: change.trashed ?? item.trashed },
      this.record(id).rev + 1,
    )
  }

  /** Deletes for good. Only from the trash. */
  async remove(id: string) {
    if (!this.get(id).trashed) throw new Error('Move the item to the trash first.')
    await this.saving(this.store.deleteItem(id, this.record(id).rev + 1))
    this.known.delete(id)
  }

  /** The current one-time code of every item that has one. The secrets stay here. */
  async codes(now = Date.now()): Promise<ItemCode[]> {
    return Promise.all(
      this.list()
        .filter((s) => s.hasCode && !s.trashed)
        .map(async ({ id, title, subtitle }) => ({
          id,
          title,
          subtitle,
          ...(await totpCode(parseTotp(this.get(id).fields.totp!), now)),
        })),
    )
  }

  private async write(item: Item, rev: number) {
    const record = vaultCrypto.sealItem(item, this.vaultId, item.id, rev, this.requireKey())
    await this.saving(this.store.putItem(record))
    this.remember(record, item)
  }

  /** When another device got there first, bring its version in before saying so. */
  private async saving(work: Promise<void>) {
    try {
      await work
    } catch (error) {
      if (error instanceof VaultError && error.code === 'conflict') await this.refresh()
      throw error
    }
  }

  private remember(record: ItemRecord, item: Item) {
    const password = item.type === 'login' ? item.fields.password : undefined
    this.known.set(record.id, {
      record,
      summary: { ...summarise(item), ...(password && { strength: strengthOf(password) }) },
      passwordPrint: password && vaultCrypto.fingerprint(password, this.requireKey()),
    })
  }

  private open(record: ItemRecord): Item {
    return vaultCrypto.openItem(record, this.vaultId, this.requireKey()) as Item
  }

  private record(id: string): ItemRecord {
    this.requireKey()
    const known = this.known.get(id)
    if (!known) throw new Error('That item is no longer in the vault.')
    return known.record
  }

  private requireKey(): Uint8Array {
    if (!this.key) throw new VaultError('locked', 'The vault is locked.')
    return this.key
  }
}

function clean(input: ItemInput): ItemInput {
  const title = input.title.trim()
  if (!title) throw new Error('Give the item a title.')
  const fields: ItemInput['fields'] = {}
  for (const name of FIELDS[input.type]) {
    const value = input.fields[name]
    if (value) fields[name] = value
  }
  if (fields.totp) parseTotp(fields.totp) // refuse a key that could never make a code
  return { type: input.type, vault: input.vault.trim() || DEFAULT_VAULT, title, note: input.note, fields }
}
