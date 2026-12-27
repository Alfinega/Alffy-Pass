import type { Strength } from './strength.ts'

/** What a person stores. Everything in here is encrypted before it leaves core. */

export const FIELDS = {
  login: ['username', 'password', 'url', 'totp'],
  card: ['holder', 'number', 'expiry', 'cvv'],
  note: [],
  identity: ['name', 'email', 'phone', 'address'],
} as const

export const DEFAULT_VAULT = 'Personal'

export type ItemType = keyof typeof FIELDS
export type FieldName = (typeof FIELDS)[ItemType][number]

/** What the person types in. `fields` holds only the names listed for the type. */
export interface ItemInput {
  type: ItemType
  /** The vault it is filed under, by name. */
  vault: string
  title: string
  note: string
  fields: Partial<Record<FieldName, string>>
}

export interface Item extends ItemInput {
  id: string
  pinned: boolean
  trashed: boolean
  createdAt: number
  updatedAt: number
}

/** Enough to draw a list. Never holds a password, card number or code secret. */
export interface ItemSummary {
  id: string
  type: ItemType
  vault: string
  title: string
  subtitle: string
  url: string
  hasCode: boolean
  pinned: boolean
  trashed: boolean
  updatedAt: number
  /** For logins with a password. */
  strength?: Strength
  /** Another login uses the same password. */
  reused: boolean
}

export function summarise(item: Item): Omit<ItemSummary, 'strength' | 'reused'> {
  const f = item.fields
  return {
    id: item.id,
    type: item.type,
    vault: item.vault,
    title: item.title,
    subtitle:
      item.type === 'login' ? (f.username ?? '')
      : item.type === 'card' ? (f.number ? `ending ${f.number.replace(/\D/g, '').slice(-4)}` : '')
      : item.type === 'identity' ? (f.email ?? '')
      : '',
    url: f.url ?? '',
    hasCode: Boolean(f.totp),
    pinned: item.pinned,
    trashed: item.trashed,
    updatedAt: item.updatedAt,
  }
}
