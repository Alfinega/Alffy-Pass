import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { pagePolicy } from './policy.ts'

/** Gives every page view its own policy. Next puts the nonce on the scripts it writes. */
export function proxy(request: NextRequest) {
  const policy = pagePolicy(randomBytes(16).toString('base64'), process.env.NODE_ENV === 'development')
  const headers = new Headers(request.headers)
  headers.set('content-security-policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('content-security-policy', policy)
  response.headers.set('cache-control', 'no-store')
  return response
}

export const config = { matcher: '/((?!_next/static|icon.svg).*)' }
