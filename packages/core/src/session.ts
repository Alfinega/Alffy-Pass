/** An open vault. Holds the vault key; nothing outside this class ever gets it. */
import * as vaultCrypto from './crypto.ts'
import { VaultError } from './errors.ts'
import { FIELDS, summarise, type Item, type ItemInput, type ItemSummary } from './model.ts'
import type { ItemRecord, VaultStore } from './store.ts'
import { parseTotp, totpCode, type Code } from './totp.ts'

export const MIN_PASSWORD_LENGTH = 15

export type ItemCode = Pick<ItemSummary, 'id' | 'title' | 'subtitle'> & Code

export class VaultSession {
  private store: VaultStore
  private vaultId: string
  private key: Uint8Array | undefined
  private records = new Map<string, ItemRecord>()
  private summaries = new Map<string, ItemSummary>()

  private constructor(store: VaultStore, vaultId: string, key: Uint8Array) {
    this.store = store
    this.vaultId = vaultId
    this.key = key
  }

  static async create(store: VaultStore, password: string): Promise<VaultSession> {
    await vaultCrypto.ready()
    if ([...password].length < MIN_PASSWORD_LENGTH)
      throw new VaultError('weak-password', `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    if (await store.readHeader()) throw new VaultError('exists', 'There is already a vault here.')
    const { header, vaultKey } = vaultCrypto.createKey(password)
    await store.createHeader(header)
    return new VaultSession(store, header.vaultId, vaultKey)
  }

  static async unlock(store: VaultStore, password: string): Promise<VaultSession> {
    await vaultCrypto.ready()
    const header = await store.readHeader()
    if (!header) throw new VaultError('missing', 'There is no vault here yet.')
    const session = new VaultSession(store, header.vaultId, vaultCrypto.openKey(password, header))
    try {
      for (const record of await store.readItems()) session.remember(record, session.open(record))
      return session
    } catch (error) {
      session.lock()
      throw error
    }
  }

  lock() {
    if (this.key) vaultCrypto.wipe(this.key)
    this.key = undefined
    this.records.clear()
    this.summaries.clear()
  }

  list(): ItemSummary[] {
    this.requireKey()
    return [...this.summaries.values()].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title),
    )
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
    await this.store.deleteItem(id)
    this.records.delete(id)
    this.summaries.delete(id)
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
    await this.store.putItem(record)
    this.remember(record, item)
  }

  private remember(record: ItemRecord, item: Item) {
    this.records.set(record.id, record)
    this.summaries.set(record.id, summarise(item))
  }

  private open(record: ItemRecord): Item {
    return vaultCrypto.openItem(record, this.vaultId, this.requireKey()) as Item
  }

  private record(id: string): ItemRecord {
    this.requireKey()
    const record = this.records.get(id)
    if (!record) throw new Error('No such item.')
    return record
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
  return { type: input.type, title, note: input.note, fields }
}
