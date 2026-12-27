import type { Answer, Ask, VaultApi, VaultMethod } from './vault.worker.ts'

/** What the screens need. The web app talks to a worker, the extension's popup to its background. */
export interface Vault {
  call<M extends VaultMethod>(method: M, ...args: Parameters<VaultApi[M]>): Promise<Awaited<ReturnType<VaultApi[M]>>>
  lock(): Promise<void>
}

export class RemoteError extends Error {
  readonly code: string | undefined
  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

type Waiting = { resolve: (value: never) => void; reject: (error: Error) => void }

export class WorkerVault implements Vault {
  private spawn: () => Worker
  private worker: Worker | undefined
  private waiting = new Map<number, Waiting>()
  private lastId = 0

  constructor(spawn: () => Worker) {
    this.spawn = spawn
  }

  call<M extends VaultMethod>(method: M, ...args: Parameters<VaultApi[M]>): Promise<Awaited<ReturnType<VaultApi[M]>>> {
    const worker = (this.worker ??= this.start())
    const id = ++this.lastId
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as Waiting['resolve'], reject })
      worker.postMessage({ id, method, args } satisfies Ask)
    })
  }

  /** Wipes the key, then ends the worker and all the memory it used, whether or not it answered. */
  async lock() {
    const worker = this.worker
    if (!worker) return
    await Promise.race([this.call('lock').catch(() => {}), new Promise((r) => setTimeout(r, 500))])
    if (this.worker !== worker) return
    worker.terminate()
    this.worker = undefined
    this.fail('The vault is locked.', 'locked')
  }

  private start() {
    const worker = this.spawn()
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const waiting = this.waiting.get(data.id)
      this.waiting.delete(data.id)
      if ('error' in data) waiting?.reject(new RemoteError(data.error.message, data.error.code))
      else waiting?.resolve(data.value as never)
    }
    worker.onerror = () => {
      this.fail('The vault could not start in this browser.')
      worker.terminate()
      this.worker = undefined
    }
    return worker
  }

  private fail(message: string, code?: string) {
    for (const { reject } of this.waiting.values()) reject(new RemoteError(message, code))
    this.waiting.clear()
  }
}
