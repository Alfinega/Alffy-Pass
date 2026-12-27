import type { RemoteError, Vault } from '@alffy-pass/sync'
import type { Reply, Request } from './messages.ts'

const LOCK_MS = 10 * 60_000
const CLEAR_MS = 30_000

/** Keeps the vault open between popups, and locks it ten minutes after the last one was used. */
export function host(vault: Vault, clearClipboard: () => void) {
  let lastUse = Date.now()
  let clearing: ReturnType<typeof setTimeout> | undefined
  // Compares clock times, so a computer that slept past the limit locks as soon as it wakes.
  setInterval(() => Date.now() - lastUse > LOCK_MS && void vault.lock(), 5_000)

  async function answer(request: Request): Promise<unknown> {
    if (request.method === 'lock') return vault.lock()
    if (request.method === 'clear-clipboard-later') {
      clearTimeout(clearing)
      clearing = setTimeout(clearClipboard, CLEAR_MS)
      return
    }
    return vault.call(request.method, ...(request.args as never))
  }

  chrome.runtime.onMessage.addListener((request: Request, sender, respond: (reply: Reply) => void) => {
    // Only the extension's own pages. A script running inside a web page has a tab.
    if (sender.id !== chrome.runtime.id || sender.tab || request.to !== 'vault') return
    lastUse = Date.now()
    answer(request).then(
      (value) => respond({ value }),
      (e: RemoteError) => respond({ error: { code: e.code, message: e.message } }),
    )
    return true // the answer comes later
  })
}
