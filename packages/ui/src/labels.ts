import type { FieldName, ItemType, Strength } from '@alffy-pass/core'

export const TYPES: Record<ItemType, { one: string; many: string }> = {
  login: { one: 'Login', many: 'Logins' },
  card: { one: 'Card', many: 'Cards' },
  note: { one: 'Note', many: 'Notes' },
  identity: { one: 'Identity', many: 'Identities' },
}

export const FIELD_LABELS: Record<FieldName, string> = {
  username: 'Username or email',
  password: 'Password',
  url: 'Website',
  totp: 'One-time code key',
  holder: 'Name on card',
  number: 'Card number',
  expiry: 'Expires',
  cvv: 'Security code',
  name: 'Full name',
  email: 'Email',
  phone: 'Phone',
  address: 'Address',
}

export const STRENGTH: Record<Strength, string> = { weak: 'easy to guess', fair: 'fair', strong: 'strong' }

export const HIDDEN: ReadonlySet<FieldName> = new Set(['password', 'number', 'cvv', 'totp'])

/** Only web addresses become links. Anything else, such as javascript:, stays plain text. */
export function webLink(text: string): string | undefined {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}
