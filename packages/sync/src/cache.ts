import type { ItemRecord, VaultHeader } from '@alffy-pass/core'
import type { Change } from './wire.ts'

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const finished = (t: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve()
    t.onerror = t.onabort = () => reject(t.error)
  })

export interface Cached {
  header: VaultHeader
  /** The highest server counter this device has seen. */
  counter: number
}

/**
 * The device's own sealed copy, one database per account. IndexedDB, because pages,
 * workers and extensions can all use it. Deleted entries leave their last revision
 * behind, so an old copy cannot come back unnoticed.
 */
export class Cache {
  private db: Promise<IDBDatabase>

  constructor(email: string) {
    const open = indexedDB.open(`alffy-pass/${email}`, 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('vault')
      open.result.createObjectStore('items', { keyPath: 'id' })
    }
    this.db = done(open)
  }

  async read(): Promise<Cached | undefined> {
    return done((await this.db).transaction('vault').objectStore('vault').get('vault'))
  }

  /** Every entry this device has seen, deleted ones included. */
  async all(): Promise<Change[]> {
    return done((await this.db).transaction('items').objectStore('items').getAll())
  }

  async items(): Promise<ItemRecord[]> {
    return (await this.all()).filter((c): c is Change & ItemRecord => c.ct !== null)
  }

  /** All of it or none of it. */
  async write(vault: Cached, changes: Change[]) {
    const t = (await this.db).transaction(['vault', 'items'], 'readwrite', { durability: 'strict' })
    t.objectStore('vault').put(vault, 'vault')
    for (const change of changes) t.objectStore('items').put(change)
    await finished(t)
  }

  async close() {
    ;(await this.db).close()
  }
}
