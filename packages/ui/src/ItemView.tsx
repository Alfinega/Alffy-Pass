import { FIELDS, type FieldName, type Item, type ItemCode, type ItemSummary } from '@alffy-pass/core'
import { useEffect, useState } from 'react'
import { CodeChip } from './CodeChip.tsx'
import { FIELD_LABELS, HIDDEN, STRENGTH, TYPES, webLink } from './labels.ts'
import { useShell } from './shell.ts'

interface Props {
  id: string
  summary: ItemSummary | undefined
  code: ItemCode | undefined
  onCopy: (what: string, value: string) => void
  onEdit: () => void
  onClose: () => void
  onChanged: () => Promise<void>
}

const when = (time: number) => new Date(time).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })

export function ItemView({ id, summary, code, onCopy, onEdit, onClose, onChanged }: Props) {
  const { vault } = useShell()
  const [item, setItem] = useState<Item>()
  const [visible, setVisible] = useState<ReadonlySet<FieldName>>(new Set())
  const [sure, setSure] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let stopped = false
    vault.call('get', id).then((i) => !stopped && setItem(i), (e: Error) => !stopped && setError(e.message))
    return () => void (stopped = true)
  }, [id, vault])

  const act = (work: Promise<unknown>, close = false) =>
    work.then(onChanged).then(() => close && onClose(), (e: Error) => setError(e.message))

  if (error) return <p role="alert" className="error">{error}</p>
  if (!item || !summary) return null
  const { pinned, trashed, strength, reused } = summary

  return (
    <article>
      <button className="back" onClick={onClose}>Back to the list</button>
      <header>
        <div>
          <h2>{item.title}</h2>
          <p>{TYPES[item.type].one} in {item.vault}</p>
        </div>
        <div className="actions">
          {trashed ? (
            <>
              <button onClick={() => act(vault.call('mark', id, { trashed: false }), true)}>Restore</button>
              {sure ? (
                <button className="danger" onClick={() => act(vault.call('remove', id), true)}>Yes, delete for good</button>
              ) : (
                <button onClick={() => setSure(true)}>Delete for good</button>
              )}
            </>
          ) : (
            <>
              <button onClick={onEdit}>Edit</button>
              <button onClick={() => act(vault.call('mark', id, { pinned: !pinned }))}>{pinned ? 'Unpin' : 'Pin'}</button>
              <button onClick={() => act(vault.call('mark', id, { trashed: true }), true)}>Move to trash</button>
            </>
          )}
        </div>
      </header>

      {!trashed && (strength === 'weak' || reused) && (
        <p className="care">
          {strength === 'weak' && 'This password is easy to guess. '}
          {reused && 'Another login uses the same password. '}
          Change it on the site, then save the new one here.
        </p>
      )}

      <dl>
        {FIELDS[item.type].map((name: FieldName) => {
          const value = item.fields[name]
          if (!value) return null
          if (name === 'totp')
            return code && (
              <div key={name} className="field">
                <dt>One-time code</dt>
                <dd><CodeChip code={code} onCopy={(c) => onCopy('Code', c)} /></dd>
              </div>
            )
          const label = FIELD_LABELS[name]
          const hidden = HIDDEN.has(name) && !visible.has(name)
          const link = name === 'url' ? webLink(value) : undefined
          return (
            <div key={name} className="field">
              <dt>{label}{name === 'password' && strength && <span className={strength}>, {STRENGTH[strength]}</span>}</dt>
              <dd className={HIDDEN.has(name) ? 'secret' : undefined}>
                {hidden ? '••••••••••' : link ? <a href={link} target="_blank" rel="noopener noreferrer">{value}</a> : value}
              </dd>
              <div className="actions">
                {HIDDEN.has(name) && (
                  <button
                    aria-label={`${hidden ? 'Show' : 'Hide'} ${label.toLowerCase()}`}
                    onClick={() => setVisible((v) => (v.has(name) ? new Set([...v].filter((n) => n !== name)) : new Set([...v, name])))}
                  >
                    {hidden ? 'Show' : 'Hide'}
                  </button>
                )}
                <button aria-label={`Copy ${label.toLowerCase()}`} onClick={() => onCopy(label, value)}>Copy</button>
              </div>
            </div>
          )
        })}
        {item.note && (
          <div className="field">
            <dt>Note</dt>
            <dd className="note">{item.note}</dd>
          </div>
        )}
      </dl>
      <p className="small dates">
        Changed {when(item.updatedAt)}
        <br />
        Created {when(item.createdAt)}
      </p>
    </article>
  )
}
