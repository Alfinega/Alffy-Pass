import type { Vault } from '@alffy-pass/sync'
import type { Site } from '@alffy-pass/ui'
import { getDomain } from 'tldts'
import { fillPage, type Filled } from './fill.ts'

/** Same site means the same registered domain. Shared hosts such as github.io count each name apart. */
export function sameSite(saved: string, host: string): boolean {
  let savedHost: string
  try {
    savedHost = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(saved) ? saved : `https://${saved}`).hostname
  } catch {
    return false
  }
  if (savedHost === host) return true
  const domain = (name: string) => getDomain(name, { allowPrivateDomains: true })
  return domain(host) !== null && domain(savedHost) === domain(host)
}

/** The page behind the popup, if it is one that can be filled safely. */
export async function currentSite(vault: Vault, copy: (text: string) => Promise<void>): Promise<Site | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !tab.url?.startsWith('https://')) return
  const tabId = tab.id
  const host = new URL(tab.url).hostname
  const matches = (url: string) => sameSite(url, host)

  return {
    host,
    matches,
    async fill(id) {
      const { fields } = await vault.call('get', id)
      if (!matches(fields.url ?? '')) return 'That login belongs to another site.'
      const code = (await vault.call('codes')).find((c) => c.id === id)?.code ?? ''
      const [run] = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        func: fillPage,
        args: [{ host, username: fields.username ?? '', password: fields.password ?? '', code }],
      })
      return say(run?.result as Filled | undefined, code, copy)
    },
  }
}

async function say(result: Filled | undefined, code: string, copy: (text: string) => Promise<void>) {
  if (!result || result === 'wrong-page') return 'The page changed, so nothing was filled. Open the popup again.'
  if (result === 'sign-up') return 'This looks like a page for a new password, so nothing was filled.'
  if (!result.username && !result.password && !result.code) return 'No sign-in form was found on this page.'
  if (code && !result.code) {
    await copy(code)
    return 'Filled. The one-time code is copied for the next step.'
  }
  return 'Filled. Check it, then sign in.'
}
