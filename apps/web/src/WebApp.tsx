'use client'
import { WorkerVault } from '@alffy-pass/sync'
import { App } from '@alffy-pass/ui'
import dynamic from 'next/dynamic'

const vault = new WorkerVault(() => new Worker(new URL('./vault.worker.ts', import.meta.url), { type: 'module' }))
const Lockers = dynamic(() => import('./Lockers.tsx').then((m) => m.Lockers), { ssr: false })

export function WebApp() {
  return <App vault={vault} server={process.env.NEXT_PUBLIC_API!} lockAfterMs={5 * 60_000} Art={Lockers} />
}
