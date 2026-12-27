/** The vault lives here. The page can ask for things, but never holds the key. */
import {
  generatePassword,
  ready,
  strengthOf,
  VaultError,
  VaultSession,
  type GeneratorOptions,
  type Item,
  type ItemInput,
} from '@alffy-pass/core'
import { Api } from './api.ts'
import { Cache } from './cache.ts'
import { demoVault } from './demo.ts'
import { SyncStore } from './sync-store.ts'

export interface Credentials {
  server: string
  email: string
  password: string
  invite?: string
}

let session: VaultSession | undefined
let store: SyncStore | undefined

const open = () => {
  if (!session) throw new VaultError('locked', 'The vault is locked.')
  return session
}
const connect = ({ server, email: typed, invite }: Credentials) => {
  const email = typed.trim().toLowerCase()
  return (store = new SyncStore(email, new Api(server), new Cache(email), invite))
}

const api = {
  create: async (c: Credentials) => void (session = await VaultSession.create(connect(c), c.password)),
  unlock: async (c: Credentials) => void (session = await VaultSession.unlock(connect(c), c.password)),
  demo: async () => void (session = await demoVault()),
  /** Wipes the key and signs out. The caller then ends the worker. */
  lock: async () => {
    session?.lock()
    session = undefined
    store?.close()
    store = undefined
  },
  /** Also proves that the crypto can start here. */
  status: async () => {
    await ready()
    return { open: Boolean(session), offline: store?.offline ?? false, demo: Boolean(session) && !store }
  },
  refresh: () => open().refresh(),
  list: async () => open().list(),
  get: async (id: string) => open().get(id),
  add: (input: ItemInput) => open().add(input),
  edit: (id: string, input: ItemInput) => open().edit(id, input),
  mark: (id: string, change: Partial<Pick<Item, 'pinned' | 'trashed'>>) => open().mark(id, change),
  remove: (id: string) => open().remove(id),
  codes: () => open().codes(),
  generate: async (options: GeneratorOptions) => (await ready(), generatePassword(options)),
  strength: async (password: string) => strengthOf(password),
}
export type VaultApi = typeof api
export type VaultMethod = keyof VaultApi
export interface Ask {
  id: number
  method: VaultMethod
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
