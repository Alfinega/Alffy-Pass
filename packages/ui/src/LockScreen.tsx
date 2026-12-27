import type { Credentials } from '@alffy-pass/sync'
import { useState, type ComponentType, type FormEvent } from 'react'

export interface Known {
  /** The last account opened on this device, or empty. */
  email: string
  sealed: string[]
}

interface Props {
  known: Known
  Art: ComponentType<{ entries: number }> | undefined
  onDemo: () => Promise<void>
  onSubmit: (method: 'create' | 'unlock', credentials: Omit<Credentials, 'server'>) => Promise<void>
}

export function LockScreen({ known, Art, onDemo, onSubmit }: Props) {
  const [isNew, setIsNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(work: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await work()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '')
    if (isNew && text('password') !== text('again')) return setError('The two passwords are not the same.')
    void run(() =>
      onSubmit(isNew ? 'create' : 'unlock', {
        email: text('email'),
        password: text('password'),
        ...(isNew && { invite: text('invite').trim() }),
      }),
    )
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
          Email
          <input name="email" type="email" autoComplete="off" required defaultValue={known.email} autoFocus={!known.email} disabled={busy} />
        </label>
        <label>
          Master password
          <input name="password" type="password" autoComplete="off" required autoFocus={Boolean(known.email)} disabled={busy} minLength={isNew ? 15 : undefined} />
        </label>
        {isNew && (
          <>
            <label>
              Type it again
              <input name="again" type="password" autoComplete="off" required disabled={busy} />
            </label>
            <label>
              Invite code
              <input name="invite" autoComplete="off" autoCapitalize="off" spellCheck={false} required disabled={busy} />
            </label>
          </>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy ? (isNew ? 'Creating' : 'Unlocking') : isNew ? 'Create vault' : 'Unlock'}
          </button>
          <button type="button" disabled={busy} onClick={() => (setIsNew(!isNew), setError(''))}>
            {isNew ? 'I already have a vault' : 'New here'}
          </button>
        </div>
        {!known.email && (
          <button type="button" className="quiet" disabled={busy} onClick={() => run(onDemo)}>
            Look around with made-up entries
          </button>
        )}
        <p className="small">
          {isNew && 'Nobody can reset this password for you. If you forget it, the vault cannot be opened. '}
          This is a prototype, so use made-up entries only.
        </p>
      </form>
      <div className="beside">
        {Art && <Art entries={known.sealed.length} />}
        {known.sealed.length > 0 && (
          <section className="sealed" aria-label="What is stored on this device">
            <h2>What is stored on this device</h2>
            <p>
              {known.sealed.length === 1 ? 'One entry' : `${known.sealed.length} entries`}, sealed. The server holds the
              same. Without the master password this is all anyone can read.
            </p>
            <pre tabIndex={0}>{known.sealed.join('\n\n')}</pre>
          </section>
        )}
      </div>
    </main>
  )
}
