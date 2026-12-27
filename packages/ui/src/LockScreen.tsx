import type { ItemRecord, VaultHeader } from '@alffy-pass/core'
import { useState, type FormEvent } from 'react'
import { vault } from './vault-client.ts'

export interface Sealed {
  header: VaultHeader | undefined
  items: ItemRecord[]
}

export function LockScreen({ sealed, onOpen }: { sealed: Sealed; onOpen: () => void }) {
  const isNew = !sealed.header
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const password = String(data.get('password'))
    setError('')
    if (isNew && password !== data.get('again')) return setError('The two passwords are not the same.')
    setBusy(true)
    try {
      await vault.call(isNew ? 'create' : 'unlock', password)
      form.reset()
      onOpen()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="lock">
      <form onSubmit={submit}>
        <h1>Alffy Pass</h1>
        <p>
          {isNew
            ? 'Choose a master password. Four or more unrelated words are strong and easy to remember.'
            : 'Your vault is locked.'}
        </p>
        <label>
          Master password
          <input name="password" type="password" autoComplete="off" autoFocus required disabled={busy} minLength={isNew ? 15 : undefined} />
        </label>
        {isNew && (
          <label>
            Type it again
            <input name="again" type="password" autoComplete="off" required disabled={busy} />
          </label>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? (isNew ? 'Creating' : 'Unlocking') : isNew ? 'Create vault' : 'Unlock'}
        </button>
        <p className="small">
          {isNew
            ? 'Nobody can reset this password for you. If you forget it, the vault cannot be opened. This is a prototype, so use made-up entries only.'
            : 'This is a prototype. Use made-up entries only.'}
        </p>
      </form>
      {sealed.header && (
        <section className="sealed" aria-label="What is stored on this device">
          <h2>What is stored on this device</h2>
          <p>
            {sealed.items.length === 1 ? 'One entry' : `${sealed.items.length} entries`}, sealed. Without the master
            password this is all anyone can read.
          </p>
          <pre tabIndex={0}>{sealed.items.map((r) => r.ct).join('\n\n') || sealed.header.key.ct}</pre>
        </section>
      )}
    </main>
  )
}
