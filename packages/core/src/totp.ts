/** One-time codes, RFC 6238. */
import { VaultError } from './errors.ts'

export interface TotpConfig {
  key: Uint8Array<ArrayBuffer>
  hash: 'SHA-1' | 'SHA-256' | 'SHA-512'
  digits: number
  period: number
}

const bad = (message: string) => new VaultError('bad-code-secret', message)

function base32(text: string): Uint8Array<ArrayBuffer> {
  const clean = text.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  if (!clean || /[^A-Z2-7]/.test(clean))
    throw bad('That code key is not valid. It should only use the letters A to Z and the digits 2 to 7.')
  const out: number[] = []
  let bits = 0
  let value = 0
  for (const c of clean) {
    value = ((value << 5) | 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c)) & 0xfff
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >> bits) & 0xff)
    }
  }
  if (out.length < 10) throw bad('That code key is too short. Copy the whole key from the site.')
  return new Uint8Array(out)
}

/** Takes the key a site shows, or the otpauth:// link inside its QR code. */
export function parseTotp(input: string): TotpConfig {
  const text = input.trim()
  if (!/^otpauth:/i.test(text)) return { key: base32(text), hash: 'SHA-1', digits: 6, period: 30 }

  if (!/^otpauth:\/\/totp\//i.test(text))
    throw bad('Only time-based codes work here. This link is for a counter-based code.')
  const q = new URLSearchParams(text.slice(text.indexOf('?') + 1))
  const hash = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }[
    (q.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '')
  ] as TotpConfig['hash'] | undefined
  const digits = Number(q.get('digits') ?? 6)
  const period = Number(q.get('period') ?? 30)
  if (!hash || ![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 15 || period > 120)
    throw bad('That code link uses settings Alffy Pass does not support.')
  return { key: base32(q.get('secret') ?? ''), hash, digits, period }
}

export interface Code {
  code: string
  period: number
  secondsLeft: number
}

export async function totpCode({ key, hash, digits, period }: TotpConfig, now: number): Promise<Code> {
  const seconds = Math.floor(now / 1000)
  const counter = new DataView(new ArrayBuffer(8))
  counter.setBigUint64(0, BigInt(Math.floor(seconds / period)))
  const hmacKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash }, false, ['sign'])
  const mac = new DataView(await crypto.subtle.sign('HMAC', hmacKey, counter.buffer))
  const offset = mac.getUint8(mac.byteLength - 1) & 0xf
  const number = (mac.getUint32(offset) & 0x7fffffff) % 10 ** digits
  return { code: String(number).padStart(digits, '0'), period, secondsLeft: period - (seconds % period) }
}
