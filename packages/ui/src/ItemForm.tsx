import { FIELDS, type FieldName, type Item, type ItemInput, type ItemType } from '@alffy-pass/core'
import { useEffect, useState, type FormEvent } from 'react'
import { FIELD_LABELS, HIDDEN, TYPES } from './labels.ts'
import { useShell } from './shell.ts'

interface Props {
  id: string | undefined
  /** What a new item begins with. */
  start: { type: ItemType; vault: string; url: string }
  vaults: string[]
  onCancel: () => void
  onSaved: (id: string) => Promise<void>
}

export function ItemForm({ id, start, vaults, onCancel, onSaved }: Props) {
  const { vault } = useShell()
  const [draft, setDraft] = useState<ItemInput | undefined>(
    id ? undefined : { type: start.type, vault: start.vault, title: '', note: '', fields: start.url ? { url: start.url } : {} },
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (id) vault.call('get', id).then((i: Item) => setDraft(i), (e: Error) => setError(e.message))
  }, [id, vault])

  if (!draft) return error ? <p role="alert" className="error">{error}</p> : null
  const setField = (name: FieldName, value: string) => setDraft({ ...draft, fields: { ...draft.fields, [name]: value } })

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    setBusy(true)
    setError('')
    try {
      const { type, vault: into, title, note, fields } = draft
      const input: ItemInput = { type, vault: into, title, note, fields }
      if (id) await vault.call('edit', id, input)
      await onSaved(id ?? (await vault.call('add', input)))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="edit" onSubmit={save} autoComplete="off">
      <h2>{id ? `Edit ${draft.title || 'item'}` : 'Create item'}</h2>
      {!id && (
        <fieldset className="types">
          <legend>Type</legend>
          {(Object.keys(TYPES) as ItemType[]).map((type) => (
            <label key={type}>
              <input type="radio" name="type" checked={draft.type === type} onChange={() => setDraft({ ...draft, type })} />
              {TYPES[type].one}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        Title
        <input required autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
      </label>
      <div>
        <label>
          Vault
          <input list="vaults" value={draft.vault} onChange={(e) => setDraft({ ...draft, vault: e.target.value })} />
        </label>
        <p className="small">Pick one, or type a new name to start another vault.</p>
      </div>
      <datalist id="vaults">{vaults.map((name) => <option key={name} value={name} />)}</datalist>
      {FIELDS[draft.type].map((name: FieldName) => (
        <div key={name}>
          <label>
            {FIELD_LABELS[name]}
            <input
              className={HIDDEN.has(name) ? 'secret' : undefined}
              value={draft.fields[name] ?? ''}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              data-1p-ignore
              onChange={(e) => setField(name, e.target.value)}
            />
          </label>
          {name === 'password' && <Generator onUse={(password) => setField('password', password)} />}
          {name === 'totp' && (
            <p className="small">The key a site shows when you turn on two-step sign-in, or its otpauth:// link.</p>
          )}
        </div>
      ))}
      <label>
        Note
        <textarea rows={draft.type === 'note' ? 10 : 3} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button className="primary" disabled={busy}>Save</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function Generator({ onUse }: { onUse: (password: string) => void }) {
  const { vault } = useShell()
  const [options, setOptions] = useState({ length: 20, digits: true, symbols: true })
  return (
    <div className="generator">
      <button type="button" onClick={async () => onUse(await vault.call('generate', options))}>Generate password</button>
      <label>
        Length {options.length}
        <input type="range" min={8} max={64} value={options.length} onChange={(e) => setOptions({ ...options, length: Number(e.target.value) })} />
      </label>
      {(['digits', 'symbols'] as const).map((kind) => (
        <label key={kind}>
          <input type="checkbox" checked={options[kind]} onChange={(e) => setOptions({ ...options, [kind]: e.target.checked })} />
          {kind === 'digits' ? 'Digits' : 'Symbols'}
        </label>
      ))}
    </div>
  )
}
