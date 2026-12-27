import type { Answer, Ask, VaultApi } from './vault.worker.ts'

type Waiting = { resolve: (value: never) => void; reject: (error: Error) => void }

/** The page's side of the worker. */
class VaultClient {
  private worker: Worker | undefined
  private waiting = new Map<number, Waiting>()
  private lastId = 0

  call<M extends keyof VaultApi>(method: M, ...args: Parameters<VaultApi[M]>): Promise<Awaited<ReturnType<VaultApi[M]>>> {
    const worker = (this.worker ??= this.start())
    const id = ++this.lastId
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve: resolve as Waiting['resolve'], reject })
      worker.postMessage({ id, method, args } satisfies Ask)
    })
  }

  /** Ends the worker, and with it all the memory that held the key and the open items. */
  lock() {
    this.worker?.terminate()
    this.worker = undefined
    this.fail('The vault is locked.')
  }

  private start() {
    const worker = new Worker(new URL('./vault.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const waiting = this.waiting.get(data.id)
      this.waiting.delete(data.id)
      if ('error' in data) waiting?.reject(new Error(data.error.message))
      else waiting?.resolve(data.value as never)
    }
    worker.onerror = () => this.fail('The vault could not start in this browser.')
    return worker
  }

  private fail(message: string) {
    for (const { reject } of this.waiting.values()) reject(new Error(message))
    this.waiting.clear()
  }
}

export const vault = new VaultClient()
