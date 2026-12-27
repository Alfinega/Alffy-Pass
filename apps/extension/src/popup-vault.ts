import { RemoteError, type Vault, type VaultMethod } from '@alffy-pass/sync'
import type { Reply, Request } from './messages.ts'

let starting: Promise<void> | undefined

async function start() {
  const running = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] })
  if (running.length) return
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: [chrome.offscreen.Reason.WORKERS, chrome.offscreen.Reason.CLIPBOARD],
    justification: 'Keeps the vault open between uses, and clears copied passwords.',
  })
}

async function ask(request: Request): Promise<unknown> {
  await (starting ??= start())
  const reply: Reply = await chrome.runtime.sendMessage(request)
  if ('error' in reply) throw new RemoteError(reply.error.message, reply.error.code)
  return reply.value
}

export const popupVault: Vault = {
  call: (method: VaultMethod, ...args: unknown[]) => ask({ to: 'vault', method, args }) as never,
  lock: async () => void (await ask({ to: 'vault', method: 'lock', args: [] })),
}

/** The popup may close at any moment, so the hidden page does the clearing. */
export async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  await ask({ to: 'vault', method: 'clear-clipboard-later' })
}
