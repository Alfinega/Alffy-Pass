import type { ItemSummary, ItemType } from '@alffy-pass/core'

export type Place = 'all' | 'codes' | 'health' | 'trash' | `vault:${string}`
export type Sort = 'recent' | 'title'
export type Group = [heading: string, items: ItemSummary[]]

export const needsCare = (i: ItemSummary) => !i.trashed && (i.strength === 'weak' || i.reused)

export function inPlace(item: ItemSummary, place: Place): boolean {
  if (item.trashed) return place === 'trash'
  if (place === 'codes') return item.hasCode
  if (place === 'health') return needsCare(item)
  return place === 'all' || place === `vault:${item.vault}`
}

export function find(items: ItemSummary[], place: Place, type: ItemType | 'any', search: string) {
  const wanted = search.trim().toLowerCase()
  return items.filter(
    (i) =>
      inPlace(i, place) &&
      (type === 'any' || i.type === type) &&
      [i.title, i.subtitle, i.url].some((text) => text.toLowerCase().includes(wanted)),
  )
}

/** Headings by the reader's own calendar days. Pinned items always come first. */
export function group(items: ItemSummary[], sort: Sort, now = new Date()): Group[] {
  const daysAgo = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days).getTime()
  const steps: [string, number][] = [
    ['Today', daysAgo(0)],
    ['Yesterday', daysAgo(1)],
    ['Last 7 days', daysAgo(7)],
    ['Last 30 days', daysAgo(30)],
  ]
  const heading = (i: ItemSummary) =>
    i.pinned ? 'Pinned'
    : sort === 'title' ? 'A to Z'
    : (steps.find(([, start]) => i.updatedAt >= start)?.[0] ?? 'Earlier')

  const sorted = items.toSorted(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      (sort === 'title' ? a.title.localeCompare(b.title) : b.updatedAt - a.updatedAt),
  )
  return [...Map.groupBy(sorted, heading)]
}
