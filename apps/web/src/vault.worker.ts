/** The vault lives here. The page can ask for things, but never holds the key. */
import {
  generatePassword,
  ready,
  VaultError,
  VaultSession,
  type GeneratorOptions,
  type Item,
  type ItemInput,
} from '@alffy-pass/core'
import { IdbStore } from './idb-store.ts'

const store = new IdbStore()
let session: VaultSession | undefined

const open = () => {
  if (!session) throw new VaultError('locked', 'The vault is locked.')
  return session
}

const api = {
  create: async (password: string) => void (session = await VaultSession.create(store, password)),
  unlock: async (password: string) => void (session = await VaultSession.unlock(store, password)),
  list: async () => open().list(),
  get: async (id: string) => open().get(id),
  add: (input: ItemInput) => open().add(input),
  edit: (id: string, input: ItemInput) => open().edit(id, input),
  mark: (id: string, change: Partial<Pick<Item, 'pinned' | 'trashed'>>) => open().mark(id, change),
  remove: (id: string) => open().remove(id),
  codes: () => open().codes(),
  generate: async (options: GeneratorOptions) => (await ready(), generatePassword(options)),
}
export type VaultApi = typeof api
export interface Ask {
  id: number
  method: keyof VaultApi
  args: unknown[]
}
export type Answer = { id: number; value: unknown } | { id: number; error: { code?: string; message: string } }

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  const { id, method, args } = data
  try {
    if (!Object.hasOwn(api, method)) throw new Error('Unknown request.')
    const value = await (api[method] as (...a: unknown[]) => Promise<unknown>)(...args)
    self.postMessage({ id, value } satisfies Answer)
  } catch (e) {
    const error = e as Error & { code?: string }
    self.postMessage({ id, error: { code: error.code, message: error.message } } satisfies Answer)
  }
}
