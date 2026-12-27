/** Exactly what goes over the network. The server and every client check against these. */
import { z } from 'zod'

const b64 = (bytes: number) => z.string().regex(/^[\w-]*$/).length(Math.ceil((bytes * 4) / 3))
const sealed = z.string().regex(/^[\w-]+$/).max(200_000)
const rev = z.int().min(1).max(2 ** 31 - 1)

export const Email = z.string().trim().toLowerCase().max(254).pipe(z.email())

export const Kdf = z.strictObject({
  alg: z.literal('argon2id13'),
  passes: z.int().min(3).max(20),
  memKiB: z.int().min(64 * 1024).max(1024 * 1024),
  salt: b64(16),
})

export const Header = z.strictObject({
  format: z.literal('password-vault'),
  version: z.literal(1),
  vaultId: b64(16),
  kdf: Kdf,
  key: z.strictObject({ commit: b64(32), nonce: b64(24), ct: b64(48) }),
})

export const ItemId = b64(16)
/** `nonce` and `ct` are null once an entry is deleted for good. */
export const Change = z.union([
  z.strictObject({ id: ItemId, rev, nonce: b64(24), ct: sealed }),
  z.strictObject({ id: ItemId, rev, nonce: z.null(), ct: z.null() }),
])
export type Change = z.infer<typeof Change>

export const SignInKey = b64(32)
export const Token = b64(32)

export const requests = {
  kdf: z.strictObject({ email: Email }),
  signUp: z.strictObject({ email: Email, invite: z.string().max(200), signInKey: SignInKey, header: Header }),
  signIn: z.strictObject({ email: Email, signInKey: SignInKey }),
  save: Change,
  since: z.coerce.number().int().min(0),
}

export const replies = {
  kdf: z.object({ kdf: Kdf }),
  signUp: z.object({ token: Token }),
  signIn: z.object({ token: Token, header: Header }),
  changes: z.object({ counter: z.int().min(0), changes: z.array(Change) }),
  save: z.object({ counter: z.int().min(1) }),
  problem: z.object({ code: z.string(), message: z.string() }),
}
