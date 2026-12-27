import { useEffect } from 'react'

/** Calls `lock` after `ms` without a click, key or scroll. Does nothing while `ms` is undefined. */
export function useIdleLock(ms: number | undefined, lock: () => void) {
  useEffect(() => {
    if (!ms) return
    let last = Date.now()
    const active = () => (last = Date.now())
    // Compares clock times, so a laptop that slept past the limit locks as soon as it wakes.
    const check = () => Date.now() - last > ms && lock()
    const timer = setInterval(check, 5_000)
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    for (const e of events) addEventListener(e, active, { capture: true, passive: true })
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      for (const e of events) removeEventListener(e, active, { capture: true })
      document.removeEventListener('visibilitychange', check)
    }
  }, [ms, lock])
}
