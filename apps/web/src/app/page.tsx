import { connection } from 'next/server'
import { WebApp } from '../WebApp.tsx'

export default async function Page() {
  await connection() // written fresh each time, because every view needs its own nonce
  return <WebApp />
}
