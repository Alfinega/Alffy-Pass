import { WorkerVault } from '@alffy-pass/sync'
import { host } from './host.ts'

const vault = new WorkerVault(() => new Worker(new URL('./vault.worker.ts', import.meta.url), { type: 'module' }))

host(vault, () => {
  // A hidden page cannot use the clipboard API, and an empty copy does nothing, so this leaves one space.
  const box = document.querySelector('textarea')!
  box.value = ' '
  box.select()
  document.execCommand('copy')
})
