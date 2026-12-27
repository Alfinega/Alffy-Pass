import { DEFAULT_VAULT, type ItemSummary, type ItemType } from '@alffy-pass/core'
import type { RemoteError } from '@alffy-pass/sync'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CodeChip } from './CodeChip.tsx'
import { find, group, inPlace, needsCare, type Group, type Place, type Sort } from './groups.ts'
import { ItemForm } from './ItemForm.tsx'
import { ItemView } from './ItemView.tsx'
import { TYPES } from './labels.ts'
import { useShell } from './shell.ts'
import { useCodes } from './use-codes.ts'

type Panel = { kind: 'none' } | { kind: 'new' } | { kind: 'view' | 'edit'; id: string }

const REFRESH_MS = 60_000
const EMPTY: Record<string, string> = {
  codes: 'No codes yet. Add a one-time code key to a login and its code shows here.',
  health: 'No weak or reused passwords.',
  trash: 'The trash is empty.',
}

export function VaultScreen({ onLock }: { onLock: () => void }) {
  const { vault, copy, site } = useShell()
  const [items, setItems] = useState<ItemSummary[]>([])
  const [mode, setMode] = useState({ offline: false, demo: false })
  const [problem, setProblem] = useState('')
  const [place, setPlace] = useState<Place>('all')
  const [type, setType] = useState<ItemType | 'any'>('any')
  const [sort, setSort] = useState<Sort>('recent')
  const [search, setSearch] = useState('')
  const [panel, setPanel] = useState<Panel>({ kind: 'none' })
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const codes = useCodes(items)

  const load = useCallback(async () => setItems(await vault.call('list')), [vault])

  /** Picks up what other devices saved. */
  const sync = useCallback(async () => {
    try {
      const { open, ...mode } = await vault.call('status')
      if (!open) return onLock()
      setMode(mode)
      if (await vault.call('refresh')) await load()
      setProblem('')
    } catch (e) {
      const { code, message } = e as RemoteError
      if (code === 'locked') onLock()
      else setProblem(message)
    }
  }, [vault, load, onLock])

  useEffect(() => {
    void load().catch(() => {})
    void sync()
    const timer = setInterval(sync, REFRESH_MS)
    addEventListener('focus', sync)
    return () => {
      clearInterval(timer)
      removeEventListener('focus', sync)
    }
  }, [load, sync])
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

  const go = (to: Place) => {
    setPlace(to)
    setPanel({ kind: 'none' })
  }
  const vaults = [...new Set([DEFAULT_VAULT, ...items.map((i) => i.vault)])].toSorted((a, b) => a.localeCompare(b))
  const link = (to: Place, label: string) => (
    <li key={to}>
      <button aria-current={place === to ? 'page' : undefined} onClick={() => go(to)}>
        {label}
        <span className="count">{items.filter((i) => inPlace(i, to)).length}</span>
      </button>
    </li>
  )

  const shown = find(items, place, type, search)
  const forSite = site ? shown.filter((i) => !i.trashed && i.type === 'login' && site.matches(i.url)) : []
  const groups: Group[] = [
    ...(forSite.length ? [[`For ${site!.host}`, forSite] satisfies Group] : []),
    ...group(shown.filter((i) => !forSite.includes(i)), sort),
  ]

  return (
    <div className="vault" data-panel={panel.kind}>
      <header className="top">
        <h1>Alffy Pass</h1>
        <input type="search" aria-label="Search" placeholder="Search your vaults" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="primary" onClick={() => setPanel({ kind: 'new' })}>Create item</button>
      </header>

      <nav aria-label="Places">
        <ul>
          {link('all', 'All items')}
          {vaults.map((name) => link(`vault:${name}`, name))}
          {link('trash', 'Trash')}
        </ul>
        <ul>
          {link('codes', 'One-time codes')}
          {link('health', 'Password health')}
        </ul>
        <button onClick={onLock}>Lock</button>
      </nav>

      <section className="list" aria-label="Items">
        {(problem || mode.offline || mode.demo) && (
          <p className="banner" role="status">
            {problem ||
              (mode.demo
                ? 'These entries are made up, and vanish when you lock.'
                : 'No connection. You can read, but not save, until you lock and unlock online.')}
          </p>
        )}
        <div className="bar">
          <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as ItemType | 'any')}>
            <option value="any">All types</option>
            {Object.entries(TYPES).map(([key, { many }]) => <option key={key} value={key}>{many}</option>)}
          </select>
          <select aria-label="Order" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recent">Recent</option>
            <option value="title">A to Z</option>
          </select>
        </div>
        <div className="scroll">
          {shown.length === 0 && (
            <p className="empty">
              {search.trim() ? `Nothing matches "${search.trim()}".` : (EMPTY[place] ?? 'Nothing here yet. Create your first item.')}
            </p>
          )}
          {groups.map(([heading, members]) => (
            <section key={heading} aria-label={heading}>
              <h2>{heading}</h2>
              <ul>
                {members.map((item) => (
                  <li key={item.id} className={'id' in panel && panel.id === item.id ? 'row chosen' : 'row'}>
                    <button className="open" onClick={() => setPanel({ kind: 'view', id: item.id })}>
                      <span className="mark" data-type={item.type} aria-hidden="true">{item.title.slice(0, 2)}</span>
                      <strong>{item.title}</strong>
                      <span>{item.subtitle || TYPES[item.type].one}</span>
                      {needsCare(item) && <span className="care">{item.strength === 'weak' ? 'Weak' : 'Reused'}</span>}
                    </button>
                    {place === 'codes' && <CodeChip code={codes.get(item.id)} onCopy={(c) => copyValue('Code', c)} />}
                    {forSite.includes(item) && (
                      <button className="primary fill" aria-label={`Fill ${item.title}`} onClick={() => site!.fill(item.id).then(say, (e: Error) => say(e.message))}>
                        Fill
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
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
            onChanged={load}
          />
        ) : (
          <ItemForm
            key={panel.kind === 'edit' ? panel.id : 'new'}
            id={panel.kind === 'edit' ? panel.id : undefined}
            start={{
              type: type === 'any' ? 'login' : type,
              vault: place.startsWith('vault:') ? place.slice('vault:'.length) : DEFAULT_VAULT,
              url: site?.host ?? '',
            }}
            vaults={vaults}
            onCancel={() => setPanel(panel.kind === 'edit' ? { kind: 'view', id: panel.id } : { kind: 'none' })}
            onSaved={async (id) => {
              await load()
              setPanel({ kind: 'view', id })
            }}
          />
        )}
      </section>
      <p className="notice" role="status">{notice}</p>
    </div>
  )
}
