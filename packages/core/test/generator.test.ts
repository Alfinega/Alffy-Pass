import { beforeAll, expect, it } from 'vitest'
import { generatePassword, ready } from '../src/index.ts'

beforeAll(() => ready())

it('has the length and kinds asked for, and does not repeat', () => {
  const made = Array.from({ length: 300 }, () => generatePassword({ length: 20, digits: true, symbols: true }))
  expect(new Set(made).size).toBe(300)
  for (const p of made) {
    expect(p).toHaveLength(20)
    for (const kind of [/[a-z]/, /[A-Z]/, /[2-9]/, /[^a-zA-Z0-9]/]) expect(p).toMatch(kind)
  }
})
it('leaves out what was switched off, and holds the length between 8 and 128', () => {
  expect(generatePassword({ length: 60, digits: false, symbols: false })).toMatch(/^[a-zA-Z]{60}$/)
  expect(generatePassword({ length: 1, digits: true, symbols: true })).toHaveLength(8)
  expect(generatePassword({ length: 9999, digits: true, symbols: true })).toHaveLength(128)
})
