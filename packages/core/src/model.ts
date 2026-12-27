/** What a person stores. Everything in here is encrypted before it leaves core. */

export const FIELDS = {
  login: ['username', 'password', 'url', 'totp'],
  card: ['holder', 'number', 'expiry', 'cvv'],
  note: [],
  identity: ['name', 'email', 'phone', 'address'],
} as const

export type ItemType = keyof typeof FIELDS
export type FieldName = (typeof FIELDS)[ItemType][number]

/** What the person types in. `fields` holds only the names listed for the type. */
export interface ItemInput {
  type: ItemType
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
  title: string
  subtitle: string
  url: string
  hasCode: boolean
  pinned: boolean
  trashed: boolean
  updatedAt: number
}

export function summarise(item: Item): ItemSummary {
  const f = item.fields
  return {
    id: item.id,
    type: item.type,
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
