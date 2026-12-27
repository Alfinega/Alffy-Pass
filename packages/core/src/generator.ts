import { randomBelow } from './crypto.ts'

export interface GeneratorOptions {
  length: number
  digits: boolean
  symbols: boolean
}

const LOWER = 'abcdefghijkmnopqrstuvwxyz' // no l
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // no I, O
const DIGITS = '23456789' // no 0, 1
const SYMBOLS = '!@#$%^&*-_=+?'

/** A random password with at least one character of every kind asked for. */
export function generatePassword({ length, digits, symbols }: GeneratorOptions): string {
  const kinds = [LOWER, UPPER, ...(digits ? [DIGITS] : []), ...(symbols ? [SYMBOLS] : [])]
  const all = kinds.join('')
  const size = Math.min(128, Math.max(8, Math.floor(length) || 0))
  // Draw whole passwords until one has every kind, so every valid password is equally likely.
  for (;;) {
    const password = Array.from({ length: size }, () => all[randomBelow(all.length)]).join('')
    if (kinds.every((kind) => [...password].some((c) => kind.includes(c)))) return password
  }
}
