import type { ItemCode, ItemSummary } from '@alffy-pass/core'
import { useEffect, useState } from 'react'
import { useShell } from './shell.ts'

/** Every current one-time code, by item. Asks the worker again only when a code runs out. */
export function useCodes(items: ItemSummary[]): Map<string, ItemCode> {
  const { vault } = useShell()
  const [codes, setCodes] = useState<Map<string, ItemCode>>(new Map())

  useEffect(() => {
    if (!items.some((i) => i.hasCode && !i.trashed)) return setCodes(new Map())
    let stopped = false
    let fetched: ItemCode[] = []
    let at = 0

    const load = async () => {
      at = Date.now()
      fetched = await vault.call('codes')
    }
    const show = async () => {
      const left = (c: ItemCode) => c.secondsLeft - Math.floor((Date.now() - at) / 1000)
      if (!fetched.length || fetched.some((c) => left(c) <= 0)) await load()
      if (!stopped) setCodes(new Map(fetched.map((c) => [c.id, { ...c, secondsLeft: left(c) }])))
    }
    const run = () => void show().catch(() => {}) // locked in the meantime
    run()
    const timer = setInterval(run, 1000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [items, vault])

  return codes
}
