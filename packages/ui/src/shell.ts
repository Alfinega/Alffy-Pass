import type { Vault } from '@alffy-pass/sync'
import { createContext, useContext } from 'react'

/** The page behind the extension's popup. */
export interface Site {
  host: string
  matches(url: string): boolean
  /** Fills the item into the page and says what happened. */
  fill(id: string): Promise<string>
}

/** What the screens get from whichever app they run in. */
export interface Shell {
  vault: Vault
  copy: (text: string) => Promise<void>
  site: Site | undefined
}

export const ShellContext = createContext<Shell | undefined>(undefined)

export function useShell(): Shell {
  const shell = useContext(ShellContext)
  if (!shell) throw new Error('The screens need a ShellContext.')
  return shell
}
