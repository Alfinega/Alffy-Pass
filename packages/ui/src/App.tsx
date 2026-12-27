import { Cache, type Vault } from '@alffy-pass/sync'
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react'
import { copy as copyHere } from './clipboard.ts'
import { LockScreen, type Known } from './LockScreen.tsx'
import { ShellContext, type Site } from './shell.ts'
import { useIdleLock } from './use-idle-lock.ts'
import { VaultScreen } from './VaultScreen.tsx'

const EMAIL_KEY = 'alffy-pass/email'

export interface AppProps {
  vault: Vault
  /** Address of the API. */
  server: string
  /** Locks after this long without a click or key. Leave out when something else keeps the time. */
  lockAfterMs?: number
  copy?: (text: string) => Promise<void>
  /** Drawn beside the sign-in form, told how many sealed entries this device holds. */
  Art?: ComponentType<{ entries: number }>
  site?: Site | undefined
}

export function App({ vault, server, lockAfterMs, copy = copyHere, Art, site }: AppProps) {
  const [open, setOpen] = useState(false)
  const [known, setKnown] = useState<Known>()
  const [failure, setFailure] = useState('')
  const shell = useMemo(() => ({ vault, copy, site }), [vault, copy, site])

  // The page reads only what is already sealed, to show it on the lock screen.
  const readSealed = useCallback(async () => {
    try {
      const email = localStorage.getItem(EMAIL_KEY) ?? ''
      if (!email) return setKnown({ email, sealed: [] })
      const cache = new Cache(email)
      const sealed = (await cache.items()).map((record) => record.ct)
      await cache.close()
      setKnown({ email, sealed })
    } catch {
      setFailure('This browser is not letting Alffy Pass store anything. Private windows often do this.')
    }
  }, [])

  useEffect(() => {
    void readSealed()
    // The extension's vault can already be open when its window appears.
    vault.call('status').then((s) => s.open && setOpen(true), (e: Error) => setFailure(e.message))
  }, [vault, readSealed])

  const lock = useCallback(() => {
    setOpen(false)
    void vault.lock().then(readSealed)
  }, [vault, readSealed])
  useIdleLock(open ? lockAfterMs : undefined, lock)

  if (failure) return <p className="failure" role="alert">{failure}</p>
  if (open)
    return (
      <ShellContext value={shell}>
        <VaultScreen onLock={lock} />
      </ShellContext>
    )
  if (!known) return null
  return (
    <LockScreen
      known={known}
      Art={Art}
      onDemo={() => vault.call('demo').then(() => setOpen(true))}
      onSubmit={async (method, credentials) => {
        await vault.call(method, { server, ...credentials })
        localStorage.setItem(EMAIL_KEY, credentials.email.trim().toLowerCase())
        setOpen(true)
      }}
    />
  )
}
