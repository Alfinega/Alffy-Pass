import { useCallback, useEffect, useState } from 'react'
import { IdbStore } from './idb-store.ts'
import { LockScreen, type Sealed } from './LockScreen.tsx'
import { VaultScreen } from './VaultScreen.tsx'
import { vault } from './vault-client.ts'

const IDLE_MS = 5 * 60_000
const store = new IdbStore()

export function App() {
  const [open, setOpen] = useState(false)
  const [sealed, setSealed] = useState<Sealed>()
  const [failure, setFailure] = useState('')

  // The page reads only what is already sealed, to show it on the lock screen.
  const readSealed = useCallback(async () => {
    try {
      setSealed({ header: await store.readHeader(), items: await store.readItems() })
    } catch {
      setFailure('This browser is not letting Alffy Pass store anything. Private windows often do this.')
    }
  }, [])

  const lock = useCallback(() => {
    vault.lock()
    setOpen(false)
    void readSealed()
  }, [readSealed])

  useEffect(() => void readSealed(), [readSealed])

  useEffect(() => {
    if (!open) return
    let last = Date.now()
    const active = () => (last = Date.now())
    // Compares clock times, so a laptop that slept past the limit locks as soon as it wakes.
    const check = () => Date.now() - last > IDLE_MS && lock()
    const timer = setInterval(check, 5_000)
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    for (const e of events) addEventListener(e, active, { capture: true, passive: true })
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      for (const e of events) removeEventListener(e, active, { capture: true })
      document.removeEventListener('visibilitychange', check)
    }
  }, [open, lock])

  if (failure) return <p className="failure" role="alert">{failure}</p>
  if (!sealed) return null
  return open ? <VaultScreen onLock={lock} /> : <LockScreen sealed={sealed} onOpen={() => setOpen(true)} />
}
