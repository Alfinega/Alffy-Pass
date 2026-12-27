import '@fontsource-variable/familjen-grotesk'
import '@alffy-pass/ui/styles.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = { title: 'Alffy Pass', description: 'A password manager that only you can open.' }
export const viewport: Viewport = { themeColor: '#ffb81c' }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
