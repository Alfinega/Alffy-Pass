export type VaultErrorCode =
  | 'wrong-password' // or the header was changed; the two cannot be told apart
  | 'damaged' // an entry failed its check
  | 'unsupported' // unknown format, version or key-derivation settings
  | 'exists'
  | 'missing'
  | 'weak-password'
  | 'bad-code-secret'
  | 'locked'
  | 'offline' // the server could not be reached
  | 'conflict' // another device saved this entry first
  | 'rolled-back' // the server offered something older than this device has seen
  | 'refused' // the server said no; the message says why

export class VaultError extends Error {
  readonly code: VaultErrorCode

  constructor(code: VaultErrorCode, message: string) {
    super(message)
    this.name = 'VaultError'
    this.code = code
  }
}
