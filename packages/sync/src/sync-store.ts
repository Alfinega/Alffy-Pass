import { VaultError, type ItemRecord, type VaultHeader, type VaultStore } from '@alffy-pass/core'
import type { Api } from './api.ts'
import type { Cache, Cached } from './cache.ts'
import type { Change } from './wire.ts'

const isOffline = (e: unknown) => e instanceof VaultError && e.code === 'offline'
const rolledBack = () =>
  new VaultError(
    'rolled-back',
    'The server offered an older copy than this device has already seen, so the vault stayed shut. The server may have been restored from a backup, or tampered with.',
  )

/** The server is the source. The device keeps a sealed copy, for reading offline and for spotting old data. */
export class SyncStore implements VaultStore {
  private email: string
  private api: Api
  private cache: Cache
  private invite: string
  private vault: Cached | undefined
  offline = false

  constructor(email: string, api: Api, cache: Cache, invite = '') {
    this.email = email
    this.api = api
    this.cache = cache
    this.invite = invite
  }

  async readKdf() {
    this.vault = await this.cache.read()
    try {
      return await this.api.kdf(this.email)
    } catch (error) {
      if (!isOffline(error) || !this.vault) throw error
      this.offline = true
      return this.vault.header.kdf
    }
  }

  async create(header: VaultHeader, signInKey: string) {
    await this.api.signUp(this.email, this.invite, signInKey, header)
    await this.keep({ header, counter: 0 }, [])
  }

  async open(signInKey: string): Promise<VaultHeader> {
    if (this.offline) return this.vault!.header
    const header = await this.api.signIn(this.email, signInKey)
    if (this.vault && this.vault.header.vaultId !== header.vaultId) throw rolledBack()
    this.vault = { header, counter: this.vault?.counter ?? 0 }
    return header
  }

  async readItems(): Promise<ItemRecord[]> {
    if (!this.offline) {
      try {
        await this.pull()
      } catch (error) {
        if (!isOffline(error)) throw error // keep showing the sealed copy while the connection is down
      }
    }
    return this.cache.items()
  }

  putItem = (record: ItemRecord) => this.push(record)
  deleteItem = (id: string, rev: number) => this.push({ id, rev, nonce: null, ct: null })

  close() {
    this.api.signOut()
    void this.cache.close()
  }

  private async push(change: Change) {
    if (this.offline)
      throw new VaultError('offline', 'You unlocked without a connection, so you can read but not save. Lock and unlock once you are online.')
    const { counter } = await this.api.save(change)
    const vault = this.vault!
    // Move the counter on only when nothing else happened in between, so the next pull misses nothing.
    await this.keep({ ...vault, counter: counter === vault.counter + 1 ? counter : vault.counter }, [change])
  }

  private async pull() {
    const vault = this.vault!
    const { counter, changes } = await this.api.changes(vault.counter)
    if (counter < vault.counter) throw rolledBack()
    const seen = new Map((await this.cache.all()).map((c) => [c.id, c]))
    for (const change of changes) {
      const mine = seen.get(change.id)
      if (mine && (change.rev < mine.rev || (change.rev === mine.rev && change.ct !== mine.ct))) throw rolledBack()
    }
    await this.keep({ ...vault, counter }, changes)
  }

  private async keep(vault: Cached, changes: Change[]) {
    await this.cache.write(vault, changes)
    this.vault = vault
  }
}
