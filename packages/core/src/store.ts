/**
 * What core writes, and where. Each platform supplies a VaultStore
 * (IndexedDB on the web, a file on desktop, a server later).
 * Everything here can be read by an attacker: treat it as public.
 */

export interface KdfSettings {
  alg: 'argon2id13'
  passes: number
  memKiB: number
  salt: string
}

export interface VaultHeader {
  format: 'password-vault'
  version: 1
  vaultId: string
  kdf: KdfSettings
  /** The vault key, sealed by a key made from the master password. */
  key: { commit: string; nonce: string; ct: string }
}

export interface ItemRecord {
  id: string
  rev: number
  nonce: string
  ct: string
}

export interface VaultStore {
  readHeader(): Promise<VaultHeader | undefined>
  /** Must fail rather than replace a header that is already there. */
  createHeader(header: VaultHeader): Promise<void>
  readItems(): Promise<ItemRecord[]>
  putItem(record: ItemRecord): Promise<void>
  deleteItem(id: string): Promise<void>
}

/** For tests and for shells that keep the vault in memory. */
export class MemoryStore implements VaultStore {
  header: VaultHeader | undefined
  items = new Map<string, ItemRecord>()

  async readHeader() {
    return this.header && structuredClone(this.header)
  }
  async createHeader(header: VaultHeader) {
    if (this.header) throw new Error('header exists')
    this.header = structuredClone(header)
  }
  async readItems() {
    return structuredClone([...this.items.values()])
  }
  async putItem(record: ItemRecord) {
    this.items.set(record.id, structuredClone(record))
  }
  async deleteItem(id: string) {
    this.items.delete(id)
  }
}
