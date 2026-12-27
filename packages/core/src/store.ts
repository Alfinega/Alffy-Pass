/**
 * What core writes, and where. Each platform supplies a VaultStore.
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

/**
 * `signInKey` proves to a server that this person knows the master password.
 * It cannot open the vault. A store without a server ignores it.
 */
export interface VaultStore {
  /** The settings needed to turn the master password into keys. */
  readKdf(): Promise<KdfSettings | undefined>
  /** Must fail with 'exists' rather than replace a vault. */
  create(header: VaultHeader, signInKey: string): Promise<void>
  open(signInKey: string): Promise<VaultHeader>
  /** Every current entry, newest version. */
  readItems(): Promise<ItemRecord[]>
  /** Must fail with 'conflict' unless this is the next revision. */
  putItem(record: ItemRecord): Promise<void>
  deleteItem(id: string, rev: number): Promise<void>
}

/** For tests and tools. */
export class MemoryStore implements VaultStore {
  header: VaultHeader | undefined
  signInKey: string | undefined
  items = new Map<string, ItemRecord>()

  async readKdf() {
    return this.header && structuredClone(this.header.kdf)
  }
  async create(header: VaultHeader, signInKey: string) {
    this.header = structuredClone(header)
    this.signInKey = signInKey
  }
  async open() {
    return structuredClone(this.header!)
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
