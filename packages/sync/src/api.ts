import { VaultError, type VaultErrorCode, type VaultHeader } from '@alffy-pass/core'
import type { z } from 'zod'
import { replies, type Change } from './wire.ts'

const KNOWN = new Set<string>(['wrong-password', 'exists', 'conflict', 'missing'] satisfies VaultErrorCode[])

/** Talks to the server. Holds the session token in memory only. */
export class Api {
  private server: string
  private token: string | undefined

  constructor(server: string) {
    this.server = server.replace(/\/$/, '')
  }

  kdf = async (email: string) => (await this.send('POST', '/kdf', replies.kdf, { email })).kdf

  async signUp(email: string, invite: string, signInKey: string, header: VaultHeader) {
    this.token = (await this.send('POST', '/accounts', replies.signUp, { email, invite, signInKey, header })).token
  }

  async signIn(email: string, signInKey: string): Promise<VaultHeader> {
    const reply = await this.send('POST', '/sessions', replies.signIn, { email, signInKey })
    this.token = reply.token
    return reply.header
  }

  /** Best effort: the token also runs out by itself. */
  signOut() {
    if (this.token) void this.send('DELETE', '/sessions', undefined).catch(() => {})
    this.token = undefined
  }

  changes = (since: number) => this.send('GET', `/items?since=${since}`, replies.changes)

  save = (change: Change) => this.send('PUT', '/items', replies.save, change)

  private async send<S extends z.ZodType | undefined>(
    method: string,
    path: string,
    schema: S,
    body?: unknown,
  ): Promise<S extends z.ZodType ? z.infer<S> : void> {
    let response: Response
    try {
      response = await fetch(this.server + path, {
        method,
        headers: {
          ...(body !== undefined && { 'content-type': 'application/json' }),
          ...(this.token && { authorization: `Bearer ${this.token}` }),
        },
        body: body === undefined ? null : JSON.stringify(body),
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      throw new VaultError('offline', 'The server cannot be reached. Check your connection.')
    }
    const json: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined)
    if (!response.ok) {
      const problem = replies.problem.safeParse(json)
      if (!problem.success) throw new VaultError('offline', 'The server is not working right now.')
      const { code, message } = problem.data
      throw new VaultError(KNOWN.has(code) ? (code as VaultErrorCode) : 'refused', message)
    }
    if (!schema) return undefined as never
    const reply = schema.safeParse(json)
    if (!reply.success) throw new VaultError('refused', 'The server sent something this version does not understand.')
    return reply.data as never
  }
}
