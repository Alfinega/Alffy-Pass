/**
 * All vault cryptography. Every primitive is libsodium's; nothing is invented here.
 * The design and its reasons: brain/ARCHITECTURE.md A-002, brain/DECISIONS.md D-002 to D-008.
 */
import sodium from 'libsodium-wrappers-sumo'
import { VaultError } from './errors.ts'
import type { ItemRecord, KdfSettings, VaultHeader } from './store.ts'

export const DEFAULT_KDF = { passes: 3, memKiB: 64 * 1024 } as const
const KDF_LIMITS = { passes: [3, 20], memKiB: [64 * 1024, 1024 * 1024] } as const
const SUBKEY_CONTEXT = 'passvlt1' // crypto_kdf wants exactly 8 characters
const SUBKEY = { wrap: 1, commit: 2, signIn: 3 } as const
const PAD_TO = 256

const b64 = (bytes: Uint8Array) => sodium.to_base64(bytes, sodium.base64_variants.URLSAFE_NO_PADDING)
const unb64 = (text: string) => sodium.from_base64(text, sodium.base64_variants.URLSAFE_NO_PADDING)

/** Associated data: checked with the ciphertext, not hidden by it. */
const bind = (...parts: (string | number)[]) => sodium.from_string(JSON.stringify(parts))

export const ready = () => sodium.ready
export const wipe = (key: Uint8Array) => sodium.memzero(key)
export const randomId = () => b64(sodium.randombytes_buf(16))
export const randomBelow = (n: number) => sodium.randombytes_uniform(n)

const unsupported = () =>
  new VaultError('unsupported', 'This vault uses a format or settings this version does not accept.')

function assertKdf(kdf: KdfSettings) {
  const within = (n: unknown, [min, max]: readonly [number, number]) =>
    typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max
  if (
    kdf?.alg !== 'argon2id13' ||
    !within(kdf.passes, KDF_LIMITS.passes) ||
    !within(kdf.memKiB, KDF_LIMITS.memKiB) ||
    typeof kdf.salt !== 'string' ||
    !/^[\w-]{22}$/.test(kdf.salt)
  )
    throw unsupported()
}

export const newKdf = (): KdfSettings => ({
  alg: 'argon2id13',
  ...DEFAULT_KDF,
  salt: b64(sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES)),
})

export interface PasswordKeys {
  wrap: Uint8Array
  commit: Uint8Array
  /** The only one that ever leaves the device. */
  signIn: string
}

export function passwordKeys(password: string, kdf: KdfSettings): PasswordKeys {
  assertKdf(kdf) // before the password is used, because the settings may come from a server
  // NFKC so that the same password typed on another device gives the same bytes.
  const secret = sodium.from_string(password.normalize('NFKC'))
  const master = sodium.crypto_pwhash(
    sodium.crypto_kdf_KEYBYTES,
    secret,
    unb64(kdf.salt),
    kdf.passes,
    kdf.memKiB * 1024,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  )
  const wrap = sodium.crypto_kdf_derive_from_key(32, SUBKEY.wrap, SUBKEY_CONTEXT, master)
  const commit = sodium.crypto_kdf_derive_from_key(32, SUBKEY.commit, SUBKEY_CONTEXT, master)
  const signIn = b64(sodium.crypto_kdf_derive_from_key(32, SUBKEY.signIn, SUBKEY_CONTEXT, master))
  wipe(secret)
  wipe(master)
  return { wrap, commit, signIn }
}

const headerBinding = (vaultId: string, k: KdfSettings) =>
  bind('vault/key', 1, vaultId, k.alg, k.passes, k.memKiB, k.salt)

/** nonce || ciphertext || associated data, as libsodium's key-commitment advice asks. */
const committed = (nonce: Uint8Array, ct: Uint8Array, ad: Uint8Array) => {
  const all = new Uint8Array(nonce.length + ct.length + ad.length)
  all.set(nonce)
  all.set(ct, nonce.length)
  all.set(ad, nonce.length + ct.length)
  return all
}

export function wipeKeys(keys: PasswordKeys) {
  wipe(keys.wrap)
  wipe(keys.commit)
}

/** Makes a new vault key and seals it. */
export function createKey(keys: PasswordKeys, kdf: KdfSettings): { header: VaultHeader; vaultKey: Uint8Array } {
  const vaultId = randomId()
  const vaultKey = sodium.crypto_aead_xchacha20poly1305_ietf_keygen()
  const nonce = sodium.randombytes_buf(sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES)
  const ad = headerBinding(vaultId, kdf)
  const ct = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(vaultKey, ad, null, nonce, keys.wrap)
  const commit = sodium.crypto_auth(committed(nonce, ct, ad), keys.commit)
  return {
    header: {
      format: 'password-vault',
      version: 1,
      vaultId,
      kdf,
      key: { commit: b64(commit), nonce: b64(nonce), ct: b64(ct) },
    },
    vaultKey,
  }
}

export function openKey(keys: PasswordKeys, header: VaultHeader): Uint8Array {
  if (header.format !== 'password-vault' || header.version !== 1) throw unsupported()
  try {
    const nonce = unb64(header.key.nonce)
    const ct = unb64(header.key.ct)
    const ad = headerBinding(header.vaultId, header.kdf)
    if (!sodium.crypto_auth_verify(unb64(header.key.commit), committed(nonce, ct, ad), keys.commit)) throw 0
    return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, ct, ad, nonce, keys.wrap)
  } catch {
    throw new VaultError('wrong-password', 'That master password does not open this vault.')
  }
}

const itemBinding = (vaultId: string, id: string, rev: number) => bind('vault/item', 1, vaultId, id, rev)

export function sealItem(value: unknown, vaultId: string, id: string, rev: number, vaultKey: Uint8Array): ItemRecord {
  const plain = sodium.pad(sodium.from_string(JSON.stringify(value)), PAD_TO)
  const nonce = sodium.randombytes_buf(sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES)
  const ct = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(plain, itemBinding(vaultId, id, rev), null, nonce, vaultKey)
  wipe(plain)
  return { id, rev, nonce: b64(nonce), ct: b64(ct) }
}

export function openItem(record: ItemRecord, vaultId: string, vaultKey: Uint8Array): unknown {
  try {
    const plain = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null,
      unb64(record.ct),
      itemBinding(vaultId, record.id, record.rev),
      unb64(record.nonce),
      vaultKey,
    )
    const value = JSON.parse(sodium.to_string(sodium.unpad(plain, PAD_TO)))
    wipe(plain)
    return value
  } catch {
    throw new VaultError('damaged', 'An entry in this vault was changed or damaged, so it was not opened.')
  }
}

/** A keyed fingerprint, to spot reused passwords without keeping them around. */
export const fingerprint = (text: string, vaultKey: Uint8Array) =>
  b64(sodium.crypto_generichash(16, sodium.from_string(text), vaultKey))
