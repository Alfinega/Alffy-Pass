export type VaultErrorCode =
  | 'wrong-password' // or the header was changed; the two cannot be told apart
  | 'damaged' // an entry failed its check
  | 'unsupported' // unknown format, version or key-derivation settings
  | 'exists'
  | 'missing'
  | 'weak-password'
  | 'bad-code-secret'
  | 'locked'

export class VaultError extends Error {
  readonly code: VaultErrorCode

  constructor(code: VaultErrorCode, message: string) {
    super(message)
    this.name = 'VaultError'
    this.code = code
  }
}
