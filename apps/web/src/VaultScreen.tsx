import type { ItemCode, ItemSummary, ItemType } from '@alffy-pass/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import { copy } from './clipboard.ts'
import { ItemForm } from './ItemForm.tsx'
import { ItemView } from './ItemView.tsx'
import { TYPES } from './labels.ts'
import { useCodes } from './use-codes.ts'
import { vault } from './vault-client.ts'

type Place = 'all' | ItemType | 'codes' | 'trash'
type Panel = { kind: 'none' } | { kind: 'new' } | { kind: 'view' | 'edit'; id: string }

const PLACES: [Place, string][] = [
  ['all', 'All items'],
  ...(Object.entries(TYPES) as [ItemType, { many: string }][]).map(([t, { many }]): [Place, string] => [t, many]),
  ['codes', 'One-time codes'],
  ['trash', 'Trash'],
]

const inPlace = (item: ItemSummary, place: Place) =>
  item.trashed ? place === 'trash' : place === 'all' || place === item.type || (place === 'codes' && item.hasCode)

export function VaultScreen({ onLock }: { onLock: () => void }) {
  const [items, setItems] = useState<ItemSummary[]>([])
  const [place, setPlace] = useState<Place>('all')
  const [search, setSearch] = useState('')
  const [panel, setPanel] = useState<Panel>({ kind: 'none' })
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const codes = useCodes(items)

  const refresh = useCallback(async () => setItems(await vault.call('list')), [])
  useEffect(() => void refresh().catch(() => {}), [refresh])
  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  const say = (message: string) => {
    setNotice(message)
    clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(''), 4_000)
  }
  const copyValue = (what: string, value: string) =>
    copy(value).then(
      () => say(`${what} copied. The clipboard clears in 30 seconds.`),
      () => say('The browser refused to copy. Show the value and copy it by hand.'),
    )

  const wanted = search.trim().toLowerCase()
  const shown = items.filter(
    (i) => inPlace(i, place) && [i.title, i.subtitle, i.url].some((t) => t.toLowerCase().includes(wanted)),
  )

  return (
    <div className="vault" data-panel={panel.kind}>
      <nav aria-label="Places">
        <h1>Alffy Pass</h1>
        <ul>
          {PLACES.map(([key, label]) => (
            <li key={key}>
              <button
                aria-current={place === key ? 'page' : undefined}
                onClick={() => {
                  setPlace(key)
                  setPanel({ kind: 'none' })
                }}
              >
                {label}
                <span className="count">{items.filter((i) => inPlace(i, key)).length}</span>
              </button>
            </li>
          ))}
        </ul>
        <button className="primary" onClick={onLock}>Lock</button>
      </nav>

      <section className="list" aria-label="Items">
        <div className="bar">
          <input type="search" aria-label="Search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="primary" onClick={() => setPanel({ kind: 'new' })}>Create item</button>
        </div>
        {shown.length === 0 ? (
          <p className="empty">
            {wanted ? `Nothing matches "${search.trim()}".`
              : place === 'trash' ? 'The trash is empty.'
              : place === 'codes' ? 'No codes yet. Add a one-time code key to a login and its code shows here.'
              : 'Nothing here yet. Create your first item.'}
          </p>
        ) : (
          <ul>
            {shown.map((item) => (
              <li key={item.id} className={'id' in panel && panel.id === item.id ? 'row chosen' : 'row'}>
                <button className="open" onClick={() => setPanel({ kind: 'view', id: item.id })}>
                  <strong>{item.title}</strong>
                  <span>{[item.pinned && 'Pinned', item.subtitle || TYPES[item.type].one].filter(Boolean).join(', ')}</span>
                </button>
                {place === 'codes' && <CodeChip code={codes.get(item.id)} onCopy={(c) => copyValue('Code', c)} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel" aria-label="Details">
        {panel.kind === 'none' ? (
          <p className="empty">Choose an item to see it here.</p>
        ) : panel.kind === 'view' ? (
          <ItemView
            key={panel.id + items.find((i) => i.id === panel.id)?.updatedAt}
            id={panel.id}
            summary={items.find((i) => i.id === panel.id)}
            code={codes.get(panel.id)}
            onCopy={copyValue}
            onEdit={() => setPanel({ kind: 'edit', id: panel.id })}
            onClose={() => setPanel({ kind: 'none' })}
            onChanged={refresh}
          />
        ) : (
          <ItemForm
            key={panel.kind === 'edit' ? panel.id : 'new'}
            id={panel.kind === 'edit' ? panel.id : undefined}
            startType={place in TYPES ? (place as ItemType) : 'login'}
            onCancel={() => setPanel(panel.kind === 'edit' ? { kind: 'view', id: panel.id } : { kind: 'none' })}
            onSaved={async (id) => {
              await refresh()
              setPanel({ kind: 'view', id })
            }}
          />
        )}
      </section>
      <p className="notice" role="status">{notice}</p>
    </div>
  )
}

export function CodeChip({ code, onCopy }: { code: ItemCode | undefined; onCopy: (code: string) => void }) {
  if (!code) return null
  const half = Math.ceil(code.code.length / 2)
  return (
    <button className="code" onClick={() => onCopy(code.code)} aria-label={`Copy code ${code.code}`}>
      <span className="digits">{code.code.slice(0, half)} {code.code.slice(half)}</span>
      <progress max={code.period} value={code.secondsLeft} aria-hidden="true" />
      <span className="left">{code.secondsLeft}s</span>
    </button>
  )
}
