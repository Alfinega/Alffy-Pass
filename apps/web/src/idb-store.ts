import type { ItemRecord, VaultHeader, VaultStore } from '@alffy-pass/core'

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** The vault in IndexedDB, which pages, workers and extension service workers can all use. */
export class IdbStore implements VaultStore {
  private db: Promise<IDBDatabase>

  constructor(name = 'alffy-pass') {
    const open = indexedDB.open(name, 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('header')
      open.result.createObjectStore('items', { keyPath: 'id' })
    }
    this.db = done(open)
  }

  private async table(name: 'header' | 'items', mode: IDBTransactionMode = 'readonly') {
    return (await this.db).transaction(name, mode, { durability: 'strict' }).objectStore(name)
  }

  async readHeader() {
    return done<VaultHeader | undefined>((await this.table('header')).get('vault'))
  }
  async createHeader(header: VaultHeader) {
    await done((await this.table('header', 'readwrite')).add(header, 'vault')) // add, not put: never replaces
  }
  async readItems() {
    return done<ItemRecord[]>((await this.table('items')).getAll())
  }
  async putItem(record: ItemRecord) {
    await done((await this.table('items', 'readwrite')).put(record))
  }
  async deleteItem(id: string) {
    await done((await this.table('items', 'readwrite')).delete(id))
  }
}
