import type { Vault } from '@alffy-pass/sync'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { host } from '../src/host.ts'
import type { Reply, Request } from '../src/messages.ts'
import { currentSite } from '../src/site.ts'

type Listener = (request: unknown, sender: object, respond: (reply: Reply) => void) => unknown

let listener: Listener
let created: number
let tab: { id: number; url: string }
let filled: unknown[]

/** Just enough of Chrome to join the popup to the hidden page. */
beforeEach(() => {
  vi.resetModules()
  created = 0
  filled = []
  tab = { id: 7, url: 'https://login.example.com/start' }
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'self',
      ContextType: { OFFSCREEN_DOCUMENT: 'OFFSCREEN_DOCUMENT' },
      getContexts: async () => Array(created),
      onMessage: { addListener: (l: Listener) => (listener = l) },
      sendMessage: (request: Request) =>
        new Promise((resolve) => listener(JSON.parse(JSON.stringify(request)), { id: 'self' }, (r) => resolve(JSON.parse(JSON.stringify(r))))),
    },
    offscreen: { Reason: { WORKERS: 'WORKERS', CLIPBOARD: 'CLIPBOARD' }, createDocument: async () => void created++ },
    tabs: { query: async () => [tab] },
    scripting: { executeScript: async (call: unknown) => (filled.push(call), [{ result: { username: true, password: true, code: false } }]) },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const fake = () => {
  const answers: Record<string, unknown> = {
    get: { fields: { username: 'sample.user', password: 'S3cret!value', url: 'example.com' } },
    codes: [{ id: 'a', code: '123456' }],
  }
  return {
    call: vi.fn(async (method: string) => {
      if (method === 'refresh') throw Object.assign(new Error('The vault is locked.'), { code: 'locked' })
      return answers[method]
    }),
    lock: vi.fn(async () => {}),
  }
}

it('starts one hidden page, passes answers and errors through, and refuses other senders', async () => {
  const vault = fake()
  host(vault as unknown as Vault, () => {})
  const { popupVault } = await import('../src/popup-vault.ts')
  const [codes] = await Promise.all([popupVault.call('codes'), popupVault.call('codes')])
  expect(codes).toEqual([{ id: 'a', code: '123456' }])
  expect(created).toBe(1)
  await expect(popupVault.call('refresh')).rejects.toMatchObject({ code: 'locked' })

  vault.call.mockClear()
  const respond = vi.fn()
  for (const sender of [{ id: 'other' }, { id: 'self', tab: { id: 1 } }]) listener({ to: 'vault', method: 'list', args: [] }, sender, respond)
  await Promise.resolve()
  expect(vault.call).not.toHaveBeenCalled()
  expect(respond).not.toHaveBeenCalled()
})

it('locks ten minutes after the last use and clears a copied value after thirty seconds', async () => {
  vi.useFakeTimers()
  const vault = fake()
  const clear = vi.fn()
  host(vault as unknown as Vault, clear)
  listener({ to: 'vault', method: 'clear-clipboard-later' }, { id: 'self' }, () => {})
  await vi.advanceTimersByTimeAsync(29_000)
  expect(clear).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(2_000)
  expect(clear).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(9 * 60_000)
  expect(vault.lock).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(vault.lock).toHaveBeenCalled()
})

it('fills only the top page of the tab, and only a login saved for that site', async () => {
  const vault = fake() as unknown as Vault
  const copy = vi.fn(async () => {})
  const site = (await currentSite(vault, copy))!
  expect(await site.fill('a')).toContain('one-time code is copied')
  expect(copy).toHaveBeenCalledWith('123456')
  expect(filled).toMatchObject([{ target: { tabId: 7, frameIds: [0] }, args: [{ host: 'login.example.com', password: 'S3cret!value' }] }])

  tab.url = 'https://example.net/'
  expect(await (await currentSite(vault, copy))!.fill('a')).toContain('another site')
  expect(filled).toHaveLength(1)
  tab.url = 'http://example.com/'
  expect(await currentSite(vault, copy)).toBeUndefined()
})
