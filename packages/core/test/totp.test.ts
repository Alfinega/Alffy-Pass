import { describe, expect, it } from 'vitest'
import { MemoryStore, VaultSession } from '../src/index.ts'
import { parseTotp, totpCode } from '../src/totp.ts'

/** RFC 6238 appendix B: the ASCII secrets, as base32. */
const SECRETS = {
  SHA1: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
  SHA256: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA====',
  SHA512: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA=',
}
const VECTORS: [number, string, string, string][] = [
  [59, '94287082', '46119246', '90693936'],
  [1111111109, '07081804', '68084774', '25091201'],
  [1111111111, '14050471', '67062674', '99943326'],
  [1234567890, '89005924', '91819424', '93441116'],
  [2000000000, '69279037', '90698825', '38618901'],
  [20000000000, '65353130', '77737706', '47863826'],
]

describe('RFC 6238 test vectors', () => {
  it.each(VECTORS)('at %i seconds', async (t, sha1, sha256, sha512) => {
    for (const [name, want] of [['SHA1', sha1], ['SHA256', sha256], ['SHA512', sha512]] as const) {
      const link = `otpauth://totp/Test?secret=${encodeURIComponent(SECRETS[name])}&digits=8&algorithm=${name}`
      expect((await totpCode(parseTotp(link), t * 1000)).code).toBe(want)
    }
  })
})

describe('keys as sites show them', () => {
  it('accepts lower case and spaces, and defaults to 6 digits and 30 seconds', async () => {
    const config = parseTotp(' gezd gnbv gy3t qojq gezd gnbv gy3t qojq ')
    expect(await totpCode(config, 59_000)).toEqual({ code: '287082', period: 30, secondsLeft: 1 })
    expect((await totpCode(config, 60_000)).secondsLeft).toBe(30)
  })
  it.each([
    ['not base32!', 'not valid'],
    ['', 'not valid'],
    ['GEZDGNBV', 'too short'],
    ['otpauth://hotp/x?secret=GEZDGNBVGY3TQOJQ&counter=1', 'counter-based'],
    ['otpauth://totp/x?secret=GEZDGNBVGY3TQOJQ&digits=99', 'does not support'],
    ['otpauth://totp/x?secret=GEZDGNBVGY3TQOJQ&algorithm=MD5', 'does not support'],
    ['otpauth://totp/x?secret=GEZDGNBVGY3TQOJQ&period=0', 'does not support'],
    ['otpauth://totp/x', 'not valid'],
  ])('refuses %j', (input, why) => expect(() => parseTotp(input)).toThrow(why))
})

it('the session gives finished codes, skips the trash, and refuses a bad key on save', async () => {
  const session = await VaultSession.create(new MemoryStore(), 'plum anchor violet tractor')
  const base = { type: 'login' as const, vault: '', note: '' }
  await session.add({ ...base, title: 'With code', fields: { totp: SECRETS.SHA1 } })
  await session.add({ ...base, title: 'Without', fields: {} })
  const gone = await session.add({ ...base, title: 'Gone', fields: { totp: SECRETS.SHA1 } })
  await session.mark(gone, { trashed: true })
  expect(await session.codes(59_000)).toEqual([
    expect.objectContaining({ title: 'With code', code: '287082', secondsLeft: 1 }),
  ])
  expect(JSON.stringify(await session.codes(59_000))).not.toContain('GEZDG')
  await expect(session.add({ ...base, title: 'Bad', fields: { totp: '0189' } })).rejects.toThrow('not valid')
})
