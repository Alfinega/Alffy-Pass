import type { VaultMethod } from '@alffy-pass/sync'

/** From the popup to the hidden page that holds the vault. */
export type Request =
  | { to: 'vault'; method: VaultMethod; args: unknown[] }
  | { to: 'vault'; method: 'clear-clipboard-later' }

export type Reply = { value: unknown } | { error: { code?: string | undefined; message: string } }
